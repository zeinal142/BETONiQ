# Panduan Pengerjaan & Draft Laporan Penelitian

**Judul Penelitian:**  
**Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton**

---

## A. Struktur Berkas Proyek
| Berkas / Direktori | Fungsi Utama |
|---|---|
| `experiment.py` | Pipeline penelitian bebas kebocoran data (*Zero-Leakage*): audit duplikat (`raw` vs `exact_dedup` vs `feature_consolidated`), *Paired Repeated GroupKFold* ($10 \times 5 = 50$ *fold*) + koreksi variansi Nadeau–Bengio & *Holm–Bonferroni*, seleksi 10 model + *tuning* Optuna, dekomposisi galat per 4 kelompok umur beton, *Group-Aware Split Conformal Prediction* (90%), *Permutation Importance* & *TreeSHAP*, serta pembuatan laporan JSON, 16 berkas CSV, bundel model, dan grafik PNG |
| `Prediksi_Kuat_Tekan_Beton.ipynb` | Notebook eksplorasi & eksperimen baseline pemuatan data, EDA, perbandingan model awal, serta analisis faktor pengaruh |
| `app.py` | Backend FastAPI + peladen antarmuka laboratorium interaktif (**4 tab navigasi**: `Dashboard`, `Lab Prediksi` dengan input tunggal & sub-panel `03 / BATCH PROCESSING` hingga 500 baris, `Studi Duplikat`, dan `Metode & Data`, serta REST API `/api/health`, `/api/report`, `/api/predict`, `/api/download/{filename}`) |
| `static/index.html`, `static/style.css`, `static/app.js`, `static/fonts/` | Antarmuka web **BETONIQ** bergaya laboratorium ilmiah & rekayasa sipil (font lokal tanpa CDN eksternal, responsif desktop & mobile) |
| `utils.py` | Pustaka bersama untuk pemuatan dataset, rekayasa fitur fisik-kimia beton (`w_c_ratio`, `w_b_ratio`, `log_age` = $\ln(1+\text{age})$), pengelompokan umur (`1–7`, `8–28`, `29–90`, `91–365` hari), pemisahan grup `x_group`, deteksi *Out-of-Domain* (`w/b < 0,22` atau `> 0,90`), serta statistik Nadeau–Bengio & Bootstrap CI |
| `tests/` | Suite pengujian otomatis: `pytest -v` (18 unit test mencakup bebas kebocoran grup `x_group`, artefak eksperimen, metodologi statistik, dan API), `node --test tests/frontend.test.cjs` (7 tes JS frontend), dan `node --test --test-concurrency=1 tests/browser.test.cjs` (5 tes browser E2E) |
| `data/Concrete_Data.xls` | Dataset primer UCI Machine Learning Repository (*Concrete Compressive Strength*, $N = 1.030$, I-Cheng Yeh, 1998) |
| `artifacts/results/report.json` | Laporan terstruktur seluruh hasil eksperimen, uji statistik, prediksi uji, metrik per kelompok umur, dan 16 tautan artefak CSV |
| `artifacts/models/bundle.joblib` | Bundel produksi model pemenang (**CatBoost**) + kuantil konformal 90% ($q = 5{,}8564\text{ MPa}$) + rentang fitur OOD data latih |
| `artifacts/figures/*.png` & `figures/*.png` | Grafik PNG hasil eksperimen (`age_errors.png`, `holdout.png`, `model_selection.png`) serta 12 grafik EDA/baseline notebook (`01`–`12`) |

---

## B. Cara Menjalankan Proyek

### 1. Persiapan Lingkungan Virtual
```bash
# Menggunakan skrip otomatis (Git Bash / Linux / macOS)
bash setup_env.sh

# Atau secara manual:
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt
```

### 2. Menjalankan Ulang Pipeline Eksperimen & Pengujian
```bash
# Menjalankan eksperimen lengkap dan memperbarui seluruh artefak
.venv/Scripts/python experiment.py

# Menjalankan seluruh pengujian backend (18/18 passed) & JS frontend (7/7 passed)
.venv/Scripts/pytest -v
node --test tests/frontend.test.cjs
```

### 3. Menjalankan Website Interaktif
```bash
.venv/Scripts/python app.py
# Buka di browser: http://127.0.0.1:8000
```

---

## C. Ringkasan Hasil Eksperimen Utama

### 1. Audit Forensik Duplikat & Hasil Eksperimen Pembersihan Duplikat
- **Dataset Mentah (`raw`):** $1.030$ baris ($16$ baris duplikat eksak $\ge 2$ kemunculan yang menghasilkan $25$ baris berlebih).
- **Penghapusan Duplikat Eksak 9 Kolom (`exact_dedup`):** Menghapus $25$ baris berulang identik $(X, y)$, menyisakan **$1.005$ baris unik**.
- **Replikasi Identik 8 Fitur dengan Target Berbeda (`feature_consolidated`):** Terdapat **$996$ kombinasi unik 8-fitur** baik pada presisi *float* IEEE 754 `Concrete_Data.xls` maupun pembulatan 2 desimal (`round(2)`), sementara **$992$ kombinasi unik** baru terbentuk pada pembulatan 1 desimal (`round(1)`) akibat $4$ pasang baris yang berbeda di `superplasticizer` (`11,61` vs `11,64`) pada umur berbeda; di antara $996$ kelompok unik terdapat $9$ kelompok berfitur sama persis namun nilai target berbeda (rentang selisih kuat tekan hingga **$33,00\text{ MPa}$**).

| Rezim Pelatihan | Rerata Baris Latih/Fold (CV)* | CV RMSE Mean (50 Evaluasi) | CV MAE (MPa) | CV $R^2$ | Holdout Baris Latih | Holdout Test RMSE (MPa) | Holdout Test MAE (MPa) | Holdout Test $R^2$ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **`raw`** (Tanpa Dedup) | 524,0 | 4,5638 | 3,2038 | 0,9221 | 655 | 3,6126 | 2,6659 | 0,9455 |
| **`exact_dedup`** (Hapus 25 Duplikat Eksak) | **513,6** | **4,5741** | **3,2127** | **0,9218** | **642** | **3,5307** | **2,6086** | **0,9479** |
| **`feature_consolidated`** (Konsolidasi Median 8-Fitur) | 508,8 | 4,5410 | 3,1923 | 0,9229 | 636 | 3,5464 | 2,6417 | 0,9475 |

*\*Catatan:* $10 \times 5$-fold CV berpasangan dijalankan di dalam partisi latih non-holdout (rata-rata $80\%$ dari $655 / 642 / 636$ baris latih) agar *holdout test set* ($n = 200$, $200$ grup unik) tetap tidak tersentuh hingga evaluasi akhir.

- **Uji Hipotesis Berpasangan (50 Fold dengan Koreksi Variansi Nadeau–Bengio & Holm–Bonferroni):** Ketika kebocoran grup (`x_group`) dicegah sejak awal menggunakan *GroupKFold*, perbedaan CV RMSE lintas ketiga rezim berada dalam rentang sangat sempit (`4,5410–4,5741 MPa`, $p_{\text{Holm}} = 1,000$).
- **Evaluasi Jujur pada Holdout Test Set ($n = 200$, $200$ grup unik):** Rezim **`exact_dedup` (1.005 baris)** menghasilkan generalisasi *holdout test* terbaik (**Test RMSE = 3,5307 MPa**, **MAE = 2,6086 MPa**, **$R^2 = 0,9479$**) sekaligus mempertahankan informasi variasi eksperimental antar-silinder beton.

### 2. Perbandingan 10 Kandidat Model (Rezim `exact_dedup`, Holdout $n = 200$)
| Peringkat CV | Model | CV RMSE (MPa) | CV MAE (MPa) | CV $R^2$ | Test RMSE (MPa) | Test MAE (MPa) | Test $R^2$ |
|---:|---|---:|---:|---:|---:|---:|---:|
| **1** | **CatBoost (Pemenang)** | **4,3767 ± 0,3995** | **3,0050** | **0,9283** | **3,5307** | **2,6086** | **0,9479** |
| 2 | XGBoost + Optuna | 4,4205 ± 0,2437 | 3,0829 | 0,9272 | 3,9782 | 2,9958 | 0,9339 |
| 3 | XGBoost | 4,4242 ± 0,3251 | 3,0885 | 0,9267 | 3,9765 | 3,0278 | 0,9340 |
| 4 | CatBoost + Optuna | 4,5060 ± 0,3959 | 3,1633 | 0,9243 | 3,7233 | 2,8054 | 0,9421 |
| 5 | Gradient Boosting | 4,5189 ± 0,3443 | 3,1378 | 0,9235 | 4,1752 | 3,1022 | 0,9272 |
| 6 | LightGBM | 4,5325 ± 0,4627 | 3,1050 | 0,9231 | 4,1117 | 2,9896 | 0,9294 |
| 7 | Random Forest | 5,4056 ± 0,2614 | 3,9043 | 0,8908 | 4,6403 | 3,2565 | 0,9101 |
| 8 | SVR | 5,5415 ± 0,6044 | 3,8402 | 0,8853 | 4,5311 | 3,1783 | 0,9143 |
| 9 | Ridge | 7,0322 ± 0,7266 | 5,5126 | 0,8174 | 6,3531 | 4,9402 | 0,8315 |
| 10 | Dummy mean | 16,5419 ± 0,9820 | 13,3905 | -0,0045 | 15,4956 | 12,7775 | -0,0026 |

### 3. Analisis Galat Berdasarkan Kelompok Umur Beton (`CatBoost`, Holdout $n = 200$)
| Kelompok Umur | Jumlah Sampel ($n$) | Grup Unik | MAE (MPa) | MAE CI 95% (MPa) | RMSE (MPa) | MBE / Bias (MPa) | Cakupan Konformal 90% |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`1–7 hari`** (Umur Awal) | 52 | 52 | 2,6405 | 2,0383 – 3,3424 | 3,5695 | +0,4924 | 92,31% |
| **`8–28 hari`** (Standar Desain) | 94 | 94 | 2,9087 | 2,4022 – 3,4520 | 3,8890 | +0,5048 | 85,11% |
| **`29–90 hari`** (Menengah) | 29 | 29 | 2,3148 | 1,6324 – 3,0931 | 3,0467 | +0,9395 | 93,10% |
| **`91–365 hari`** (Jangka Panjang) | 25 | 25 | **1,7543** | **1,1720 – 2,4103** | **2,3641** | -0,6339 | **100,00%** |

---

## D. Tabel Studi Literatur Lengkap (7 Referensi Terverifikasi)

| No | Penulis, Tahun, & Publikasi | Permasalahan & Fokus | Dataset & Pra-pemrosesan | Metode / Algoritma | Hasil Utama | Posisi & Kontribusi Penelitian Ini |
|---|---|---|---|---|---|---|
| 1 | **Fakhruddin, M. A., Winarno, S., & Kardianawati, A.** (2026). *Machine Learning Prediction of Concrete Compressive Strength: Model Comparison, CatBoost Optimization, and SHAP Interpretation*. **IDEALIS**, 9(2), 393–406 (`doi:10.36080/idealis.v9i2.3848`). | Penanganan 25 duplikat eksak vs replikasi eksperimen komposisi campuran dan optimasi model regresi | UCI Concrete ($1.030 \rightarrow 1.005$ setelah hapus 25 duplikat eksak; melaporkan $992$ grup pada versi tabel yang mereka bulatkan, sedangkan audit `Concrete_Data.xls` menemukan $996$ grup pada presisi float/2 desimal dan $992$ pada 1 desimal) | 9 model + *tuning* Optuna 2 tahap pada CatBoost, XGBoost, LightGBM + SHAP + uji LMM & Nadeau–Bengio | CatBoost teroptimasi mencapai Test $R^2 = 0,943$, RMSE $= 4,142\text{ MPa}$, MAE $= 2,616\text{ MPa}$ | Penelitian ini melampaui *random split* 80:20 dengan *GroupShuffleSplit* & *GroupKFold* berbasis `x_group` agar replikasi tidak bocor, menguji 3 rezim duplikat secara berpasangan, serta membedah galat per 4 kelompok umur + *Conformal Prediction* 90% |
| 2 | **Gürfidan, R., & Erten, K. M.** (2026). *Prediction and Analysis of Concrete Compressive Strength by Machine Learning Methods*. **Bitlis Eren University Journal of Science** (`doi:10.17798/bitlisfen.1816694`). | Prediksi kuat tekan beton yang akurat sekaligus transparan melalui XAI & segmentasi umur / rasio $W/B$ | UCI Concrete ($N = 1.030$ sampel, 8 fitur input; *random split* 80:20 tanpa penghapusan duplikat/outlier) | 13 algoritma regresi + Stacking top-3 + Permutation Importance & SHAP | CatBoost terbaik dengan $R^2 = 0,9469$, RMSE $= 3,70\text{ MPa}$, MAE $= 2,42\text{ MPa}$ | Penelitian ini menggabungkan penghapusan 25 duplikat eksak + pengelompokan `x_group`, mempertahankan sampel umur lanjut hingga 365 hari, serta melengkapi XAI (*Permutation Importance* & *TreeSHAP*) dengan *Split Conformal Prediction* 90% |
| 3 | **Nikoopayan Tak, M. S., Feng, Y., & Mahgoub, M.** (2025). *Advanced Machine Learning Techniques for Predicting Concrete Compressive Strength*. **Infrastructures (MDPI)**, 10(2), 26 (`doi:10.3390/infrastructures10020026`). | Pemodelan non-linear komposisi campuran beton, multikolinearitas (VIF), dan kurva umur | UCI Concrete ($1.030 \rightarrow 1.005$ bebas duplikat eksak $\rightarrow 911$ setelah memangkas 94 *outlier* IQR yang menghilangkan umur $>120$ hari) | 7 model regresi (GB, RF, NN, AdaBoost, KNN, DT, LR) + SHAP & PDP | Gradient Boosting mencapai $R^2 = 0,94$, MSE $= 15,79$; rasio W/C dan umur dominan | Penelitian ini mempertahankan sampel umur panjang (180–365 hari) sebagai data fisik valid, mengevaluasi 10 kandidat model (termasuk CatBoost, XGBoost, LightGBM) pada CV bebas kebocoran |
| 4 | **Airlangga, G.** (2024). *Comparison of Predictive Modeling Concrete Compressive Strength with Machine Learning Approaches*. **UKaRsT**, 8(1), 32–41 (`doi:10.30737/ukarst.v8i1.5532`). | Evaluasi komparatif lintas keluarga algoritma dengan 5-fold cross-validation | UCI Concrete ($N = 1.030$ sampel mentah, 5-fold CV, fitur skala Standard/MinMax) | XGBoost, Random Forest, Gradient Boosting, KNN, SVR, Linear Regression + SHAP RF | XGBoost tertinggi dengan rerata 5-fold CV $R^2 = 0,9178 \pm 0,0296$ | Penelitian ini memperketat CV menggunakan *GroupKFold*, menambah uji inferensial berpasangan ($10 \times 5$ fold, koreksi Nadeau–Bengio & Holm–Bonferroni), serta melaporkan RMSE, MAE, $R^2$, dan cakupan konformal |
| 5 | **Loureiro, A. A. B., & Stefani, R.** (2024). *Comparing the performance of machine learning models for predicting the compressive strength of concrete*. **Discover Civil Engineering (Springer)**, 1, Art. 19 (`doi:10.1007/s44290-024-00022-w`). | Perbandingan lintas keluarga algoritma ML & dampak seleksi fitur univariat `SelectKBest` | Dataset gabungan $N = 1.234$ sampel (Yeh/Kaggle + literatur tambahan), pembandingan $K = 8$ vs $K = 6$ fitur | MLR, SVR, Random Forest, Gradient Boosting, ANN | Pada $K = 8$, ANN mencapai $R^2 = 0,894$ (RMSE $= 5,192\text{ MPa}$) dan GB $R^2 = 0,885$; membuang fitur ke $K = 6$ menurunkan akurasi | Penelitian ini tetap menggunakan seluruh 8 variabel fisik campuran + 3 fitur rekayasa rasio/log-umur (`w_c_ratio`, `w_b_ratio`, `log_age`) dan mengintegrasikan model terbaik (**CatBoost**) ke platform web **BETONIQ** lengkap dengan prediksi tunggal, batch CSV, dan deteksi OOD |
| 6 | **Abriantoro, A. P., & Khana, J. R.** (2023). *Optimasi Mix Design Beton Melalui Teknologi Machine Learning*. **Jurnal Rekayasa Infrastruktur**, 9(2), 95–106. | Estimasi cepat kuat tekan beton berbasis ML sebagai acuan literatur nasional | UCI Concrete (8 fitur input material dan umur beton) | Linear Regression, Lasso, Ridge, Decision Tree, Random Forest | Random Forest terbaik ($R^2 = 0,89$, MAE $= 3,56\text{ MPa}$), jauh melampaui model linear ($R^2 = 0,54$–$0,57$) | Penelitian ini mendokumentasikan jumlah baris & protokol split secara transparan serta membedah struktur galat pada 4 fase umur hidrasi (`1–7`, `8–28`, `29–90`, `91–365` hari) tanpa memotong *outlier* umur panjang |
| 7 *(Sumber Dataset)* | **Yeh, I.-C.** (1998). *Modeling of strength of high-performance concrete using artificial neural networks*. **Cement and Concrete Research**, 28(12), 1797–1808. | Pemodelan kuat tekan beton mutu tinggi (HPC) terhadap komposisi dan umur | Sumber asli 1.030 sampel laboratorium lintas 1–365 hari | Artificial Neural Networks (ANN) vs regresi rasio air-semen | Membuktikan bahwa persamaan Hukum Abrams saja tidak cukup untuk beton berbahan pozzolan & superplasticizer | Menjadi landasan fisik rekayasa 3 fitur turunan dalam `utils.py`: rasio air/semen (`w_c_ratio`), rasio air/pengikat (`w_b_ratio`), dan log-umur beton (`log_age` $= \ln(1 + \text{age})$) sehingga total fitur input model berjumlah 11 variabel |

---

## E. Antisipasi Pertanyaan Sidang / Ujian Dosen
1. **Apa perbedaan antara duplikat eksak (1.005 baris) dan grup fitur unik (996 atau 992 grup)?**  
   *Jawab:* Dataset mentah memiliki 1.030 baris. Sebanyak 25 baris adalah salinan berlebih yang identik pada seluruh 9 kolom (8 fitur + target `strength`), sehingga saat dihapus tersisa 1.005 baris. Di antara 1.005 baris tersebut masih terdapat pengukuran laboratorium berulang dengan 8 fitur komposisi dan umur identik namun kuat tekan berbeda: audit langsung pada `Concrete_Data.xls` menghasilkan **996 grup fitur unik** (baik pada presisi *float* mentah maupun pembulatan 2 desimal), sedangkan **992 grup unik** baru muncul pada pembulatan 1 desimal akibat 4 pasang baris dengan `superplasticizer` `11,61` vs `11,64` pada umur berbeda.
2. **Mengapa pembagian train/test harus menggunakan `GroupShuffleSplit` dan `GroupKFold` berdasarkan `x_group`?**  
   *Jawab:* Jika menggunakan *random split* biasa, dua benda uji dari resep campuran dan umur yang sama dapat terpisah ke data latih dan data uji. Akibatnya model tampak memiliki galat uji lebih rendah karena pernah melihat kombinasi fitur identik saat pelatihan (*group leakage*).
3. **Mengapa sampel beton berumur 91–365 hari tidak dihapus sebagai *outlier* IQR?**  
   *Jawab:* Secara statistik univariat, umur $>56$ hari berada di luar pagar $Q_3 + 1,5\text{ IQR}$ hanya karena mayoritas pengujian berfokus pada umur awal hingga 28 hari. Secara teknik sipil, umur 91–365 hari adalah data fisik perkembangan reaksi pozzolanik jangka panjang yang valid dan wajib dianalisis pada dekomposisi galat berdasarkan umur beton.
4. **Bagaimana struktur galat model terbaik (`CatBoost`) di keempat kelompok umur pada data uji holdout?**  
   *Jawab:* Pada kelompok umur `91–365 hari` ($n = 25$, rata-rata kuat tekan aktual $49,45\text{ MPa}$), model justru meraih galat paling kecil (**MAE = 1,7543 MPa**, **RMSE = 2,3641 MPa**, **MAPE = 3,59%**, cakupan konformal **100,00%**). Sebaliknya, pada umur standar desain `8–28 hari` ($n = 94$, rata-rata aktual $34,74\text{ MPa}$), galat absolut tertinggi muncul (**MAE = 2,9087 MPa**, **RMSE = 3,8890 MPa**, cakupan **85,11%**) karena keragaman campuran dan efek hidrasi paling lebar, sementara pada umur dini `1–7 hari` ($n = 52$, rata-rata aktual rendah $21,73\text{ MPa}$), galat absolut MAE moderat (**2,6405 MPa**, **RMSE = 3,5695 MPa**, cakupan **92,31%**) tetapi galat persentase relatifnya paling tinggi (**MAPE = 15,73%**).
