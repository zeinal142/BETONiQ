"""Reproducible, group-aware concrete experiments. No holdout-driven selection.

Main duplicate study uses a FIXED GradientBoosting specification, separate from
predictor selection. Its corrected repeated-CV inference remains approximate.
"""
from __future__ import annotations
import argparse
import hashlib
import importlib.metadata
import json
import platform
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy.stats import t
from sklearn.base import clone
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler
from sklearn.svm import SVR

from utils import (FEATURES, TARGET, AGE_LABELS, load_data, add_features, feature_groups,
                   age_groups, analyze_duplicates, prepare_dedup_regimes,
                   corrected_difference, conformal_quantile)

ROOT = Path(__file__).resolve().parent
SEED = 42
TITLE = 'Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton'


def save_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False), encoding='utf-8')


def grouped_folds(data, n_splits=5, repeats=1, seed=SEED):
    groups = feature_groups(data).to_numpy()
    unique = data.assign(_group=groups).drop_duplicates('_group')
    ids = unique['_group'].to_numpy()
    strata = age_groups(unique.age).astype(str).to_numpy()
    for rep in range(repeats):
        cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=seed+rep)
        for fold, (tr, va) in enumerate(cv.split(ids, strata)):
            yield rep, fold, np.flatnonzero(np.isin(groups, ids[tr])), np.flatnonzero(np.isin(groups, ids[va]))


def metrics(y, pred):
    return {'mae': float(mean_absolute_error(y, pred)),
            'rmse': float(np.sqrt(mean_squared_error(y, pred))), 'r2': float(r2_score(y, pred))}


def pipeline(estimator, scale=False):
    steps = [('features', FunctionTransformer(add_features))]
    if scale:
        steps.append(('scale', StandardScaler()))
    return Pipeline(steps + [('model', estimator)])


def candidates(quick=False):
    models = {
        'Dummy mean': pipeline(DummyRegressor()),
        'Ridge': pipeline(Ridge(alpha=1.0), scale=True),
        'Gradient Boosting': pipeline(GradientBoostingRegressor(n_estimators=60 if quick else 600,
            learning_rate=.04, max_depth=3, min_samples_leaf=2, subsample=.85, random_state=SEED)),
    }
    if quick:
        return models, []
    models['Random Forest'] = pipeline(RandomForestRegressor(n_estimators=400, max_features=.9,
                                                            min_samples_leaf=1, random_state=SEED,n_jobs=4))
    models['SVR'] = pipeline(SVR(C=100, gamma=.1, epsilon=.1), scale=True)
    skipped = []
    try:
        from catboost import CatBoostRegressor
        models['CatBoost'] = pipeline(CatBoostRegressor(iterations=1100, depth=6, learning_rate=.04,
            loss_function='RMSE', random_seed=SEED, verbose=False, thread_count=4, allow_writing_files=False))
    except ImportError:
        skipped.append('CatBoost tidak terpasang')
    try:
        from xgboost import XGBRegressor
        models['XGBoost'] = pipeline(XGBRegressor(n_estimators=1000, max_depth=3, learning_rate=.035,
            subsample=.85, colsample_bytree=.9, reg_lambda=2, n_jobs=4, random_state=SEED, tree_method='hist'))
    except ImportError:
        skipped.append('XGBoost tidak terpasang')
    try:
        from lightgbm import LGBMRegressor
        models['LightGBM'] = pipeline(LGBMRegressor(n_estimators=800, learning_rate=.03,num_leaves=15,
            min_child_samples=10, reg_lambda=2, random_state=SEED,n_jobs=4,verbosity=-1))
    except ImportError:
        skipped.append('LightGBM tidak terpasang')
    return models, skipped


def cv_evaluate(model, train, folds):
    rows = []
    for rep, fold, ti, vi in folds:
        tr, va = train.iloc[ti], train.iloc[vi]
        fit = clone(model).fit(tr[FEATURES],tr[TARGET])
        rows.append({'repeat':rep,'fold':fold, **metrics(va[TARGET],fit.predict(va[FEATURES]))})
    return rows


def summarize_cv(name, scores):
    return {'model':name, **{f'{m}_mean': float(np.mean([s[m] for s in scores])) for m in ['mae','rmse','r2']},
            'rmse_std':float(np.std([s['rmse'] for s in scores],ddof=1))}


def tune_models(models, selection, train, folds, trials, out):
    if trials == 0:
        return {}
    import optuna
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    # Only two strongest boosting baselines, chosen by TRAIN CV, never holdout.
    names = [r['model'] for r in sorted(selection,key=lambda r:r['rmse_mean'])
             if r['model'] in ['CatBoost','XGBoost','LightGBM','Gradient Boosting']][:2]
    best = {}
    for name in names:
        print(f'TUNING {name}: {trials} trials x {len(folds)} folds',flush=True)
        def objective(trial):
            p = {'learning_rate':trial.suggest_float('learning_rate',.015,.10,log=True)}
            if name == 'CatBoost':
                p.update(iterations=trial.suggest_int('iterations',400,1000,step=100),
                         depth=trial.suggest_int('depth',4,7),l2_leaf_reg=trial.suggest_float('l2_leaf_reg',1,15,log=True))
            elif name == 'LightGBM':
                p.update(n_estimators=trial.suggest_int('n_estimators',300,900,step=100),
                         num_leaves=trial.suggest_int('num_leaves',8,32),
                         min_child_samples=trial.suggest_int('min_child_samples',5,25),
                         reg_lambda=trial.suggest_float('reg_lambda',.1,10,log=True))
            else:
                p.update(n_estimators=trial.suggest_int('n_estimators',300,900,step=100),
                         max_depth=trial.suggest_int('max_depth',2,5),subsample=trial.suggest_float('subsample',.65,1.0))
                if name == 'XGBoost':
                    p['reg_lambda'] = trial.suggest_float('reg_lambda',.1,10,log=True)
                else:
                    p['min_samples_leaf'] = trial.suggest_int('min_samples_leaf',1,6)
            model = clone(models[name]).set_params(**{'model__'+k:v for k,v in p.items()})
            return float(np.mean([s['rmse'] for s in cv_evaluate(model,train,folds)]))
        study = optuna.create_study(direction='minimize',sampler=optuna.samplers.TPESampler(seed=SEED))
        study.optimize(objective,n_trials=trials)
        tuned = clone(models[name]).set_params(**{'model__'+k:v for k,v in study.best_params.items()})
        models[name+' + Optuna'] = tuned
        scores = cv_evaluate(tuned,train,folds)
        selection.append(summarize_cv(name+' + Optuna',scores))
        study.trials_dataframe().to_csv(out/'results'/('tuning_'+name.replace(' ','_')+'.csv'),index=False)
        best[name] = {'params':study.best_params,'cv_rmse':study.best_value,'trials':trials}
    return best


def duplicate_experiment(raw_train, repeats, quick, out):
    fixed = pipeline(GradientBoostingRegressor(n_estimators=40 if quick else 500,learning_rate=.05,
                        max_depth=3,min_samples_leaf=2,subsample=.85,random_state=SEED))
    rows, oof, manifest = [], [], []
    for rep,fold,ti,vi in grouped_folds(raw_train,5,repeats):
        val = raw_train.iloc[vi].drop_duplicates(subset=FEATURES+[TARGET])
        regimes = prepare_dedup_regimes(raw_train.iloc[ti])
        for idx in raw_train.iloc[vi].index:
            manifest.append({'source_row':int(idx),'repeat':rep,'validation_fold':fold})
        for regime,train in regimes.items():
            model = clone(fixed).fit(train[FEATURES],train[TARGET])
            pred = model.predict(val[FEATURES])
            rows.append({'repeat':rep,'fold':fold,'regime':regime,'n_train':len(train),'n_val':len(val),
                         **metrics(val[TARGET],pred)})
            for idx,actual,p,age in zip(val.index,val[TARGET],pred,val.age):
                oof.append({'source_row':int(idx),'repeat':rep,'fold':fold,'regime':regime,
                            'actual':float(actual),'predicted':float(p),'age':int(age)})
        print(f'DUPLICATE {rep+1}/{repeats} fold {fold+1}/5',flush=True)
    results = pd.DataFrame(rows)
    results.to_csv(out/'results'/'paired_folds.csv',index=False)
    pd.DataFrame(oof).to_csv(out/'results'/'paired_oof.csv',index=False)
    pd.DataFrame(manifest).to_csv(out/'results'/'cv_manifest.csv',index=False)
    baseline = results.query("regime == 'raw'").sort_values(['repeat','fold']).rmse.to_numpy()
    summary = []
    for regime in ['raw','exact_dedup','feature_consolidated']:
        r = results[results.regime==regime].sort_values(['repeat','fold'])
        stat = corrected_difference(r.rmse.to_numpy()-baseline)
        summary.append({'regime':regime,'n_train_mean':float(r.n_train.mean()),
                        **{m+'_mean':float(r[m].mean()) for m in ['rmse','mae','r2']},
                        'delta_rmse_vs_raw':stat['delta'],'ci_low':stat['ci_low'],'ci_high':stat['ci_high'],
                        'p_uncorrected':stat['p'],'p_holm':stat['p']})
    # Holm correction across the two predeclared comparisons against raw.
    indices = sorted([1,2],key=lambda i:summary[i]['p_uncorrected'])
    previous = 0
    for rank,idx in enumerate(indices):
        previous = max(previous,min(1.,(2-rank)*summary[idx]['p_uncorrected']))
        summary[idx]['p_holm'] = previous
    pd.DataFrame(summary).to_csv(out/'results'/'duplicate_summary.csv',index=False)
    return summary


def cluster_bootstrap_mae(frame, rng, count=1000):
    clusters = [x.error_abs.to_numpy() for _,x in frame.groupby('x_group')]
    if not clusters:
        return None,None
    samples = []
    for _ in range(count):
        sample = np.concatenate([clusters[i] for i in rng.integers(0,len(clusters),size=len(clusters))])
        samples.append(sample.mean())
    return [float(v) for v in np.quantile(samples,[.025,.975])]


def plot_results(report, out):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({'font.size':10,'axes.spines.top':False,'axes.spines.right':False})
    df = pd.DataFrame(report['scatter'])
    fig,axes = plt.subplots(1,2,figsize=(11,4))
    for label in AGE_LABELS:
        g = df[df.group==label]
        axes[0].scatter(g.actual,g.predicted,label=label+' hari',s=20,alpha=.65)
    axes[0].plot([0,85],[0,85],'k--',lw=1)
    axes[0].set(xlabel='Aktual (MPa)',ylabel='Prediksi (MPa)',title=report['winner'])
    axes[0].legend(fontsize=8)
    axes[1].scatter(df.age,df.predicted-df.actual,s=20,alpha=.6,color='#087f8c')
    axes[1].axhline(0,color='black',linestyle='--',lw=1)
    axes[1].set(xlabel='Umur beton (hari)',ylabel='Prediksi - aktual (MPa)',title='Residual holdout, tanpa pemotongan umur')
    fig.tight_layout(); fig.savefig(out/'figures'/'holdout.png',dpi=200);plt.close(fig)
    fig,ax = plt.subplots(figsize=(8,4))
    ages = pd.DataFrame(report['age_metrics'])
    ax.bar(ages.group,ages.mae,color='#087f8c')
    for i,r in ages.iterrows(): ax.text(i,r.mae+.15,f'n={int(r.n)}',ha='center')
    ax.set(xlabel='Umur beton (hari)',ylabel='MAE (MPa)',title='Galat per umur pada holdout yang sama')
    fig.tight_layout();fig.savefig(out/'figures'/'age_errors.png',dpi=200);plt.close(fig)
    fig,ax = plt.subplots(figsize=(8,4))
    sel = sorted(report['selection'],key=lambda r:r['rmse_mean'],reverse=True)
    ax.barh([r['model'] for r in sel],[r['rmse_mean'] for r in sel],color='#d28122')
    ax.set(xlabel='RMSE CV training (MPa), lebih kecil lebih baik',title='Seleksi model (bukan skor holdout)')
    fig.tight_layout();fig.savefig(out/'figures'/'model_selection.png',dpi=200);plt.close(fig)


def run(output=ROOT/'artifacts', quick=False, trials=24, repeats=10):
    started = time.perf_counter()
    out = Path(output)
    for d in ['models','results','figures']: (out/d).mkdir(parents=True,exist_ok=True)
    raw = load_data(ROOT/'data'/'Concrete_Data.xls')
    if raw.isna().any().any() or not np.isfinite(raw.to_numpy()).all():
        raise ValueError('Dataset tidak valid: missing/non-finite ditemukan.')
    groups = feature_groups(raw)
    ids = np.unique(groups)
    # Unstratified random GROUP holdouts preserve group exchangeability.
    # Stratified-by-age folds are used for training CV only.
    development_ids,test_ids = train_test_split(ids,test_size=.2,random_state=SEED)
    train_ids,cal_ids = train_test_split(development_ids,test_size=.2,random_state=SEED+1)
    assert set(train_ids).isdisjoint(test_ids) and set(cal_ids).isdisjoint(test_ids) and set(train_ids).isdisjoint(cal_ids)
    raw_train = raw.loc[groups.isin(train_ids)].copy()
    train = raw_train.drop_duplicates()
    cal = raw.loc[groups.isin(cal_ids)].drop_duplicates()
    test = raw.loc[groups.isin(test_ids)].drop_duplicates()
    manifest = raw.copy()
    manifest.insert(0,'source_row',raw.index)
    manifest['x_group'] = groups
    manifest['partition'] = np.where(groups.isin(test_ids),'test',np.where(groups.isin(cal_ids),'calibration','train'))
    manifest['exact_duplicate'] = raw.duplicated()
    manifest.to_csv(out/'results'/'split_manifest.csv',index=False)
    audit = analyze_duplicates(raw)
    audit['missing_values'] = 0
    audit['age_min'] = int(raw.age.min());audit['age_max'] = int(raw.age.max())
    print('AUDIT',audit,flush=True)
    folds = list(grouped_folds(train,5,1))
    models,skipped = candidates(quick)
    selection,cv_records = [],[]
    for name,model in models.items():
        scores = cv_evaluate(model,train,folds)
        selection.append(summarize_cv(name,scores))
        cv_records.extend([{'model':name,**s} for s in scores])
        print('MODEL',selection[-1],flush=True)
    params = tune_models(models,selection,train,folds,trials if not quick else 0,out)
    selection.sort(key=lambda r:r['rmse_mean'])
    winner = selection[0]['model']
    # Decision is frozen before reading calibration/test y in any metrics.
    save_json(out/'results'/'selection_frozen.json',{'winner':winner,'selection':selection,'params':params,'seed':SEED})
    pd.DataFrame(selection).to_csv(out/'results'/'model_comparison.csv',index=False)
    pd.DataFrame(cv_records).to_csv(out/'results'/'selection_folds.csv',index=False)
    paired = duplicate_experiment(raw_train,repeats,quick,out)
    best = clone(models[winner]).fit(train[FEATURES],train[TARGET])
    p_cal = best.predict(cal[FEATURES])
    # Max residual per X group avoids treating repeated measurements as independent.
    cal_scores = pd.DataFrame({'group':groups.loc[cal.index], 'score':np.abs(cal[TARGET].to_numpy()-p_cal)})
    grouped_scores = cal_scores.groupby('group').score.max()
    q = conformal_quantile(grouped_scores.to_numpy(),.1)
    cal_scores.to_csv(out/'results'/'calibration_scores.csv',index=False)
    prediction = best.predict(test[FEATURES])
    test_metrics = metrics(test[TARGET],prediction)
    result = test.copy()
    result.insert(0,'source_row',test.index)
    result['x_group'] = groups.loc[test.index]
    result['actual'] = test[TARGET]
    result['predicted'] = prediction
    result['lower'] = prediction-q
    result['upper'] = prediction+q
    result['residual'] = prediction-result.actual
    result['error_abs'] = result.residual.abs()
    result['group'] = age_groups(result.age).astype(str)
    result['covered'] = (result.actual >= result.lower) & (result.actual <= result.upper)
    result.to_csv(out/'results'/'test_predictions.csv',index=False)
    # All candidate holdouts are diagnostics only; cannot change frozen winner.
    all_test = []
    for name,model in models.items():
        fitted = best if name==winner else clone(model).fit(train[FEATURES],train[TARGET])
        all_test.append({'model':name, **metrics(test[TARGET],fitted.predict(test[FEATURES]))})
    pd.DataFrame(all_test).to_csv(out/'results'/'holdout_models.csv',index=False)
    paired_test = []
    for regime,frame in prepare_dedup_regimes(raw_train).items():
        fitted = clone(models[winner]).fit(frame[FEATURES],frame[TARGET])
        paired_test.append({'regime':regime,'n_train':len(frame),**metrics(test[TARGET],fitted.predict(test[FEATURES]))})
    pd.DataFrame(paired_test).to_csv(out/'results'/'holdout_regimes.csv',index=False)
    rng = np.random.default_rng(SEED)
    ages = []
    for group in AGE_LABELS:
        r = result[result.group==group]
        low,high = cluster_bootstrap_mae(r,rng,200 if quick else 2000)
        ages.append({'group':group,'n':len(r), 'n_groups':int(r.x_group.nunique()),
                     'mae':float(r.error_abs.mean()) if len(r) else None,
                     'rmse':float(np.sqrt(np.mean(r.residual**2))) if len(r) else None,
                     'bias':float(r.residual.mean()) if len(r) else None,
                     'mae_ci_low':low,'mae_ci_high':high,
                     'coverage':float(r.covered.mean()) if len(r) else None})
    pd.DataFrame(ages).to_csv(out/'results'/'age_metrics.csv',index=False)
    perm = permutation_importance(best,test[FEATURES],test[TARGET],n_repeats=2 if quick else 20,
                                  scoring='neg_root_mean_squared_error',random_state=SEED,n_jobs=1)
    importance = sorted([{'feature':f,'importance':float(v),'std':float(s)}
                         for f,v,s in zip(FEATURES,perm.importances_mean,perm.importances_std)],
                         key=lambda r:r['importance'],reverse=True)
    pd.DataFrame(importance).to_csv(out/'results'/'permutation_importance.csv',index=False)
    shap_result = {'available':False,'method':'not_run','features':[],
                   'note':'SHAP tidak dijalankan pada smoke test.'}
    if not quick:
        try:
            transformed = add_features(test[FEATURES])
            estimator = best.named_steps['model']
            if estimator.__class__.__name__ == 'CatBoostRegressor':
                from catboost import Pool
                values = estimator.get_feature_importance(Pool(transformed),type='ShapValues')[:,:-1]
                method = 'CatBoost native Tree SHAP'
            else:
                import shap
                explainer = shap.TreeExplainer(estimator)
                values = explainer.shap_values(transformed)
                method = 'Tree SHAP (tree_path_dependent)'
            shap_result = {'available':True,'method':method,
                           'features':sorted([{'feature':f,'mean_abs_shap':float(v)}
                              for f,v in zip(transformed.columns,np.abs(values).mean(axis=0))],
                              key=lambda r:r['mean_abs_shap'],reverse=True),
                           'note':'Atribusi model, bukan sebab-akibat. Fitur rasio berkorelasi dengan komponen asal.'}
            pd.DataFrame(values,columns=transformed.columns,index=test.index).to_csv(out/'results'/'shap_values.csv',index_label='source_row')
        except (ImportError,ValueError,TypeError,NotImplementedError) as exc:
            shap_result = {'available':False,'method':'unavailable','features':[],'note':str(exc)}
    ranges = {f:[float(train[f].min()),float(train[f].max()),float(train[f].median())] for f in FEATURES}
    conformal = {'level':.9,'q':q,'coverage_test':float(result.covered.mean()),
                 'coverage_test_groups':float(result.groupby('x_group').covered.all().mean()),
                 'n_calibration':int(len(grouped_scores)),'calibration_rows':len(cal),
                 'unit':'max_absolute_residual_per_X_group',
                 'note':'Nominal 90% di bawah exchangeability kelompok; bukan jaminan untuk umur atau campuran tertentu, khususnya OOD.'}
    refs = [{'authors':'I-Cheng Yeh','year':1998,
             'title':'Modeling of strength of high-performance concrete using artificial neural networks (UCI Dataset ID 165)',
             'url':'https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength',
             'note':'Dataset primer 1.030 sampel, 8 fitur komposisi + umur, target kuat tekan (MPa).'}]
    ref_path = ROOT / 'docs' / 'references.json'
    if ref_path.exists():
        for item in json.loads(ref_path.read_text(encoding='utf-8')):
            refs.append({
                'id': item.get('id', ''),
                'authors': item.get('authors', ''),
                'year': item.get('year', ''),
                'title': item.get('title', ''),
                'url': item.get('url', ''),
                'note': item.get('application', ''),
                'access': item.get('access', ''),
                'method': item.get('method', ''),
                'limitations': item.get('limitations', ''),
            })
    report = {'title':TITLE,'run_id':datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ'),
              'audit':audit,'protocol':{'description':'Split kelompok X 64/16/20; seleksi 5-fold CV train; paired duplicate study 10x5 CV fixed Gradient Boosting.',
                 'seed':SEED,'train_n':len(train),'raw_train_n':len(raw_train),'calibration_n':len(cal),'test_n':len(test),
                 'train_groups':len(train_ids),'calibration_groups':len(cal_ids),'test_groups':len(test_ids),
                 'cv_folds':5,'cv_repeats':repeats,'group_overlap':0,
                 'limitations':['Satu dataset UCI; belum divalidasi pada material lokal.',
                    'Kelompok ditentukan oleh delapan fitur termasuk umur. Resep sama pada umur berbeda dapat melintasi split; bukan bukti generalisasi ke resep sepenuhnya baru.',
                    'CI/uji t CV memakai koreksi Nadeau–Bengio dan Holm dua perbandingan, tetap aproksimasi. Bukan LMM dan bukan reproduksi penuh referensi 6.',
                    'CV seleksi/tuning bersifat internal dan dapat optimistis; hanya holdout final untuk estimasi performa.',
                    'Konsolidasi median mengubah target pelatihan, hanya sensitivitas; pengukuran berbeda tetap ada di evaluasi.',
                    'Tidak ada penghapusan outlier umur. Prediksi bukan pengganti uji tekan atau sertifikasi struktur.']},
              'selection':selection,'winner':winner,'test_metrics':test_metrics,'conformal':conformal,
              'paired':paired,'paired_holdout':paired_test,'holdout_models':all_test,'age_metrics':ages,
              'scatter':result[['actual','predicted','age','group']].to_dict('records'),
              'importance':importance,'shap':shap_result,'ranges':ranges,'references':refs,'downloads':[],
              'skipped_models':skipped,'tuning':params}
    report['protocol']['description'] = f'Split kelompok X 64/16/20; seleksi 5-fold CV train; studi duplikat {repeats}x5 CV fixed Gradient Boosting.'
    report['downloads'] = [{'name':p.name,'url':'/api/download/'+p.name} for p in sorted((out/'results').glob('*.csv'))]
    joblib.dump({'model':best,'q':q,'level':.9,'ranges':ranges,'winner':winner,'features':FEATURES,
                 'training_only':True,'train_rows':train.index.tolist()},out/'models'/'bundle.joblib')
    versions = {}
    for package in ['numpy','pandas','scikit-learn','scipy','catboost','xgboost','lightgbm','optuna','shap','joblib','fastapi','uvicorn','xlrd']:
        try: versions[package] = importlib.metadata.version(package)
        except importlib.metadata.PackageNotFoundError: pass
    report['reproducibility'] = {'python':platform.python_version(),'versions':versions,
            'dataset_sha256':hashlib.sha256((ROOT/'data'/'Concrete_Data.xls').read_bytes()).hexdigest(),
            'quick':quick,'trials_per_tuned_model':trials if not quick else 0,'elapsed_seconds':time.perf_counter()-started,
            'source_sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in ['experiment.py','utils.py']}}
    plot_results(report,out)
    save_json(out/'results'/'report.json',report)
    print('FINAL',winner,test_metrics,'CONFORMAL',conformal,flush=True)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'artifacts')
    parser.add_argument('--quick',action='store_true')
    parser.add_argument('--trials',type=int,default=24)
    parser.add_argument('--repeats',type=int,default=10)
    args = parser.parse_args()
    run(args.output,args.quick,args.trials,args.repeats)
