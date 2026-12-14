'use strict';
// Shared by the v0.5 browser simulator, middleware, gateway and CLI. No transport or storage.
const accessPolicy=(()=>{
  const schema='redaksi-id/policy-1';
  function validate(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||
      Object.keys(value).sort().join(',')!=='hold,minutes,schema,scope,uses'||
      value.schema!==schema||!['redact','gemini','openai'].includes(value.scope)||
      ![5,15,30].includes(value.minutes)||value.uses!==1||!Array.isArray(value.hold)||
      value.hold.length>20||value.hold.some(k=>typeof k!=='string'||!Object.hasOwn(privacyRisk.levels,k))||
      new Set(value.hold).size!==value.hold.length)throw Error('Invalid policy');
    return Object.freeze({schema,scope:value.scope,minutes:value.minutes,uses:1,hold:Object.freeze([...value.hold].sort())});
  }
  const create=(scope,minutes,hold=[])=>validate({schema,scope,minutes,uses:1,hold:[...hold]});
  function screen(value,reply=false,hold=[]){
    const blocked=()=>({status:'blocked',text:'',count:0,types:{}});
    if(!Array.isArray(hold)||hold.some(k=>typeof k!=='string'||!Object.hasOwn(privacyRisk.levels,k)))return blocked();
    // Pre-filter unsupported inputs before normalization or model inference.
    const initial=screenText(value,reply);
    if(initial.status==='blocked')return initial;
    const text=normalizeSensitive(value.normalize('NFKC')).replace(/\p{Cf}/gu,'');
    const out=hybridRedact(text),r=privacyRisk.inspect(text,out,hold);
    if(r.blocked||out.masked.length>8192||blockedInput(out.masked))return blocked();
    // Previously masked text (for example from MCP) has no reverse map or original class.
    // Withhold ambiguous reference/device tokens when either possible source label is held.
    for(const m of text.matchAll(/\[([a-z]+)_\d+\]/gi)){
      const type=m[1].toUpperCase();
      if(hold.includes(type)||(['RUJUKAN','PERANGKAT'].includes(type)&&
        (hold.includes('NPWP')||hold.includes('KARTU'))))return blocked();
    }
    return {status:r.count?'masked':'unmatched',text:out.masked,count:r.count,types:r.types};
  }
  return Object.freeze({create,validate,screen});
})();
