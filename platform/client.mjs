// Example for a trusted local client. Never run this file in a public front end.
const token=process.env.RID_CLIENT_TOKEN,ref=process.argv[2];
const port=Number(process.env.RID_PORT||8787);
if(!/^rid_[\w-]{43}$/.test(token||'')||!Number.isInteger(port)||port<1||port>65535||
   (ref&&!['openai','gemini'].includes(ref))) {
  console.error('Periksa RID_CLIENT_TOKEN, RID_PORT, dan nama penyedia.');process.exit(1);
}
const text='Tolong konfirmasi ke uji@example.test';
try{
  const response=await fetch('http://127.0.0.1:'+port+(ref?'/v1/chat':'/v1/redact'),{
    method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},
    body:JSON.stringify(ref?{ref,text}:{text}),redirect:'error',signal:AbortSignal.timeout(30000)
  });
  if(!response.ok){console.error('Ditolak atau tidak tersedia. HTTP',response.status);process.exitCode=1;}
  else console.log(JSON.stringify((await response.json()).text));
}catch{console.error('Gateway lokal tidak dapat dihubungi.');process.exitCode=1;}
