const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const ctx=vm.createContext({});
for (const name of ['regions','policy','filter','guard','benchmark'])vm.runInContext(fs.readFileSync(__dirname+'/../dist/'+name+'.js','utf8'),ctx);
const cases=ctx.criticalCases();
assert.equal(cases.length,64);
const result=ctx.evaluateCases(cases);
const wrong=result.rows.filter(r=>r.fn||r.fp||!r.restored);
assert.deepEqual([...wrong],[]);
assert.equal(Object.keys(result.byType).length,13);
assert.deepEqual({...result.total},{tp:52,fp:0,fn:0});
const hold=['OTP: A123BC','OTP: 000000','Kode OTP saya 123 456','Kode verifikasi 0000','PIN 0000','PIN ATM saya: 000000','CVV: 000','CVC2: 0000','Kata sandi: contoh','password = demo!','passphrase: demo demo','API key: demo','Kunci API = contoh','Token sesi: contoh','access_token=demo','session_id=demo','Bearer contoh12345','O\u200bTP １２３４５６','PIN: 0-0-0-0','kode OTP: 0000; NIM 888777'];
const ordinary=['Bagaimana mengganti kata sandi?','Apa itu kode OTP?','Bagaimana melindungi PIN ATM?','Panduan pengaturan kunci API','Berapa lama token sesi berlaku?','Kode pesanan 111222','CVV terdiri dari tiga angka','Tanggal ujian 22 Mei 2026'];
for(const line of hold)assert.ok(ctx.blockedInput(line),line);
for(const line of ordinary)assert.ok(!ctx.blockedInput(line),line);
const mixed=[
 ['Nama saya Sari Contoh, Rekening: 0812345678','Nama saya [NAMA_1], Rekening: [REKENING_1]'],
 ['Alamat saya Jl. Fiktif 3, Kota Uji','Alamat saya [ALAMAT_1]'],
 ['Nama: Sari Contoh; Rekening: 0812345678; BPJS: 0000000000101','Nama: [NAMA_1]; Rekening: [REKENING_1]; BPJS: [BPJS_1]'],
 ['[RM_1] RM: 99999; RM: 99999; RM: 12345','[RM_1] RM: [RM_2]; RM: [RM_2]; RM: [RM_3]'],
 ['NIM: ００００１２３４\nNo. BPJS: 0\u200b000000123456','NIM: [NIM_1]\nNo. BPJS: [BPJS_1]'],
 ['Diagnosis: Contoh\nTanggal lahir: 12-11-2000\nNIK 3171015102990001','Diagnosis: [DIAGNOSIS_1]\nTanggal lahir: [LAHIR_1]\nNIK [NIK_1]'],
 ['Rekening 0812345678 dan VA 00000012345','Rekening [REKENING_1] dan VA [VA_1]'],
 ['Nama: [NAMA_1]; RM: [RM_1]','Nama: [NAMA_1]; RM: [RM_1]']
];
for(const [line,expected] of mixed)assert.equal(ctx.redact(line).masked,expected);
if(process.argv.includes('--fixtures'))process.stdout.write(JSON.stringify({cases,mixed,hold,ordinary}));
else console.log('Browser policy:',cases.length,'annotated cases,',hold.length,'held,',ordinary.length,'controls,',mixed.length,'mixed cases passed.');
