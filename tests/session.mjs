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
