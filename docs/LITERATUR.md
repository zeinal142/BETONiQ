# Kajian Literatur, Matriks Referensi Terverifikasi, dan Rekomendasi Metodologi
**Judul Proyek:** Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton  
**Dataset Utama:** [UCI Machine Learning Repository — Concrete Compressive Strength (ID 165)](https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength) [1]  
**Buku Besar Sumber (Provenance Ledger):** [`docs/sources-ledger.json`](sources-ledger.json) | **Data Terstruktur:** [`docs/references.json`](references.json)

---

## 1. Ringkasan Eksekutif & Status Verifikasi Provenance

Kajian ini memverifikasi secara menyeluruh **6 referensi jurnal ilmiah** dan **1 repositori dataset primer** untuk mendasari metodologi eksperimen pada proyek *Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton*. Seluruh klaim dari keenam referensi telah diverifikasi langsung terhadap **halaman artikel primer dan dokumen teks penuh (full-text PDF)** menggunakan alur kerja *grounded citations* (tercatat di [`docs/sources-ledger.json`](sources-ledger.json)).

### Tabel Status Akses & Verifikasi Bukti Primer

| ID Ledger | Sitasi Singkat | Tautan Resmi (DOI / URL Primer) | Status Akses Teks Penuh | Verifikasi Abstrak / Klaim User terhadap Naskah Asli |
| :--- | :--- | :--- | :--- | :--- |
| **[1]** | Yeh (1998) — UCI Dataset ID 165 | [archive.ics.uci.edu/dataset/165](https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength) | **Terverifikasi Penuh** (Halaman UCI & berkas `Concrete_Data.xls` lokal) | Sesuai: 1.030 baris, 9 atribut (8 fitur input kuantitatif, 1 target kuat tekan MPa), tanpa nilai hilang (*missing values*). |
| **[2]** | Gürfidan & Erten (2026) | [doi.org/10.17798/bitlisfen.1816694](https://doi.org/10.17798/bitlisfen.1816694) | **Full-Text PDF Terverifikasi** (17 hlm., DergiPark Open Access) | **Cocok 100%**: Mengevaluasi 13 model + Stacking pada 1.030 sampel; CatBoost terbaik dengan $R^2 = 0{,}9469$, $\text{RMSE} = 3{,}70\text{ MPa}$, $\text{MAE} = 2{,}42\text{ MPa}$ (Tabel 5, hlm. 677). Menyertakan analisis galat per kelompok umur dan rasio W/B (Tabel 6–7, hlm. 680). |
| **[3]** | Loureiro & Stefani (2024) | [doi.org/10.1007/s44290-024-00022-w](https://doi.org/10.1007/s44290-024-00022-w) | **Full-Text PDF Terverifikasi** (15 hlm., Springer CC BY 4.0) | **Terverifikasi dari Naskah**: Membandingkan 5 model (MLR, SVR, RF, GB, ANN) pada dataset gabungan $N = 1.234$ baris dengan seleksi fitur `SelectKBest` ($K=8$ vs $K=6$). Pada $K=8$, ANN terbaik ($R^2 = 0{,}894$, $\text{RMSE} = 5{,}192\text{ MPa}$), sedangkan penghapusan *fly ash* & *fine aggregate* ($K=6$) menurunkan performa (Tabel 3–4, hlm. 8–9). |
| **[4]** | Abriantoro & Khana (2023) | [rekayasainfrastruktur.unwir.ac.id/.../930](https://rekayasainfrastruktur.unwir.ac.id/index.php/jri/article/download/228/190/930) | **Full-Text PDF Terverifikasi** (12 hlm., JRI UNWIR Vol. 9 No. 2) | **Terverifikasi dari Naskah**: Membandingkan 5 model pada dataset UCI (Linear, Lasso, Ridge, Decision Tree, Random Forest). Random Forest terbaik dengan $R^2 = 0{,}89$, $\text{MSE} = 26{,}45$, $\text{MAE} = 3{,}56$ (Tabel 1, hlm. 105). |
| **[5]** | Nikoopayan Tak dkk. (2025) | [doi.org/10.3390/infrastructures10020026](https://doi.org/10.3390/infrastructures10020026) | **Full-Text PDF Terverifikasi** (26 hlm., MDPI Open Access CDN) | **Cocok 100%**: Menghapus 25 duplikat eksak ($1.030 \to 1.005$ baris), lalu menghapus 94 baris *outlier* berbasis IQR terutama pada umur beton ($1.005 \to 911$ baris, memangkas seluruh umur $>120$ hari; Bagian 2.2.1 & Tabel 4, hlm. 6). Gradient Boosting mencapai $R^2 = 0{,}94$, $\text{MSE} = 15{,}79$ pada subset 911 baris (Tabel 6, hlm. 14). |
| **[6]** | Airlangga (2024) | [doi.org/10.30737/ukarst.v8i1.5532](https://doi.org/10.30737/ukarst.v8i1.5532) | **Full-Text PDF Terverifikasi** (10 hlm., OJS UKaRsT Vol. 8 No. 1) | **Cocok 100%**: Mengevaluasi 6 model dengan 5-fold CV pada 1.030 baris; XGBoost terbaik dengan rata-rata $R^2 = 0{,}9178 \pm 0{,}0296$ ($0{,}91779966 \pm 0{,}02964970$), diikuti Random Forest ($0{,}8985 \pm 0{,}0247$) dan Gradient Boosting ($0{,}8928 \pm 0{,}0184$) (Tabel 1, hlm. 36). |
| **[7]** | Fakhruddin, Winarno & Kardianawati (2026) | [doi.org/10.36080/idealis.v9i2.3848](https://doi.org/10.36080/idealis.v9i2.3848) | **Full-Text PDF Terverifikasi** (14 hlm., IDEALIS Vol. 9 No. 2) | **Cocok 100%**: Menghapus 25 duplikat eksak ($1.030 \to 1.005$ baris) dan mempertahankan replikasi komposisi identik dengan kuat tekan berbeda. Pada $10\times 5$ repeated CV, baseline CatBoost meraih $R^2 = 0{,}931$ (Tabel 2, hlm. 397); setelah optimasi 400 trial Optuna TPE, CatBoost mencapai Test $R^2 = 0{,}943$, $\text{RMSE} = 4{,}142\text{ MPa}$, $\text{MAE} = 2{,}616\text{ MPa}$ (Tabel 4, hlm. 399). |

---

## 2. Anatomi Duplikasi & Umur Beton pada Dataset UCI Concrete (Audit Empiris)

Sebelum membandingkan literatur, pemeriksaan langsung terhadap berkas `data/Concrete_Data.xls` ($N = 1.030$ baris, 8 fitur input + 1 target kuat tekan) menunjukkan struktur duplikasi berlapis yang menjelaskan mengapa angka performa antar-jurnal tidak boleh dibandingkan secara naif:

1. **Duplikat Eksak 9 Kolom (*Exact Full Duplicates* — Fitur & Target Identik):**
   - Terdapat **25 baris duplikat eksak** di mana kedelapan fitur input ($\text{Cement}, \text{Slag}, \text{Fly Ash}, \text{Water}, \text{Superplasticizer}, \text{Coarse Aggregate}, \text{Fine Aggregate}, \text{Age}$) **dan** nilai target ($\text{Compressive Strength}$) bernilai sama persis hingga digit desimal penuh.
   - Setelah 25 baris ini dihapus, tersisa **1.005 baris unik secara 9 kolom** [5, 7].
2. **Duplikat Fitur 8 Kolom (*Feature-Identical Replicates* — Fitur Identik, Target Berbeda):**
   - Di dalam 1.030 baris mentah berkas `Concrete_Data.xls` (baik pada presisi *float* IEEE 754 maupun pembulatan 2 desimal), terdapat **996 kombinasi unik dari 8 fitur input** (artinya terdapat **34 baris ekstra** yang memiliki 8 fitur identik persis dengan baris lain; angka **992 kombinasi unik** baru muncul apabila nilai fitur dibulatkan hingga **1 desimal**, yang menggabungkan 4 pasangan baris dengan nilai *superplasticizer* $11{,}61$ vs $11{,}64$ pada umur berbeda).
   - Bahkan setelah 25 duplikat eksak dibuang (tersisa 1.005 baris), masih terdapat **9 baris ekstra** yang tergabung dalam **9 kelompok komposisi + umur identik** (total 18 baris pada himpunan 1.005 — atau 20 baris di data mentah jika termasuk duplikat eksak — pada presisi *float* penuh dengan rentang selisih kuat tekan hingga $33{,}00\text{ MPa}$; bandingkan pelaporan 992 grup pada Fakhruddin dkk. [7]) yang memiliki nilai kuat tekan berbeda karena variasi replikasi benda uji di laboratorium.
   - **Implikasi Kebocoran Data (*Data Leakage*):** Apabila pembagian train/test dilakukan secara acak biasa (`train_test_split` tanpa pengelompokan), baik pada 1.030 baris maupun 1.005 baris, campuran dengan ke-8 fitur yang identik dapat masuk ke himpunan latih sekaligus himpunan uji. Pohon keputusan atau *gradient boosting* dengan kedalaman memadai akan menghafal titik fitur tersebut sehingga skor uji mengalami inflasi.
3. **Pengelompokan Resep Campuran 7 Bahan (*7-Ingredient Mix Recipes Across Ages*):**
   - Jika variabel umur (*Age*) dipisahkan dan kita hanya melihat 7 komposisi material ($\text{Cement}$ s.d. $\text{Fine Aggregate}$), seluruh 1.030 baris sebenarnya berasal dari **450 resep campuran unik**, di mana **242 resep diuji berulang kali pada berbagai umur perawatan (*curing age*)** (misalnya resep yang sama diuji pada umur 3, 7, 14, 28, 56, 90, 180, dan 365 hari).
4. **Distribusi Umur Beton (*Age*) dan Bahaya Pemangkasan Outlier Berbasis IQR:**
   - Dataset memiliki 14 nilai umur diskret: **1 hari** (2 sampel), **3 hari** (134), **7 hari** (126), **14 hari** (62), **28 hari** (425), **56 hari** (91), **90 hari** (54), **91 hari** (22), **100 hari** (52), **120 hari** (3), **180 hari** (26), **270 hari** (13), **360 hari** (6), dan **365 hari** (14).
   - Pada 1.005 baris bebas duplikat eksak, kuartil umur adalah $Q_1 = 7\text{ hari}$ dan $Q_3 = 56\text{ hari}$ ($\text{IQR} = 49\text{ hari}$), sehingga batas atas aturan Tukey $Q_3 + 1{,}5\times\text{IQR} = 129{,}5\text{ hari}$.
   - Penerapan aturan IQR pada variabel umur secara mekanis membuang **seluruh 59 sampel berumur $\ge 180$ hari** (180, 270, 360, dan 365 hari)—dan bersama *outlier* fitur lain memangkas data dari 1.005 menjadi **911 baris** sebagaimana dilakukan oleh Nikoopayan Tak dkk. [5]. Secara rekayasa sipil, pengujian beton umur 180–365 hari bukanlah kesalahan pencatatan (*data entry error*), melainkan data perilaku kekuatan jangka panjang (*long-term strength gain*) yang krusial.

---

## 3. Kajian Mendalam per Referensi Jurnal

### 3.1. Gürfidan & Erten (2026) — *Bitlis Eren Üniversitesi Fen Bilimleri Dergisi* [2]
* **Identitas & Provenance:** Remzi Gürfidan & Kemal Muhammet Erten (2026), *"Prediction and Analysis of Concrete Compressive Strength by Machine Learning Methods"*, *Bitlis Eren Üniversitesi Fen Bilimleri Dergisi*, Vol. 15, No. 2, hlm. 669–685. DOI: [`10.17798/bitlisfen.1816694`](https://doi.org/10.17798/bitlisfen.1816694). **Status:** Teks penuh PDF (17 halaman) terverifikasi langsung dari repositori DergiPark.
* **Metodologi & Protokol Eksperimen:**
  - Menggunakan seluruh **1.030 sampel** dataset UCI Concrete Compressive Strength tanpa menghapus 25 baris duplikat eksak dan tanpa membuang *outlier* (penulis secara eksplisit menyatakan bahwa nilai ekstrem pada *slag*, *superplasticizer*, dan *age* dipertahankan agar model mempelajari distribusi kondisi nyata).
  - Pembagian data acak **80:20** ($824\text{ latih} : 206\text{ uji}$, `random_state=42`). Standardisasi fitur hanya dilakukan pada model linear, SVR, dan DNN menggunakan parameter yang dihitung dari data latih.
  - Membandingkan **13 algoritma regresi tunggal** (CatBoost, XGBoost, Gradient Boosting, LightGBM, Random Forest, Bagging, Keras DNN, SVR-RBF, AdaBoost, Lasso, Ridge, ElasticNet, SVR-Linear) yang dituning dengan `RandomizedSearchCV` (5-fold CV pada data latih) serta **1 model Stacking** yang menggabungkan prediksi *out-of-fold* 5-fold CV dari 3 model terbaik (CatBoost, XGBoost, Gradient Boosting) menggunakan *meta-learner* Ridge Regression.
* **Temuan Utama & Verifikasi Angka:**
  - Pada himpunan uji ($n = 206$), **CatBoost** meraih performa tertinggi dengan **$R^2 = 0{,}9469$**, **$\text{RMSE} = 3{,}70\text{ MPa}$**, **$\text{MAE} = 2{,}42\text{ MPa}$**, $\text{MSE} = 13{,}673$, dan $\text{MAPE} = 7{,}794\%$ (Tabel 5, hlm. 677)—mengonfirmasi klaim pada ringkasan user.
  - Peringkat berikutnya ditempati oleh **Stacking Ensemble** ($R^2 = 0{,}9428$, $\text{RMSE} = 3{,}84\text{ MPa}$), **XGBoost** ($R^2 = 0{,}9346$, $\text{RMSE} = 4{,}10\text{ MPa}$), **Gradient Boosting** ($R^2 = 0{,}9272$, $\text{RMSE} = 4{,}33\text{ MPa}$), **LightGBM** ($R^2 = 0{,}9270$, $\text{RMSE} = 4{,}34\text{ MPa}$), **Bagging** ($R^2 = 0{,}9080$, $\text{RMSE} = 4{,}87\text{ MPa}$), dan **Random Forest** ($R^2 = 0{,}8891$, $\text{RMSE} = 5{,}35\text{ MPa}$). Sebaliknya, model linear (Lasso, Ridge, ElasticNet, SVR-Linear) hanya mencapai $R^2 \approx 0{,}526\text{–}0{,}628$.
  - **Analisis Galat Berdasarkan Kelompok Umur Beton (Tabel 6, hlm. 680):** Penulis membagi 206 sampel uji ke dalam 4 interval umur dan mengevaluasi prediksi CatBoost:
    - **0–7 hari ($n = 51$):** $\text{MAE} = 2{,}60$, $\text{RMSE} = 3{,}84$, $\text{MAPE} = 11{,}91\%$ *(galat relatif tertinggi)*.
    - **8–28 hari ($n = 96$):** $\text{MAE} = 2{,}49$, $\text{RMSE} = 3{,}97$, $\text{MAPE} = 7{,}41\%$.
    - **29–90 hari ($n = 39$):** $\text{MAE} = 2{,}14$, $\text{RMSE} = 3{,}16$, $\text{MAPE} = 4{,}89\%$.
    - **91–365 hari ($n = 20$):** $\text{MAE} = 2{,}14$, $\text{RMSE} = 2{,}80$, $\text{MAPE} = 3{,}78\%$ *(galat terendah)*.
  - **Analisis Galat Berdasarkan Rasio W/B (Tabel 7, hlm. 680):** Pada 5 rentang $\text{W/B} = \text{Water}/(\text{Cement}+\text{Slag}+\text{Fly Ash})$, galat absolut tertinggi terjadi pada campuran kental berasio air-binder sangat rendah **$\le 0{,}35$** ($n = 33$; $\text{MAE} = 3{,}13$, $\text{RMSE} = 5{,}00$), sedangkan prediksi paling stabil berada pada rentang moderat $0{,}45\text{–}0{,}55$ ($\text{RMSE} = 2{,}65$).
* **Keterbatasan Metodologis:**
  - Tidak menghapus 25 duplikat eksak dan tidak mengelompokkan fitur identik sebelum melakukan pembagian acak 80:20, sehingga sebagian duplikat/replikasi bocor dari latih ke uji dan membuat skor $R^2 = 0{,}9469$ ($\text{RMSE} = 3{,}70\text{ MPa}$) terlalu optimis dibanding evaluasi bebas kebocoran.
  - Tidak menyertakan estimasi ketidakpastian/interval prediksi (hanya direkomendasikan pada bagian kesimpulan untuk riset lanjutan).

---

### 3.2. Loureiro & Stefani (2024) — *Discover Civil Engineering (Springer)* [3]
* **Identitas & Provenance:** Arthur Afonso Bitencourt Loureiro & Ricardo Stefani (2024), *"Comparing the performance of machine learning models for predicting the compressive strength of concrete"*, *Discover Civil Engineering*, Vol. 1, Artikel 19. DOI: [`10.1007/s44290-024-00022-w`](https://doi.org/10.1007/s44290-024-00022-w). **Status:** Teks penuh PDF (15 halaman) terverifikasi langsung dari Springer.
* **Metodologi & Protokol Eksperimen:**
  - Menggunakan dataset berjumlah **$N = 1.234$ rekaman** yang menggabungkan dataset dasar Yeh (UCI/Kaggle) dengan data literatur tambahan, namun tetap mempertahankan ke-8 variabel prediktor yang sama.
  - Membagi data dengan rasio **80:20** (latih : uji) dan membandingkan 5 model: Multiple Linear Regression (MLR), Support Vector Regression (SVR), Random Forest (RF), Gradient Boosting (GB), dan Artificial Neural Networks (ANN).
  - Menguji seleksi fitur univariat menggunakan `SelectKBest` (`f_regression`) dengan membandingkan skenario **$K = 8$ (seluruh fitur)** terhadap **$K = 6$ (menghapus *fly ash* dan *fine aggregate* yang memiliki skor korelasi linear F terendah terhadap kuat tekan)**.
* **Temuan Utama & Verifikasi Angka:**
  - Pada skenario lengkap **$K = 8$ (Tabel 3, hlm. 8)**, performa pada himpunan uji dipimpin oleh **ANN** ($R^2 = 0{,}894$, $\text{RMSE} = 5{,}192\text{ MPa}$), diikuti **Gradient Boosting** ($R^2 = 0{,}885$, $\text{RMSE} = 5{,}437\text{ MPa}$; meskipun pada data latih GB mencapai $R^2 = 0{,}998$), **Random Forest** ($R^2 = 0{,}868$, $\text{RMSE} = 5{,}859\text{ MPa}$), **SVR** ($R^2\text{ uji} = 0{,}836$, $\text{RMSE}\text{ uji} = 6{,}535\text{ MPa}$; $R^2\text{ latih} = 0{,}897$), dan **MLR** ($R^2 = 0{,}582$, $\text{RMSE} = 10{,}359\text{ MPa}$).
  - Pada skenario tereduksi **$K = 6$ (Tabel 4, hlm. 9)**, penghapusan *fly ash* dan *fine aggregate* **menurunkan performa** hampir seluruh model non-linear: $R^2$ uji ANN turun dari $0{,}894$ menjadi $0{,}854$ ($\text{RMSE}$ naik menjadi $6{,}098\text{ MPa}$), GB turun dari $0{,}885$ menjadi $0{,}850$, dan RF turun dari $0{,}868$ menjadi $0{,}838$.
* **Keterbatasan Metodologis:**
  - Ukuran sampel berbeda ($N = 1.234$ vs $N = 1.030$ pada UCI standar) dan tidak ada penjelasan mengenai audit duplikasi maupun validasi silang untuk pemilihan struktur pohon/jaringan (terlihat dari *overfitting* tajam pada GB dengan Train $R^2 = 0{,}998$ vs Test $R^2 = 0{,}885$).
  - Terdapat ketidaktelitian penulisan di abstrak yang menyandingkan nilai $R^2$ **latih** SVR ($0{,}897$) dengan $\text{RMSE}$ **uji** SVR ($6{,}535\text{ MPa}$), padahal pada Tabel 3 nilai $R^2$ uji SVR adalah $0{,}836$.

---

### 3.3. Abriantoro & Khana (2023) — *Jurnal Rekayasa Infrastruktur (UNWIR)* [4]
* **Identitas & Provenance:** Adji Putra Abriantoro & J. Rajes Khana (2023), *"Optimasi Mix Design Beton Melalui Teknologi Machine Learning"*, *Jurnal Rekayasa Infrastruktur*, Vol. 9, No. 2, hlm. 95–106. URL: [`rekayasainfrastruktur.unwir.ac.id/.../228/190/930`](https://rekayasainfrastruktur.unwir.ac.id/index.php/jri/article/download/228/190/930). **Status:** Teks penuh PDF (12 halaman) terverifikasi langsung.
* **Metodologi & Protokol Eksperimen:**
  - Menggunakan dataset Concrete Compressive Strength dari UCI Machine Learning Repository dengan tahapan pengumpulan data, pra-pemrosesan (pemeriksaan nilai hilang dan standardisasi fitur), EDA (matriks korelasi dan *pairplot*), pemodelan 5 algoritma, serta evaluasi menggunakan $\text{RMSE}$, $\text{MSE}$, $\text{MAE}$, dan $R^2$.
* **Temuan Utama & Verifikasi Angka:**
  - Berdasarkan Tabel 1 (hlm. 105), kelima algoritma menghasilkan performa sebagai berikut:
    1. **Random Forest Regressor:** $R^2 = 0{,}89$, $\text{MSE} = 26{,}45$, $\text{MAE} = 3{,}56$, $\text{RMSE} = 5{,}41$ (pada teks narasi hlm. 102–104 tertulis $\text{RMSE} = 5{,}11$; secara matematis $\sqrt{26{,}45} = 5{,}143$).
    2. **Decision Tree Regressor:** $R^2 = 0{,}83$, $\text{MSE} = 41{,}47$, $\text{MAE} = 4{,}33$, $\text{RMSE} = 6{,}44$ (pada teks narasi tertulis $\text{RMSE} = 7{,}31$).
    3. **Linear Regression:** $R^2 = 0{,}57$, $\text{MSE} = 105{,}78$, $\text{MAE} = 8{,}23$, $\text{RMSE} = 10{,}29$.
    4. **Ridge Regression:** $R^2 = 0{,}57$, $\text{MSE} = 105{,}86$, $\text{MAE} = 8{,}24$, $\text{RMSE} = 10{,}29$.
    5. **Lasso Regression:** $R^2 = 0{,}54$, $\text{MSE} = 114{,}13$, $\text{MAE} = 8{,}66$, $\text{RMSE} = 10{,}68$.
* **Keterbatasan Metodologis:**
  - Dokumentasi protokol eksperimen tidak lengkap: penulis tidak menyebutkan jumlah baris yang digunakan, tidak memeriksa duplikasi baris, tidak mencantumkan proporsi pembagian data latih/uji maupun *random seed*, tidak melakukan *cross-validation* atau penyetelan *hyperparameter*, serta terdapat ketidakkonsistenan angka $\text{RMSE}$ antara teks narasi dan tabel ringkasan.

---

### 3.4. Nikoopayan Tak, Feng & Mahgoub (2025) — *Infrastructures (MDPI)* [5]
* **Identitas & Provenance:** Mohammad Saleh Nikoopayan Tak, Yanxiao Feng & Mohamed Mahgoub (2025), *"Advanced Machine Learning Techniques for Predicting Concrete Compressive Strength"*, *Infrastructures*, Vol. 10, No. 2, Artikel 26. DOI: [`10.3390/infrastructures10020026`](https://doi.org/10.3390/infrastructures10020026). **Status:** Teks penuh PDF (26 halaman) terverifikasi langsung melalui CDN resmi MDPI (`mdpi-res.com`).
* **Metodologi & Protokol Eksperimen:**
  - **Tahap 1 — Penghapusan Duplikat Eksak:** Mengidentifikasi dan menghapus **25 baris duplikat** menggunakan fungsi `duplicated()`, sehingga jumlah observasi berkurang dari **1.030 menjadi 1.005 baris** (Bagian 2.2.1, hlm. 6).
  - **Tahap 2 — Penghapusan Outlier Berbasis IQR:** Mendeteksi *outlier* di luar rentang $[Q_1 - 1{,}5\times\text{IQR},\; Q_3 + 1{,}5\times\text{IQR}]$ terutama pada variabel umur (*age*) dan membuang **94 baris tambahan**, sehingga dataset akhir menyusut dari **1.005 menjadi 911 observasi** (Tabel 4, hlm. 6 menunjukkan nilai maksimum *age* turun dari 365 hari menjadi **120 hari**).
  - **Tahap 3 — Rekayasa Fitur & VIF:** Menghitung *Variance Inflation Factor* (VIF) yang menunjukkan multikolinearitas tinggi pada komponen individual (mis. Cement VIF $= 15{,}46$; Water VIF $= 37{,}14$), lalu menambahkan 2 fitur rasio: **Water-to-Cement Ratio ($\text{W/C}$)** dan **Coarse-to-Fine Aggregate Ratio ($\text{C/F}$)**.
  - **Tahap 4 — Normalisasi, Split & Pemodelan:** Menerapkan `MinMaxScaler` $[0, 1]$, membagi 911 baris secara terstratifikasi (10 bin kuantil target) dengan rasio **80:20** ($728\text{ latih} : 183\text{ uji}$), dan melatih 7 model regresi serta 5 model klasifikasi dengan `GridSearchCV` 5-fold CV.
* **Temuan Utama & Verifikasi Angka:**
  - Seluruh klaim pada ringkasan user mengenai pra-pemrosesan ($1.030 \to 1.005 \to 911$) terbukti **sama persis** dengan Bagian 2.2.1 naskah asli.
  - Pada subset 911 baris (Tabel 6, hlm. 14), **Gradient Boosting Regressor** memperoleh performa tertinggi dengan **$R^2 = 0{,}94$** dan **$\text{MSE} = 15{,}79$** ($\text{RMSE} \approx 3{,}97\text{ MPa}$), diikuti **Random Forest** ($R^2 = 0{,}91$, $\text{MSE} = 21{,}61$), **Neural Network** ($R^2 = 0{,}90$, $\text{MSE} = 24{,}20$), **AdaBoost** ($R^2 = 0{,}90$, $\text{MSE} = 24{,}27$), **KNN** ($R^2 = 0{,}84$, $\text{MSE} = 39{,}02$), **Decision Tree** ($R^2 = 0{,}83$, $\text{MSE} = 41{,}30$), dan **Linear Regression** ($R^2 = 0{,}69$, $\text{MSE} = 75{,}54$).
  - Analisis SHAP dan PDP mengonfirmasi bahwa rasio W/C berkorelasi negatif kuat terhadap kuat tekan, sedangkan umur perawatan (*age*) dan kandungan semen berkontribusi positif dominan.
* **Keterbatasan Metodologis & Peringatan Kritis (Mengapa Penghapusan Outlier Umur TIDAK Boleh Diikuti):**
  1. **Distorsi Domain Fisik Akibat Pemangkasan Umur $>120$ Hari:** Membuang 94 baris menggunakan aturan IQR univariat menghapus seluruh pengujian beton berumur 180, 270, 360, dan 365 hari. Umur perawatan panjang bukanlah *noise* atau galat instrumen, melainkan desain eksperimen sengaja untuk mengamati perkembangan kekuatan jangka panjang (khususnya pada beton pozolanik yang mengandung *fly ash* dan *slag*).
  2. **Penyempitan Domain Target (*Artificial Problem Simplification*):** Karena sampel umur lanjut memiliki rentang kekuatan dan non-linearitas yang spesifik, membuang 94 baris tersebut menyempitkan domain evaluasi menjadi $\text{Age} \le 120\text{ hari}$ (hanya 183 sampel uji). Oleh sebab itu, skor $R^2 = 0{,}94$ pada 911 baris **tidak sebanding** dengan evaluasi pada domain penuh 1–365 hari.
  3. **Kebocoran Pra-pemrosesan & Replikasi Fitur:** `MinMaxScaler` diterapkan pada keseluruhan dataset sebelum pembagian 80:20, dan replikasi campuran berfitur identik dengan nilai kuat tekan berbeda tidak dikelompokkan saat pembagian data.

---

### 3.5. Airlangga (2024) — *UKaRsT* [6]
* **Identitas & Provenance:** Gregorius Airlangga (2024), *"Comparison of Predictive Modeling Concrete Compressive Strength with Machine Learning Approaches"*, *UKaRsT (Jurnal Universitas Kadiri Riset Teknik Sipil)*, Vol. 8, No. 1, hlm. 32–41. DOI: [`10.30737/ukarst.v8i1.5532`](https://doi.org/10.30737/ukarst.v8i1.5532). **Status:** Teks penuh PDF (10 halaman) terverifikasi langsung dari OJS UKaRsT.
* **Metodologi & Protokol Eksperimen:**
  - Menggunakan dataset UCI Concrete Compressive Strength (**1.030 sampel**, 8 fitur input).
  - Melakukan pra-pemrosesan berupa pemeriksaan nilai hilang, *feature engineering* (interaksi dan rasio variabel), serta penskalaan fitur menggunakan `StandardScaler` dan `MinMaxScaler`.
  - Mengevaluasi 6 model regresi menggunakan **5-fold cross-validation** dan melaporkan nilai rata-rata $R^2$ beserta simpangan bakunya ($\text{SD}$) lintas 5 lipatan.
* **Temuan Utama & Verifikasi Angka:**
  - Berdasarkan Tabel 1 (hlm. 36), hasil 5-fold CV adalah:
    1. **XGBoost:** rata-rata **$R^2 = 0{,}9178 \pm 0{,}0296$** (tertulis presisi $0{,}91779966$ dengan $\text{SD} = 0{,}02964970$) — **cocok 100%** dengan klaim pada ringkasan user.
    2. **Random Forest:** rata-rata $R^2 = 0{,}8985 \pm 0{,}0247$ ($0{,}89847082 \pm 0{,}02473923$).
    3. **Gradient Boosting:** rata-rata $R^2 = 0{,}8928 \pm 0{,}0184$ ($0{,}89283651 \pm 0{,}01835761$).
    4. **K-Nearest Neighbors (KNN):** rata-rata $R^2 = 0{,}6722 \pm 0{,}0469$.
    5. **Support Vector Regression (SVR):** rata-rata $R^2 = 0{,}6108 \pm 0{,}0316$.
    6. **Linear Regression:** rata-rata $R^2 = 0{,}5886 \pm 0{,}0488$.
  - Analisis SHAP pada model Random Forest menunjukkan bahwa *Age* dan *Cement* memiliki nilai rata-rata $|\text{SHAP}|$ tertinggi.
* **Keterbatasan Metodologis:**
  - Tidak menghapus 25 duplikat eksak dan tidak menggunakan `GroupKFold` pada 1.030 baris, sehingga salinan identik yang jatuh pada lipatan latih dan lipatan validasi dapat meningkatkan rata-rata $R^2$ CV secara semu.
  - Hanya melaporkan metrik tunggal $R^2$ tanpa $\text{RMSE}$ atau $\text{MAE}$ dalam satuan fisik MPa, serta tidak merinci apakah `StandardScaler`/`MinMaxScaler` dibungkus di dalam `Pipeline` per lipatan CV.

---

### 3.6. Fakhruddin, Winarno & Kardianawati (2026) — *IDEALIS* [7]
* **Identitas & Provenance:** Musthafa 'Abduh Fakhruddin, Sri Winarno & Acun Kardianawati (2026), *"Machine Learning Prediction of Concrete Compressive Strength: Model Comparison, CatBoost Optimization, and SHAP Interpretation"*, *IDEALIS: InDonEsiA journaL Information System*, Vol. 9, No. 2, hlm. 393–406. DOI: [`10.36080/idealis.v9i2.3848`](https://doi.org/10.36080/idealis.v9i2.3848). **Status:** Teks penuh PDF (14 halaman) terverifikasi langsung dari OJS Universitas Budi Luhur.
* **Metodologi & Protokol Eksperimen:**
  - **Audit Duplikasi yang Cermat:** Menghapus **25 baris duplikat eksak** (di mana ke-8 fitur dan target kuat tekan identik), sehingga dataset berkurang dari **1.030 menjadi 1.005 baris**. Penulis juga secara eksplisit mendokumentasikan keberadaan kelompok baris dengan komposisi campuran identik namun kuat tekan berbeda (dilaporkan pada naskah 9 kelompok / 20 baris di data mentah, yang pada 1.005 baris bebas duplikat eksak menjadi 9 kelompok / 18 baris pada presisi *float* penuh; Bagian II.A, hlm. 394–395) dan **mempertahankannya** karena mencerminkan variabilitas alami pengujian spesimen replikasi di laboratorium.
  - **Rekayasa Fitur Domain:** Menambahkan 2 fitur fisik yaitu $\text{W/C Ratio} = \text{Water}/\text{Cement}$ dan $\text{W/B Ratio} = \text{Water}/(\text{Cement} + \text{Blast Furnace Slag} + \text{Fly Ash})$, sehingga total prediktor menjadi 10 fitur.
  - **Pembagian Data & Pencegahan Kebocoran Penskalaan:** Membagi 1.005 baris secara acak **80:20** (`random_state=42`). `StandardScaler` hanya digunakan untuk model linear dan SVR serta di-*fit* secara eksklusif pada lipatan/himpunan latih.
  - **Seleksi Model Berbasis CV & Uji Statistik Inferensial:** Membandingkan 9 algoritma *baseline* pada data latih menggunakan **10 kali pengulangan 5-fold cross-validation ($10\times 5 = 50$ evaluasi)**, diikuti uji *Linear Mixed-Effects Model* (LMM) *Likelihood-Ratio Test* ($p < 0{,}0001$) dan uji berpasangan *Nadeau–Bengio corrected t-test* dengan koreksi *Holm–Bonferroni*.
  - **Optimasi Hyperparameter Terpisah dari Uji Akhir:** Mengoptimalkan 3 algoritma terbaik (CatBoost, LightGBM, XGBoost) menggunakan **Optuna TPE sebanyak 400 trial** (2 tahap $\times$ 200 trial, *early stopping patience* $= 100$) yang dievaluasi hanya menggunakan 5-fold CV pada data latih, baru kemudian diuji satu kali pada *held-out test set*.
* **Temuan Utama & Verifikasi Angka:**
  - Seluruh klaim pada abstrak user terbukti **sama persis** dengan Tabel 2 (hlm. 397) dan Tabel 4 (hlm. 399):
    - **Baseline $10\times 5$ CV pada Data Latih (Tabel 2):** **CatBoost** menempati peringkat pertama dengan **$R^2 = 0{,}931$** ($95\%\text{ CI}: [0{,}927,\; 0{,}935]$, $\text{RMSE} = 4{,}173\text{ MPa}$, $\text{MAE} = 2{,}784\text{ MPa}$), unggul signifikan secara statistik ($p_{\text{Holm}} < 0{,}001$) atas **LightGBM** ($R^2 = 0{,}916$, $\text{RMSE} = 4{,}594\text{ MPa}$), **XGBoost** ($R^2 = 0{,}910$, $\text{RMSE} = 4{,}765\text{ MPa}$), **Random Forest** ($R^2 = 0{,}898$), **Decision Tree** ($R^2 = 0{,}820$), **SVR** ($R^2 = 0{,}600$), **Ridge** ($R^2 = 0{,}596$), **Linear Regression** ($R^2 = 0{,}596$), dan **Lasso** ($R^2 = 0{,}578$).
    - **Evaluasi Akhir setelah Optimasi 400 Trial Optuna (Tabel 4):** Pada *held-out test set*, **CatBoost Teroptimasi** mencapai **$\text{Test } R^2 = 0{,}943$**, **$\text{RMSE} = 4{,}142\text{ MPa}$**, dan **$\text{MAE} = 2{,}616\text{ MPa}$** ($\text{CV } R^2 = 0{,}940$, $\text{Train } R^2 = 0{,}987$). **XGBoost Teroptimasi** meraih $\text{Test } R^2 = 0{,}934$ ($\text{RMSE} = 4{,}427\text{ MPa}$, $\text{MAE} = 2{,}827\text{ MPa}$), dan **LightGBM Teroptimasi** meraih $\text{Test } R^2 = 0{,}932$ ($\text{RMSE} = 4{,}507\text{ MPa}$, $\text{MAE} = 2{,}868\text{ MPa}$).
    - **Analisis SHAP & Tertile Kekuatan (Tabel 5–6):** *Age* ($\text{mean }|\text{SHAP}| = 6{,}602\text{ MPa}$) dan *W/B Ratio* ($5{,}548\text{ MPa}$) adalah dua penentu utama prediksi. Galat uji meningkat dari beton mutu rendah ($<26{,}1\text{ MPa}$: $\text{RMSE} = 2{,}864\text{ MPa}$) ke beton mutu tinggi ($>41{,}4\text{ MPa}$: $\text{RMSE} = 5{,}195\text{ MPa}$).
* **Keterbatasan Metodologis:**
  - Meskipun penulis menyadari adanya kelompok campuran berfitur identik dengan nilai kuat tekan berbeda di dalam 1.005 baris, pembagian train/test 80:20 dan 5-fold CV masih dilakukan secara **acak per baris** (bukan *group-aware split* berdasarkan ke-8 fitur input maupun 7 komposisi bahan). Akibatnya, spesimen replikasi dengan 8 fitur yang sama persis masih dapat terbelah antara data latih dan data uji.
  - Analisis galat dikelompokkan berdasarkan *tertile* nilai target (kuat tekan), belum menganalisis profil galat berdasarkan rezim umur perawatan beton (*curing age*) serta belum menyertakan interval prediksi terkalibrasi.

---

## 4. Matriks Perbandingan Lintas Studi (Cross-Study Synthesis Matrix)

Tabel berikut merangkum perbandingan protokol eksperimen, penanganan data, algoritma terbaik, dan alasan mengapa skor antar-makalah **tidak dapat dianggap setara secara langsung**:

| Aspek Metodologi | Gürfidan & Erten (2026) [2] | Loureiro & Stefani (2024) [3] | Abriantoro & Khana (2023) [4] | Nikoopayan Tak dkk. (2025) [5] | Airlangga (2024) [6] | Fakhruddin dkk. (2026) [7] |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sumber & Ukuran Data Akhir ($N$)** | UCI (1.030 baris mentah) | UCI + Literatur (1.234 baris) | UCI ($N$ tidak disebut eksplisit) | UCI ($1.030 \to 1.005 \to \mathbf{911}$ baris) | UCI (1.030 baris mentah) | UCI ($1.030 \to \mathbf{1.005}$ baris) |
| **Penanganan 25 Duplikat Eksak** | Tidak dihapus | Tidak dilaporkan | Tidak dilaporkan | **Dihapus** (`duplicated()`) | Tidak dihapus | **Dihapus** (25 baris eksak) |
| **Penanganan Duplikat Fitur (8 Fitur Sama, $y$ Beda)** | Tidak dikelompokkan (acak) | Tidak dikelompokkan (acak) | Tidak dilaporkan | Tidak dikelompokkan | Tidak dikelompokkan | Dipertahankan (9 grup), namun split masih acak |
| **Penanganan Outlier Umur (*Age*)** | Dipertahankan penuh (1–365 hari) | Dipertahankan penuh | Tidak dilaporkan | **Dihapus via IQR** ($\text{Age} > 120$ hari dibuang) | Dipertahankan penuh (1–365 hari) | Dipertahankan penuh (1–365 hari) |
| **Rekayasa Fitur (*Feature Engineering*)** | Rasio W/B hanya untuk analisis galat pasca-uji | Seleksi `SelectKBest` ($K=8$ vs $K=6$) | Hanya 8 fitur asli | Menambah rasio **W/C** dan **C/F** (uji VIF) | Disebutkan (interaksi/rasio), rumus tidak dirinci | Menambah rasio **W/C** dan **W/B** (total 10 fitur) |
| **Skema Pembagian & Validasi Silang** | Split acak 80:20 (`seed=42`) + 5-fold CV pada latih | Split 80:20; CV tidak dirinci per model | Split tidak dirinci; tanpa CV | Split 80:20 terstratifikasi kuantil $y$ + 5-fold CV | 5-fold CV pada seluruh 1.030 baris | Split acak 80:20 (`seed=42`) + $10\times 5$ repeated CV |
| **Model Terbaik & Skor yang Dilaporkan** | **CatBoost**: Test $R^2 = 0{,}9469$, $\text{RMSE} = 3{,}70\text{ MPa}$, $\text{MAE} = 2{,}42\text{ MPa}$ | **ANN ($K=8$)**: Test $R^2 = 0{,}894$, $\text{RMSE} = 5{,}192\text{ MPa}$ (GB: $0{,}885$) | **Random Forest**: $R^2 = 0{,}89$, $\text{MSE} = 26{,}45$, $\text{MAE} = 3{,}56$ | **Gradient Boosting**: Test $R^2 = 0{,}94$, $\text{MSE} = 15{,}79$ ($\text{RMSE} \approx 3{,}97$) | **XGBoost**: 5-fold CV Mean $R^2 = 0{,}9178 \pm 0{,}0296$ | **CatBoost (Optuna)**: Test $R^2 = 0{,}943$, $\text{RMSE} = 4{,}142\text{ MPa}$, $\text{MAE} = 2{,}616\text{ MPa}$ |
| **Analisis Galat per Umur / Subkelompok** | **Ada** (4 grup umur: 0–7, 8–28, 29–90, 91–365 hari & 5 grup W/B) | Tidak ada | Tidak ada | Tidak ada (hanya PDP/SHAP global) | Tidak ada | Ada per *tertile* kuat tekan (bukan per grup umur) |
| **Risiko Kebocoran / Bias Evaluasi** | Duplikat eksak & replikasi 8-fitur bocor lintas train–test | Penambahan 204 sampel eksternal mengubah distribusi | Protokol evaluasi tidak dapat direproduksi penuh | Pemangkasan 94 baris ($\text{Age}>120\text{ hr}$) menyempitkan domain uji; scaler pra-split | Duplikat eksak & replikasi bocor lintas fold CV | Replikasi 8-fitur & resep 7-bahan masih dapat bocor lintas train–test |

### Mengapa Kita Tidak Boleh Mengklaim "Mereplikasi" Skor Tunggal dari Literatur
1. **Perbedaan Definisi Populasi Uji:** Skor $R^2 = 0{,}9469$ ($\text{RMSE} = 3{,}70\text{ MPa}$) pada Gürfidan & Erten [2] diperoleh pada 206 sampel uji dari data mentah 1.030 baris yang masih memuat 25 duplikat eksak. Begitu 25 duplikat eksak dihapus pada Fakhruddin dkk. [7] dengan `random_state=42` yang sama dan penalaan 400 trial Optuna sekalipun, $\text{RMSE}$ uji CatBoost berada pada **$4{,}142\text{ MPa}$** ($R^2 = 0{,}943$). Sementara itu, skor $R^2 = 0{,}94$ pada Nikoopayan Tak dkk. [5] dievaluasi pada populasi yang telah dipangkas ($\text{Age} \le 120\text{ hari}$, $N = 911$).
2. **Efek Kebocoran Replikasi (*Group Leakage*):** Ketika pembagian data diperketat agar tidak ada satupun kombinasi 8-fitur identik yang terbelah antara latih dan uji (*group-aware split*), model tidak lagi mendapat "bocoran" nilai kuat tekan dari kembaran identiknya di data latih. Oleh karena itu, perubahan angka $R^2$ dan $\text{RMSE}$ antara skema acak mentah dan skema bebas kebocoran bukanlah kegagalan replikasi, melainkan **temuan ilmiah inti** dari penelitian ini mengenai besarnya bias optimisme akibat duplikasi data.

---

## 5. Rekomendasi Metodologi Eksperimen untuk Proyek Ini

Berdasarkan sintesis keenam literatur di atas dan audit struktur data UCI Concrete ($N = 1.030$), berikut adalah protokol metodologi yang direkomendasikan untuk diimplementasikan dan dilaporkan pada proyek ini:

### 5.1. Protokol Partisi Data Bebas Kebocoran (*Group-Aware Train / Calibration / Test Split*)
1. **Pengelompokan Berbasis 8 Fitur Identik (*Feature-Identical Grouping*):**
   - Definisikan identitas kelompok primer $G_8$ berdasarkan tupel ke-8 fitur input asli: $(\text{Cement}, \text{Slag}, \text{Fly Ash}, \text{Water}, \text{Superplasticizer}, \text{Coarse Aggregate}, \text{Fine Aggregate}, \text{Age})$. Terdapat **996 kelompok unik $G_8$** di dalam 1.030 baris `data/Concrete_Data.xls` (presisi *float* asli, sama dengan hasil pembulatan 2 desimal).
   - Lakukan pembagian himpunan **Train**, **Calibration** (khusus untuk *split conformal prediction*), dan **Held-out Test** pada tingkat kelompok unik $G_8$ (menggunakan `GroupShuffleSplit` atau pembagian terstratifikasi pada nilai rata-rata/grup umur $G_8$), sehingga seluruh baris yang memiliki $G_8$ sama **wajib masuk ke partisi yang sama**.
2. **Himpunan Uji Unik & Tetap (*Fixed Unique Held-out Test Set*):**
   - Pada himpunan **Test** (dan **Calibration**), pastikan setiap titik uji mewakili observasi yang bersih dari duplikasi eksak berulang agar evaluasi mencerminkan kemampuan generalisasi pada kondisi campuran-umur baru dan menjadi tolok ukur yang sama persis (*apple-to-apple*) bagi seluruh skenario pelatihan.

### 5.2. Eksperimen Berpasangan: Pelatihan Mentah vs. Pelatihan Terdeduplikasi (*Paired Raw-Train vs. Dedup-Train*)
Untuk menjawab rumusan masalah mengenai *Pengaruh Pembersihan Data Duplikat* secara adil tanpa mengubah soal ujian:
1. **Skenario A — *Raw-Train* (Tanpa Deduplikasi pada Partisi Latih):** Melatih model pada baris-baris yang jatuh ke partisi latih apa adanya (termasuk duplikat eksak yang berada di dalam grup latih).
2. **Skenario B — *Exact-Dedup Train* ($1.030 \to 1.005$ Basis Grup Latih):** Menghapus duplikat eksak 9 kolom pada partisi latih sementara mempertahankan replikasi laboratorium ($G_8$ sama tetapi nilai kuat tekan berbeda), selaras dengan argumen fisik Fakhruddin dkk. [7].
3. **Skenario C — *Feature-Aggregated / Full-Dedup Train* ($G_8$ Unik):** Mengagregasi (mis. rata-rata/median kuat tekan) atau mendeduplikasi baris dengan 8 fitur identik pada partisi latih untuk menguji apakah penyatuan replikasi laboratorium meningkatkan stabilitas gradien pohon atau justru mengurangi informasi variansi.
4. **Skenario Pembanding Naif (Sebagai Ilustrasi Kebocoran Literatur):** Menunjukkan secara terpisah bagaimana `train_test_split` acak tanpa pengelompokan pada 1.030 baris mentah (seperti pada studi terdahulu [2, 6]) membocorkan pasangan duplikat ke data uji dan menghasilkan estimasi galat yang bias ke bawah (terlalu optimis).
5. **Analisis Sensitivitas Tambahan Berbasis Resep Campuran 7 Bahan ($G_7$ Grouped Sensitivity):**
   - Karena terdapat **450 resep campuran unik** dari 7 bahan material ($\text{Cement}$ s.d. $\text{Fine Aggregate}$) yang diuji lintas berbagai umur, lakukan uji sensitivitas tambahan dengan `GroupKFold` / `GroupShuffleSplit` berdasarkan **7 komposisi bahan ($G_7$)**. Evaluasi ini mengukur kemampuan model memprediksi kurva kekuatan resep campuran yang **sama sekali baru** (belum pernah dilihat pada umur berapa pun saat pelatihan) dibanding memprediksi umur baru dari resep yang sudah dikenal.

### 5.3. Larangan Penghapusan Outlier Berbasis Target atau Pemangkasan Umur
- **Jangan menghapus *outlier* berdasarkan nilai target ($\text{Compressive Strength}$) maupun memangkas sampel umur panjang ($\text{Age} > 120\text{ hari}$) dengan aturan IQR** seperti pada Nikoopayan Tak dkk. [5].
- Seluruh 14 titik umur perawatan (1 hingga 365 hari) dan beton mutu tinggi ($\text{Strength} > 70\text{ MPa}$) merupakan bagian sah dari domain rekayasa sipil yang justru menjadi objek utama **Analisis Galat Berdasarkan Umur Beton** [2, 7].

### 5.4. Rekayasa Fitur Fisik & Pencegahan *Preprocessing Leakage*
- Mengacu pada temuan Loureiro & Stefani [3], **pertahankan seluruh 8 fitur asli** (jangan membuang *fly ash* atau *fine aggregate* dengan seleksi linear univariat).
- Mengacu pada Gürfidan & Erten [2], Nikoopayan Tak dkk. [5], dan Fakhruddin dkk. [7], tambahkan fitur rasio domain rekayasa beton yang bebas kebocoran (dihitung murni per baris dari 8 fitur input asli). Pada implementasi produksi (`utils.py`), sistem menyaring dan menambahkan **3 fitur rekayasa inti** (sehingga total **11 variabel input**) agar tetap ringkas dan terhindar dari duplikasi kolinear berlebih:
  - `w_c_ratio`: $\text{W/C Ratio} = \dfrac{\text{Water}}{\text{Cement}}$
  - `w_b_ratio`: $\text{W/B Ratio} = \dfrac{\text{Water}}{\text{Cement} + \text{Blast Furnace Slag} + \text{Fly Ash}}$ *(penyebut $\text{Cement} + \text{Slag} + \text{Fly Ash}$ digunakan langsung dalam kalkulasi tanpa menambah kolom terpisah `Total Binder`)*
  - `log_age`: $\ln(1 + \text{Age})$ *(transformasi logaritmik umur perawatan untuk menangkap laju hidrasi awal yang curam)*
  - *(Catatan: fitur rasio tambahan dari beberapa literatur—seperti kolom eksplisit total binder, persentase SCM, atau rasio agregat—sengaja tidak dijadikan fitur terpisah pada pipeline final karena informasinya telah terangkum oleh 8 variabel mentah ditambah `w_c_ratio`, `w_b_ratio`, dan `log_age`.)*
- Seluruh transformasi yang bergantung pada statistik sampel (seperti `StandardScaler` untuk model linear/SVR) **wajib dibungkus di dalam `scikit-learn Pipeline`** sehingga hanya di-*fit* pada lipatan latih aktif.

### 5.5. Seleksi Model Berbasis Group-Aware Cross-Validation Sebelum Uji Akhir
- Gunakan **`GroupKFold` (5-fold)** pada himpunan **Train** (dengan grup $G_8$) untuk membandingkan kandidat algoritma (*baseline* linear: Ridge/Linear Regression; *bagging*: Random Forest/Extra Trees; *gradient boosting*: CatBoost, XGBoost, LightGBM, Gradient Boosting) serta memilih *hyperparameter* terbaik.
- Laporkan **rata-rata $\pm$ simpangan baku lintas lipatan CV** ($\text{CV Mean } R^2 \pm \text{SD}$, $\text{CV Mean RMSE} \pm \text{SD}$) mengikuti praktik pelaporan Airlangga [6] dan Fakhruddin dkk. [7].
- Pemilihan model terbaik dilakukan **sepenuhnya berdasarkan skor CV pada data latih** sebelum menyentuh *held-out test set*.

### 5.6. Evaluasi Galat Berdasarkan Kelompok Umur Beton & Interval Prediksi (*Split Conformal Prediction*)
1. **Analisis Galat Terstratifikasi Berdasarkan Umur Beton:**
   - Mengadaptasi kerangka Gürfidan & Erten [2] (Tabel 6) agar selaras dengan partisi interval pada `utils.py`, evaluasi *held-out test set* dipecah ke dalam 4 rezim umur hidrasi beton:
     - **Umur Dini (`1–7 hari`: 1, 3, 7 hari):** Fase hidrasi awal $\text{C}_3\text{S}$ dengan laju kenaikan kuat tekan sangat curam dan sensitivitas tinggi terhadap dosis *superplasticizer* serta suhu/perawatan.
     - **Umur Standar (`8–28 hari`: 14, 28 hari):** Acuan desain struktural utama (SNI / ACI 28 hari).
     - **Umur Menengah (`29–90 hari`: 56, 90 hari):** Fase kontribusi aktif reaksi pozolanik sekunder dari *fly ash* dan *ground granulated blast-furnace slag* (GGBFS).
     - **Umur Panjang (`91–365 hari`: 91, 100, 120, 180, 270, 360, 365 hari):** Fase pematangan jangka panjang dengan jumlah sampel yang lebih sedikit dibanding umur standar 28 hari.
   - Hitung metrik $\text{MAE}$, $\text{RMSE}$, $\text{MAPE}$, bias rata-rata ($\text{Mean Residual}$), dan lebar interval prediksi pada masing-masing kelompok umur.
2. **Kuantifikasi Ketidakpastian dengan *Split Conformal Prediction* Terpisah:**
   - Untuk menjawab keterbatasan yang dicatat oleh Gürfidan & Erten [2] dan Fakhruddin dkk. [7], gunakan partisi **Calibration** yang terpisah dari **Train** dan **Test**.
   - Setelah model terbaik selesai dilatih pada **Train**, hitung skor non-konformitas absolut $s_i = |y_i - \hat{y}_i|$ pada himpunan **Calibration** ($n_{\text{cal}}$), lalu tentukan kuantil terkalibrasi $\hat{q}_{1-\alpha} = \text{Quantile}\!\left(\{s_i\}_{i=1}^{n_{\text{cal}}},\; \frac{\lceil (n_{\text{cal}} + 1)(1 - \alpha) \rceil}{n_{\text{cal}}}\right)$ untuk membentuk interval prediksi $[\hat{y}(x) - \hat{q}_{1-\alpha},\; \hat{y}(x) + \hat{q}_{1-\alpha}]$ pada tingkat kepercayaan $1 - \alpha = 90\%$ ($\alpha = 0{,}10$).
   - **Aturan Ketat Bebas Kebocoran:** Model **tidak boleh dilatih ulang (*no refit*)** menggunakan data kalibrasi setelah $\hat{q}_{1-\alpha}$ dihitung, dan evaluasi cakupan empiris (*empirical coverage* $\text{PICP}$) serta lebar interval rata-rata (*MPIW*) diukur secara jujur pada *held-out test set* baik secara global maupun per kelompok umur beton.

---

## 6. Kutipan Siap Pakai untuk README Utama & Laporan (Markdown Ready)

Bagian berikut dirancang agar dapat langsung disalin atau diacu ke dalam `README.md` utama proyek:

```markdown
### Landasan Literatur & Posisi Metodologis Penelitian

Penelitian ini dibangun di atas evaluasi kritis terhadap enam studi machine learning terkini pada dataset **UCI Concrete Compressive Strength** (Yeh, 1998; $N = 1.030$) [1]:

1. **Dominasi Ensemble Pohon & Gradient Boosting di Atas Model Linear:** Studi Abriantoro & Khana (2023) [4] dan Loureiro & Stefani (2024) [3] menunjukkan bahwa regresi linear berganda maupun regularisasi L1/L2 (Lasso/Ridge) hanya mampu menangkap $R^2 \approx 0{,}54\text{--}0{,}58$ karena hubungan komposisi beton bersifat sangat non-linear, serta pemangkasan fitur menggunakan seleksi linear univariat (`SelectKBest`) justru menurunkan akurasi model non-linear [3]. Sebaliknya, algoritma berbasis pohon dan *gradient boosting* secara konsisten unggul pada evaluasi lintas-lipatan maupun uji terpisah, seperti ditunjukkan oleh Airlangga (2024) menggunakan 5-fold CV pada XGBoost ($R^2 = 0{,}9178 \pm 0{,}0296$) [6], Gürfidan & Erten (2026) pada 13 model dengan CatBoost terbaik ($R^2 = 0{,}9469$; $\text{RMSE} = 3{,}70\text{ MPa}$ pada 1.030 baris mentah) [2], serta Fakhruddin dkk. (2026) melalui $10\times 5$ repeated CV dan optimasi 400 trial Optuna pada CatBoost ($\text{CV } R^2 = 0{,}931$; $\text{Test } R^2 = 0{,}943$; $\text{RMSE} = 4{,}142\text{ MPa}$ pada 1.005 baris bebas duplikat eksak) [7].
2. **Audit Duplikasi Data & Pencegahan Kebocoran Replikasi (*Group-Aware Splitting*):** Nikoopayan Tak dkk. (2025) [5] dan Fakhruddin dkk. (2026) [7] mengidentifikasi adanya **25 baris duplikat eksak** ($1.030 \to 1.005$ baris) pada dataset UCI. Lebih jauh, Fakhruddin dkk. [7] mencatat bahwa di dalam 1.005 baris tersebut masih terdapat kelompok pengamatan dengan komposisi campuran dan umur yang identik namun nilai kuat tekan berbeda (replikasi uji laboratorium). Karena pembagian acak biasa (`train_test_split`) pada studi terdahulu [2, 6, 7] masih memungkinkan campuran berfitur identik terpisah antara himpunan latih dan uji, proyek ini menerapkan **partisi berbasis kelompok fitur unik (*group-aware split*)** dan membandingkan secara berpasangan pelatihan data mentah vs. terdeduplikasi pada himpunan uji unik yang sama.
3. **Retensi Sampel Umur Panjang & Analisis Galat Berdasarkan Umur Beton:** Berbeda dengan Nikoopayan Tak dkk. (2025) [5] yang menghapus 94 baris *outlier* berbasis aturan IQR ($1.005 \to 911$ baris) sehingga memotong seluruh beton berumur $> 120$ hari (180–365 hari), penelitian ini **mempertahankan seluruh rentang umur perawatan (1–365 hari)** sebagaimana direkomendasikan oleh Gürfidan & Erten (2026) [2] dan Fakhruddin dkk. (2026) [7]. Selanjutnya, mengadaptasi kerangka analisis subkelompok Gürfidan & Erten (2026) [2], performa dan ketidakpastian model (melalui *split conformal prediction* terpisah) dievaluasi secara spesifik pada tiap rezim umur beton (`1–7 hari`, `8–28 hari`, `29–90 hari`, dan `91–365 hari`).
```

---

## 7. Daftar Pustaka Terverifikasi & Kutipan Bukti Primer (`docs/sources-ledger.json`)

Daftar pustaka di bawah ini dirender dan diverifikasi langsung dari [`docs/sources-ledger.json`](sources-ledger.json) beserta kutipan verbatim dari naskah asli:

1. **[1] Yeh, I.-C. (1998).** *Concrete Compressive Strength Dataset (UCI Machine Learning Repository ID 165)*. DOI: `10.24432/C5PK67`. URL: <https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength>
   > *"Number of instances 1030 Number of Attributes 9 Attribute breakdown 8 quantitative input variables, and 1 quantitative output variable Missing Attribute Values None"*
2. **[2] Gürfidan, R., & Erten, K. M. (2026).** *Prediction and Analysis of Concrete Compressive Strength by Machine Learning Methods*. Bitlis Eren Üniversitesi Fen Bilimleri Dergisi, 15(2), 669–685. URL: <https://doi.org/10.17798/bitlisfen.1816694> (PDF: <https://dergipark.org.tr/en/download/article-file/5388558>)
   > *"Prior to model training, the dataset consisting of 1030 samples was randomly divided into training and testing subsets. Specifically, 824 samples (80%) were used for model training and hyperparameter optimization, while the remaining 206 samples (20%) were reserved as an independent test set for final performance evaluation."*  
   > *"Both error analyses reveal that the CatBoost model produces higher errors at low values of age and W/B ratio than at higher values, whereas it makes more reliable predictions for mature samples and moderate W/B ratios."*
3. **[3] Loureiro, A. A. B., & Stefani, R. (2024).** *Comparing the performance of machine learning models for predicting the compressive strength of concrete*. Discover Civil Engineering, 1(1), 19. URL: <https://doi.org/10.1007/s44290-024-00022-w> (PDF: <https://link.springer.com/content/pdf/10.1007/s44290-024-00022-w.pdf>)
   > *"Data were divided into training and test sets in an 8:2 ratio."*  
   > *"Our findings showed that including more independent variables significantly improves the results (Table 3), regardless of the ML algorithm used."*
4. **[4] Abriantoro, A. P., & Khana, J. R. (2023).** *Optimasi Mix Design Beton Melalui Teknologi Machine Learning*. Jurnal Rekayasa Infrastruktur, 9(2), 95–106. URL: <https://rekayasainfrastruktur.unwir.ac.id/index.php/jri/article/download/228/190/930>
   > *"Hasil evaluasi menunjukkan bahwa Random Forest Regressor memiliki performa yang terbaik dibandingkan dengan empat algoritma yang telah dibahas sebelumnya."*
5. **[5] Nikoopayan Tak, M. S., Feng, Y., & Mahgoub, M. (2025).** *Advanced Machine Learning Techniques for Predicting Concrete Compressive Strength*. Infrastructures, 10(2), 26. URL: <https://doi.org/10.3390/infrastructures10020026> (PDF: <https://mdpi-res.com/d_attachment/infrastructures/infrastructures-10-00026/article_deploy/infrastructures-10-00026.pdf>)
   > *"Duplicate entries were identified using the duplicated() function, which revealed 25 duplicate rows. These duplicates were removed to ensure data quality, reducing the dataset to 1005 unique observations."*  
   > *"Significant outliers were found in variables such as age, and these outliers were removed from the dataset to improve model accuracy and generalizability. After outlier removal, the final dataset consisted of 911 observations."*
6. **[6] Airlangga, G. (2024).** *Comparison of Predictive Modeling Concrete Compressive Strength with Machine Learning Approaches*. UKaRsT, 8(1), 32–41. URL: <https://doi.org/10.30737/ukarst.v8i1.5532> (PDF: <https://ojs.unik-kediri.ac.id/index.php/ukarst/article/download/5532/3517>)
   > *"XGBoost emerged as the front-runner, demonstrating an exemplary average R-squared value of 0.9178, which suggests a high predictive capability."*
7. **[7] Fakhruddin, M. A., Winarno, S., & Kardianawati, A. (2026).** *Machine Learning Prediction of Concrete Compressive Strength: Model Comparison, CatBoost Optimization, and SHAP Interpretation*. IDEALIS: InDonEsiA journaL Information System, 9(2), 393–406. URL: <https://doi.org/10.36080/idealis.v9i2.3848> (PDF: <https://jom.fti.budiluhur.ac.id/IDEALIS/article/download/3848/1495>)
   > *"An initial exploratory analysis identified 25 duplicate records, where all input features and the target variable were identical."*  
   > *"An inspection identified 9 groups (20 rows) of identical mix composition with differing compressive strength; unlike the 25 exact duplicates removed above, these were retained since a differing target rules out simple data-entry duplication and most plausibly reflects normal specimen-to-specimen variability in replicate strength testing."*

## Sources

[1] https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength — Yeh, I.-C. (1998). Concrete Compressive Strength Dataset (UCI Machine Learning Repository ID 165)
    > "Number of instances 1030 Number of Attributes 9 Attribute breakdown 8 quantitative input variables, and 1 quantitative output variable Missing Attribute Values None"
[2] https://doi.org/10.17798/bitlisfen.1816694 — Gürfidan, R., & Erten, K. M. (2026). Prediction and Analysis of Concrete Compressive Strength by Machine Learning Methods. Bitlis Eren Üniversitesi Fen Bilimleri Dergisi, 15(2), 669-685
    > "Prior to model training, the dataset consisting of 1030 samples was randomly divided into training and testing subsets. Specifically, 824 samples (80%) were used for model training and hyperparameter optimization, while the remaining 206 samples (20%) were reserved as an independent test set for final performance evaluation."
    > "Both error analyses reveal that the CatBoost model produces higher errors at low values of age and W/B ratio than at higher values, whereas it makes more reliable predictions for mature samples and moderate W/B ratios."
[3] https://doi.org/10.1007/s44290-024-00022-w — Loureiro, A. A. B., & Stefani, R. (2024). Comparing the performance of machine learning models for predicting the compressive strength of concrete. Discover Civil Engineering, 1(1), 19
    > "Data were divided into training and test sets in an 8:2 ratio."
    > "Our findings showed that including more independent variables significantly improves the results (Table 3), regardless of the ML algorithm used."
[4] https://rekayasainfrastruktur.unwir.ac.id/index.php/jri/article/download/228/190/930 — Abriantoro, A. P., & Khana, J. R. (2023). Optimasi Mix Design Beton Melalui Teknologi Machine Learning. Jurnal Rekayasa Infrastruktur, 9(2), 95-106
    > "Hasil evaluasi menunjukkan bahwa Random Forest Regressor memiliki performa yang terbaik dibandingkan dengan empat algoritma yang telah dibahas sebelumnya."
[5] https://doi.org/10.3390/infrastructures10020026 — Nikoopayan Tak, M. S., Feng, Y., & Mahgoub, M. (2025). Advanced Machine Learning Techniques for Predicting Concrete Compressive Strength. Infrastructures, 10(2), 26
    > "Duplicate entries were identified using the duplicated() function, which revealed 25 duplicate rows. These duplicates were removed to ensure data quality, reducing the dataset to 1005 unique observations."
    > "Significant outliers were found in variables such as age, and these outliers were removed from the dataset to improve model accuracy and generalizability. After outlier removal, the final dataset consisted of 911 observations."
[6] https://doi.org/10.30737/ukarst.v8i1.5532 — Airlangga, G. (2024). Comparison of Predictive Modeling Concrete Compressive Strength with Machine Learning Approaches. UKaRsT, 8(1), 32-41
    > "XGBoost emerged as the front-runner, demonstrating an exemplary average R-squared value of 0.9178, which suggests a high predictive capability."
[7] https://doi.org/10.36080/idealis.v9i2.3848 — Fakhruddin, M. A., Winarno, S., & Kardianawati, A. (2026). Machine Learning Prediction of Concrete Compressive Strength: Model Comparison, CatBoost Optimization, and SHAP Interpretation. IDEALIS, 9(2), 393-406
    > "An initial exploratory analysis identified 25 duplicate records, where all input features and the target variable were identical."
    > "An inspection identified 9 groups (20 rows) of identical mix composition with differing compressive strength; unlike the 25 exact duplicates removed above, these were retained since a differing target rules out simple data-entry duplication and most plausibly reflects normal specimen-to-specimen variability in replicate strength testing."
