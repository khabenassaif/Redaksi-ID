import {readFileSync} from 'node:fs';
import {configured,unlock} from './access.mjs';
import {gateway} from './gateway.mjs';
import {provider} from './provider.mjs';
import {hidden} from './setup.mjs';

async function start(){
  const remote=process.argv[2]==='--https';
  if(process.argv.length>(remote?3:2))throw Error();
  const e=process.env;
  const port=Number(e.RID_PORT||(remote?8443:8787));
  if(!Number.isInteger(port)||port<1||port>65535||e.NODE_TLS_REJECT_UNAUTHORIZED==='0')throw Error();
  const targets={};
  for(const ref of configured()){
    const name='RID_'+ref.toUpperCase(),model=e[name+'_MODEL'];
    if(!model)continue;
    const pass=e[name+'_PASS_FILE']?readFileSync(e[name+'_PASS_FILE'],'utf8').replace(/\r?\n$/,''):await hidden('Frasa sandi '+ref+':');
    targets[ref]=provider(ref,unlock(ref,pass),model);
  }
  const tls=remote?{key:readFileSync(e.RID_TLS_KEY),cert:readFileSync(e.RID_TLS_CERT)}:null;
  if(!['0','1'].includes(e.RID_ADAPTIVE??'0'))throw Error();
  const server=gateway({targets,tls,adaptive:e.RID_ADAPTIVE==='1',host:remote?e.RID_HOST:null});
  server.on('error',()=>{console.error('Gateway tidak dapat dijalankan. Periksa alamat dan port.');process.exitCode=1;});
  server.listen(port,remote?'0.0.0.0':'127.0.0.1',()=>console.error('Redaksi-ID',remote?'HTTPS':'loopback','port',port,'·',Object.keys(targets).join(', ')||'hanya penyaringan'));
  for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>server.close());
}
start().catch(()=>{console.error('Periksa versi Node, port, sertifikat, izin folder, model dan frasa sandi.');process.exitCode=1;});
