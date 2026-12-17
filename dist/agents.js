'use strict';
(()=>{
  const {node,root,link,button,analyze,section,intro,choice,actions,notice}=privacy;
  const scopes={local:'Redaksi lokal',gemini:'Gemini · simulasi',openai:'OpenAI · simulasi'};
  let vault=null,grant=null,version=0;
  async function createSample(){
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12)),data=crypto.getRandomValues(new Uint8Array(32));
    try{
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data);
      return {key,iv,cipher};
    }finally{data.fill(0);}
  }
  async function verify(entry){
    const data=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:entry.iv},entry.key,entry.cipher));
    try{return data.length===32;}finally{data.fill(0);}
  }
  function vaultView(){
    intro('Brankas uji','Coba siklus kunci dengan data acak buatan browser. Halaman ini tidak menerima kredensial asli.');
    const note=notice(),available=!!globalThis.crypto?.subtle;
    function refresh(){
      create.textContent=vault?'Rotasi kunci uji':'Buat kunci uji';
      create.disabled=!available;check.disabled=erase.disabled=!vault;
      note.textContent=!available?'Web Crypto tidak tersedia di browser ini.':vault?'Kunci uji ke-'+version+' aktif. Data contoh terenkripsi dengan AES-GCM 256 bit.':'Brankas kosong. Buat satu kunci untuk menguji izin agen ke penyedia simulasi.';
    }
    const create=button('Buat kunci uji',async()=>{
      create.disabled=erase.disabled=check.disabled=true;
      try{
        const entry=await createSample();
        if(!note.isConnected)return;
        vault=entry;version++;if(grant?.scope!=='local')grant=null;
        refresh();if(version>1)note.textContent+=' Izin penyedia sebelumnya dicabut.';
      }catch{refresh();note.textContent='Kunci uji gagal dibuat. Coba lagi di browser yang mendukung Web Crypto.';}
    },'blue');
    const check=button('Verifikasi',async()=>{
      const sample=vault;
      try{if(await verify(sample)&&vault===sample)note.textContent='Verifikasi berhasil. Data uji dapat dibuka dengan kunci di tab ini.';}
      catch{note.textContent='Verifikasi gagal. Buat ulang kunci uji.';}
    });
    const erase=button('Hapus kunci',()=>{vault=null;if(grant?.scope!=='local')grant=null;refresh();note.textContent='Kunci uji dilepas dan izin penyedia dicabut.';});
    refresh();
    root.append(note,actions(create,check,erase),node('h2','Apa yang tersimpan?'),
      node('p','Browser membuat 32 bita acak dan mengenkripsinya dengan kunci yang tidak bisa diekspor lewat Web Crypto. Kunci dan hasil enkripsi hanya ada di memori tab sampai dihapus atau halaman dimuat ulang.'),
      node('p','Simulasi ini hanya menunjukkan alur izin. Untuk penggunaan nyata, simpan rahasia di sisi server dan berikan agen hak menjalankan tindakan tertentu saja.','captionNote'),
      actions(link('Atur izin agen','#privasi/agen','btn blue compact'),link('Lihat integrasi','#integrasi')));
  }
  function agentView(){
    intro('Izin agen','Periksa apa yang akan diterima agen, lalu uji satu tindakan. Simulasi ini berjalan di browser tanpa menghubungi penyedia AI.');
    const status=notice(),answer=notice(),[scopeLabel,scope]=choice('Izin untuk',scopes),
      [ttlLabel,ttl]=choice('Berlaku selama',{5:'5 menit',15:'15 menit',30:'30 menit'}),
      [requestLabel,request]=choice('Tujuan permintaan',scopes);
    const output=node('div',undefined,'agentOutput'),policyNote=node('p','','captionNote');
    let approval=null,revision=0;
    const dest=v=>v==='local'?'redact':v;
    const profile=()=>accessPolicy.create(dest(scope.value),Number(ttl.value),privacy.hold);
    function reset(){
      revision++;answer.dataset.state='idle';approval=null;approve.disabled=true;output.replaceChildren();
      answer.textContent='Periksa draf dan izin sebelum memberi persetujuan.';
    }
    function sync(){
      if(grant&&Date.now()>=grant.until){grant=null;reset();answer.textContent='Izin sudah kedaluwarsa. Buat izin baru.';}
      status.textContent=grant?'Izin sekali pakai untuk '+scopes[grant.scope]+' hingga '+new Date(grant.until).toLocaleTimeString('id-ID')+'.':'Belum ada izin aktif. Semua permintaan akan ditolak.';
      status.dataset.state=grant?'ok':'idle';revoke.disabled=!grant;
    }
    function profileSummary(){
      const p=profile();
      policyNote.textContent='Profil untuk '+scopes[scope.value]+' · '+p.minutes+' menit · sekali pakai. '+(p.hold.length?'Kategori ditahan: '+p.hold.map(k=>privacyRisk.levels[k][1]).join(', ')+'.':'Hanya penahanan wajib yang aktif.');
    }
    const issue=button('Beri izin',()=>{
      reset();
      if(scope.value!=='local'&&!vault){sync();status.textContent+=' Buat kunci uji di Brankas sebelum memberi izin penyedia.';return;}
      const p=profile();
      grant={scope:scope.value,until:Date.now()+p.minutes*60000,p};request.value=scope.value;sync();
    },'blue');
    const revoke=button('Cabut izin',()=>{grant=null;reset();sync();});
    function examine(){
      sync();
      if(!grant)return 'Ditolak. Belum ada izin aktif.';
      if(grant.scope!==request.value)return 'Ditolak. Tujuan di luar cakupan izin.';
      if(request.value!=='local'&&!vault)return 'Ditolak. Kunci uji tidak tersedia.';
      if(!editor.value.trim())return 'Ditolak. Isi dulu draf di Demo.';
      if(mode==='monitor')return 'Ditolak. Aktifkan mode Redaksi di Demo.';
      if(JSON.stringify(grant.p)!==JSON.stringify(profile()))return 'Profil berubah. Beri izin baru untuk memakai pengaturan ini.';
      if(analyze(editor.value).review.blocked||accessPolicy.screen(editor.value,false,grant.p.hold).status==='blocked')
        return 'Ditolak. Pesan ditahan oleh pemeriksaan keamanan atau kebijakan sesi.';
      return '';
    }
    function preview(data){
      const local=request.value==='local';
      const heading=node('h3',local?'Hasil penyaringan lokal':'Teks yang akan dibaca model');
      const payload=node('pre',data.text,'outgoingText');payload.tabIndex=0;
      const line=node('p',local?'Teks tetap di perangkat ini. Tidak ada permintaan ke AI.':'Di gateway, kunci dipakai untuk autentikasi oleh server. Kunci tidak dimasukkan ke pesan model.','captionNote');
      output.replaceChildren(heading,payload,line,node('p','Periksa juga bagian yang belum ditandai. Edit draf jika ada data sensitif yang tersisa.','captionNote'));
    }
    const preflight=button('Periksa permintaan',()=>{
      reset();const why=examine();
      if(why){answer.textContent=why;answer.dataset.state='denied';return;}
      const data=accessPolicy.screen(editor.value,false,grant.p.hold);
      approval={grant,destination:request.value,text:editor.value,entry:vault};
      preview(data);answer.dataset.state='ok';
      answer.textContent=scopes[request.value]+' · '+data.count+' temuan disamarkan. Tinjau hasil sebelum menyetujui.';
      approve.disabled=false;
    },'blue');
    const approve=button('Setujui sekali',async()=>{
      const pending=approval;reset();const serial=revision;
      function stale(){return serial!==revision||!pending||pending.grant!==grant||pending.destination!==request.value||pending.text!==editor.value||pending.entry!==vault;}
      const fail='Persetujuan tidak berlaku. Periksa ulang permintaan.';
      if(stale()||examine()){answer.textContent=fail;return;}
      try{
        if(request.value!=='local'&&!await verify(pending.entry))throw Error();
        if(!answer.isConnected||stale()||examine()){answer.textContent=fail;return;}
        grant=null;sync();status.textContent='Izin sudah digunakan. Buat izin baru untuk tindakan berikutnya.';
        answer.dataset.state='ok';answer.textContent='Satu simulasi disetujui untuk '+scopes[request.value]+'. Tidak ada pesan atau kunci yang dikirim.';
      }catch{answer.textContent='Verifikasi kunci gagal. Simulasi dihentikan.';}
    });
    const saved=node('p','','captionNote');saved.setAttribute('role','status');
    const download=button('Unduh profil JSON',()=>{
      const body=JSON.stringify(profile(),null,2)+'\n';
      const url=URL.createObjectURL(new Blob([body],{type:'application/json'}));
      const a=link('',url);a.download='izin-redaksi.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
      saved.textContent='Profil disiapkan. Periksa tujuan dan kategori di terminal sebelum menerbitkan izin.';
    },'blue');
    function changed(){reset();answer.dataset.state='idle';profileSummary();sync();saved.textContent='';}
    scope.onchange=ttl.onchange=request.onchange=changed;
    if(grant){scope.value=request.value=grant.scope;ttl.value=String(grant.p.minutes);}
    changed();
    const steps=node('details',undefined,'terminalSteps'),title=node('summary','Cara memakai profil di gateway lokal');title.append(node('span','+'));
    steps.append(title,node('p','Ekstrak kit Node.js v0.9 dan simpan izin-redaksi.json di dalamnya. Jalankan perintah berikut di terminal privat dari folder tersebut.'),
      node('pre','node setup.mjs review izin-redaksi.json\nnode setup.mjs issue izin-redaksi.json','outgoingText'),
      node('p','Periksa ringkasan, lalu ketik SETUJU untuk membuat token klien sekali pakai. Masa berlaku dimulai saat izin diterbitkan. Simpan token di klien tepercaya. Jangan tempel ke chat.'),
      node('p','Izin berlaku untuk permintaan pertama yang lolos ke tujuan tersebut, tanpa mengikat isi draf. Untuk layanan AI, konfigurasi penyedia di server mengikuti README. Panggilan nyata dapat berbiaya.'));
    root.append(status,actions(scopeLabel,ttlLabel,issue,revoke),actions(link(vault?'Kelola kunci uji':'Buat kunci di Brankas','#privasi/vault'),link('Tinjau kebijakan','#privasi/kebijakan')),
      node('h2','Uji satu permintaan'),node('p','Pilih tujuan yang sesuai dengan izin aktif. Pengujian memakai draf dari Demo dalam mode Redaksi.'),
      actions(requestLabel,preflight,link('Edit draf','#demo')),output,answer,actions(approve),
      node('h2','Gunakan aturan di aplikasi lokal'),node('p','Ekspor pilihan izin di atas beserta kategori yang ditahan. Berkas ini tidak berisi draf, kunci, atau token dan tidak dapat memberi akses sendiri.'),
      policyNote,actions(download,link('Unduh kit Node.js','redaksi-kit.zip')),saved,steps);
    const timer=setInterval(()=>{if(!status.isConnected)clearInterval(timer);else if(grant&&grant.until<=Date.now())sync();},1000);
  }
  section('agen','Izin agen','idcard',agentView);
  section('vault','Brankas','lock',vaultView);
})();
