# Protokol penelitian Redaksi-ID

Lihat [pengujian v0.2.0](../TEKNIS.md#bukti-pengujian-v020) untuk 13 jenis data tambahan dan penahanan rahasia.

## Uji konteks v0.8.0

[Buka 20 contoh](https://redaksi-id.windynarwhal128.chatgpt.site/#makna) atau baca [hasil lokal](results/context-080.json). Jalankan npm run build lalu node research/utility.mjs dari akar proyek. Kumpulan sintetis dari dist/utility.js terdiri dari 12 pesan Indonesia dan 8 pesan Inggris. Sebagian contohnya digunakan saat menyusun aturan. Ini uji regresi kecil dan belum menjadi bukti generalisasi untuk pengguna nyata atau korpus utama skripsi.

| Mode | Frasa penting tetap persis / 55 | Isian privat yang masih tampak / 21 | Pesan yang mempertahankan semua frasa / 20 |
| --- | --- | --- | --- |
| Asli | 55 | 21 | 20 |
| Samarkan data | 55 | 9 | 20 |
| Perumum detail | 39 | 0 | 5 |
| Jaga konteks | 51 | 0 | 16 |

Frasa penting dipilih per tugas. Isian privat adalah 21 pasangan pesan dan nilai contoh seperti nama, alamat email, institusi atau organisasi. Pencocokan mengabaikan kapitalisasi, menghitung satu kali per nilai per pesan dan mengecualikan angka yang berubah menjadi ujung rentang. Ini tidak mendeteksi identifikasi ulang dari gabungan petunjuk, makna yang terbalik, parafrasa, atau detail yang belum diberi label. Contoh 3 dan 17 kehilangan usia tepat, 7 kehilangan kota perjalanan, dan 11 kehilangan angka semester yang harus diterjemahkan. Jangan mengartikan nol isian terlihat sebagai jaminan bebas kebocoran.

Pada Node.js 24.24.0, tiap mode tersaring diuji 1.000 kali setelah 5 putaran pemanasan dengan urutan mode bergilir. Median Jaga konteks 0,044 ms dan persentil ke-95 0,090 ms per pesan. Median Perumum detail 0,049 ms dan persentil ke-95 0,092 ms. Variasi kecil ini bergantung pada perangkat dan beban proses. Pengukuran mengecualikan antarmuka, waktu pengguna meninjau, jaringan dan model AI.

### Membandingkan jawaban model

Belum ada hasil model generatif dalam laporan ini. Uji otomatis bawaan menggunakan fungsi gema lokal untuk memeriksa penghitung dan urutan. Untuk uji manual, buka Uji konteks, pilih contoh, salin pesan A dan B ke percakapan baru terpisah dengan model yang sama, lalu bandingkan dua jawaban. Jangan tempel data sungguhan. Nilai ketepatan tugas, pemenuhan batas waktu, rincian yang dikarang, paparan data dan kewajaran bahasa secara terpisah. Sebaiknya pengulas tidak mengetahui mode, gunakan pengulangan dan dokumentasikan model, waktu, urutan serta perubahan versi model.

Untuk uji eksternal opsional, tetapkan RID_EVAL_KEY dan RID_EVAL_MODEL dari penyimpanan rahasia di lingkungan lokal. Jalankan node research/utility.mjs --live gemini atau node research/utility.mjs --live openai. Perintah ini dapat menimbulkan biaya dan mengirim 60 permintaan pendek berurutan jika semuanya berhasil, termasuk versi asli yang sepenuhnya fiktif. Setiap contoh memakai tiga mode bergilir dalam permintaan terpisah. Hanya model, penyedia, jumlah kecocokan dan durasi permintaan dicetak. Simpan hasil terpisah dari laporan lokal. Jangan menaruh kunci di kode, riwayat perintah, chat, tangkapan layar atau hasil penelitian. Perlu pengujian tambahan untuk menilai mutu isi jawaban.

## Studi awal v0.1.1

Hasil pada 13 Desember 2026 menggunakan data fiktif. Baca [laporan](../dist/laporan-redaksi-id.pdf) dan [bagan alur terbaru](../dist/alur-redaksi-id.svg). Laporan PDF dan eksperimen di bawah menggunakan v0.1.1. Sejak v0.1.2, pemulihan otomatis umum dinonaktifkan. Hasil tambahan dan prosedur pengujian tercantum di [panduan v0.1.2](../TEKNIS.md#uji). Kode dan berkas hasil dapat dipakai sebagai bahan metode dan pembahasan. Hasil ini tidak menyatakan kepatuhan regulasi, penerimaan pengguna, atau keamanan situs produksi.

## Alur dan cakupan

1. Plugin AI membentuk permintaan. Redaksi-ID hanya menerima permintaan melalui WordPress HTTP API. Nama host harus sama persis dengan salah satu host terdaftar. Permintaan lain diteruskan tanpa pemeriksaan.
2. Untuk host terdaftar, pemeriksaan transport menolak HTTP dan header tidak valid. Plugin meminta validasi sertifikat dengan berkas CA WordPress, menghapus cookie dan mematikan pengalihan. Pengujian ini memeriksa argumen WordPress. Penggantian parameter oleh kode eksternal sesudahnya berada di luar cakupan.
3. Redaksi mengganti nilai yang terdeteksi. Monitor mencatat jumlah tetapi meneruskan teks asli, termasuk ketika filter gagal. Pada mode Redaksi, kegagalan mengosongkan isi lalu menghentikan pengiriman. Gunakan JSON atau teks biasa yang didukung. Kredensial, URL, nama kunci dan data terenkode tidak termasuk sasaran. Hindari data pribadi pada bidang tersebut.
4. Peta sementara dipakai untuk memulihkan token yang cocok pada respons utuh. Simpan waktu, host, mode, peristiwa dan jumlah per jenis. Penanda yang diperiksa hanya membuktikan hasil pada baris sampel. Tinjau juga log infrastruktur dan plugin lain secara terpisah.

## Reproduksi

Jalankan dari akar repo. Diperlukan Node.js, PHP CLI 8 dengan ctype, Python dengan scikit-learn 1.8.0 serta ReportLab untuk merender PDF. Eksperimen tidak mengunduh data. Nginx dan OpenSSL diperlukan untuk fixture TLS lokal.

```sh
node tests/demo.cjs
php tests/corpus.php
php tests/lab/privacy.php
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python research/evaluate.py
python tests/lab/edge.py
```

Skrip evaluasi melatih model dan menulis ulang metrics.json serta prediksi.csv. Bandingkan hash set uji di [metrics.json](results/metrics.json). Kelas dinilai per kalimat. Dalam skor mikro, salah jenis menambah satu FP dan satu FN. Kelas NONE tidak ikut rerata tetapi tetap dilibatkan untuk menghitung FP dan FN kelas lain. Angka pada baris diagonal mencakup NONE. Skrip menuntut hasil label dan teks tersamarkan identik antara PHP dan JavaScript. Untuk membandingkan model lain, gunakan korpus baru yang dikunci sebelum pelatihan. Korpus variasi dipakai untuk pengembangan aturan.

## Integrasi laboratorium

Gunakan instalasi lokal terpisah. Skrip mengubah pengaturan dan tabel log lokal. Tetapkan WP_ENVIRONMENT_TYPE ke local dan WP_HTTP_BLOCK_EXTERNAL ke true. Gunakan PHP, WordPress dan paket plugin di README utama. Uji API memakai respons tiruan sehingga tidak memerlukan kunci. Tidak ada pengiriman ke penyedia atau percobaan login.

```sh
php tests/wp.php /path/to/wordpress
php tests/admin.php /path/to/wordpress monitor
php tests/admin.php /path/to/wordpress redaksi
php tests/lab/controls.php /path/to/wordpress
php tests/lab/timing.php /path/to/wordpress
```

Pengujian sebelum penguatan memakai kode plugin dari commit d51f489 dan argumen tambahan `--baseline` untuk controls.php. Lihat [sebelum](results/before.json), [sesudah](results/after.json), [latensi](results/latency.json) dan [kontrol proksi](results/edge.json). Skrip timing mengukur perbedaan waktu perjalanan permintaan dengan dan tanpa empat hook. Urutan dibalik setiap pasangan. Waktu mencakup penulisan log pada perlakuan aktif. Persentil memakai peringkat terdekat ke atas.

Uji proksi menggunakan server sementara yang hanya mendengarkan loopback, cookie tiruan dan tujuh permintaan kosong. Pengujian ini memeriksa pembatasan per alamat, bukan penguncian akun. Konfigurasi laboratorium tidak dipasang di situs langsung. Tidak ada serangan kredensial atau penyadapan. Dua cookie ditandai Secure, HttpOnly, dan SameSite=Lax. Klien menolak sertifikat dengan nama salah atau tanpa rantai kepercayaan. Hasil ini tidak memverifikasi konfigurasi cookie WordPress pengguna.

Audit pasif Burp Suite masih terbuka. Bukti yang diperlukan berupa ringkasan tersanitasi dari lingkungan staging berizin mengenai tujuan, metode, status, atribut cookie, dan keberadaan penanda uji. Jangan menyimpan nilai cookie, kunci API, URL lengkap, sesi, pesan atau arsip lalu lintas mentah dalam repo. Periksa pengiriman dari sisi server secara terpisah karena inspeksi browser tidak mencakup koneksi server ke penyedia.

Setelah verifikasi data, jalankan `python research/publish.py` dan `python research/report.py` untuk membangun ulang ringkasan. Perbarui narasi bertanggal jika hasil berubah. Target p95 pada hosting, audit pasif, pengujian end-to-end penyedia sungguhan dan SUS 5–8 peserta masih terbuka.

## Acuan teknis

- [WordPress HTTP API](https://developer.wordpress.org/reference/classes/wp_http/request/)
- [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [NGINX limit_req](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
- [NGINX proxy_cookie_flags](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_cookie_flags)
- [PortSwigger HTTP history](https://portswigger.net/burp/documentation/desktop/tools/proxy/http-history)
