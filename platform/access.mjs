import {scryptSync,randomBytes,createCipheriv,createDecipheriv,createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync,unlinkSync,statSync} from 'node:fs';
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
export function grant(scope){
  if(!['redact',...refs].includes(scope))throw Error('Scope');
  home();
  const token='rid_'+randomBytes(32).toString('base64url'),hash=digest(token),id=hash.slice(0,16);
  writeFileSync(file(id+'.grant'),JSON.stringify({hash,scope}),{mode:0o600,flag:'wx'});
  return {id,token,scope};
}
export function revoke(id){
  if(!/^[a-f0-9]{16}$/.test(id))throw Error('ID');
  unlinkSync(file(id+'.grant'));
}
export function authorize(bearer){
  const token=/^Bearer (rid_[\w-]{43})$/.exec(bearer||'')?.[1];
  if(!token)return null;
  const hash=digest(token),id=hash.slice(0,16);
  try{
    if(process.platform!=='win32'&&(statSync(root).mode&0o077))return null;
    const row=JSON.parse(readFileSync(file(id+'.grant'),'utf8'));
    return row.hash===hash && ['redact',...refs].includes(row.scope)?{id,scope:row.scope}:null;
  }catch{return null;}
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
