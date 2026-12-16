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
# A delimiter ends a free-text field. Avoid consuming other labelled fields or generated tokens.
text = r"""(?!\[)[^;\r\n|<>"'\[\]{}\s](?:[^;\r\n|<>"\[\]{},]|,(?![ \t]*[a-z][a-z _.-]{0,35}[:=]))*"""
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
 'NAMA': (r'(?:nama(?:[ _-]+(?:lengkap|pasien|siswa|mahasiswa|responden))?|full[ _-]+name|patient[ _-]+name)',text),
 'ALAMAT': (r'(?:alamat(?:[ _-]+(?:rumah|domisili|tinggal|lengkap|pasien|kos|kost|kantor|pengiriman))?|home[ _-]+address|street[ _-]+address)',text),
 'DIAGNOSIS': (r'(?:diagnos(?:a|is)(?:[ _-]+(?:medis|pasien))?|riwayat[ _-]+penyakit|medical[ _-]+diagnosis)',text),
 # Labelled NIK and phone numbers tolerate untidy spacing that the unlabelled patterns reject.
 'NIK': (number+r'(?:nik|ktp)',r'[0-9](?:[ .-]{0,3}[0-9]){15}(?![0-9])'),
 'HP': (number+r'(?:hp|handphone|ponsel|telepon|telp\.?|wa|whatsapp)',r'(?:(?:\(\+62\)|\+?62|0)(?:[ .()-]{0,3}[0-9]){8,13}|\(08[0-9]{2}\)(?:[ -]?[0-9]){6,10})(?![0-9])')
}
fields = {
 'KK':'kk noKK nomorKK kartuKeluarga nomorKartuKeluarga','PASPOR':'paspor passport noPaspor nomorPaspor passportNumber',
 'SIM':'noSIM nomorSIM driverLicenseNumber','PLAT':'plat platNomor nomorPlat noPlat nopol nomorPolisi noPolisi platKendaraan nomorKendaraan licensePlate licensePlateNumber plateNumber tnkb','NISN':'nisn nomorIndukSiswaNasional','NIM':'nim nomorIndukMahasiswa studentId',
 'LAHIR':'tglLahir tanggalLahir dateOfBirth dob birthDate','REKENING':'rekening noRek noRekening nomorRekening bankAccount accountNumber bankAccountNumber',
 'VA':'virtualAccount virtualAccountNumber nomorVA noVA','BPJS':'bpjs noBPJS nomorBPJS bpjsKesehatan jkn kis noKis nomorJkn',
 'RM':'noRM nomorRM rekamMedis noRekamMedis nomorRekamMedis medicalRecordNumber mrn',
 'NAMA':'nama namaLengkap namaPasien namaSiswa namaMahasiswa namaResponden fullName patientName',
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
name = r"\p{Lu}[\p{L}’'-]{1,34}(?:[ \t]+\p{Lu}[\p{L}’'-]{1,34}){0,3}(?![\p{L}\d@])"
# Words after a cue that are a role, a place, a verb or another title, not a person.
notname = (r'(?!(?:Kota|Negara|Pertiwi|Presiden|Wakil|Menteri|Gubernur|Bupati|Walikota|Wali|Rektor|Dekan|Direktur|Kepala|Ketua|Dosen|Guru|Dokter|Bidan|Camat|Lurah|RT|RW|Kawin|Rumah|Kos|Kost|Mahasiswa|Siswa|Pegawai|Karyawan|Pasien|Warga|Pengguna|Admin|Tim|Ingin|Mau|Sedang|Sudah|Belum|Akan|Bisa|Tidak|Juga|Hanya|Masih|Baru|Yang|Dan|Atau|Di|Ke|Dari|Untuk|Pada|Sebagai|Seorang|Orang|Anda|Kamu|Saya|Aku|Bapak|Ibu|Pak|Bu|Sdr|Sdri|Saudara|Saudari|Mas|Mbak|Kak|Tante|Dr|Prof|Hj|H|Yth|Ir|Drs|Dra|Drg|KH|Ust|Ustadz|Ustadzah|Satpam|Sopir|Supir|Kurir|Petugas|Polisi|Perawat|Hakim)(?![\p{L}]))')
people = [
 r'((?<![\p{L}\p{N}_])(?:[Ss]aya dipanggil|[Pp]anggil (?:saya|aku)|[Mm]ereka memanggil saya|[Bb]ernama|(?:[Tt]eman|[Ss]ahabat|[Aa]dik|[Kk]akak|[Aa]yah|[Ii]bu|[Bb]apak|[Ss]uami|[Ii]stri|[Aa]nak|[Pp]acar|[Ss]epupu|[Tt]etangga|[Rr]ekan|[Aa]tasan)(?:[ \t]+(?:saya|aku|kami)|ku)|[Pp]erkenalkan,?[ \t]+(?:saya|aku|nama saya)|[Aa]tas nama|a\.[ \t]?n\.|a/n|Yth\.?|[Bb]apak|[Ii]bu|[Pp]ak|[Bb]u|[Ss]dr[ai]?\.|[Ss]audar[ai]|[Mm]as|[Mm]bak|[Kk]ak|[Tt]ante|dr\.|Dr\.|Drs\.|Dra\.|drg\.|Ir\.|Prof\.|Hj?\.|KH\.|Ust(?:adz|adzah)?\.?)[ \t]+)'+notname+'('+name+')',
 r'((?<![\p{L}\p{N}_])(?:[Ss]aya|[Aa]ku)[ \t]+)'+notname+'('+name+r')(?=[ \t]*(?:,|\(|dari(?![\p{L}])|asal(?![\p{L}])|selaku(?![\p{L}])|mahasiswa|siswa|dengan(?![\p{L}])|[.!?]?[ \t]*$))'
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
