---
title: BETONIQ — Lab Prediksi Kuat Tekan Beton
emoji: 🧱
colorFrom: indigo
colorTo: slate
sdk: docker
app_port: 7860
pinned: false
license: mit
short_description: Prediksi kuat tekan beton CatBoost + Conformal 90% & Local TreeSHAP
---

# Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton

Repositori ini berisi implementasi lengkap pipeline penelitian *machine learning* bebas kebocoran data (*Zero-Leakage Research Pipeline*), aplikasi web laboratorium interaktif (**BETONIQ** berbasis FastAPI), serta notebook analisis eksperimen untuk penelitian:

> **"Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton"**  
> **Dataset Primer:** *Concrete Compressive Strength* — UCI Machine Learning Repository (Prof. I-Cheng Yeh, 1998; $N = 1.030$ sampel, 8 fitur input, 1 target MPa) — https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength

---

## Ringkasan Kontribusi & Temuan Utama

1. **Audit Forensik & Eksperimen Pembersihan Data Duplikat (`raw` vs `exact_dedup` vs `feature_consolidated`):**
   - Membedakan **25 baris duplikat eksak 9 kolom** ($1.030 \rightarrow 1.005$ baris unik pada rezim `exact_dedup`) dari **replikasi identik 8 fitur dengan kuat tekan berbeda** ($996$ grup fitur unik pada presisi *float* IEEE 754 maupun pembulatan 2 desimal pada `Concrete_Data.xls`, atau $992$ grup unik jika dibulatkan hingga 1 desimal karena 4 pasangan `superplasticizer` $11{,}61$ vs $11{,}64$; bandingkan Fakhruddin dkk., 2026 yang melaporkan $992$ grup pada versi tabel yang mereka bulatkan).
   - Evaluasi menggunakan *Group-Aware Split* (data latih $n=642$, kalibrasi konformal $n=163$, dan *holdout test* $n=200$ dengan $200$ grup fitur unik) serta *Paired 10-Repeat 5-Fold GroupKFold* ($50$ evaluasi berpasangan dengan koreksi variansi Nadeau–Bengio dan Holm–Bonferroni).
   - Pada *holdout test set* ($n=200$), rezim **`exact_dedup` (1.005 baris)** memberikan akurasi generalisasi terbaik (**Test RMSE = 3,5307 MPa**, **MAE = 2,6086 MPa**, **$R^2 = 0,9479$**) dibandingkan `raw` (`RMSE = 3,6126 MPa`) maupun `feature_consolidated` (`RMSE = 3,5464 MPa`), sekaligus menjaga keutuhan variasi eksperimental laboratorium.

2. **Seleksi 10 Kandidat Model & Optimasi Hyperparameter Optuna:**
   - Membandingkan `Dummy mean`, `Ridge`, `SVR`, `Random Forest`, `Gradient Boosting`, `LightGBM`, `XGBoost`, `CatBoost`, serta kandidat teroptimasi `XGBoost + Optuna` dan `CatBoost + Optuna` (menggunakan *inner GroupKFold* murni di dalam data latih).
   - **CatBoost** terpilih sebagai pemenang berbasis *5-Fold GroupKFold CV* (`CV RMSE = 4,3767 ± 0,3995 MPa`, `CV MAE = 3,0050 MPa`, `CV R² = 0,9283`) dan mencapai performa generalisasi terbaik pada *holdout test set* ($n = 200$):
     - **Test RMSE:** `3,5307 MPa`
     - **Test MAE:** `2,6086 MPa`
     - **Test $R^2$:** `0,9479` (`94,79%`)

3. **Analisis Galat Berdasarkan Kelompok Umur Beton (`Age`):**
   - **`1–7 hari` ($n=52$):** `MAE = 2,6405 MPa` (`CI 95%: 2,0383–3,3424 MPa`), `RMSE = 3,5695 MPa`, bias `+0,4924 MPa`, cakupan konformal **92,31%**.
   - **`8–28 hari` ($n=94$):** `MAE = 2,9087 MPa` (`CI 95%: 2,4022–3,4520 MPa`), `RMSE = 3,8890 MPa`, bias `+0,5048 MPa`, cakupan konformal **85,11%**.
   - **`29–90 hari` ($n=29$):** `MAE = 2,3148 MPa` (`CI 95%: 1,6324–3,0931 MPa`), `RMSE = 3,0467 MPa`, bias `+0,9395 MPa`, cakupan konformal **93,10%**.
   - **`91–365 hari` ($n=25$):** `MAE = 1,7543 MPa` (`CI 95%: 1,1720–2,4103 MPa`), `RMSE = 2,3641 MPa`, bias `-0,6339 MPa`, cakupan konformal **100,00%**.

4. **Kuantifikasi Ketidakpastian & Interpretabilitas Fisik (XAI):**
   - *Group-Aware Split Conformal Prediction* (target 90%) menghasilkan interval prediksi **$\pm 5,86\text{ MPa}$** dengan cakupan aktual tepat **90,0%** pada data uji.
   - *Permutation Importance* mengonfirmasi kontribusi terbesar di tingkat fitur input berasal dari **`age`** ($\Delta\text{RMSE} = 11,31\text{ MPa}$) dan **`cement`** ($11,20\text{ MPa}$), sementara *TreeSHAP* menunjukkan peran dominan fitur rekayasa domain **`w_b_ratio`** (`Mean |SHAP| = 5,48 MPa`) dan **`log_age`** (`4,59 MPa`).

---

## Cara Menjalankan Aplikasi BETONIQ (Frontend Baru)

**Mulai dari panduan:** [MULAI_DI_SINI_FRONTEND_BARU.md](MULAI_DI_SINI_FRONTEND_BARU.md).

```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Windows Git Bash:   source .venv/Scripts/activate
# Linux/macOS:        source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8000 --reload
```

Buka **http://127.0.0.1:8000**. API tersedia di **http://127.0.0.1:8000/docs**.

Tampilan BETONIQ memuat 4 area utama beserta 5 modul analisis laboratorium interaktif:

1. **Dashboard:** metrik model terbaik, tabel 10 kandidat, scatter holdout, audit dataset, dan perbandingan Permutation Importance/TreeSHAP.
2. **Lab Prediksi:**
   - Formulir 8 variabel, preset simulasi, validasi batas fisik, estimasi kuat tekan, rasio W/B, W/C, densitas langsung (`kg/m³`), interval konformal 90%, dan warning Out-of-Domain.
   - **Kurva perkembangan kuat tekan multi-umur (`1, 3, 7, 14, 28, 56, 90` hari)** lengkap dengan pita interval konformal 90%.
   - **Penjelasan Local TreeSHAP per-sampel** (`POST /api/analyze`) dengan diverging bar chart efek kontribusi positif/negatif tiap fitur dalam MPa.
   - **Target mutu beton Indonesia (`SNI fc'` ↔ perkiraan `K-xxx`)** dengan evaluasi apakah batas bawah aman konformal 90% telah lolos target rencana.
   - **Cek kepadatan 1 m³ & kalkulator takaran adukan lapangan** (skala volume `m³`, cetak silinder/kubus uji, serta konversi kebutuhan sak semen `40/50 kg`).
   - **Riwayat & komparasi skenario** (`localStorage`), tautan bagikan berbasis URL query params (`Salin link`), cetak **Lab Sheet** (`@media print`), serta batch CSV hingga 500 baris.
3. **Studi Duplikat:** perbandingan perlakuan data mentah, duplikat eksak, dan konsolidasi fitur dengan tabel uji berpasangan p-Holm.
4. **Metode & Data:** analisis kesalahan per umur, protokol validasi, keterbatasan penelitian, referensi, serta unduhan CSV yang tersedia menurut API.

Frontend tanpa dependensi JavaScript runtime eksternal: `static/index.html`, `static/style.css`, `static/app.js`, `static/favicon.svg`, dan font lokal dari proyek asli. Paket model dan dataset tetap disertakan.

### Menjalankan via Docker / Deployment Render.com

```bash
# Pengujian kontainer lokal
docker build -t betoniq-app .
docker run --rm -p 7860:7860 betoniq-app
```

Aplikasi siap di-deploy langsung ke **Render.com** (mendukung `Dockerfile` gratis 100%):
- File Blueprint `render.yaml` sudah disertakan di root repo untuk **1-Click Blueprint Deploy**.
- Health check otomatis terhubung ke `/healthz`.
- `app.py` otomatis membaca `PORT` dinamis yang diberikan oleh Render.

```bash
pytest -v                           # Pengujian penuh backend (18 unit test, mencakup tests/test_api.py)
node --test tests/frontend.test.cjs # Unit test frontend (7 test)
# Tes browser opsional memerlukan npm install dan Chrome/Chromium (5 test E2E)
npm run test:browser
```

**Catatan lingkungan:** artefak model tersimpan memakai `scikit-learn 1.9.1` dan `catboost 1.2.10`. Disarankan memakai versi pustaka yang cocok dengan pelatihan untuk reproduksibilitas. Backend menyertakan penanganan kompatibilitas terbatas apabila pipeline lama gagal karena `__sklearn_tags__` pada CatBoost; penanganan itu tidak menggantikan validasi/pemodelan ulang dalam lingkungan produksi.

**Catatan data:** `report.json` aktual memuat `test_metrics`, `selection`, `age_metrics`, `paired`, `importance`, `shap`, dan **16** unduhan CSV. Ini berbeda dari sebagian nama ringkasan di panduan frontend awal; implementasi dashboard membaca schema aktual.

**Batas penggunaan:** Output model adalah estimasi penelitian, bukan pengganti uji kuat tekan laboratorium maupun sertifikasi struktur.
