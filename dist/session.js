'use strict';
// Rule-based generalization acts only on text that passed the original policy.
// A conversation tracks residual categories, never the underlying strings.
const contextPrivacy=(()=>{
  const labels=Object.freeze({age:'Usia',semester:'Semester',school:'Institusi',place:'Lokasi',role:'Jabatan'});
  const threshold=3,ttl=15*60*1000;
  const title=String.raw`\p{Lu}[\p{L}’'-]{1,38}(?:[ \t]+\p{Lu}[\p{L}’'-]{1,38}){0,4}(?![\p{L}\d]|[ \t]+\p{Lu})`;
  const school=new RegExp(String.raw`\b(?:Universitas|Institut|Politeknik|Akademi|Sekolah Tinggi)[ \t]+${title}`,'gu');
  const college=new RegExp(String.raw`\b((?:at|from|attend|attending|joined)\s+)\p{Lu}[\p{L}’'-]{1,38}(?:[ \t]+\p{Lu}[\p{L}’'-]{1,38}){0,4}\s+(?:University|College|Institute)\b`,'gu');
  const place=new RegExp(String.raw`\b((?:[Dd]i|[Dd]ari|[Mm]enetap di|[Tt]inggal di|[Bb]erasal dari|[Ll]okasi:|[Kk]ota)[ \t]+)${title}`,'gu');
  const city=new RegExp(String.raw`\b((?:[Ll]ive in|[Ll]iving in|[Bb]ased in|[Ll]ocated in|[Ff]rom|[Ii]n)[ \t]+)${title}`,'gu');
  const role=new RegExp(String.raw`\b(?:[Kk]etua|[Ss]ekretaris|[Bb]endahara|[Pp]residen|[Kk]oordinator)[ \t]+${title}`,'gu');
  const workplace=new RegExp(String.raw`\b(?:[Cc]hair of|[Pp]resident of|[Tt]reasurer of)[ \t]+(?:the )?${title}`,'gu');
  function generalize(text){
    const types=new Set(),changes=[];
    function apply(type,pattern,fn){
      text=text.replace(pattern,(...args)=>{
        const value=fn(...args);
        if(value!==args[0]){types.add(type);changes.push(type);}
        return value;
      });
    }
    function band(n){const lower=Math.floor(+n/10)*10;return lower+'–'+Math.min(129,lower+9);}
    apply('age',/\b((?:berusia|umur(?:\s+saya)?|usia(?:\s+saya)?|saya berumur|berumur)[ \t]*:?[ \t]+)([1-9]\d?|1[0-2]\d)(?![\d–-]|[.,]\d)(?=[ \t]+tahun\b|[.!?,;]|$)/gi,
      (_,a,n)=>a+band(n));
    apply('age',/\b((?:i am|i'm|i’m|aged?|age:)[ \t]+)([1-9]\d?|1[0-2]\d)(?=[ \t]+years? old\b|[.!?,;]|$)/gi,(_,a,n)=>a+band(n));
    apply('semester',/\b(semester[ \t]+(?:ke[- ]?)?)(1[0-6]|[1-9])(?![\d–-]|[.,]\d)\b/gi,
      (_,a,n)=>a.replace(/ke[- ]?$/i,'')+(+n<5?'1–4':+n<9?'5–8':'9–16'));
    apply('school',school,()=>'sebuah perguruan tinggi');
    apply('school',college,(_,pre)=>pre+'a higher education institution');
    apply('role',role,()=>'pengurus organisasi');
    apply('role',workplace,()=>'an organization officer');
    const time=/\b(?:Hari|Bulan|Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/u;
    apply('place',place,(s,pre)=>time.test(s)?s:pre+'suatu wilayah');
    apply('place',city,(s,pre)=>time.test(s)?s:pre+'a region');
    return {text,types:[...types],count:changes.length};
  }
  function inspect(value,{semantic=false,hold=[]}={}){
    const base=accessPolicy.screen(value,false,hold);
    const deny=()=>({text:'',status:'blocked',count:0,types:{},details:[],generalized:[],changes:0});
    if(base.status==='blocked'||typeof semantic!=='boolean')return deny();
    const simplified=generalize(base.text);
    const changed=semantic&&simplified.count>0;
    if(changed){
      const check=accessPolicy.screen(simplified.text,false,hold);
      if(check.status==='blocked'||check.text!==simplified.text)return deny();
    }
    return {...base,text:changed?simplified.text:base.text,status:changed?'masked':base.status,
      details:changed?generalize(simplified.text).types:simplified.types,
      generalized:changed?simplified.types:[],changes:changed?simplified.count:0};
  }
  function createSession(){
    let seen=new Set(),turns=0,expires=0,latest=new WeakSet();
    function reset(){seen.clear();turns=0;expires=0;latest=new WeakSet();}
    function state(){
      if(expires&&Date.now()>=expires)reset();
      return {turns,expires,prior:[...seen]};
    }
    function preview(value,options){
      const result=inspect(value,options),before=state();
      const combined=[...new Set([...before.prior,...result.details])];
      for(const array of [result.details,result.generalized,before.prior,combined])Object.freeze(array);
      const out=Object.freeze({...result,...before,combined,warning:combined.length>=threshold});
      latest=new WeakSet();
      if(result.status!=='blocked')latest.add(out);
      return out;
    }
    function commit(out){
      state();
      if(!latest.has(out))throw Error('Tinjau ulang pesan pada sesi aktif.');
      latest=new WeakSet();
      for(const key of out.details)seen.add(key);
      turns++;expires=Date.now()+ttl;
      return state();
    }
    return Object.freeze({preview,commit,reset,state});
  }
  return Object.freeze({labels,threshold,ttl,createSession,inspect});
})();
