const {JSDOM}=require('jsdom'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {zipSync,strToU8}=require('fflate');
const setup=(route)=>{
  const d=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#'+route,runScripts:'outside-only'});
  const w=d.window;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  Object.defineProperty(w,'crypto',{value:require('node:crypto').webcrypto});w.TextDecoder=TextDecoder;
  w.addEventListener('error',e=>{console.error('DOM',e.error);process.exitCode=1;});
  for(const s of w.document.querySelectorAll('script[src]')){
    const [name,version]=s.getAttribute('src').split('?v=');
    assert.equal(version,require('node:crypto').createHash('sha256').update(fs.readFileSync('dist/'+name)).digest('hex').slice(0,12));
    vm.runInContext(fs.readFileSync('dist/'+name,'utf8'),d.getInternalVMContext(),{filename:name,importModuleDynamically:specifier=>import('../dist/'+specifier)});
  }
  return w;
};
const w=setup('demo'),q=s=>w.document.querySelector(s),all=s=>[...w.document.querySelectorAll(s)],click=s=>q(s).click();
const nav=s=>{w.history.replaceState(null,'','#'+s);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
const act=s=>{const b=all('#privacyBody button').find(b=>b.textContent===s);assert(b&&!b.disabled,s);return b.onclick();};
const note=()=>q('#privacyBody .noticeBox').textContent;
function buf(name,value){return {name,size:value.length,arrayBuffer:async()=>value.slice().buffer};}
function txt(name,value){return buf(name,strToU8(value));}
const pdfText=s=>{
  const stream='BT /F1 12 Tf 20 200 Td ('+s+') Tj ET';
  const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 420 420] /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'];
  let raw='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n';
  parts.forEach((part,i)=>{xref+=String(raw.length).padStart(10,'0')+' 00000 n \n';raw+=(i+1)+' 0 obj\n'+part+'\nendobj\n';});
  return raw+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+raw.length+'\n%%EOF';
};
async function exercise(){
  nav('makna');assert(!q('#makna').hidden);
  assert.equal(all('#caseSelect option').length,20);
  assert.match(q('#promptA').textContent,/semester 5–8/);
  assert.match(q('#promptB').textContent,/semester 7/);
  let trialCopy='';
  Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{writeText:async text=>{trialCopy=text;}}});
  await q('#copyB').onclick();assert.equal(trialCopy,q('#promptB').textContent);assert.ok(!trialCopy.includes('@'));
  delete w.navigator.clipboard;
  q('#answerB').value='Jadwal skripsi semester 7 dalam 3 hari';q('#answerB').oninput();
  assert.match(q('#resultB').textContent,/3\/3/);
  q('#caseSelect').value='2';q('#caseSelect').onchange();
  assert.equal(q('#answerB').value,'');assert.match(q('#lossB').textContent,/22 tahun/);
  q('#answerA').value='test';nav('panduan');assert.equal(q('#answerA').value,'');
  nav('panduan');assert(!q('#panduan').hidden);
  assert.equal(all('#panduan [data-lesson]').length,3);
  assert.equal(all('#panduan details').length,7);
  const openWriter=hash=>{
    const doc=new JSDOM(fs.readFileSync('dist/tulis.html','utf8'),{url:'https://example.test/tulis'+hash,runScripts:'outside-only'});
    for(const script of doc.window.document.querySelectorAll('script[src]')){
      const file=script.getAttribute('src').split('?')[0];
      vm.runInContext(fs.readFileSync('dist/'+file,'utf8'),doc.getInternalVMContext(),{filename:file});
    }
    return doc.window;
  };
  const before='Ingatkan saya hari Kamis. Email saya rani@example.test.';
  const after='Ingatkan saya hari Kamis. Email saya [EMAIL_1].';
  for(const route of ['panduan','cara-kerja']){
    nav(route);
    const root=q('#'+route+' .messageFlow');
    const img=root.querySelector('img'),mobile=root.querySelector('source');
    assert.equal(root.querySelector('[download]').getAttribute('href'),'alur-pesan.png');
    assert.equal(root.querySelector('a.btn').hash,'#contoh-alur');
    for(const file of [img.getAttribute('src'),mobile.getAttribute('srcset')]){
      const svg=new JSDOM(fs.readFileSync('dist/'+file,'utf8'),{contentType:'image/svg+xml'}).window.document;
      const lines=Array.from(svg.querySelectorAll('text'),el=>el.textContent).join(' ');
      assert(lines.includes(before)&&lines.includes(after));
    }
    const writer=openWriter(root.querySelector('a.btn').hash);
    assert.equal(writer.document.querySelector('#draft').value,before);
    assert.equal(writer.document.querySelector('#output').textContent,after);
    assert(writer.document.querySelector('#copy').disabled);
    writer.close();
  }
  nav('panduan');
  for(const [key,part] of [['kontak','[EMAIL_1]'],['kampus','sebuah perguruan tinggi'],['kampus-rinci','Universitas Contoh'],['tahan','Ada alamat email']]){
    if(key==='kampus-rinci')click('#guideSemantic');else click('[data-lesson='+key+']');
    assert.equal(q('#guideOpen').hash,'#contoh-'+key);
    assert(q('#guideResult').textContent.includes(part),key);
    assert.equal(all('#panduan [aria-pressed="true"]').length,1);
    const win=openWriter(q('#guideOpen').hash),id=k=>win.document.getElementById(k);
    assert.equal(id('draft').value,q('#guideOriginal').textContent);
    if(key==='tahan')assert.equal(id('summary').textContent,'Ditahan');
    else assert.equal(id('output').textContent,q('#guideResult').textContent);
    assert(id('copy').disabled&&id('save').disabled);win.close();
  }
  for(const hash of ['#contoh-unknown','#contoh-kontak?text=unexpected','#contoh-__proto__']){
    const win=openWriter(hash);assert.equal(win.document.querySelector('#draft').value,'');win.close();
  }
  const tour=openWriter('#latihan');assert.match(tour.document.getElementById('walkthrough').textContent,/1 dari 3/);tour.close();
  nav('demo');
  assert.equal(q('#riskNumber').textContent,'45 / 100');click('#run');
  nav('privasi');assert(q('#privacyBody').textContent.includes('disamarkan'));
  nav('privasi/kebijakan');click('#privacyBody .policyList input');click('[data-sample=identitas]');assert(q('#run').disabled);
  nav('privasi/inspeksi');assert(q('#privacyBody').textContent.includes('Ditahan'));assert(!q('#privacyBody').textContent.includes('317101'));
  nav('privasi/lab');assert(q('#privacyBody table').textContent.includes('92,86%'));
  nav('privasi/laporan');assert.equal(all('#privacyBody tbody tr').length,14);assert(!q('#privacyBody').textContent.includes('%%'));
  nav('demo');q('#pesan').value='Kode OTP: 000000';q('#pesan').dispatchEvent(new w.Event('input'));click('[data-mode=monitor]');assert(q('#run').disabled&&q('#salin').disabled);assert(!q('#keluar').textContent.includes('000000'));
  nav('privasi/kebijakan');act('Pulihkan bawaan');click('[data-mode=redaksi]');click('[data-sample=kontak]');
  nav('privasi/agen');assert.equal(all('#privacyLinks a').length,8);
  let blob,filename;
  w.Blob=Blob;w.URL.createObjectURL=obj=>{blob=obj;return 'blob:example';};
  w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){filename=this.download;};
  act('Unduh profil JSON');assert.equal(filename,'izin-redaksi.json');
  const policy=JSON.parse(await blob.text());
  assert.deepEqual(policy,{schema:'redaksi-id/policy-1',scope:'redact',uses:1,minutes:5,hold:[]});
  const {accessPolicy}=await import('../platform/engine.mjs');
  assert.deepEqual(accessPolicy.validate(policy),policy);
  const decision=()=>all('#privacyBody .noticeBox')[1].textContent;
  act('Periksa permintaan');assert.match(decision(),/Ditolak/);
  act('Beri izin');act('Periksa permintaan');await act('Setujui sekali');assert.match(decision(),/disetujui/);
  assert(all('#privacyBody button').find(x=>x.textContent==='Setujui sekali').disabled);
  act('Periksa permintaan');assert.match(decision(),/Ditolak/);
  act('Beri izin');act('Periksa permintaan');
  assert(!q('.outgoingText').textContent.includes('@'));assert.match(q('.outgoingText').textContent,/EMAIL_1/);
  all('#privacyBody select')[2].value='openai';act('Periksa permintaan');assert.match(decision(),/di luar/);
  act('Cabut izin');assert.match(note(),/Belum/);
  nav('privasi/vault');await act('Buat kunci uji');await act('Verifikasi');assert.match(note(),/berhasil/);
  nav('privasi/agen');q('#privacyBody select').value='gemini';act('Beri izin');act('Periksa permintaan');await act('Setujui sekali');assert.match(decision(),/disetujui/);
  act('Beri izin');nav('privasi/vault');await act('Rotasi kunci uji');nav('privasi/agen');assert.match(note(),/Belum/);
  act('Beri izin');const real=w.Date.now;w.Date.now=()=>real()+310000;act('Periksa permintaan');assert.match(decision(),/Ditolak/);w.Date.now=real;
  nav('privasi/vault');act('Hapus kunci');assert.match(note(),/dilepas/);
  nav('privasi/dokumen');act('Coba contoh');assert.match(q('.docResult').value,/EMAIL_1/);
  assert(!q('.docResult').value.includes('@'));assert(all('#privacyBody button').at(-1).disabled);
  click('.reviewBox input');assert(!all('#privacyBody button').at(-1).disabled);act('Bersihkan');assert(!q('.docResult'));
  const input=q('#privacyBody input[type=file]');
  async function upload(f){Object.defineProperty(input,'files',{configurable:true,value:[f]});await input.onchange();}
  const email='demo@example.test';
  for(const ext of ['csv','txt','md']){
    await upload(txt('demo.'+ext,email));assert.equal(q('.docResult').value,'[EMAIL_1]');
  }
  await upload(buf('test.docx',zipSync({'word/document.xml':strToU8('<document><p><t>demo@</t><t>example.test</t></p></document>')})));
  assert.equal(q('.docResult')?.value,'[EMAIL_1]',note());
  await upload(buf('test.xlsx',zipSync({'xl/sharedStrings.xml':strToU8('<sst><si><t>'+email+'</t></si></sst>'),'xl/worksheets/sheet1.xml':strToU8('<worksheet><row><c t="s"><v>0</v></c></row></worksheet>')})));
  assert.equal(q('.docResult')?.value,'[EMAIL_1]',note());
  await upload(txt('test.txt','OTP: 000000'));assert(!q('.docResult'));assert.match(note(),/Ditahan/);
  await upload(txt('test.csv','a'.repeat(24001)));assert.match(note(),/24.000/);
  globalThis.pdfjsWorker=await import('../dist/vendor/pdf.worker.min.mjs');
  await upload(txt('test.pdf',pdfText(email)));assert.equal(q('.docResult')?.value,'[EMAIL_1]',note());
  nav('demo');assert(!q('.docResult'));
  const editor=q('#pesan');
  editor.value='Besok Rani Kuning akan hadir.';editor.dispatchEvent(new w.Event('input'));
  editor.setSelectionRange(6,17);click('#markPrivate');
  assert.equal(editor.value,'Besok [PRIVAT_1] akan hadir.');
  assert(!q('#keluar').textContent.includes('Rani'));
  editor.value='Panggil saya Ari Biru di kelas.';editor.dispatchEvent(new w.Event('input'));
  assert.match(q('#keluar').textContent,/\[NAMA_1\]/);
  nav('privasi/aliran');assert.equal(all('.scenarioGroups button').length,8);
  assert.match(q('.caseReview').textContent,/Sesuai acuan/);assert.match(q('.flowMetrics').textContent,/192 \/ 192/);
  const preset=q('#privacyBody select');preset.value='contact';preset.onchange();
  assert.match(q('.flowMetrics').textContent,/96/);
  act('Unduh 192 hasil CSV');const data=await blob.text();
  assert.equal(data.split('\r\n').length,193);assert(!data.includes('@'));
  nav('privasi/nama');assert.match(q('#privacyBody').textContent,/16 \/ 24/);
  assert.match(q('#privacyBody').textContent,/10 kalimat dalam pilihan/);
  act('Unduh 48 hasil CSV');assert.equal((await blob.text()).split('\r\n').length,49);
  nav('privasi/laporan');act('Unduh JSON');
  const report=JSON.parse(await blob.text());assert.equal(report.egress.length,3);assert.equal(report.names[2].fn,8);
  assert.equal(report.version,'0.8.0');assert(!JSON.stringify(report).includes('Ari Biru'));
  nav('privasi/kebijakan');act('Tahan data kesehatan');
  nav('privasi/agen');act('Unduh profil JSON');
  assert.deepEqual(JSON.parse(await blob.text()).hold,['BPJS','DIAGNOSIS','RM']);
  nav('demo');editor.value='rid_'+'a'.repeat(43);editor.dispatchEvent(new w.Event('input'));assert(q('#run').disabled);
  nav('privasi/dokumen');await (async()=>{
    const f=q('#privacyBody input[type=file]');
    Object.defineProperty(f,'files',{value:[txt('synthetic.txt',editor.value)]});await f.onchange();
    assert(!q('.docResult'));assert.match(note(),/Ditahan/);
  })();
  console.log('OK: beginner guide, writer links, navigation, lab, report, policies, guard, agent, expiry, rotation and six input formats.');
}
exercise().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>w.close());
