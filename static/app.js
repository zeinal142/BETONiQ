/* BETON / LAB — native, dependency-free research interface. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BetonLab = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FEATURES = ['cement', 'slag', 'fly_ash', 'water', 'superplasticizer', 'coarse_agg', 'fine_agg', 'age'];
  const VIEWS = ['overview', 'predict', 'duplicates', 'methods'];
  const PRESETS = {
    standar: {cement: 350, slag: 100, fly_ash: 0, water: 180, superplasticizer: 6, coarse_agg: 970, fine_agg: 770, age: 28},
    fly_ash: {cement: 250, slag: 0, fly_ash: 120, water: 160, superplasticizer: 8, coarse_agg: 1000, fine_agg: 780, age: 28},
    tinggi: {cement: 450, slag: 150, fly_ash: 0, water: 150, superplasticizer: 12, coarse_agg: 950, fine_agg: 720, age: 28},
    dini: {cement: 380, slag: 100, fly_ash: 0, water: 175, superplasticizer: 8, coarse_agg: 960, fine_agg: 750, age: 3},
  };
  const EXAMPLE = PRESETS.standar;

  function csvRecords(text) {
    const records = [];
    let record = [], value = '', quoted = false, afterQuote = false;
    const source = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (quoted) {
        if (ch === '"' && source[i + 1] === '"') { value += '"'; i += 1; }
        else if (ch === '"') { quoted = false; afterQuote = true; }
        else value += ch;
      } else if (ch === '"' && value.trim() === '' && !afterQuote) {
        quoted = true; value = '';
      } else if (ch === ',') {
        record.push(value); value = ''; afterQuote = false;
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && source[i + 1] === '\n') i += 1;
        record.push(value); records.push(record); record = []; value = ''; afterQuote = false;
      } else if (afterQuote && !/\s/.test(ch)) {
        throw new Error('CSV tidak valid: karakter setelah tanda kutip penutup.');
      } else if (ch === '"') {
        throw new Error('CSV tidak valid: tanda kutip di tengah nilai.');
      } else if (!afterQuote) value += ch;
    }
    if (quoted) throw new Error('CSV tidak valid: tanda kutip belum ditutup.');
    if (value !== '' || record.length || afterQuote) { record.push(value); records.push(record); }
    return records.filter(row => row.some(cell => cell.trim() !== ''));
  }

  function validateRow(row, rowNumber = 1) {
    const result = {};
    for (const key of FEATURES) {
      const raw = row[key];
      const text = String(raw == null ? '' : raw).trim();
      const value = Number(text);
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) || !Number.isFinite(value)) {
        throw new Error(`Baris ${rowNumber}: ${key} harus berupa angka hingga. Gunakan titik untuk desimal.`);
      }
      if (value < 0 || ((key === 'cement' || key === 'water') && value <= 0)) {
        throw new Error(`Baris ${rowNumber}: ${key} ${key === 'cement' || key === 'water' ? 'harus lebih besar dari nol' : 'tidak boleh negatif'}.`);
      }
      if (key === 'age' && (!Number.isInteger(value) || value < 1 || value > 365)) {
        throw new Error(`Baris ${rowNumber}: age harus bilangan bulat 1–365 hari.`);
      }
      result[key] = value;
    }
    return result;
  }

  function parseCSV(text) {
    const records = csvRecords(text);
    if (records.length < 2) throw new Error('CSV harus berisi header dan sedikitnya satu baris data.');
    const headers = records.shift().map(value => value.trim().toLowerCase());
    if (new Set(headers).size !== headers.length) throw new Error('CSV memiliki header duplikat.');
    const missing = FEATURES.filter(key => !headers.includes(key));
    if (missing.length) throw new Error(`Header wajib belum ada: ${missing.join(', ')}.`);
    if (records.length > 500) throw new Error('Maksimal 500 baris data per berkas. Pisahkan CSV menjadi beberapa berkas.');
    return records.map((record, index) => {
      if (record.length !== headers.length) throw new Error(`Baris ${index + 2}: jumlah kolom tidak sesuai header.`);
      return validateRow(Object.fromEntries(FEATURES.map(key => [key, record[headers.indexOf(key)]])), index + 2);
    });
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(value, digits = 2) {
    const num = Number(value);
    return Number.isFinite(num) ? num.toFixed(digits) : '—';
  }

  function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function predictionsToCSV(rows, predictions) {
    const headers = FEATURES.concat(['water_binder_ratio', 'prediction_mpa', 'lower_90_mpa', 'upper_90_mpa', 'warnings']);
    const lines = [headers.join(',')];
    rows.forEach((row, index) => {
      const pred = predictions[index] || {};
      const values = FEATURES.map(key => row[key]).concat([
        fmt(pred.water_binder_ratio, 3),
        fmt(pred.prediction, 2),
        fmt(pred.lower, 2),
        fmt(pred.upper, 2),
        Array.isArray(pred.warnings) ? pred.warnings.join('; ') : '',
      ]);
      lines.push(values.map(csvCell).join(','));
    });
    return lines.join('\r\n');
  }

  function selectionChartSVG(rows, winner) {
    const items = Array.isArray(rows) ? rows : [];
    const width = 560, rowH = 38, top = 26, left = 165, right = 88;
    const height = Math.max(120, top + items.length * rowH + 26);
    const max = Math.max(1, ...items.map(r => (Number(r.rmse_mean) || 0) + (Number(r.rmse_std) || 0)));
    const scale = value => left + ((Number(value) || 0) / max) * (width - left - right);
    const bars = items.map((row, idx) => {
      const y = top + idx * rowH;
      const w = Math.max(2, scale(row.rmse_mean) - left);
      const fill = row.model === winner ? '#5365e8' : '#b9c7de';
      const errLow = scale(Math.max(0, (Number(row.rmse_mean) || 0) - (Number(row.rmse_std) || 0)));
      const errHigh = scale((Number(row.rmse_mean) || 0) + (Number(row.rmse_std) || 0));
      return `<g transform="translate(0,${y})">
        <text x="${left - 10}" y="19" text-anchor="end" font-size="12" fill="#26364e">${escapeHTML(row.model)}</text>
        <rect x="${left}" y="5" width="${w.toFixed(1)}" height="20" rx="3" fill="${fill}" />
        <line x1="${errLow.toFixed(1)}" y1="15" x2="${errHigh.toFixed(1)}" y2="15" stroke="#42b8a6" stroke-width="2" />
        <text x="${(errHigh + 8).toFixed(1)}" y="19" font-size="11" fill="#8495af">${fmt(row.rmse_mean)} ± ${fmt(row.rmse_std)}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="presentation">${bars}</svg>`;
  }

  function scatterChartSVG(points) {
    const items = Array.isArray(points) ? points : [];
    const size = 360, pad = 44;
    const vals = items.flatMap(p => [Number(p.actual) || 0, Number(p.predicted) || 0]);
    const min = Math.min(0, ...vals), max = Math.max(80, ...vals);
    const scale = v => pad + ((v - min) / (max - min || 1)) * (size - pad * 2);
    const dots = items.map(p => {
      const x = scale(Number(p.actual) || 0);
      const y = size - scale(Number(p.predicted) || 0);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#5365e8" fill-opacity="0.72"><title>Aktual ${fmt(p.actual)} MPa, Prediksi ${fmt(p.predicted)} MPa (${escapeHTML(p.group || p.age)})</title></circle>`;
    }).join('');
    return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" role="presentation">
      <line x1="${pad}" y1="${size - pad}" x2="${size - pad}" y2="${pad}" stroke="#42b8a6" stroke-dasharray="5 4" stroke-width="1.8" />
      <rect x="${pad}" y="${pad}" width="${size - pad * 2}" height="${size - pad * 2}" fill="none" stroke="#dce5f4" />
      ${dots}
      <text x="${size / 2}" y="${size - 10}" text-anchor="middle" font-size="12" fill="#26364e">Kuat Tekan Aktual (MPa)</text>
      <text x="14" y="${size / 2}" text-anchor="middle" font-size="12" fill="#26364e" transform="rotate(-90 14 ${size / 2})">Prediksi (MPa)</text>
    </svg>`;
  }

  function importanceChartSVG(rows, shap) {
    const shapMap = new Map(((shap && shap.features) || []).map(item => [item.feature, Number(item.mean_abs_shap) || 0]));
    const items = Array.isArray(rows) ? rows : [];
    const width = 560, rowH = 34, left = 148, right = 110;
    const height = Math.max(120, 24 + items.length * rowH + 20);
    const max = Math.max(0.01, ...items.map(r => Number(r.importance) || 0));
    const bars = items.map((row, idx) => {
      const y = 18 + idx * rowH;
      const w = Math.max(2, ((Number(row.importance) || 0) / max) * (width - left - right));
      const shapVal = shapMap.has(row.feature) ? ` · |SHAP| ${fmt(shapMap.get(row.feature))}` : '';
      return `<g transform="translate(0,${y})">
        <text x="${left - 10}" y="17" text-anchor="end" font-size="12" fill="#26364e">${escapeHTML(row.feature)}</text>
        <rect x="${left}" y="3" width="${w.toFixed(1)}" height="18" rx="3" fill="#43bca9" />
        <text x="${(left + w + 8).toFixed(1)}" y="17" font-size="11" fill="#8495af">${fmt(row.importance, 3)}${escapeHTML(shapVal)}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="presentation">${bars}</svg>`;
  }

  function shapChartSVG(rows) {
    const items = Array.isArray(rows) ? [...rows].sort((a,b)=>Number(b.mean_abs_shap)-Number(a.mean_abs_shap)) : [];
    const width=560, left=152, right=70, rowH=29, height=Math.max(95,items.length*rowH+30);
    const maximum=Math.max(.001,...items.map(r=>Number(r.mean_abs_shap)||0));
    const bars=items.map((r,i)=>{
      const y=18+i*rowH, value=Number(r.mean_abs_shap)||0;
      const bw=Math.max(1,(value/maximum)*(width-left-right));
      return `<g transform="translate(0,${y})"><text x="${left-10}" y="16" font-size="11" text-anchor="end" fill="#42536c">${escapeHTML(r.feature)}</text><rect x="${left}" y="3" rx="3" width="${bw.toFixed(2)}" height="18" fill="${i===0?'#5266e9':'#9ea9e7'}"/><text x="${(left+bw+8).toFixed(1)}" y="16" fill="#7c8aa2" font-size="10">${fmt(value,2)}</text></g>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="TreeSHAP rerata nilai mutlak fitur">${bars}</svg>`;
  }

  function pairedChartSVG(rows) {
    const items = Array.isArray(rows) ? rows : [];
    const width = 640, rowH = 46, left = 175, right = 145;
    const height = Math.max(120, 24 + items.length * rowH + 20);
    const max = Math.max(1, ...items.map(r => Number(r.rmse_mean) || 0));
    const bars = items.map((row, idx) => {
      const y = 18 + idx * rowH;
      const w = Math.max(2, ((Number(row.rmse_mean) || 0) / max) * (width - left - right));
      return `<g transform="translate(0,${y})">
        <text x="${left - 10}" y="19" text-anchor="end" font-size="12" fill="#26364e">${escapeHTML(row.regime)}</text>
        <rect x="${left}" y="5" width="${w.toFixed(1)}" height="20" rx="3" fill="#8ea0c8" />
        <text x="${(left + w + 8).toFixed(1)}" y="19" font-size="11" fill="#8495af">${fmt(row.rmse_mean)} MPa (Δ ${fmt(row.delta_rmse_vs_raw)})</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="presentation">${bars}</svg>`;
  }

  function ageChartSVG(rows) {
    const items = Array.isArray(rows) ? rows : [];
    const width = 640, rowH = 46, left = 150, right = 155;
    const height = Math.max(130, 36 + items.length * rowH + 16);
    const max = Math.max(1, ...items.flatMap(r => [Number(r.mae) || 0, Number(r.rmse) || 0, Number(r.mae_ci_high) || 0]));
    const scale = v => ((Number(v) || 0) / max) * (width - left - right);
    const legend = `<g transform="translate(${left}, 12)">
      <rect x="0" y="0" width="10" height="10" rx="2" fill="#5365e8" />
      <text x="14" y="9" font-size="10" fill="#8495af" font-weight="600">MAE (MPa)</text>
      <rect x="90" y="0" width="10" height="10" rx="2" fill="#43bca9" />
      <text x="104" y="9" font-size="10" fill="#8495af" font-weight="600">RMSE (MPa)</text>
    </g>`;
    const bars = items.map((row, idx) => {
      const y = 34 + idx * rowH;
      const maeW = Math.max(2, scale(row.mae));
      const rmseW = Math.max(2, scale(row.rmse));
      return `<g transform="translate(0,${y})">
        <text x="${left - 10}" y="16" text-anchor="end" font-size="12" fill="#26364e">${escapeHTML(row.group)} (n=${escapeHTML(row.n)})</text>
        <rect x="${left}" y="2" width="${maeW.toFixed(1)}" height="11" rx="2" fill="#5365e8" />
        <rect x="${left}" y="16" width="${rmseW.toFixed(1)}" height="11" rx="2" fill="#43bca9" />
        <text x="${(left + Math.max(maeW, rmseW) + 8).toFixed(1)}" y="21" font-size="11" fill="#8495af">MAE ${fmt(row.mae)} / RMSE ${fmt(row.rmse)}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="presentation">${legend}${bars}</svg>`;
  }

  async function requestJSON(url, options, fetchImpl = typeof fetch === 'function' ? fetch : null) {
    if (!fetchImpl) throw new Error('Fetch API tidak tersedia.');
    const response = await fetchImpl(url, options);
    let payload = null;
    try { payload = await response.json(); } catch (_err) { payload = null; }
    if (!response.ok) {
      const detail = payload && payload.detail
        ? (typeof payload.detail === 'string' ? payload.detail : Array.isArray(payload.detail) ? payload.detail.map(x => `${(x.loc || []).slice(-1).join('')}: ${x.msg}`).join('; ') : JSON.stringify(payload.detail))
        : `Permintaan ke ${url} gagal (HTTP ${response.status}).`;
      throw new Error(detail);
    }
    return payload;
  }

  function requestPrediction(rows, fetchImpl) {
    const cleanRows = rows.map((row, idx) => validateRow(row, idx + 1));
    return requestJSON('/api/predict', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({rows: cleanRows}),
    }, fetchImpl);
  }

  function requestAnalysis(row, targetMpa = null, fetchImpl) {
    const cleanRow = validateRow(row, 1);
    const body = {row: cleanRow};
    if (targetMpa != null && Number.isFinite(Number(targetMpa)) && Number(targetMpa) >= 1) {
      body.target_mpa = Number(targetMpa);
    }
    return requestJSON('/api/analyze', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    }, fetchImpl);
  }

  function estimateKGrade(mpa) {
    const num = Number(mpa);
    if (!Number.isFinite(num) || num <= 0) return {kEquiv: 0, label: '—'};
    const kEquiv = num / 0.083;
    const rounded = Math.round(kEquiv / 5) * 5;
    return {kEquiv: Number(kEquiv.toFixed(1)), label: `≈ K-${rounded}`};
  }

  function computeBatchWeights(row, volumeM3 = 1, bagKg = 50) {
    const vol = Number(volumeM3);
    const safeVol = Number.isFinite(vol) && vol > 0 ? vol : 1;
    const safeBag = Number(bagKg) === 40 ? 40 : 50;
    const densityPerM3 = ['cement', 'slag', 'fly_ash', 'water', 'superplasticizer', 'coarse_agg', 'fine_agg']
      .reduce((acc, key) => acc + (Number(row[key]) || 0), 0);
    const densityStatus = densityPerM3 < 2150 ? 'low' : densityPerM3 > 2550 ? 'high' : 'normal';
    const weights = {};
    ['cement', 'slag', 'fly_ash', 'water', 'superplasticizer', 'coarse_agg', 'fine_agg'].forEach(key => {
      weights[key] = (Number(row[key]) || 0) * safeVol;
    });
    const totalMass = densityPerM3 * safeVol;
    const cementBags = weights.cement / safeBag;
    const binderMass = weights.cement + weights.slag + weights.fly_ash;
    return {
      volumeM3: safeVol,
      bagKg: safeBag,
      densityPerM3,
      densityStatus,
      totalMass,
      binderMass,
      cementBags,
      weights,
    };
  }

  function mixToSearchParams(row, targetMpa = null) {
    const params = new URLSearchParams();
    FEATURES.forEach(key => {
      if (row && row[key] != null) params.set(key, String(row[key]));
    });
    if (targetMpa != null && Number.isFinite(Number(targetMpa)) && Number(targetMpa) >= 1) {
      params.set('target', String(Number(targetMpa)));
    }
    return params.toString();
  }

  function searchParamsToMix(searchText) {
    const raw = String(searchText || '').replace(/^\?/, '');
    if (!raw) return {hasParams: false, row: null, targetMpa: null};
    const params = new URLSearchParams(raw);
    const hasAnyFeature = FEATURES.some(key => params.has(key));
    if (!hasAnyFeature) return {hasParams: false, row: null, targetMpa: null};
    const candidate = {};
    FEATURES.forEach(key => {
      candidate[key] = params.has(key) ? params.get(key) : EXAMPLE[key];
    });
    try {
      const clean = validateRow(candidate, 1);
      const tRaw = params.get('target');
      const tNum = tRaw != null && tRaw !== '' ? Number(tRaw) : null;
      const targetMpa = Number.isFinite(tNum) && tNum >= 1 && tNum <= 150 ? tNum : null;
      return {hasParams: true, row: clean, targetMpa};
    } catch (_err) {
      return {hasParams: false, row: null, targetMpa: null};
    }
  }

  function ageCurveChartSVG(curve, activeAge = 28, targetMpa = null) {
    const items = Array.isArray(curve)
      ? [...curve].sort((a, b) => Number(a.age) - Number(b.age))
      : [];
    if (!items.length) return '<p class="fine-print">Kurva umur belum tersedia.</p>';
    const width = 560, height = 248, padL = 52, padR = 26, padT = 22, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const tNum = Number(targetMpa);
    const hasTarget = targetMpa != null && Number.isFinite(tNum) && tNum > 0;
    const rawMax = Math.max(
      10,
      hasTarget ? tNum * 1.1 : 0,
      ...items.map(p => Number(p.upper) || Number(p.prediction) || 0)
    );
    const yMax = Math.ceil(rawMax / 10) * 10;
    const xAt = idx => items.length === 1 ? padL + plotW / 2 : padL + 14 + (idx / (items.length - 1)) * (plotW - 20);
    const yAt = val => padT + plotH - (Math.max(0, Number(val) || 0) / (yMax || 1)) * plotH;

    const gridSteps = [0, 0.25, 0.5, 0.75, 1];
    const grid = gridSteps.map(frac => {
      const val = yMax * frac;
      const y = yAt(val);
      return `<g>
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#e6ecf6" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#8495af">${val.toFixed(0)}</text>
      </g>`;
    }).join('');

    const upperPts = items.map((p, idx) => `${xAt(idx).toFixed(1)},${yAt(p.upper).toFixed(1)}`);
    const lowerPts = items.map((p, idx) => `${xAt(idx).toFixed(1)},${yAt(p.lower).toFixed(1)}`).reverse();
    const bandPoly = `<polygon points="${upperPts.concat(lowerPts).join(' ')}" fill="#5365e8" fill-opacity="0.13" />`;

    const linePts = items.map((p, idx) => `${xAt(idx).toFixed(1)},${yAt(p.prediction).toFixed(1)}`).join(' ');
    const targetLine = hasTarget
      ? `<g>
          <line x1="${padL}" y1="${yAt(tNum).toFixed(1)}" x2="${width - padR}" y2="${yAt(tNum).toFixed(1)}" stroke="#c8741b" stroke-dasharray="5 4" stroke-width="1.6" />
          <text x="${width - padR}" y="${(yAt(tNum) - 5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="700" fill="#c8741b">Target ${fmt(tNum, 1)} MPa</text>
        </g>`
      : '';

    const nodes = items.map((p, idx) => {
      const x = xAt(idx);
      const y = yAt(p.prediction);
      const isActive = Number(p.age) === Number(activeAge);
      const fill = isActive ? '#c8741b' : '#5365e8';
      const radius = isActive ? 5.2 : 3.8;
      const targetY = hasTarget ? yAt(tNum) : null;
      const nearTargetAbove = targetY != null && y > targetY && (y - targetY) < 22;
      const labelY = nearTargetAbove ? y + 16 : y - 9;
      return `<g>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="${fill}" stroke="#fff" stroke-width="1.6">
          <title>Umur ${escapeHTML(p.age)} hari: ${fmt(p.prediction)} MPa (${fmt(p.lower)}–${fmt(p.upper)} MPa)</title>
        </circle>
        <text x="${x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="10" font-weight="${isActive ? '800' : '600'}" fill="${isActive ? '#c8741b' : '#26364e'}" stroke="#fff" stroke-width="2.6" paint-order="stroke">${fmt(p.prediction, 1)}</text>
        <text x="${x.toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="10" font-weight="${isActive ? '800' : '600'}" fill="${isActive ? '#132235' : '#6c7d93'}">${escapeHTML(p.age)}h</text>
      </g>`;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="presentation">
      ${grid}
      ${bandPoly}
      ${targetLine}
      <polyline fill="none" stroke="#5365e8" stroke-width="2.4" stroke-linejoin="round" points="${linePts}" />
      ${nodes}
      <text x="12" y="${padT + plotH / 2}" text-anchor="middle" font-size="10" fill="#6c7d93" transform="rotate(-90 12 ${padT + plotH / 2})">Kuat Tekan (MPa)</text>
    </svg>`;
  }

  function localShapChartSVG(localShap) {
    if (!localShap || !localShap.available || !Array.isArray(localShap.contributions) || !localShap.contributions.length) {
      return '<p class="fine-print">Penjelasan SHAP lokal tidak tersedia untuk model ini.</p>';
    }
    const items = [...localShap.contributions].slice(0, 11);
    const width = 560, left = 175, right = 68, top = 28, rowH = 24;
    const height = Math.max(150, top + items.length * rowH + 22);
    const plotW = width - left - right;
    const zeroX = left + plotW * 0.5;
    const maxAbs = Math.max(0.5, ...items.map(item => Math.abs(Number(item.shap_value) || 0)));
    const halfW = plotW * 0.45;

    const header = `<text x="${zeroX.toFixed(1)}" y="15" text-anchor="middle" font-size="10" font-weight="700" fill="#6c7d93">Base model: ${fmt(localShap.base_value, 1)} MPa · Efek per variabel (MPa)</text>`;
    const axis = `<line x1="${zeroX.toFixed(1)}" y1="${top - 4}" x2="${zeroX.toFixed(1)}" y2="${height - 18}" stroke="#8d9db3" stroke-width="1.5" stroke-dasharray="3 2" /><text x="${zeroX.toFixed(1)}" y="${height - 5}" text-anchor="middle" font-size="9" font-weight="700" fill="#8291a5">0 MPa</text>`;

    const bars = items.map((item, idx) => {
      const sv = Number(item.shap_value) || 0;
      const y = top + idx * rowH;
      const barW = Math.max(2, (Math.abs(sv) / maxAbs) * halfW);
      const barX = sv >= 0 ? zeroX : zeroX - barW;
      const color = sv >= 0 ? '#0f6b6d' : '#c8741b';
      const valText = `${sv >= 0 ? '+' : ''}${fmt(sv, 2)}`;
      const textX = sv >= 0 ? zeroX + barW + 6 : zeroX - barW - 6;
      const anchor = sv >= 0 ? 'start' : 'end';
      return `<g transform="translate(0,${y})">
        <text x="${left - 10}" y="15" text-anchor="end" font-size="11" fill="#26364e">${escapeHTML(item.label || item.feature)}</text>
        <rect x="${barX.toFixed(1)}" y="3" width="${barW.toFixed(1)}" height="16" rx="3" fill="${color}" />
        <text x="${textX.toFixed(1)}" y="15" text-anchor="${anchor}" font-size="10" font-weight="700" fill="${color}">${valText}</text>
      </g>`;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="presentation">${header}${axis}${bars}</svg>`;
  }

  function activateView(doc, viewName) {
    const target = VIEWS.includes(viewName) ? viewName : 'overview';
    VIEWS.forEach(view => {
      const section = doc.getElementById('view-' + view);
      if (section) {
        section.hidden = view !== target;
        if (section.classList) section.classList.toggle('is-active', view === target);
      }
    });
    Array.from(doc.querySelectorAll('.nav-tab')).forEach(tab => {
      const active = tab.dataset && tab.dataset.view === target;
      if (tab.classList) tab.classList.toggle('is-active', active);
      if (active && tab.setAttribute) tab.setAttribute('aria-current', 'page');
      else if (tab.removeAttribute) tab.removeAttribute('aria-current');
    });
    return target;
  }

  function renderReport(doc, report) {
    if (!report || typeof report !== 'object') throw new Error('Laporan eksperimen kosong atau tidak valid.');
    if (report.title) doc.getElementById('report-title').textContent = report.title;
    const winnerTag = doc.getElementById('winner-tag');
    if (winnerTag) winnerTag.textContent = `Model terbaik · ${report.winner || '—'}`;
    const footerModel = doc.getElementById('footer-model');
    if (footerModel) footerModel.textContent = `Inference model · ${report.winner || '—'} · Run ${report.run_id || '—'}`;
    const downloadCount = doc.getElementById('downloads-count');
    if (downloadCount) downloadCount.textContent = `${(report.downloads || []).length} berkas`;

    if (report.run_id) doc.getElementById('run-badge').textContent = `Run ${report.run_id}`;
    const proto = report.protocol || {};
    if (proto.description) doc.getElementById('protocol-summary').textContent = proto.description;
    const tm = report.test_metrics || {};
    const conf = report.conformal || {};
    doc.getElementById('overview-metrics').innerHTML = [
      ['Model Terpilih', escapeHTML(report.winner || '—'), 'Berdasarkan RMSE CV terendah'],
      ['RMSE Uji Akhir', `${fmt(tm.rmse)} MPa`, `MAE ${fmt(tm.mae)} MPa`],
      ['Koefisien Determinasi Uji', fmt(tm.r2, 3), `n uji = ${escapeHTML(proto.test_n)}`],
      ['Cakupan Interval 90%', `${fmt((Number(conf.coverage_test) || 0) * 100, 1)}%`, `q = ±${fmt(conf.q)} MPa (n kal = ${escapeHTML(conf.n_calibration)})`],
    ].map(([label, value, sub]) => `<div class="metric-card"><span class="metric-label">${label}</span><strong class="metric-value">${value}</strong><span class="metric-sub">${sub}</span></div>`).join('');

    const audit = report.audit || {};
    doc.getElementById('audit-cards').innerHTML = [
      ['Total Baris Mentah', audit.n_total, 'Dataset asli UCI/Yeh'],
      ['Duplikat Eksak', audit.n_exact_duplicates, 'Baris identik penuh'],
      ['Unik Eksak', audit.n_unique_exact, 'Setelah dedup baris identik'],
      ['Komposisi Unik', audit.n_unique_features, '8 fitur komposisi + umur'],
      ['Grup Konflik Target', audit.n_conflicting_feature_groups, 'Komposisi sama, kuat tekan berbeda'],
    ].map(([label, value, sub]) => `<div class="mini-card"><span class="metric-label">${label}</span><strong class="metric-value">${escapeHTML(value)}</strong><span class="metric-sub">${sub}</span></div>`).join('');

    const selection = Array.isArray(report.selection) ? report.selection : [];
    doc.getElementById('selection-chart').innerHTML = selectionChartSVG(selection, report.winner);
    doc.getElementById('selection-table').querySelector('tbody').innerHTML = selection.map(row => `<tr class="${row.model === report.winner ? 'is-winner' : ''}">
      <td>${escapeHTML(row.model)}</td><td>${fmt(row.rmse_mean)}</td><td>${fmt(row.rmse_std)}</td><td>${fmt(row.mae_mean)}</td><td>${fmt(row.r2_mean, 3)}</td>
    </tr>`).join('');

    doc.getElementById('scatter-chart').innerHTML = scatterChartSVG(report.scatter || []);
    doc.getElementById('importance-chart').innerHTML = importanceChartSVG(report.importance || [], report.shap);
    doc.getElementById('shap-note').textContent = (report.shap && report.shap.note) || '';

    const paired = Array.isArray(report.paired) ? report.paired : [];
    doc.getElementById('paired-chart').innerHTML = pairedChartSVG(paired);
    doc.getElementById('paired-table').querySelector('tbody').innerHTML = paired.map(row => `<tr>
      <td>${escapeHTML(row.regime)}</td><td>${fmt(row.n_train_mean, 1)}</td><td>${fmt(row.rmse_mean)}</td><td>${fmt(row.mae_mean)}</td>
      <td>${fmt(row.r2_mean, 3)}</td><td>${fmt(row.delta_rmse_vs_raw, 3)}</td><td>[${fmt(row.ci_low, 3)}, ${fmt(row.ci_high, 3)}]</td>
      <td>${row.p_holm == null ? '—' : fmt(row.p_holm, 3)}</td>
    </tr>`).join('');

    const ages = Array.isArray(report.age_metrics) ? report.age_metrics : [];
    doc.getElementById('age-chart').innerHTML = ageChartSVG(ages);
    doc.getElementById('age-table').querySelector('tbody').innerHTML = ages.map(row => `<tr>
      <td>${escapeHTML(row.group)}</td><td>${escapeHTML(row.n)}</td><td>${fmt(row.mae)}</td>
      <td>[${fmt(row.mae_ci_low)}, ${fmt(row.mae_ci_high)}]</td><td>${fmt(row.rmse)}</td><td>${fmt(row.bias)}</td>
      <td>${fmt((Number(row.coverage) || 0) * 100, 1)}%</td>
    </tr>`).join('');

    doc.getElementById('protocol-list').innerHTML = [
      ['Seed Acak', proto.seed],
      ['Data Latih', `${proto.train_n} baris`],
      ['Data Kalibrasi', `${proto.calibration_n} baris`],
      ['Data Uji', `${proto.test_n} baris`],
      ['Validasi Silang', `${proto.cv_folds} fold × ${proto.cv_repeats} ulang`],
    ].map(([dt, dd]) => `<dt>${dt}</dt><dd>${escapeHTML(dd)}</dd>`).join('');

    doc.getElementById('limitations-list').innerHTML = (proto.limitations || []).map(item => `<li>${escapeHTML(item)}</li>`).join('');
    doc.getElementById('downloads-list').innerHTML = (report.downloads || []).filter(item => /\.csv$/i.test(String(item.name || '')) && /^\/api\/download\/[a-zA-Z0-9_.-]+$/.test(String(item.url || ''))).map(item => `<a href="${escapeHTML(item.url)}" download title="Unduh ${escapeHTML(item.name)}">${escapeHTML(item.name)}</a>`).join('');
    doc.getElementById('references-list').innerHTML = (report.references || []).map(ref => `<li><strong>${escapeHTML(ref.authors)}</strong> (${escapeHTML(ref.year)}). ${escapeHTML(ref.title)}. ${ref.url ? `<a href="${escapeHTML(ref.url)}" target="_blank" rel="noopener">Tautan</a>` : ''} ${escapeHTML(ref.note || '')}</li>`).join('');

    if (report.ranges && doc.querySelectorAll) {
      Array.from(doc.querySelectorAll('[data-range]')).forEach(node => {
        const key = node.getAttribute('data-range');
        const r = report.ranges[key];
        if (Array.isArray(r) && r.length >= 3) {
          const unit = key === 'age' ? 'hari' : 'kg/m³';
          node.textContent = `${fmt(r[0])}–${fmt(r[1])}`;
          node.title = `Rentang data latih: ${fmt(r[0])}–${fmt(r[1])} ${unit} (median ${fmt(r[2])})`;
        }
      });
    }
  }

  function setStatus(node, kind, html) {
    if (!node) return;
    node.className = 'banner' + (kind ? ' is-' + kind : '');
    node.innerHTML = html;
  }

  function downloadText(filename, text) {
    const blob = new Blob([text], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function initBrowser() {
    if (typeof document === 'undefined' || !document.getElementById('predict-form')) return;
    let lastBatchCSV = '';
    let lastAnalysis = null;
    let activePresetName = 'standar';
    const HISTORY_KEY = 'betoniq_history_v1';

    const syncHash = () => activateView(document, (location.hash || '#overview').slice(1));
    window.addEventListener('hashchange', syncHash);
    syncHash();

    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.addEventListener('click', () => activateView(document, tab.dataset.view));
    });

    const pageNames = {overview:'Dashboard', predict:'Lab Prediksi', duplicates:'Studi Duplikat', methods:'Metode & Data'};
    function syncPageTitle() {
      const target = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
      const label = document.getElementById('current-page-name');
      if (label) label.textContent = pageNames[target];
    }
    window.addEventListener('hashchange', syncPageTitle);
    syncPageTitle();

    function readFormValues() {
      return Object.fromEntries(FEATURES.map(key => [key, Number(document.getElementById(key)?.value)]));
    }

    function getTargetMpa() {
      const sel = document.getElementById('target-grade');
      const customWrap = document.getElementById('target-custom-wrap');
      const customInput = document.getElementById('target-mpa-custom');
      const rowEl = document.querySelector('.target-grade-row');
      if (!sel) return null;
      const isCustom = sel.value === 'custom';
      if (customWrap) customWrap.hidden = !isCustom;
      if (rowEl) rowEl.classList.toggle('has-custom', isCustom);
      const raw = isCustom ? (customInput ? customInput.value : '') : sel.value;
      const val = Number(raw);
      return raw !== '' && Number.isFinite(val) && val >= 1 && val <= 150 ? val : null;
    }

    function renderBatchCalculator(rowOverride) {
      const grid = document.getElementById('batch-calc-grid');
      if (!grid) return;
      const row = rowOverride || readFormValues();
      const volEl = document.getElementById('batch-volume');
      const bagEl = document.getElementById('bag-size-select');
      const volume = volEl ? Number(volEl.value) : 1;
      const bagKg = bagEl ? Number(bagEl.value) : 50;
      const calc = computeBatchWeights(row, volume, bagKg);

      const badge = document.getElementById('density-badge');
      const banner = document.getElementById('mix-density-banner');
      if (calc.densityStatus === 'normal') {
        if (badge) badge.textContent = `${fmt(calc.densityPerM3, 0)} kg/m³ · Normal`;
        setStatus(banner, 'ok', `Kepadatan campuran 1 m³ = <strong>${fmt(calc.densityPerM3, 0)} kg/m³</strong> (berada di rentang beton normal 2.150–2.550 kg/m³).`);
      } else if (calc.densityStatus === 'low') {
        if (badge) badge.textContent = `${fmt(calc.densityPerM3, 0)} kg/m³ · Ringan`;
        setStatus(banner, 'warn', `Kepadatan campuran 1 m³ = <strong>${fmt(calc.densityPerM3, 0)} kg/m³</strong> (&lt; 2.150 kg/m³). Periksa apakah agregat atau volume total sudah sesuai.`);
      } else {
        if (badge) badge.textContent = `${fmt(calc.densityPerM3, 0)} kg/m³ · Padat`;
        setStatus(banner, 'warn', `Kepadatan campuran 1 m³ = <strong>${fmt(calc.densityPerM3, 0)} kg/m³</strong> (&gt; 2.550 kg/m³). Periksa apakah total material melebihi kapasitas 1 m³.`);
      }

      const fmtKg = val => val < 10 ? fmt(val, 2) : fmt(val, 1);
      const cards = [
        ['Semen', `${fmtKg(calc.weights.cement)} kg`, `≈ ${fmt(calc.cementBags, 2)} sak (${calc.bagKg} kg)`],
        ['Slag', `${fmtKg(calc.weights.slag)} kg`, calc.weights.slag > 0 ? 'Pengikat sekunder' : 'Tidak dipakai'],
        ['Fly Ash', `${fmtKg(calc.weights.fly_ash)} kg`, calc.weights.fly_ash > 0 ? 'Abu terbang' : 'Tidak dipakai'],
        ['Air', `${fmtKg(calc.weights.water)} L`, `Setara ${fmtKg(calc.weights.water)} kg`],
        ['Superplasticizer', `${fmt(calc.weights.superplasticizer, 2)} kg`, `${fmt(calc.weights.superplasticizer * 1000, 0)} gram`],
        ['Agregat Kasar', `${fmtKg(calc.weights.coarse_agg)} kg`, 'Batu pecah / kerikil'],
        ['Agregat Halus', `${fmtKg(calc.weights.fine_agg)} kg`, 'Pasir beton'],
        [`Total Adukan (${fmt(calc.volumeM3, calc.volumeM3 < 0.1 ? 4 : 2)} m³)`, `${fmtKg(calc.totalMass)} kg`, `Total binder ${fmtKg(calc.binderMass)} kg`, true],
      ];
      grid.innerHTML = cards.map(([title, val, sub, isTotal]) =>
        `<div class="batch-calc-card${isTotal ? ' is-total' : ''}"><span>${escapeHTML(title)}</span><strong>${escapeHTML(val)}</strong><small>${escapeHTML(sub)}</small></div>`
      ).join('');
    }

    function updateRatios() {
      const vals = readFormValues();
      const cement = vals.cement, slag = vals.slag, fly = vals.fly_ash, water = vals.water;
      const wb = water / (cement + slag + fly), wc = water / cement;
      const density = ['cement', 'slag', 'fly_ash', 'water', 'superplasticizer', 'coarse_agg', 'fine_agg']
        .reduce((acc, k) => acc + (Number.isFinite(vals[k]) ? vals[k] : 0), 0);
      document.getElementById('live-wb').textContent = Number.isFinite(wb) && wb >= 0 ? fmt(wb, 3) : '—';
      document.getElementById('live-wc').textContent = Number.isFinite(wc) && wc >= 0 ? fmt(wc, 3) : '—';
      const densEl = document.getElementById('live-density');
      if (densEl) densEl.textContent = Number.isFinite(density) && density > 0 ? `${fmt(density, 0)} kg/m³` : '—';
      const box = document.getElementById('form-validation');
      try {
        validateRow(Object.fromEntries(FEATURES.map(key => [key, document.getElementById(key).value])), 1);
        box.textContent = '';
      } catch (e) { box.textContent = e.message; }
      renderBatchCalculator(vals);
    }

    FEATURES.forEach(key => document.getElementById(key).addEventListener('input', () => {
      activePresetName = 'kustom';
      document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('is-selected'));
      updateRatios();
    }));
    updateRatios();

    const targetSelect = document.getElementById('target-grade');
    const targetCustom = document.getElementById('target-mpa-custom');
    const syncTargetOverlay = () => {
      const targetMpa = getTargetMpa();
      if (lastAnalysis) {
        renderAnalysisResult(lastAnalysis.row, lastAnalysis.payload, targetMpa);
      }
    };
    if (targetSelect) targetSelect.addEventListener('change', syncTargetOverlay);
    if (targetCustom) targetCustom.addEventListener('input', syncTargetOverlay);

    const volInput = document.getElementById('batch-volume');
    const bagSelect = document.getElementById('bag-size-select');
    if (volInput) volInput.addEventListener('input', () => {
      document.querySelectorAll('[data-volume]').forEach(b => b.classList.toggle('is-selected', Number(b.dataset.volume) === Number(volInput.value)));
      renderBatchCalculator();
    });
    if (bagSelect) bagSelect.addEventListener('change', () => renderBatchCalculator());
    document.querySelectorAll('[data-volume]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (volInput) volInput.value = btn.dataset.volume;
        document.querySelectorAll('[data-volume]').forEach(b => b.classList.toggle('is-selected', b === btn));
        renderBatchCalculator();
      });
    });

    function readHistory() {
      try {
        const raw = localStorage.getItem(HISTORY_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_err) { return []; }
    }

    function writeHistory(items) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 10)));
      } catch (_err) { /* ignore storage quota errors */ }
    }

    function mixSignature(row) {
      return FEATURES.map(k => Number(row[k])).join('|');
    }

    function saveToHistory(row, pred, labelPrefix, autoSelect = false) {
      const items = readHistory();
      const sig = mixSignature(row);
      const existingIdx = items.findIndex(x => x.sig === sig);
      const labelMap = {standar: 'Standar', fly_ash: 'Fly Ash', tinggi: 'Tinggi', dini: 'Umur Dini', kustom: 'Campuran'};
      const entry = {
        id: existingIdx >= 0 ? items[existingIdx].id : `mix_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sig,
        name: `${labelMap[labelPrefix] || labelPrefix || 'Campuran'} (${row.age}h)`,
        row,
        prediction: pred.prediction,
        lower: pred.lower,
        upper: pred.upper,
        wb: pred.water_binder_ratio,
        selected: autoSelect ? true : (existingIdx >= 0 ? !!items[existingIdx].selected : items.filter(x => x.selected).length < 2),
      };
      if (existingIdx >= 0) items.splice(existingIdx, 1);
      items.unshift(entry);
      const selectedIds = items.filter(x => x.selected).slice(0, 3).map(x => x.id);
      items.forEach(x => { x.selected = selectedIds.includes(x.id); });
      writeHistory(items);
      renderHistory();
      return entry;
    }

    function renderHistory() {
      const listEl = document.getElementById('history-list');
      const wrapEl = document.getElementById('compare-table-wrap');
      const tbody = document.querySelector('#compare-table tbody');
      if (!listEl || !wrapEl || !tbody) return;
      const items = readHistory();
      if (!items.length) {
        listEl.innerHTML = '<p class="fine-print">Belum ada riwayat tersimpan. Jalankan prediksi atau klik "Contoh A vs B".</p>';
        wrapEl.hidden = true;
        tbody.innerHTML = '';
        return;
      }
      listEl.innerHTML = items.map(item => `
        <div class="history-card${item.selected ? ' is-checked' : ''}">
          <label>
            <input type="checkbox" data-history-check="${escapeHTML(item.id)}" ${item.selected ? 'checked' : ''}>
            <strong>${escapeHTML(item.name)}</strong>
            <span>${fmt(item.prediction, 1)} MPa</span>
          </label>
          <button type="button" class="history-card-btn" data-history-load="${escapeHTML(item.id)}">Muat</button>
        </div>
      `).join('');

      const compared = items.filter(x => x.selected).slice(0, 3);
      if (compared.length >= 2) {
        const basePred = Number(compared[0].prediction) || 0;
        tbody.innerHTML = compared.map((item, idx) => {
          const delta = Number(item.prediction) - basePred;
          const deltaText = idx === 0 ? 'Referensi' : `${delta >= 0 ? '+' : ''}${fmt(delta, 2)} MPa`;
          return `<tr>
            <td><strong>${escapeHTML(item.name)}</strong></td>
            <td>${fmt(item.row.cement, 0)}</td>
            <td>${fmt(item.row.slag, 0)} / ${fmt(item.row.fly_ash, 0)}</td>
            <td>${fmt(item.row.water, 0)}</td>
            <td>${fmt(item.wb, 3)}</td>
            <td>${escapeHTML(item.row.age)}h</td>
            <td><strong>${fmt(item.prediction, 2)} MPa</strong></td>
            <td>${fmt(item.lower, 1)}–${fmt(item.upper, 1)}</td>
            <td>${escapeHTML(deltaText)}</td>
          </tr>`;
        }).join('');
        wrapEl.hidden = false;
      } else {
        wrapEl.hidden = true;
        tbody.innerHTML = '';
      }

      listEl.querySelectorAll('[data-history-check]').forEach(cb => {
        cb.addEventListener('change', () => {
          const current = readHistory();
          const id = cb.dataset.historyCheck;
          const checkedCount = current.filter(x => x.selected && x.id !== id).length;
          if (cb.checked && checkedCount >= 3) {
            cb.checked = false;
            return;
          }
          current.forEach(x => { if (x.id === id) x.selected = cb.checked; });
          writeHistory(current);
          renderHistory();
        });
      });

      listEl.querySelectorAll('[data-history-load]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = readHistory().find(x => x.id === btn.dataset.historyLoad);
          if (!item) return;
          FEATURES.forEach(key => {
            const input = document.getElementById(key);
            if (input) input.value = String(item.row[key]);
          });
          activePresetName = 'kustom';
          document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('is-selected'));
          updateRatios();
          document.getElementById('predict-form').dispatchEvent(new Event('submit', {cancelable: true, bubbles: true}));
        });
      });
    }

    function renderAnalysisResult(row, payload, targetMpa) {
      const item = payload.prediction;
      const card = document.getElementById('single-result');
      document.getElementById('pred-point').textContent = fmt(item.prediction);
      document.getElementById('pred-interval').textContent = `${fmt(item.lower)} – ${fmt(item.upper)} MPa`;
      const wbStr = fmt(item.water_binder_ratio, 3);
      document.getElementById('pred-wb').textContent = wbStr;
      document.getElementById('pred-wc').textContent = fmt(item.water_cement_ratio, 3);
      const domain = document.getElementById('pred-domain-label');
      domain.textContent = item.out_of_domain ? '⚠ Out of domain — interpretasikan dengan hati-hati' : '✓ Parameter dalam domain model';
      domain.classList.toggle('is-ood', !!item.out_of_domain);
      document.getElementById('result-idle').hidden = true;
      const lo = Math.max(0, Number(item.lower)), hi = Math.max(lo, Number(item.upper)), pt = Number(item.prediction);
      document.getElementById('interval-marker').style.left = hi > lo ? Math.max(2, Math.min(98, (pt - lo) / (hi - lo) * 100)) + '%' : '50%';
      const wbBadge = document.getElementById('pred-wb-badge');
      if (wbBadge) wbBadge.textContent = `w/b = ${wbStr}`;
      document.getElementById('pred-model').textContent = payload.model || '—';
      document.getElementById('pred-warnings').innerHTML = (item.warnings || []).map(w => `<li>${escapeHTML(w)}</li>`).join('');

      const gradeBox = document.getElementById('pred-grade-box');
      if (gradeBox) {
        const kInfo = estimateKGrade(pt);
        let boxClass = 'grade-box';
        let statusLine = `Konversi praktis setara mutu kubus <strong>${escapeHTML(kInfo.label)}</strong> (pendekatan SNI/PBI fc' ≈ 0,083·K).`;
        if (targetMpa != null) {
          if (lo >= targetMpa) {
            boxClass += ' is-pass';
            statusLine = `<strong>✓ Lolos Target ${fmt(targetMpa, 1)} MPa hingga batas bawah aman (+${fmt(lo - targetMpa, 1)} MPa)</strong>Mutu pendekatan: ${escapeHTML(kInfo.label)} · margin tengah +${fmt(pt - targetMpa, 1)} MPa.`;
          } else if (pt >= targetMpa) {
            boxClass += ' is-warn';
            statusLine = `<strong>⚠ Estimasi titik lolos ${fmt(targetMpa, 1)} MPa, batas bawah belum aman (${fmt(lo - targetMpa, 1)} MPa)</strong>Mutu pendekatan: ${escapeHTML(kInfo.label)} · pertimbangkan margin keamanan.`;
          } else {
            boxClass += ' is-fail';
            statusLine = `<strong>✕ Belum memenuhi target ${fmt(targetMpa, 1)} MPa (${fmt(pt - targetMpa, 1)} MPa)</strong>Mutu pendekatan: ${escapeHTML(kInfo.label)} · turunkan W/B atau tambah semen/umur.`;
          }
        }
        gradeBox.className = boxClass;
        gradeBox.innerHTML = statusLine;
        gradeBox.hidden = false;
      }

      const analysisPanels = document.getElementById('analysis-panels');
      if (analysisPanels && Array.isArray(payload.curve)) {
        document.getElementById('age-curve-chart').innerHTML = ageCurveChartSVG(payload.curve, row.age, targetMpa);
        const milestoneAges = [7, 14, 28, 90];
        const curveMap = new Map(payload.curve.map(c => [Number(c.age), c]));
        document.getElementById('age-milestones').innerHTML = milestoneAges.map(age => {
          const ptAge = curveMap.get(age);
          return `<div class="milestone-chip${Number(row.age) === age ? ' is-current' : ''}">
            <span>UMUR ${age} HARI</span>
            <strong>${ptAge ? `${fmt(ptAge.prediction, 1)} MPa` : '—'}</strong>
          </div>`;
        }).join('');

        document.getElementById('local-shap-chart').innerHTML = localShapChartSVG(payload.local_shap);
        const summaryEl = document.getElementById('local-shap-summary');
        if (summaryEl && payload.local_shap && payload.local_shap.available) {
          const contribs = payload.local_shap.contributions || [];
          const topPos = contribs.find(c => c.shap_value > 0);
          const topNeg = contribs.find(c => c.shap_value < 0);
          const parts = [];
          if (topPos) parts.push(`Pendorong utama: <strong>${escapeHTML(topPos.label)}</strong> (+${fmt(topPos.shap_value, 2)} MPa)`);
          if (topNeg) parts.push(`Penahan utama: <strong>${escapeHTML(topNeg.label)}</strong> (${fmt(topNeg.shap_value, 2)} MPa)`);
          summaryEl.innerHTML = parts.join(' · ');
        }
        analysisPanels.hidden = false;
      }

      card.hidden = false;
    }

    async function runSingleAnalysis() {
      const status = document.getElementById('predict-status');
      const card = document.getElementById('single-result');
      const feedbackEl = document.getElementById('action-feedback');
      if (feedbackEl) feedbackEl.textContent = '';
      try {
        const row = validateRow(Object.fromEntries(FEATURES.map(key => [key, document.getElementById(key).value])), 1);
        const targetMpa = getTargetMpa();
        setStatus(status, 'loading', 'Menghitung prediksi, kurva umur, dan penjelasan SHAP…');
        document.getElementById('predict-submit').disabled = true;
        const payload = await requestAnalysis(row, targetMpa);
        lastAnalysis = {row, payload};
        renderAnalysisResult(row, payload, targetMpa);
        saveToHistory(row, payload.prediction, activePresetName);
        setStatus(status, 'ok', 'Prediksi, kurva umur 1–90 hari, dan SHAP lokal berhasil dihitung.');
      } catch (err) {
        card.hidden = true;
        document.getElementById('result-idle').hidden = false;
        const ap = document.getElementById('analysis-panels');
        if (ap) ap.hidden = true;
        setStatus(status, 'error', escapeHTML(err.message));
      } finally {
        document.getElementById('predict-submit').disabled = false;
      }
    }

    const fileInput = document.getElementById('csv-file');
    const dropzone = document.getElementById('csv-dropzone');
    if (dropzone) {
      ['dragenter', 'dragover'].forEach(type => dropzone.addEventListener(type, e => { e.preventDefault(); dropzone.classList.add('is-dragging'); }));
      ['dragleave', 'drop'].forEach(type => dropzone.addEventListener(type, e => { e.preventDefault(); dropzone.classList.remove('is-dragging'); }));
      dropzone.addEventListener('drop', e => {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files.length) { fileInput.files = files; fileInput.dispatchEvent(new Event('change', {bubbles: true})); }
      });
    }
    document.querySelectorAll('[data-jump-downloads]').forEach(link => link.addEventListener('click', () => {
      setTimeout(() => document.getElementById('downloads-panel')?.scrollIntoView({behavior: 'smooth', block: 'start'}), 80);
    }));
    requestJSON('/api/health').then(() => {
      const badge = document.getElementById('api-badge');
      badge.className = 'pill is-ok';
      badge.textContent = 'API Aktif';
    }).catch(() => {
      const badge = document.getElementById('api-badge');
      badge.className = 'pill is-error';
      badge.textContent = 'API Offline';
    });

    requestJSON('/api/report').then(report => {
      renderReport(document, report);
      const sf = document.getElementById('scatter-filter');
      document.querySelectorAll('[data-importance]').forEach(btn => btn.addEventListener('click', () => {
        const mode = btn.dataset.importance;
        document.querySelectorAll('[data-importance]').forEach(b => {
          const active = b === btn; b.classList.toggle('is-active', active); b.setAttribute('aria-pressed', String(active));
        });
        const chart = document.getElementById('importance-chart');
        if (mode === 'shap') {
          chart.innerHTML = report.shap?.available ? shapChartSVG(report.shap.features || []) : '<p>Data TreeSHAP belum tersedia.</p>';
        } else chart.innerHTML = importanceChartSVG(report.importance || [], report.shap);
      }));
      if (sf) sf.addEventListener('change', () => {
        const points = (report.scatter || []).filter(row => sf.value === 'all' || row.group === sf.value);
        document.getElementById('scatter-chart').innerHTML = scatterChartSVG(points);
      });
      setStatus(document.getElementById('report-status'), 'ok', `Laporan eksperimen terverifikasi dimuat dari <code>/api/report</code> (model terpilih: <strong>${escapeHTML(report.winner)}</strong>).`);
    }).catch(err => {
      setStatus(document.getElementById('report-status'), 'error', `Gagal memuat laporan eksperimen: ${escapeHTML(err.message)}`);
    });

    document.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.preset] || EXAMPLE;
        activePresetName = btn.dataset.preset || 'kustom';
        FEATURES.forEach(key => {
          const input = document.getElementById(key);
          if (input) input.value = String(p[key] != null ? p[key] : EXAMPLE[key]);
        });
        document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('is-selected', b === btn));
        updateRatios();
      });
    });

    document.getElementById('download-template').addEventListener('click', () => {
      const line = FEATURES.map(k => EXAMPLE[k]).join(',');
      downloadText('template_campuran_beton.csv', `${FEATURES.join(',')}\r\n${line}\r\n`);
    });

    document.getElementById('predict-form').addEventListener('submit', async event => {
      event.preventDefault();
      await runSingleAnalysis();
    });

    const saveScenarioBtn = document.getElementById('save-scenario');
    if (saveScenarioBtn) saveScenarioBtn.addEventListener('click', () => {
      if (!lastAnalysis) return;
      saveToHistory(lastAnalysis.row, lastAnalysis.payload.prediction, activePresetName, true);
      const fb = document.getElementById('action-feedback');
      if (fb) fb.textContent = 'Skenario ditambahkan ke daftar komparasi di bawah.';
    });

    const copyLinkBtn = document.getElementById('copy-share-link');
    if (copyLinkBtn) copyLinkBtn.addEventListener('click', async () => {
      const fb = document.getElementById('action-feedback');
      const valBox = document.getElementById('form-validation');
      try {
        const row = validateRow(Object.fromEntries(FEATURES.map(key => [key, document.getElementById(key).value])), 1);
        const query = mixToSearchParams(row, getTargetMpa());
        const nextUrl = `${location.origin}${location.pathname}?${query}#predict`;
        if (typeof history !== 'undefined' && history.replaceState) {
          history.replaceState(null, '', `?${query}#predict`);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(nextUrl);
        }
        if (fb) fb.textContent = 'Tautan campuran berhasil disalin ke clipboard & URL diperbarui.';
        else if (valBox) valBox.textContent = 'Tautan campuran diperbarui di address bar.';
      } catch (err) {
        if (valBox) valBox.textContent = err.message;
      }
    });

    const printBtn = document.getElementById('print-lab-sheet');
    if (printBtn) printBtn.addEventListener('click', () => {
      if (typeof window.print === 'function') window.print();
    });

    const seedBtn = document.getElementById('seed-compare');
    if (seedBtn) seedBtn.addEventListener('click', async () => {
      seedBtn.disabled = true;
      try {
        const res = await requestPrediction([PRESETS.standar, PRESETS.fly_ash]);
        saveToHistory(PRESETS.fly_ash, res.predictions[1], 'fly_ash', true);
        saveToHistory(PRESETS.standar, res.predictions[0], 'standar', true);
      } catch (_err) { /* handled gracefully */ }
      finally { seedBtn.disabled = false; }
    });

    const clearHistoryBtn = document.getElementById('clear-history');
    if (clearHistoryBtn) clearHistoryBtn.addEventListener('click', () => {
      writeHistory([]);
      renderHistory();
    });

    renderHistory();

    document.getElementById('csv-file').addEventListener('change', async event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const status = document.getElementById('batch-status');
      const wrap = document.getElementById('batch-table-wrap');
      const dlBtn = document.getElementById('download-batch');
      try {
        setStatus(status, 'loading', `Memvalidasi dan memproses <strong>${escapeHTML(file.name)}</strong>…`);
        if (file.size > 4 * 1024 * 1024) throw new Error('Ukuran CSV maksimal 4 MB.');
        if (!/\.csv$/i.test(file.name)) throw new Error('Pilih berkas dengan ekstensi .csv.');
        const rows = parseCSV(await file.text());
        const payload = await requestPrediction(rows);
        lastBatchCSV = predictionsToCSV(rows, payload.predictions);
        document.getElementById('batch-table').querySelector('tbody').innerHTML = rows.map((row, idx) => {
          const p = payload.predictions[idx];
          return `<tr>
            <td>${idx + 1}</td><td>${row.cement}</td><td>${row.slag}</td><td>${row.fly_ash}</td><td>${row.water}</td>
            <td>${row.superplasticizer}</td><td>${row.coarse_agg}</td><td>${row.fine_agg}</td><td>${row.age}</td>
            <td>${fmt(p.water_binder_ratio, 3)}</td><td><strong>${fmt(p.prediction)}</strong></td>
            <td>${fmt(p.lower)} – ${fmt(p.upper)}</td><td>${escapeHTML((p.warnings || []).join('; ') || 'OK')}</td>
          </tr>`;
        }).join('');
        wrap.hidden = false;
        dlBtn.disabled = false;
        setStatus(status, 'ok', `Berhasil memproses ${rows.length} baris menggunakan model <strong>${escapeHTML(payload.model)}</strong>.`);
      } catch (err) {
        lastBatchCSV = '';
        wrap.hidden = true;
        dlBtn.disabled = true;
        setStatus(status, 'error', escapeHTML(err.message));
      }
    });

    document.getElementById('download-batch').addEventListener('click', () => {
      if (lastBatchCSV) downloadText('hasil_prediksi_beton.csv', lastBatchCSV);
    });

    const urlMix = searchParamsToMix(location.search);
    if (urlMix.hasParams && urlMix.row) {
      FEATURES.forEach(key => {
        const input = document.getElementById(key);
        if (input) input.value = String(urlMix.row[key]);
      });
      if (urlMix.targetMpa != null && targetSelect) {
        const matchedOpt = Array.from(targetSelect.options).find(opt => Number(opt.value) === urlMix.targetMpa);
        if (matchedOpt) targetSelect.value = matchedOpt.value;
        else {
          targetSelect.value = 'custom';
          if (targetCustom) targetCustom.value = String(urlMix.targetMpa);
        }
      }
      activePresetName = 'kustom';
      document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('is-selected'));
      updateRatios();
      activateView(document, 'predict');
      syncPageTitle();
      runSingleAnalysis();
    }
  }

  initBrowser();

  return {
    FEATURES,
    parseCSV,
    validateRow,
    predictionsToCSV,
    selectionChartSVG,
    scatterChartSVG,
    importanceChartSVG,
    shapChartSVG,
    pairedChartSVG,
    ageChartSVG,
    ageCurveChartSVG,
    localShapChartSVG,
    computeBatchWeights,
    estimateKGrade,
    mixToSearchParams,
    searchParamsToMix,
    requestPrediction,
    requestAnalysis,
    renderReport,
    activateView,
  };
});
