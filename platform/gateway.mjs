import http from 'node:http';
import https from 'node:https';
import {randomUUID} from 'node:crypto';
import {screen,screenReply,inspectContext} from './middleware.mjs';
import {authorize,claim} from './access.mjs';

const endpoints=['/v1/redact','/v1/chat','/v1/chat/completions'];
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function parse(path,v){
  if(path==='/v1/redact'&&exact(v,['text']))return {text:v.text};
  if(path==='/v1/chat'&&exact(v,['ref','text']))return {text:v.text,ref:v.ref};
  if(path==='/v1/chat/completions'&&(exact(v,['messages','model'])||(exact(v,['messages','model','stream'])&&v.stream===false))){
    const m=v.messages;
    if(Array.isArray(m)&&m.length===1&&exact(m[0],['role','content'])&&m[0].role==='user')
      return {text:m[0].content,ref:v.model};
  }
  return null;
}
function quota(){
  const buckets=new Map();
  return (id,max)=>{
    const now=Date.now();
    let entry=buckets.get(id);
    if(!entry||entry.until<=now){
      if(buckets.size>=4096){
        for(const [key,val] of buckets)if(val.until<=now)buckets.delete(key);
        if(buckets.size>=4096)return false;
      }
      entry={n:0,until:now+60000};
      buckets.set(id,entry);
    }
    return ++entry.n<=max;
  };
}
export function gateway({targets={},tls=null,host=null,limit=30,adaptive=false}={}){
  if(typeof adaptive!=='boolean')throw Error('Invalid policy');
  if(tls&&(!host||!/^[a-z0-9.-]+(?::[0-9]{1,5})?$/.test(host)))throw Error('HTTPS host required');
  const allow=quota();
  let pending=0;
  async function handle(req,res){
    function answer(code,body){
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Referrer-Policy':'no-referrer',...(tls?{'Strict-Transport-Security':'max-age=86400'}:{}),...(code===429?{'Retry-After':'60'}:{}),...(code===401?{'WWW-Authenticate':'Bearer'}:{}),...(code>=400?{Connection:'close'}:{})});
      res.end(JSON.stringify(body));
    }
    const fail=(code,error)=>answer(code,{error});
    const h=req.headers,port=req.socket.localPort;
    const validHost=tls?h.host===host:['127.0.0.1:'+port,'localhost:'+port].includes(h.host);
    if(!validHost||h.origin!==undefined||h.cookie!==undefined||h['sec-fetch-site']!==undefined)return fail(403,'server_only');
    if(req.method==='GET'&&req.url==='/healthz')return answer(200,{ok:true});
    if(req.method!=='POST'||!endpoints.includes(req.url))return fail(404,'unknown_route');
    if(!allow('ip:'+req.socket.remoteAddress,120))return fail(429,'limited');
    const client=authorize(h.authorization);
    if(!client)return fail(401,'unauthorized');
    if(!allow('id:'+client.id,limit))return fail(429,'limited');
    if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h['content-type']||'')||h['content-encoding'])return fail(415,'json_required');
    if(+h['content-length']>49152)return fail(413,'size');
    const chunks=[];
    let bytes=0,input;
    try{
      for await(const chunk of req){
        if((bytes+=chunk.length)>49152)return fail(413,'size');
        chunks.push(chunk);
      }
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
      input=parse(req.url,JSON.parse(raw));
    }catch{return fail(400,'invalid_request');}
    if(!input||typeof input.text!=='string'||!input.text.trim()||input.text.length>8192)return fail(400,'plain_text_required');
    const local=req.url==='/v1/redact',ref=local?'redact':input.ref;
    if(client.scope!==ref||(!local&&!['gemini','openai'].includes(ref)))return fail(403,'scope_denied');
    const filtered=adaptive?inspectContext(input.text,{adaptive,hold:client.hold}):screen(input.text,client.hold);
    if(filtered.status==='blocked')return fail(422,'blocked');
    if(!local&&!Object.hasOwn(targets,ref))return fail(503,'provider_disabled');
    if(!local&&pending>=6)return fail(429,'limited');
    // Re-read after receiving the body, immediately before the authorized action.
    if(!claim(h.authorization,client))return fail(401,'unauthorized');
    if(local)return answer(200,filtered);
    pending++;
    try{
      const result=screenReply(await targets[ref](filtered.text),client.hold);
      if(result.status==='blocked')return fail(422,'blocked');
      if(req.url==='/v1/chat')return answer(200,result);
      return answer(200,{id:'chatcmpl-'+randomUUID(),object:'chat.completion',created:Math.floor(Date.now()/1000),model:ref,choices:[{index:0,message:{role:'assistant',content:result.text},finish_reason:'stop'}]});
    }catch{return fail(502,'provider_unavailable');}
    finally{pending--;}
  }
  const opts={maxHeaderSize:8192,requestTimeout:12000,headersTimeout:7000,keepAliveTimeout:3000};
  const server=tls?https.createServer({...opts,...tls,minVersion:'TLSv1.2'}):http.createServer(opts);
  server.on('request',(req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'});res.end();}));
  server.maxConnections=64;
  server.on('clientError',(_,socket)=>socket.destroy());
  return server;
}
