# Redaksi-ID • Ekstensi Chrome dan Edge 0.10.0

Blok teks di halaman mana pun, klik kanan, lalu pilih **Samarkan data pribadi**, atau tekan **Alt+Shift+S**. Bilah kecil menampilkan versi samarannya.

- **Salin versi samaran** menaruh hasilnya di papan klip.
- **Ganti di sini** mengganti teks langsung di kolom yang bisa diketik, misalnya kolom chat atau email. Ctrl+Z mengembalikannya.
- **Ada yang terlewat?** Klik katanya di bilah untuk ikut disamarkan. Klik kode seperti [NAMA_1] untuk menampilkan aslinya.

## Obrolan yang nyambung
Setelah Anda menyalin atau mengganti teks, Redaksi-ID mengingat penanda yang dipakai di tab dan situs itu selama obrolan berlangsung.
- **Penanda tetap.** Siti Rahma tetap [NAMA_2] di pesan berikutnya, juga di kalimat yang biasanya lolos dari pemeriksaan, seperti "Siti Rahma sudah sembuh". Nomor yang ditulis dengan cara lain, seperti 081234567890 dan 0812-3456-7890, tetap satu penanda.
- **Balasan terbaca.** Blok balasan AI yang berisi penanda, lalu klik kanan dan pilih Samarkan data pribadi, atau tekan Alt+Shift+S. Bilah menampilkan data aslinya, dan **Salin versi asli** menyalinnya. Data asli tidak ditulis ke halaman, dan teks di bilah tidak bisa diblok.
- **Keterangan untuk AI.** Tanggal lahir diberi keterangan umur, misalnya [LAHIR_1] (umur 19 tahun). Alamat diberi nama kota, misalnya [ALAMAT_1] (di Bandung). Untuk teks berbahasa Inggris atau permintaan terjemahan ke bahasa Inggris, nama diberi keterangan perempuan atau laki-laki bila sebutan seperti Bu atau Pak, ingatan dari pesan sebelumnya, atau daftar nama depan yang umum menunjukkannya. Keterangan tampil di bilah, dan satu klik menghapusnya.
- **Lupa sendiri.** Ingatan terhapus setelah 30 menit tidak dipakai, saat tab ditutup, saat browser ditutup, atau saat Anda klik **Lupakan data obrolan ini** di bilah atau **Lupakan obrolan di tab ini** di jendela pop-up.

## Memasang
Ekstrak ZIP ke folder tetap. Buka chrome://extensions di Chrome atau edge://extensions di Edge pada komputer, aktifkan Mode pengembang, pilih Muat yang belum dipaketkan (Load unpacked), lalu pilih folder yang memuat manifest.json. Pintasan bisa diganti di chrome://extensions/shortcuts. Ekstensi ini belum terbit di toko ekstensi.

## Privasi
- Semua diproses di perangkat. Ekstensi tidak mengirim apa pun ke internet dan tidak melacak.
- Yang diingat hanya pasangan penanda dan data asli dari teks yang Anda salin atau ganti, paling banyak 200 pasangan per tab dan situs. Ingatan itu ada di memori sesi browser: tidak ditulis ke disk, tidak terbaca skrip halaman, dan hilang dengan cara yang disebut di atas. Pesan utuh tidak disimpan.
- Izinnya activeTab, alarms, contextMenus, scripting, dan storage. Halaman hanya dibaca saat Anda memanggil bilah, dan Chrome tidak menampilkan peringatan izin saat dipasang.
- Kolom kata sandi tidak dibaca. Teks berisi OTP, PIN, kata sandi, atau kunci akses ditahan.
- Papan klip dapat menyimpan hasil yang disalin. Setelah teks masuk ke sebuah situs, situs itu bisa membacanya.

## Batas
- Deteksi bisa luput dan bisa salah. Periksa hasilnya sebelum mengirim. Nama setelah "dari" atau "dengan" sering lolos jika bukan nama yang umum, dan nama tempat kadang ikut tersamar. Angka ujinya ada di tests/nilai/README.md di repo.
- Paling banyak 8.192 karakter sekali proses. Lampiran, gambar, dan suara tidak diperiksa. Balasan AI hanya diterjemahkan balik dari penanda; isinya tidak diperiksa.
- Situs AI tetap bisa menyimpan percakapan, tetapi yang ia terima hanya penanda dan keterangan. Data yang luput dari pemeriksaan tetap terkirim apa adanya.
- Ingatan hanya berlaku di satu tab dan satu situs. Jendela pop-up tidak memakainya.
- Keterangan kota hanya untuk 98 kota dan untuk tulisan "Kota" atau "Kabupaten". Keterangan perempuan atau laki-laki dari daftar nama bisa keliru. Hapus bila tidak tepat.
- Halaman milik Chrome, toko ekstensi, dan penampil PDF tidak menerima bilah. Di sana teksnya dibuka di jendela pop-up.
- Hanya untuk komputer.

## Jendela pop-up
Klik ikon Redaksi-ID untuk menulis atau menempel teks. Pilihan Tahan kontak menghentikan teks saat ditemukan email atau nomor HP. Tahan data kesehatan menahan teks saat ditemukan BPJS, nomor rekam medis, atau diagnosis. Jaga konteks dan Perumum detail mengubah beberapa detail seperti usia, semester, institusi, dan lokasi menjadi lebih umum. Masukkan ke chat mengisi kolom kosong di chatgpt.com atau gemini.google.com tanpa menekan tombol kirim.

Coba dengan data fiktif. Kode GPL-2.0-or-later, lihat https://github.com/khabenassaif/Redaksi-ID.
