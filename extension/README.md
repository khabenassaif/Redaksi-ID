# Redaksi-ID • Ekstensi Chrome dan Edge 0.9.0

Blok teks di halaman mana pun, klik kanan, lalu pilih **Samarkan data pribadi**, atau tekan **Alt+Shift+S**. Bilah kecil menampilkan versi samarannya.

- **Salin versi samaran** menaruh hasilnya di papan klip.
- **Ganti di sini** mengganti teks langsung di kolom yang bisa diketik, misalnya kolom chat atau email. Ctrl+Z mengembalikannya.
- **Ada yang terlewat?** Klik katanya di bilah untuk ikut disamarkan. Klik kode seperti [NAMA_1] untuk menampilkan aslinya.

## Memasang
Ekstrak ZIP ke folder tetap. Buka chrome://extensions di Chrome atau edge://extensions di Edge pada komputer, aktifkan Mode pengembang, pilih Muat yang belum dipaketkan (Load unpacked), lalu pilih folder yang memuat manifest.json. Pintasan bisa diganti di chrome://extensions/shortcuts. Ekstensi ini belum terbit di toko ekstensi.

## Privasi
- Semua diproses di perangkat. Ekstensi tidak mengirim apa pun ke internet, tidak menyimpan teks, dan tidak melacak.
- Izinnya activeTab, contextMenus, dan scripting. Halaman hanya dibaca saat Anda memanggil bilah, dan Chrome tidak menampilkan peringatan izin saat dipasang.
- Kolom kata sandi tidak dibaca. Teks berisi OTP, PIN, kata sandi, atau kunci akses ditahan.
- Papan klip dapat menyimpan hasil yang disalin. Setelah teks masuk ke sebuah situs, situs itu bisa membacanya.

## Batas
- Deteksi bisa luput dan bisa salah. Periksa hasilnya sebelum mengirim. Nama setelah "dari" atau "dengan" sering lolos jika bukan nama yang umum, dan nama tempat kadang ikut tersamar. Angka ujinya ada di tests/nilai/README.md di repo.
- Paling banyak 8.192 karakter sekali proses. Lampiran, gambar, suara, dan balasan AI tidak diperiksa.
- Halaman milik Chrome, toko ekstensi, dan penampil PDF tidak menerima bilah. Di sana teksnya dibuka di jendela pop-up.
- Hanya untuk komputer.

## Jendela pop-up
Klik ikon Redaksi-ID untuk menulis atau menempel teks. Pilihan Tahan kontak menghentikan teks saat ditemukan email atau nomor HP. Tahan data kesehatan menahan teks saat ditemukan BPJS, nomor rekam medis, atau diagnosis. Jaga konteks dan Perumum detail mengubah beberapa detail seperti usia, semester, institusi, dan lokasi menjadi lebih umum. Masukkan ke chat mengisi kolom kosong di chatgpt.com atau gemini.google.com tanpa menekan tombol kirim.

Coba dengan data fiktif. Kode GPL-2.0-or-later, lihat https://github.com/khabenassaif/Redaksi-ID.
