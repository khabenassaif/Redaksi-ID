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
Belum ada.
