'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const appPath = path.join(__dirname, '..', 'static', 'app.js');
const api = () => {
  assert.ok(fs.existsSync(appPath), 'static/app.js must implement the frontend');
  return require(appPath);
};

const header = 'cement,slag,fly_ash,water,superplasticizer,coarse_agg,fine_agg,age';
const sample = '350,100,0,180,6,970,770,28';

test('CSV validation rejects missing/duplicate headers, ragged rows, invalid values and oversize batches', () => {
  const {parseCSV} = api();
  for (const [text, pattern] of [
    ['cement,water\n350,180', /header.*slag/i],
    [header + ',cement\n' + sample + ',350', /duplikat/i],
    [header + '\n350,100', /kolom/i],
    [header + '\n' + sample.replace('350', ''), /cement/i],
    [header + '\n' + sample.replace('350', '-1'), /cement/i],
    [header + '\n' + sample.replace('350', '0'), /cement/i],
    [header + '\n' + sample.replace('180', '0'), /water/i],
    [header + '\n' + sample.replace('350', 'Infinity'), /cement/i],
    [header + '\n' + sample.replace('350', '0x15'), /cement/i],
    [header + '\n' + sample.replace(',28', ',28.5'), /age/i],
    [header + '\n' + sample.replace(',28', ',366'), /age/i],
    [header + '\n' + sample.replace(',28', ',0'), /age/i],
    [header + '\n' + sample.replace('350', '"350'), /kutip/i],
    [header + '\n' + sample.replace('350', '"350"x'), /kutip/i],
    [header + '\n' + Array(501).fill(sample).join('\n'), /500/],
  ]) assert.throws(() => parseCSV(text), pattern);
  assert.equal(parseCSV(header + '\n' + Array(500).fill(sample).join('\n')).length, 500);
  assert.equal(parseCSV(header + '\n' + sample.replace('350', '3.5e2'))[0].cement, 350);
});

test('Research shell provides four navigable views, eight labeled inputs and honest loading states', () => {
  const htmlPath = path.join(__dirname, '..', 'static', 'index.html');
  assert.ok(fs.existsSync(htmlPath), 'Research shell must exist');
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.match(html, /<html lang="id"/);
  for (const view of ['overview', 'predict', 'duplicates', 'methods']) {
    assert.match(html, new RegExp('href="#' + view + '"'));
    assert.match(html, new RegExp('id="view-' + view + '"'));
  }
  for (const key of header.split(',')) {
    assert.match(html, new RegExp('label for="' + key + '"'));
    assert.match(html, new RegExp('id="' + key + '"[^>]*type="number"'));
  }
  assert.match(html, /id="csv-file"[^>]*type="file"/);
  assert.match(html, /id="report-status"[^>]*role="status"/);
  assert.match(html, /id="predict-status"[^>]*role="status"/);
  assert.match(html, /id="batch-status"[^>]*role="status"/);
  assert.match(html, /split conformal/i);
  assert.match(html, /sertifikasi struktur/i);
  assert.doesNotMatch(html, /<script[^>]*src="https?:/);
  assert.doesNotMatch(html, /<link[^>]*href="https?:/);
});

test('Editorial industrial stylesheet uses offline web fonts, warm off-white/navy/amber/teal tokens and responsive breakpoints', () => {
  const cssPath = path.join(__dirname, '..', 'static', 'style.css');
  assert.ok(fs.existsSync(cssPath), 'static/style.css must exist');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.doesNotMatch(css, /\b(Inter|Roboto|Arial|Open Sans)\b/i);
  assert.match(css, /@font-face[\s\S]*Barlow Condensed/);
  assert.match(css, /@font-face[\s\S]*Manrope/);
  assert.match(css, /--bg:\s*#f4efe6/i);
  assert.match(css, /--navy:\s*#132235/i);
  assert.match(css, /--amber:\s*#c8741b/i);
  assert.match(css, /--teal:\s*#0f6b6d/i);
  assert.match(css, /@media\s*\(max-width:\s*920px\)/);
  assert.match(css, /@media\s*\(max-width:\s*640px\)/);
});

test('CSV import reads BOM, reordered headers, CRLF, quoted fields and extra multiline metadata', () => {
  const rows = api().parseCSV('\ufeffage,cement,slag,fly_ash,water,superplasticizer,coarse_agg,fine_agg,note\r\n"28","350",100,0,180,6,970,770,"batch A, \"\"quoted\"\"\r\nsecond line"\r\n');
  assert.deepEqual(rows, [{cement:350, slag:100, fly_ash:0, water:180, superplasticizer:6, coarse_agg:970, fine_agg:770, age:28}]);
});

test('SVG chart builders, CSV export and batch state produce escaped inline graphics and round-trip CSV', () => {
  const m = api();
  const bar = m.selectionChartSVG([{model:'ExtraTrees <1>', rmse_mean:4.41, rmse_std:0.31}], 'ExtraTrees <1>');
  const scatter = m.scatterChartSVG([{actual:38.2, predicted:39.1, age:28, group:'28 hari'}]);
  const importance = m.importanceChartSVG([{feature:'cement', importance:0.32, std:0.02}], {available:true, features:[{feature:'cement', mean_abs_shap:5.1}]});
  const paired = m.pairedChartSVG([{regime:'Data mentah', rmse_mean:4.12, delta_rmse_vs_raw:0, ci_low:0, ci_high:0}]);
  const age = m.ageChartSVG([{group:'28 hari', n:70, mae:3.2, rmse:4.3, bias:-0.1, mae_ci_low:2.6, mae_ci_high:3.8, coverage:0.9}]);
  for (const svg of [bar, scatter, importance, paired, age]) assert.match(svg, /^<svg[\s\S]*<\/svg>$/);
  assert.doesNotMatch(bar, /<1>/);
  assert.match(bar, /&lt;1&gt;/);
  const out = m.predictionsToCSV([{cement:350, slag:100, fly_ash:0, water:180, superplasticizer:6, coarse_agg:970, fine_agg:770, age:28}], [{prediction:42.5, lower:35.1, upper:49.9, water_binder_ratio:0.4, warnings:['uji, "kutip"\nbaris 2']}]);
  assert.equal(m.parseCSV(out).length, 1);
  assert.match(out, /"uji, ""kutip""\nbaris 2"/);
});

test('API client and DOM renderer populate real report metrics, switch views, submit predictions and surface HTTP 422 details', async () => {
  const m = api();
  assert.equal(typeof m.renderReport, 'function');
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push([url, opts]);
    if (url === '/api/health') return {ok:true, status:200, json:async () => ({status:'ok'})};
    if (url === '/api/report') return {ok:true, status:200, json:async () => ({
      title:'Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton',
      run_id:'run-20261109',
      audit:{n_total:1030, n_exact_duplicates:25, n_unique_exact:1005, n_unique_features:996, n_conflicting_feature_groups:9},
      protocol:{description:'Stratified split + 5x3 CV', seed:42, train_n:640, calibration_n:160, test_n:205, cv_folds:5, cv_repeats:3, limitations:['Marginal coverage']},
      selection:[{model:'HistGBR', rmse_mean:4.25, rmse_std:0.28, mae_mean:3.1, r2_mean:0.93}],
      winner:'HistGBR',
      test_metrics:{mae:3.02, rmse:4.11, r2:0.94},
      conformal:{level:0.9, q:6.4, coverage_test:0.912, n_calibration:160},
      paired:[{regime:'Dedup eksak', n_train_mean:804, rmse_mean:4.25, mae_mean:3.1, r2_mean:0.93, delta_rmse_vs_raw:0.19, ci_low:0.05, ci_high:0.33, p_holm:0.012}],
      age_metrics:[{group:'28 hari', n:72, mae:2.9, rmse:3.8, bias:-0.1, mae_ci_low:2.4, mae_ci_high:3.5, coverage:0.917}],
      scatter:[{actual:40.2, predicted:39.8, age:28, group:'28 hari'}],
      importance:[{feature:'cement', importance:0.34, std:0.02}],
      shap:{available:true, method:'TreeExplainer', features:[{feature:'cement', mean_abs_shap:5.4}], note:'SHAP dihitung pada himpunan uji.'},
      ranges:{cement:[102,540,272], slag:[0,359.4,22], fly_ash:[0,200.1,0], water:[121.8,247,185], superplasticizer:[0,32.2,6.4], coarse_agg:[801,1145,968], fine_agg:[594,992.6,779], age:[1,365,28]},
      references:[{authors:'Yeh, I.-C.', title:'Modeling of strength of high-performance concrete', year:1998, url:'https://doi.org/10.1016/S0008-8846(98)00165-3', note:'Dataset sumber'}],
      downloads:[{name:'perbandingan_model.csv', url:'/results/perbandingan_model.csv'}],
    })};
    if (url === '/api/predict') {
      const body = JSON.parse(opts.body);
      if (body.rows[0].cement > 900) return {ok:false, status:422, json:async () => ({detail:'Nilai cement di luar batas fisik yang diizinkan.'})};
      return {ok:true, status:200, json:async () => ({model:'HistGBR', level:0.9, predictions:[{prediction:44.8, lower:38.4, upper:51.2, water_binder_ratio:0.4, warnings:['Rentang wajar']}]})};
    }
    throw new Error('Unexpected URL ' + url);
  };
  const pred = await m.requestPrediction([{cement:350, slag:100, fly_ash:0, water:180, superplasticizer:6, coarse_agg:970, fine_agg:770, age:28}], fakeFetch);
  assert.equal(pred.predictions[0].prediction, 44.8);
  await assert.rejects(() => m.requestPrediction([{cement:950, slag:100, fly_ash:0, water:180, superplasticizer:6, coarse_agg:970, fine_agg:770, age:28}], fakeFetch), /batas fisik/);
  const nodes = {};
  const doc = {
    getElementById: id => (nodes[id] = nodes[id] || {id, innerHTML:'', textContent:'', hidden:false, disabled:false, className:'', querySelector:() => (nodes[id + ':tbody'] = nodes[id + ':tbody'] || {innerHTML:''})}),
    querySelectorAll: sel => sel === '.nav-tab'
      ? ['overview','predict','duplicates','methods'].map(v => (nodes['tab:' + v] = nodes['tab:' + v] || {dataset:{view:v}, classList:{toggle(){}}, setAttribute(){}, removeAttribute(){}}))
      : [],
  };
  const report = await (await fakeFetch('/api/report')).json();
  m.renderReport(doc, report);
  assert.match(nodes['overview-metrics'].innerHTML, /HistGBR/);
  assert.match(nodes['audit-cards'].innerHTML, /1005/);
  assert.match(nodes['selection-table:tbody'].innerHTML, /4\.25/);
  assert.match(nodes['paired-table:tbody'].innerHTML, /0\.012/);
  assert.match(nodes['age-table:tbody'].innerHTML, /91\.7%/);
  m.activateView(doc, 'duplicates');
  assert.equal(nodes['view-duplicates'].hidden, false);
  assert.equal(nodes['view-overview'].hidden, true);
});

test('New v2.1 helpers build curve/SHAP SVGs, batch weights, K-grades and shareable URLs cleanly', async () => {
  const m = api();
  const row = {cement:350, slag:100, fly_ash:0, water:180, superplasticizer:6, coarse_agg:970, fine_agg:770, age:28};
  const curveSvg = m.ageCurveChartSVG([
    {age:1, prediction:15, lower:9.1, upper:20.9},
    {age:7, prediction:34, lower:28.1, upper:39.9},
    {age:28, prediction:52.6, lower:46.7, upper:58.5},
  ], 28, 30);
  const localSvg = m.localShapChartSVG({
    available:true,
    base_value:35.8,
    contributions:[
      {feature:'age', label:'Umur <script>', value:28, shap_value:8.4},
      {feature:'water', label:'Air', value:180, shap_value:-2.1},
    ],
  });
  assert.match(curveSvg, /^<svg[\s\S]*Target 30\.0 MPa[\s\S]*<\/svg>$/);
  assert.match(localSvg, /^<svg[\s\S]*&lt;script&gt;[\s\S]*<\/svg>$/);
  assert.doesNotMatch(localSvg, /<script>/);

  const calc = m.computeBatchWeights(row, 0.5, 40);
  assert.equal(calc.densityPerM3, 2376);
  assert.equal(calc.densityStatus, 'normal');
  assert.equal(calc.weights.cement, 175);
  assert.equal(calc.cementBags, 4.375);

  assert.equal(m.estimateKGrade(24.9).label, '≈ K-300');
  const qs = m.mixToSearchParams(row, 30);
  const parsed = m.searchParamsToMix('?' + qs);
  assert.equal(parsed.hasParams, true);
  assert.deepEqual(parsed.row, row);
  assert.equal(parsed.targetMpa, 30);

  const res = await m.requestAnalysis(row, 30, async (url, opts) => {
    assert.equal(url, '/api/analyze');
    const body = JSON.parse(opts.body);
    assert.equal(body.target_mpa, 30);
    return {ok:true, status:200, json:async () => ({model:'CatBoost', prediction:{prediction:52.6}})};
  });
  assert.equal(res.model, 'CatBoost');
});
