import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {accessPolicy,contextPrivacy} from '../platform/engine.mjs';
import {createSession,inspectContext} from '../platform/middleware.mjs';
import {JSDOM} from 'jsdom';
import {unzipSync} from 'fflate';
const read=f=>readFileSync(f,'utf8');
const sem=value=>inspectContext(value,{semantic:true});
const signals=['Saya mahasiswa semester 7.','Saya berusia 22 tahun.','Saya kuliah di Universitas Contoh.'];
test('ID and EN generalization preserves purpose and output does not expose a map',()=>{
  const draft='Saya mahasiswa berusia 22 tahun dari Universitas Contoh di Pekanbaru. Tolong tinjau skripsi saya.';
  const out=sem(draft);
  assert.equal(out.text,'Saya mahasiswa berusia 20–29 tahun dari sebuah perguruan tinggi di suatu wilayah. Tolong tinjau skripsi saya.');
  assert(!JSON.stringify(out).includes('Pekanbaru'));
  assert.deepEqual(out.details,[]);assert.equal(out.changes,3);
  assert.equal(sem(out.text).text,out.text);
  assert.equal(sem('I am 31 years old. I study at Green Lane University in Jakarta.').text,'I am 30–39 years old. I study at a higher education institution in a region.');
  assert.equal(sem('Saya ketua BEM dan mahasiswa semester 7.').text,'Saya pengurus organisasi dan mahasiswa semester 5–8.');
  for(const t of ['Kelas dimulai pukul 22.00.','Harga 22 ribu.','Les di hari Senin.','A meeting in May.','Saya belajar 22 tahun.','semester 5–8','I have 22 books.'])assert.equal(sem(t).text,t);
});
test('Review never weakens mandatory blocks or category holds',()=>{
  for(const input of ['Kode OTP: 000000', 'a'.repeat(8193), 'Hubungi uji@example.test','Besok Rani Kuning akan hadir.', '[NAMA_1]']){
    const r=inspectContext(input,{semantic:true,hold:['EMAIL','NAMA']});
    assert.equal(r.text,'');assert.equal(r.status,'blocked');assert.deepEqual(r.details,[]);
  }
  const m=sem('Besok Rani Kuning akan hadir. Hubungi uji@example.test.');
  assert.equal(m.text,'Besok [NAMA_1] akan hadir. Hubungi [EMAIL_1].');
});
test('Separate preview, commit and reset. Duplicate and mixed-session results rejected',()=>{
  const a=createSession(),b=createSession();
  const x=a.preview(signals[0]);
  assert.equal(a.state().turns,0);assert.throws(()=>b.commit(x));assert.throws(()=>a.commit({...x}));
  a.commit(x);assert.throws(()=>a.commit(x));
  a.commit(a.preview(signals[0]));assert.equal(a.state().prior.length,1);
  const old=a.preview(signals[1]);const held=a.preview('Kode OTP: 000000');
  assert.throws(()=>a.commit(held));assert.throws(()=>a.commit(old));assert.equal(a.state().turns,2);
  a.commit(a.preview(signals[1]));assert.equal(a.preview(signals[2]).warning,true);
  const improved=a.preview(signals[2],{semantic:true});assert(!improved.warning);
  a.commit(improved);assert.deepEqual(a.state().prior,['semester','age']);
  assert(!JSON.stringify(a.state()).includes('Contoh'));assert.equal(b.state().turns,0);
  a.commit(a.preview(signals[2]));assert(a.preview('Pesan biasa.',{semantic:true}).warning);
  const pending=a.preview('Draf baru');a.reset();assert.throws(()=>a.commit(pending));assert.deepEqual(a.state().prior,[]);
});
test('A preview becomes invalid 15 minutes after the latest recorded turn',()=>{
  let now=1000;
  const ctx=runInNewContext(read('dist/session.js')+';contextPrivacy',{Date:{now:()=>now},accessPolicy});
  const s=ctx.createSession();s.commit(s.preview(signals[0]));now+=899999;
  const pending=s.preview(signals[1]);assert.equal(pending.turns,1);
  now++;assert.throws(()=>s.commit(pending));assert.equal(s.state().turns,0);
});
test('Offline guided exercise records only reviewed messages and revokes previous approval',()=>{
  const archive=unzipSync(readFileSync('dist/redaksi-portabel.zip'));
  const w=new JSDOM(Buffer.from(archive['Redaksi-ID.html']).toString(),{url:'file:///Redaksi-ID.html',runScripts:'dangerously'}).window;
  try{
    const q=id=>w.document.getElementById(id);
    q('tryTurns').click();assert(q('record').disabled);
    for(const count of [1,2]){
      q('review').click();q('record').click();assert(q('record').disabled);
      assert(q('turns').textContent.startsWith(String(count)));
    }
    assert(q('trace').classList.contains('warning'));
    q('review').click();q('semantic').click();assert(q('record').disabled);
    assert(!q('trace').classList.contains('warning'));assert(!q('output').textContent.includes('Universitas Contoh'));
    assert(!q('traces').textContent.includes('22'));
    q('review').click();q('record').click();assert(q('turns').textContent.startsWith('3'));
    q('forget').click();assert(q('turns').textContent.startsWith('0'));assert.equal(q('traces').querySelectorAll('[data-state=tercatat]').length,0);
  }finally{w.close();}
});
test('Exactly 48 bilingual name fixtures and 24 labelled spans, scored independently of the old suite',()=>{
  const report=runInNewContext(read('dist/name-lab.js')+';nameLab.run()',{accessPolicy});
  const total=report.metrics.at(-1);
  assert.equal(total.total,48);assert.equal(total.tp+total.fn,24);
  assert.equal(new Set(report.rows.map(x=>x.input)).size,48);
  assert(total.tp>=16&&total.fp<=2);
  console.log('Name challenge',JSON.stringify(total));
});

import {lab,offline,compareReplies} from '../research/utility.mjs';
import {prepareLocalReply} from '../platform/middleware.mjs';
test('Adaptive keeps academic details and rule thresholds, handles exclusions and runs holds first',()=>{
  const value=lab.rows[0].text;
  const a=inspectContext(value,{adaptive:true});
  assert.deepEqual(a.kept,['semester']);
  assert.equal(a.omitted,1);
  assert.match(a.text,/semester 7 berusia 20–29 tahun di sebuah perguruan tinggi/);
  assert.ok(a.text.includes('3 hari'));assert.ok(!a.text.includes('Email'));
  const chosen=inspectContext(value,{adaptive:true,keep:['age']});
  assert.match(chosen.text,/semester 5–8 berusia 22 tahun/);
  assert.match(inspectContext(lab.rows[2].text,{adaptive:true}).text,/batas usia 23 tahun/);
  for(const opts of [{hold:['EMAIL']},{keep:['EMAIL']},{keep:['age','age']},{keep:'age'},{semantic:true},{adaptive:'yes'}]){
    const out=inspectContext(value,{adaptive:true,...opts});assert.equal(out.status,'blocked');assert.equal(out.text,'');
  }
  assert.equal(inspectContext(value+' OTP: 000000',{adaptive:true}).status,'blocked');
  for(const t of ['Tulis surat bimbingan.','Bantu buat jadwal kuliah dan sertakan email.','Bantu skripsi. Kirim email.']){
    const out=inspectContext(t+' Email saya x@example.test.',{adaptive:true});
    assert.equal(out.omitted,0);assert.match(out.text,/\[EMAIL_1\]/);
  }
  assert.equal(inspectContext('Bantu skripsi. Email saya a@example.test. Tolong ulangi.',{adaptive:true}).omitted,0);
});
test('A third clue is automatically generalized, including explicit selections',()=>{
  const s=createSession();
  s.commit(s.preview('Saya berusia 22 tahun di Universitas Contoh.'));
  for(const keep of [null,['semester']]){
    const out=s.preview(lab.rows[0].text,{adaptive:true,keep});
    assert.equal(out.limited,true);assert.deepEqual(out.kept,[]);assert.match(out.text,/semester 5–8/);
  }
  s.reset();assert.deepEqual(s.preview(lab.rows[0].text,{adaptive:true}).kept,['semester']);
});
test('One local name, isolated by draft, fail closed when altered, repeated, expired or held',t=>{
  const value=lab.rows[1].text;
  const a=prepareLocalReply(value),b=prepareLocalReply(value);
  assert.ok(a&&b);assert.notEqual(a.prompt,b.prompt);assert.match(a.prompt,/penanda nama persis satu kali/);
  const tag=a.prompt.match(/\[NAMA_[A-P]{24}\]/)[0];
  assert.ok(!JSON.stringify(a).includes('Rani'));
  assert.equal(b.restore('Hai '+tag),null);
  for(const reply of ['[NAMA_1]',tag+tag,'<em>'+tag+'</em>','https://example.test/'+tag,'OTP 000000 '+tag,tag+' [EMAIL_1]',tag+' contact@example.test',tag+' \u200b',null]){
    assert.equal(a.restore(reply),null);
  }
  assert.equal(a.restore('Hai '+tag),'Hai Rani Kuning');
  assert.equal(a.restore('Hai '+tag),null);b.clear();assert.equal(b.restore(b.prompt),null);
  assert.equal(prepareLocalReply(value,{hold:['NAMA']}),null);
  assert.equal(inspectContext(a.prompt,{hold:['NAMA']}).status,'blocked');
  for(const v of [value+' [NAMA_1]',value+' Email saya x@example.test.',value+' OTP 000000','Email saya x@example.test.'])assert.equal(prepareLocalReply(v),null);
  const c=prepareLocalReply(value);t.mock.method(Date,'now',()=>c.expires);
  assert.equal(c.restore(c.prompt),null);
});
test('Utility scoring excludes interval endpoints and response runner uses only synthetic prompts',async()=>{
  const {results:r}=offline(1);
  assert.equal(r.raw.factsRetained,55);assert.equal(r.raw.privateTermsVisible,21);
  assert.equal(r.strict.privateTermsVisible,0);assert.equal(r.adaptive.privateTermsVisible,0);
  assert.equal(r.adaptive.factsRetained,51);assert.equal(r.strict.factsRetained,39);
  assert.ok(lab.score(lab.rows[18],'semester 1–4').missing.includes('semester 1'));
  assert.ok(lab.score(lab.rows[16],'10–19 years old').missing.includes('19 years old'));
  const res=await compareReplies(async text=>text);
  assert.equal(res.requests,60);
  assert.equal(res.byMode.adaptive.matched,r.adaptive.factsRetained);assert.equal(res.byMode.raw.visible,21);
  assert.ok(!JSON.stringify(res).includes('@'));
});
