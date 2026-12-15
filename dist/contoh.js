'use strict';
// Only these fixed lessons travel between pages. Never put a draft in the URL.
const contohPanduan = Object.freeze({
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
