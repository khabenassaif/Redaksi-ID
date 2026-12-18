// Measures the 20 everyday tasks in tugas.json twice: as before (each message on its own, no hints) and with
// conversation memory and hints. It checks what the AI would receive and what the reader would see; it does
// not ask an AI service, so it says nothing about the quality of an answer.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contextPrivacy as cp} from '../../platform/engine.mjs';

const {tugas}=JSON.parse(readFileSync(new URL('./tugas.json',import.meta.url),'utf8'));
const now=Date.UTC(2026,11,18,3);
const sent=r=>r.parts.map(p=>p.token?p.token+(p.note?' ('+p.note+')':''):p.text).join('');
const digits=s=>s.replace(/\D/g,'').replace(/^62/,'0');
const plain=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
const numeric=v=>digits(v).length>=8&&/^[\d\s.+()-]+$/.test(v);
// A value reaches the AI if it appears as written, or as the same digits with other separators.
function leaked(value,text){
  if(plain(text).includes(plain(value)))return true;
  return numeric(value)&&[...text.matchAll(/\+?\d[\d\s.()-]{6,}\d/g)].some(m=>digits(m[0])===digits(value));
}
const same=(a,b)=>numeric(a)&&numeric(b)?digits(a)===digits(b):plain(a)===plain(b);
// The token the AI received for a value in one message: the token part that holds it.
function tokenOf(result,value){
  const part=result.parts.find(p=>p.token&&(same(p.text,value)||plain(p.text).includes(plain(value))));
  return part?.token??null;
}

function run(task,memoryOn){
  let memory={used:now,pairs:[]};
  const results=task.pesan.map(text=>{
    const r=memoryOn?cp.review(text,{memory,hints:true,now}):cp.review(text);
    if(memoryOn)for(const p of r.parts)if(p.token&&!memory.pairs.some(([t])=>t===p.token))
      memory={used:now,pairs:[...memory.pairs,[p.token,p.text,...(p.gender?[p.gender]:[])]]};
    return r;
  });
  const texts=results.map(sent),out={};
  if(task.rahasia.length)out.bocor=!task.rahasia.some(v=>texts.some(t=>leaked(v,t)));
  // One person, one token, in every message that names them; one token, one person.
  const repeated=task.rahasia.filter(v=>task.pesan.filter(m=>leaked(v,m)).length>=2);
  if(repeated.length){
    const owner=new Map();let ok=true;
    for(const v of repeated){
      const seen=task.pesan.map((m,i)=>leaked(v,m)?tokenOf(results[i],v):undefined).filter(t=>t!==undefined);
      if(seen.some(t=>t===null)||new Set(seen).size!==1)ok=false;
    }
    task.pesan.forEach((m,i)=>{for(const v of task.rahasia){
      if(!leaked(v,m))continue;const t=tokenOf(results[i],v);if(!t)continue;
      const key=[...owner.keys()].find(k=>owner.get(k)===t);
      if(key!==undefined&&!same(key,v)&&!plain(key).includes(plain(v))&&!plain(v).includes(plain(key)))ok=false;
      owner.set(v,t);
    }});
    out.tetap=ok;
  }
  if(task.perlu.length||task.utuh)
    out.perlu=task.perlu.every(need=>texts.some(t=>t.includes(need)))&&(!task.utuh||texts.every((t,i)=>t===task.pesan[i]));
  if(/\{[^}]+\}/.test(task.balasan)){
    // The AI answers with the tokens it last saw; the reader should see the originals.
    const reply=task.balasan.replace(/\{([^}]+)\}/g,(_,v)=>{
      for(let i=results.length-1;i>=0;i--){const t=tokenOf(results[i],v);if(t)return t;}
      return v;
    });
    const want=task.balasan.replace(/\{([^}]+)\}/g,'$1');
    const shown=memoryOn?cp.review(reply,{memory,now}):cp.review(reply);
    out.baca=shown.parts.map(p=>p.original??p.text).join('')===want;
  }
  out.lulus=Object.values(out).every(Boolean);
  return {out,texts};
}

const labels={bocor:'Tidak ada data rahasia yang sampai ke AI',tetap:'Orang atau nomor yang sama tetap satu penanda',
  perlu:'Info yang dibutuhkan tugas sampai ke AI',baca:'Balasan AI terbaca dengan data asli',lulus:'Tugas lulus semua ukuran'};
const table={};
for(const mode of ['sebelum','sesudah'])for(const task of tugas){
  const {out,texts}=run(task,mode==='sesudah');
  task[mode]={...out,dikirim:texts};
  for(const [k,v] of Object.entries(out)){table[k]??={sebelum:[0,0],sesudah:[0,0]};table[k][mode][1]++;if(v)table[k][mode][0]++;}
}
console.log('| Ukuran | Sebelum | Sesudah |\n|---|---|---|');
for(const k of Object.keys(labels))if(table[k])console.log(`| ${labels[k]} | ${table[k].sebelum.join(' dari ')} | ${table[k].sesudah.join(' dari ')} |`);
const failed=tugas.filter(t=>!t.sesudah.lulus);
for(const t of failed)console.log(`Tugas ${t.id} (${t.tugas}) belum lulus:`,JSON.stringify(t.sesudah));
if(process.argv.includes('--rinci'))for(const t of tugas)console.log(t.id,JSON.stringify(t.sesudah.dikirim));
assert.equal(failed.length,0,'Semua 20 tugas harus lulus dengan memori sementara');
