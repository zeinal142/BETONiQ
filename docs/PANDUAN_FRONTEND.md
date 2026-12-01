# Panduan Pembuatan Frontend - Proyek Prediksi Kuat Tekan Beton

Dokumen ini ditujukan untuk pengembang / AI lain yang akan merancang atau membangun antarmuka (*frontend*) untuk sistem Machine Learning Prediksi Kuat Tekan Beton (*Concrete Compressive Strength*).

---

## 1. Arsitektur & Cara Menjalankan Backend

Backend menggunakan **FastAPI** dan menyajikan API REST serta berkas statis.

### Persyaratan Lingkungan
- Python 3.10+ (atau 3.14)
- Dependensi menjalankan aplikasi ada di `requirements.txt` (penelitian/pengujian: `requirements-dev.txt`):
  ```bash
  pip install -r requirements.txt
  ```

### Menjalankan Server Backend
```bash
uvicorn app:app --host 127.0.0.1 --port 8000 --reload
```
API akan aktif di `http://127.0.0.1:8000`. Dokumentasi OpenAPI Swagger otomatis tersedia di `http://127.0.0.1:8000/docs`.

---

## 2. Spesifikasi Endpoint REST API

### A. Health Check
- **Endpoint:** `GET /api/health`
- **Respons JSON:**
  ```json
  {
    "status": "ok",
    "model": "CatBoost",
    "run_id": "20261109T161828Z",
    "training_only": true
  }
  ```

### B. Laporan Lengkap Eksperimen (*Master Report*)
- **Endpoint:** `GET /api/report`
- **Deskripsi:** Mengembalikan seluruh ringkasan data penelitian, termasuk:
  - `winner`: Model terbaik terpilih (`"CatBoost"`).
  - `audit` & `protocol`: Ringkasan audit dataset (`1.030` baris mentah, `25` duplikat eksak $\rightarrow$ `1.005` baris unik, `996` kombinasi 8-fitur unik, `9` kelompok konflik target) serta pembagian bebas kebocoran `642 / 163 / 200` (`636 / 160 / 200` grup).
  - `test_metrics`: Skor performa model pemenang pada data uji holdout (`RMSE = 3,5307 MPa`, `MAE = 2,6086 MPa`, `R² = 0,9479`, `200` sampel).
  - `selection` & `holdout_models`: Perbandingan performa 10 model regresi pada 5-fold cross-validation (`selection`) dan holdout test (`holdout_models`).
  - `conformal`: Nilai kuantil non-konformitas $q = 5{,}8564\text{ MPa}$ pada tingkat keyakinan 90% (`163` baris kalibrasi, `160` grup, cakupan holdout `90,0%`).
  - `ranges`: Rentang `min`, `max`, dan `median` untuk 8 fitur data latih (untuk validasi batas input dan Out-of-Domain warning; ditambah pemeriksaan rasio $w/b < 0{,}22$ atau $w/b > 0{,}90$).
  - `scatter`: 200 pasangan nilai `actual` vs `predicted` data uji holdout lengkap dengan atribut `age` dan `group`.
  - `age_metrics`: Analisis residual, CI 95% MAE, dan cakupan konformal per 4 kelompok umur beton (`1–7`, `8–28`, `29–90`, dan `91–365` hari).
  - `paired` & `paired_holdout`: Analisis studi perlakuan duplikat (`raw`, `exact_dedup`, `feature_consolidated`) pada 10×5-fold CV berpasangan (50 fold, koreksi Nadeau–Bengio & Holm–Bonferroni) serta data uji holdout.
  - `importance` & `shap`: Kepentingan fitur berbasis Permutation Importance (`age`, `cement`, ...) dan CatBoost native TreeSHAP (`w_b_ratio`, `log_age`, ...).
  - `references` & `downloads`: 7 rujukan literatur terverifikasi dan daftar 16 berkas artefak CSV eksperimen yang tersedia untuk diunduh.

### C. Prediksi Kuat Tekan (*Single / Batch Prediction*)
- **Endpoint:** `POST /api/predict`
- **Headers:** `Content-Type: application/json`
- **Request Body (Batch Array hingga 500 baris):**
  ```json
  {
    "rows": [
      {
        "cement": 380.0,
        "slag": 0.0,
        "fly_ash": 0.0,
        "water": 180.0,
        "superplasticizer": 0.0,
        "coarse_agg": 960.0,
        "fine_agg": 740.0,
        "age": 28
      }
    ]
  }
  ```
- **Ketentuan Validasi Fisik Parameter:**
  | Fitur | Tipe | Batasan | Satuan / Keterangan |
  |---|---|---|---|
  | `cement` | float | `> 0` | Semen (kg/m³) |
  | `slag` | float | `≥ 0` | Terak Tanur Tinggi / Blast Furnace Slag (kg/m³) |
  | `fly_ash` | float | `≥ 0` | Abu Terbang / Fly Ash (kg/m³) |
  | `water` | float | `> 0` | Air (kg/m³) |
  | `superplasticizer` | float | `≥ 0` | Bahan Tambah Kimia (kg/m³) |
  | `coarse_agg` | float | `≥ 0` | Agregat Kasar / Kerikil (kg/m³) |
  | `fine_agg` | float | `≥ 0` | Agregat Halus / Pasir (kg/m³) |
  | `age` | int | `1 - 365` | Umur Curing Beton (Hari) |

- **Respons JSON (Contoh Keluaran Aktual API):**
  ```json
  {
    "model": "CatBoost",
    "conformal_level": 0.9,
    "conformal_q": 5.856436616859902,
    "predictions": [
      {
        "prediction": 38.422159988417356,
        "lower": 32.56572337155745,
        "upper": 44.27859660527726,
        "water_binder_ratio": 0.47368421052631576,
        "water_cement_ratio": 0.47368421052631576,
        "out_of_domain": false,
        "warnings": []
      }
    ]
  }
  ```
  *Keterangan:* `lower` ($\max(0, \hat{y} - q)$) dan `upper` ($\hat{y} + q$) merupakan interval konformal 90%. Jika nilai campuran berada di luar rentang data latih (`ranges`) atau memiliki rasio $w/b < 0{,}22$ maupun $w/b > 0{,}90$, `out_of_domain` bernilai `true` disertai pesan detail pada `warnings`.

### D. Unduhan Artefak CSV Eksperimen
- **Endpoint:** `GET /api/download/{filename}`
- **Daftar 16 Berkas Valid (di `artifacts/results/`):**
  - `age_metrics.csv`
  - `calibration_scores.csv`
  - `cv_manifest.csv`
  - `duplicate_summary.csv`
  - `holdout_models.csv`
  - `holdout_regimes.csv`
  - `model_comparison.csv`
  - `paired_folds.csv`
  - `paired_oof.csv`
  - `permutation_importance.csv`
  - `selection_folds.csv`
  - `shap_values.csv`
  - `split_manifest.csv`
  - `test_predictions.csv`
  - `tuning_CatBoost.csv`
  - `tuning_XGBoost.csv`

---

## 3. Fitur Utama pada Frontend (BETONIQ — 4 Tab Navigasi)

1. **Tab `Lab Prediksi` (Kalkulator Tunggal & Batch CSV):**
   - Input formulir 8 variabel campuran beton dengan validasi angka real-time.
   - 4 tombol *Preset* cepat (`standar`, `fly_ash`, `tinggi`, `dini`).
   - Penampil hasil: Kuat Tekan titik (MPa), Interval Konformal 90% (Batas Bawah s.d. Batas Atas), Rasio Air/Pengikat ($w/b$), Rasio Air/Semen ($w/c$), serta Peringatan Out-of-Domain jika ada.
   - Sub-panel **`03 / BATCH PROCESSING`**: Drag-and-drop / unggah CSV (maksimal 500 baris) dengan 8 kolom parameter, pratinjau tabel hasil prediksi, dan ekspor hasil ke CSV.

2. **Tab `Dashboard`, `Studi Duplikat`, & `Metode & Data`:**
   - Visualisasi scatter Aktual vs Prediksi pada 200 data uji holdout dengan filter kelompok umur.
   - Bar chart dan tabel perbandingan 10 model (`CatBoost`, `XGBoost + Optuna`, `XGBoost`, `CatBoost + Optuna`, `Gradient Boosting`, `LightGBM`, `Random Forest`, `SVR`, `Ridge`, `Dummy mean`).
   - Analisis galat berdasarkan 4 kelompok umur beton (`1–7`, `8–28`, `29–90`, `91–365` hari).
   - Studi 3 rezim penanganan data duplikat (`raw`, `exact_dedup`, `feature_consolidated`) dan uji signifikansi statistik berpasangan (koreksi Nadeau–Bengio & Holm–Bonferroni).
   - Analisis kepentingan variabel (`Permutation Importance` & `CatBoost native TreeSHAP`).
   - Tombol unduh untuk 16 berkas CSV hasil eksperimen langsung dari endpoint `/api/download/{filename}`.

---

## 4. Struktur Direktori Proyek

```
proyek_beton/
├── app.py                      # Aplikasi FastAPI & handler REST API
├── utils.py                    # Pembagi grup, fitur rasio, statistik Nadeau-Bengio & Bootstrap
├── experiment.py               # Pipeline pelatihan ML & pembuatan artefak
├── requirements.txt            # Dependensi Python
├── PANDUAN_FRONTEND.md         # Dokumen ini (spesifikasi API & arsitektur frontend)
├── artifacts/                  # Artefak utama produksi
│   ├── models/bundle.joblib    # Bundel model CatBoost, conformal q, dan rentang OOD
│   └── results/                # report.json + 16 file CSV hasil eksperimen
├── data/                       # Dataset asli UCI (Concrete_Data.xls)
├── static/                     # Implementasi frontend BETONIQ (HTML/CSS/JS tanpa CDN)
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── fonts/
├── results/                    # Hasil verifikasi screenshot UI & artefak tambahan
└── tests/                      # 18 unit test Python + 7 tes JS frontend + 5 tes browser E2E
```
