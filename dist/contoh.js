'use strict';
// Only these fixed lessons travel between pages. Never put a draft in the URL.
const contohPanduan = Object.freeze({
  skripsi: {
    text:'Saya mahasiswa semester 7 berusia 22 tahun di Universitas Contoh. Tenggat saya 3 hari lagi. Bantu susun jadwal skripsi. Email saya rani@example.test.',
    adaptive:true,
    hint:'Cek apakah semester 7 dan tenggat 3 hari masih ada. Matikan pilihan Semester di bawah hasil untuk melihat bedanya.'
  },
  surat: {
    text:'Panggil saya Rani Kuning. Tulis surat izin bimbingan hari Kamis dan cantumkan nama saya.',
    adaptive:true,
    hint:'Centang “Tampilkan lagi nama saya” di bawah hasil. Periksa draf, centang persetujuan, lalu pilih Coba balasan contoh.'
  },
  alur: {
    text:'Ingatkan saya hari Kamis. Email saya rani@example.test.',
    hint:'Alamat email diganti dengan [EMAIL_1]. Periksa apakah hari Kamis masih tertulis, lalu centang kotak pemeriksaan untuk menyalin hasil.'
  },
  kontak: {
    text:'Panggil saya Rani Kuning. Buatkan pengingat bimbingan hari Kamis. Email saya rani@example.test.',
    values:['Rani Kuning','rani@example.test'],
    reason:'Angka 1 menandai nama dan email pertama dalam pesan. Hari Kamis tetap terbaca, jadi AI masih tahu kapan Anda perlu diingatkan.',
    hint:'Cari [NAMA_1] dan [EMAIL_1] di hasil. Pastikan hari Kamis masih tertulis. Coba ubah harinya di draf asli.'
  },
  kampus: {
    text:'Saya berusia 22 tahun dan kuliah di Universitas Contoh. Bantu buat jadwal belajar.',
    values:['22 tahun','Universitas Contoh'],
    semantic:true,
    reason:'Usia berubah menjadi rentang dan nama kampus diganti dengan jenis institusinya. Matikan “Perumum detail” untuk melihat informasi yang tadinya masih terbaca.',
    hint:'Coba matikan lalu aktifkan Perumum detail. Bandingkan usia dan nama kampus di hasil. Pastikan permintaan membuat jadwal tetap jelas.'
  },
  tahan: {
    text:'Buat undangan kelas memasak hari Sabtu. Pendaftaran lewat kelas@example.test.',
    values:['kelas@example.test'],
    policy:'contact',
    reason:'Aturan “Tahan kontak” menghentikan seluruh pesan saat menemukan email atau nomor HP. Di Ruang tulis, hapus kalimat kedua agar hasil bisa diperiksa.',
    hint:'Aturan Tahan kontak menemukan email. Hapus kalimat “Pendaftaran lewat kelas@example.test.” dari draf asli. Hasil akan muncul kembali.'
  }
});
