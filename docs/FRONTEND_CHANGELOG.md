# Perubahan antarmuka BETONIQ

- Mengganti halaman statis sebelumnya dengan dashboard responsive berstruktur sidebar, topbar, hero, dan panel data.
- Menggunakan warna dark navy, indigo, dan mint dengan tipografi lokal dan ikon vektor; tidak memerlukan CDN atau JS framework.
- Menambahkan navigasi berbasis hash yang ramah ponsel dan aksesibilitas dasar (label, status API, keyboard focus).
- Mempertahankan validasi CSV lintas browser termasuk BOM, field terkutip, header acak, dan 500 baris.
- Menambahkan validasi form secara langsung dan rasio W/B serta W/C otomatis.
- Menampilkan prediksi fisik, interval konformal, diagnosis Out-of-Domain, dan pesan kesalahan API.
- Menambahkan filter umur pada scatter plot dan switch Permutation Importance / TreeSHAP.
- Menampilkan 10 model dan hasil studi duplikat/umur langsung dari field laporan backend aktual.
- Memuat daftar CSV yang benar dari `report.downloads` (16 berkas pada artefak saat ini).
- Menambah fallback sempit di backend untuk inkompatibilitas `CatBoostRegressor.__sklearn_tags__` pada sklearn di lingkungan tertentu.
- Mempertahankan endpoint API dan format request/response; tidak menjalankan ulang pelatihan atau mengubah model terlatih.
