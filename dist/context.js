'use strict';
// Model annotations never unmask a value or cancel the initial category's block.
function contextClass(prefix){
  const words=prefix.toLowerCase().split(/[^a-z]+/).filter(Boolean).slice(-5);
  if(words.some(w=>['nik','ktp','pajak','npwp','kartu','card','rekening','bank','tax','credit'].includes(w)))return null;
  const vocab=new Set(words),scores=contextModel.bias.slice();
  let hits=0;
  contextModel.words.forEach((w,i)=>{
    if(!vocab.has(w))return;
    hits++;
    scores.forEach((s,j)=>{scores[j]=s+contextModel.coef[j][i];});
  });
  if(!hits)return null;
  const m=Math.max(...scores),prob=1/scores.reduce((a,b)=>a+Math.exp(b-m),0);
  const key=contextModel.classes[scores.indexOf(m)];
  return prob>=.7 && key!=='DASAR'?key:null;
}
function hybridRedact(text){
  const base=redact(text);
  const taken=new Set([...base.masked.matchAll(/\[[A-Z]+_\d+\]/gi)].map(m=>m[0].toUpperCase()));
  const values=new Map(),lookup=new Map(),indices={},aliases={};
  function tag(kind,value,baseline){
    const pair=kind+':'+value;
    if(lookup.has(pair))return lookup.get(pair);
    let token;
    do{
      indices[kind]=(indices[kind]||0)+1;
      token='['+kind+'_'+indices[kind]+']';
    }while(taken.has(token));
    lookup.set(pair,token);values.set(token,value);
    if(baseline)aliases[token]=baseline;
    return token;
  }
  const emails=base.masked.replace(/(?<![\w.+%-])[\w.%+-]{1,64}\s*\[at\]\s*[a-z0-9-]{1,63}(?:\s*\[dot\]\s*[a-z0-9-]{1,63}){1,5}(?![a-z0-9-])/gi,
    whole=>tag('EMAIL',whole));
  // A bounded self-introduction cue; do not treat every capitalized phrase as a name.
  const intros=emails.replace(/\b((?:[Ss]aya dipanggil|[Pp]anggil (?:saya|aku)|[Mm]ereka memanggil saya)[ \t]+)(\p{Lu}[\p{L}’'-]{1,34}(?:[ \t]+\p{Lu}[\p{L}’'-]{1,34}){0,3})(?![\p{L}\d@])/gu,
    (_,cue,name)=>cue+tag('NAMA',name));
  const extra=personContext.replace(intros,tag);
  const masked=extra.replace(/\[([A-Z]+)_\d+\]/g,(token,key,pos)=>{
    if(!base.values.has(token))return token;
    if(key==='NPWP'||key==='KARTU'){
      const prefix=extra.slice(Math.max(0,pos-75),pos).split(/[\n.;,!\[\]]/).pop();
      const kind=contextClass(prefix);
      if(kind)return tag(kind,base.values.get(token),key);
    }
    values.set(token,base.values.get(token));
    return token;
  });
  const count=Array.from(masked.matchAll(/\[[A-Z]+_\d+\]/g)).filter(m=>values.has(m[0])).length;
  return {masked,values,count,aliases};
}
