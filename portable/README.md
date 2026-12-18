# Redaksi-ID SDK 0.10.0

Saring satu pesan teks di website, aplikasi JavaScript atau program Python. Gunakan contoh fiktif untuk mencoba. Paket bekerja tanpa WordPress, akun, API key, jaringan eksternal atau instalasi npm. Tidak ada permintaan AI bawaan.

## Website biasa, React atau Vue

Salin redaksi.mjs ke aplikasi. Impor fungsi di modul JavaScript pada halaman yang Anda kelola. Panggil saat draf sudah lengkap, sebelum teks masuk ke riwayat, analitik, log atau klien AI. Tampilkan hasil sebagai teks dan minta pengguna meninjaunya. Gunakan hanya hasil terbaru setelah persetujuan. Kesalahan harus menghentikan pengiriman.

~~~js
import {screen, screenReply} from './redaksi.mjs';
const hasil = screen('Tolong hubungi uji@example.test', ['BPJS', 'RM']);
if (hasil.status === 'blocked') throw Error('Pesan ditahan');
document.querySelector('output').textContent = hasil.text;
~~~

Contoh siap jalan tersedia di contoh.html. Di folder hasil ekstraksi, jalankan perintah berikut. Buka http://127.0.0.1:8000/contoh.html dan hentikan server dengan Ctrl+C. Gunakan folder terpisah tanpa berkas pribadi. Browser umumnya membatasi impor modul pada file lokal.

~~~sh
python -m http.server 8000 --bind 127.0.0.1
~~~

Formulir contoh tidak mengirim apa pun. Skrip lain yang sudah terpasang di situs dapat membaca teks asli. Jangan memasang perekam sesi di kolom sensitif. Ulangi validasi dan penyaringan pada backend tempat Anda menetapkan kebijakan. Jangan memercayai keputusan browser sebagai otorisasi. Gunakan kit gateway untuk izin klien, MCP dan penyimpanan kunci.

## Node.js dan aplikasi lain

Node.js 22+ dapat langsung mengimpor redaksi.mjs. Gunakan protect bila aplikasi sudah memiliki fungsi untuk mengirim teks. Tahan kegagalan, jangan mencoba ulang dengan draf asli.

~~~js
import {protect} from './redaksi.mjs';
const kirim = protect(async tersaring => 'Diterima ' + tersaring, {hold:['BPJS']});
const hasil = await kirim('Email uji@example.test');
if (hasil.status !== 'blocked') console.log(hasil.text);
~~~

Aplikasi lain dapat menjalankan CLI melalui stdin UTF-8. Satu proses membaca satu pesan dan mengeluarkan satu objek JSON. Gunakan --reply untuk memeriksa balasan, --hold=EMAIL,HP untuk menahan kategori tertentu. Kode keluar 0 berarti ada hasil untuk diperiksa, 2 berarti pesan ditahan, 1 berarti ada kesalahan. Jangan lewatkan teks sebagai argumen perintah. Contoh berikut memakai berkas fiktif.

~~~sh
node redaksi-cli.mjs --hold=BPJS,RM < contoh.txt
~~~

## Python 3.9+

Letakkan redaksi.py, redaksi-cli.mjs dan redaksi.mjs dalam satu folder. Pastikan Node.js 22+ tersedia di PATH. Adapter menjalankan proses Node lokal untuk tiap panggilan. Cocok untuk percobaan kecil. Untuk beban tinggi gunakan layanan gateway.

~~~python
from redaksi import saring
hasil = saring('Kirim ke uji@example.test', tahan=['RM'])
if hasil['status'] != 'blocked':
    print(hasil['text'])
~~~

## Batas penyaringan

- Keluaran berisi status, text, count dan types. Nilai asli dari temuan tidak disertakan sebagai peta pemulihan. Status masked berarti ada penyamaran, unmatched berarti belum ada pola terdeteksi, blocked berarti hentikan alur. Pada blocked, text kosong. Nama dan format bebas masih dapat luput.
- Gunakan screenReply atau balasan=True untuk teks jawaban model. Jangan menjalankan jawaban sebagai kode, HTML atau perintah. Lampiran, aliran token parsial, percakapan bertingkat dan objek JSON tidak didukung. Panjang maksimum adalah 8.192 unit UTF-16.
- Kategori untuk ditahan meliputi EMAIL, HP, NIK, KARTU, NPWP, KK, PASPOR, SIM, PLAT, NIM, NISN, NAMA, LAHIR, ALAMAT, REKENING, VA, BPJS, RM, DIAGNOSIS, PERANGKAT dan RUJUKAN. Pola kredensial dan instruksi berisiko tertentu ditahan secara bawaan.
- Sumber https://github.com/khabenassaif/Redaksi-ID. Kode GPL-2.0-or-later. Sertakan wilayah-LICENSE.txt saat mendistribusikan kembali paket.

## Konteks percakapan di JavaScript

Fungsi inspectContext memeriksa satu pesan. Buat satu sesi per orang dan percakapan dengan createSession. Terapkan kebijakan hold saat meninjau setiap pesan. Setelah pengguna menyetujui hasil yang benar-benar akan dipakai, panggil commit dengan objek pratinjau terakhir yang sama.

~~~js
import {createSession} from './redaksi.mjs';
const sesi = createSession();
const cek = sesi.preview('Saya mahasiswa semester 7.', {semantic:true, hold:['BPJS']});
if (cek.status !== 'blocked') {
  console.log(cek.text, cek.combined, cek.warning);
  // Di aplikasi, tunggu persetujuan sebelum mencatat atau meneruskan hasil.
  // sesi.commit(cek);
}
// Ketika berganti percakapan, panggil sesi.reset().
~~~

Properti details berisi jenis petunjuk spesifik di hasil saat ini. generalized mencatat kategori yang diperumum. prior memuat kategori sebelumnya. combined adalah gabungan kategori dan warning bernilai benar mulai tiga jenis. Ukuran ini tidak mengestimasi probabilitas. Aturan hanya mencakup beberapa pola usia, semester, institusi, lokasi dan jabatan. Masukan bebas, inisial, huruf kecil dan bahasa campuran bisa terlewat. Rentang perkiraan masih dapat mengungkap sebagian konteks. Jangan pulihkan data asli dari token.

Sesi SDK tersimpan di memori. Panggilan state, preview dan commit memeriksa kedaluwarsa 15 menit sejak commit terakhir. Untuk penghapusan tepat waktu saat aplikasi menganggur, jadwalkan reset sendiri. Sesi tidak mengirim pesan. Jangan menghubungkan sesi dari pengguna yang berbeda. Jangan mencatat atau menyimpan objek hasil karena masih memuat teks.

Untuk satu draf di Python gunakan saring(teks, semantik=True). Untuk CLI gunakan --semantic. Opsi ini tidak digabungkan dengan pemeriksaan balasan. Python dan CLI tidak menyimpan jejak percakapan. count hanya menghitung penanda data, bukan jumlah detail yang diperumum.

## Jaga konteks

Gunakan saring(teks, adaptif=True) di Python, --adaptive di CLI, atau inspectContext(teks,{adaptive:true}) di JavaScript. Gunakan satu mode per panggilan. Aturan tahan tetap berlaku. Semester dapat tetap terbaca dalam tugas kuliah. Usia dan institusi yang dikenali diperumum. Jangan menyamakan penyaringan ini dengan jaminan anonimitas.

Di JavaScript, prepareLocalReply(teks,{adaptive:true}) mengembalikan null atau objek lokal untuk satu nama yang dikenali. Setelah diperiksa, hanya prompt yang boleh disalin. restore(balasan) mengembalikan teks untuk layar lokal atau null bila penanda tidak cocok. Batas lima menit dan satu pemulihan. Panggil clear() jika draf berubah atau pengguna menutup sesi. Jangan mengirim, menyimpan atau mencatat hasil pemulihan.
