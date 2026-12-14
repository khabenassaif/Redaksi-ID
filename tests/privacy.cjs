const assert=require('node:assert/strict'),fs=require('node:fs');
const files=['regions','policy','filter','guard','benchmark','context-model','name-model','names','context','risk','lab'];
const code=files.map(s=>fs.readFileSync('dist/'+s+'.js','utf8')).join('\n');
require('node:vm').runInNewContext(code+'\n'+`
let n=0;
for(const [line] of [...standardCases(),...criticalCases(),...edgeCases()]){
  const a=redact(line),b=hybridRedact(line);
  for(const v of a.values.values())assert(!b.masked.includes(v));
  const score=privacyRisk.inspect(line,b);
  assert(score.score>=privacyRisk.inspect(line,a).score);
  assert(score.score>=0&&score.score<=100);
  n++;
}
assert.equal(n,1084);
assert.equal(privacyRisk.inspect('Tidak ada pola').score,0);
assert.equal(privacyRisk.inspect('OTP: 000000').score,100);
assert.equal(privacyRisk.inspect('a@example.test a@example.test').score,30);
assert.equal(privacyRisk.inspect('a@example.test b@example.test').score,35);
assert.equal(privacyRisk.inspect('0812-0000-1234 a@example.test').score,45);
const imei='IMEI 490154203237518';
assert(privacyRisk.inspect(imei,hybridRedact(imei),['KARTU']).blocked);
assert(privacyRisk.inspect(imei,hybridRedact(imei),['PERANGKAT']).blocked);
assert.equal(hybridRedact('[RUJUKAN_1] pesanan 9999999999999999').masked,'[RUJUKAN_1] pesanan [RUJUKAN_2]');
assert.equal(hybridRedact('uji [at] contoh [dot] test').masked,'[EMAIL_1]');
assert.equal(privacyLab.compare('context')[1].f1,92.86);
for(const k of Object.keys(privacyLab.suites)){
 const [a,b]=privacyLab.compare(k);
 assert(b.f1>=a.f1);
 console.log(k,a.n,a.f1,b.f1);
}
`,{assert,console});
