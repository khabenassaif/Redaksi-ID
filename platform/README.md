# Redaksi-ID 0.10.0 • Kit integrasi

Node.js 22 atau lebih baru. Tanpa dependensi runtime tambahan. Gunakan terminal di folder hasil ekstraksi. Jalankan **node smoke.mjs** untuk pemeriksaan lokal. Semua contoh memakai data buatan. Jangan meletakkan kunci di prompt, kode, URL, tangkapan layar, atau variabel JavaScript yang dikirim ke browser.

## Mulai dari penyaringan lokal

1. Jalankan **node setup.mjs grant redact** pada terminal privat. Simpan ID izin dan token klien yang dicetak sekali. Server hanya menyimpan hash token. Jangan membagikan keluaran terminal atau memasukkannya ke log.
2. Jalankan **node server.mjs**. Alamat bawaan http://127.0.0.1:8787 hanya menerima koneksi loopback. Tutup dengan Ctrl+C. Gunakan RID_PORT untuk mengganti port.
3. Di terminal kedua, masukkan token klien ke RID_CLIENT_TOKEN secara privat. Contoh PowerShell 7 di Windows dan Bash di Linux atau macOS tersedia di bawah.
4. Jalankan contoh klien Node dari terminal kedua. Pengujian rute /v1/redact tidak memerlukan akun penyedia atau koneksi internet.
5. Untuk mencabut izin, jalankan **node setup.mjs revoke ID_IZIN** dengan ID 16 karakter yang ditampilkan saat membuat token. Permintaan baru langsung ditolak.

PowerShell 7
~~~powershell
$env:RID_CLIENT_TOKEN = Read-Host "Token klien" -MaskInput
node client.mjs
Remove-Item Env:RID_CLIENT_TOKEN
~~~

Bash
~~~sh
read -rs -p 'Token klien: ' RID_CLIENT_TOKEN
export RID_CLIENT_TOKEN
node client.mjs
unset RID_CLIENT_TOKEN
~~~

## Profil izin dari web

Buka [Izin agen](https://redaksi-id.windynarwhal128.chatgpt.site/#privasi/agen). Atur kategori yang ditahan di Kebijakan, pilih tujuan dan durasi lalu tekan **Unduh profil JSON**. Simulasi hanya berlaku di tab itu. Berkas memuat versi skema, tujuan, durasi, jumlah penggunaan dan nama kategori yang ditahan. Draf, pemetaan, kunci dan token tidak disertakan.

Simpan izin-redaksi.json di folder kit. Di terminal privat, jalankan perintah berikut satu per satu.

~~~sh
node setup.mjs review izin-redaksi.json
node setup.mjs issue izin-redaksi.json
node setup.mjs list
~~~

Periksa kembali ringkasan saat menjalankan **issue**. Ketik **SETUJU** hanya jika tujuan, waktu dan kategori sesuai. Salin token ke fasilitas penyimpanan rahasia klien tepercaya. Contoh di atas dengan **node client.mjs** memakai tujuan redact dan memuat alamat email sintetis. Jika EMAIL ditahan, gateway menolak contoh ini. Perintah **list** hanya menampilkan metadata izin yang masih aktif. Gunakan **node setup.mjs revoke ID_IZIN** untuk pencabutan.

- Izin dari profil berlaku sekali untuk permintaan pertama yang memenuhi aturan dan tujuan. Siapa pun yang memiliki token dapat memilih isi permintaan tersebut. Persetujuan di web tidak mengikat token ke teks contoh.
- Penghitungan 5, 15 atau 30 menit dimulai saat penerbitan di terminal. Pesan yang ditahan sebelum tindakan tidak memakai izin. Gateway menghapus berkas izin sesaat sebelum memberikan hasil lokal atau memanggil penyedia. Bila penyedia gagal atau balasannya ditahan, buat izin baru.
- Untuk sesi berulang, **node setup.mjs grant redact 5** memberi akses lokal selama lima menit. Durasi bawaan **grant** adalah 15 menit. Sesi ini memakai aturan wajib saja. Gunakan **issue** untuk menerapkan profil khusus.
- Kategori PLAT memerlukan kit yang dibuat bersama plugin 0.6.0 atau setelahnya. Kit yang lebih lama menolak profil dan izin yang memuat PLAT. Perbarui setup dan gateway bersamaan, lalu terbitkan izin baru bila izinnya sudah kedaluwarsa.
- Saat berpindah dari kit 0.3, terbitkan ulang izin klien dan perbarui konfigurasi klien. Berkas izin lama tidak diterima. Format vault penyedia tetap sama. Jangan menjalankan gateway lama dan baru bersamaan.

## Middleware untuk agen atau aplikasi Node

Impor dari folder kit. Hubungkan fungsi penyaringan **sebelum** pesan masuk ke model atau riwayat percakapan. Fungsi protect hanya memberi teks hasil penyaringan kepada fungsi transport yang Anda sediakan dan memeriksa balasannya. Kirimkan hanya properti text pada hasil yang diizinkan.

~~~js
import {screen, protect} from './middleware.mjs';
const draf = screen('Kirim ke uji@example.test');
const jalankan = protect(async teks => 'Saya terima ' + teks, {hold: ['BPJS']});
const hasil = await jalankan('No. RM: 00-01-02');
if (hasil.status !== 'blocked') console.log(hasil.text);
~~~

## Vault dan izin penyedia

Gunakan akun OS tersendiri untuk menjalankan server. Akses ditentukan oleh token klien, bukan oleh instruksi model. Klien dengan izin redact hanya dapat menyaring. Rute /v1/redact memerlukan izin redact. Izin openai atau gemini hanya berlaku untuk penyedia yang sesuai di /v1/chat dan /v1/chat/completions. Panggilan nyata dapat berbiaya.

- Jalankan **node setup.mjs set gemini** atau **node setup.mjs set openai**. Masukkan frasa sandi unik minimal 14 karakter dan kunci API saat diminta. Isian rahasia tidak ditampilkan. Untuk mengganti salinan kunci gunakan **node setup.mjs rotate gemini**. Pencabutan kunci lama harus dilakukan juga di konsol penyedia.
- Setel RID_GEMINI_MODEL atau RID_OPENAI_MODEL ke ID model yang didukung akun Anda. Isi ID saja tanpa awalan models/. Mulai ulang server. Masukkan frasa sandi pada terminal server. Tanpa berkas vault dan ID model yang sesuai, rute penyedia tidak aktif.
- Buat token klien terpisah melalui **node setup.mjs grant gemini** atau **node setup.mjs grant openai**. Pilih izin terkecil per aplikasi. Dengan token sesuai, **node client.mjs gemini** atau **node client.mjs openai** mengirim satu pesan contoh yang disaring ke penyedia.
- Folder konfigurasi default adalah .redaksi-id di direktori pengguna. RID_HOME dapat menunjuk ke folder privat tersendiri. Berkas .vault memakai scrypt dan AES-256-GCM. Frasa sandi tidak disimpan oleh program. Untuk layanan tanpa terminal, pasang rahasia terpisah lalu setel RID_GEMINI_PASS_FILE atau RID_OPENAI_PASS_FILE ke jalur berkas frasa sandi, di luar folder vault. Batasi izin OS, terutama ACL Windows. Jangan memberikan agen akses ke shell, folder vault, berkas rahasia atau lingkungan proses server. Jangan simpan token klien bersama kode.
- Nilai asli kunci tersedia di memori proses server saat pemanggilan penyedia. Lindungi host, log proses, dan cadangan. Untuk tim atau skala produksi gunakan pengelola rahasia terkelola serta kontrol akses per pengguna.

## MCP melalui stdio

Salin entri mcp.example.json ke konfigurasi klien MCP yang mendukung proses lokal. Ganti args dengan jalur absolut menuju mcp.mjs, misalnya C:/Tools/redaksi-kit/mcp.mjs. Gunakan jalur node absolut bila klien tidak menemukannya. Mulai ulang klien. Jika tersedia, aktifkan permintaan persetujuan setiap kali alat digunakan.

Secara bawaan hanya **redact_text** tersedia. Masukan berupa objek dengan satu field text. Alat ini bekerja offline. Jika model sudah membaca data mentah sebelum memanggil alat, penyaringan tidak bisa membatalkan paparan itu. Gunakan ekstensi atau middleware di depan model bila perlu.

Untuk mengaktifkan **send_protected**, jalankan server loopback terlebih dahulu. Masukkan RID_MCP_TOKEN melalui fasilitas rahasia klien dan setel RID_MCP_REF ke gemini atau openai. Gunakan token klien dengan izin tepat dan port yang sama. Jangan masukkan kunci penyedia ke proses MCP. Alat hanya mengirim ke 127.0.0.1 dan tidak menyediakan akses ke kunci, URL bebas, pengubahan izin, atau shell. Mengaktifkan alat memberi izin panggilan ke penyedia. Terapkan persetujuan di host agen bila diperlukan.

## API gateway untuk backend website

Gunakan backend yang Anda kendalikan. Jangan pasang token klien di JavaScript publik. Setiap POST memerlukan header Authorization berisi Bearer diikuti spasi dan token klien serta Content-Type application/json. Permintaan browser dengan Origin, Sec-Fetch-Site atau Cookie ditolak. Semua rute bersifat non-streaming.

| Rute | Contoh badan JSON | Fungsi |
|---|---|---|
| POST /v1/redact | {"text":"Nama: Sari Contoh"} | Mengembalikan status, text, count, types tanpa menghubungi penyedia |
| POST /v1/chat | {"ref":"gemini","text":"Halo"} | Saring, panggil satu penyedia, periksa jawaban |
| POST /v1/chat/completions | {"model":"openai","messages":[{"role":"user","content":"Halo"}],"stream":false} | Subset format OpenAI untuk satu pesan teks |
| GET /healthz | Tanpa badan atau token | Status proses saja |

Proxy lokal adalah proxy aplikasi dengan tujuan tetap. Arahkan base URL aplikasi kompatibel ke http://127.0.0.1:8787/v1, gunakan token klien sebagai kredensial dan alias penyedia sebagai model. Klien yang mewajibkan riwayat, system prompt, pengaturan sampling, tool calls, streaming, audio, gambar atau daftar model belum kompatibel. Program tidak menyadap lalu lintas perangkat.

Untuk mengaktifkan HTTPS, setel RID_HOST ke nilai host dan port persis seperti yang diterima, misalnya api.example.test:8443. Setel RID_TLS_KEY dan RID_TLS_CERT ke jalur kunci TLS privat dan rantai sertifikat yang sah. Jalankan **node server.mjs --https**. Mode ini mendengarkan semua antarmuka pada port 8443 atau RID_PORT. Batasi jaringan dan gunakan firewall. Jangan membuka listener loopback melalui publikasi port atau proksi tanpa TLS. Dockerfile opsional menggunakan mode HTTPS, pengguna non-root dan RID_HOME=/var/lib/redaksi. Pasang folder RID_HOME privat dengan pemilik yang sesuai dengan pengguna proses. Agar izin sekali pakai berfungsi, proses perlu hak menghapus berkas izin. Jika folder hanya dapat dibaca, permintaan sekali pakai ditolak. Pasang sertifikat, kunci TLS dan frasa sandi secara terpisah dengan akses hanya baca.

Rute chat memeriksa teks masuk dan balasan, tidak mengembalikan token ke data asli, tidak meneruskan header klien ke AI, dan tidak menyimpan isi percakapan. Hanya teks yang lolos penyaringan dikirim ke penyedia. Hasil unmatched berarti pola tidak ditemukan. Data bebas tanpa label, kode tersamar, atau format yang tidak didukung bisa luput. Tetap tinjau isi dan tampilkan respons sebagai teks, jangan mengeksekusi HTML atau perintah model. Pembatasan awal per proses adalah 30 permintaan per token per menit, 120 per alamat per menit, enam panggilan penyedia bersamaan. Untuk banyak instans tambahkan kuota terpusat dan audit metadata tersanitasi.

Status 400 menandai bentuk yang tidak didukung, 401 token tidak valid, 403 izin tidak sesuai, 413 atau 415 ukuran atau format tidak sesuai, 422 pesan atau balasan ditahan, 429 kuota, 502 gangguan penyedia, dan 503 penyedia belum dikonfigurasi. Batas teks adalah 8.192 unit UTF-16.

Kode GPL-2.0-or-later. Sumber https://github.com/khabenassaif/Redaksi-ID. Dokumentasi MCP https://modelcontextprotocol.io/specification/2025-11-25 dan keamanan API https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html.

## Konteks lokal di middleware v0.7

Modul middleware.mjs juga mengekspor inspectContext dan createSession. Untuk memeriksa teks secara lokal, gunakan inspectContext(teks, {semantic:true, hold:['BPJS']}). Tinjau text, details dan generalized sebelum menggunakan hasilnya. Keluaran dapat mengandung informasi pribadi yang tidak terdeteksi. Hentikan pengiriman pada status blocked.

Buat satu objek createSession() per percakapan. Jalankan preview(teks, opsi). Jika pengguna menyetujui hasil terbaru, jalankan commit(hasil) untuk memperbarui gabungan jenis petunjuk dalam memori, lalu gunakan hasil.text sesuai persetujuan pengguna. Hasil lama, hasil yang ditahan, dan hasil dari sesi lain ditolak. Panggil reset() ketika sesi berakhir. Pemeriksaan kedaluwarsa dilakukan saat pemanggilan berikutnya setelah 15 menit dari commit terakhir. Pemilik aplikasi dapat menjadwalkan reset lebih awal. Selalu periksa ulang izin agen di gateway. Persetujuan meninjau teks tidak memberi hak akses penyedia. Rute HTTP dan alat MCP tetap bekerja per pesan, tanpa riwayat otomatis.

## Jaga konteks v0.8

Setel RID_ADAPTIVE=1 pada proses gateway atau MCP untuk mengaktifkan penyaringan adaptif. Nilai bawaan 0. Gateway memeriksa larangan akun lebih dulu. Di MCP opsi ini mengatur redact_text lokal. Untuk send_protected, aktifkan opsi pada gateway agar penanda tetap diperiksa terhadap aturan akun. Opsi ini tidak mengubah kebijakan retensi penyedia. Hanya gunakan data sintetis saat menguji.

Di Node, gunakan inspectContext(teks,{adaptive:true}) atau protect(transport,{adaptive:true,hold:['EMAIL']}). Semester dapat tetap spesifik untuk kuliah. Gunakan keep:[] untuk memperumum semua petunjuk yang dikenali. createSession().preview menerapkan batas gabungan petunjuk setelah commit. Gateway dan MCP tidak melacak sesi percakapan. Fungsi prepareLocalReply hanya untuk tampilan lokal pengguna, jangan diekspos sebagai alat agen, disimpan di log atau diteruskan ke model.
