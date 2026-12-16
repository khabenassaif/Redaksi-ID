import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import {once} from 'node:events';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import https from 'node:https';
import {createInterface} from 'node:readline';
import {screen,screenReply,protect} from '../../platform/middleware.mjs';
import {provider} from '../../platform/provider.mjs';
import {insertReviewed} from '../../extension/insert.mjs';
const home=mkdtempSync(join(tmpdir(),'rid-'));
process.env.RID_HOME=home;
const {grant,grantOnce,listGrants,revoke,enroll,unlock,configured,authorize}=await import('../../platform/access.mjs');
const {gateway}=await import('../../platform/gateway.mjs');
const one=grant('openai'),two=grant('gemini'),read=grant('redact');
const key=randomBytes(28).toString('hex');
const sent=[];
const targets={openai:async text=>{sent.push(text);return 'Hubungi hasil@example.test';},gemini:async text=>{sent.push(text);return 'PIN: 000000';}};
const server=gateway({targets,limit:60});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const port=server.address().port;
after(()=>{server.close();server.closeAllConnections();rmSync(home,{recursive:true,force:true});});
async function request(path,body,account=read,headers={},p=port){
 const r=await fetch('http://127.0.0.1:'+p+path,{method:'POST',headers:{'content-type':'application/json',...(account?{authorization:'Bearer '+account.token}:{}),...headers},body:typeof body==='string'?body:JSON.stringify(body)});
 assert.equal(r.headers.get('cache-control'),'no-store');
 assert.equal(r.headers.has('set-cookie'),false);
 assert.equal(r.headers.has('access-control-allow-origin'),false);
 return [r.status,await r.json()];
}
const text='Nama: Sari Contoh; BPJS: 0000000100001; email: uji@example.test';
const masked='Nama: [NAMA_1]; BPJS: [BPJS_1]; email: [EMAIL_1]';
test('Shared JavaScript engine passes the historical and critical examples',()=>{
 const fixtures=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../critical.cjs',import.meta.url)),'--fixtures']));
 for(const [line,kind,value] of fixtures.cases)assert.equal(screen(line).text,kind?line.replace(value,'['+kind+'_1]'):line);
 for(const line of fixtures.hold)assert.equal(screen(line).status,'blocked');
 for(const [line,expected] of fixtures.mixed)assert.equal(screen(line).text,expected);
 for(const line of fixtures.ordinary)assert.equal(screen(line).status,'unmatched');
 assert.deepEqual(screen(text),{status:'masked',text:masked,count:3,types:{NAMA:1,BPJS:1,EMAIL:1}});
 assert.equal(screen(read.token).status,'blocked');
 assert.equal(screen('{"nama":"fiktif"}').status,'blocked');
 assert.equal(screenReply('<img>').status,'blocked');
});
test('Middleware withholds blocked input and protects returned text',async()=>{
 const received=[];
 const run=protect(async t=>{received.push(t);return 'Nomor RM: 00-01-02';});
 assert.equal((await run('OTP: 000000')).status,'blocked');
 assert.equal((await run(text)).text,'Nomor RM: [RM_1]');
 assert.deepEqual(received,[masked]);
});
test('Vault uses randomized authenticated encryption, separate references and explicit rotation',()=>{
 const password=randomBytes(30).toString('hex');
 enroll('gemini',key,password);
 const f=join(home,'gemini.vault'),first=readFileSync(f,'utf8');
 assert.deepEqual(configured(),['gemini']);
 assert.ok(!first.includes(key)&&!first.includes(password));
 assert.equal(unlock('gemini',password),key);
 assert.throws(()=>enroll('gemini',key,password));
 assert.throws(()=>unlock('gemini',password+'x'));
 enroll('gemini',key,password,true);
 assert.notEqual(readFileSync(f,'utf8'),first);
 const obj=JSON.parse(first);obj.parts[2]=Buffer.alloc(16).toString('base64');
 writeFileSync(f,JSON.stringify(obj));assert.throws(()=>unlock('gemini',password));
 assert.throws(()=>enroll('other',key,password));
});
test('Grant files omit client token, revocation applies without restart',async()=>{
 const temp=grant('redact');
 assert.ok(!readFileSync(join(home,temp.id+'.grant'),'utf8').includes(temp.token));
 assert.equal(authorize('Bearer '+temp.token).scope,'redact');
 revoke(temp.id);
 assert.equal((await request('/v1/redact',{text},temp))[0],401);
});
test('Gateway denies absent token, wrong privileges, browser requests, wrong shapes and oversized texts',async()=>{
 const n=sent.length;
 const chat={ref:'openai',text};
 for(const [path,body,auth,headers,expected] of [
   ['/v1/redact',{text},null,{},401],
   ['/v1/chat',chat,read,{},403],['/v1/chat',chat,two,{},403],
   ['/v1/chat',chat,one,{origin:'https://example.test'},403],
   ['/v1/chat',chat,one,{cookie:'example=fixture'},403],
   ['/v1/chat',{...chat,url:'https://example.test'},one,{},400],
   ['/v1/chat',{...chat,tools:[]},one,{},400],
   ['/v1/chat',{...chat,text:'OTP: 000000'},one,{},422],
   ['/v1/chat',{...chat,text:'x'.repeat(8200)},one,{},400],
   ['/v1/chat',{...chat,text:'x'.repeat(50000)},one,{},413],
   ['/v1/chat',chat,one,{'content-type':'text/plain'},415],
   ['/v1/redact','{',one,{},400],
   ['/v1/chat/completions',{model:'openai',messages:[{role:'user',content:'Halo'}],stream:true},one,{},400],
   ['/v1/chat/completions',{model:'openai',messages:[{role:'system',content:'Halo'}]},one,{},400],
   ['/v1/chat/completions',{model:'openai',messages:[{role:'user',content:[]}]},one,{},400]
 ]){
   const [code,data]=await request(path,body,auth,headers);assert.equal(code,expected);
   assert.ok(!JSON.stringify(data).includes('Sari Contoh'));
 }
 assert.equal(sent.length,n);
});
test('Local privacy proxy and both chat formats send only masked data',async()=>{
 const n=sent.length;
 const [status,v]=await request('/v1/redact',{text});
 assert.equal(status,200);assert.equal(v.text,masked);assert.equal(sent.length,n);
 const [ok,answer]=await request('/v1/chat',{ref:'openai',text},one);
 assert.equal(ok,200);assert.equal(answer.text,'Hubungi [EMAIL_1]');
 const [code,c]=await request('/v1/chat/completions',{model:'openai',messages:[{role:'user',content:text}],stream:false},one);
 assert.equal(code,200);assert.equal(c.choices[0].message.content,'Hubungi [EMAIL_1]');
 const [bad,d]=await request('/v1/chat',{ref:'gemini',text},two);
 assert.equal(bad,422);assert.deepEqual(d,{error:'blocked'});
 assert.deepEqual(sent.slice(n),[masked,masked,masked]);
});
test('Rate limit and provider-disabled defaults enforced',async()=>{
 const s=gateway({limit:1});s.listen(0,'127.0.0.1');await once(s,'listening');
 try{
   const run=()=>request('/v1/chat',{ref:'openai',text},one,{},s.address().port);
   assert.equal((await run())[0],503);assert.equal((await run())[0],429);
 }finally{s.close();s.closeAllConnections();}
});
test('Fixed provider adapters handle signed headers, safe errors and no untrusted function execution',async()=>{
 for(const ref of ['gemini','openai']){
   const google=ref==='gemini';
   let data=google?{candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:'test@example.test'}]}}]}:{choices:[{finish_reason:'stop',message:{role:'assistant',content:'test@example.test'}}]};
   let captured;
   const send=async(url,opts)=>{captured={url,opts};return Response.json(data);};
   const run=protect(provider(ref,key,'fixture-model',send));
   assert.equal((await run(text)).text,'[EMAIL_1]');
   const {url,opts}=captured;
   assert.equal(new URL(url).hostname,google?'generativelanguage.googleapis.com':'api.openai.com');
   assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
   assert.ok(!url.includes(key)&&!opts.body.includes(key)&&opts.body.includes(masked)&&!opts.body.includes('Sari'));
   assert.ok(opts.headers[google?'x-goog-api-key':'authorization'].endsWith(key));
   const m=google?data.candidates[0].content.parts[0]:data.choices[0].message;
   m[google?'text':'content']=key;await assert.rejects(run(text),/Provider unavailable/);
   m[google?'text':'content']='test';m[google?'functionCall':'tool_calls']={};
   await assert.rejects(run(text),/Provider unavailable/);
 }
});
test('HTTPS gateway validates a test certificate on loopback and filters the body',async()=>{
 const k=join(home,'tls.key'),c=join(home,'tls.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',k,'-out',c,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
 const cert=readFileSync(c);const s=gateway({tls:{key:readFileSync(k),cert},host:'localhost'});
 s.listen(0,'127.0.0.1');await once(s,'listening');
 try{
   const post=ca=>new Promise((yes,no)=>{
     const req=https.request({hostname:'127.0.0.1',port:s.address().port,path:'/v1/redact',method:'POST',ca,headers:{host:'localhost',authorization:'Bearer '+read.token,'content-type':'application/json'}},res=>{
       let out='';res.setEncoding('utf8');res.on('data',b=>out+=b);res.on('end',()=>yes([res.statusCode,res.headers,out]));
     });req.on('error',no);req.end(JSON.stringify({text}));
   });
   await assert.rejects(post(undefined));
   const [code,headers,body]=await post(cert);
   assert.equal(code,200);assert.ok(headers['strict-transport-security']);assert.equal(JSON.parse(body).text,masked);
 }finally{s.close();s.closeAllConnections();}
});
async function withMcp(chat,fn,account=one,adaptive=false){
 const proc=spawn(process.execPath,[fileURLToPath(new URL('../../platform/mcp.mjs',import.meta.url))],{env:chat?{RID_PORT:String(port),RID_MCP_TOKEN:account.token,RID_MCP_REF:'openai'}:adaptive?{RID_ADAPTIVE:'1'}:{},stdio:['pipe','pipe','pipe']});
 const rl=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 const send=v=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...v})+'\n');
 let id=0;
 async function ask(method,params={}){
   send({id:++id,method,params});const r=JSON.parse((await rl.next()).value);
   assert.equal(r.id,id);assert.ok(!JSON.stringify(r).includes(one.token));return r;
 }
 try{
   assert.equal((await ask('tools/list')).error.code,-32002);
   assert.equal((await ask('initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'test',version:'1'},capabilities:{}})).result.protocolVersion,'2025-11-25');
   send({method:'notifications/initialized'});
   await fn(ask);
 }finally{proc.stdin.end();await once(proc,'exit');}
}
test('MCP defaults to local redaction, blocked calls do not echo sensitive text',()=>withMcp(false,async ask=>{
 assert.deepEqual((await ask('tools/list')).result.tools.map(t=>t.name),['redact_text']);
 for(const [name,input,expected] of [['redact_text',text,masked],['redact_text','OTP 000000',undefined],['send_protected',text,undefined]]){
   const r=(await ask('tools/call',{name,arguments:{text:input}})).result;
   assert.equal(JSON.parse(r.content[0].text).text,expected);assert.equal(r.isError,!expected);
 }
}));
test('MCP opt-in forwards only the protected text to the authorized reference',()=>withMcp(true,async ask=>{
 const calls=await ask('tools/list');assert.equal(calls.result.tools.length,2);
 const r=await ask('tools/call',{name:'send_protected',arguments:{text}});
 assert.equal(JSON.parse(r.result.content[0].text).text,'Hubungi [EMAIL_1]');
 assert.equal(sent.at(-1),masked);
 const denied=await ask('tools/call',{name:'send_protected',arguments:{text,ref:'gemini'}});
 assert.equal(denied.result.isError,true);
}));
test('Extension restricts destinations, does not replace existing drafts or send messages (fixture editors)',()=>{
 const field={textContent:'',tagName:'DIV',getClientRects:()=>[1],closest:()=>null,querySelector:()=>null,getAttribute:()=>null,focus(){}};
 const fake={activeElement:field,querySelectorAll:()=>[field],execCommand:(name,_,val)=>{assert.equal(name,'insertText');field.textContent=val;return true;}};
 globalThis.document=fake;
 try{
   globalThis.location={origin:'https://example.test'};
   assert.equal(insertReviewed(masked),'wrong-site');
   for(const origin of ['https://chatgpt.com','https://gemini.google.com']){
     globalThis.location={origin};field.textContent='';
     assert.equal(insertReviewed(masked),'inserted');assert.equal(field.textContent,masked);
     assert.equal(insertReviewed('Changed'),'occupied');assert.equal(field.textContent,masked);
   }
 }finally{delete globalThis.document;delete globalThis.location;}
});
const {accessPolicy}=await import('../../platform/engine.mjs');
test('The browser "hold all" selection is a valid profile',()=>{
 const desk=readFileSync(new URL('../../dist/desk.js',import.meta.url),'utf8');
 const keys=[...desk.matchAll(/\['[^']+','([A-Z ]+)'\]/g)].flatMap(m=>m[1].split(' '));
 assert(desk.includes("' dari "+keys.length+" kategori"));
 assert(keys.includes('PLAT'));
 assert.equal(accessPolicy.create('redact',5,keys).hold.length,keys.length);
});
test('A web profile does not grant access, accepts only known scopes, durations and categories',async()=>{
 const p=accessPolicy.create('openai',5,['BPJS','NIK']);
 assert.throws(()=>grant('unknown'));
 for(const patch of [{minutes:0},{minutes:'5'},{minutes:60},{uses:2},{scope:'unknown'},{url:'unused'},{hold:['BPJS','BPJS']},{hold:['unknown']},{hold:null}]){
   assert.throws(()=>grantOnce({...p,...patch}));
 }
 assert.equal(authorize('Bearer '+JSON.stringify(p)),null);
 const path=join(home,'policy.json');
 writeFileSync(path,JSON.stringify(p));
 const cmd=fileURLToPath(new URL('../../platform/setup.mjs',import.meta.url));
 const out=execFileSync(process.execPath,[cmd,'review',path],{encoding:'utf8'});
 assert.match(out,/openai.*5 menit.*BPJS.*NIK/);
 assert(!out.includes('rid_'));
 assert.throws(()=>execFileSync(process.execPath,[cmd,'issue',path],{stdio:'ignore'}));
});
test('A grant ends exactly at its configured time and is excluded from metadata',()=>{
 const saved=Date.now;const at=saved();
 try{
   Date.now=()=>at;
   const g=grant('redact',5),bearer='Bearer '+g.token;
   Date.now=()=>at+299999;assert.equal(authorize(bearer).scope,'redact');
   const listing=JSON.stringify(listGrants());
   assert(listing.includes(g.id)&&!listing.includes(g.token)&&!listing.includes('"hash"'));
   Date.now=()=>at+300000;
   assert.equal(authorize(bearer),null);assert(!listGrants().some(r=>r.id===g.id));
 }finally{Date.now=saved;}
});
test('Single use survives denied input, cannot be replayed and authorizes at most one concurrent action',async()=>{
 const g=grantOnce(accessPolicy.create('openai',5,['BPJS','KARTU']));
 const n=sent.length;
 assert.equal((await request('/v1/redact',{text:'Halo'},g))[0],403);
 assert.equal((await request('/v1/chat',{text,ref:'openai'},g))[0],422);
 assert.equal((await request('/v1/chat',{text:'IMEI 490154203237518',ref:'openai'},g))[0],422);
 assert.equal(sent.length,n);
 const b={ref:'openai',text:'Email uji [at] contoh [dot] test'};
 const outcomes=await Promise.all([request('/v1/chat',b,g),request('/v1/chat',b,g)]);
 assert.deepEqual(outcomes.map(r=>r[0]).sort(),[200,401]);
 assert.equal(sent.length,n+1);assert.equal(sent.at(-1),'Email [EMAIL_1]');
 assert.equal((await request('/v1/chat',b,g))[0],401);
});
test('Blocked replies do not refund a spent grant and local grants never call a provider',async()=>{
 const n=sent.length;
 const g=grantOnce(accessPolicy.create('openai',15,['EMAIL']));
 assert.equal((await request('/v1/chat',{ref:'openai',text:'Halo'},g))[0],422);
 assert.equal(sent.length,n+1);
 assert.equal(authorize('Bearer '+g.token),null);
 const local=grantOnce(accessPolicy.create('redact',15,['BPJS']));
 assert.equal((await request('/v1/redact',{text},local))[0],422);
 assert.equal((await request('/v1/redact',{text:'Halo'},local))[0],200);
 assert.equal((await request('/v1/redact',{text:'Halo'},local))[0],401);
 assert.equal(sent.length,n+1);
});
test('MCP pre-masking retains the class restriction before forwarding',async()=>{
 const n=sent.length;
 const g=grantOnce(accessPolicy.create('openai',5,['BPJS']));
 await withMcp(true,async ask=>{
   const r=await ask('tools/call',{name:'send_protected',arguments:{text}});
   assert.equal(r.result.isError,true);assert.equal(sent.length,n);
   const valid=await ask('tools/call',{name:'send_protected',arguments:{text:'Email uji [at] contoh [dot] test'}});
   assert.equal(valid.result.isError,false);assert.equal(sent.at(-1),'Email [EMAIL_1]');
 },g);
});

test('Adaptive gateway, middleware and MCP apply local rules before releasing text',async()=>{
  const raw='Saya mahasiswa semester 7 di Universitas Contoh. Bantu buat jadwal skripsi. Email saya uji@example.test.';
  const expected='Saya mahasiswa semester 7 di sebuah perguruan tinggi. Bantu buat jadwal skripsi.';
  const flow=protect(async text=>{assert.equal(text,expected);return 'Siap';},{adaptive:true});
  assert.equal((await flow(raw)).text,'Siap');
  const app=gateway({adaptive:true});
  app.listen(0,'127.0.0.1');await once(app,'listening');
  try{
    const local=grantOnce(accessPolicy.create('redact',5,[]));
    const restricted=grantOnce(accessPolicy.create('redact',5,['EMAIL']));
    assert.equal((await request('/v1/redact',{text:raw},local,{},app.address().port))[1].text,expected);
    assert.equal((await request('/v1/redact',{text:raw},restricted,{},app.address().port))[0],422);
  }finally{app.close();app.closeAllConnections();}
  await withMcp(false,async ask=>{
    const r=(await ask('tools/call',{name:'redact_text',arguments:{text:raw}})).result;
    assert.equal(JSON.parse(r.content[0].text).text,expected);
  },one,true);
});
