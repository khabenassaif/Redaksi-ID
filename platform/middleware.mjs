import {accessPolicy,contextPrivacy} from './engine.mjs';
export const createSession=contextPrivacy.createSession;
export const inspectContext=contextPrivacy.inspect;
export const screen = (text,hold=[]) => accessPolicy.screen(text,false,hold);
export const screenReply = (text,hold=[]) => accessPolicy.screen(text,true,hold);

// This transport sees only filtered text. Do not forward caller headers or the token map.
export function protect(transport,{hold=[]}={}) {
  if(typeof transport!=='function')throw new TypeError('Transport required');
  const rules=Object.freeze([...hold]);
  return async text=>{
    const input=screen(text,rules);
    if(input.status==='blocked')return input;
    let reply;
    try{ reply=await transport(input.text); }
    catch{throw new Error('Provider unavailable');}
    return screenReply(reply,rules);
  };
}
