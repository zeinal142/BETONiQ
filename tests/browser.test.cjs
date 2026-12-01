'use strict';
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright-core');
const baseURL = process.env.BETON_BASE_URL || 'http://127.0.0.1:8000';
const artifactDir = path.resolve(__dirname, '../results/ui-verification');
let browser;
before(async () => {
  const candidates = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean);
  const executablePath = candidates.find(p => fs.existsSync(p));
  assert.ok(executablePath, 'Set CHROME_PATH ke Chrome/Chromium terpasang.');
  fs.mkdirSync(artifactDir, {recursive:true});
  browser = await chromium.launch({headless:true, executablePath});
});
after(async () => { await browser?.close(); });
async function loadedPage(width = 1440, height = 1000) {
  const page = await browser.newPage({viewport:{width, height}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(baseURL);
  await page.waitForFunction(() => !document.querySelector('#report-status').classList.contains('is-loading'));
  await page.evaluate(() => document.fonts.ready);
  return {page, errors};
}

test('layout empat tab tetap di dalam viewport dan navigasi tidak terpotong', async () => {
  const {page} = await loadedPage();
  const measurements = [];
  try {
    for (const width of [360, 390, 640, 768, 920, 1024, 1280, 1440]) {
      await page.setViewportSize({width, height:900});
      for (const view of ['overview','predict','duplicates','methods']) {
        await page.locator(`[data-view="${view}"]`).click();
        await page.evaluate(() => window.scrollTo(0,0));
        measurements.push(await page.evaluate(({width,view}) => {
          const viewport = document.documentElement.clientWidth;
          const nav = document.querySelector('.nav-row').getBoundingClientRect();
          const clippedTabs = [...document.querySelectorAll('.nav-tab')].filter(t=> {
            const r=t.getBoundingClientRect(); return r.left<nav.left-1 || r.right>nav.right+1;
          }).map(t=>t.dataset.view);
          const overflowingPanels = [...document.querySelectorAll('.view-section:not([hidden]) .panel')].filter(el=>el.getBoundingClientRect().right>viewport+1).length;
          const desktopTables = width>=1280 ? [...document.querySelectorAll('.view-section:not([hidden]) .table-wrap:not([hidden])')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.querySelector('table').id) : [];
          return {width,view,viewport,scroll:document.documentElement.scrollWidth,clippedTabs,overflowingPanels,desktopTables};
        }, {width,view}));
      }
    }
    fs.writeFileSync(path.join(artifactDir,'layout-matrix.json'),JSON.stringify(measurements,null,2));
    const invalid=measurements.filter(m=>m.scroll>m.viewport+1 || m.clippedTabs.length || m.overflowingPanels || m.desktopTables.length);
    assert.deepEqual(invalid, [], 'Halaman/tab/tabel desktop tidak boleh meluber');
  } finally { await page.close(); }
});

test('laporan nyata merender semua grafik dan tabel tanpa kehilangan node DOM', async () => {
  const {page, errors} = await loadedPage();
  try {
    assert.deepEqual(errors, [], 'JavaScript tidak boleh terhenti saat memasang event listener');
    assert.equal(await page.locator('#report-status').getAttribute('class'), 'banner is-ok');
    for (const id of ['selection-chart','scatter-chart','importance-chart','paired-chart','age-chart']) {
      assert.equal(await page.locator(`#${id} svg`).count(), 1, `${id} harus terisi dari API`);
    }
    for (const id of ['selection-table','paired-table','age-table']) {
      const widths = await page.locator(`#${id}`).evaluate(table => ({head:table.querySelectorAll('thead th').length, rows:[...table.querySelectorAll('tbody tr')].map(tr=>tr.cells.length)}));
      assert.ok(widths.rows.length > 0, `${id}: isi tabel kosong`);
      assert.ok(widths.rows.every(n=>n===widths.head), `${id}: jumlah kolom judul dan data tidak cocok`);
    }
    assert.ok((await page.locator('#protocol-list dt').count()) >= 5);
    assert.ok((await page.locator('#references-list li').count()) > 0);
  } finally { await page.close(); }
});

test('preset dan prediksi form menghasilkan estimasi poin dan interval konformal yang valid', async () => {
  const {page} = await loadedPage();
  try {
    await page.locator('[data-view="predict"]').click();
    await page.locator('#fill-example').click();
    assert.equal(await page.locator('#cement').inputValue(), '350');
    assert.equal(await page.locator('#age').inputValue(), '28');

    await page.locator('#predict-submit').click();
    await page.waitForFunction(() => {
      const el = document.getElementById('pred-point');
      return el && el.textContent.trim() !== '—' && el.textContent.trim() !== '';
    });

    const point = (await page.locator('#pred-point').textContent()).trim();
    const interval = (await page.locator('#pred-interval').textContent()).trim();
    assert.ok(point.length > 0 && !isNaN(parseFloat(point)), 'Estimasi titik harus berupa angka numerik');
    assert.ok(interval.includes('–') && interval.includes('MPa'), 'Interval konformal harus memiliki format lower – upper MPa');

    // Verifikasi 5 fitur baru: kurva multi-umur, SHAP lokal, target SNI/K, kalkulator takaran, dan komparasi
    await page.selectOption('#target-grade', '24.9');
    assert.equal(await page.locator('#pred-grade-box').isVisible(), true);
    assert.match(await page.locator('#pred-grade-box').textContent(), /K-/);
    assert.equal(await page.locator('#age-curve-chart svg').count(), 1);
    assert.equal(await page.locator('#local-shap-chart svg').count(), 1);
    assert.equal(await page.locator('#batch-calc-grid .batch-calc-card').count(), 8);

    await page.locator('#seed-compare').click();
    await page.waitForFunction(() => !document.getElementById('compare-table-wrap').hidden);
    const compareOverflow = await page.evaluate(() => {
      const wrap = document.getElementById('compare-table-wrap');
      return wrap ? wrap.scrollWidth > wrap.clientWidth + 1 : false;
    });
    assert.equal(compareOverflow, false, 'Tabel komparasi desktop tidak boleh overflow');

    await page.screenshot({
      path: path.join(artifactDir, 'desktop-predict-analyzed.png'),
      fullPage: true,
    });
  } finally { await page.close(); }
});

test('batch CSV mengunggah data sampel dan merender tabel batch dengan tombol ekspor aktif', async () => {
  const {page} = await loadedPage();
  try {
    await page.locator('[data-view="predict"]').click();
    const sampleCSV = 'cement,slag,fly_ash,water,superplasticizer,coarse_agg,fine_agg,age\n350,100,0,180,6,970,770,28\n250,0,120,160,8,1000,780,28\n';
    await page.locator('#csv-file').setInputFiles({
      name: 'test_batch.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(sampleCSV, 'utf-8'),
    });
    await page.waitForFunction(() => !document.getElementById('batch-table-wrap').hidden);
    const rowCount = await page.locator('#batch-table tbody tr').count();
    assert.equal(rowCount, 2, 'Batch table harus menampilkan 2 baris hasil');
    assert.equal(await page.locator('#download-batch').isDisabled(), false, 'Tombol unduh batch harus aktif');
  } finally { await page.close(); }
});

test('pengambilan screenshot verifikasi visual 4 tab pada desktop tablet dan ponsel', async () => {
  const {page} = await loadedPage();
  try {
    const viewports = [
      {name: 'desktop', width: 1440, height: 900},
      {name: 'tablet', width: 768, height: 1024},
      {name: 'mobile', width: 390, height: 844},
    ];
    for (const vp of viewports) {
      await page.setViewportSize({width: vp.width, height: vp.height});
      for (const view of ['overview', 'predict', 'duplicates', 'methods']) {
        await page.locator(`[data-view="${view}"]`).click();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(100);
        await page.screenshot({
          path: path.join(artifactDir, `${vp.name}-${view}.png`),
          fullPage: false,
        });
      }
    }
  } finally { await page.close(); }
});
