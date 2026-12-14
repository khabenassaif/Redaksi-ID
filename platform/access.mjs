import {scryptSync,randomBytes,createCipheriv,createDecipheriv,createHash} from 'node:crypto';
import {accessPolicy} from './engine.mjs';
import {readdirSync,readFileSync,writeFileSync,mkdirSync,renameSync,existsSync,unlinkSync,statSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';

export const refs=Object.freeze(['gemini','openai']);
export const root=resolve(process.env.RID_HOME||join(homedir(),'.redaksi-id'));
function home(){
  mkdirSync(root,{recursive:true,mode:0o700});
  if(process.platform!=='win32' && (statSync(root).mode&0o077))throw Error('Permissions');
}
function file(name){return join(root,name);}
function save(path,body){
  home();
  const tmp=path+'.'+randomBytes(12).toString('hex');
  writeFileSync(tmp,JSON.stringify(body),{mode:0o600,flag:'wx'});
  renameSync(tmp,path);
}
export function digest(value){return createHash('sha256').update(value).digest('hex');}
const allowedMinutes=[5,15,30];
function issue(scope,minutes,hold,once){
  if(!['redact',...refs].includes(scope)||!allowedMinutes.includes(minutes))throw Error('Invalid grant');
  home();
  const token='rid_'+randomBytes(32).toString('base64url'),hash=digest(token),id=hash.slice(0,16);
  const created=Date.now(),expires=created+minutes*60000;
  const record={v:2,scope,once,created,expires,hold};
  writeFileSync(file(id+'.grant'),JSON.stringify({hash,...record}),{mode:0o600,flag:'wx'});
  return {id,token,...record};
}
export function grant(scope,minutes=15){return issue(scope,minutes,[],false);}
export function grantOnce(profile){
  const p=accessPolicy.validate(profile);
  return issue(p.scope,p.minutes,p.hold,true);
}
export function revoke(id){
  if(!/^[a-f0-9]{16}$/.test(id))throw Error('ID');
  unlinkSync(file(id+'.grant'));
}
function readGrant(id){
  const path=file(id+'.grant');
  if(process.platform!=='win32'&&((statSync(root).mode|statSync(path).mode)&0o077))return null;
  const r=JSON.parse(readFileSync(path,'utf8'));
  if(r.v!==2||typeof r.once!=='boolean'||!Number.isSafeInteger(r.created)||
     !Number.isSafeInteger(r.expires)||r.created>Date.now()||r.expires<=Date.now()||
     typeof r.hash!=='string'||r.hash.slice(0,16)!==id)return null;
  const {hold,scope}=accessPolicy.create(r.scope,(r.expires-r.created)/60000,r.hold);
  if(!Array.isArray(r.hold))return null;
  return {id,scope,hold,once:r.once,expires:r.expires,hash:r.hash};
}
export function listGrants(){
  home();
  return readdirSync(root).filter(n=>/^[a-f0-9]{16}\.grant$/.test(n)).flatMap(n=>{
    try{
      const row=readGrant(n.slice(0,16));if(!row)return [];
      const {hash,...meta}=row;return [meta];
    }catch{return [];}
  });
}
export function authorize(bearer){
  const token=/^Bearer (rid_[\w-]{43})$/.exec(bearer||'')?.[1];
  if(!token)return null;
  const hash=digest(token);
  try{
    const row=readGrant(hash.slice(0,16));
    if(!row||row.hash!==hash)return null;
    const {hash:ignored,...client}=row;return client;
  }catch{return null;}
}
// A successful unlink is the only way to claim a one-use grant, even across processes.
export function claim(bearer,expected){
  const row=authorize(bearer);
  if(!row||row.id!==expected.id||row.scope!==expected.scope||row.once!==expected.once||
    row.expires!==expected.expires||row.hold.join()!==expected.hold.join())return false;
  if(row.once){try{revoke(row.id);}catch{return false;}}
  return true;
}
const derive=(pass,salt)=>scryptSync(pass,salt,32,{N:65536,r:8,p:1,maxmem:128*1024*1024});
function vaultFile(ref){if(!refs.includes(ref))throw Error('Ref');return file(ref+'.vault');}
export function enroll(ref,key,pass,replace=false){
  const path=vaultFile(ref);
  if(!/^[\x21-\x7e]{16,512}$/.test(key)||pass.length<14)throw Error('Invalid secret');
  if(!replace&&existsSync(path))throw Error('Exists');
  const iv=randomBytes(12),salt=randomBytes(16),master=derive(pass,salt);
  try{
    const enc=createCipheriv('aes-256-gcm',master,iv);
    enc.setAAD(Buffer.from('redaksi-v1:'+ref));
    const data=Buffer.concat([enc.update(key,'utf8'),enc.final()]);
    save(path,{v:1,parts:[salt,iv,enc.getAuthTag(),data].map(b=>b.toString('base64'))});
  }finally{master.fill(0);}
}
export function unlock(ref,pass){
  const vault=JSON.parse(readFileSync(vaultFile(ref),'utf8'));
  if(vault.v!==1)throw Error('Version');
  const [salt,iv,tag,data]=vault.parts.map(p=>Buffer.from(p,'base64'));
  if(salt.length!==16||iv.length!==12||tag.length!==16||!data.length||data.length>512)throw Error('Format');
  const master=derive(pass,salt);
  try{
    const dec=createDecipheriv('aes-256-gcm',master,iv);
    dec.setAAD(Buffer.from('redaksi-v1:'+ref));
    dec.setAuthTag(tag);
    return Buffer.concat([dec.update(data),dec.final()]).toString('utf8');
  }finally{master.fill(0);}
}
export const configured=()=>refs.filter(ref=>existsSync(vaultFile(ref)));
