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
rules = {
 'KK': (number+r'(?:kk|kartu[ _-]+keluarga)',digits(16,16)),
 'PASPOR': (number+r'(?:paspor|passport(?:[ _-]+number)?)',r'[a-z]{1,2}[ -]?[0-9]{6,8}(?![a-z0-9])'),
 'SIM': (number+r'sim(?:[ \t]+[abc])?',digits(12,16)),
 'NISN': (r'(?:nisn|nomor[ _-]+induk[ _-]+siswa[ _-]+nasional)',digits(10,10)),
 'NIM': (r'(?:nim|nomor[ _-]+induk[ _-]+mahasiswa|student[ _-]+id)',r'(?=[a-z0-9./-]{5,32}(?![a-z0-9]))(?=[a-z./-]*[0-9])[a-z0-9](?:[./-]?[a-z0-9]){4,23}(?![a-z0-9])'),
 'LAHIR': (r'(?:t(?:anggal|gl\.?)[ _-]*lahir|date[ _-]*of[ _-]*birth|dob)',r'(?:[0-9]{4}[./-][0-9]{1,2}[./-][0-9]{1,2}|[0-9]{1,2}(?:[./-][0-9]{1,2}[./-]|[ \t]+[a-z]{3,12}[ \t]+)[0-9]{2,4}|[0-9]{8})(?![0-9])'),
 'REKENING': (number+r'(?:rekening(?:[ _-]+bank)?|rek\.?|bank[ _-]+account(?:[ _-]+number)?|account[ _-]+number)',digits(8,20)),
 'VA': (number+r'(?:va|virtual[ _-]+account|akun[ _-]+virtual)',digits(8,24)),
 'BPJS': (number+r'(?:bpjs(?:[ _-]+(?:kesehatan|ketenagakerjaan))?|jkn|kis)(?:[ _-]+(?:no\.?|nomor))?',digits(10,13)),
 'RM': (number+r'(?:rm|rekam[ _-]+medi[ks]|mrn|medical[ _-]+record(?:[ _-]+number)?)',r'(?:[a-z]{1,4}[ -]?)?[0-9](?:[ ./-]?[0-9]){3,17}(?![0-9])'),
 'NAMA': (r'(?:nama(?:[ _-]+(?:lengkap|pasien|siswa|mahasiswa|responden))?|full[ _-]+name|patient[ _-]+name)',text),
 'ALAMAT': (r'(?:alamat(?:[ _-]+(?:rumah|domisili|tinggal|lengkap|pasien))?|home[ _-]+address|street[ _-]+address)',text),
 'DIAGNOSIS': (r'(?:diagnos(?:a|is)(?:[ _-]+(?:medis|pasien))?|riwayat[ _-]+penyakit|medical[ _-]+diagnosis)',text)
}
fields = {
 'KK':'kk noKK nomorKK kartuKeluarga nomorKartuKeluarga','PASPOR':'paspor passport noPaspor nomorPaspor passportNumber',
 'SIM':'noSIM nomorSIM driverLicenseNumber','NISN':'nisn nomorIndukSiswaNasional','NIM':'nim nomorIndukMahasiswa studentId',
 'LAHIR':'tglLahir tanggalLahir dateOfBirth dob birthDate','REKENING':'rekening noRek noRekening nomorRekening bankAccount accountNumber bankAccountNumber',
 'VA':'virtualAccount virtualAccountNumber nomorVA noVA','BPJS':'bpjs noBPJS nomorBPJS bpjsKesehatan jkn kis noKis nomorJkn',
 'RM':'noRM nomorRM rekamMedis noRekamMedis nomorRekamMedis medicalRecordNumber mrn',
 'NAMA':'nama namaLengkap namaPasien namaSiswa namaMahasiswa namaResponden fullName patientName',
 'ALAMAT':'alamat alamatRumah alamatLengkap alamatDomisili homeAddress streetAddress',
 'DIAGNOSIS':'diagnosis diagnosa diagnosisMedis diagnosaMedis riwayatPenyakit medicalDiagnosis',
 'NIK':'nik noKtp nomorKtp','HP':'nomorHp noHp phoneNumber','EMAIL':'emailAddress alamatEmail',
 'NPWP':'npwp nomorNpwp','KARTU':'cardNumber creditCardNumber nomorKartuKredit'
}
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
pattern='|'.join(r'\b'+label+(personal if value==text else between)+'(?<'+key+'>'+value+')' for key,(label,value) in rules.items())
secret='|'.join(secrets)
types=base+list(rules)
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
    php+="}\n"
    (root/'plugin/redaksi-id/Policy.php').write_text(php)
    js = """'use strict';
// Generated by build_policy.py. Plain text demo only.
const contextRule = %s;
const credentialRule = new RegExp(%s,'i');
function normalizeSensitive(text){
  return text.replace(/[\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFEFF]/g,'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248));
}
"""%(json.dumps(pattern),json.dumps(secret))
    (root/'dist/policy.js').write_text(js)
if __name__=='__main__':generate()
