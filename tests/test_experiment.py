import importlib.util
import numpy as np
from pathlib import Path
from utils import load_data, FEATURES


def test_experiment_folds_keep_equal_feature_groups_together():
    assert importlib.util.find_spec('experiment') is not None
    from experiment import grouped_folds
    data = load_data()
    folds = list(grouped_folds(data, n_splits=5, repeats=2, seed=42))
    assert len(folds) == 10
    for repeat, fold, train, val in folds:
        a = set(data.iloc[train][FEATURES].apply(tuple, axis=1))
        b = set(data.iloc[val][FEATURES].apply(tuple, axis=1))
        assert a.isdisjoint(b)
        assert len(train)+len(val) == len(data)


def test_experiment_smoke_writes_real_predictions_and_audit(tmp_path):
    assert importlib.util.find_spec('experiment') is not None
    from experiment import run
    report = run(Path(tmp_path), quick=True, trials=0, repeats=1)
    assert report['audit']['n_total'] == 1030
    assert report['protocol']['group_overlap'] == 0
    assert report['protocol']['test_n'] > 150
    assert len(report['scatter']) == report['protocol']['test_n']
    assert np.isfinite(report['test_metrics']['rmse'])
    assert (tmp_path/'models'/'bundle.joblib').exists()
    assert (tmp_path/'results'/'test_predictions.csv').exists()
    assert (tmp_path/'results'/'split_manifest.csv').exists()
    assert (tmp_path/'results'/'report.json').exists()
    assert report['conformal']['n_calibration'] > 100
    assert report['conformal']['unit'] == 'max_absolute_residual_per_X_group'
