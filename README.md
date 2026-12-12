# Redaksi-ID v0.1.0

Halaman produk, demo yang berjalan lokal, dan plugin PHP untuk penyaringan data pribadi di WordPress. Bahasa utama Indonesia. Katalog terjemahan en_US ada di direktori languages.

## Mulai

- Buka dist/index.html secara langsung atau jalankan `python -m http.server 8080 --directory dist`. Tidak ada layanan aplikasi, kunci API, basis data eksternal atau proses build untuk web.
- Pasang **dist/redaksi-id.zip** melalui menu Plugin di WordPress 6.5+ dengan PHP 8.0+. Berkas ZIP untuk seluruh kode proyek berbeda dengan ZIP instalasi.
- Aktifkan plugin pada satu situs. Buka Pengaturan › Redaksi-ID. Atur host, mode dan teks. Tampilkan `[redaksi_id_notice]` di dekat formulir. Mode awal Redaksi. Gunakan data fiktif untuk uji awal. Detail cakupan ada di plugin/redaksi-id/readme.txt.
- Jalankan `python package.py` setiap kali sumber plugin berubah dan sertakan ZIP baru dalam commit berikutnya.

## GitHub dan Render

Root repositori memuat direktori dist, plugin, tests, package.py, dan render.yaml. Jangan unggah data pengunjung, kunci, konfigurasi WordPress atau dokumen pribadi. Untuk Render, gunakan Blueprint di root atau pilih Static Site pada repo ini, perintah build `test -s dist/index.html && test -s dist/redaksi-id.zip`, direktori publik `dist`. Tidak perlu environment variable. Berkas ZIP disajikan untuk diunduh, PHP hanya berjalan setelah dipasang pada WordPress. Tidak ada perubahan DNS yang diperlukan untuk alamat bawaan Render.

## Cakupan MVP

| PRD | Implementasi |
|---|---|
| FR-01 | Filter http_request_args dan daftar host eksak yang dapat diperluas |
| FR-02 sampai FR-04 | Filter.php, daftar wilayah lokal, pemeriksaan tanggal, pola HP, email, NPWP, Luhn |
| FR-05 dan FR-06 | Peta per permintaan, token yang sudah ada dicadangkan, pemulihan melalui http_response atau respons awal WordPress |
| FR-07 dan FR-08 | Tabel log dengan halaman, mode dan perubahan mode. Hanya metadata |
| FR-09 | Shortcode dengan teks yang dapat disunting dan output yang di-escape |

Kegagalan filter menghentikan isi permintaan di mode Redaksi dan membiarkannya lewat di Monitor. Ini keputusan implementasi untuk pertanyaan terbuka dalam PRD. Redaksi adalah mode awal. Log mengikuti waktu situs ketika ditampilkan. Tidak ada pemblokiran berbasis kategori, identifikasi plugin asal, grafik, ekspor audit, NER, atau chatbot baru dalam v0.1.

## Uji

Gunakan **instalasi WordPress uji terpisah**. Pengujian integrasi mengubah pengaturan dan menambahkan baris log di instalasi tersebut. Argumen /path/to/wordpress adalah direktori berisi wp-load.php. Pasang dan aktifkan Redaksi-ID. Tempatkan paket AI Engine 4.0.1 dan AI Puffer 2.5.39 di wp-content/plugins tanpa perlu mengaktifkan atau memasukkan kunci. Uji integrasi memakai metode permintaan dari kedua paket dan menyediakan respons tiruan lewat pre_http_request.

```sh
php tests/corpus.php
php tests/wp.php /path/to/wordpress
php tests/admin.php /path/to/wordpress monitor
php tests/admin.php /path/to/wordpress redaksi
```

Pada mesin uji WordPress 7.2, PHP 8.4.28, SQLite, 500 permintaan lokal dengan respons tiruan menghasilkan p95 0,69 ms pada pengukuran awal. Ini waktu total jalur lokal yang diuji, termasuk penulisan log. Pengukuran ini belum membandingkan hosting tujuan dengan dan tanpa plugin.

Korpus buatan berisi 160 kasus untuk masing-masing dari lima kategori serta 200 kasus negatif. Semua 800 temuan tepat pada korpus ini tanpa false positive atau false negative. Pola dan jumlah variasi terbatas. Angka ini tidak menggambarkan akurasi pada populasi sebenarnya. Uji tambahan memeriksa tanggal tidak valid, token berulang, tabrakan token, peta beberapa permintaan, host di luar daftar, error, perubahan mode, shortcode dan log. Pengujian penuh di antarmuka plugin AI, uji SUS pengguna, peninjauan hukum dan proses review direktori WordPress belum dilakukan.

## Sumber dan lisensi

Plugin GPL-2.0-or-later. Kode kecamatan dari [cahyadsn/wilayah](https://github.com/cahyadsn/wilayah/blob/master/db/wilayah.sql) sesuai header data 13 Februari 2026. Daftar ini perlu diperbarui ketika wilayah berubah dan bisa tidak mencakup kode lama. Plus Jakarta Sans (SIL OFL) dan ikon penyedia LobeHub (MIT) dilayani lokal. Lihat berkas lisensi di masing-masing direktori.
