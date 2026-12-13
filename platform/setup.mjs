import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {grant,revoke,enroll,configured,refs} from './access.mjs';
import {pathToFileURL} from 'node:url';

export async function hidden(label){
  if(!process.stdin.isTTY||!process.stderr.isTTY)throw Error('TTY');
  const rl=createInterface({input:process.stdin,output:new Writable({write(_,__,done){done();}}),terminal:true,historySize:0});
  process.stderr.write(label+' ');
  try{return await rl.question('');}finally{rl.close();process.stderr.write('\n');}
}
async function main(){
  const [cmd,name,...extra]=process.argv.slice(2);
  if(extra.length)throw Error('Arguments');
  if(cmd==='grant'){
    if(!process.stdout.isTTY)throw Error('TTY');
    const result=grant(name);
    console.log('ID izin',result.id,'· Lingkup',result.scope);
    console.log('Simpan token klien ini secara privat. Nilainya hanya ditampilkan sekali.');
    console.log(result.token);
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
  main().catch(()=>{console.error('Gagal. Periksa terminal, izin folder dan perintah grant, revoke, set atau rotate di README.');process.exitCode=1;});
