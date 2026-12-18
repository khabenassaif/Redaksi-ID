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
  // Conversation memory, kept by the caller (the extension keeps it in the browser's session memory only):
  // {used, pairs:[[token,value,gender?]]}. The same value keeps its token in every message, a value the rules
  // miss is still hidden once it has been sent, and a reply made of remembered tokens can be read again.
  const memoryTtl=30*60*1000,memoryMax=200,tokenShape=/^\[[A-Z]+_\d{1,4}\]$/;
  const kindOf=token=>token.slice(1,token.lastIndexOf('_'));
  const numberOf=token=>+token.slice(token.lastIndexOf('_')+1,-1);
  const numberLike=v=>/^[\d\s.+()\/-]+$/.test(v)&&v.replace(/\D/g,'').length>=6;
  const keyOf=v=>numberLike(v)?'#'+v.replace(/\D/g,'').replace(/^62(?=8)/,'0'):v.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim().replace(/[.,;:]+$/,'');
  function remembered(memory,now){
    if(!memory||typeof memory!=='object'||Array.isArray(memory)||!Array.isArray(memory.pairs)||
       typeof memory.used!=='number'||!(now-memory.used<memoryTtl))return [];
    const out=[],seen=new Set();
    for(const pair of memory.pairs.slice(-memoryMax)){
      if(!Array.isArray(pair))continue;
      const [token,value,gender]=pair;
      if(typeof token!=='string'||!tokenShape.test(token)||seen.has(token))continue;
      if(typeof value!=='string'||!value.trim()||value.length<3||value.length>200||/[\[\]\r\n]/.test(value))continue;
      seen.add(token);out.push({token,value,gender:gender==='perempuan'||gender==='laki-laki'?gender:''});
    }
    return out;
  }
  // Hints in place of what was hidden, for tasks that need it: an age for a birth date, a city for an address,
  // and for English a gender, which Indonesian does not need.
  const months={jan:1,januari:1,january:1,feb:2,februari:2,february:2,mar:3,maret:3,march:3,apr:4,april:4,mei:5,may:5,jun:6,juni:6,june:6,
    jul:7,juli:7,july:7,agu:8,agt:8,ags:8,agustus:8,aug:8,august:8,sep:9,sept:9,september:9,okt:10,oct:10,oktober:10,october:10,
    nov:11,nop:11,november:11,nopember:11,des:12,dec:12,desember:12,december:12};
  function birth(value){
    const v=value.trim();let m,date=null;
    if((m=v.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/)))date=[+m[1],+m[2],+m[3]];
    else if((m=v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)))date=[+m[3],+m[2],+m[1]];
    else if((m=v.match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/i))&&months[m[2].toLowerCase()])date=[+m[3],months[m[2].toLowerCase()],+m[1]];
    else if((m=v.match(/^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/i))&&months[m[1].toLowerCase()])date=[+m[3],months[m[1].toLowerCase()],+m[2]];
    else if((m=v.match(/^(\d{2})(\d{2})(\d{4})$/)))date=[+m[3],+m[2],+m[1]];
    if(!date)return null;
    const [y,mo,d]=date,check=new Date(Date.UTC(y,mo-1,d));
    return check.getUTCFullYear()===y&&check.getUTCMonth()===mo-1&&check.getUTCDate()===d?date:null;
  }
  function ageOf(value,now){
    const date=birth(value);if(!date)return null;
    const today=new Date(now),[y,mo,d]=date;
    const years=today.getFullYear()-y-((today.getMonth()+1<mo||(today.getMonth()+1===mo&&today.getDate()<d))?1:0);
    return years>=0&&years<=120?years:null;
  }
  const cities=('Banda Aceh|Langsa|Lhokseumawe|Sabang|Subulussalam|Medan|Binjai|Gunungsitoli|Padangsidimpuan|Pematangsiantar|Sibolga|Tanjungbalai|Tebing Tinggi|'+
    'Padang|Bukittinggi|Padang Panjang|Pariaman|Payakumbuh|Sawahlunto|Solok|Pekanbaru|Dumai|Batam|Tanjungpinang|Jambi|Sungai Penuh|Palembang|Lubuklinggau|'+
    'Pagar Alam|Prabumulih|Bengkulu|Bandar Lampung|Metro|Pangkalpinang|Jakarta|Jakarta Pusat|Jakarta Utara|Jakarta Barat|Jakarta Selatan|Jakarta Timur|'+
    'Bandung|Banjar|Bekasi|Bogor|Cimahi|Cirebon|Depok|Sukabumi|Tasikmalaya|Serang|Cilegon|Tangerang|Tangerang Selatan|Semarang|Magelang|Pekalongan|'+
    'Salatiga|Surakarta|Solo|Tegal|Yogyakarta|Jogja|Surabaya|Batu|Blitar|Kediri|Madiun|Malang|Mojokerto|Pasuruan|Probolinggo|Denpasar|Mataram|Bima|'+
    'Kupang|Pontianak|Singkawang|Palangka Raya|Banjarmasin|Banjarbaru|Samarinda|Balikpapan|Bontang|Tarakan|Manado|Bitung|Kotamobagu|Tomohon|'+
    'Gorontalo|Palu|Makassar|Palopo|Parepare|Kendari|Baubau|Ambon|Tual|Ternate|Tidore Kepulauan|Jayapura|Sorong').split('|');
  function cityOf(value){
    const named=value.match(/(?<![\p{L}])(Kota|Kabupaten|Kab\.)\s+(\p{Lu}[\p{L}'-]*(?:\s+\p{Lu}[\p{L}'-]*){0,2})/u);
    if(named)return named[1]==='Kota'?named[2]:'Kabupaten '+named[2];
    // A street often carries a city's name, so only what comes after the first comma counts.
    const tail=value.slice(value.indexOf(',')+1);
    if(!value.includes(','))return null;
    let found=null,at=-1;
    for(const name of cities){
      const m=new RegExp('(?<![\\p{L}])'+name+'(?![\\p{L}])','u').exec(tail);
      if(m&&(m.index>at||(m.index===at&&name.length>found.length))){found=name;at=m.index;}
    }
    return found;
  }
  const female=new Set(('siti sri dewi ayu putri fitri fitriani indah rina rini wulan ratna lestari anisa annisa nisa aisyah fatimah nurul yuliana yuni endang '+
    'sari maya mega intan citra novi nadia nabila salsabila zahra rahma rahmawati kurniawati susanti lina lia tuti desi ani ida ningsih agustina anggraini '+
    'puspita melati larasati dinda tiara vina sinta shinta wahyuni handayani suryani yanti ratih retno sekar kartini diah dyah nia tia lilis yulia siska '+
    'angelina maria theresia monica jessica clara').split(' '));
  const male=new Set(('budi agus joko bambang slamet ahmad achmad muhammad mohammad muhamad mohamad rizky rizki dimas bayu arif hendra hendro heru eko '+
    'teguh yusuf ilham fauzan fikri irfan reza rudi rudy agung iwan hadi bagus gilang galih aditya raka bima taufik rahmat hidayat imam ridwan faisal '+
    'firman gunawan setiawan kurniawan hartono tono doni dodi yoga sutrisno haryanto wahyudi supriyadi sugeng sigit yogi rangga dika dicky kevin david '+
    'michael daniel joseph yosef petrus paulus antonius').split(' '));
  const titleFemale=/(?:^|[^\p{L}])(?:bu|ibu|mbak|mba|nona|nyonya|ny\.|sdri\.|saudari|mrs\.?|ms\.?|miss|madam|tante)\s*$/iu;
  const titleMale=/(?:^|[^\p{L}])(?:pak|bapak|mas|tuan|tn\.|sdr\.|saudara|mr\.?|sir|om)\s*$/iu;
  const englishWords=/\b(?:the|and|to|for|of|is|are|am|my|your|please|write|letter|with|this|that|in|on|will|can|be|a|an|about|reply|note|short|old|enough|rent|car|date|birth|home|address|name|phone|email|landlord|dear|hello|thank|reference|student)\b/gi;
  const indonesianWords=/\b(?:yang|dan|untuk|dengan|saya|aku|ini|itu|tolong|buatkan|buat|dari|ke|di|tidak|bisa|sudah|akan|juga|sedang|alamat|lahir|tanggal|rumah|nomor|surat|mau|bagaimana|apa|adalah|terjemahkan|bahasa|kirim)\b/gi;
  const english=text=>(text.match(englishWords)||[]).length>(text.match(indonesianWords)||[]).length;
  function addHints(pieces,text){
    const en=english(text),needsGender=en||/bahasa inggris|in english|english version|translat/i.test(text),pronoun=/\b(?:she|he|her|hers|him|his)\b/i.test(text);
    const seen=new Set();
    pieces.forEach((piece,i)=>{
      if(!piece.token)return;
      const kind=kindOf(piece.token),first=!seen.has(piece.token);seen.add(piece.token);
      if(kind==='LAHIR'){const years=ageOf(piece.text,piece.now);if(first&&years!==null)piece.note=en?'age '+years:'umur '+years+' tahun';}
      else if(kind==='ALAMAT'){const place=cityOf(piece.text);if(first&&place)piece.note=(en?'in ':'di ')+place;}
      else if(kind==='NAMA'){
        const before=pieces[i-1]&&!pieces[i-1].token?pieces[i-1].text:'';
        const titled=titleFemale.test(before)?'perempuan':titleMale.test(before)?'laki-laki':'';
        const word=piece.text.trim().split(/\s+/)[0].toLowerCase();
        const gender=titled||piece.gender||(female.has(word)?'perempuan':male.has(word)?'laki-laki':'');
        if(gender)piece.gender=gender;
        if(first&&gender&&needsGender&&!titled&&!pronoun)piece.note=en?(gender==='perempuan'?'female':'male'):gender;
      }
    });
  }
  // For the author's own screen only: the text in pieces, with the original next to each token, so a missed word
  // can still be hidden by hand. Adapters keep using accessPolicy.screen(), which never returns an original.
  function review(value,options={}){
    const {memory,hints=false,now=Date.now()}=options&&typeof options==='object'?options:{};
    const stop=(status,reason='')=>({status,reason,parts:[]});
    if(typeof value!=='string'||!value.trim())return stop('empty');
    if(value.length>8192)return stop('blocked','long');
    const text=normalizeSensitive(value.normalize('NFKC')).replace(/\p{Cf}/gu,'');
    if(accessPolicy.screen(value).status==='blocked')return stop('blocked',credentialRule.test(text)?'secret':'format');
    const {masked,values}=hybridRedact(text);
    let pieces=masked.split(/(\[[A-Z]+_\d+\])/).filter(Boolean).map(p=>values.has(p)?{text:values.get(p),token:p,fresh:true}:{text:p});
    if(pieces.map(p=>p.text).join('')!==text)return stop('blocked','format');
    const usingMemory=memory!==undefined,known=usingMemory?remembered(memory,now):[];
    if(usingMemory){
      const byToken=new Map(known.map(k=>[k.token,k])),byKey=new Map();
      for(const k of known)if(!byKey.has(keyOf(k.value)))byKey.set(keyOf(k.value),k);
      // A value already sent is hidden again, even where the rules miss it.
      if(known.length){
        const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
        const finder=new RegExp('(?<![\\p{L}\\p{N}_])(?:'+[...known].sort((a,b)=>b.value.length-a.value.length).map(k=>escape(k.value.trim())).join('|')+')(?![\\p{L}\\p{N}_])','giu');
        pieces=pieces.flatMap(p=>{
          if(p.token)return [p];
          const out=[];let from=0;
          for(const m of p.text.matchAll(finder)){
            const hit=byKey.get(keyOf(m[0]));if(!hit)continue;
            if(m.index>from)out.push({text:p.text.slice(from,m.index)});
            out.push({text:m[0],token:hit.token,gender:hit.gender});from=m.index+m[0].length;
          }
          if(from<p.text.length)out.push({text:p.text.slice(from)});
          return out;
        });
      }
      // Tokens the AI already saw stay as they are; new data gets a number nobody used yet.
      const used=new Set([...known.map(k=>k.token),...pieces.filter(p=>!p.token&&tokenShape.test(p.text)).map(p=>p.text)]);
      const top={},given=new Map();
      for(const t of known.map(k=>k.token))top[kindOf(t)]=Math.max(top[kindOf(t)]||0,numberOf(t));
      for(const p of pieces){
        if(!p.fresh)continue;
        if(given.has(p.token)){p.token=given.get(p.token);continue;}
        const hit=byKey.get(keyOf(p.text));let token;
        if(hit){token=hit.token;p.gender=hit.gender;}
        else{const kind=kindOf(p.token);let n=top[kind]||0;do{n++;token='['+kind+'_'+n+']';}while(used.has(token));top[kind]=n;used.add(token);}
        given.set(p.token,token);p.token=token;
      }
      // Nothing new to hide, but remembered tokens: a reply to read with the originals.
      if(!pieces.some(p=>p.token)&&known.length){
        pieces=pieces.flatMap(p=>p.text.split(/(\[[A-Z]+_\d+\])/).filter(Boolean).map(t=>byToken.has(t)?{text:t,original:byToken.get(t).value}:{text:t}));
      }
    }
    if(hints){for(const p of pieces)p.now=now;addHints(pieces,text);}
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
      pos+=piece.text.length;
      const to=i===pieces.length-1?source.length:at(pos,!!piece.token);
      const part={text:source.slice(from,to)};
      if(piece.token){part.token=piece.token;if(piece.note)part.note=piece.note;if(piece.gender)part.gender=piece.gender;}
      else if(piece.original)part.original=piece.original;
      parts.push(part);from=to;
    });
    const hidden=parts.some(p=>p.token),out={status:hidden?'masked':parts.some(p=>p.original)?'restore':'unmatched',reason:'',parts};
    if(usingMemory)out.known={taken:known.map(k=>k.token),data:known.filter(k=>kindOf(k.token)==='DATA').map(k=>[k.value,k.token])};
    return out;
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
  return Object.freeze({labels,threshold,ttl,memoryTtl,createSession,inspect,review,prepareLocalReply});
})();
