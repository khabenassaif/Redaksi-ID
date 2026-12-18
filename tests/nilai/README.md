# Nilai: cara menghitung

Skor = jumlah uji yang lulus ÷ 100 × 10. Target 9,8 berarti paling banyak 2 uji gagal.
Daftar ini di-commit sebelum kodenya ditulis. Soal tidak diubah setelah melihat hasil, kecuali soalnya sendiri salah, dan itu dicatat di bawah.

Batas penilaian ini: soal dan kode dibuat oleh pihak yang sama (Claude), jadi skor ini bukan penilaian pengguna atau penguji luar.

## A. Nama dalam kalimat (60 uji)
`nama.json`: 36 kalimat berisi nama dan 24 kalimat jebakan tanpa nama. Lulus hanya jika seluruh hasil sama persis.
Penyetelan aturan memakai `tests/people.json`, bukan berkas ini.

## B. Bilah di Chrome sungguhan (40 uji)
1. Klik kanan pada teks yang diblok menampilkan menu, dan memilihnya memunculkan bilah (mouse dan menu asli).
2. Pintasan keyboard memunculkan bilah.
3. Tidak ada peringatan izin saat dipasang.
4. Izin hanya activeTab, contextMenus, scripting, tanpa izin situs.
5. Tidak ada permintaan jaringan dari ekstensi.
6. Halaman tidak disentuh sebelum pengguna meminta.
7. Teks biasa di halaman: hasil samaran benar, tanpa tombol Ganti.
8. Textarea: Ganti di sini mengganti teks.
9. Textarea: Ctrl+Z mengembalikan teks asli.
10. Input satu baris: Ganti di sini bekerja.
11. Kolom contenteditable: Ganti di sini bekerja, teks lain tetap.
12. Hanya bagian yang diblok yang diganti.
13. Halaman menerima kejadian input, jadi aplikasi seperti React ikut berubah.
14. Salin versi aman menaruh hasil samaran di papan klip, tanpa data asli.
15. Menyalin juga bekerja di halaman http.
16. Halaman dengan CSP ketat: bilah muncul dengan gaya yang benar.
17. Kontras teks minimal 4,5 pada tema terang dan gelap.
18. Muat di jendela selebar 320 px.
19. Teks di dasar layar: bilah tetap terlihat utuh.
20. Teks di tepi kanan: bilah tetap terlihat utuh.
21. CSS halaman yang agresif tidak merusak bilah.
22. Esc menutup bilah dan fokus kembali ke tempat semula.
23. Tombol tutup bekerja.
24. Semua tombol bisa dipakai hanya dengan keyboard.
25. Pembaca layar mendapat nama dialog dan pengumuman hasil.
26. Tanpa temuan: dikatakan apa adanya, tanpa menyebut teksnya aman.
27. OTP, PIN, atau kata sandi: ditahan, tanpa Salin dan Ganti.
28. Teks terlalu panjang: alasannya disebut.
29. Tanpa teks yang diblok: pengguna diberi tahu apa yang harus dilakukan.
30. Klik kata yang terlewat untuk ikut menyamarkannya.
31. Klik kode untuk menampilkan lagi kata aslinya.
32. Baris baru dalam teks tetap ada.
33. Teks di dalam iframe satu situs bisa disamarkan.
34. Halaman yang dikunci Chrome: ada penjelasan, tanpa galat.
35. Dipanggil dua kali: hanya ada satu bilah.
36. Teks berubah sebelum Ganti ditekan: tidak ada yang salah timpa.
37. Kolom kata sandi tidak dibaca.
38. Skrip halaman tidak bisa menekan tombol atau membuka isi bilah.
39. Semua tulisan berbahasa Indonesia.
40. Bilah muncul kurang dari 500 ms untuk teks 8.000 karakter.

## Catatan perubahan soal
- Nomor 11 diperketat. Dua paragraf di editor seperti ProseMirror (dipakai ChatGPT) dan Quill (dipakai Gemini) mendapat baris kosong tambahan setelah diganti, dan 40 uji awal tidak menangkapnya. Sekarang ikut diuji.
- Nomor 24: skrip ujinya diperbaiki supaya murni memakai keyboard. Kriterianya tetap.

- Popup ekstensi tidak termasuk 40 uji ini. Petunjuk baru sempat mendorong tombol "Masukkan ke chat" ke bawah batas 600 px, dan itu baru terlihat dari gambar. Pilihan yang jarang dipakai sekarang dilipat.
- Putaran pertama aturan nama lulus 60/60, tetapi tes lama menangkap salah samar pada label seperti "Nomor Induk Mahasiswa: ...". Kalimat sejenis masuk ke `tests/people.json`.

- Ulasan CodeRabbit menemukan cacat yang tidak tertangkap 40 uji ini. Yang terberat: bila kata yang sama muncul dua kali di teks berformat, "Ganti di sini" bisa mengganti kata yang salah. Semua temuan dibuktikan dulu dengan uji yang gagal, lalu diperbaiki. Ujinya bernomor 41 sampai 50 di `bilah.py` dan tidak dihitung dalam skor.

## Hasil 17 Desember 2026
| Bagian | Lulus |
|---|---|
| A. Nama dalam kalimat | 60/60 (sebelum perubahan: 37/60) |
| B. Bilah di Chrome | 40/40 |
| Skor | 10 dari 10 |

Uji tambahan dari ulasan, di luar skor: 10/10.

Skor itu memakai soal buatan sendiri. Ukuran yang lebih keras memakai data berlabel dari pihak lain (NERGrit lewat IndoNLU, tidak disertakan di sini):

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| 855 nama orang dalam pola perkenalan ("Saya ... mau pesan") | 24,9% tersamar | 98,7% |
| Nama sebelum NIM atau HP, dan di bawah salam penutup | 0% | 98,7% |
| Nama setelah "untuk", "buat", "milik" | 0% | 98,1% |
| Nama setelah "dari" dan "dengan" | 0% | 23,5% |
| 1.308 tempat dan organisasi setelah "untuk", "buat", "milik" dibiarkan terbaca | 100% | 76,2% |
| Teks berita yang belum pernah dipakai (209 kalimat): salah samar | 11 | 12 |
| Teks berita yang sama: nama orang yang tersamar, dari 207 | 13 | 18 |

Artinya, nama setelah "dari" atau "dengan" sering lolos jika bukan nama yang umum, dan sekitar seperempat nama tempat atau organisasi ikut tersamar setelah "untuk". Keduanya bisa diperbaiki dengan satu klik di bilah.

## C. Memori obrolan, 18 Desember 2026 (ekstensi 0.10.0, plugin 0.7.2)
Pertanyaannya: setelah data disamarkan, apakah AI masih menerima info yang dibutuhkan tugas, dan apakah obrolan tetap nyambung?
`tugas.json` berisi 20 tugas sehari-hari dengan data fiktif. Daftar ini di-commit sebelum kodenya ditulis. `tugas.mjs` menjalankan tiap tugas dengan cara lama (tiap pesan berdiri sendiri, tanpa keterangan) dan dengan memori obrolan. Skrip ini memeriksa apa yang diterima AI dan apa yang dibaca pengguna. Ia tidak bertanya ke layanan AI, jadi tidak menilai mutu jawaban.

| Ukuran | Sebelum (main, 0.9.0) | Sesudah |
|---|---|---|
| Tidak ada data rahasia yang sampai ke AI | 11 dari 19 | 19 dari 19 |
| Orang atau nomor yang sama tetap satu penanda | 3 dari 9 | 9 dari 9 |
| Info yang dibutuhkan tugas sampai ke AI | 6 dari 13 | 13 dari 13 |
| Balasan AI terbaca dengan data asli | 2 dari 19 | 19 dari 19 |
| Tugas lulus semua ukuran | 1 dari 20 | 20 dari 20 |

Yang membuat angka itu naik:
- Ukuran ini menemukan cacat lama di luar memori. Untuk nama, alamat, dan diagnosis berlabel, penanda menelan sisa pesan, sehingga "Kirim paket ke alamat: Jl. Melati No. 5, Kota Bandung. Kira-kira berapa hari dari Jakarta?" sampai ke AI tanpa pertanyaannya. Sekarang nilai berlabel berhenti di akhir kalimat atau di label berikutnya. Ini mengubah aturan bersama, jadi plugin WordPress naik ke 0.7.2.
- Nama kedua dalam daftar ("Rani Biru dan Tono Hartono"), nama setelah "adik saya," dan label seperti "Nama anak:" sekarang dikenali.
- Memori obrolan menjaga penanda tetap sama, menyamarkan lagi nama yang pernah dikirim, dan menerjemahkan balik balasan.
- Keterangan umur, kota, dan jenis kelamin (untuk bahasa Inggris) memberi tahu AI apa yang ia perlukan.

Data pihak ketiga untuk aturan daftar nama (1 nama sebelum "dan" atau "serta", 3 pola kalimat):

| Ukuran | main | Sesudah |
|---|---|---|
| 855 nama orang setelah "dan"/"serta" tersamar | 0% | 98,4% |
| 1.308 tempat dan organisasi di posisi itu dibiarkan terbaca | 100% | 75,5% |

Pola lama di data pihak ketiga tidak berubah, dan di teks berita ada satu nama orang lagi yang tertangkap (18 menjadi 19 dari 207, salah samar tetap 12).

Uji di Chrome sungguhan nomor 51 sampai 58 menguji memori (penanda tetap, balasan terbaca tanpa terbaca halaman, Lupakan, tab ditutup, memori sesi dengan pengingat 30 menit, keterangan yang bisa dihapus, hasil yang disalin, kata yang disamarkan dengan klik). Hasil: 58/58, tiga editor sungguhan 6/6. Perubahan pada uji lama:
- Nomor 4 mencatat daftar izin. Fitur ini menambah alarms dan storage, jadi daftarnya diperbarui. Nomor 3 tetap memastikan pemasangan tanpa peringatan.
- Tiap skenario sekarang mulai dengan memori kosong. Nomor 11 membuka tiga halaman di tab dan situs yang sama, dan memori menganggapnya satu obrolan, sehingga nama di halaman ketiga menjadi [NAMA_2]. Itu perilaku yang dimaksud. Yang diuji nomor 11 adalah editor, bukan penomoran.
