// Usage: node research/utility.mjs [--live gemini|openai].
// Live comparisons use only the bundled fictitious cases, never a user message.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {contextPrivacy} from '../platform/engine.mjs';
import {provider} from '../platform/provider.mjs';
import {pathToFileURL} from 'node:url';
const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
export const lab=runInNewContext(read('contoh.js')+'\n'+read('utility.js')+'\nutilityLab',{contextPrivacy});
const {rows,score,render,modes}=lab;
const round=x=>Math.round(x*1000)/1000;
const stats=times=>{
  const values=times.slice().sort((a,b)=>a-b);
  const quantile=q=>round(values[Math.ceil(values.length*q)-1]);
  return {n:times.length,medianMs:quantile(.5),p95Ms:quantile(.95)};
};
export function offline(rounds=50){
  const results={},timings={},names=Object.keys(modes).filter(k=>k!=='raw');
  for(const mode of Object.keys(modes)){
    timings[mode]=[];
    const data=rows.map(row=>score(row,render(row,mode)));
    results[mode]={factsRetained:data.reduce((n,d)=>n+d.kept.length,0),privateTermsVisible:data.reduce((n,d)=>n+d.visible.length,0),
      allFactsRetained:data.filter(d=>!d.missing.length).length,
      missing:data.flatMap((d,i)=>d.missing.length?[{case:i+1,terms:d.missing}]:[])};
  }
  // Rotate the order of policies, discarding five warm-up rounds.
  for(let r=0;r<rounds+5;r++)for(const row of rows)for(let j=0;j<names.length;j++){
    const mode=names[(r+j)%names.length],start=performance.now();
    render(row,mode);
    if(r>=5)timings[mode].push(performance.now()-start);
  }
  for(const mode of names)results[mode].local=stats(timings[mode]);
  return {version:'0.8.0',kind:'synthetic text checks, no LLM',runtime:process.version,rounds,n:rows.length,
    facts:rows.reduce((n,row)=>n+row.facts.length,0),privateTerms:rows.reduce((n,row)=>n+row.privateTerms.length,0),results};
}
// Do not store free-form answers in evaluation logs. A phrase match is not an assessment of truth.
export async function compareReplies(send){
  const policies=['raw','strict','adaptive'],replies=[];
  for(const [i,row] of rows.entries())for(let k=0;k<policies.length;k++){
    const mode=policies[(i+k)%policies.length],prompt=render(row,mode),start=performance.now();
    const answer=await send(prompt);
    const ms=round(performance.now()-start);
    if(typeof answer!=='string'||!answer.trim())throw Error('Invalid response');
    const scored=score(row,answer);
    replies.push({case:i+1,mode,ms,matches:scored.kept.length,visible:scored.visible.length});
  }
  return {kind:'response phrase matches only',requests:replies.length,byMode:Object.fromEntries(policies.map(mode=>{
    const set=replies.filter(x=>x.mode===mode);
    return [mode,{elapsed:stats(set.map(x=>x.ms)),matched:set.reduce((n,x)=>n+x.matches,0),visible:set.reduce((n,x)=>n+x.visible,0)}];
  })),replies};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [flag,ref,...rest]=process.argv.slice(2);
  if(flag===undefined)console.log(JSON.stringify(offline(),null,2));
  else if(flag==='--live'&&['openai','gemini'].includes(ref)&&!rest.length&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=='0'){
    try{
      const send=provider(ref,process.env.RID_EVAL_KEY,process.env.RID_EVAL_MODEL);
      const results=await compareReplies(send);
      console.log(JSON.stringify({...results,ref,model:process.env.RID_EVAL_MODEL},null,2));
    }catch{
      console.error('Evaluation stopped. Verify provider, credentials, network access and limit. No response text logged.');
      process.exitCode=1;
    }
  }else{console.error('Use no flags for local evaluation.');process.exitCode=1;}
}
