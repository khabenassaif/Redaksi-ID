=== Redaksi-ID ===
Tags: privacy, redaction, indonesia, ai
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 0.3.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Samarkan data pribadi di isi permintaan plugin AI melalui WordPress HTTP API.

== Description ==

Redaksi-ID v0.3 mendeteksi NIK dengan kode wilayah dan tanggal lahir, nomor HP Indonesia, email, NPWP serta nomor kartu dengan pemeriksaan Luhn. Versi ini juga mengenali rekening, alamat dan nama yang ditulis tanpa label. Tidak ada panggilan analitik atau layanan AI tambahan. Redaksi-ID tidak menyediakan chatbot.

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

== Tanpa label ==

Sejak 0.3.0, sebagian data dikenali dari kata di sekitarnya tanpa label seperti "Alamat:".

* Rekening setelah nama bank, misalnya BCA 1234567890 atau Mandiri 123-00-1234567-8. Angka berformat ribuan seperti 10.000.000 tidak dianggap rekening.
* Alamat jalan yang memuat penanda nomor, misalnya Jl. Merdeka No. 10 RT 02/RW 05, Perum Griya Asri Blok C2 atau Jalan Raya Bogor KM 25. "Jalan kaki" dan "jalan-jalan" tidak disamarkan.
* Nama setelah sapaan (Bapak, Ibu, Pak, Bu, Sdr., Mbak, Mas, Kak, Dr., Yth.), setelah a.n. atau atas nama, dan setelah perkenalan diri seperti "saya bernama" atau "Saya Budi Santoso, mahasiswa". Kata jabatan dan tempat seperti Presiden, Menteri atau Ibu Kota tidak dianggap nama.
* Nama lain dinilai model konteks yang sama dengan Ruang tulis. Model ini dilatih dengan kalimat sintetis dan bisa keliru.
* NIK atau KTP dan HP berlabel tetap dikenali meski spasi atau tanda hubungnya tidak rapi. Format +62 (812) dan (+62) 812 juga dikenali.

Deteksi nama aktif secara bawaan dan dapat dimatikan di Pengaturan > Redaksi-ID. Matikan bila pengunjung sering bertanya tentang tokoh publik karena nama tokoh juga bisa disamarkan. Deteksi nama hanya berlaku pada pesan keluar. Balasan AI tetap disaring dengan pola dasar tanpa deteksi nama.

Contoh pesan fiktif sebelum penyaringan

Saya Budi Santoso, tinggal di Jl. Merdeka No. 10. Transfer ke BCA 1234567890 a.n. Budi Santoso.

Contoh setelah penyaringan

Saya [NAMA_1], tinggal di [ALAMAT_1]. Transfer ke BCA [REKENING_1] a.n. [NAMA_1].

Pemeriksaan mencakup kolom JSON tertentu seperti nama_pasien, fullName, no_rekening dan medicalRecordNumber. Nilai pada kolom sensitif yang dikenal dapat disamarkan seluruhnya tanpa validasi format. Nilai diagnosis, nama atau alamat yang berbentuk teks bisa meliputi kata lain hingga pemisah. Teks bebas dan foto dokumen tidak dikenali secara umum.

Mode Redaksi menahan pesan atau balasan ketika mendeteksi OTP, PIN, CVV/CVC, kata sandi, kunci API atau token sesi. Hal ini mencakup beberapa format kredensial berlabel dan kolom JSON. Jangan menaruh rahasia di dalam pesan. Kredensial layanan pada header atau kolom autentikasi utama yang dikecualikan tetap menjadi tanggung jawab plugin AI. Monitor meneruskan data asli.

== Perlindungan percakapan ==

Saat permintaan ditahan, pengunjung menerima pesan sesuai alasannya, misalnya diminta menghapus kode OTP atau menghubungi pengelola bila chatbot masih memakai streaming. Pesan tidak pernah memuat nilai yang terdeteksi. Bila ada penolakan karena streaming atau pemanggilan fungsi dalam 24 jam terakhir, atau permintaan mirip API AI ke host yang belum terdaftar, dasbor WordPress menampilkan peringatan.

Redaksi menolak sejumlah pola instruksi berisiko, masukan yang tampak memuat rahasia, permintaan streaming dan deklarasi alat yang dikenali. Balasan diperiksa untuk menyaring data pribadi di bidang teks yang dikenali dan menahan panggilan fungsi atau muatan aktif tertentu. Data asli tidak otomatis dimasukkan ke jawaban. Masukan dan hasil model yang tak terduga tetap mungkin lolos. Batasi hak akses plugin AI dan jangan berikan rahasia pada model.

Opsi pemulihan terbatas hanya untuk satu email atau HP pada pesan user terakhir. Seluruh jawaban akhir harus persis berupa token kontak yang dibuat khusus untuk permintaan itu. Mode ini mendukung format final tertentu dari Chat Completions, Messages dan Gemini. Isi pesan sebelumnya, metadata, tautan atau instruksi fungsi tidak menerima pemulihan. Opsi ini tidak memverifikasi identitas pengunjung. Biarkan mati di chatbot publik.

== Installation ==

1. Unggah redaksi-id.zip di Plugin > Tambah Plugin > Unggah Plugin. Pasang dan aktifkan pada satu situs.
2. Buka Pengaturan > Redaksi-ID. Periksa pilihan mode dan host.
3. Sesuaikan pemberitahuan lalu tempatkan [redaksi_id_notice] di dekat formulir AI.
4. Matikan streaming dan fungsi eksternal di pengaturan chatbot. Uji dengan data fiktif dan periksa log sebelum memakai layanan dengan pengunjung.

== Privacy ==

Log di tabel redaksi_id_log dengan prefiks WordPress menyimpan waktu UTC, nama host, mode, jenis peristiwa serta hitungan jenis temuan. Log tidak memuat pesan, URL lengkap, alamat IP, kunci atau peta token. Peta hanya berada dalam memori PHP selama pemrosesan. Sejak 0.3.0, log juga menyimpan alasan penolakan berupa kata tetap (stream, tools, secret, policy, active, format, size atau error), bukan isi pesan. Baris log yang lebih tua dari 90 hari dihapus otomatis setiap hari lewat WP-Cron. Pengembang dapat mengubah masa simpan dengan filter redaksi_id_log_days. Bila ada permintaan mirip API AI ke host yang belum terdaftar, plugin menyimpan nama host dan waktunya saja (paling banyak 10 host) agar pengelola bisa menambahkannya. Pengaturan disimpan sampai plugin dihapus melalui WordPress. Menonaktifkan plugin menghentikan pembersihan otomatis tetapi mempertahankan data. Periksa juga pencatatan yang dilakukan plugin AI dan layanan hosting.

Data selain temuan tetap diteruskan oleh plugin AI yang sudah terpasang. Pengelola menentukan layanan mana yang digunakan. Tinjau kebijakan pihak terkait bila menggunakan OpenAI (https://openai.com/policies/privacy-policy/), Anthropic (https://www.anthropic.com/legal/privacy) atau Google (https://policies.google.com/privacy). Plugin ini tidak menghubungi layanan-layanan tersebut sendiri.

== Limitations ==

Perlindungan berlaku untuk nilai teks di isi permintaan, terutama JSON chat, teks biasa dan larik WordPress. Tidak mencakup header, alamat URL, bidang kredensial, nama kunci JSON, berkas, data yang disandi atau dikompresi, permintaan langsung lewat cURL, SDK yang melewati WordPress, atau JavaScript di browser. Pemulihan memerlukan token yang tetap utuh, respons non-streaming, dan permintaan blocking.

Angka 15 atau 16 digit tanpa tanda pemisah bisa dianggap NPWP jika pola lain tidak cocok. Sebaliknya, 16 digit setelah label NIK atau KTP selalu disamarkan sebagai NIK walaupun kode wilayah atau tanggalnya tidak valid. Pilihan ini sengaja lebih ketat karena label menunjukkan maksud penulis.

Nama tanpa sapaan atau perkenalan, alamat tanpa penanda nomor, dan rekening tanpa nama bank atau label bisa luput. Rekening yang ditulis sebelum nama bank, misalnya 1234567890 (BCA), juga belum dikenali. Deteksi nama bisa menyamarkan nama tokoh publik, merek atau tempat yang ditulis seperti nama orang. Redaksi berbasis pola bisa melewatkan data atau menyamarkan angka lain. Ini bukan jaminan kepatuhan hukum.

== Credits ==

Kode kecamatan disarikan dari cahyadsn/wilayah (lisensi MIT). Lihat wilayah-LICENSE.txt.

== Changelog ==

= 0.3.0 =
Deteksi rekening setelah nama bank, alamat jalan bernomor dan nama tanpa label. Deteksi nama dapat dimatikan dan perubahannya tercatat di log. Alasan penolakan tercatat di log dan pengunjung menerima pesan sesuai alasan. Peringatan dasbor untuk streaming, pemanggilan fungsi dan host AI yang belum terdaftar. Log otomatis dihapus setelah 90 hari. NIK dan HP berlabel menerima spasi tidak rapi, serta format +62 (812). 16 digit setelah label NIK atau KTP selalu menjadi token NIK.

= 0.2.0 =
Tambahan 13 jenis data, deteksi rahasia dalam percakapan, penyaringan kolom JSON dan pemeriksaan balasan yang lebih luas. Hanya kontak yang memenuhi kebijakan lama dapat dipulihkan secara opsional.

= 0.1.2 =
Perlindungan instruksi dan balasan, privasi bawaan tanpa pemulihan otomatis, dan pemulihan kontak opsional dengan token sekali pakai.

= 0.1.1 =
Penguatan transport, log metadata dan pemrosesan JSON. Tambahan format HP, NIK, NPWP dan kartu. Uji kembali kompatibilitas koneksi sebelum aktivasi di situs utama.

= 0.1.0 =
Penyaringan lokal, mode Monitor dan Redaksi, log aliran data, pengaturan host serta pemberitahuan pengunjung.
