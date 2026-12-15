'use strict';
// Shared by the sandbox, MV3 popup and the Node adapters. No reverse map leaves this call.
function checkedText(value,reply=false){
  const reject=()=>null;
  if(typeof value!=='string'||!value.trim()||value.length>8192||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))return reject();
  const text=normalizeSensitive(value.normalize('NFKC')).replace(/\p{Cf}/gu,'');
  // These adapters accept plain text, never serialized forms, instructions for tools or binary parts.
  if(/rid_[a-zA-Z0-9_-]{43}/i.test(text)||!text.trim()||/^\s*(?:\{|\[\s*["{])/.test(text)||/&#(?:x[0-9a-f]+|\d+);/i.test(text)||blockedInput(text))return reject();
  if(reply&&/(?:<\s*(?:script|iframe|img|svg|object|embed|form|link|meta|style)\b|!\s*\[|\]\s*\(\s*(?:javascript|data):|\bon(?:load|error)\s*=)/i.test(text))return reject();
  const base=redact(text);
  return {text,base};
}
function screenText(value,reply=false){
  const checked=checkedText(value,reply);
  if(!checked)return {status:'blocked',text:'',count:0,types:{}};
  const {masked,values,count}=checked.base;
  const types={};
  for(const token of values.keys()){
    const key=token.slice(1,token.indexOf('_'));
    types[key]=(types[key]||0)+masked.split(token).length-1;
  }
  if(masked.length>8192||blockedInput(masked))return {status:'blocked',text:'',count:0,types:{}};
  return {status:count?'masked':'unmatched',text:masked,count,types};
}
