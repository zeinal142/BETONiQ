# BETONIQ — Panduan Frontend Baru

**BETONIQ** adalah antarmuka baru untuk proyek Machine Learning Prediksi Kuat Tekan Beton. Sistem menggunakan backend FastAPI dan model `.joblib` dari proyek asli. Tidak perlu Node.js, React, ataupun build frontend untuk menjalankan aplikasi.

## Jalankan dalam 4 langkah

1. Ekstrak ZIP proyek lengkap dan buka terminal di dalam folder `proyek_beton`.
2. Buat lingkungan Python, lalu instal dependensi: `python -m venv .venv` dan `pip install -r requirements.txt` (aktifkan lingkungan virtual terlebih dahulu).
3. Jalankan: `uvicorn app:app --host 127.0.0.1 --port 8000 --reload`.
4. Buka **http://127.0.0.1:8000** di browser. Untuk dokumentasi REST API buka **http://127.0.0.1:8000/docs**.

Jika menggunakan PowerShell Windows, perintah aktivasi umumnya `.\\.venv\\Scripts\\Activate.ps1`. Di Linux atau macOS gunakan `source .venv/bin/activate`.

## Fungsi utama (4 Tab Navigasi)

| Tab / Panel | Fitur |
| --- | --- |
| `01` Dashboard | Model CatBoost terpilih dari laporan API; metrik RMSE, MAE, R², cakupan konformal; bar chart 10 model (CV & Holdout); scatter aktual vs prediksi dengan filter umur; audit dataset; grafis Permutation Importance dan TreeSHAP yang bisa diganti. |
| `02` Lab Prediksi | Delapan input komposisi/umur; empat preset simulasi (`standar`, `fly_ash`, `tinggi`, `dini`); validasi langsung; rasio W/B dan W/C; prediksi beserta interval konformal 90% dan Out-of-Domain warning; serta sub-panel **`03 / BATCH PROCESSING`** (drag-and-drop/pilih CSV 1–500 baris, validasi header, tabel hasil, dan ekspor CSV). |
| `03` Studi Duplikat | Perbandingan tiga rezim (`raw`, `exact_dedup`, `feature_consolidated`) pada 10×5 CV dan holdout, delta RMSE dan CI Nadeau–Bengio, serta p-value terkoreksi Holm. |
| `04` Metode & Data | Metrik empat kelompok umur (`1–7`, `8–28`, `29–90`, `91–365` hari), ringkasan protokol dan keterbatasan, literatur rujukan, serta unduhan 16 berkas CSV. |

## Format CSV batch

CSV perlu memiliki kolom berikut (urutan bebas; kolom tambahan diperbolehkan):

```csv
cement,slag,fly_ash,water,superplasticizer,coarse_agg,fine_agg,age
350,100,0,180,6,970,770,28
250,0,120,160,8,1000,780,28
```

Batas fisik dari backend: `cement > 0`, `water > 0`; `slag`, `fly_ash`, `superplasticizer`, `coarse_agg`, `fine_agg >= 0`, dan `age` wajib bilangan bulat 1–365. Semua masukan harus berupa angka hingga (bukan NaN atau Infinity). Jumlah data dalam satu request maksimal 500 baris. Input campuran selain umur menggunakan kg/m³.

**Preset** adalah contoh untuk eksplorasi model, bukan resep campuran yang dijamin menghasilkan mutu tertentu.

## Endpoint yang digunakan

| Metode | Endpoint | Penggunaan |
| --- | --- | --- |
| GET | `/api/health` | Status server, model aktif, dan ID eksperimen |
| GET | `/api/report` | Dashboard berbasis data aktual eksperimen |
| POST | `/api/predict` | Prediksi tunggal atau batch melalui body `{ "rows": [...] }` |
| GET | `/api/download/{filename}` | Mengunduh artefak CSV yang ditampilkan dalam laporan |

Catatan skema laporan: backend `/api/report` menyediakan kunci `test_metrics`, `selection`, `age_metrics`, `paired`, `importance`, `shap`, dan `downloads` (**16 file CSV** pada artefak saat ini; selaras dengan `PANDUAN_FRONTEND.md`). BETONIQ membaca daftar tersebut secara dinamis, tanpa memaksa nama berkas yang tidak tersedia.

## Keterangan kompatibilitas model

Versi library tercatat pada `artifacts/results/report.json`: artefak diproduksi dengan scikit-learn 1.9.1 dan CatBoost 1.2.10. Jika komputer pengguna memakai versi lama, terkadang pemanggilan pipeline gagal pada mekanisme `__sklearn_tags__` scikit-learn. `app.py` pada paket ini memiliki fallback terbatas untuk pipeline persis `features → model` apabila error tersebut muncul; model terlatih dan transformasi fitur tidak diubah. Untuk eksperimen ilmiah yang dapat direproduksi, gunakan versi dependensi yang setara dengan pelatihan dan jalankan tes.

## Verifikasi

- `pytest -v` — pengujian penuh backend (18 unit test mencakup API, duplikat, eksperimen, dan metodologi; atau `pytest -q tests/test_api.py` untuk 8 tes API saja).
- `node --test tests/frontend.test.cjs` — 7 tes parser CSV, antarmuka dasar, SVG, client REST, dan validasi input tanpa instalasi dependensi Node tambahan.
- `npm install && npm run test:browser` — 5 tes browser E2E (butuh Chrome/Chromium serta dukungan `playwright-core`).

Dalam lingkungan pembuatan paket, pengujian API dan unit JavaScript berhasil. Uji browser visual juga dijalankan melalui Python Playwright dengan data yang diteruskan dari FastAPI lokal; hasil screenshot tersimpan di `results/ui-verification-v2/`. Pengujian semua modul penelitian yang perlu membuka XLS membutuhkan library `xlrd` sebagaimana tercantum dalam `requirements.txt`.

**Penting:** interval prediksi konformal ditujukan untuk cakupan marginal 90% dengan asumsi kalibrasi yang berlaku. Cakupan bukan jaminan untuk setiap campuran atau kasus Out-of-Domain. Prediksi tidak boleh dijadikan pengganti uji tekan beton atau sertifikasi struktur.
