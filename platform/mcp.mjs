// MCP stdio only. No HTTP listener, arbitrary destinations, filesystem tools or key retrieval.
import {screen,screenReply,inspectContext} from './middleware.mjs';
import {once} from 'node:events';
const ref=process.env.RID_MCP_REF,token=process.env.RID_MCP_TOKEN;
const port=Number(process.env.RID_PORT||8787);
const enabled=['gemini','openai'].includes(ref)&&/^rid_[\w-]{43}$/.test(token||'')&&Number.isInteger(port)&&port>0&&port<=65535;
const schema={type:'object',properties:{text:{type:'string',minLength:1,maxLength:8192}},required:['text'],additionalProperties:false};
const tools=[{name:'redact_text',description:'Filter a short plain text locally. Do not provide real credentials or unmasked sensitive data to the agent.',inputSchema:schema,annotations:{readOnlyHint:true,openWorldHint:false}}];
if(enabled)tools.push({name:'send_protected',description:'Send one screened message to the configured '+ref+' service. Requires operator consent and may incur charges.',inputSchema:schema,annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:true}});
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
let phase=0;
function result(value,isError=false){return {content:[{type:'text',text:JSON.stringify(value)}],isError};}
const fail=()=>result({status:'blocked'},true);
async function call({name,arguments:args}){
  if(!tools.some(t=>t.name===name)||!args||typeof args.text!=='string'||Object.keys(args).length!==1)return fail();
  if(!['0','1'].includes(process.env.RID_ADAPTIVE??'0'))return fail();
  // Forward typed markers intact so that the gateway can enforce its own holds.
  const masked=name==='redact_text'&&process.env.RID_ADAPTIVE==='1'?inspectContext(args.text,{adaptive:true}):screen(args.text);
  if(masked.status==='blocked')return fail();
  if(name==='redact_text')return result(masked);
  const r=await fetch('http://127.0.0.1:'+port+'/v1/chat',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({ref,text:masked.text}),redirect:'error',signal:AbortSignal.timeout(28000)});
  if(r.status!==200)return fail();
  const v=await r.json();
  const safe=screenReply(v.text);
  return safe.status==='blocked'?fail():result(safe);
}
function send(data){return process.stdout.write(JSON.stringify(data)+'\n');}
async function handle(line){
  let q;
  try{q=JSON.parse(line);}catch{return send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});}
  const id=typeof q?.id==='string'||Number.isSafeInteger(q?.id)?q.id:null;
  const err=(code,message)=>send({jsonrpc:'2.0',id,error:{code,message}});
  const ok=result=>send({jsonrpc:'2.0',id,result});
  if(q?.jsonrpc!=='2.0'||typeof q.method!=='string'||(q.id!==undefined&&id===null))return err(-32600,'Invalid request');
  if(q.id===undefined){
    if(q.method==='notifications/initialized'&&phase===1)phase=2;
    return true;
  }
  if(q.method==='ping')return ok({});
  if(q.method==='initialize'&&phase===0){
    if(typeof q.params?.protocolVersion!=='string')return err(-32602,'Invalid params');
    phase=1;
    return ok({protocolVersion:versions.includes(q.params.protocolVersion)?q.params.protocolVersion:versions[0],capabilities:{tools:{listChanged:false}},serverInfo:{name:'redaksi-id',version:'0.10.0'}});
  }
  if(phase!==2)return err(-32002,'Not initialized');
  if(q.method==='tools/list')return ok({tools});
  if(q.method!=='tools/call')return err(-32601,'Method not found');
  if(typeof q.params?.name!=='string')return err(-32602,'Invalid params');
  try{return ok(await call(q.params));}catch{return ok(fail());}
}
let buffer='';
process.stdin.setEncoding('utf8');
for await(const piece of process.stdin){
  buffer+=piece;
  let index;
  while((index=buffer.indexOf('\n'))!==-1){
    if(index>65536)process.exit(1);
    const line=buffer.slice(0,index).trim();buffer=buffer.slice(index+1);
    if(line&&!await handle(line))await once(process.stdout,'drain');
  }
  if(buffer.length>65536)process.exit(1);
}
