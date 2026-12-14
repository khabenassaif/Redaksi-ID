'use strict';
const privacy=(()=>{
  const el=id=>document.getElementById(id),root=el('privacyBody'),hold=new Set(),routes=new Map();
  const node=(tag,txt,cl)=>{
    const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cl)n.className=cl;return n;
  };
  function section(id,title,icon,fn){routes.set(id,{title,icon,fn});}
  function analyze(text){
    const out=hybridRedact(text),review=privacyRisk.inspect(text,out,[...hold]);
    if(!review.empty&&!review.blocked){
      const normalized=normalizeSensitive(text.normalize('NFKC')).replace(/\p{Cf}/gu,'');
      if(blockedInput(normalized)||/rid_[a-zA-Z0-9_-]{43}/i.test(normalized)){
        Object.assign(review,{guard:true,blocked:true,score:100,band:'Kritis'});
      }
    }
    for(const row of review.rows){
      const base=out.aliases[row.token];
      if(base)row.reason+=' Prediksi model konteks. Aturan awal membaca '+base+'. Bobot tertinggi dipertahankan.';
      if(row.key==='EMAIL'&&/\[at\]/i.test(out.values.get(row.token)))row.reason='Format email dengan pemisah [at] dan [dot].';
    }
    return {...out,review};
  }
  function meter(r){
    el('riskLine').hidden=r.empty;el('riskLine').dataset.level=r.band;
    el('riskMeter').value=r.score;el('riskNumber').textContent=r.score+' / 100';el('riskBand').textContent=r.band;
  }
  function button(label,fn,style='light'){
    const b=node('button',label,'btn compact '+style);b.type='button';b.onclick=fn;return b;
  }
  function link(label,dest,style='btn light compact'){const a=node('a',label,style);a.href=dest;return a;}
  function intro(title,lead){root.append(node('h1',title),node('p',lead,'lede'));}
  function show(id){
    if(!routes.has(id))id='ringkasan';
    const links=el('privacyLinks');links.replaceChildren();
    for(const name of ['ringkasan','inspeksi','kebijakan','agen','vault','dokumen','lab','laporan']){
      const r=routes.get(name);if(!r)continue;
      const a=link(r.title,'#privasi/'+name,'');
      const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
      icon.setAttribute('aria-hidden','true');
      const use=document.createElementNS(icon.namespaceURI,'use');use.setAttribute('href','#'+r.icon);icon.append(use);a.prepend(icon);
      if(id===name||(name==='lab'&&['aliran','nama'].includes(id)))a.setAttribute('aria-current','page');
      links.append(a);
    }
    root.replaceChildren();const page=routes.get(id);document.title=page.title+' · Redaksi-ID';page.fn();
  }
  function stat(value,text){const n=node('div');n.append(node('span',text),node('strong',value));return n;}
  function actions(...items){const row=node('div',undefined,'deskActions');row.append(...items);return row;}
  function summary(...items){
    const box=node('div',undefined,'riskHero'),r=node('div',undefined,'riskFacts');r.append(...items);box.append(r);return box;
  }
  function choice(label,items,value){
    const field=node('label',label,'privacyField'),input=node('select');
    for(const [id,txt] of Object.entries(items))input.add(new Option(txt,id));
    if(value!==undefined)input.value=value;
    field.append(input);return [field,input];
  }
  function notice(txt=''){const p=node('p',txt,'noticeBox');p.setAttribute('role','status');return p;}
  function inspector(){
    intro('Periksa temuan','Lihat alasan setiap penanda pada pesan di Demo. Nilai asli tidak ditampilkan di sini.');
    const r=analyze(editor.value).review;
    if(r.empty){root.append(notice('Belum ada pesan untuk diperiksa.'),actions(link('Pilih contoh di demo','#demo')));return;}
    const facts=summary(stat(r.score+' / 100','Skor sensitivitas'),stat(r.band,'Tingkat risiko'),stat(r.blocked?'Ditahan':r.count?(mode==='monitor'?'Monitor':'Disamarkan'):'Tinjau ulang','Keputusan demo'));
    facts.append(node('p',r.guard?'Pola rahasia akses atau instruksi berisiko menghentikan simulasi. Hapus bagian tersebut sebelum melanjutkan.':r.rule?'Kebijakan sesi menahan kategori '+r.rule+'.':!r.count?'Belum ada pola dikenali. Periksa isi pesan secara manual.':mode==='monitor'?'Dalam Monitor, data asli masih terlihat. Salin dinonaktifkan di demo.':'Hasil berisi '+r.unique+' token berbeda dari '+r.count+' kemunculan. Periksa juga bagian yang tidak ditandai.'));
    root.append(facts);
    const manual=new Set(editor.value.match(/\[PRIVAT_\d+\]/gi)||[]).size;
    if(manual)root.append(notice(manual+' penanda manual dalam draf. Skor otomatis hanya menghitung pola yang masih terdeteksi.'));
    if(r.rows.length){
      root.append(node('h2','Mengapa data ini ditandai?'));
      const list=node('ul',undefined,'reasonList');
      for(const row of r.rows){
        const item=node('li'),desc=node('div');
        desc.append(node('b',row.label+(row.count>1?' · '+row.count+' kali':'')),node('p',row.reason));
        item.append(node('code',row.token),desc,node('strong',row.weight+' poin'));list.append(item);
      }
      root.append(list);
    }
    const details=node('details'),head=node('summary','Cara membaca skor');head.append(node('span','+'));
    details.append(head,node('p',r.guard?'Pola yang wajib ditahan mendapat 100 poin.':'Bobot tertinggi '+r.base+' + tambahan '+r.bonus+' = '+r.score+' poin'+(r.base+r.bonus>99?' setelah batas 99 diterapkan.':'.')),
      node('p','Ambil bobot tertinggi. Tambah 10 untuk tiap jenis lain dan 5 untuk tiap nilai unik tambahan dalam jenis yang sama. Pengulangan nilai yang sama tidak menaikkan skor. Maksimum 99, kecuali penahanan wajib karena pola rahasia atau instruksi berisiko (100).'),
      node('p','0 berarti tidak ada pola, 1–39 rendah, 40–69 sedang, 70–99 tinggi, dan 100 kritis. Skor ini belum dikalibrasi sebagai peluang kebocoran. Kebijakan sesi dapat menahan pesan pada skor berapa pun.'));
    root.append(details,actions(link('Edit di demo','#demo','btn blue compact'),link('Coba izin agen','#privasi/agen'),button('Hapus pesan',()=>{editor.value='';render();show('inspeksi');root.querySelector('a').focus();})));
  }
  section('inspeksi','Periksa temuan','magnifier',inspector);
  return {meter,analyze,show,section,el,node,button,link,intro,root,stat,hold,actions,summary,choice,notice};
})();
