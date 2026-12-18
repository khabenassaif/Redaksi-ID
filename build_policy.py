"""Compile shared, bounded patterns for PCRE2 and JavaScript. No network or user data."""
import json
from pathlib import Path
root = Path(__file__).resolve().parent
base = ['HP','EMAIL','NIK','NPWP','KARTU']
number = r'(?:(?:no(?:mor)?\.?|number)[ _-]*)?'
between = r"""(?![a-z0-9_])["']?(?:[ \t]+(?:saya|anda|adalah|is)){0,2}[ \t]*(?:[:=#-][ \t]*)?["']?"""
assignment = r"""(?![a-z0-9_])["']?(?:[ \t]+(?:saya|anda|pasien))?[ \t]*(?:[:=]|adalah\b|is\b)[ \t]*["']?"""
personal = r"""(?:%s|[ \t]+(?:saya|anda)[ \t]+(?=[a-z0-9]))"""%assignment
def digits(lo,hi):
    return rf'[0-9](?:[ .-]?[0-9]){{{lo-1},{hi-1}}}(?![0-9])'
# Free-text values are completed below, once every label is known.
TEXT = '\x00text\x00'
text = TEXT
banks = r'(?:bca|bri|bni|bsi|btn|btpn|mandiri|cimb(?:[ _-]+niaga)?|permata|danamon|ocbc(?:[ _-]+nisp)?|panin|maybank|muamalat|jago|seabank|jenius|bjb|bank[ \t]+[a-z]{3,15})'
rules = {
 'KK': (number+r'(?:kk|kartu[ _-]+keluarga)',digits(16,16)),
 'PASPOR': (number+r'(?:paspor|passport(?:[ _-]+number)?)',r'[a-z]{1,2}[ -]?[0-9]{6,8}(?![a-z0-9])'),
 'SIM': (number+r'sim(?:[ \t]+[abc])?',digits(12,16)),
 'NISN': (r'(?:nisn|nomor[ _-]+induk[ _-]+siswa[ _-]+nasional)',digits(10,10)),
 'NIM': (r'(?:nim|nomor[ _-]+induk[ _-]+mahasiswa|student[ _-]+id)',r'(?=[a-z0-9./-]{5,32}(?![a-z0-9]))(?=[a-z./-]*[0-9])[a-z0-9](?:[./-]?[a-z0-9]){4,23}(?![a-z0-9])'),
 'LAHIR': (r'(?:t(?:anggal|gl\.?)[ _-]*lahir|date[ _-]*of[ _-]*birth|dob)',r'(?:[0-9]{4}[./-][0-9]{1,2}[./-][0-9]{1,2}|[0-9]{1,2}(?:[./-][0-9]{1,2}[./-]|[ \t]+[a-z]{3,12}[ \t]+)[0-9]{2,4}|[0-9]{8})(?![0-9])'),
 'REKENING': (number+r'(?:rekening(?:[ _-]+bank)?|rek\.?|bank[ _-]+account(?:[ _-]+number)?|account[ _-]+number)',digits(8,20)),
 # A bank name is a weaker cue than a label: "Saldo BCA 10.000.000" is an amount. The exclusion checks the whole value.
 'REKENING_BANK': (number+banks,r'(?![0-9]{1,3}(?:\.[0-9]{3})+(?![0-9]|\.[0-9]))'+digits(8,20)),
 'VA': (number+r'(?:va|virtual[ _-]+account|akun[ _-]+virtual)',digits(8,24)),
 'BPJS': (number+r'(?:bpjs(?:[ _-]+(?:kesehatan|ketenagakerjaan))?|jkn|kis)(?:[ _-]+(?:no\.?|nomor))?',digits(10,13)),
 'RM': (number+r'(?:rm|rekam[ _-]+medi[ks]|mrn|medical[ _-]+record(?:[ _-]+number)?)',r'(?:[a-z]{1,4}[ -]?)?[0-9](?:[ ./-]?[0-9]){3,17}(?![0-9])'),
 'NAMA': (r'(?:nama(?:[ _-]+(?:lengkap|pasien|siswa|mahasiswa|responden|anak|ayah|ibu(?:[ _-]+kandung)?|wali|orang[ _-]+tua|suami|istri|pemesan|penerima|pengirim|peserta|karyawan|pegawai|pemilik|pelapor|penumpang|tamu|pelanggan|nasabah|pemohon))?|full[ _-]+name|patient[ _-]+name)',text),
 'ALAMAT': (r'(?:alamat(?:[ _-]+(?:rumah|domisili|tinggal|lengkap|pasien|kos|kost|kantor|pengiriman))?|home[ _-]+address|street[ _-]+address)',text),
 'DIAGNOSIS': (r'(?:diagnos(?:a|is)(?:[ _-]+(?:medis|pasien))?|riwayat[ _-]+penyakit|medical[ _-]+diagnosis)',text),
 # Labelled NIK and phone numbers tolerate untidy spacing that the unlabelled patterns reject.
 'NIK': (number+r'(?:nik|ktp)',r'[0-9](?:[ .-]{0,3}[0-9]){15}(?![0-9])'),
 'HP': (number+r'(?:hp|handphone|ponsel|telepon|telp\.?|wa|whatsapp)',r'(?:(?:\(\+62\)|\+?62|0)(?:[ .()-]{0,3}[0-9]){8,13}|\(08[0-9]{2}\)(?:[ -]?[0-9]){6,10})(?![0-9])')
}
# A delimiter ends a free-text field, and so do the next label and the end of a sentence, so that
# "Alamat: Jl. Melati 5, Kota Bandung. Berapa ongkirnya?" keeps the question. A full stop after an
# abbreviation or an initial does not end it: "Jl.", "No.", "Moh.", "Siti N. Halimah". The full stop that ends
# the sentence stays outside the token.
any_label = (r'(?:no(?:mor)?\.?[ \t]*)?(?:hp|wa|whats?app|telp?\.?|telepon|ponsel|nik|ktp|kk|nim|nisn|npwp|sim|paspor|passport|rek(?:ening)?\.?|va|bpjs|rm|'
  r'alamat|nama|t(?:anggal|gl\.?)[ _-]*lahir|dob|e-?mail|surel|umur|usia|ttl|tempat[ _-]+lahir|kelas|jurusan|pekerjaan)')
short_words = 'jl jln no nmr gg rt rw kel kec kab kav km blk ds dsn perum komp prov dr drs dra drg ir hj kh prof st sdr sdri moh muh mr mrs ms jr apt bpk tn ny nn pt cv'.split()
after_short = '|'.join('(?<![a-z])'+w for w in ['[a-z]']+short_words)
text = (r"""(?!\[)[^;\r\n|<>"'\[\]{}\s.](?:[^;\r\n|<>"\[\]{},.]"""
  r"""|,(?![ \t]*[a-z][a-z _.-]{0,35}[:=])(?![ \t]*"""+any_label+r"""(?![a-z0-9_]))"""
  r"""|(?<="""+after_short+r""")\.(?=[ \t]*[a-z0-9])|\.(?=[a-z0-9]|[ \t]+[0-9]))*""")
rules = {key:(label,text if value==TEXT else value) for key,(label,value) in rules.items()}

fields = {
 'KK':'kk noKK nomorKK kartuKeluarga nomorKartuKeluarga','PASPOR':'paspor passport noPaspor nomorPaspor passportNumber',
 'SIM':'noSIM nomorSIM driverLicenseNumber','PLAT':'plat platNomor nomorPlat noPlat nopol nomorPolisi noPolisi platKendaraan nomorKendaraan licensePlate licensePlateNumber plateNumber tnkb','NISN':'nisn nomorIndukSiswaNasional','NIM':'nim nomorIndukMahasiswa studentId',
 'LAHIR':'tglLahir tanggalLahir dateOfBirth dob birthDate','REKENING':'rekening noRek noRekening nomorRekening bankAccount accountNumber bankAccountNumber',
 'VA':'virtualAccount virtualAccountNumber nomorVA noVA','BPJS':'bpjs noBPJS nomorBPJS bpjsKesehatan jkn kis noKis nomorJkn',
 'RM':'noRM nomorRM rekamMedis noRekamMedis nomorRekamMedis medicalRecordNumber mrn',
 'NAMA':'nama namaLengkap namaPasien namaSiswa namaMahasiswa namaResponden namaAnak namaPemesan namaPenerima namaPengirim namaPeserta namaPelanggan namaNasabah fullName patientName',
 'ALAMAT':'alamat alamatRumah alamatLengkap alamatDomisili homeAddress streetAddress',
 'DIAGNOSIS':'diagnosis diagnosa diagnosisMedis diagnosaMedis riwayatPenyakit medicalDiagnosis',
 'NIK':'nik noKtp nomorKtp','HP':'nomorHp noHp phoneNumber','EMAIL':'emailAddress alamatEmail',
 'NPWP':'npwp nomorNpwp','KARTU':'cardNumber creditCardNumber nomorKartuKredit'
}
street = (r'(?:jalan|jln?\.?|gang|gg\.?|komplek|kompleks|komp\.|perumahan|perum\.?|dusun|dsn\.)'
  r'(?![ \t]+(?:kaki|santai|bareng|dulu|terus|lagi|ke|menuju|pulang|keluar|masuk|cepat|pelan)(?![a-z]))'
  r'(?:[ \t]+[a-z0-9.\'-]{1,30}){1,5}?'
  r'(?:[ \t,]+(?:no\.?|nomor|nmr\.?|blok|kav\.?|kavling|km\.?|rt\.?|rw\.?)[ \t]*(?:[a-z]?[0-9]{1,4}(?:\.[0-9]{1,2})?[a-z]?(?:-[0-9]{1,4}[a-z]?)?|[a-z](?=[ \t]*/))'
  r'(?:[ \t]*/[ \t]*(?:rw\.?[ \t]*)?[a-z]?[0-9]{1,4}[a-z]?)?){1,3}(?![a-z0-9]|[-.][0-9])')
# Extra alternatives may reuse a type: the group suffix after "_" is dropped when the token is made.
# Abbreviated street words may end with a bare house number: "Jl. Merdeka 10".
short = r"(?:jln?\.|gg\.)(?:[ \t]+[a-z][a-z.'-]{1,29}){1,4}?[ \t]+[0-9]{1,4}[a-z]?(?![0-9a-z./-])"
extra = {'ALAMAT_JALAN': street, 'ALAMAT_SINGKAT': short}
# Vehicle plates: region letters, up to four digits, an optional series of one to three letters.
# The start of an email address is not a plate, so the whole address stays one EMAIL token.
plate_end = r"(?![a-z0-9]|[a-z0-9_.!#$%&'*+/=?^`{|}~-]{0,64}@|[a-z0-9_.%+-]{0,64}[ \t]*\[at\])"
# A spaced series must not be an ordinary short word: "B 1234 di jalan" ends at 1234,
# but at the end of a value it is the series: "Nopol: B 12 DI".
# Nor is it a label or title that starts the next value, as in "B 1234 SIM 0000-1111-2222" or "B 1234 Jl. Merdeka 10".
value_end = r'(?:$|[;,)\r\n])'
series = (r"(?:[a-z]{1,3}|[ .-](?!(?:ada|apa|dan|di|dgn|for|ini|is|itu|jam|ke|mau|pas|sdh|tak|the|utk|ya|yg)(?![a-z]|[ \t]*(?:\.|"+value_end+r"))"
  r"|(?:no|hp|wa|kk|sim|nik|ktp|nim|rm|mrn|va|kis|jkn|rek|dob|tgl|bca|bri|bni|bsi|btn|bjb|jln?|gg|dsn|pak|bu|mas|kak|dr|ir|drs|dra|drg|hj?|kh|ust|sdr|sdri|yth|a[./]n)(?![a-z]|[ \t]*\.?[ \t]*"+value_end+r"))[a-z]{1,3})"+plate_end)
# The first group of a card, NIK or phone number is not a plate. These are the grouped formats Filter.php knows.
# Three groups that start with 08 are a phone number of their own.
long_number = (r'(?![ .-](?!08[0-9]{2}[ .-][0-9]{4}[ .-][0-9]{4}(?![ .-]?[0-9]))[0-9]{4}[ .-][0-9]{4}[ .-][0-9]{4}(?:[ -][0-9]{3})?(?![ .-]?[0-9])'
  r'|[ -][0-9]{6}[ -][0-9]{5}(?![0-9]))')
# Cards start with 2 to 6, so a fifth group does not make their first group a plate.
card_start = r'(?![2-6][0-9]{3}(?![ .-]08[0-9]{2}[ .-][0-9]{4}[ .-][0-9]{4}(?![ .-]?[0-9]))(?:[ .-][0-9]{4}){3}(?![0-9]))'
phone_start = r'(?!62[ -]?8(?:[ .-]?[0-9]){7,12}(?![0-9]))'
# Without a series the number needs three digits, so steel grades such as "plat A36" stay readable.
plate = r'[a-z]{1,2}[ .-]?(?:[1-9][0-9]{0,3}'+series+r'|'+phone_start+card_start+r'[1-9][0-9]{2,3}'+plate_end+long_number+r')'
# "dr 2019" is usually "dari 2019", so DR with a year needs a label.
# After a vehicle word only a real region code, four digits and a series count: "Motor CB 150 R" is a model.
plate_region = r'(?!dr[ .-]?(?:19|20)[0-9]{2}(?![0-9]))(?:a[abdeg]?|b[abdeghklmnp]?|c[cd]|d[abcdeghklmnprstw]?|e[abd]?|[fghlmnrstwz]|k[bhtu]?|p[abgsty]?)'
# Words between the vehicle and its plate, as in "Mobil Avanza putih B 1234 XYZ", never include the label of other data.
labels = r'(?:nim|induk|id|paspor|passport|number|rm|mrn|medi[ks]|record|nama|name|alamat|address|diagnos[ai]s?|riwayat|penyakit)'
vehicle = r'(?:mobil|motor|kendaraan|truk|bus|angkot|taksi)(?:nya|ku)?'
rules['PLAT'] = (r'(?:'+number+r'(?:plat(?:nya|ku)?(?:[ _-]+(?:nomor|no\.?))?|nopol|tnkb)|(?:no(?:mor)?\.?)[ _-]*(?:pol(?:isi)?\.?|kendaraan)|license[ _-]+plate(?:[ _-]+number)?)(?:[ _-]+'+vehicle+r')?',plate)
rules['PLAT_KENDARAAN'] = (vehicle+r'(?:(?:[ \t]+(?!'+labels+r'(?![a-z]))[a-z]{2,15}){1,3}(?![ \t]*[:=]))?',plate_region+r'[ .-]?[1-9][0-9]{3}'+series)
# Deliberately avoid ambiguous generic fields like "name", "id", "number", and "type".
aliases={key.lower():t for t,keys in fields.items() for key in keys.split()}
critical=['otp','kodeotp','kodeverifikasi','verificationcode','oneTimePassword','pin','pinatm','pintransaksi','cvv','cvc','cvv2','cvc2','securitycode','password','passphrase','passcode','katasandi','apikey','kunciapi','xapikey','secretkey','clientsecret','accesstoken','refreshtoken','sessionid','sessiontoken','tokensesi','authorization','privatekey','bearertoken']
secrets = [
 r'\b(?:(?:kode[ _-]*)?otp|kode[ _-]*verifikasi|verification[ _-]*code|one[ _-]*time[ _-]*(?:code|password)|pin(?:[ _-]+(?:atm|transaksi|bank))?|cvv2?|cvc2?|kode[ _-]+keamanan[ _-]+kartu)'+between+r'[0-9](?:[ -]?[0-9]){2,}',
 r'\b(?:otp|pin|cvv2?|cvc2?|kode[ _-]+verifikasi)'+assignment+r'(?=[a-z0-9-]{3,})(?=[a-z-]*[0-9])[a-z0-9-]+',
 r'\b(?:password|passphrase|passcode|kata[ _-]+sandi|sandi|pwd|api[ _-]*key|kunci[ _-]*api|secret[ _-]*key|client[ _-]*secret|token[ _-]+(?:akses|sesi)|(?:access|refresh|session)[ _-]*(?:token|id))'+assignment+r'[^\s,;}\]]+',
 r'\b(?:password|passphrase|passcode|kata[ _-]+sandi|pwd|api[ _-]*key|kunci[ _-]*api|(?:access|refresh|session)[ _-]*token|token[ _-]+sesi)[ \t]+(?:saya[ \t]+)?(?=[^\s,;]{4,})(?=[^\s,;]*[0-9!@#$%*])[^\s,;]+',
 r'\bbearer[ \t]+[a-z0-9._~+/-]{6,}|\b(?:sk-|AIza|AQ\.|ghp_|github_pat_)[a-z0-9_-]{24,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\beyJ[a-z0-9_-]{8,}\.[a-z0-9_-]{6,}\.[a-z0-9_-]{6,}',
 r'\b(?:bearer|api[_ -]?key|access[_ -]?token|password|kata sandi)(?:\s*[:=]\s*|\s+)[a-z0-9_.-]{16,}'
]
pattern='|'.join([r'\b'+label+(personal if value==text else between)+'(?<'+key+'>'+value+')' for key,(label,value) in rules.items()]
  +[r'\b(?<'+key+'>'+value+')' for key,value in extra.items()])
secret='|'.join(secrets)
# --- Names in ordinary sentences. Case-sensitive, so every rule spells out both cases where needed. ---
word = r"\p{Lu}[\p{L}’'-]{1,34}"
initials = r"(?:(?:\p{Lu}|Muh|Moh|Mhd|Md|St)\.[ \t]?){0,2}"  # "M. Rizky", "Moh. Iqbal"
name_end = r"(?![\p{L}\d@])"
name = initials+word+r"(?:[ \t]+"+word+r"){0,5}"+name_end
full_name = initials+word+r"(?:[ \t]+"+word+r"){1,5}"+name_end
def listed(words):
    return '(?:'+'|'.join(words.split())+')'
# Words after a cue that are a role, a place, a verb or another title, not a person.
roles = listed("""Kota Negara Pertiwi Presiden Wakil Menteri Gubernur Bupati Walikota Wali Rektor Dekan Direktur Kepala Ketua Dosen Guru Dokter Bidan Camat Lurah
 RT RW Kawin Rumah Kos Kost Mahasiswa Siswa Pegawai Karyawan Pasien Warga Pengguna Admin Tim Ingin Mau Sedang Sudah Belum Akan Bisa Tidak Juga
 Hanya Masih Baru Yang Dan Atau Di Ke Dari Untuk Pada Sebagai Seorang Orang Anda Kamu Saya Aku Bapak Ibu Pak Bu Sdr Sdri Saudara Saudari Mas Mbak
 Kak Tante Dr Prof Hj H Yth Ir Drs Dra Drg KH Ust Ustadz Ustadzah Satpam Sopir Supir Kurir Petugas Polisi Perawat Hakim Mahasiswi Siswi WNI WNA
 TKI PMI PNS ASN TNI Polri CPNS HRD CEO CTO UMKM Pelajar Alumni Lulusan Peserta Anggota Pemilik Penjual Pembeli Pelanggan Pelamar Freelancer
 Setuju Paham Butuh Perlu Mohon Minta Sangat Sakit""")
# These describe the speaker in "Saya Muslim", but are a name in "Panggil saya Muslim" or "Pak Jumat".
traits = listed("""Muslim Muslimah Islam Kristen Kristiani Nasrani Katolik Protestan Hindu Buddha Budha Buddhis Konghucu Jawa Sunda Batak Minang Betawi Bugis Melayu
 Dayak Tionghoa Papua Madura Aceh Indonesia Senin Selasa Rabu Kamis Jumat Sabtu Minggu""")
role_only = r'(?!'+roles+r'(?![\p{L}]))'
notname = role_only+r'(?!'+traits+r'(?![\p{L}]))'
# A phrase with one of these words names an organization, a place, a product, an event or a document.
thing = listed("""Universitas University Institut Institute Politeknik Sekolah School College Kampus Fakultas Jurusan Prodi Program Kelas Akademi Pesantren Madrasah SD
 SMP SMA SMK MTs TK PAUD Dinas Kementerian Badan Lembaga Komisi Kantor Kecamatan Kelurahan Kabupaten Provinsi Kota Kampung Negara Republik Pemerintah
 Polda Polres Polsek Pengadilan Mahkamah Bank Koperasi Asuransi PT CV UD Tbk Toko Warung Kedai Restoran Rumah Cafe Kafe Hotel Villa Apotek Klinik
 Puskesmas RS RSUD Hospital Clinic Pasar Mall Plaza Gedung Ruang Aula Stadion Stasiun Terminal Bandara Pelabuhan Jembatan Jalan Tol Taman Museum Masjid
 Gereja Vihara Sungai Hutan Kebun Lembah Barat Timur Utara Selatan Tengah Tenggara Raya Pusat Cabang Wilayah Team Panitia Divisi Departemen Bagian Unit
 Komunitas Organisasi Himpunan Ikatan Yayasan Partai Serikat Klub Club Band Grup Group Layanan Service Customer Pelanggan Admin Penjualan Pemasaran
 Keuangan Redaksi Hari Bulan Tahun Minggu Senin Selasa Rabu Kamis Jumat Sabtu Januari Februari Maret April Mei Juni Juli Agustus September Oktober
 November Desember Natal Lebaran Ramadan Idul Maulid Festival Acara Seminar Workshop Lomba Kompetisi Olimpiade Konferensi Pameran Konser Rapat Meeting
 Ujian Tugas Kuliah Praktikum Skripsi Proyek Project Proposal Laporan Jurnal Journal Buku Bab Pasal Undang Undang-Undang UUD UU Peraturan Surat
 Formulir Dokumen Data Berita Majalah Koran Bahasa Matematika Fisika Kimia Biologi Sejarah Ekonomi Hukum Teknik Teknologi Ilmu Sains Seni Agama Perang
 Kerajaan Piala Liga Google Microsoft Apple Samsung Xiaomi Oppo Vivo Realme Asus Acer Lenovo Dell Sony Canon Nikon Honda Yamaha Suzuki Toyota Daihatsu
 Mitsubishi Nissan Hyundai Wuling Visual Studio Code Word Excel Docs Drive Classroom Photoshop Illustrator Premiere Facebook Instagram Twitter YouTube
 Youtube TikTok Tiktok WhatsApp Whatsapp Telegram Zoom Netflix Spotify Shopee Tokopedia Lazada Bukalapak Gojek Grab Traveloka Windows Android Linux
 Python Java JavaScript Machine Deep Learning Artificial Intelligence ChatGPT Gemini Copilot Wi-Fi WiFi Amerika Inggris Jepang Korea Malaysia Singapura
 Thailand Australia Belanda Jerman Prancis Arab Saudi India Rusia Cina China Tiongkok Eropa Asia Afrika Jakarta Bandung Surabaya Semarang Yogyakarta
 Jogja Solo Malang Medan Makassar Denpasar Bali Lombok Palembang Padang Bogor Depok Tangerang Bekasi Cirebon Sumatra Sumatera Kalimantan Sulawesi Papua
 Maluku Jawa Sunda Indonesia Nusantara The And Of Direktorat Sekretaris Jenderal Panglima Komando Angkatan Tentara Pangkalan Udara Pesawat Kereta Kapal
 Istana Bendungan Penghargaan Award Awards Aktor Aktris Pemeran Penyanyi Terbaik Keputusan Kurikulum Nomor Nasional Internasional International
 National Televisi Television TV Radio News Network Records Entertainment Pictures Album Lagu Film Seri Tour Cup FC FK PSS Manchester United River Lake
 Street Avenue Road War World Resep Menu Paket Promo Diskon Produk Jasa Aplikasi Sistem Website Web Server Email Password Akun Profil Kartu KTP SIM KK
 NPWP BPJS PIN Umum Khusus Kedua Ketiga Semua Setiap Para Kami Kita Mereka Ayah Bunda Ibu Bapak Gua Goa Kepulauan Telaga Selat Tugu Benteng Perguruan
 Abbey County Bridge Park Beach Island Kong Lumpur Dhabi Lanka Penida Bajo Ampat Trawangan Toraja Priok Pinang Baru
 Induk Mahasiswa Siswa Rekening Virtual Account Rekam Medis Medical Record Keluarga Telepon Telp Handphone Ponsel Mobile Phone Contact Kontak Darurat Alamat Nama Name Tanggal Lahir Paspor Passport Number Pokok Wajib
 Pajak Penduduk Kependudukan Identitas Identity Pelajar Student Card Kredit Debit Saldo Tagihan Faktur Invoice Nota Kode Order Booking Tiket Resi Plat Kendaraan Polisi HP WA NIK NIM NISN NIP NIDN NUPTK KTM EMAIL RM VA TTL DOB JKN KIS STNK BPKB ATM IMEI ID URL PDF API Nopol TNKB Plate License Licence Rek Norek No Lantai Blok Kamar""")
# These only name a thing when they come first: "Tanjung Priok" is a port, "Rizal Tanjung" is a person.
leading = listed("""Air Bandar Bukit Candi Claude Danau Desa Dusun East Gunung Kedung Laut Line Los Merdeka New North Nusa Pantai Pulau Puncak Pura Real Saint
 San Santa South Tanjung Teluk Tim Waduk West Kuala Labuan Gili Banda Hong Tana Srilanka Pangkal""")
person_only = r'(?!'+leading+r'(?![\p{L}])|(?:'+word+r'[ \t]+){0,5}'+thing+r'(?![\p{L}]))'
# First names that also start a place, as in "untuk Raja Ampat", need a more direct cue than "untuk".
royal = r'(?!(?:Raja|Ratu|Sultan)(?![\p{L}]))'
# Nominal forms such as "Percepatan Pendidikan" and "Terbaik" in a heading.
abstract = r"(?!(?:"+word+r"[ \t]+){0,5}(?:(?:Pe|Ke)\p{Ll}{3,}an|(?:Ter|Ber)\p{Ll}{3,}|Me[mn]\p{Ll}{4,})(?![\p{L}]))"
# Common Indonesian name words. Not a register of people: they only make a weak cue, such as lower case, count.
# Everyday words that are also names (intan, bulan, setia) are left out.
common = """adi adit aditya agus ahmad aisyah akbar alfian ali amalia amelia amin amir andi andika andini andre andri anggi anggun anisa annisa anton ardi ardian arief arif
 arifin aris arya asep asih astuti ayu bagas bambang bayu budi budiman candra chandra citra cahyo danang dani darma deni denny desi dewi dian dika dimas dina dinda
 djoko doni eka eko elsa endang erik erna erwin fadil fadli fahmi faisal fajar fani farhan farida fatimah febri ferdi ferry firman fitri fitriani galih gilang
 gita gunawan hadi halim hana handayani hanif hartono hasan hendra hendri heni heri herman hesti hidayat ika ilham iman imam indra ira irfan irma iwan jaka
 joko kartika kevin khairul kurnia kurniawan laila lestari lia lilis lina linda lukman maharani mahendra maria mariana maulana maya mega melati mira
 muhammad mukhlis mulyadi mulyono nabila nadia nanda nia nina nisa novi novita nugroho nur nurhaliza nurul oktavia permana prabowo prasetyo pratama pratiwi
 purnama putri rachmat rafi rahayu rahma rahman rahmat raka ramadhan rangga rani ratna reni reza ria rian rifki rina rini riska rizal rizki rizky robi rudi
 ryan safitri saputra saputri santoso sari satria septian setiawan siti slamet sri subagyo sugeng suharto sukma sulis sumarni supriyadi surya susanti susanto
 susilo sutrisno syahrul taufik teguh tia tika tono tri triyono tuti udin umar utami vina wahyu wahyudi wati wawan widodo widya wijaya wulan wulandari yani
 yanti yanto yoga yudi yuli yuliana yulianti yuni yusuf zahra zainal"""
plain = {'ali','ayu','citra','darma','iman','imam','ira','kartika','maya','mega','melati','nanda','nur','permana','pratama','purnama','putri','rahmat','ramadhan','sari','surya','utami','satria','kurnia','hana','amin','tri','eka','adi','fajar','tika'}
lower = '(?:'+'|'.join(w for w in common.split() if w not in plain)+')'
lower_any = '(?:'+'|'.join(common.split())+')'
# Family names and endings that are typical of Indonesian names: -wati, -wan, -yanto, -ningsih, -adi, Siregar.
family = listed("""Siregar Nasution Simanjuntak Sihombing Simatupang Sitompul Situmorang Hutapea Hutagalung Panjaitan Pangaribuan Manurung Marpaung Silalahi
 Sinaga Sitorus Tampubolon Lubis Harahap Pasaribu Ginting Sembiring Tarigan Karo Purba Saragih Damanik Batubara Daulay Rangkuti Tanjung Chaniago Koto
 Sikumbang Wambrauw Rumbiak Wenda Kogoya Latuconsina Pattimura Tuasikal Lumbantoruan Mandagi Mokoginta Sondakh Rumengan Lasut Tan Lim Halim Salim Tanoto Wijaya
 Kusuma Laksono Laksana Nugraha Wardana Wardhana Wirawan Made Wayan Nyoman Ketut Kadek Komang Putu Gede Luh Ni Gusti Dewa Ngurah Cokorda Anak Ida
 Abdul Abdullah Muhamad Mohammad Mohamad Muhamad Ibrahim Ismail Yohanes Yosef Yosua Daniel David Michael Kevin Jessica Stefani Stephanie Clara Maria Christian
 Kristian Andreas Antonius Fransiskus Theresia Agustinus Robert Hendrik Martin Felix Vincent Jason Jennifer Angela Monica Monika Natalia Veronica Cindy Vanessa Malik Yudha Herlambang Mochtar Jamal Hakim Basuki Effendi Harsono Sukarno Iskandar Zulkifli Syarif Syamsul Baharuddin Hamzah Yahya Rosyid Anwar Haryanto Soleh Saleh Mustofa Mustafa Bakri Sanusi Kosasih Koswara Suherman Sudrajat Sutisna Setiadi Wirya""")
ending = r"\p{Lu}\p{Ll}{1,16}(?:wati|syah|yanti|janti|santi|astuti|asih|ingsih|ngsih|tyas|wan|yanto|janto|anto|ianto|ono|yadi|iadi|jadi|nadi|udin|uddin|ullah|iyah|iani|yani|iana|yana|wijaya|nata|saputr[ao]|putr[ai]|subroto|joyo|kusum[ao]|ayu|sari|lestari|maharani|anggraini|aeni|aini)"
first_caps = '(?:'+'|'.join(w.capitalize() for w in common.split())+')'
namelike = r"(?=(?:"+initials+r")(?:"+word+r"[ \t]+){0,5}(?:"+first_caps+'|'+family+'|'+ending+r")(?![\p{L}]))"
# "Hari Santoso" and "Juni Ardi" are people, "Hari Raya" and "Juni Depan" are not. Only for direct cues.
direct = (r"(?:(?=(?:Hari|Bulan|April|Mei|Juni|Juli|Natal|Maulid|Raya)[ \t]+(?!(?:"+word+r"[ \t]+){0,4}"+thing+r"(?![\p{L}])))"+namelike+'|'+person_only+')')
start = r"(?:^|[\n.!?;:,(\x22“–-][ \t]*|(?<![\p{L}\p{N}_])(?:[Hh]al+o|[Hh]a?i|[Pp]ermisi|[Pp]agi|[Ss]iang|[Ss]ore|[Mm]alam|[Pp]erkenalkan|[Kk]enalkan|[Kk]ak|[Mm]in|[Gg]an|[Mm]aaf|[Dd]engan|[Ii]ni|[Nn]ama)[ \t]+)"
# The speaker, not an owner: "HP saya Samsung" and "kota saya Bandung" name a thing.
speaker = r"(?:"+start+r"(?:[Ss]aya|[Aa]ku|[Gg]ue|[Gg]w)|(?<![\p{L}\p{N}_])(?:Saya|Aku))(?:[ \t]+(?:adalah|ialah))?[ \t]+"
after = (r"(?=[ \t]*(?:[,;:()!?–]|\.(?![\p{L}\p{N}])|-[ \t]|\r?\n|$|\[)|[ \t]+(?:dari|asal|selaku|sebagai|dengan|mahasisw[ai]|sisw[ai]|pelajar|umur|usia|berumur|berusia|kelas|jurusan|prodi|angkatan|"
  r"dan|ingin|pengen|pengin|mau|akan|sedang|lagi|hendak|mohon|minta|izin|ijin|butuh|perlu|bisa|tinggal|berasal|lahir|bekerja|kerja|pemilik|perwakilan|belum|sudah|udah|tidak|nggak|ga|gak|"
  r"baru|tadi|kemarin|yang|di|no|nomor|hp|wa|email|nim|nik|istri|suami|anak|ibu|ayah|bapak|orang|wali)(?![\p{L}]))")
relation = (r"(?:[Tt]eman|[Ss]ahabat|[Aa]dik|[Kk]akak|[Aa]yah|[Ii]bu|[Bb]apak|[Ss]uami|[Ii]stri|[Aa]nak|[Pp]acar|[Ss]epupu|[Tt]etangga|[Rr]ekan|[Aa]tasan)")
# These can also be followed by an organization: "klien kami Bank Mandiri".
associate = (r"(?:[Bb]os|[Dd]osen|[Gg]uru|[Pp]embimbing|"
  r"[Mm]urid|[Kk]lien|[Pp]asien|[Nn]enek|[Kk]akek|[Pp]aman|[Bb]ibi|[Kk]eponakan|[Mm]ertua|[Ii]par|[Cc]ucu|[Ss]audara|[Mm]anajer|[Aa]sisten|[Kk]aryawan|[Pp]elanggan)")
closing = r"(?:[Hh]ormat (?:saya|kami)|[Ss]alam(?: hormat| hangat| kenal)?|[Tt]erima ?kasih|[Mm]akasih|[Tt]ertanda|[Tt]td\.?|(?:[Bb]est |[Kk]ind |[Ww]arm )?[Rr]egards|[Ss]incerely)"
tokens = r"\[(?:NIM|NISN|NIK|KK|HP|EMAIL|LAHIR|SIM|PASPOR|BPJS|RM|REKENING|VA|NPWP)_\d+\]"
greeting = r"(?:(?:Halo|Hai|Hi|Dear|Salam|Selamat|Pagi|Siang|Sore|Malam|Terima|Kasih|Kontak|Hubungi|Telepon|Telp|Email|Kirim|Kepada|Nomor|Atas|Untuk|Dari|Peserta|Penerima|Pengirim|Pemesan|Ketua|Wakil|Bendahara|Sekretaris|Koordinator|Info|Data|Catatan|Mohon|Tolong|WA|HP|Nopol|Plat(?:[ \t]+\p{Lu}{1,2})?)[ \t]+){0,3}"
# A vehicle plate, whole or partly written, must not hide the name behind it.
plate = r"\[PLAT_\d+\][ \t]+|(?<![\p{L}\p{N}_])(?<![Bb]lok )(?<![Gg]edung )\p{Lu}[ \t]+|(?<![\p{L}\p{N}_])[Pp]late?[ \t]+\p{Lu}{1,2}[ \t]\d{1,4}[ \t]+"
people = [
 # 1. Strong cues: introductions, relations, honorifics and "a.n."
 r'((?<![\p{L}\p{N}_])(?:[Ss]aya dipanggil|[Pp]anggil (?:saya|aku)|[Mm]ereka memanggil saya|[Bb]ernama|[Pp]erkenalkan,?[ \t]+nama saya|[Aa]tas nama|a\.[ \t]?n\.|a/n|Yth\.?|[Bb]apak|[Ii]bu|[Pp]ak|[Bb]u|[Ss]dr[ai]?\.|[Ss]audar[ai]|[Mm]as|[Mm]bak|[Kk]ak|[Tt]ante|dr\.|Dr\.|Drs\.|Dra\.|drg\.|Ir\.|Prof\.|Hj?\.|KH\.|Ust(?:adz|adzah)?\.?)[ \t]+)'+role_only+'('+name+')',
 r'((?<![\p{L}\p{N}_])(?:'+relation+r'(?:[ \t]+(?:saya|aku|kami|kita)|ku)|[Pp]erkenalkan,?[ \t]+(?:saya|aku))[ \t]+)'+notname+'('+name+')',
 # "adik saya, Putri Ayu": after a comma the name must look like a person's.
 r'((?<![\p{L}\p{N}_])'+relation+r'(?:[ \t]+(?:saya|aku|kami|kita)|ku),[ \t]+)'+notname+person_only+namelike+'('+name+')',
 r'((?<![\p{L}\p{N}_])'+associate+r'(?:[ \t]+(?:saya|aku|kami|kita)|ku)[ \t]+)'+notname+person_only+'('+name+')',
 # 2. "Saya Budi Santoso" at the end of a clause or before a word that continues the introduction.
 '('+speaker+')'+notname+direct+'('+name+')'+after,
 # 3. The same in lower case, only when it starts with a common name word.
 '('+speaker+')('+lower+r'(?:[ \t]+'+lower_any+r'){0,3})(?![\p{L}\p{N}_@-])'+after,
 # 4. A full name right before personal data: "Putri Ayu, NIM [NIM_1]".
 r"((?:^|[\n.,;:!?()\x22“–-][ \t]*|(?<![\p{L}\p{N}_])\p{Ll}[\p{L}'-]*[ \t]+|"+plate+')'+greeting+')'+notname+direct+'('+full_name+r")(?=(?:[ \t]*[,;:(–-])?[ \t]*(?:(?:[Nn]o(?:mor)?\.?|[Nn]mr\.?)[ \t]*)?(?:[\p{L}]{2,10}\.?(?:[ \t]*[:=])?[ \t]*)?"+tokens+')',
 # 5. The name under a closing line.
 '('+closing+r"(?:[ \t]*[,.])?[ \t]*(?:\r?\n[ \t]*){1,4})"+notname+direct+'('+name+r')(?=[ \t]*(?:\r?\n|$))',
 # 6. Weak cues need a full name: "surat izin untuk Siti Rahma". After a direction or an agent, as in "dari Los Angeles",
 # one of the words must also look like an Indonesian name.
 r'((?<![\p{L}\p{N}_])(?:[Uu]ntuk|[Bb]uat|[Mm]ilik|[Pp]unya|[Ss]ama|[Bb]areng|[Kk]epada|[Tt]emui|[Mm]enemui|[Hh]ubungi|[Mm]enghubungi)[ \t]+)'+notname+person_only+royal+abstract+'('+full_name+')',
 r'((?<![\p{L}\p{N}_])(?:[Dd]engan|[Bb]ersama|[Dd]ari|[Oo]leh|[Kk]e|[Ll]awan)[ \t]+)'+notname+person_only+royal+namelike+'('+full_name+')',
 # 7. The next person in a list: "Rani Biru dan Tono Hartono", "Pak Hendra serta Bu Ratna Kusuma".
 r'(\[NAMA_\d+\],?[ \t]+(?:dan|serta|&)[ \t]+(?:(?:[Bb]apak|[Ii]bu|[Pp]ak|[Bb]u|[Mm]as|[Mm]bak|[Kk]ak)[ \t]+)?)'+notname+person_only+royal+'('+full_name+')',
]
def name_model():
    import re
    text=(root/'dist/name-model.js').read_text(encoding='utf-8')
    return json.loads(re.search(r'const nameModel=(\{.*\});',text).group(1))
# KUSTOM is for labels and fields the site owner adds in the settings page.
types=base+[key for key in rules if key not in base and '_' not in key]+['KUSTOM']
def generate():
    php = """<?php
namespace RedaksiID;
defined('ABSPATH') || exit;
// Generated by build_policy.py. Edit the shared source and run python package.py.
final class Policy {
"""
    for name,data in [('TYPES',types),('FIELDS',aliases),('BLOCK',[k.lower() for k in critical])]:
        php+='    public const '+name+' = '+json.dumps(data).replace('{','[').replace('}',']').replace(': ',' => ')+';\n'
    for name,data in [('CONTEXT',pattern),('SECRETS',secret)]:
        php+="    public const "+name+" = <<<'RX'\n"+data.replace('~',r'\~')+"\nRX;\n"
    php+='    public const PEOPLE = '+json.dumps(people,ensure_ascii=False)+';\n'
    php+='    public const NAME_MODEL = '+json.dumps(name_model()).replace('{','[').replace('}',']').replace(': ',' => ')+';\n'
    php+="}\n"
    (root/'plugin/redaksi-id/Policy.php').write_text(php,encoding='utf-8')
    js = """'use strict';
// Generated by build_policy.py. Plain text demo only.
const contextRule = %s;
const credentialRule = new RegExp(%s,'i');
const peopleRules = %s.map(source=>new RegExp(source,'gu'));
function normalizeSensitive(text){
  return text.replace(/[\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFEFF]/g,'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248));
}
"""%(json.dumps(pattern),json.dumps(secret),json.dumps(people))
    (root/'dist/policy.js').write_text(js,encoding='utf-8')
    # The plugin's live preview runs the same browser engine as the web demo, wrapped so it leaks no globals.
    files=['regions','policy','filter','context-model','name-model','names','context']
    bundle=('/* Generated by build_policy.py from dist/{'+','.join(files)+'}.js. Do not edit; source: https://github.com/khabenassaif/Redaksi-ID */\n'
      '(function (window) {\n'+'\n'.join((root/'dist'/(f+'.js')).read_text(encoding='utf-8') for f in files)
      +'\nwindow.RedaksiIDEngine = { redact: redact, hybridRedact: hybridRedact };\n})(window);\n')
    (root/'plugin/redaksi-id/assets').mkdir(exist_ok=True)
    (root/'plugin/redaksi-id/assets/engine.js').write_text(bundle,encoding='utf-8')
if __name__=='__main__':generate()
