// Live preview in the visitor's browser: the bundled engine and the field script.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const dir=__dirname+'/../plugin/redaksi-id/assets/';
const engine=fs.readFileSync(dir+'engine.js','utf8'),preview=fs.readFileSync(dir+'preview.js','utf8');
// The chat fields the plugin itself hands to the page.
const SELECTOR=fs.readFileSync(dir+'../redaksi-id.php','utf8').match(/const PREVIEW_SELECTOR = '([^']+)';/)[1];

// 1. The bundled engine gives the same answers as the shared test cases (no drift from dist/).
const ctx=vm.createContext({window:{}});
vm.runInContext(engine,ctx);
const E=ctx.window.RedaksiIDEngine;
assert.ok(E && typeof E.redact==='function' && typeof E.hybridRedact==='function','engine exposes redact and hybridRedact');
assert.equal(Object.keys(ctx).filter(k=>k!=='window').length,0,'engine leaks no globals');
for(const [set,run] of [['unlabeled',t=>E.redact(t).masked],['people',t=>E.hybridRedact(t).masked]])
  for(const [input,want] of JSON.parse(fs.readFileSync(__dirname+'/'+set+'.json','utf8')))
    assert.equal(run(input),want,`engine ${set}: ${input}`);

// Long runs of spaces are matched in linear time, up to the longest text the preview accepts.
for(const start of ['Budi Santoso','Budi Santoso no','Budi Santoso WA','Salam','Saya Budi','untuk Budi','Nopol B 1234 Budi Santoso']){
  const text=start+' '.repeat(19000)+'x',began=process.hrtime.bigint();E.hybridRedact(text);
  const ms=Number(process.hrtime.bigint()-began)/1e6;assert.ok(ms<250,`"${start}" and 19,000 spaces took ${ms.toFixed(0)} ms`);
}

// 2. The field script never talks to the network.
for(const api of ['fetch(','XMLHttpRequest','sendBeacon','WebSocket','EventSource','.src=','innerHTML'])
  assert.ok(!preview.includes(api),'preview.js must not use '+api);

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function page(config,html){
  const dom=new JSDOM(`<!doctype html><body>${html}</body>`,{runScripts:'outside-only'});
  const w=dom.window;
  w.redaksiIdPreview=Object.assign({selector:SELECTOR,names:true,labels:[],
    one:'1 personal data item will be masked before sending.',other:'%d personal data items will be masked before sending.',note:'Preview only.'},config);
  w.eval(engine);w.eval(preview);
  const type=async(el,text)=>{el.value=text;el.dispatchEvent(new w.Event('input',{bubbles:true}));await sleep(320);return el.nextElementSibling;};
  return {w,type};
}

(async()=>{
  // 3. A matching field gets a status panel with the masked text and a count.
  let {w,type}=await page({},'<div class="mwai-input"><textarea id="a"></textarea></div><textarea id="plain"></textarea>');
  const a=w.document.getElementById('a');
  let panel=await type(a,'Saya Budi Santoso, HP 0812-3456-7890');
  assert.ok(panel && panel.classList.contains('redaksi-id-preview'),'panel after the field');
  assert.equal(panel.getAttribute('role'),'status');
  assert.equal(panel.getAttribute('aria-live'),'polite');
  assert.ok(panel.textContent.includes('Saya [NAMA_1], HP [HP_1]'),panel.textContent);
  assert.ok(panel.textContent.includes('2 personal data items will be masked before sending.'));
  assert.ok(!panel.hidden);
  // Tokens the preview made are marked so they stand out; tokens the visitor typed are plain text.
  const chips=p=>[...p.querySelectorAll('.redaksi-id-preview-token')].map(n=>n.textContent);
  assert.deepEqual(chips(panel),['[NAMA_1]','[HP_1]']);
  panel=await type(a,'[EMAIL_9] dan HP 0812-3456-7890');
  assert.deepEqual(chips(panel),['[HP_1]'],'typed token is not marked');
  assert.ok(panel.textContent.includes('[EMAIL_9] dan HP [HP_1]'));
  panel=await type(a,'Saya Budi Santoso, HP 0812-3456-7890');
  // The field itself is never changed; the server does the real masking.
  assert.equal(a.value,'Saya Budi Santoso, HP 0812-3456-7890');
  panel=await type(a,'HP 0812-3456-7890');
  assert.ok(panel.textContent.includes('1 personal data item will be masked before sending.'));
  assert.equal(w.document.querySelectorAll('.redaksi-id-preview').length,1,'one panel per field');
  // Nothing to mask: the panel hides.
  panel=await type(a,'Halo, apa kabar?');
  assert.ok(panel.hidden);
  // Text is rendered as text, never as HTML.
  panel=await type(a,'<img src=x onerror=alert(1)> HP 0812-3456-7890');
  assert.equal(w.document.querySelectorAll('img').length,0);
  assert.ok(panel.textContent.includes('<img src=x onerror=alert(1)> HP [HP_1]'));
  // Fields outside the selector are ignored.
  const plain=w.document.getElementById('plain');
  await type(plain,'HP 0812-3456-7890');
  assert.ok(!plain.nextElementSibling || !plain.nextElementSibling.classList.contains('redaksi-id-preview'));

  // 4. Settings: names off, custom labels, the two AI Engine fields, data attribute.
  ({w,type}=await page({names:false,labels:['Nomor anggota']},'<div class="mwai-input"><textarea id="b"></textarea></div><textarea class="aipkit_chat_input_field" id="p"></textarea><textarea data-redaksi-preview id="c"></textarea>'));
  panel=await type(w.document.getElementById('b'),'Saya Budi Santoso, Nomor anggota: A-12345; HP 0812-3456-7890');
  assert.ok(panel.textContent.includes('Saya Budi Santoso, Nomor anggota: [KUSTOM_1]; HP [HP_1]'),panel.textContent);
  // AI Puffer's chatbot is not protected (its messages bypass WordPress), so no "hidden version" is shown there.
  const puffer=w.document.getElementById('p');
  await type(puffer,'HP 0812-3456-7890');
  assert.ok(!puffer.nextElementSibling?.classList.contains('redaksi-id-preview'));
  panel=await type(w.document.getElementById('c'),'email budi@contoh.test');
  assert.ok(panel.textContent.includes('email [EMAIL_1]'));

  // 4b. Same order and numbering as the server: built-in, then labels, then names.
  ({w,type}=await page({names:true,labels:['Nomor anggota']},'<textarea data-redaksi-preview id="g"></textarea>'));
  const g=w.document.getElementById('g');
  panel=await type(g,'Nomor anggota: Budi Santoso hadir');
  assert.ok(panel.textContent.includes('Nomor anggota: [KUSTOM_1]'),panel.textContent);
  panel=await type(g,'[KUSTOM_2]; Nomor anggota: A-12345');
  assert.ok(!panel.hidden && panel.textContent.includes('[KUSTOM_2]; Nomor anggota: [KUSTOM_1]'),panel.textContent);
  panel=await type(g,'Nomor anggota: '+'x'.repeat(300)+'; HP 0812-3456-7890');
  assert.ok(panel.textContent.includes('Nomor anggota: [KUSTOM_1]; HP [HP_1]'),'long value');
  panel=await type(g,'Nomor anggota: constructor');
  assert.ok(!panel.hidden && panel.textContent.includes('Nomor anggota: [KUSTOM_1]'),'inherited names are values too');
  panel=await type(g,'Nomor anggota:   budi@contoh.test');
  assert.ok(panel.textContent.includes('Nomor anggota:   [EMAIL_1]'),panel.textContent);
  panel=await type(g,'Nomor anggota: 0812-3456-7890 cabang A-123; halo');
  assert.ok(panel.textContent.includes('Nomor anggota: [KUSTOM_1]; halo'),panel.textContent);

  // 4c. A chat plugin that clears or removes the field without an input event also clears the copy.
  panel=await type(g,'HP 0812-3456-7890');
  assert.ok(!panel.hidden);
  g.value='';
  await sleep(900);
  assert.ok(panel.hidden && panel.textContent.indexOf('0812')===-1,'cleared field hides and empties the panel');
  // After the visitor changes the text, a later scripted clear is still noticed.
  panel=await type(g,'HP 0812-3456-7890');
  panel=await type(g,'email budi@contoh.test');
  g.value='';
  await sleep(900);
  assert.ok(panel.hidden,'clear after a later edit');
  panel=await type(g,'HP 0812-3456-7890');
  g.remove();
  await sleep(900);
  assert.ok(!panel.isConnected,'removed field removes the panel');

  // 5. A field inside a flex row (AI Engine puts the send button beside it) gets the panel
  // below the whole row, not squeezed into it. A column layout is left alone.
  ({w,type}=await page({},'<div class="mwai-input" id="row" style="display:flex;flex-direction:row"><div class="mwai-input-text" style="display:flex"><textarea id="e"></textarea></div><button>Send</button></div>'
    +'<div id="col" style="display:flex;flex-direction:column"><textarea data-redaksi-preview id="f"></textarea></div>'));
  await type(w.document.getElementById('e'),'HP 0812-3456-7890');
  const row=w.document.getElementById('row');
  assert.ok(row.nextElementSibling && row.nextElementSibling.classList.contains('redaksi-id-preview'),'panel after the flex row');
  assert.equal(row.querySelectorAll('.redaksi-id-preview').length,0,'no panel inside the row');
  const f=w.document.getElementById('f');
  panel=await type(f,'HP 0812-3456-7890');
  assert.ok(panel && panel.classList.contains('redaksi-id-preview') && panel.parentElement.id==='col','panel stays inside a column');
  panel=await type(w.document.getElementById('e'),'email budi@contoh.test');
  assert.equal(w.document.querySelectorAll('.redaksi-id-preview').length,2,'still one panel per field');

  // 5b. The panel follows the chat behind it: light by default, dark on a dark chat, and again after a theme switch.
  ({w,type}=await page({},'<div id="dark" style="background-color:rgb(32,33,36)"><div style="background-color:rgba(0,0,0,0)"><textarea data-redaksi-preview id="h"></textarea></div></div><div style="background-color:rgb(255,255,255)"><textarea data-redaksi-preview id="i"></textarea></div>'));
  const h=w.document.getElementById('h');
  panel=await type(h,'HP 0812-3456-7890');
  assert.ok(panel.classList.contains('redaksi-id-preview-dark'),'dark chat');
  assert.ok(!(await type(w.document.getElementById('i'),'HP 0812-3456-7890')).classList.contains('redaksi-id-preview-dark'),'light chat');
  w.document.getElementById('dark').style.backgroundColor='rgb(250,250,250)';
  panel=await type(h,'email budi@contoh.test');
  assert.ok(!panel.classList.contains('redaksi-id-preview-dark'),'switched to light');
  // A theme switch alone, without typing, is followed too.
  w.document.getElementById('dark').style.backgroundColor='rgb(32,33,36)';
  await sleep(700);
  assert.ok(!panel.hidden && panel.classList.contains('redaksi-id-preview-dark'),'theme switch without typing');

  // 6. A broken selector from the settings does not throw.
  ({w,type}=await page({selector:'textarea[[['},'<textarea data-redaksi-preview id="d"></textarea>'));
  const d=w.document.getElementById('d');
  await type(d,'HP 0812-3456-7890');
  assert.ok(!d.nextElementSibling);
  console.log('Live preview checks passed');
  process.exit(0); // open jsdom windows keep their panel timers alive
})().catch(e=>{console.error(e);process.exit(1);});
