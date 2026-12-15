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
  const session=contextPrivacy.createSession(),semantic=by('semantic');
  const tutorial=['Saya mahasiswa semester 7. Tolong buat rencana belajar.','Saya berusia 22 tahun. Sesuaikan jadwalnya dengan kelas malam.','Saya kuliah di Universitas Contoh. Tambahkan waktu untuk bimbingan.'];
  let step=-1,timer;
  function options(){return {semantic:semantic.checked,hold:rules[policy.value]||['INVALID']};}
  function trace(result){
    const {prior,combined,turns,warning}=result;
    by('turns').textContent=turns+' pesan dicatat';
    by('traces').replaceChildren();
    for(const [id,label] of Object.entries(contextPrivacy.labels)){
      const item=document.createElement('span');
      const key=prior.includes(id)?'tercatat':result.details.includes(id)?'draf':result.generalized.includes(id)?'umum':'';
      item.dataset.state=key;
      item.textContent=label+(key?' · '+key:'');
      by('traces').append(item);
    }
    by('trace').classList.toggle('warning',warning);
    by('trailHint').textContent=warning?
      (prior.length>=3?'Petunjuk sebelumnya masih dapat dikaitkan. Hindari menambah rincian identitas.':
      'Gabungan '+combined.length+' jenis petunjuk bisa mengungkap identitas. Aktifkan Perumum detail atau ubah draf sebelum menyalin.'):
      result.changes?result.changes+' detail diperumum. Periksa kembali makna kalimat.':
      'Catat hanya petunjuk dari hasil yang sudah diperiksa. Isi pesan tidak masuk ke jejak.';
    by('walkthrough').hidden=step<0;
    by('walkthrough').textContent=step<0?'':step===3?'Latihan selesai. Reset sesi untuk menghapus jejak.':
      'Contoh '+(step+1)+' dari 3. '+(step<2?'Tinjau hasil, centang persetujuan, lalu pilih Catat & lanjut.':
      'Coba nyalakan dan matikan Perumum detail. Perhatikan perubahan pada hasil dan jejak.');
  }
  function enable(allowed){by('record').disabled=by('copy').disabled=by('save').disabled=!allowed;}
  function clearApproval(){accepted=null;review.checked=false;enable(false);}
  const lesson=by('lesson');
  function hideLesson(){lesson.hidden=true;by('lessonHint').textContent='';}
  function loadLesson(key,precise=false){
    if(!Object.hasOwn(contohPanduan,key))return;
    if(draft.value.trim()&&!confirm('Ganti draf dan aturan dengan contoh latihan?'))return;
    const example=contohPanduan[key];
    step=-1;
    policy.value=example.policy||'basic';
    semantic.checked=!!example.semantic&&!precise;
    by('firstHelp').open=false;
    draft.value=example.text;
    draw();
    by('lessonHint').textContent=precise?'Aktifkan Perumum detail untuk melihat perubahan usia dan kampus.':example.hint;
    lesson.hidden=false;
  }
  by('hideLesson').onclick=()=>{hideLesson();draft.focus();};
  for(const btn of document.querySelectorAll('[data-guide]'))btn.onclick=()=>{
    loadLesson(btn.dataset.guide);
    if(!lesson.hidden)draft.focus();
  };
  function draw(){
    hideLesson();
    ++version;
    clearApproval();shown=null;review.disabled=true;
    const empty=!draft.value.trim(),long=draft.value.length>limit;
    by('count').textContent=draft.value.length+' / 8192';
    by('mask').disabled=empty;
    by('startHint').hidden=!empty;
    output.replaceChildren();by('findings').replaceChildren();
    const info=by('summary'),result=session.preview(draft.value,options()),blocked=!empty&&result.status==='blocked';
    output.closest('section').classList.toggle('held',blocked);
    trace(result);message(reminder);
    by('reviewHint').hidden=empty;
    by('reviewHint').textContent=empty?'':blocked?'Hasil belum bisa disalin. Ubah draf terlebih dahulu.':
      'Periksa lagi nama dan detail yang masih terlihat. Centang kotak di bawah untuk menyalin atau mengunduh hasil.';
    if(empty||blocked){
      info.textContent=empty?'Belum ada teks':'Ditahan';
      output.textContent=empty?'Hasil akan muncul saat Anda menulis.':long?'Draf melebihi 8.192 karakter. Bagi teks menjadi beberapa bagian.':policy.value==='contact'?'Periksa apakah ada email atau nomor HP. Hapus kontak, kode rahasia, atau bagian sensitif lain dari draf.':policy.value==='health'?'Periksa data kesehatan seperti nomor BPJS atau diagnosis. Hapus bagian sensitif dan kode rahasia dari draf.':'Periksa draf. Hapus kata sandi, kode masuk, kunci API, atau instruksi berisiko. Pastikan format teks sesuai.';
      by('findings').textContent=empty?'Gunakan contoh untuk mulai.':'Salin dan unduh dinonaktifkan.';
      return;
    }
    const parts=result.text.split(/(\[[A-Z]+_\d+\])/g);
    for(const [i,part] of parts.entries()){
      if(i%2){const mark=document.createElement('mark');mark.textContent=part;output.append(mark);}
      else output.append(part);
    }
    info.textContent=result.changes?result.count+' disamarkan · '+result.changes+' diperumum':result.count?result.count+' temuan otomatis':'Tidak ada pola baru';
    const labels=Object.entries(result.types).map(([type,count])=>privacyRisk.levels[type][1]+' × '+count);
    for(const id of result.generalized)labels.push(contextPrivacy.labels[id]+' diperumum');
    const manual=result.text.match(/\[PRIVAT_\d+\]/g)?.length||0;
    if(manual)labels.push('Penanda privat × '+manual);
    if(!labels.length)by('findings').textContent='Periksa data yang mungkin belum dikenali.';
    for(const text of labels){const item=document.createElement('span');item.textContent=text;by('findings').append(item);}
    shown={src:draft.value,rule:policy.value,semantic:semantic.checked,result,text:result.text};review.disabled=false;
  }
  function matches(){
    return !!shown&&shown.src===draft.value&&shown.rule===policy.value&&shown.text===output.textContent&&
      shown.semantic===semantic.checked&&session.state().turns===shown.result.turns&&
      shown.text!==''&&contextPrivacy.inspect(draft.value,options()).text===shown.text;
  }
  review.onchange=()=>{
    if(!matches()){draw();return;}
    accepted=review.checked?shown:null;enable(!!accepted);
    by('reviewHint').hidden=!!accepted;
    message(accepted?'Hanya teks di panel hasil yang akan disalin atau diunduh.':reminder);
  };
  function approved(){
    if(!review.checked||!accepted||accepted!==shown||!matches()){draw();message('Periksa kembali hasil terbaru.',true);return null;}
    return accepted.text;
  }
  draft.oninput=()=>{step=-1;draw();};
  semantic.onchange=policy.onchange=draw;
  function forget(){clearTimeout(timer);session.reset();step=-1;}
  function expire(){
    const left=session.state().expires-Date.now();
    if(left>0){timer=setTimeout(expire,left+10);return;}
    forget();draw();message('Sesi sudah berakhir. Jejak dihapus dan draf perlu ditinjau ulang.');
  }
  by('forget').onclick=()=>{forget();draw();message('Jejak dihapus. Draf saat ini tetap dapat diperiksa.');};
  by('record').onclick=()=>{
    if(!approved())return;
    try{session.commit(shown.result);}catch{draw();message('Sesi berubah. Periksa kembali hasil.',true);return;}
    clearTimeout(timer);timer=setTimeout(expire,contextPrivacy.ttl+10);
    if(step>=0&&step<tutorial.length)step++;else step=-1;
    draft.value=tutorial[step]||'';draw();
    if(!draft.value)draft.focus();
    message('Jenis petunjuk dicatat di tab ini selama 15 menit sejak pencatatan terakhir. Tidak ada pesan yang dikirim.');
  };
  by('tryTurns').onclick=()=>{
    if((draft.value.trim()||session.state().turns)&&!confirm('Mulai latihan dengan draf dan jejak baru?'))return;
    forget();step=0;semantic.checked=false;draft.value=tutorial[0];draw();
  };
  function reset(){draft.value='';by('upload').value='';draw();}
  by('clear').onclick=()=>{step=-1;reset();draft.focus();message('Draf dibersihkan. Papan klip dan unduhan di perangkat tidak berubah.');};
  by('example').onclick=()=>{
    if(draft.value.trim()&&draft.value!==sample&&!confirm('Ganti draf dengan contoh?'))return;
    step=-1;draft.value=sample;draw();
  };
  by('mask').onclick=()=>{
    const start=draft.selectionStart,end=draft.selectionEnd;
    if(!draft.value.slice(start,end).trim()){message('Blok bagian draf asli yang ingin disamarkan.',true);draft.focus();return;}
    let i=1;
    while(draft.value.includes('[PRIVAT_'+i+']'))i++;
    const tag='[PRIVAT_'+i+']';
    step=-1;draft.setRangeText(tag,start,end,'end');draw();draft.focus();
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
      step=-1;draft.value=value;draw();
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
  window.addEventListener('pagehide',()=>{forget();reset();});
  window.addEventListener('pageshow',e=>{if(e.persisted)reset();});
  if(location.protocol==='file:'){
    document.querySelectorAll('[data-web]').forEach(el=>el.hidden=true);
    by('offline').hidden=false;
  }
  reset();
  // Links select only bundled training examples on a new page, never user-provided text.
  const requested=/^#contoh-(alur|kontak|kampus|kampus-rinci|tahan)$/.exec(location.hash);
  if(requested)loadLesson(requested[1].split('-')[0],requested[1]==='kampus-rinci');
  if(location.hash==='#latihan')by('tryTurns').click();
})();
