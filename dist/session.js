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
  function generalize(text,exact=[],adaptive=false){
    const types=new Set(),changes=[];
    function apply(type,pattern,fn){
      if(exact.includes(type))return;
      text=text.replace(pattern,(...args)=>{
        const value=fn(...args);
        if(value!==args[0]){types.add(type);changes.push(type);}
        return value;
      });
    }
    function band(n){const lower=Math.floor(+n/10)*10;return lower+'–'+Math.min(129,lower+9);}
    apply('age',/\b((?:berusia|umur(?:\s+saya)?|usia(?:\s+saya)?|saya berumur|berumur)[ \t]*:?[ \t]+)([1-9]\d?|1[0-2]\d)(?![\d–-]|[.,]\d)(?=[ \t]+tahun\b|[.!?,;]|$)/gi,
      (s,a,n,pos,src)=>adaptive&&/^usia/i.test(a)&&/\b(?:batas|syarat|batas minimal|batas maksimal) $/i.test(src.slice(0,pos))?s:a+band(n));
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
  // Use task cues in already screened text. Uncertain tasks retain the
  // conservative policy. Only two contextual categories can be kept exactly.
  const academic=/\b(?:skripsi|bimbingan|kuliah|mahasiswa|kampus|sks|jadwal belajar|rencana belajar|tugas akhir|tesis|thesis|study plan|study schedule|college student|coursework|academic|university student)\b/i;
  const letter=/\b(?:surat|email untuk|tulis email|balasan|balas|surel|undangan|letter|write an email|reply|invitation|terjemah\w*|translate|edit|proofread|ubah kalimat|kutip\w*)\b/i;
  const studyTask=/\b(?:susun\w*|buat\w*|rencana\w*|siapkan|bantu\w*|atur\w*|jadwal\w*|plan|prepare|draft|schedule|help|make|create)\b/i;
  function purpose(text){
    if(letter.test(text))return 'writing';
    if(academic.test(text))return 'study';
    if(/\b(?:jadwal|rapat|pengingat|rencana|itinerary|plan|meeting|reminder|schedule)\b/i.test(text))return 'plan';
    return 'general';
  }
  function inspect(value,{semantic=false,adaptive=false,keep=null,hold=[]}={}){
    const base=accessPolicy.screen(value,false,hold);
    const deny=()=>({text:'',status:'blocked',count:0,types:{},details:[],generalized:[],changes:0});
    if(base.status==='blocked'||typeof semantic!=='boolean'||typeof adaptive!=='boolean'||(adaptive&&semantic)||
       (keep!==null&&(!adaptive||!Array.isArray(keep)||keep.length>2||new Set(keep).size!==keep.length||
         !keep.every(k=>k==='semester'||k==='age'))))return deny();
    const task=adaptive?purpose(base.text):null;
    const exact=adaptive?(keep??(task==='study'?['semester']:[])):[];
    let clean=base.text,omitted=0;
    // Do not trim instructions, quoted text, embedded fields or ambiguous requests.
    if(adaptive&&task==='study'&&studyTask.test(clean)&&!/(?:["“”]|kalimat contoh|kutipan|example sentence|salin|copy|format|alamat|hubungi|contact|identitas|kirim|send|telepon|phone|e-?mail (?:ke|to|address)|sertakan|include)/i.test(clean)){
      const pattern=/([.!?]\s+)(?:Email saya|Surel saya|My email is)\s+\[EMAIL_\d+\]\.\s*$/i;
      const compact=clean.replace(pattern,(_,sep)=>sep).trim();
      if(compact!==clean.trim()&&compact&&studyTask.test(compact)){
        omitted=1;
        clean=compact.replace(/([.!?]) {2,}/g,'$1 ');
      }
    }
    const transformed=semantic||adaptive;
    const simplified=generalize(clean,exact,adaptive);
    const changed=transformed&&(simplified.count>0||omitted>0);
    const text=changed?simplified.text:base.text;
    if(changed){
      const check=accessPolicy.screen(text,false,hold);
      if(check.status==='blocked'||check.text!==text)return deny();
    }
    const details=changed||exact.length?generalize(text,[],adaptive).types:simplified.types;
    return {...base,text,status:changed?'masked':base.status,details,
      generalized:changed?simplified.types:[],changes:changed?simplified.count:0,
      ...(adaptive?{task,kept:exact.filter(k=>details.includes(k)),omitted}:{} )};
  }
  // For the author's own screen only: the text in pieces, with the original next to each token, so a missed word
  // can still be hidden by hand. Adapters keep using accessPolicy.screen(), which never returns an original.
  function review(value){
    const stop=(status,reason='')=>({status,reason,parts:[]});
    if(typeof value!=='string'||!value.trim())return stop('empty');
    if(value.length>8192)return stop('blocked','long');
    const text=normalizeSensitive(value.normalize('NFKC')).replace(/\p{Cf}/gu,'');
    if(accessPolicy.screen(value).status==='blocked')return stop('blocked',credentialRule.test(text)?'secret':'format');
    const {masked,values}=hybridRedact(text),pieces=masked.split(/(\[[A-Z]+_\d+\])/).filter(Boolean);
    if(pieces.map(p=>values.get(p)??p).join('')!==text)return stop('blocked','format');
    // Detection reads a normalized copy. Show and keep what was written, so emoji and typography survive.
    let source=value,starts=null;
    if(text!==value){
      const units=[...new Intl.Segmenter('id',{granularity:'grapheme'}).segment(value)];
      const sizes=units.map(u=>normalizeSensitive(u.segment.normalize('NFKC')).replace(/\p{Cf}/gu,''));
      if(sizes.join('')===text){
        starts=[];let n=0;
        units.forEach((u,i)=>{starts.push([n,u.index]);n+=sizes[i].length;});
        starts.push([n,value.length]);
      }else source=text;
    }
    const at=(n,up)=>{
      if(!starts)return n;
      const i=starts.findIndex(([pos])=>pos>=n);
      return starts[i][0]===n||up?starts[i][1]:starts[i-1][1];
    };
    const parts=[];let pos=0,from=0;
    pieces.forEach((piece,i)=>{
      const hidden=values.has(piece);
      pos+=(hidden?values.get(piece):piece).length;
      const to=i===pieces.length-1?source.length:at(pos,hidden);
      parts.push(hidden?{text:source.slice(from,to),token:piece}:{text:source.slice(from,to)});
      from=to;
    });
    return {status:values.size?'masked':'unmatched',reason:'',parts};
  }
  // One local display only. The sender sees a random, single-draft placeholder.
  // There is no reverse lookup API for incoming tokens or for credentials.
  function prepareLocalReply(value,options={}){
    const cfg={...options,hold:[...(options.hold||[])]};
    const result=inspect(value,cfg);
    if(result.status==='blocked'||result.count!==1||result.types.NAMA!==1||!result.text.includes('[NAMA_1]')||
      /[\[\]<>]/.test(value.normalize('NFKC'))||!globalThis.crypto?.getRandomValues)return null;
    const raw=normalizeSensitive(value.normalize('NFKC')).replace(/\p{Cf}/gu,'');
    let name=hybridRedact(raw).values.get('[NAMA_1]');
    if(!name||!/^\p{Lu}[\p{L}’'-]{1,34}(?: \p{Lu}[\p{L}’'-]{1,34}){0,3}$/u.test(name))return null;
    const bytes=crypto.getRandomValues(new Uint8Array(12));
    const ref='[NAMA_'+Array.from(bytes,n=>String.fromCharCode(65+(n>>4),65+(n&15))).join('')+']';
    const instruction=/\b(saya|nama|surat|tolong|bantu|untuk|dari|dengan|panggil)\b/i.test(result.text)?
      'Gunakan penanda nama persis satu kali dalam jawaban, tanpa mengubahnya.':
      'Use the name placeholder exactly once in the reply, unchanged.';
    const prompt=result.text.replace('[NAMA_1]',ref)+'\n'+instruction;
    if(accessPolicy.screen(prompt,false,cfg.hold).text!==prompt)return null;
    const expires=Date.now()+300000;
    function clear(){name=null;}
    function restore(reply){
      if(Date.now()>=expires){clear();return null;}
      if(!name||typeof reply!=='string'||reply.length>8192||!reply.includes(ref))return null;
      const without=reply.replace(ref,'');
      if(/[\[\]<>@]|https?:|www\.|:\/\/|[{}]|[\p{Cf}]/iu.test(without))return null;
      const safe=accessPolicy.screen(reply,true,cfg.hold);
      if(safe.status!=='unmatched'||safe.text!==reply)return null;
      const local=reply.replace(ref,name);
      clear();
      return local;
    }
    return Object.freeze({prompt,expires,restore,clear});
  }
  function createSession(){
    let seen=new Set(),turns=0,expires=0,latest=new WeakSet();
    function reset(){seen.clear();turns=0;expires=0;latest=new WeakSet();}
    function state(){
      if(expires&&Date.now()>=expires)reset();
      return {turns,expires,prior:[...seen]};
    }
    function preview(value,options){
      const before=state();
      let result=inspect(value,options);
      // If retaining a new clue would cross the threshold, fall back to generalization.
      if(result.kept?.length&&new Set([...before.prior,...result.details]).size>=threshold&&
         result.kept.some(key=>!before.prior.includes(key))){
        result={...inspect(value,{...options,keep:[]}),limited:true};
      }
      if(result.kept)Object.freeze(result.kept);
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
  return Object.freeze({labels,threshold,ttl,createSession,inspect,review,prepareLocalReply});
})();
