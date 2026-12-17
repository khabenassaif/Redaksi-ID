// The settings page refreshes its status when the owner comes back from sending the test message.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const script=fs.readFileSync(__dirname+'/../plugin/redaksi-id/assets/admin.js','utf8');
const body=(waiting,rows)=>`<section id="rid-status">${waiting?'<ol data-rid-waiting><li>todo</li></ol>':'<h2>Protection is on</h2>'}</section><textarea id="t"></textarea><details id="log"><div class="rid-fold-body">${rows}</div></details>`;
async function page(url,now,next){
  const w=new JSDOM(body(now,'old'),{url,runScripts:'outside-only',pretendToBeVisual:true}).window,asked=[];
  w.fetch=async u=>{asked.push(new URL(u,url).search);return next instanceof Error?Promise.reject(next):{ok:next!==null,text:async()=>next??'Signed out'}};
  w.eval(script);
  w.document.getElementById('t').value='being typed';
  const back=async()=>{w.dispatchEvent(new w.Event('focus'));await new Promise(r=>setTimeout(r,5))};
  return {w,asked,back,text:id=>w.document.querySelector(id).textContent};
}
(async()=>{
  const url='https://example.test/wp-admin/options-general.php?page=redaksi-id';
  let p=await page(url,true,body(false,'new'));
  await p.back();
  assert.equal(p.text('#rid-status'),'Protection is on');
  assert.equal(p.text('.rid-fold-body'),'new');
  assert.equal(p.w.document.getElementById('t').value,'being typed','text being typed is kept');
  await p.back();
  assert.equal(p.asked.length,1,'asks nothing more once the step is done');
  // The activity list stays on the page the owner is looking at.
  p=await page(url+'&logpage=2#log',true,body(false,'new'));
  await p.back();
  assert.ok(p.asked[0].includes('page=redaksi-id')&&p.asked[0].includes('logpage=2'),p.asked[0]);
  // Still waiting, signed out or offline: nothing changes, and the next return asks again.
  for(const next of [body(true,'new'),null,new Error('offline')]){
    p=await page(url,true,next);
    await p.back();await p.back();
    assert.equal(p.text('#rid-status'),'todo');assert.equal(p.text('.rid-fold-body'),'old');assert.equal(p.asked.length,2);
  }
  // Nothing to wait for: no request at all.
  p=await page(url,false,body(false,'new'));
  await p.back();
  assert.equal(p.asked.length,0);
  console.log('Status refresh passed');
})();
