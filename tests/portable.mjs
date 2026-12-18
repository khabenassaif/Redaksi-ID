import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {unzipSync} from 'fflate';
import {JSDOM} from 'jsdom';
import {screen,screenReply} from '../platform/middleware.mjs';
import {accessPolicy} from '../platform/engine.mjs';
const read=path=>readFileSync(path,'utf8');
const tmp=mkdtempSync(join(tmpdir(),'redaksi06-'));
after(()=>rmSync(tmp,{recursive:true,force:true}));
function archive(key){
  const files=unzipSync(readFileSync('dist/redaksi-'+key+'.zip'));
  for(const [name,value] of Object.entries(files)){
    assert.match(name,/^[\w.-]+$/);
    assert(!/\.(grant|pem|vault|key)$|^\.env/.test(name));
    writeFileSync(join(tmp,name),value);
  }
  return files;
}
const sdk=archive('sdk'),offline=archive('portabel'),extension=archive('extension');
const html=read(join(tmp,'Redaksi-ID.html'));
const api=await import(pathToFileURL(join(tmp,'redaksi.mjs')));
const dom=()=>new JSDOM(html,{url:'file:///Redaksi-ID.html',runScripts:'dangerously',beforeParse(w){
  w.TextDecoder=TextDecoder;w.confirm=()=>true;
}});
const email='uji@example.test',otp='Kode OTP: 000000',person='Panggil saya Rani Biru.';
test('Offline HTML uses only its hashed script, style and packaged font',()=>{
  assert.equal(Object.keys(offline).length,4);
  const doc=new JSDOM(html).window.document;
  const ids=Array.from(doc.querySelectorAll("[id]"),el=>el.id);assert.equal(new Set(ids).size,ids.length);
  const csp=doc.querySelector('meta[http-equiv]').content;
  for(const tag of ['script','style']){
    assert.equal(doc.querySelectorAll(tag).length,1);
    const hash=createHash('sha256').update(doc.querySelector(tag).textContent).digest('base64');
    assert(csp.includes(tag+"-src 'sha256-"+hash+"'"));
  }
  assert(csp.includes("connect-src 'none'"));
  assert(!doc.querySelector('[src],a[href],link[href]'));
  assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|sendBeacon)\b/.test(doc.querySelector('script').textContent));
});
test('Offline review gate, privacy rules, manual mask, clipboard and page cleanup',async()=>{
  const w=dom().window,q=id=>w.document.getElementById(id);
  let copied='';
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>{copied=s;}}});
  q('example').click();assert(q('output').textContent.includes('[NAMA_1]'));
  assert(q('copy').disabled&&q('save').disabled);
  q('review').click();await q('copy').onclick();assert.equal(copied,screen(q('draft').value).text);
  assert(!copied.includes('@'));assert(!copied.includes('Rani'));
  q('policy').value='contact';q('policy').onchange();
  assert(q('review').disabled&&q('copy').disabled&&q('save').disabled);
  q('draft').value='Besok Rani Biru hadir.';q('draft').oninput();
  q('draft').setSelectionRange(6,15);q('mask').click();assert.equal(q('output').textContent,'Besok [PRIVAT_1] hadir.');
  q('review').click();q('draft').value=otp;await q('copy').onclick();
  assert(q('save').disabled&&!copied.includes('000000'));assert(!q('output').textContent.includes('000000'));
  q('draft').value='a'.repeat(8193);q('draft').oninput();assert(q('review').disabled);
  q('clear').click();assert.equal(q('draft').value,'');
  q('example').click();w.dispatchEvent(new w.Event('pagehide'));assert.equal(q('draft').value,'');
  w.close();
});
test('UTF-8 file import rejects unknown formats, stale reads and exports only reviewed TXT',async()=>{
  const w=dom().window,q=id=>w.document.getElementById(id);
  const upload=(name,body,read=async()=>Buffer.from(body))=>q('upload').onchange({target:{files:[{name,size:body.length,arrayBuffer:read}]}});
  await upload('memo.md',email);assert.equal(q('output').textContent,'[EMAIL_1]');
  await upload('memo.pdf',otp);assert.equal(q('draft').value,email);assert(q('copy').disabled);
  let finish;
  const waiting=upload('late.txt',email,()=>new Promise(resolve=>{finish=resolve;}));
  q('clear').click();finish(Buffer.from(email));await waiting;assert.equal(q('draft').value,'');
  await upload('memo.txt',person);let blob;
  w.URL.createObjectURL=v=>(blob=v,'blob:test');w.HTMLAnchorElement.prototype.click=()=>{};
  q('review').click();q('save').click();assert(blob);
  const result=await new Promise(resolve=>{const r=new w.FileReader();r.onload=()=>resolve(r.result);r.readAsText(blob);});
  assert.equal(result,screen(person).text);w.close();
});
test('Web SDK matches gateway on sensitive input, typed policies and replies',async()=>{
  assert.equal(Object.keys(sdk).length,9);
  const session=api.createSession();
  session.commit(session.preview('Saya berusia 21 tahun.'));
  assert.deepEqual(session.state().prior,['age']);
  assert.equal(api.inspectContext('semester 6',{semantic:true}).text,'semester 5–8');
  for(const text of [otp,email,person,'BPJS: 0000011000001','[BPJS_1]', 'Pesan biasa','A'.repeat(8193),null]){
    for(const rules of [[],['EMAIL'],['BPJS'],['RM'],['UNKNOWN']]){
      assert.deepEqual(api.screen(text,rules),screen(text,rules));
      assert.deepEqual(api.screenReply(text,rules),screenReply(text,rules));
    }
  }
  let calls=0;
  const run=api.protect(async s=>{calls++;assert.equal(s,'[EMAIL_1]');return 'Email '+email;});
  assert.equal((await run(otp)).status,'blocked');assert.equal(calls,0);
  assert.equal((await run(email)).text,'Email [EMAIL_1]');assert.equal(calls,1);
});
test('Website example uses safe text output and invalidates stale previews',async()=>{
  const w=new JSDOM(read(join(tmp,'contoh.html'))).window;
  globalThis.document=w.document;
  try{
    await import(pathToFileURL(join(tmp,'contoh.mjs')));
    const q=id=>w.document.getElementById(id);q('filter').click();
    assert.equal(q('result').textContent,screen(q('draft').value).text);
    q('hold').click();assert(!q('result').textContent.includes('[EMAIL_1]'));q('filter').click();
    assert.match(q('result').textContent,/Ditahan/);
  }finally{delete globalThis.document;w.close();}
});
test('CLI stdin and exit status distinguish held text, malformed data and safe output',()=>{
  const cli=(input,...flags)=>spawnSync(process.execPath,['redaksi-cli.mjs',...flags],{cwd:tmp,input,encoding:'utf8'});
  assert.deepEqual(JSON.parse(cli(person).stdout),screen(person));
  const all='EMAIL,HP,NIK,KARTU,NPWP,KK,PASPOR,SIM,PLAT,NIM,NISN,NAMA,LAHIR,ALAMAT,REKENING,VA,BPJS,RM,DIAGNOSIS,PERANGKAT,RUJUKAN';
  for(const r of [cli(email,'--hold='+all),cli(email,'--hold=EMAIL'),cli(otp),cli('<script>contoh</script>','--reply')]){
    assert.equal(r.status,2);assert.equal(JSON.parse(r.stdout).text,'');assert.equal(r.stderr,'');
  }
  for(const r of [cli(Buffer.from([255])),cli(email,'--bad'),cli('a'.repeat(40000))]){
    assert.equal(r.status,1);assert.equal(r.stdout,'');assert(!r.stderr.includes(email));
  }
});
test('Extension ZIP uses the same detector and does not expand site permissions',async()=>{
  const manifest=JSON.parse(read(join(tmp,'manifest.json')));
  // alarms and storage (session memory for the conversation) show no warning when installed; no site access.
  assert.deepEqual(manifest.permissions,['activeTab','alarms','contextMenus','scripting','storage']);
  assert(!manifest.host_permissions&&!manifest.optional_host_permissions&&!manifest.content_scripts);
  for(const file of [manifest.background.service_worker,...Object.values(manifest.icons)])assert(extension[file]?.length>100,file);
  assert.deepEqual(Buffer.from(extension['engine.mjs']),readFileSync('platform/engine.mjs'));
  const w=new JSDOM(read(join(tmp,'popup.html'))).window;
  globalThis.document=w.document;
  try{
    await import(pathToFileURL(join(tmp,'popup.mjs')));
    const q=id=>w.document.getElementById(id);
    q('input').value=person+' '+email;q('input').dispatchEvent(new w.Event('input'));
    assert.equal(q('preview').textContent,screen(q('input').value).text);
    q('input').value='Saya berusia 22 tahun. '+email;
    q('semantic').click();assert(q('preview').textContent.includes('20–29 tahun'));
    q('policy').value='contact';q('policy').onchange();assert(q('copy').disabled&&q('insert').disabled);
    q('clear').click();assert.equal(q('input').value,'');
  }finally{delete globalThis.document;w.close();}
});
test('Text for the popup goes only to the tab it came from, once, and expires',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const on={},hear=name=>({addListener:fn=>{on[name]=fn;}}),done=async()=>{};
  globalThis.chrome={runtime:{id:'kami',onInstalled:hear('installed'),onMessage:hear('message')},contextMenus:{onClicked:hear('menu')},commands:{onCommand:hear('command')},
    storage:{session:{get:async()=>({}),set:done,remove:done}},alarms:{create:done,clear:done,onAlarm:hear('alarm')},tabs:{onRemoved:hear('removed')},
    scripting:{executeScript:async()=>{throw Error('locked page');}},action:{openPopup:done,setBadgeText:done,setTitle:done}};
  const ask=tabId=>{let got;on.message({ask:'waiting',tabId},{id:'kami'},x=>{got=x;});return got?.text;};
  try{
    await import(pathToFileURL(join(tmp,'background.mjs')));
    const pick=async(id,text)=>{on.menu({menuItemId:'samarkan',frameId:0,selectionText:text},{id});for(let i=0;i<9;i++)await null;};
    await pick(1,'teks tab satu');assert.equal(ask(2),undefined);assert.equal(ask(1),'teks tab satu');assert.equal(ask(1),undefined);
    await pick(1,'satu');await pick(2,'dua');assert.equal(ask(1),'satu');assert.equal(ask(2),'dua');
    await pick(1,'teks lama');t.mock.timers.tick(60001);assert.equal(ask(1),undefined);
    on.message({ask:'waiting',tabId:1},{id:'lain'},()=>assert.fail('other extensions get nothing'));
  }finally{delete globalThis.chrome;}
});
test('Conversation memory stays per tab and site, in session memory only, and is forgotten',async t=>{
  const start=Date.UTC(2026,11,18,3),minute=60*1000;
  t.mock.timers.enable({apis:['Date','setTimeout'],now:start});
  const on={},hear=name=>({addListener:fn=>{on[name]=fn;}}),done=async()=>{},copy=x=>JSON.parse(JSON.stringify(x));
  const store={},alarms={};let local=0;
  const session={get:async key=>key==null?copy(store):Object.fromEntries([].concat(key).filter(k=>k in store).map(k=>[k,copy(store[k])])),
    set:async items=>{Object.assign(store,copy(items));},remove:async key=>{for(const k of [].concat(key))delete store[k];}};
  let page={},shown=null;
  globalThis.chrome={runtime:{id:'kami',onInstalled:hear('installed'),onMessage:hear('message')},contextMenus:{onClicked:hear('menu')},commands:{onCommand:hear('command')},
    storage:{session,local:{get:async()=>{local++;return {};},set:async()=>{local++;}}},
    alarms:{create:async(name,info)=>{alarms[name]=info;},clear:async name=>{delete alarms[name];return true;},onAlarm:hear('alarm')},tabs:{onRemoved:hear('removed')},
    scripting:{executeScript:async({files,args})=>files?[]:args?(shown=args[1],[{frameId:0}]):[{frameId:0,result:{text:page.text,password:false,focus:'here',origin:page.origin}}]},
    action:{openPopup:done,setBadgeText:done,setTitle:done}};
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
  const open=async(tab,text,origin='https://chatgpt.com')=>{page={text,origin};shown=null;on.menu({menuItemId:'samarkan',frameId:0,selectionText:text},{id:tab});await settle();return shown;};
  const tell=async(message,sender)=>{let got;on.message(message,{id:'kami',...sender},x=>{got=x;});await settle();return got;};
  const content=(tab,origin='https://chatgpt.com')=>({tab:{id:tab},frameId:0,origin,url:origin+'/c/1'});
  const popup={url:'chrome-extension://kami/popup.html'};
  const sent=r=>r.parts.map(p=>p.token?p.token+(p.note?' ('+p.note+')':''):p.text).join('');
  const pairs=[['[NAMA_1]','Budi Santoso'],['[NAMA_2]','Siti Rahma','perempuan']];
  try{
    await import(pathToFileURL(join(tmp,'background.mjs'))+'?memori');
    let r=await open(1,'Saya Budi Santoso, tolong buatkan surat izin untuk Siti Rahma.');
    assert.equal(sent(r),'Saya [NAMA_1], tolong buatkan surat izin untuk [NAMA_2].');assert.equal(r.remembered,0);
    // Nothing is kept before the user copies or replaces the text.
    assert.deepEqual(store,{});
    await tell({ask:'ingat',pairs},content(1));
    assert.deepEqual(Object.values(alarms).map(a=>a.when),[start+30*minute]);
    r=await open(1,'Siti Rahma sudah sembuh, HP 0812-3456-7890.');
    assert.equal(sent(r),'[NAMA_2] sudah sembuh, HP [HP_1].');assert.equal(r.remembered,2);
    // Another tab or another site does not share it.
    assert.equal((await open(2,'Siti Rahma sudah sembuh.')).status,'unmatched');
    assert.equal((await open(1,'Siti Rahma sudah sembuh.','https://gemini.google.com')).status,'unmatched');
    r=await open(1,'Dengan hormat, [NAMA_1] memohon izin untuk [NAMA_2].');
    assert.equal(r.status,'restore');assert.equal(r.parts.map(p=>p.original??p.text).join(''),'Dengan hormat, Budi Santoso memohon izin untuk Siti Rahma.');
    // Hints are on in the bar, and the gender seen earlier is kept.
    assert.equal(sent(await open(1,'Write a reference letter in English for Siti Rahma.')),'Write a reference letter in English for [NAMA_2] (female).');
    // Only this extension's own page script adds to memory, and only checked pairs.
    await tell({ask:'ingat',pairs:[['[NAMA_3]','Orang Lain']]},{...content(1),id:'lain'});
    await tell({ask:'ingat',pairs:[['[NAMA_3]','Orang Lain']]},popup);
    await tell({ask:'ingat',pairs:[['NAMA_3','Orang Lain'],['[NAMA_4]','x'.repeat(300)],['[NAMA_5]',{}],['[NAMA_6]','Rani','tidak tahu']]},content(1));
    await tell({ask:'ingat',pairs:'bukan daftar'},content(1));
    assert.equal((await open(1,'Halo [NAMA_1]')).remembered,2);
    // Using it keeps it. After 30 quiet minutes it is gone, by the alarm or when read late.
    t.mock.timers.tick(29*minute);for(const name of Object.keys(alarms))on.alarm({name});await settle();
    assert.equal((await open(1,'Halo [NAMA_1]')).status,'restore');
    t.mock.timers.tick(31*minute);
    assert.equal((await open(1,'Halo [NAMA_1]')).status,'unmatched');
    await tell({ask:'ingat',pairs},content(1));t.mock.timers.tick(31*minute);for(const name of Object.keys(alarms))on.alarm({name});await settle();
    assert.deepEqual(store,{});
    // Closing the tab forgets it.
    await tell({ask:'ingat',pairs},content(1));assert.notDeepEqual(store,{});
    on.removed(1);await settle();assert.deepEqual(store,{});assert.deepEqual(alarms,{});
    // Lupakan from the bar clears its own tab only; the popup names the tab.
    await tell({ask:'ingat',pairs},content(4));
    await tell({ask:'lupakan',tabId:4},content(5));assert.notDeepEqual(store,{});
    assert.deepEqual(await tell({ask:'lupakan'},content(4)),{ok:true});assert.deepEqual(store,{});
    await tell({ask:'ingat',pairs},content(3));
    assert.deepEqual(await tell({ask:'lupakan',tabId:3},popup),{ok:true});assert.deepEqual(store,{});
    // At most 200 pairs, the newest.
    await tell({ask:'ingat',pairs:Array.from({length:250},(_,i)=>['[DATA_'+(i+1)+']','kata'+i])},content(6));
    assert.equal((await open(6,'Halo')).remembered,200);
    assert.equal(sent(await open(6,'kata0 dan kata249')),'kata0 dan [DATA_250]');
    assert.equal(local,0);
  }finally{delete globalThis.chrome;}
});
test('The popup forgets the conversation of its tab on request',async()=>{
  const w=new JSDOM(read(join(tmp,'popup.html'))).window,sent=[];
  globalThis.document=w.document;globalThis.chrome={runtime:{sendMessage:async message=>{sent.push(message);return message.ask==='lupakan'?{ok:true}:null;}},tabs:{query:async()=>[{id:7}]}};
  try{
    await import(pathToFileURL(join(tmp,'popup.mjs'))+'?lupa');await new Promise(setImmediate);
    const button=w.document.getElementById('forget');
    assert.equal(button.textContent,'Lupakan obrolan di tab ini');
    button.click();for(let i=0;i<4;i++)await new Promise(setImmediate);
    assert.deepEqual(sent.at(-1),{ask:'lupakan',tabId:7});
    assert.match(w.document.getElementById('note').textContent,/dilupakan/);
  }finally{delete globalThis.document;delete globalThis.chrome;w.close();}
});
test('A late reply never replaces what the user already typed in the popup',async()=>{
  const w=new JSDOM(read(join(tmp,'popup.html'))).window;let answer;
  globalThis.document=w.document;globalThis.chrome={runtime:{sendMessage:()=>new Promise(done=>{answer=done;})},tabs:{query:async()=>[{id:1}]}};
  try{
    await import(pathToFileURL(join(tmp,'popup.mjs'))+'?late');await new Promise(setImmediate);
    const input=w.document.getElementById('input');input.value='tulisan baru';input.dispatchEvent(new w.Event('input'));
    answer({text:'teks dari halaman'});await new Promise(setImmediate);assert.equal(input.value,'tulisan baru');
  }finally{delete globalThis.document;delete globalThis.chrome;w.close();}
});
test('Review pieces keep the original text and never return an original for held text',async()=>{
  const {contextPrivacy}=await import('../platform/engine.mjs'),join=r=>r.parts.map(p=>p.text).join('');
  for(const text of ['Halo, saya Budi Santoso. HP 0812-3456-7890 ya','Saya Rani Biru 👨‍👩‍👧 ½ porsi… \r\nHP 0812\u200b-3456-7890','ﬁle milik Siti Rahma','Besok kita belajar']){
    const r=contextPrivacy.review(text);
    assert.equal(join(r),text);assert.equal(r.status,r.parts.some(p=>p.token)?'masked':'unmatched');
    assert.equal(r.parts.map(p=>p.token??p.text.normalize('NFKC').replace(/\p{Cf}/gu,'')).join(''),accessPolicy.screen(text).text);
  }
  for(const [text,status,reason] of [['Kode OTP: 000000','blocked','secret'],['{"nama":"Budi"}','blocked','format'],['a '.repeat(5000),'blocked','long'],[' ','empty',''],[null,'empty','']])
    assert.deepEqual(contextPrivacy.review(text),{status,reason,parts:[]});
});
test('Integration links and web SDK examples switch with the selected platform',()=>{
  const w=new JSDOM(read('dist/index.html'),{url:'https://example.test/#integrasi',runScripts:'outside-only'}).window;
  const q=id=>w.document.getElementById(id);
  w.eval(['regions','policy','filter','guard','portable','context-model','name-model','names','context','risk','bridge','session','integrations'].map(f=>read('dist/'+f+'.js')).join('\n'));
  assert(!q('writeNow').hidden);assert.match(q('getPackage').href,/redaksi-portabel\.zip\?v=[a-f0-9]{12}$/);
  for(const b of w.document.querySelectorAll('[data-platform]')){
    b.click();const key=b.dataset.platform;
    assert.equal(q('specific').hidden,key!=='wp');
    assert.equal(q('writeNow').hidden,key!=='tulis');
    assert.equal(q('sdkHelp').hidden,key!=='sdk');
    assert(readFileSync('dist/'+q('getPackage').getAttribute('href').split('?')[0]).length>100);
    if(key==='sdk'){
      q('sdkLang').value='py';q('sdkLang').onchange();assert.match(q('sdkExample').textContent,/from redaksi/);
      q('toggleSecret').click();assert.equal(JSON.parse(q('verdictBody').textContent).text,'');
    }
  }
  w.close();
});
test('Beginner guide works offline, including correcting a held message and declining replacement',()=>{
  const {window:w}=dom(),q=id=>w.document.getElementById(id),lesson=name=>w.document.querySelector('[data-guide="'+name+'"]').click();
  assert(!w.document.querySelector('#firstHelp a'));
  lesson('kontak');assert(q('output').textContent.includes('[EMAIL_1]'));assert(q('copy').disabled);
  assert(q('output').textContent.includes('[NAMA_1]'));assert(!q('lesson').hidden);
  const original=q('draft').value;w.confirm=()=>false;lesson('kampus');assert.equal(q('draft').value,original);
  w.confirm=()=>true;lesson('kampus');assert(q('semantic').checked&&q('output').textContent.includes('20–29 tahun'));
  q('semantic').click();assert(q('output').textContent.includes('Universitas Contoh'));assert(q('lesson').hidden);
  lesson('tahan');assert.equal(q('summary').textContent,'Ditahan');assert(q('review').disabled);
  q('draft').value=q('draft').value.split(' Pendaftaran')[0];q('draft').oninput();
  assert.equal(q('output').textContent,q('draft').value);assert(!q('review').disabled);
  q('review').click();assert(!q('copy').disabled);q('clear').click();assert(q('copy').disabled);w.close();
});
test('Offline workflow has both layouts, intact local references and a working email example',()=>{
  const {window:w}=dom(),doc=w.document;
  const drawings=doc.querySelectorAll('.writerFlow svg');
  assert.equal(drawings.length,2);
  for(const svg of drawings){
    for(const el of svg.querySelectorAll('use')){
      const ref=el.getAttribute('xlink:href');
      assert(ref.startsWith('#')&&svg.querySelector(ref));
    }
    for(const el of svg.querySelectorAll('[fill^="url("],[stroke^="url("]')){
      const ref=[el.getAttribute('fill'),el.getAttribute('stroke')].find(v=>v?.startsWith('url('));
      assert(svg.querySelector(ref.slice(4,-1)));
    }
  }
  doc.querySelector('#firstHelp').open=true;
  doc.querySelector('[data-guide="alur"]').click();
  assert.equal(doc.querySelector('#output').textContent,'Ingatkan saya hari Kamis. Email saya [EMAIL_1].');
  assert(doc.querySelector('#copy').disabled);w.close();
});

test('Writer preserves useful context, resets manual choices and rechecks the approval shortcut',async t=>{
  const w=dom().window,q=id=>w.document.getElementById(id);
  t.after(()=>w.close());
  let copied='';
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>{copied=s;}}});
  w.document.querySelector('[data-guide="skripsi"]').click();
  assert.ok(q('adaptive').checked);assert.ok(!q('quick').hidden);
  assert.match(q('output').textContent,/semester 7/);assert.match(q('output').textContent,/3 hari/);
  q('compare').open=true;q('compare').ontoggle();assert.match(q('strictText').textContent,/semester 5–8/);
  q('quick').click();assert.equal(copied,q('output').textContent);assert.ok(!copied.includes('@'));
  q('choices').querySelector('[value=semester]').click();
  assert.ok(q('copy').disabled);assert.match(q('output').textContent,/semester 5–8/);
  q('choices').querySelector('[value=age]').click();assert.match(q('output').textContent,/22 tahun/);
  q('draft').value+=' ';q('draft').oninput();assert.ok(!q('output').textContent.includes('22 tahun'));
  q('output').textContent='unreviewed';copied='';q('quick').click();assert.equal(copied,'');
  q('policy').value='contact';q('policy').onchange();assert.ok(q('quick').hidden&&q('copy').disabled);
  q('semantic').click();assert.ok(!q('adaptive').checked);
});
test('Offline restoration is local, opt-in and revoked when input changes',t=>{
  const w=dom().window,q=id=>w.document.getElementById(id);
  t.after(()=>w.close());
  w.document.querySelector('[data-guide="surat"]').click();
  assert.ok(!q('replyOption').hidden);assert.ok(q('answerBox').hidden);
  q('replyMode').click();const safe=q('output').textContent;
  assert.match(safe,/\[NAMA_[A-P]{24}\]/);assert.ok(!safe.includes('Rani'));
  q('review').click();assert.ok(!q('answerBox').hidden);
  q('reply').value='Hai [NAMA_1]';q('reply').oninput();
  assert.ok(!q('localResult').textContent.includes('Rani'));
  q('simulateReply').click();assert.match(q('localResult').textContent,/Rani Kuning/);
  assert.equal(q('output').textContent,safe);
  q('draft').oninput();assert.ok(q('answerBox').hidden&&!q('replyMode').checked);
  assert.equal(q('localResult').textContent,'');assert.equal(q('reply').value,'');
});
