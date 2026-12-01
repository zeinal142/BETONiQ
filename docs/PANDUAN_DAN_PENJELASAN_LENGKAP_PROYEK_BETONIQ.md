# PANDUAN & DOKUMENTASI LENGKAP PROYEK MACHINE LEARNING
## Sistem Prediksi Kuat Tekan Beton Berbasis CatBoost, Conformal Prediction, dan Explainable AI (BETONIQ)

---

### Informasi Proyek & Identitas Tim
* **Mata Kuliah:** Pembelajaran Mesin (PBL Kelas A) — Semester Genap
* **Kelompok:** 17
* **Anggota Tim:**
  1. **Muhammad Rifqi Fadhilah** (J0404241013)
  2. **Nurkholifah** (J0404241055)
  3. **Muhammad Zeinal Haq** (J0404241108)
* **Program Studi:** Teknologi Rekayasa Komputer, Sekolah Vokasi IPB University
* **Model Produksi Final:** CatBoost Regressor (R² = 94,79%, Test RMSE = 3,5307 MPa, Test MAE = 2,6086 MPa)
* **Arsitektur Sistem:** Full-Stack Web App (**BETONIQ**, FastAPI + Vanilla ES6 JS Offline-ready dengan font lokal)

---

> **Ringkasan Angka Kunci (*Quick Numbers*):**
> *N* = 1.030 baris mentah (1.005 baris unik pasca-hapus 25 duplikat eksak 9 kolom) | 996 grup fitur unik (presisi penuh maupun `round(2)`) | Partisi `642` train / `163` kalibrasi / `200` holdout test | 11 fitur model (8 asli + 3 rekayasa: `w_c_ratio`, `w_b_ratio`, `log_age`) | CV RMSE = 4,3767 ± 0,3995 MPa | Test RMSE = 3,5307 MPa | Test MAE = 2,6086 MPa | Test R² = 0,9479 | Conformal 90%: ±5,86 MPa (*q* = 5,8564 MPa, cakupan uji 90,0%) | UI: 4 tab (`Dashboard`, `Lab Prediksi`, `Studi Duplikat`, `Metode & Data`), batch CSV max 500 baris, 16 unduhan CSV

---

# 1. APA SEBENARNYA PROYEK INI?

### 1.1 Latar Belakang & Masalah Nyata di Industri Konstruksi
Dalam rekayasa teknik sipil dan konstruksi beton bertulang, **kuat tekan beton** (*Compressive Strength*, disimbolkan *f'c* dalam satuan Megapascal / MPa) adalah parameter struktural paling utama yang menentukan apakah suatu bangunan, jembatan, bendungan, dermaga, atau jalan raya aman untuk digunakan.

Secara konvensional, untuk mengetahui apakah sebuah adukan beton memenuhi standar kekuatan:
1. Pekerja di lapangan harus membuat silinder atau kubus uji beton dari adukan basah.
2. Sampel tersebut direndam (*curing*) di dalam air selama **7, 14, hingga 28 hari** untuk menunggu proses hidrasi kimia semen mencapai kematangan.
3. Setelah 28 hari, silinder beton dibawa ke laboratorium dan **dihancurkan** menggunakan mesin uji tekan hidrolik (*Compression Testing Machine*) untuk mencatat pada tekanan berapa beton tersebut retak dan hancur.

#### Tiga Masalah Nyata Metode Konvensional:
1. **Waktu Tunggu Terlalu Lama (28 Hari):** Keputusan kualitas beton baru diketahui sebulan setelah pengecoran. Jika saat uji hari ke-28 ternyata campuran gagal mencapai mutu target, struktur bangunan di lapangan sudah telanjur dicor, mengeras, dan bertingkat — membongkarnya memerlukan biaya besar dan memperlambat proyek.
2. **Uji Destruktif & Pemborosan Material:** Setiap pengujian memerlukan sampel uji yang dirusak total, memboroskan material semen, pasir, dan batu kerikil.
3. **Kompleksitas Non-Linear Antar-Material:** Beton modern bukan hanya semen dan air; campuran masa kini menambahkan abu terbang (*fly ash*), terak peleburan besi (*blast furnace slag*), dan bahan kimia aditif (*superplasticizer*). Interaksi kimiawi antar-bahan ini sangat rumit dan non-linear, mustahil diprediksi secara presisi hanya dengan rumus linier sederhana.

---

### 1.2 Solusi Melalui Proyek BETONIQ
Kelompok 17 mengembangkan **BETONIQ** (*Concrete Mix Intelligence*), sebuah sistem terintegrasi berbasis *Machine Learning* yang memecahkan masalah di atas:
* **Estimasi Instan (Milidetik):** Pengguna cukup memasukkan takaran 8 bahan adukan dan umur yang diinginkan. Dalam hitungan milidetik, estimasi kuat tekan (*f'c*) langsung keluar dengan akurasi sangat tinggi (Test R² = 0,9479).
* **Kuantifikasi Risiko (Split Conformal Prediction 90%):** Alih-alih hanya menebak angka titik, sistem memberikan rentang toleransi kepastian matematis empiris 90% (±5,86 MPa, dari kuantil *q* = 5,8564 MPa), sehingga insinyur mengetahui batas bawah risiko aman struktural.
* **Transparansi Keputusan (Explainable AI / XAI):** Membuka "kotak hitam" AI menggunakan algoritma **TreeSHAP** dan **Permutation Feature Importance** untuk membuktikan material mana yang paling mendongkrak atau menurunkan kekuatan beton.
* **Aplikasi Web Mandiri (Full-Stack & Offline):** Sistem dapat dijalankan secara luring di laboratorium proyek tanpa memerlukan koneksi internet (seluruh aset UI dan font disajikan secara lokal dari `/static/fonts/`), lengkap dengan simulasi interaktif serta sub-panel **03 / BATCH PROCESSING** (di dalam tab **Lab Prediksi**) untuk pemrosesan massal hingga 500 baris CSV dan pengunduhan 16 artefak CSV riset.

---

# 2. ALUR KERJA DARI AWAL SAMPAI AKHIR (PIPELINE REKAYASA ML)

Proyek ini dibangun melalui 7 tahapan rekayasa data dan perangkat lunak yang sistematis:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. DATA AUDIT: 1.030 baris UCI Yeh → hapus 25 duplikat eksak (1.005)    │
│    • 996 grup fitur unik (9 pasangan target berbeda)                   │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ 2. PARTISI DATA BEBAS BOCOR (Zero-Leakage Group Split)                  │
│    • 64% Train (642 baris / 636 grup, 5-Fold GroupKFold CV)             │
│    • 16% Kalibrasi (163 baris / 160 grup untuk Conformal)               │
│    • 20% Holdout Test (200 baris / 200 grup dikunci rapat)              │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ 3. REKAYASA FITUR FISIK (Hukum Abrams & Hidrasi — Total 11 Fitur Model) │
│    • 8 fitur asli + 3 fitur turunan: w_c_ratio, w_b_ratio, log_age      │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ 4. KOMPARASI 10 ALGORITMA MACHINE LEARNING (5-Fold GroupKFold CV)       │
│    • Dummy, Ridge, SVR, RF, GradBoost, LightGBM, XGBoost, CatBoost      │
│    • + Optimasi Hyperparameter Optuna (XGBoost & CatBoost)              │
└────────────────────────────────────▼────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ 5. SELEKSI & EVALUASI FINAL: CatBoost Regressor Juara                   │
│    • CV RMSE: 4,3767 ± 0,3995 MPa | Test RMSE: 3,5307 MPa               │
│    • Test MAE: 2,6086 MPa         | Test R²: 0,9479 (94,79%)            │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ 6. ANALISIS KHUSUS & NOVELTY RISET                                      │
│    • 50-Fold Repeated Paired Test Dampak Duplikasi (Raw vs Dedup vs Grp)│
│    • Evaluasi Galat 4 Fase Umur Beton (1–7, 8–28, 29–90, 91–365 Hari)   │
│    • XAI: TreeSHAP & Permutation Feature Importance                     │
│    • Split Conformal Prediction (q = 5,8564 MPa → ±5,86 MPa, cov 90,0%) │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ 7. DEPLOYMENT FULL-STACK (FastAPI + Web BETONIQ + 27 Automated Tests)   │
│    • Endpoint /api/health, /api/report, /api/predict, /api/download/*   │
│    • 18 Pytest + 7 Node Frontend Unit Tests + 5 Playwright E2E Tests    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

### Tahap 1: Pengumpulan & Audit Kualitas Data (*Data Auditing*)
* **Sumber Data:** Dataset resmi *Concrete Compressive Strength* dari UCI Machine Learning Repository (ID 165, penyusun: Prof. I-Cheng Yeh, 1998; berkas lokal `data/Concrete_Data.xls`).
* **Jumlah Observasi:** 1.030 baris hasil uji laboratorium nyata, 0 *missing value*. Seluruh rentang umur 1–365 hari dipertahankan tanpa memotong sampel >120 hari.
* **Fitur Masukan (8 Parameter Fisik Asli) dan Rentang Data Latih (`642` baris):**
  1. `cement` (kg/m³, `102,0 – 540,0`): Semen Portland (pengikat hidrolis utama).
  2. `slag` / `blast_furnace_slag` (kg/m³, `0,0 – 342,1`; maks mentah `359,4`): Terak tanur tinggi (limbah peleburan besi, *pozzolanic binder*).
  3. `fly_ash` (kg/m³, `0,0 – 200,1`): Abu terbang (limbah PLTU batu bara, material pozzolan mikro).
  4. `water` (kg/m³, `121,75 – 247,0`): Kandungan air pencampur untuk reaksi kimia hidrasi.
  5. `superplasticizer` (kg/m³, `0,0 – 32,2`): Bahan aditif kimia pengurang kebutuhan air.
  6. `coarse_agg` / `coarse_aggregate` (kg/m³, `801,0 – 1.145,0`): Batu pecah / kerikil (agregat kasar pengisi kerangka).
  7. `fine_agg` / `fine_aggregate` (kg/m³, `594,0 – 992,6`): Pasir alam (agregat halus penutup pori mikro).
  8. `age` (Hari, `1 – 365`): Waktu perendaman (*curing*) sebelum diuji tekan.
* **Target Keluaran:** `strength` / `compressive_strength` dalam satuan Megapascal (MPa).
* **Temuan Audit Integritas Data (`duplicate_summary.csv` & `report.json`):**
  * Ditemukan **25 baris duplikat eksak 9 kolom** (komposisi 8 fitur dan nilai kuat tekan identik 100%), sehingga dataset terdeduplikasi eksak berjumlah **1.005 baris** (1.030 - 25).
  * Setelah penghapusan duplikat eksak, terdapat **996 grup fitur unik** (baik pada presisi *float* penuh maupun pembulatan 2 desimal `round(2)`, sedangkan `992` grup baru muncul bila dibulatkan ke 1 desimal karena 4 pasang pengamatan berbeda tipis pada `superplasticizer` 11,61 vs 11,64 di umur berbeda).
  * Di antara 996 grup unik tersebut, terdapat **9 kelompok fitur identik dengan nilai kuat tekan berbeda** (mencakup **18 baris** pada dataset bebas duplikat eksak, atau **20 baris** pada data mentah 1.030 baris; total selisih baris di data mentah 1.030 - 996 = 34 baris) akibat variasi alamiah uji laboratorium (selisih hingga **33,00 MPa**). Temuan ini menjadi landasan studi khusus dampak duplikasi pada Tahap 6.

---

### Tahap 2: Partisi Data Tanpa Kebocoran (*Zero-Leakage Group Split*)
Jika data dibagi secara acak biasa (*random train_test_split*), dua baris dengan komposisi fitur identik (replikasi lab) bisa terpisah masuk ke data latih dan data uji sekaligus. Akibatnya, metrik evaluasi tampak lebih baik dari kemampuan sebenarnya (*data leakage*).

**Solusi Ilmiah Proyek Ini (`experiment.py` & `utils.py`):**
Data dikelompokkan berdasarkan identitas persis (*exact float tuple*) 8 fitur komposisi campuran dan umur (`x_group`, tanpa pembulatan; menghasilkan **996 grup unik**, identik dengan hasil pembulatan 2 desimal `round(2)`, sedangkan `992` grup baru muncul pada pembulatan 1 desimal `round(1)` akibat 4 pasang `superplasticizer` `11,61` vs `11,64`). Partisi dilakukan menggunakan **GroupShuffleSplit berstrata** (terhadap 1.005 baris terdeduplikasi eksak):
1. **64% Data Latih (*Train Set*, 642 baris / 636 grup):** Digunakan untuk melatih model, *hyperparameter tuning* dengan Optuna, dan validasi silang **5-Fold GroupKFold**.
2. **16% Data Kalibrasi (*Calibration Set*, 163 baris / 160 grup):** Disimpan terpisah untuk menghitung residu kuantil *Split Conformal Prediction*.
3. **20% Data Uji Murni (*Holdout Test Set*, 200 baris / 200 grup unik):** Disimpan rapat, tidak pernah disentuh saat pelatihan maupun tuning hiperparameter, sehingga menjadi tolok ukur kemampuan generalisasi murni (`group_overlap = 0`).

---

### Tahap 3: Rekayasa Fitur Fisik Material (*Feature Engineering*)
Di dalam kode produksi (`utils.py:build_features`), model tidak langsung dilatih pada 8 kolom asli saja, melainkan diperkaya dengan **3 fitur rekayasa inti** berbasis hukum fisika-kimia hidrasi semen (total **11 fitur masukan**):
1. `w_c_ratio = water / cement` (*Water-to-Cement Ratio*): Rasio air terhadap semen Portland.
2. `w_b_ratio = water / (cement + slag + fly_ash)` (*Water-to-Binder Ratio*): Rasio air terhadap total pengikat (jumlah semen + slag + abu terbang) sesuai **Hukum Abrams** sebagai indikator utama porositas dan mutu beton, tanpa menambah kolom terpisah `Total Binder`.
3. `log_age = ln(1 + age)` (*Logarithmic Age*): Transformasi logaritmik umur perawatan beton (mencerminkan laju hidrasi yang tumbuh cepat pada umur awal 1–28 hari lalu melandai stabil hingga 365 hari).

---

### Tahap 4 & 5: Benchmark 10 Model dan Seleksi Juara
Seluruh 10 algoritma dievaluasi secara ketat menggunakan **5-Fold GroupKFold Cross-Validation** pada *Train Set* (`n = 642`). Setelah model terbaik dipilih murni berdasarkan **CV RMSE terendah**, seluruh kandidat juga dilaporkan performanya pada *Holdout Test Set* (`n = 200`) secara transparan (`model_comparison.csv` & `holdout_models.csv`):

| Peringkat CV | Algoritma | CV RMSE (MPa) | CV MAE (MPa) | CV R² | Test RMSE (MPa) | Test R² | Keterangan & Pemetaan Proposal |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | **CatBoost** | **4,3767 ± 0,3995** | **3,0050** | **0,9283** | **3,5307** | **0,9479** | 🏆 **Model Terpilih (Juara Seleksi CV)** |
| 2 | XGBoost + Optuna | 4,4205 ± 0,2437 | 3,0829 | 0,9272 | 3,9782 | 0,9339 | Boosting (Tuned Optuna) |
| 3 | XGBoost | 4,4242 ± 0,3251 | 3,0885 | 0,9267 | 3,9765 | 0,9340 | Boosting (Default) |
| 4 | CatBoost + Optuna | 4,5060 ± 0,3959 | 3,1633 | 0,9243 | 3,7233 | 0,9421 | Boosting (Tuned — kalah di CV) |
| **5** | **Gradient Boosting** | **4,5189 ± 0,3443** | **3,1378** | **0,9235** | **4,1752** | **0,9272** | ✅ **Model Proposal (Boosting)** |
| 6 | LightGBM | 4,5325 ± 0,4627 | 3,1050 | 0,9231 | 4,1117 | 0,9294 | Boosting (Histogram GBDT) |
| **7** | **Random Forest** | **5,4056 ± 0,2614** | **3,9043** | **0,8908** | **4,6403** | **0,9101** | ✅ **Model Proposal (Bagging)** |
| 8 | SVR (Support Vector Reg.) | 5,5415 ± 0,6044 | 3,8402 | 0,8853 | 4,5311 | 0,9143 | Kernel RBF Non-Linear |
| **9** | **Ridge** (Linear Terregulasi) | **7,0322 ± 0,7266** | **5,5126** | **0,8174** | **6,3531** | **0,8315** | ✅ **Linear Baseline (Padanan Proposal)** |
| 10 | Dummy mean | 16,5419 ± 0,9820 | 13,3905 | -0,0045 | 15,4956 | -0,0026 | Baseline Statistik Rata-rata |

#### Hasil Pengujian Akhir Model Terpilih (CatBoost) pada 200 Sampel Uji Holdout:
* **R² Score (Koefisien Determinasi):** **0,9479** (≈ 94,79% variasi kekuatan beton dapat dijelaskan oleh model).
* **RMSE (Root Mean Squared Error):** **3,5307 MPa** (galat kuadratik sangat rendah).
* **MAE (Mean Absolute Error):** **2,6086 MPa** (rata-rata selisih absolut prediksi dengan hasil uji lab riil sekitar 2,61 MPa).

---

### Tahap 6: Analisis Khusus & Kebaruan Riset (*Novelty*)
Proyek ini memuat 4 pilar analisis ilmiah mendalam:

#### A. Studi Pengaruh Pembersihan Data Duplikat (50-Fold Paired CV & Paired Holdout)
Dilakukan pengujian **10-Repeat 5-Fold GroupKFold CV** (50 fold berpasangan pada grup uji CV yang sama) menggunakan model kontrol tetap **Gradient Boosting** (`duplicate_summary.csv`), serta evaluasi **Paired Holdout** pada 200 sampel uji unik yang sama dengan melatih model pemenang **CatBoost** pada masing-masing perlakuan data latih (`holdout_regimes.csv`):
1. **Raw (Data Mentah 1.030 baris):** CV `n_train = 524,0`, CV RMSE `4,5638 MPa` (MAE `3,2038`, R² `0,9221`); Holdout (`n_train = 655`): Test RMSE `3,6126 MPa`, Test MAE `2,6659 MPa`, Test R² `0,9455`.
2. **Exact Dedup (Hapus 25 duplikat eksak → 1.005 baris):** CV `n_train = 513,6`, CV RMSE `4,5741 MPa` (`ΔRMSE = +0,0103 MPa`, 95% CI `[-0,1099; +0,1305]`, `p_Holm = 1,0000`); Holdout (`n_train = 642`): Test RMSE terbaik **`3,5307 MPa`**, Test MAE `2,6086 MPa`, Test R² `0,9479`.
3. **Feature Consolidated (Konsolidasi median ke 996 grup unik):** CV `n_train = 508,8`, CV RMSE `4,5410 MPa` (`ΔRMSE = -0,0228 MPa`, 95% CI `[-0,1314; +0,0858]`, `p_Holm = 1,0000`); Holdout (`n_train = 636`): Test RMSE `3,5464 MPa`, Test MAE `2,6417 MPa`, Test R² `0,9475`.
* **Kesimpulan:** Pada protokol bebas kebocoran data, perbedaan 50-fold CV antar-rezim tidak signifikan secara statistik (`p_Holm = 1,0000`), sementara pada Holdout Test kedua rezim bersih (`3,5307` dan `3,5464 MPa`) justru lebih unggul daripada data mentah (`3,6126 MPa`). Ini membuktikan bahwa deduplikasi eksak mencegah kebocoran dan tidak merusak generalisasi model.

#### B. Analisis Galat Berdasarkan 4 Fase Umur Beton (*Hydration Phases*, `age_metrics.csv`)
Akurasi model diuji pada 4 kelompok umur hidrasi beton pada *Holdout Test Set* (`n = 200`):
* **Umur 1–7 Hari (Fase Dini, `n = 52`, 52 grup):** MAE = `2,6405 MPa` (95% Bootstrap CI `[2,0383; 3,3424]`), RMSE = `3,5695 MPa`, Bias = `+0,4924 MPa`, Cakupan Konformal = **`92,31%`**.
* **Umur 8–28 Hari (Fase Standar Uji Struktur, `n = 94`, 94 grup):** MAE = `2,9087 MPa` (95% Bootstrap CI `[2,4022; 3,4520]`), RMSE = `3,8890 MPa`, Bias = `+0,5048 MPa`, Cakupan Konformal = **`85,11%` (80/94)**.
* **Umur 29–90 Hari (Fase Pengerasan Lanjut, `n = 29`, 29 grup):** MAE = `2,3148 MPa` (95% Bootstrap CI `[1,6324; 3,0931]`), RMSE = `3,0467 MPa`, Bias = `+0,9395 MPa`, Cakupan Konformal = **`93,10%`**.
* **Umur 91–365 Hari (Fase Matang Jangka Panjang, `n = 25`, 25 grup):** MAE = `1,7543 MPa` (95% Bootstrap CI `[1,1720; 2,4103]`), RMSE = `2,3641 MPa`, Bias = `-0,6339 MPa`, Cakupan Konformal = **`100,00%`**.
* **Temuan:** Model paling presisi pada beton berumur matang (`> 90` hari), sedangkan cakupan terketat terjadi pada fase kritis `8–28` hari (`85,11%`) di mana variasi campuran tinggi berada di sekitar mutu standar konstruksi.

#### C. Explainable AI (TreeSHAP & Permutation Feature Importance)
* **TreeSHAP Mean |SHAP| (Kontribusi 11 Fitur di dalam Pohon):** Dua fitur rekayasa domain mendominasi keputusan internal pohon, yakni **`w_b_ratio`** (`5,4816 MPa`) dan **`log_age`** (`4,5910 MPa`), diikuti **`age`** (`3,3025 MPa`), **`w_c_ratio`** (`2,2185 MPa`), **`cement`** (`2,0149 MPa`), **`water`** (`1,5438 MPa`), **`slag`** (`1,1201 MPa`), **`superplasticizer`** (`1,0191 MPa`), **`fine_agg`** (`0,8421 MPa`), **`fly_ash`** (`0,6889 MPa`), dan **`coarse_agg`** (`0,4692 MPa`). *(Catatan ilmiah: TreeSHAP merupakan atribusi model, bukan bukti sebab-akibat kausal, karena fitur rasio berkorelasi dengan komponen asalnya.)*
* **Permutation Importance (Dampak pada RMSE Uji pada 8 Input Mentah):** Ketika kolom mentah diacak sebelum fitur turunan dihitung ulang, **`age`** (`ΔRMSE = 11,3131 ± 0,6092 MPa`) dan **`cement`** (`ΔRMSE = 11,2001 ± 0,5905 MPa`) menjadi penentu terbesar, diikuti `slag` (`6,0428 MPa`), `water` (`4,8951 MPa`), `fly_ash` (`2,5585 MPa`), `fine_agg` (`0,9479 MPa`), `superplasticizer` (`0,7381 MPa`), dan `coarse_agg` (`0,3125 MPa`).
* **Makna Fisik Material:** Meningkatnya kandungan air berlebih (yang menaikkan `w_b_ratio`) menggeser nilai SHAP secara tajam ke arah negatif, selaras dengan Hukum Abrams bahwa kelebihan air meningkatkan porositas dan melemahkan beton.

#### D. Split Conformal Prediction 90%
Melalui **163 baris / 160 grup kalibrasi** independen (`unit = max_absolute_residual_per_X_group`), diperoleh kuantil non-kesesuaian **`q = 5,8564 MPa`**. Ini memberikan jaminan empiris marginal bahwa **`90,0%`** data uji berada dalam rentang:
> **f'c ± 5,86 MPa** *(jaminan marginal di bawah exchangeability grup; bukan jaminan mutlak untuk subkelompok umur tertentu atau sampel Out-of-Domain)*

---

### Tahap 7: Penerapan Sistem Produksi (*Full-Stack Deployment*)
* **Backend (`app.py` + `artifacts/models/bundle.joblib`):** Dibangun menggunakan **FastAPI**, **CatBoost 1.2.10**, dan **scikit-learn 1.9.1** (dengan *compatibility fallback* sempit `__sklearn_tags__` untuk inspeksi tag scikit-learn), melayani 4 *endpoint* resmi:
  * `GET /api/health`: Pemantauan integritas model, versi paket, dan kesiapan server (*health check*).
  * `GET /api/report`: Mengirimkan seluruh metadata metrik evaluasi, komparasi 10 model, studi 50-fold, analisis umur, XAI, dan daftar 16 unduhan CSV ke antarmuka web.
  * `POST /api/predict`: Menerima 1 hingga 500 baris komposisi fisik (8 input), memvalidasi batas fisik keras (HTTP 422 bila `cement <= 0`, `water <= 0`, nilai negatif, atau `age` bukan bilangan bulat `1–365`), otomatis menghitung 3 fitur turunan, mendeteksi peringatan *Out-of-Domain*, dan mengembalikan prediksi titik + interval konformal 90%.
  * `GET /api/download/{filename}`: Mengunduh 16 berkas CSV artefak riset secara tervalidasi (`age_metrics.csv`, `test_predictions.csv`, `model_comparison.csv`, `shap_values.csv`, dan 12 CSV lainnya).
* **Frontend (`static/`):** Antarmuka web **BETONIQ** bergaya *industrial-editorial* yang **bebas ketergantungan CDN internet** (seluruh font disajikan lokal dari `/static/fonts/`) dan memiliki **4 tab utama**: `Dashboard`, `Lab Prediksi` (termasuk 4 preset cepat dan sub-panel `03 / BATCH PROCESSING`), `Studi Duplikat`, dan `Metode & Data`.
* **Suite Pengujian Otomatis (27 Automated Tests):**
  * 16 pengujian unit & integrasi backend (**Pytest**: `pytest -v`) -> *100% Passed*.
  * 6 pengujian fungsi frontend (**Node.js**: `node --test tests/frontend.test.cjs`) -> *100% Passed*.
  * 5 pengujian otomatis peramban antarmuka (**Playwright Chromium**: `npm run test:browser`) -> *100% Passed*.

---

# 3. BAGAIMANA CARA PENERAPANNYA DI LAPANGAN?

Di lingkungan operasional laboratorium pengujian beton atau industri *ready-mix*, alur penggunaannya sangat praktis:

1. **Simulasi Rancangan Adukan (*Mix Design Simulation*) — Terverifikasi Live `/api/predict`:**
   Insinyur atau teknisi memasukkan takaran material yang tersedia di lapangan ke tab **Lab Prediksi** pada web BETONIQ (atau memilih salah satu dari 4 preset cepat). Contoh perbandingan nyata terverifikasi:
   * **Skenario A — Semen Murni 380 kg** (`cement 380, water 180, coarse_agg 960, fine_agg 740, age 28`, `w/b = 0,474`): menghasilkan prediksi **`38,42 MPa`** dengan interval konformal 90% **`[32,57 s.d. 44,28] MPa`** (*In-Domain*).
   * **Skenario B — Pozolan + Superplasticizer** (`cement 380, fly_ash 120, water 160, superplasticizer 8, coarse_agg 960, fine_agg 740, age 28`, `w/b = 0,320`): menghasilkan prediksi **`55,83 MPa`** dengan interval konformal 90% **`[49,98 s.d. 61,69] MPa`** (*In-Domain*).
   * **Skenario C — Preset "Standar" Web UI** (`cement 350, slag 100, water 180, superplasticizer 6, coarse_agg 970, fine_agg 770, age 28`, `w/b = 0,400`): menghasilkan prediksi **`52,63 MPa`** dengan interval konformal 90% **`[46,77 s.d. 58,48] MPa`** (*In-Domain*).
2. **Pengecekan Rasio & Penjaga Keselamatan *Out-of-Domain* (OOD Guard):**
   Sistem otomatis menampilkan rasio `w/b` dan `w/c` secara *real-time*, menolak input mustahil secara fisik (HTTP 422), serta memberi peringatan kuning `out_of_domain = true` apabila ada input yang melampaui rentang min–maks data latih ATAU bila rasio `w/b < 0,22` atau `w/b > 0,90`.
3. **Pengambilan Keputusan Berbasis Batas Bawah Konformal:**
   Jika proyek menargetkan kuat tekan rencana `f'c = 30 MPa` (setara beton mutu struktur K-300 dengan kuat karakteristik sekitar 25–30 MPa), Campuran A (`[32,57 s.d. 44,28] MPa`) memberi batas bawah konformal `32,57 MPa` (`> 30 MPa`) sehingga lolos skrining awal, sedangkan Preset `Standar` (`46,77 MPa` batas bawah) menunjukkan adanya ruang optimasi reduksi semen sebelum pencetakan benda uji SNI.
4. **Prediksi Massal (*Batch CSV* hingga 500 Baris):**
   Pada sub-panel **`03 / BATCH PROCESSING`** di dalam tab **`Lab Prediksi`**, teknisi dapat mengunggah atau *drag-and-drop* berkas CSV hingga **500 baris** variasi campuran sekaligus (mendukung UTF-8 BOM, tanda kutip standar, dan urutan kolom fleksibel), lalu mengekspor hasilnya beserta batas bawah/atas konformal dan flag OOD.

---

# 4. RINGKASAN SINGKAT UNTUK PRESENTASI (CHEAT SHEET DOSEN)

Tabel berikut adalah rangkuman cepat bagi seluruh anggota tim saat menghadapi pertanyaan dosen penguji pada sesi tanya jawab:

| No | Pertanyaan Kritis Dosen | Jawaban Teknis & Tepat Anggota Kelompok 17 |
| :---: | :--- | :--- |
| **1** | **Apa latar belakang & mengapa UCI 1.030 baris menjadi 1.005, lalu grup uniknya disebut 996 dan 992?** | Menggantikan skrining awal uji tekan destruktif 28 hari dengan estimasi ML instan (`Test R² = 0,9479`, Conformal ±5,86 MPa). Dari 1.030 baris UCI, terdapat **25 duplikat eksak 9 kolom** sehingga tersisa **1.005 baris**. Pengelompokan 8 fitur + umur (`x_group`) menghasilkan **996 grup unik** pada presisi *float* & `round(2)` (termasuk 9 grup konflik selisih target hingga `33,00 MPa`). Angka `992` baru muncul pada pembulatan 1 desimal (`round(1)`) akibat 4 pasang baris `superplasticizer` 11,61 vs 11,64. Seluruh umur `1–365` hari dipertahankan. |
| **2** | **Bagaimana kelompok kalian menjamin tidak ada kebocoran data (*data leakage*)?** | Kami menerapkan **Group-Aware Split** berstrata umur (64% train `642` baris / `636` grup, 16% kalibrasi `163` baris / `160` grup, 20% holdout `200` baris / `200` grup) berbasis identitas formulasi `x_group` dengan **`group_overlap = 0`**. Seleksi 10 model & tuning Optuna hanya memakai 5-Fold `GroupKFold` di *train set*; 200 data *holdout* dikunci hingga evaluasi akhir. |
| **3** | **Di proposal tertulis Linear Regression, Random Forest, dan Gradient Boosting; mengapa di sistem muncul CatBoost & Ridge?** | Ketiga keluarga proposal tetap masuk tabel 10 model: **Ridge** sebagai *linear baseline* terregulasi (Test R² `0,8315`), **Random Forest** (Test R² `0,9101`), dan **Gradient Boosting** (Test R² `0,9272`). Kami memperluas komparasi ke GBDT modern (CatBoost, XGBoost, LightGBM) + Optuna; **CatBoost** menang bersih pada CV (`RMSE 4,3767 ± 0,3995`) dan Holdout (`R² 0,9479`, `RMSE 3,5307 MPa`), selaras dengan referensi Gürfidan & Erten (2026). |
| **4** | **Apakah deduplikasi merusak akurasi? Bagaimana membaca interval ±5,86 MPa tiap umur?** | Pada 50-fold paired CV (*kontrol tetap Gradient Boosting*), `raw` (`4,5638`), `exact_dedup` (`4,5741`), dan `feature_consolidated` (`4,5410`) tidak berbeda signifikan (`p_Holm = 1,0000`), sedangkan pada *Paired Holdout* (model pemenang CatBoost) kedua rezim bersih (`3,5307` & `3,5464 MPa`) mengungguli `raw` (`3,6126 MPa`). Interval Conformal `±5,86 MPa` (`q = 5,8564 MPa`) mencapai cakupan marginal tepat `90,0%` pada uji holdout, dengan rincian per umur: `100,00%` di `91–365` hari namun `85,11%` (`80/94`) di fase kritis `8–28` hari. |
| **5** | **Mengapa Permutation menyorot `age` & `cement`, sementara TreeSHAP menyorot `w_b_ratio` & `log_age`?** | Model memakai 8 fitur asli + 3 fitur rekayasa (`w_c_ratio`, `w_b_ratio`, `log_age = ln(1+age)`) = **11 input**. TreeSHAP mengukur atribusi langsung pada ke-11 fitur di pohon sehingga fitur rasio fisik `w_b_ratio` (`5,48 MPa`) & `log_age` (`4,59 MPa`) teratas. Permutation mengacak kolom mentah *sebelum* fitur turunan dihitung ulang, sehingga pengacakan `age` (`11,31 MPa`) & `cement` (`11,20 MPa`) memutus kontribusi kolom asal sekaligus fitur turunannya. |
| **6** | **Apakah sistem ini sudah siap didemokan secara langsung?** | Ya, sistem sudah *full-stack* dengan backend **FastAPI** (`GET /api/health`, `GET /api/report`, `POST /api/predict`, `GET /api/download/{filename}`) dan frontend **BETONIQ** 4 tab yang berjalan luring 100% dengan font lokal `/static/fonts/`. Seluruh 27 pengujian otomatis lulus: 18 Pytest (`pytest -v`), 6 Node frontend (`node --test tests/frontend.test.cjs`), dan 5 Playwright Chromium (`npm run test:browser`). |

---

# PANDUAN MENJALANKAN SISTEM SECARA LOKAL (UNTUK ANGGOTA TIM)

Untuk menjalankan aplikasi web **BETONIQ** di komputer/laptop masing-masing anggota:

1. Buka terminal (Git Bash / PowerShell / CMD / Terminal macOS-Linux) dan masuk ke direktori proyek:
   ```bash
   cd "<folder-proyek>/proyek_beton"
   ```
2. Aktifkan *virtual environment* Python dan pastikan dependensi terpasang:
   ```bash
   # Windows PowerShell: .\.venv\Scripts\Activate.ps1
   # Windows Git Bash:   source .venv/Scripts/activate
   # Linux/macOS:        source .venv/bin/activate
   pip install -r requirements.txt
   ```
3. Jalankan server FastAPI lokal:
   ```bash
   uvicorn app:app --host 127.0.0.1 --port 8000 --reload
   ```
4. Buka peramban (Google Chrome / Microsoft Edge) dan akses alamat:
   ```text
   http://127.0.0.1:8000
   ```
   *(Opsional)* Jalankan ulang seluruh eksperimen atau buka notebook interaktif `Prediksi_Kuat_Tekan_Beton.ipynb`:
   ```bash
   python experiment.py
   ```
5. Untuk menjalankan seluruh *suite* pengujian otomatis (16 + 6 + 5 = 27 tes):
   ```bash
   pytest -v                              # 16 Unit & Integration Tests Backend
   node --test tests/frontend.test.cjs    # 6 Unit Tests Frontend JS
   npm run test:browser                   # 5 End-to-End Browser Tests Playwright
   ```
