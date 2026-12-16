#!/usr/bin/env node
import {screen,screenReply,inspectContext} from './redaksi.mjs';

// One UTF-8 draft per process. Never accept draft content in argv or print raw input on failure.
try {
  let mode='input',hold=[];
  const args=process.argv.slice(2);
  for(const flag of args){
    if(flag==='--reply'&&mode==='input')mode='reply';
    else if(flag==='--adaptive'&&mode==='input')mode='adaptive';
    else if(flag==='--semantic'&&mode==='input')mode='semantic';
    else if(/^--hold=[A-Z]+(?:,[A-Z]+)*$/.test(flag)&&hold.length===0)hold=flag.slice(7).split(',');
    else throw Error();
  }
  if(hold.length>21||new Set(hold).size!==hold.length)throw Error();
  let size=0;
  const chunks=[];
  for await(const chunk of process.stdin){
    size+=chunk.length;
    if(size>32772)throw Error();
    chunks.push(chunk);
  }
  const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
  const {status,text:output,count,types}=['adaptive','semantic'].includes(mode)?inspectContext(text,{[mode]:true,hold}):(mode==='reply'?screenReply:screen)(text,hold);
  const result={status,text:output,count,types};
  process.stdout.write(JSON.stringify(result)+'\n');
  if(result.status==='blocked')process.exitCode=2;
}catch{
  process.stderr.write('Input tidak valid. Gunakan UTF-8 melalui stdin, --reply, --adaptive, --semantic atau --hold=EMAIL,HP.\n');
  process.exitCode=1;
}
