# BETONIQ — Lab Prediksi Kuat Tekan Beton

[![CI](https://github.com/zeinal142/BETONiQ/actions/workflows/ci.yml/badge.svg)](https://github.com/zeinal142/BETONiQ/actions/workflows/ci.yml)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/zeinal142/BETONiQ)

Aplikasi web (FastAPI + antarmuka statis) untuk memprediksi kuat tekan beton dari komposisi campuran dan umur, lengkap dengan interval prediksi konformal 90% dan penjelasan SHAP per sampel.

Proyek ini adalah implementasi penelitian **"Prediksi Kuat Tekan Beton: Pengaruh Pembersihan Data Duplikat dan Analisis Galat Berdasarkan Umur Beton"**, memakai dataset [Concrete Compressive Strength (UCI, Yeh 1998)](https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength) dengan 1.030 sampel, 8 fitur input, dan target dalam MPa.

<!-- Tambahkan tangkapan layar aplikasi: simpan di docs/screenshot.png lalu tampilkan dengan ![BETONIQ](docs/screenshot.png) -->

## Hasil utama

| Ukuran | Nilai |
|---|---|
| Model terpilih | CatBoost (seleksi dengan GroupKFold, tanpa kebocoran data) |
| Test RMSE / MAE | 3,5307 MPa / 2,6086 MPa |
| Test R² | 0,9479 |
| Interval konformal 90% | ±5,86 MPa (cakupan uji 90,0%) |

Detail metodologi, studi duplikat, dan analisis galat per umur ada di [docs/](docs/README.md).

## Menjalankan secara lokal

Disarankan Python 3.13 atau lebih baru (Docker memakai 3.14).

```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS:        source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Buka **http://127.0.0.1:7860**. Dokumentasi API otomatis ada di `/docs`.

Port dan host dapat diubah lewat variabel lingkungan, misalnya `PORT=8000 python app.py`. Untuk mode pengembangan dengan reload otomatis: `uvicorn app:app --reload --port 8000`. Daftar variabel ada di [.env.example](.env.example).

## Deploy ke Render.com

1. Push repo ke GitHub.
2. Di Render: **New → Blueprint**, pilih repo ini. Render membaca [render.yaml](render.yaml) dan membangun dari [Dockerfile](Dockerfile).
3. Setelah build selesai, aplikasi dapat dibuka dari URL `*.onrender.com`. Health check memakai `/healthz`.

Catatan: pada plan *free*, layanan tidur saat tidak dipakai sehingga permintaan pertama bisa lambat beberapa detik.

Uji kontainer secara lokal:

```bash
docker build -t betoniq-app .
docker run --rm -p 7860:7860 betoniq-app
```

## Pengujian dan penelitian ulang

```bash
pip install -r requirements-dev.txt   # dependensi penelitian + pengujian
pytest -v                              # 18 tes backend
node --test tests/frontend.test.cjs    # 7 tes frontend
npm install && npm run test:browser    # 5 tes browser E2E (butuh Chrome/Chromium)
python experiment.py                   # jalankan ulang eksperimen, menghasilkan ulang artifacts/
```

## Struktur proyek

```
app.py                  Entry point aplikasi (FastAPI)
utils.py                Fungsi bersama (fitur, duplikat, konformal)
experiment.py           Pipeline penelitian; menulis hasil ke artifacts/
static/                 Antarmuka web (HTML, CSS, JS, font lokal)
artifacts/              Model terlatih dan hasil eksperimen yang dipakai aplikasi
data/                   Dataset asli (Concrete_Data.xls)
tests/                  Tes backend (pytest) dan frontend (node)
docs/                   Panduan, draft laporan, literatur
Prediksi_Kuat_Tekan_Beton.ipynb   Notebook eksplorasi (menulis figures/ dan results/)
Dockerfile, render.yaml           Konfigurasi deploy
requirements*.txt                 Dependensi (runtime, produksi, pengembangan)
```

## Catatan penting

- Model disimpan dengan `scikit-learn 1.9.1` dan `catboost 1.2.10`. Pakai versi yang sama (sudah dikunci di `requirements-prod.txt`) agar hasil konsisten.
- Keluaran model adalah estimasi untuk penelitian, **bukan pengganti uji kuat tekan di laboratorium maupun sertifikasi struktur**.
- Interval konformal menjamin cakupan rata-rata 90%, bukan untuk setiap campuran, terutama yang berada di luar rentang data latih.

Lisensi: [MIT](LICENSE).
