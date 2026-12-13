const {JSDOM}=require('jsdom'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {zipSync,strToU8}=require('fflate');
const setup=(route)=>{
  const d=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#'+route,runScripts:'outside-only'});
  const w=d.window;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  Object.defineProperty(w,'crypto',{value:require('node:crypto').webcrypto});w.TextDecoder=TextDecoder;
  w.addEventListener('error',e=>{console.error('DOM',e.error);process.exitCode=1;});
  for(const s of w.document.querySelectorAll('script[src]')){
    const name=s.getAttribute('src');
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
  assert.equal(q('#riskNumber').textContent,'45 / 100');click('#run');
  nav('privasi');assert(q('#privacyBody').textContent.includes('disamarkan'));
  nav('privasi/kebijakan');click('#privacyBody .policyList input');click('[data-sample=identitas]');assert(q('#run').disabled);
  nav('privasi/inspeksi');assert(q('#privacyBody').textContent.includes('Ditahan'));assert(!q('#privacyBody').textContent.includes('317101'));
  nav('privasi/lab');assert(q('#privacyBody table').textContent.includes('92,86%'));
  nav('privasi/laporan');assert.equal(all('#privacyBody tbody tr').length,8);assert(!q('#privacyBody').textContent.includes('%%'));
  nav('demo');q('#pesan').value='Kode OTP: 000000';q('#pesan').dispatchEvent(new w.Event('input'));click('[data-mode=monitor]');assert(q('#run').disabled&&q('#salin').disabled);assert(!q('#keluar').textContent.includes('000000'));
  nav('privasi/kebijakan');act('Pulihkan bawaan');click('[data-mode=redaksi]');click('[data-sample=kontak]');
  nav('privasi/agen');assert.equal(all('#privacyLinks a').length,8);
  const decision=()=>all('#privacyBody .noticeBox')[1].textContent;
  act('Periksa permintaan');assert.match(decision(),/Ditolak/);
  act('Beri izin');act('Periksa permintaan');await act('Setujui sekali');assert.match(decision(),/disetujui/);
  assert(all('#privacyBody button').at(-1).disabled);
  all('#privacyBody select')[2].value='openai';act('Periksa permintaan');assert.match(decision(),/di luar/);
  act('Cabut izin');assert.match(note(),/Belum/);
  nav('privasi/vault');await act('Buat kunci uji');await act('Verifikasi');assert.match(note(),/berhasil/);
  nav('privasi/agen');q('#privacyBody select').value='gemini';act('Beri izin');act('Periksa permintaan');await act('Setujui sekali');assert.match(decision(),/disetujui/);
  nav('privasi/vault');await act('Rotasi kunci uji');nav('privasi/agen');assert.match(note(),/Belum/);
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
  console.log('OK: navigation, lab, report, policies, guard, agent, expiry, rotation and six input formats.');
}
exercise().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>w.close());
