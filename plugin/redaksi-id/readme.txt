=== Redaksi-ID ===
Tags: privacy, redaction, indonesia, ai
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 0.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Samarkan data pribadi di isi permintaan plugin AI melalui WordPress HTTP API.

== Description ==

Redaksi-ID v0.2 mendeteksi NIK dengan kode wilayah dan tanggal lahir, nomor HP Indonesia, email, NPWP serta nomor kartu dengan pemeriksaan Luhn. Tidak ada panggilan analitik atau layanan AI tambahan. Redaksi-ID tidak menyediakan chatbot.

Host bawaan adalah api.openai.com, api.anthropic.com dan generativelanguage.googleapis.com. Pencocokan menggunakan nama host utuh. Tambahkan nama host lain melalui pengaturan. Pilih satu mode untuk semua host tersebut.

* Redaksi mengganti data dengan token dan mempertahankan token pada balasan secara bawaan. Mode ini aktif saat instalasi dan saat memperbarui dari versi lama. Jika pemeriksaan gagal, pengiriman dihentikan.
* Monitor adalah mode diagnostik tanpa pemeriksaan instruksi dan balasan. Data asli tetap dikirim meskipun filter gagal. Untuk memakainya setelah pembaruan versi lama, pilih dan simpan ulang melalui dasbor.

Kedua mode mengharuskan HTTPS dengan verifikasi sertifikat bawaan WordPress pada host terdaftar. Cookie keluar dihapus dan pengalihan dinonaktifkan. Gunakan URL akhir penyedia AI. Periksa layanan khusus yang memerlukan cookie, sertifikat privat, atau pengalihan di lingkungan uji sebelum memperbarui.

Mode Redaksi menghentikan pengiriman bila format tidak didukung, isi string melebihi 1 MiB, struktur terlalu dalam, atau filter gagal. Mode Monitor meneruskan isi asli bila filter gagal dan koneksi memenuhi kebijakan transport. Gunakan data fiktif saat menguji.

== Cakupan 18 jenis data ==

Selain lima pola dasar, Redaksi menyamarkan 13 jenis data dengan label atau nama kolom yang dikenali. Gunakan data fiktif dan pisahkan setiap isian dengan titik koma atau baris baru.

* Identitas meliputi KK, paspor, SIM, nama, tanggal lahir, dan alamat.
* Pendidikan meliputi NISN dan NIM.
* Keuangan meliputi nomor rekening dan virtual account (VA).
* Kesehatan meliputi BPJS/JKN/KIS, nomor rekam medis dan diagnosis atau riwayat penyakit.

Contoh pesan fiktif sebelum penyaringan

Nama pasien: Sari Contoh; No. RM: 00-01-02; Diagnosis: Kondisi fiktif X

Contoh setelah penyaringan dengan pemulihan kontak mati

Nama pasien: [NAMA_1]; No. RM: [RM_1]; Diagnosis: [DIAGNOSIS_1]

Pemeriksaan mencakup kolom JSON tertentu seperti nama_pasien, fullName, no_rekening dan medicalRecordNumber. Nilai pada kolom sensitif yang dikenal dapat disamarkan seluruhnya tanpa validasi format. Nilai diagnosis, nama atau alamat yang berbentuk teks bisa meliputi kata lain hingga pemisah. Teks bebas dan foto dokumen tidak dikenali secara umum.

Mode Redaksi menahan pesan atau balasan ketika mendeteksi OTP, PIN, CVV/CVC, kata sandi, kunci API atau token sesi. Hal ini mencakup beberapa format kredensial berlabel dan kolom JSON. Jangan menaruh rahasia di dalam pesan. Kredensial layanan pada header atau kolom autentikasi utama yang dikecualikan tetap menjadi tanggung jawab plugin AI. Monitor meneruskan data asli.

== Perlindungan percakapan ==

Redaksi menolak sejumlah pola instruksi berisiko, masukan yang tampak memuat rahasia, permintaan streaming dan deklarasi alat yang dikenali. Balasan diperiksa untuk menyaring data pribadi di bidang teks yang dikenali dan menahan panggilan fungsi atau muatan aktif tertentu. Data asli tidak otomatis dimasukkan ke jawaban. Masukan dan hasil model yang tak terduga tetap mungkin lolos. Batasi hak akses plugin AI dan jangan berikan rahasia pada model.

Opsi pemulihan terbatas hanya untuk satu email atau HP pada pesan user terakhir. Seluruh jawaban akhir harus persis berupa token kontak yang dibuat khusus untuk permintaan itu. Mode ini mendukung format final tertentu dari Chat Completions, Messages dan Gemini. Isi pesan sebelumnya, metadata, tautan atau instruksi fungsi tidak menerima pemulihan. Opsi ini tidak memverifikasi identitas pengunjung. Biarkan mati di chatbot publik.

== Installation ==

1. Unggah redaksi-id.zip di Plugin > Tambah Plugin > Unggah Plugin. Pasang dan aktifkan pada satu situs.
2. Buka Pengaturan > Redaksi-ID. Periksa pilihan mode dan host.
3. Sesuaikan pemberitahuan lalu tempatkan [redaksi_id_notice] di dekat formulir AI.
4. Matikan streaming dan fungsi eksternal di pengaturan chatbot. Uji dengan data fiktif dan periksa log sebelum memakai layanan dengan pengunjung.

== Privacy ==

Log di tabel redaksi_id_log dengan prefiks WordPress menyimpan waktu UTC, nama host, mode, jenis peristiwa serta hitungan jenis temuan. Log tidak memuat pesan, URL lengkap, alamat IP, kunci atau peta token. Peta hanya berada dalam memori PHP selama pemrosesan. Pengaturan dan seluruh log disimpan sampai plugin dihapus melalui WordPress. Menonaktifkan plugin mempertahankan data tersebut. Periksa juga pencatatan yang dilakukan plugin AI dan layanan hosting.

Data selain temuan tetap diteruskan oleh plugin AI yang sudah terpasang. Pengelola menentukan layanan mana yang digunakan. Tinjau kebijakan pihak terkait bila menggunakan OpenAI (https://openai.com/policies/privacy-policy/), Anthropic (https://www.anthropic.com/legal/privacy) atau Google (https://policies.google.com/privacy). Plugin ini tidak menghubungi layanan-layanan tersebut sendiri.

== Limitations ==

Perlindungan berlaku untuk nilai teks di isi permintaan, terutama JSON chat, teks biasa dan larik WordPress. Tidak mencakup header, alamat URL, bidang kredensial, nama kunci JSON, berkas, data yang disandi atau dikompresi, permintaan langsung lewat cURL, SDK yang melewati WordPress, atau JavaScript di browser. Pemulihan memerlukan token yang tetap utuh, respons non-streaming, dan permintaan blocking.

Angka 15 atau 16 digit tanpa tanda pemisah bisa dianggap NPWP jika pola lain tidak cocok. Nama, alamat dan rekening tanpa label bisa luput. Redaksi berbasis pola bisa melewatkan data atau menyamarkan angka lain. Ini bukan jaminan kepatuhan hukum.

== Credits ==

Kode kecamatan disarikan dari cahyadsn/wilayah (lisensi MIT). Lihat wilayah-LICENSE.txt.

== Changelog ==

= 0.2.0 =
Tambahan 13 jenis data, deteksi rahasia dalam percakapan, penyaringan kolom JSON dan pemeriksaan balasan yang lebih luas. Hanya kontak yang memenuhi kebijakan lama dapat dipulihkan secara opsional.

= 0.1.2 =
Perlindungan instruksi dan balasan, privasi bawaan tanpa pemulihan otomatis, dan pemulihan kontak opsional dengan token sekali pakai.

= 0.1.1 =
Penguatan transport, log metadata dan pemrosesan JSON. Tambahan format HP, NIK, NPWP dan kartu. Uji kembali kompatibilitas koneksi sebelum aktivasi di situs utama.

= 0.1.0 =
Penyaringan lokal, mode Monitor dan Redaksi, log aliran data, pengaturan host serta pemberitahuan pengunjung.
