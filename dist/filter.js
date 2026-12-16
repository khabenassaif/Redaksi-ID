'use strict';
const pattern=/(?<![\w.+%-])[\w.!#$%&'*+/=?^`{|}~-]+@(?:[\w-]+\.)+[a-z]{2,63}(?![\w-])|(?<!\d)\d{2,3}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}(?!\d)|(?<![\d+])\d{15,16}(?!\d)|(?<![\d+])(?:\d{6}-\d{6}-\d{4}|\d{2} \d{3} \d{3} \d \d{3} \d{3}|\d{4}[ .-]\d{4}[ .-]\d{4}[ .-]\d{4}(?:[ -]\d{3})?|\d{4}[ -]\d{6}[ -]\d{5}|\d{17,19}|\d{13,14})(?!\d)|(?<![\d+])(?:(?:\+?62[ -]?8|08)(?:[ .-]?\d){8,12}|\(08\d{2}\)(?:[ -]?\d){6,10}|(?:\+62|62|\(\+62\))[ -]?(?:\(8\d{1,3}\)|8)(?:[ .-]?\d){7,11})(?!\d)/gi;
function validNik(n) {
  if(n.length!==16 || !regionCodes.has(n.slice(0,6)))return false;
  let day=Number(n.slice(6,8));
  if(day>40)day-=40;
  const month=Number(n.slice(8,10)), year=2000+Number(n.slice(10,12));
  return day>0 && month>=1 && month<=12 && day<=new Date(Date.UTC(year,month,0)).getUTCDate();
}
function validCard(n) {
  if (!/^[2-6]\d{12,18}$/.test(n))return false;
  return [...n].reverse().reduce((s,d,i)=>{
    const v=Number(d)*(i%2?2:1);
    return s+(v>9?v-9:v);
  },0)%10===0;
}
function typeOfValue(value,prefix) {
  if(value.includes('@')) {
    const [local,domain]=value.split('@');
    return local.length<=64 && value.length<=254 && !/(^\.|\.$|\.\.)/.test(local) && domain.split('.').every(part=>!/^[-]|[-]$|_/.test(part)&&part.length<=63)?'EMAIL':null;
  }
  const digits=value.replace(/\D/g,'');
  const tax=[15,16].includes(digits.length);
  if (tax && (/^\d{2,3}\.\d{3}\./.test(value) || /\bNPWP\s*[:#=-]?\s*$/i.test(prefix)))return 'NPWP';
  if (/^(?:(?:\+?62[ -]?8|08)(?:[ .-]?\d){8,12}|\(08\d{2}\)(?:[ -]?\d){6,10}|(?:\+62|62|\(\+62\))[ -]?(?:\(8\d{1,3}\)|8)(?:[ .-]?\d){7,11})$/.test(value))return 'HP';
  if(validNik(digits))return 'NIK';
  if(validCard(digits))return 'KARTU';
  return tax && /^\d+$/.test(value)?'NPWP':null;
}
const detectionPattern=new RegExp(contextRule+'|'+pattern.source,'gi');
function redact(text) {
  text=normalizeSensitive(text);
  const taken=new Set((text.match(/\[[A-Z]+_\d+\]/gi)||[]).map(s=>s.toUpperCase()));
  const seq={}, values=new Map(), lookup=new Map();
  let count=0;
  function substitute(type,v){
    count++;
    const key=type+':'+v;
    if(lookup.has(key))return lookup.get(key);
    let token;
    do {
      seq[type]=(seq[type]||0)+1;
      token='['+type+'_'+seq[type]+']';
    } while(taken.has(token));
    lookup.set(key,token);
    values.set(token,v);
    return token;
  }
  const masked=text.replace(detectionPattern,(whole,...args)=>{
    const groups=args.at(-1),pos=args.at(-3);
    for(const [type,value] of Object.entries(groups)){
      if(value===undefined)continue;
      const v=value.trimEnd();
      return v?whole.slice(0,-value.length)+substitute(type.split('_')[0],v)+value.slice(v.length):whole;
    }
    const type=typeOfValue(whole,text.slice(Math.max(0,pos-24),pos));
    return type?substitute(type,whole):whole;
  });
  return {masked,values,count};
}
