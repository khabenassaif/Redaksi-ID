# Dokumentasi teknis Redaksi-ID

[Kembali ke panduan pemula](README.md) · [Panduan interaktif](https://redaksi-id.windynarwhal128.chatgpt.site/#panduan)

## Web, ekstensi dan SDK v0.10.0

[Buka Ruang tulis](https://redaksi-id.windynarwhal128.chatgpt.site/tulis.html) di HP atau laptop. Ketik draf atau buka TXT atau Markdown. Gunakan **Samarkan pilihan** untuk menutupi bagian yang terlewat, periksa hasil, kemudian salin atau unduh sebagai TXT. Perubahan teks atau aturan membatalkan persetujuan sebelumnya. Draf tidak dikirim ke AI. Papan klip dan unduhan dapat menyimpan hasil.

| Kebutuhan | Mulai di sini | Lingkungan |
| --- | --- | --- |
| Menulis untuk aplikasi chat atau email | [Ruang tulis](https://redaksi-id.windynarwhal128.chatgpt.site/tulis.html) | Browser modern dengan JavaScript |
| Menulis tanpa koneksi | [Unduh ZIP offline](dist/redaksi-portabel.zip), ekstrak dan buka Redaksi-ID.html | Satu file HTML di browser, tanpa server |
| Memasang di website atau aplikasi | [Contoh dan petunjuk SDK](portable/README.md) dan [ZIP SDK](dist/redaksi-sdk.zip) | ES module di browser atau Node.js 22+ |
| Mengolah teks dari skrip | redaksi.py atau redaksi-cli.mjs di ZIP SDK | Python 3.9+ dengan Node.js 22+ atau CLI Node.js |
| Menyamarkan teks yang diblok di halaman web | [Ekstensi](extension/README.md) | Chrome atau Edge desktop, melalui tindakan pengguna |

Ruang tulis, ekstensi, SDK, dan kit Node.js memakai mesin hibrida yang sama. Aturan tambahan pada ruang tulis dan ekstensi menahan kontak (email dan nomor HP) atau data kesehatan (BPJS, nomor rekam medis dan diagnosis) jika terdeteksi. Pesan dengan pola rahasia akses tertentu ditahan pada semua pilihan. Teks yang diketik langsung ke aplikasi lain tetap di luar cakupan. Selalu periksa kembali nama dan format yang tidak diberi label.

### Jaga konteks v0.8

Mode ini diaktifkan secara eksplisit. Penyaring memeriksa larangan dan kategori wajib sebelum menyederhanakan teks. Hanya hasil penyaringan yang digunakan untuk mengenali petunjuk tugas kuliah, menulis, perencanaan atau tugas umum. Aturan ini menggunakan kata kunci Indonesia dan Inggris. Kemunculan kata dalam kutipan atau konteks yang berbeda dapat memicu keputusan keliru.

- Dalam tugas kuliah, semester dapat dipertahankan. Satu kalimat kontak diri di akhir bisa dibuang bila pola tugas cocok tanpa permintaan kontak yang dikenali. Penanda email tetap ada jika dikenali sebagai bagian instruksi surat. Penulisan batas usia seperti “batas usia 23 tahun” dapat dipertahankan. Usia pribadi tetap menjadi rentang secara bawaan.
- Pilihan usia dan semester berlaku per kategori dalam draf. Mempertahankan usia dapat memperlihatkan semua usia yang dikenali di pesan. Draf baru mengembalikan pilihan otomatis. Jejak yang mencapai tiga kategori saat menambahkan petunjuk baru membuat sesi kembali memperumum rincian. Hanya pesan yang dicatat dengan **Catat & lanjut** berkontribusi pada jejak.
- **Sudah cek, salin** menggabungkan persetujuan dan salin setelah hasil diverifikasi lagi. Tombol ini hanya tersedia di mode adaptif tanpa peringatan, pembatasan sesi, penanda privat atau deteksi di luar nama, HP dan email. Semua hasil perlu diperiksa manusia.
- Pemulihan merupakan pilihan terpisah bagi draf dengan satu nama terdeteksi dan tanpa penanda lain. Browser mengganti token dengan penanda acak 96 bit dari Web Crypto. Pemulihan satu kali memerlukan penanda identik, balasan teks yang lolos pemeriksaan dan jangka waktu lima menit sejak aktivasi. Perubahan draf atau aturan membatalkannya. Hasil hanya ditampilkan lewat textContent. Draf asli tetap terlihat sampai dibersihkan. Waktu habis dapat tertunda di tab yang ditangguhkan, sehingga waktu juga diperiksa saat penggunaan.
- Penyaring dasar memakai ulang hasil normalisasi dan deteksi awal. Ruang tulis baru menghitung versi pembanding ketika panel dibuka. Lihat [protokol pengukuran](research/README.md) untuk pemisahan waktu penyaringan dari respons model.

Gunakan opsi adaptive di JavaScript, adaptif di Python atau --adaptive di CLI. Di gateway dan MCP pengelola dapat memilih RID_ADAPTIVE=1. Detail teknis ada di [kit](platform/README.md) dan [SDK](portable/README.md). Plugin WordPress v0.2.0 memakai alur tersendiri.

### Jejak percakapan dan generalisasi v0.7

Di [Ruang tulis](https://redaksi-id.windynarwhal128.chatgpt.site/tulis), pilih **Coba 3 pesan**. Tinjau hasil dan pilih **Catat & lanjut** setelah mencentang persetujuan. Setelah dua pesan, semester dan usia masuk ke jejak. Nama kampus pada pesan ketiga memicu peringatan. Aktifkan **Perumum detail** untuk melihat pengaruh generalisasi. Untuk menghapus jejak gunakan **Reset sesi**. Tombol Bersihkan hanya menghapus draf.

- Jejak memakai gabungan jenis petunjuk spesifik yang tersisa setelah penyaringan. Lima jenis yang dikenali meliputi usia, semester, institusi, lokasi, dan jabatan. Ambang tiga jenis adalah aturan eksperimen. Aturan tidak mengukur probabilitas dan tidak menjamin anonimitas. Satu sesi diperuntukkan bagi satu orang dan percakapan.
- Pencatatan dilakukan manual. Sesi web tidak membaca percakapan lain, clipboard atau riwayat. Aplikasi mencatat kategori, waktu kedaluwarsa dan jumlah pesan di memori tab. Aplikasi mereset jejak saat halaman ditinggalkan, ketika direset, atau setelah 15 menit sejak pencatatan terakhir. Tab yang ditangguhkan memeriksa ulang saat aktif. Hasil salinan dan unduhan tetap berada di luar kendali aplikasi.
- Generalisasi memakai aturan terbatas dalam bahasa Indonesia dan Inggris. Usia 22 tahun menjadi 20–29 tahun. Nama institusi dapat diganti dengan jenis institusinya. Pola bebas, nama singkat, lokasi ambigu dan peran spesifik tetap perlu ditinjau. Kemampuan model AI menyelesaikan tugas setelah generalisasi belum dievaluasi.
- JavaScript SDK dan middleware mendukung sesi eksplisit. Python, CLI dan pop-up ekstensi mendukung generalisasi per pesan. Gateway HTTP serta MCP memakai deteksi nama untuk satu pesan. Plugin WordPress tidak memakai sesi ini.
- Memori obrolan (ekstensi v0.10.0): `contextPrivacy.review(teks,{memory,hints:true})` menerima `{used, pairs:[[token,nilai,jenisKelamin?]]}` dari pemanggil. Nilai yang sama memakai penanda yang sama, nilai yang pernah dikirim disamarkan lagi walau aturan meloloskannya, nomor dibandingkan per digit, dan teks yang hanya berisi penanda dari memori dikembalikan dengan status `restore` beserta nilai aslinya. Memori lebih tua dari 30 menit diabaikan, dan hanya 200 pasangan terbaru yang dibaca. Petunjuk menambahkan umur untuk LAHIR, kota untuk ALAMAT dan, untuk bahasa Inggris, jenis kelamin untuk NAMA. Ekstensi menyimpan memori di `chrome.storage.session` per tab dan situs, hanya setelah pengguna menyalin atau mengganti teks, dan menghapusnya dengan `chrome.alarms`, saat tab ditutup, atau saat diminta. Tanpa opsi `memory` dan `hints`, hasilnya sama seperti v0.9.0.

### Bukti eksperimen v0.7

[Lab nama](https://redaksi-id.windynarwhal128.chatgpt.site/#privasi/nama) menampilkan 48 kalimat sintetis terpisah dari data latih. Masing-masing bahasa memuat 12 contoh nama dan 12 kontrol. Pembanding v0.6 tidak mendeteksi satu pun dari 24 nama tanpa label di set ini. Pada v0.7, model mengidentifikasi 16 nama dengan rentang tepat, melewatkan delapan, dan salah menandai dua nama layanan. Presisi 88,89%, recall 66,67%, F1 76,19%. Dengan aturan nama v0.9 di depan model yang sama, hasilnya 17 nama tepat, tujuh terlewat, dan dua salah tanda (presisi 89,47%, recall 70,83%, F1 79,07%). Model regresi logistik biner dilatih memakai 576 contoh dari 72 pola dengan ciri konteks dan bentuk frasa. Tidak ada pelatihan dari draf pengguna. Uji terpisah ini memakai contoh buatan pengembang dan belum divalidasi secara eksternal.

Uji regresi 192 pesan yang sama dengan versi sebelumnya menghasilkan 192/192 kecocokan di setiap kebijakan. Delapan kesalahan lama berasal dari satu pola kalimat berulang. Jangan menyamakan skor uji regresi itu dengan akurasi dunia nyata. Lihat [hasil v0.7](research/results/context-070.json). Jalankan `node research/train_names.cjs --check` untuk memeriksa reproduksibilitas, `node tests/flow.mjs` untuk aliran pesan dan `node --test tests/session.mjs` untuk sesi dan deteksi nama setelah build.

### Reproduksi pengujian lintas platform

Setelah memasang dependensi seperti di bawah, jalankan `npm run build` untuk membentuk ulang ZIP offline dan SDK dari sumber dan menjalankan pengujian web. Jalankan `python tests/adapter.py` untuk menguji modul Python pada ZIP hasil build, serta `npm run test:kit` untuk integrasi. Pengujian memakai contoh sintetis, peramban simulasi dan penerima tiruan. Pemasangan ekstensi dan pengisian editor di layanan AI aktual memerlukan pemeriksaan terpisah.

### Pusat privasi dan izin agen

Pusat privasi ada di `#privasi`. Uji dengan data sintetis. Coba [Izin agen](https://redaksi-id.windynarwhal128.chatgpt.site/#privasi/agen) untuk meninjau pesan setelah disaring dan mengunduh profil. Penerbitan izin nyata memerlukan [persetujuan di terminal](platform/README.md#profil-izin-dari-web). Terbitkan ulang izin klien jika memperbarui kit v0.3.0. Plugin WordPress v0.2.0 dan ekstensi v0.8.0 tetap terpisah.

| Layar | Fungsi |
| --- | --- |
| Ringkasan | Menghitung metadata simulasi di tab, tanpa log WordPress |
| Periksa temuan | Menjelaskan jenis, alasan, dan skor sensitivitas draf |
| Kebijakan | Menahan pesan per kategori, termasuk label awal sebelum prediksi model |
| Izin agen | Simulasi persetujuan per tindakan dengan batas waktu, tujuan dan pencabutan |
| Brankas | Enkripsi sampel acak dengan AES-GCM melalui Web Crypto, tanpa isian API key |
| Dokumen | Ekstraksi lokal TXT, CSV, MD, DOCX, XLSX atau PDF teks. Hasil berupa TXT yang wajib ditinjau. Tidak ada OCR |
| Lab deteksi | Membandingkan aturan dan hibrida serta menunjukkan kesalahan |
| Uji data yang lolos | Membandingkan teks keluaran dan pesan yang ditahan dengan acuan sintetis, lalu mengekspor metadata kasus ke CSV |
| Laporan | Ekspor metrik per korpus ke CSV, JSON atau cetak |

### Menjaga contoh tetap konsisten

Panduan dan Ruang tulis memakai data fiktif yang sama di `dist/contoh.js`. Setiap contoh dihitung oleh penyaring lokal. Tautan ke editor hanya memilih contoh bawaan dan pengaturan awal. Tautan tidak membawa teks pengguna. Masukan berupa teks bebas pada bagian URL setelah tanda pagar diabaikan. Versi tanpa internet menyertakan contoh dan bantuan langsung dalam HTML.

### Menjalankan versi web

Gunakan Node.js 24. Jalankan `npm install --ignore-scripts`, lalu `npm run build`. Sajikan folder dist lewat server statis lokal pada localhost atau HTTPS. Build menyalin pustaka PDF.js dan fflate beserta lisensinya ke dist/vendor, lalu menjalankan uji regresi dan uji antarmuka dengan berkas sintetis. Isi dokumen tidak dikirim ke layanan AI. Batas berkas 2 MiB, 24.000 karakter dan 15 halaman PDF. Dokumen terenkripsi, gambar, komentar, format angka dan tata letak kompleks dapat menghasilkan data yang tidak terbaca.

Jika sumber kit atau mesin penyaring berubah, jalankan `python build_platform.py` sebelum `npm run build`. Build memverifikasi isi ZIP, membuat mesin lokal dan menjalankan pemeriksaan web. Jalankan `npm run test:kit` untuk uji gateway dan MCP dengan penyedia tiruan. OpenSSL diperlukan untuk uji HTTPS.

### Arsip pengujian aliran pesan v0.5.0 dan v0.6.0

Di [Uji data yang lolos](https://redaksi-id.windynarwhal128.chatgpt.site/#privasi/aliran), pilih aturan lalu tinjau contoh yang masih terbaca. Untuk menutup bagian secara manual, pilih teks di Demo dan tekan **Samarkan pilihan**. Teks yang dipilih diganti dengan penanda PRIVAT tanpa peta pemulihan aplikasi. Penanda manual tidak masuk hitungan deteksi otomatis.

`node tests/flow.mjs` mengulang 192 pesan sintetis yang sama pada tiga kebijakan melalui middleware dengan penerima tiruan. Delapan kelompok berisi 24 variasi pola masing-masing. Dari 192 pesan, 168 memuat nilai uji dan 24 merupakan kontrol. Kecocokan berarti keputusan menahan sudah benar atau seluruh teks hasil penyaringan sama persis dengan acuan. Kolom terakhir menghitung pesan yang masih memuat nilai uji utuh setelah penyaringan. Penyebut mencakup pesan sensitif yang ditahan.

| Kebijakan | Ditahan | Sampai ke penerima tiruan | Cocok | Nilai utuh masih terlihat |
| --- | ---: | ---: | ---: | ---: |
| Bawaan | 24 | 168 | 184/192 | 8/168 |
| Tahan kesehatan | 48 | 144 | 184/192 | 8/168 |
| Tahan kontak | 96 | 96 | 184/192 | 8/168 |

Delapan kesalahan per kebijakan berasal dari nama di tengah kalimat tanpa penanda perkenalan. Pengukuran ini hanya mendeteksi kemunculan nilai utuh dan dapat melewatkan paparan sebagian. [Ringkasan hasil lokal](research/results/flow-050.json) adalah bukti regresi sintetis dengan pola berulang. Pisahkan hasil ini dari F1 per entitas, hasil pada data nyata dan pengujian skripsi.

### Metode dan batas bukti

Jalankan `npm run train` untuk membangun kembali model regresi logistik tiga kelas dari 234 frasa sintetis. Inferensi memakai maksimal lima kata sebelum angka. Skor sensitivitas memakai bobot kategori tertinggi plus 10 per kategori tambahan dan 5 per nilai unik tambahan di kategori yang sama, maksimum 99. Pola akses atau instruksi yang harus ditahan memperoleh 100. Skor belum dikalibrasi sebagai probabilitas kebocoran.

| Korpus sintetis web | Jumlah kalimat | F1 mikro aturan | F1 mikro hibrida |
| --- | ---: | ---: | ---: |
| Konteks | 16 | 37,04% | 92,86% |
| Utama | 1.000 | 100% | 100% |
| Variasi | 20 | 93,75% | 93,75% |
| Tambahan | 64 | 100% | 100% |

Uji memakai kecocokan label dan rentang. Sebagian data dipakai selama pengembangan. Satu label perangkat dalam korpus konteks masih salah dan dua nomor pada korpus variasi masih menjadi positif palsu. Pertahankan hasil skripsi secara terpisah. Simulasi agen tidak memberikan otorisasi ke layanan nyata. Rahasia asli harus tetap di sisi server.

## Redaksi-ID • Kit v0.10.0, ekstensi v0.10.0 dan plugin WordPress v0.7.2

[Buka halaman Integrasi](https://redaksi-id.windynarwhal128.chatgpt.site/#integrasi) untuk mencoba penyaringan dan simulasi izin dengan contoh fiktif. Pengujian di situs berlangsung lokal. Situs unduhan tidak menyimpan kunci dan tidak menyediakan API publik.

| Pemakaian | Sumber dan panduan | Paket |
|---|---|---|
| WordPress | [Pengaturan dan cakupan](plugin/redaksi-id/readme.txt) | [Plugin v0.2.0](dist/redaksi-id.zip) |
| Halaman web apa pun, termasuk ChatGPT dan Gemini | [Bilah untuk Chrome dan Edge](extension/README.md) | [Ekstensi MV3](dist/redaksi-extension.zip) |
| Agen AI | [Middleware dan MCP stdio](platform/README.md#mcp-melalui-stdio) | [Kit Node.js](dist/redaksi-kit.zip) |
| Aplikasi lokal | [Proxy aplikasi di loopback](platform/README.md#mulai-dari-penyaringan-lokal) | [Kit Node.js](dist/redaksi-kit.zip) |
| Backend web | [Gateway HTTPS dengan token klien](platform/README.md#api-gateway-untuk-backend-website) | [Kit Node.js](dist/redaksi-kit.zip) |

Plugin WordPress tetap independen. Ekstensi hanya memproses teks yang diblok saat pengguna memanggil bilah (klik kanan atau pintasan) dan teks yang ditulis di pop-up. Middleware menyaring teks sebelum model menerimanya. Alat MCP tidak dapat membatalkan paparan prompt yang sudah lebih dahulu dibaca model. Integrasi baru menerima teks biasa hingga 8.192 unit UTF-16, satu pesan per permintaan. Lampiran, riwayat, streaming, serta penerusan pemanggilan fungsi berada di luar cakupan. Filter berbasis pola bisa luput atau menahan teks biasa.

### Keputusan akses agen

~~~mermaid
flowchart TD
    A[Pesan aplikasi] --> B{Izin klien sesuai?}
    B -->|Tidak| C[Tolak tanpa meneruskan]
    B -->|Ya| D{Pemeriksaan teks}
    D -->|Ditahan| C
    D -->|Lolos| E[Samarkan temuan]
    E --> K{Izin masih aktif?}
    K -->|Tidak| C
    K -->|Ya| L[Gunakan izin]
    L --> F{Hanya penyaringan?}
    F -->|Ya| G[Kembalikan hasil lokal]
    F -->|Tidak| H[Gunakan kunci penyedia di server]
    H --> I[Periksa balasan]
    I -->|Ditahan| C
    I -->|Lolos| J[Kembalikan teks tersaring]
~~~

Gateway tidak menerima URL tujuan dari model. Izin redact tidak dapat memanggil penyedia. Izin gemini atau openai hanya mengaktifkan penyedia yang sesuai jika operator menyiapkan model dan kunci di vault lokal. Alat MCP untuk pengiriman memerlukan konfigurasi terpisah. Batasi akses host agen ke berkas server, shell dan lingkungan proses.

### Membangun dan menguji paket

Diperlukan Python 3, Node.js 22+ dan OpenSSL untuk pengujian HTTPS. Jalankan dari akar repo. Setiap ZIP memuat engine.mjs sendiri. Kit dan ekstensi memakai penyaring hibrida yang sama.

~~~sh
python build_platform.py
node platform/smoke.mjs
node --test tests/platform/integration.mjs
node tests/demo.cjs
node tests/critical.cjs
~~~

Untuk mengecek interoperabilitas dengan SDK resmi, pasang @modelcontextprotocol/sdk versi 1.x dalam lingkungan uji dan jalankan perintah berikut.

~~~sh
node tests/platform/sdk.mjs platform/mcp.mjs
~~~

[Hasil uji v0.3.0](research/results/platform-030.json) mencakup pengujian lokal dengan editor tiruan dan respons AI buatan. Uji CLI menggunakan vault sementara. Pengujian paket ini tidak memverifikasi akun, editor produksi, HTTPS pada hosting atau Docker. Rujukan implementasi meliputi [izin activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [transport MCP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [alat MCP](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [panduan pengelolaan rahasia OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html) dan [keamanan REST](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).

## Cakupan v0.2.0

Jenis data di [demo interaktif](https://redaksi-id.windynarwhal128.chatgpt.site/#jenis-data) dikelompokkan menurut penggunaannya. Mode Redaksi menerapkan 19 jenis token dan menahan pesan atau balasan dengan 6 kelompok rahasia akses yang dikenali. Simulasi memeriksa teks biasa di browser. WordPress juga memeriksa kolom JSON terpilih.

| Kelompok | Jenis data | Keputusan di mode Redaksi |
|---|---|---|
| Identitas | NIK, KK, paspor, SIM, plat nomor kendaraan, nama, alamat, tanggal lahir | Samarkan dengan token |
| Kontak dan pendidikan | HP, email, NISN, NIM | Samarkan dengan token |
| Keuangan | NPWP, kartu, rekening, virtual account | Samarkan dengan token |
| Kesehatan | BPJS/JKN/KIS, nomor rekam medis, diagnosis atau riwayat penyakit | Samarkan dengan token |
| Rahasia akses | OTP, PIN, CVV/CVC, kata sandi, kunci API, token sesi | Tahan seluruh pesan atau balasan bila pola cocok |

Keempat belas jenis tambahan bergantung pada label atau nama kolom yang dikenal. Tulis satu isian per baris atau gunakan pemisah titik koma. Contohnya `Nama pasien: Sari Contoh; No. RM: 00-01-02; Diagnosis: Kondisi fiktif X`. Teks bebas, nilai yang terpisah di beberapa bagian, gambar dan berkas bisa luput. Nama atau diagnosis dapat menyerap teks lain hingga pemisah. Kolom sensitif yang cocok dapat diganti seluruhnya termasuk nilai berupa angka. Periksa kecocokan format pada integrasi Anda. Redaksi tidak menggantikan kontrol akses. Mode Monitor tetap meneruskan pesan asli.

Aturan lintas bahasa bersumber dari [build_policy.py](build_policy.py). Jalankan `python package.py` untuk membentuk kembali Policy.php, policy.js, dan ZIP. Uji browser dan plugin dari sumber yang sama.

## Bukti pengujian v0.2.0

Lihat [317 pemeriksaan tambahan](research/results/critical-020.json), [62 pemeriksaan percakapan](research/results/guard-020.json), [28 pemeriksaan kontrol](research/results/controls-020.json) dan [pengukuran latensi lokal](research/results/latency-020.json). Semua menggunakan data buatan. Jumlah pemeriksaan mencakup beberapa pemeriksaan pada satu kalimat. Angka ini tidak mengukur efektivitas pada percakapan nyata. Uji ulang memakai instalasi terpisah dengan WP_ENVIRONMENT_TYPE bernilai local dan WP_HTTP_BLOCK_EXTERNAL bernilai true.

```sh
node tests/critical.cjs
node tests/critical.cjs --fixtures | php tests/lab/critical.php /path/to/wordpress
php tests/lab/guard.php /path/to/wordpress
php tests/lab/controls.php /path/to/wordpress
php tests/lab/timing.php /path/to/wordpress
```

Korpus tambahan berisi 52 kalimat berlabel dan 12 pembanding. Hasil dapat dihitung ulang pada menu Uji & log dengan pilihan Data tambahan. Eksperimen regresi logistik dan PDF v0.1.1 tetap menggunakan lima jenis awal. Penambahan ini memakai aturan tanpa pelatihan ulang model. Pertimbangan desain mengikuti [pencegahan pengungkapan informasi sensitif](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/) dan [panduan log OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Perlindungan percakapan

Pada host terdaftar dalam mode Redaksi, plugin memeriksa isi permintaan dan balasan, menolak beberapa pola instruksi berisiko maupun rahasia, serta menahan permintaan streaming dan penggunaan alat yang dikenali. Matikan streaming dan pemanggilan fungsi pada chatbot. Data yang dikenali tetap berupa token di balasan secara bawaan. Opsi pemulihan satu kontak pada balasan akhir dibatasi seperti dijelaskan di [panduan plugin](plugin/redaksi-id/readme.txt). Biarkan nonaktif di chatbot publik. Mode Monitor meneruskan data asli dan hanya ditujukan untuk diagnosis. Setelah pembaruan dari versi lama, Redaksi menjadi mode awal.

Filter pola bisa salah mendeteksi atau melewatkan instruksi. Perlindungan hanya berlaku pada jalur WordPress HTTP API yang tercakup. Batasi wewenang chatbot dan pisahkan rahasia dari percakapan. Acuan desain dari OWASP meliputi [prompt injection](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) dan [penanganan keluaran model](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/).

## Instalasi WordPress dan pratinjau lokal

- Buka dist/index.html secara langsung atau jalankan `python -m http.server 8080 --directory dist`. Untuk mencoba berkas web yang sudah dikemas, Anda tidak memerlukan kunci API. Lihat langkah build di atas jika mengubah kode.
- Pasang **dist/redaksi-id.zip** melalui menu Plugin di WordPress 6.8+ dengan PHP 8.0+. Berkas ZIP untuk seluruh kode proyek berbeda dengan ZIP instalasi.
- Aktifkan plugin pada satu situs. Buka Pengaturan › Redaksi-ID. Atur host, mode dan teks. Tampilkan `[redaksi_id_notice]` di dekat formulir. Mode awal Redaksi. Gunakan data fiktif untuk uji awal. Detail cakupan ada di plugin/redaksi-id/readme.txt.
- Jalankan `python package.py` setiap kali sumber plugin berubah dan sertakan ZIP baru dalam commit berikutnya.

## Demo publik

[Buka Redaksi-ID](https://redaksi-id.windynarwhal128.chatgpt.site/). Layar dapat dibuka dengan tautan langsung di browser. Gunakan `#awal`, `#panduan`, `#privasi`, `#demo`, `#cara-kerja`, `#jenis-data`, `#cakupan`, `#log`, `#instalasi`, `#integrasi` dan `#faq`. Tombol kembali dan maju mengikuti perpindahan layar.

Gunakan pesan fiktif. Simulasi berjalan di browser tanpa memanggil penyedia AI. Mode Monitor memperlihatkan teks asli. Saat kembali ke beranda, pratinjau kembali menyamarkan data. Log demo menyimpan maksimal 100 catatan metadata dalam memori hingga halaman dimuat ulang. Unduhan CSV hanya memuat baris yang lolos filter. Fitur ini khusus demo dan tidak mengubah log WordPress.

## Uji filter dan log

Buka [Uji & log](https://redaksi-id.windynarwhal128.chatgpt.site/#log) untuk menguji filter JavaScript. Korpus utama memuat teks, rentang sasaran, dan label yang sama dengan `tests/corpus.php`. Korpus variasi sengaja menguji pola sulit dan angka yang mirip. Hasil keduanya dihitung terpisah. Untuk membandingkan implementasi, jalankan juga `php tests/corpus.php`.

Setiap kalimat memuat nol atau satu sasaran. TP mensyaratkan jenis dan rentang yang tepat. Salah klasifikasi dihitung sebagai FP untuk jenis hasil serta FN untuk jenis acuan. Ringkasan memakai presisi, recall, dan F1 mikro. Teks yang kembali utuh setelah pemulihan bisa juga terjadi karena data luput sejak awal. Periksa FN dan FP bersama metrik pemulihan.

CSV hasil uji mencantumkan waktu UTC, korpus, nomor kasus, label, hasil, TP, FP, FN, status pemulihan, kalimat buatan, dan hasil filter. Semua berasal dari korpus bawaan. CSV log demo hanya memuat metadata sesi. Simpan ekspor beserta versi kode untuk reproduksi. Hasil uji ini tidak mengukur latensi WordPress atau akurasi pada pesan pengguna di lapangan.

## GitHub dan Render

Root repositori memuat direktori dist, plugin, tests, package.py, dan render.yaml. Jangan unggah data pengunjung, kunci, konfigurasi WordPress atau dokumen pribadi. Untuk Render, gunakan Blueprint di root atau pilih Static Site pada repo ini, perintah build `test -s dist/index.html && test -s dist/redaksi-id.zip`, direktori publik `dist`. Tidak perlu environment variable. Berkas ZIP disajikan untuk diunduh, PHP hanya berjalan setelah dipasang pada WordPress. Tidak ada perubahan DNS yang diperlukan untuk alamat bawaan Render.

## Cakupan MVP

| PRD | Implementasi |
|---|---|
| FR-01 | Filter http_request_args dan daftar host eksak yang dapat diperluas |
| FR-02 sampai FR-04 | Filter.php, daftar wilayah lokal, pemeriksaan tanggal, pola HP, email, NPWP, Luhn |
| FR-05 dan FR-06 | Token acak per permintaan. Pemulihan otomatis umum dinonaktifkan demi privasi. Pemulihan satu kontak memerlukan persetujuan admin dan bentuk akhir yang didukung |
| FR-07 dan FR-08 | Tabel log dengan halaman, mode dan perubahan mode. Hanya metadata |
| FR-09 | Shortcode dengan teks yang dapat disunting dan output yang di-escape |

Kedua mode menolak HTTP untuk host terdaftar, mengaktifkan verifikasi TLS, membuang cookie keluar, dan mematikan pengalihan. Uji ulang layanan yang bergantung pada cookie atau CA privat. Kegagalan filter menghentikan isi permintaan di mode Redaksi dan membiarkannya lewat di Monitor. Ini keputusan implementasi untuk pertanyaan terbuka dalam PRD. Redaksi adalah mode awal. Log mengikuti waktu situs ketika ditampilkan. Aplikasi ini tidak mengidentifikasi plugin asal dan tidak menawarkan pengenalan entitas dengan model bahasa.

## Uji

Jalankan `node tests/demo.cjs` untuk memeriksa filter dan pemulihan di demo tanpa dependensi tambahan. Untuk memeriksa navigasi, buka Demo, pilih contoh dengan data berulang, lalu jalankan simulasi. Periksa jumlah temuan di Uji & log › Log demo. Coba juga pencarian FAQ, pemeriksaan host, dan daftar langkah instalasi pada layar sempit.

Gunakan **instalasi WordPress uji terpisah**. Pengujian integrasi mengubah pengaturan dan menambahkan baris log di instalasi tersebut. Argumen /path/to/wordpress adalah direktori berisi wp-load.php. Pasang dan aktifkan Redaksi-ID. Tempatkan paket AI Engine 4.0.1 dan AI Puffer 2.5.39 di wp-content/plugins tanpa perlu mengaktifkan atau memasukkan kunci. Uji integrasi memakai metode permintaan dari kedua paket dan menyediakan respons tiruan lewat pre_http_request.

Untuk AI Puffer, uji itu hanya mencakup permintaan lewat WordPress HTTP API, bukan chatbotnya. Pada uji lokal AI Puffer 2.5.39 dengan server tiruan, chatbotnya membuka koneksi cURL sendiri, sehingga pesan sampai ke penyedia tanpa disamarkan dan tanpa catatan log. Chatbot AI Puffer tidak terlindungi.

```sh
php tests/corpus.php
php tests/wp.php /path/to/wordpress
php tests/lab/guard.php /path/to/wordpress
php tests/admin.php /path/to/wordpress monitor
php tests/admin.php /path/to/wordpress redaksi
```

Pada v0.1.2, [62 pemeriksaan percakapan](research/results/guard-012.json) dan [28 pemeriksaan kontrol](research/results/controls-012.json) lulus secara lokal. Pada WordPress 7.2, PHP 8.4.27 dan SQLite dengan respons tiruan, [p95 selisih 500 pasangan permintaan](research/results/latency-012.json) adalah 0,6665 ms setelah 20 pasangan pemanasan. Target pada hosting workshop belum diukur.

Lihat [protokol dan bukti](research/README.md), [laporan penelitian](dist/laporan-redaksi-id.pdf), [bagan sistem](dist/alur-redaksi-id.svg), dan [prediksi per kasus](dist/prediksi.csv). Dashboard menampilkan rekaman eksperimen [machine learning](https://redaksi-id.windynarwhal128.chatgpt.site/#log/ml) dan [keamanan](https://redaksi-id.windynarwhal128.chatgpt.site/#log/security). ML tidak dipasang di server WordPress.

Korpus buatan berisi 160 kasus untuk masing-masing dari lima kategori serta 200 kasus negatif. Semua 800 temuan tepat pada korpus ini tanpa false positive atau false negative. Pola dan jumlah variasi terbatas. Angka ini tidak menggambarkan akurasi pada populasi sebenarnya. Uji tambahan memeriksa tanggal tidak valid, token berulang, tabrakan token, peta beberapa permintaan, host di luar daftar, error, perubahan mode, shortcode dan log. Pengujian penuh di antarmuka plugin AI, uji SUS pengguna, peninjauan hukum dan proses review direktori WordPress belum dilakukan.

## Sumber dan lisensi

Plugin GPL-2.0-or-later. Kode kecamatan dari [cahyadsn/wilayah](https://github.com/cahyadsn/wilayah/blob/master/db/wilayah.sql) sesuai header data 13 Februari 2026. Daftar ini perlu diperbarui ketika wilayah berubah dan bisa tidak mencakup kode lama. Plus Jakarta Sans (SIL OFL) dan ikon penyedia LobeHub (MIT) dilayani lokal. Lihat berkas lisensi di masing-masing direktori.
