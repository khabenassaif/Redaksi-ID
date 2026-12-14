'use strict';
(()=>{
  const by=id=>document.getElementById(id);
  const draft=by('draft'),output=by('output'),policy=by('policy'),review=by('review'),note=by('note');
  const rules={basic:[],health:['BPJS','RM','DIAGNOSIS'],contact:['EMAIL','HP']};
  const sample='Panggil saya Rani Kuning. Tolong buatkan ringkasan jadwal bimbingan hari Kamis.\n\nKirim hasilnya ke rani@example.test atau hubungi 0812-0000-0012.';
  const reminder=note.textContent;
  let version=0,accepted=null,shown=null;
  const limit=8192;
  function message(value,alert=false){note.textContent=value;note.classList.toggle('alert',alert);}
  function scan(){
    if(!Object.hasOwn(rules,policy.value))return {status:'blocked',text:''};
    return accessPolicy.screen(draft.value,false,rules[policy.value]);
  }
  function enable(allowed){by('copy').disabled=by('save').disabled=!allowed;}
  function clearApproval(){accepted=null;review.checked=false;enable(false);}
  function draw(){
    ++version;
    clearApproval();shown=null;review.disabled=true;
    const empty=!draft.value.trim(),long=draft.value.length>limit;
    by('count').textContent=draft.value.length+' / 8192';
    by('mask').disabled=empty;
    output.replaceChildren();by('findings').replaceChildren();
    const info=by('summary'),result=scan(),blocked=!empty&&result.status==='blocked';
    output.closest('section').classList.toggle('held',blocked);
    message(reminder);
    if(empty||blocked){
      info.textContent=empty?'Belum ada teks':'Ditahan';
      output.textContent=empty?'Hasil akan muncul saat Anda menulis.':long?'Draf melebihi 8.192 karakter. Bagi teks menjadi beberapa bagian.':'Pesan ditahan. Periksa data sesuai aturan, rahasia akses, instruksi berisiko, atau format teks.';
      by('findings').textContent=empty?'Gunakan contoh untuk mulai.':'Salin dan unduh dinonaktifkan.';
      return;
    }
    const parts=result.text.split(/(\[[A-Z]+_\d+\])/g);
    for(const [i,part] of parts.entries()){
      if(i%2){const mark=document.createElement('mark');mark.textContent=part;output.append(mark);}
      else output.append(part);
    }
    info.textContent=result.count?result.count+' temuan otomatis':'Tidak ada pola baru';
    const labels=Object.entries(result.types).map(([type,count])=>privacyRisk.levels[type][1]+' × '+count);
    const manual=result.text.match(/\[PRIVAT_\d+\]/g)?.length||0;
    if(manual)labels.push('Penanda privat × '+manual);
    if(!labels.length)by('findings').textContent='Periksa data yang mungkin belum dikenali.';
    for(const text of labels){const item=document.createElement('span');item.textContent=text;by('findings').append(item);}
    shown={src:draft.value,rule:policy.value,text:result.text};review.disabled=false;
  }
  function matches(){
    return !!shown&&shown.src===draft.value&&shown.rule===policy.value&&shown.text===output.textContent&&
      shown.text!==''&&scan().text===shown.text;
  }
  review.onchange=()=>{
    if(!matches()){draw();return;}
    accepted=review.checked?shown:null;enable(!!accepted);
    message(accepted?'Hanya teks di panel hasil yang akan disalin atau diunduh.':reminder);
  };
  function approved(){
    if(!review.checked||!accepted||accepted!==shown||!matches()){draw();message('Periksa kembali hasil terbaru.',true);return null;}
    return accepted.text;
  }
  draft.oninput=policy.onchange=draw;
  function reset(){draft.value='';by('upload').value='';draw();}
  by('clear').onclick=()=>{reset();draft.focus();message('Draf dibersihkan. Papan klip dan unduhan di perangkat tidak berubah.');};
  by('example').onclick=()=>{
    if(draft.value.trim()&&draft.value!==sample&&!confirm('Ganti draf dengan contoh?'))return;
    draft.value=sample;draw();
  };
  by('mask').onclick=()=>{
    const start=draft.selectionStart,end=draft.selectionEnd;
    if(!draft.value.slice(start,end).trim()){message('Blok bagian draf asli yang ingin disamarkan.',true);draft.focus();return;}
    let i=1;
    while(draft.value.includes('[PRIVAT_'+i+']'))i++;
    const tag='[PRIVAT_'+i+']';
    draft.setRangeText(tag,start,end,'end');draw();draft.focus();
    message('Bagian yang dipilih diganti dengan '+tag+'. Periksa jika ada bagian serupa di tempat lain.');
  };
  by('open').onclick=()=>by('upload').click();
  by('upload').onchange=async e=>{
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    const current=++version;
    clearApproval();review.disabled=true;shown=null;
    try{
      if(!/\.(txt|md)$/i.test(file.name)||file.size>32772)throw Error();
      const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(current!==version)return;
      if(!value.trim()||value.length>limit||value.includes('\0'))throw Error();
      if(draft.value.trim()&&!confirm('Ganti draf dengan isi berkas?')){draw();return;}
      draft.value=value;draw();
    }catch{
      if(current!==version)return;
      draw();message('Berkas tidak dimuat. Pilih TXT atau MD berisi teks UTF-8 hingga 8.192 karakter. Draf sebelumnya tetap ada.',true);
    }
  };
  by('copy').onclick=async()=>{
    const text=approved(),current=version;if(!text)return;
    try{
      await navigator.clipboard.writeText(text);
      if(current===version)message('Hasil disalin. Tempel ke aplikasi tujuan dan periksa sekali lagi.');
    }catch{
      if(current!==version)return;
      const range=document.createRange();range.selectNodeContents(output);
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      message('Browser membatasi papan klip. Salin teks hasil yang dipilih secara manual.');
    }
  };
  by('save').onclick=()=>{
    const text=approved();if(!text)return;
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.href=url;a.download='hasil-redaksi.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
    message('Unduhan hasil-redaksi.txt diminta. Periksa folder unduhan perangkat.');
  };
  window.addEventListener('pagehide',reset);
  window.addEventListener('pageshow',e=>{if(e.persisted)reset();});
  if(location.protocol==='file:'){
    document.querySelectorAll('[data-web]').forEach(el=>el.hidden=true);
    by('offline').hidden=false;
  }
  reset();
})();
