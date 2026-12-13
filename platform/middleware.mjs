import {screenText} from './engine.mjs';
export const screen = text => screenText(text);
export const screenReply = text => screenText(text,true);

// Inject a trusted, single-purpose transport. Never pass along the raw request, headers or keys.
export function protect(transport) {
  if(typeof transport!=='function')throw new TypeError('Transport required');
  return async text=>{
    const input=screen(text);
    if(input.status==='blocked')return input;
    let reply;
    try{ reply=await transport(input.text); }
    catch{throw new Error('Provider unavailable');}
    return screenReply(reply);
  };
}
