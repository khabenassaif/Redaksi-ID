import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {readFileSync,statSync} from 'node:fs';
import {accessPolicy} from './engine.mjs';
import {grant,grantOnce,listGrants,revoke,enroll,configured,refs} from './access.mjs';
import {pathToFileURL} from 'node:url';

export async function hidden(label){
  if(!process.stdin.isTTY||!process.stderr.isTTY)throw Error('TTY');
  const rl=createInterface({input:process.stdin,output:new Writable({write(_,__,done){done();}}),terminal:true,historySize:0});
  process.stderr.write(label+' ');
  try{return await rl.question('');}finally{rl.close();process.stderr.write('\n');}
}
function describe(p){
  return [p.scope,p.minutes+' menit','1 pemakaian','tahan '+(p.hold.join(', ')||'aturan wajib saja')].join(' · ');
}
function loadPolicy(path){
  if(!path||!statSync(path).isFile()||statSync(path).size>4096)throw Error('Profile size');
  const json=JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
  return accessPolicy.validate(json);
}
function showToken(result){
  console.log('ID izin',result.id,'· Lingkup',result.scope,'· Berakhir',new Date(result.expires).toISOString());
  console.log('Simpan token klien ini secara privat. Nilainya hanya ditampilkan sekali.');
  console.log(result.token);
}
async function main(){
  const [cmd,name,...extra]=process.argv.slice(2);
  if(extra.length>(cmd==='grant'?1:0))throw Error('Arguments');
  if(cmd==='list'&&!name){
    const items=listGrants();
    if(!items.length)console.log('Tidak ada izin aktif.');
    for(const row of items)console.log(row.id,row.scope,row.once?'sekali':'sesi',new Date(row.expires).toISOString(),row.hold.join(', ')||'bawaan');
  }else if(cmd==='review'||cmd==='issue'){
    const policy=loadPolicy(name);
    console.log('Profil tervalidasi · '+describe(policy));
    if(cmd==='review')return;
    if(!process.stdout.isTTY||!process.stdin.isTTY||!process.stderr.isTTY)throw Error('TTY');
    const rl=createInterface({input:process.stdin,output:process.stderr,historySize:0});
    try{
      const confirm=await rl.question('Berlaku untuk pesan pertama yang lolos. Ketik SETUJU untuk membuat izin: ');
      if(confirm!=='SETUJU'){console.log('Dibatalkan.');return;}
    }finally{rl.close();}
    showToken(grantOnce(policy));
  }else if(cmd==='grant'){
    if(!process.stdout.isTTY)throw Error('TTY');
    if(extra.length&&!['5','15','30'].includes(extra[0]))throw Error('Duration');
    showToken(grant(name,Number(extra[0]||15)));
  }else if(cmd==='revoke'){
    revoke(name);console.log('Izin dicabut.');
  }else if((cmd==='set'||cmd==='rotate')&&refs.includes(name)){
    if(configured().includes(name)!==(cmd==='rotate'))throw Error('Existing');
    const pass=await hidden('Frasa sandi vault (minimal 14 karakter):');
    if(pass.length<14||pass!==await hidden('Ulangi frasa sandi:'))throw Error('Password');
    const key=await hidden('Kunci API '+name+' (tersembunyi):');
    enroll(name,key,pass,cmd==='rotate');
    console.log('Kunci tersimpan. Mulai ulang gateway untuk memuat perubahan.');
  }else throw Error('Command');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(()=>{console.error('Gagal. Periksa terminal, izin folder dan perintah review, issue, list, grant, revoke, set atau rotate di README.');process.exitCode=1;});
