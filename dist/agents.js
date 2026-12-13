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
    intro('Izin agen','Atur hak untuk satu tujuan, lalu periksa permintaan terhadap draf di Demo. Semua langkah disimulasikan di tab ini tanpa memanggil layanan AI.');
    const status=notice(),answer=notice(),[scopeLabel,scope]=choice('Izin untuk',scopes),
      [ttlLabel,ttl]=choice('Berlaku selama',{5:'5 menit',15:'15 menit',30:'30 menit'}),
      [requestLabel,request]=choice('Tujuan permintaan',scopes);
    let approval=null,revision=0;
    function reset(){revision++;approval=null;approve.disabled=true;answer.textContent='Periksa draf dan izin sebelum memberi persetujuan.';}
    function sync(){
      if(grant&&Date.now()>=grant.until){grant=null;reset();answer.textContent='Izin sudah kedaluwarsa. Buat izin baru.';}
      status.textContent=grant?'Izin aktif untuk '+scopes[grant.scope]+' hingga '+new Date(grant.until).toLocaleTimeString('id-ID')+'.':'Belum ada izin aktif. Semua permintaan akan ditolak.';
      revoke.disabled=!grant;
    }
    const issue=button('Beri izin',()=>{
      reset();
      if(scope.value!=='local'&&!vault){sync();status.textContent+=' Buat kunci uji di Brankas sebelum memberi izin penyedia.';return;}
      grant={scope:scope.value,until:Date.now()+Number(ttl.value)*60000};request.value=scope.value;sync();
    },'blue');
    const revoke=button('Cabut izin',()=>{grant=null;reset();sync();});
    const examine=()=>{
      sync();const {review:r,masked}=analyze(editor.value);
      if(!grant)return 'Ditolak. Belum ada izin aktif.';
      if(grant.scope!==request.value)return 'Ditolak. Tujuan di luar cakupan izin.';
      if(request.value!=='local'&&!vault)return 'Ditolak. Kunci uji tidak tersedia.';
      if(r.empty)return 'Ditolak. Isi dulu draf di Demo.';
      if(r.blocked)return 'Ditolak. Pesan ditahan oleh aturan keamanan atau kebijakan sesi.';
      if(mode==='monitor')return 'Ditolak. Aktifkan mode Redaksi di Demo.';
      if(blockedInput(masked))return 'Ditolak. Periksa ulang hasil penyamaran.';
      return '';
    };
    const preflight=button('Periksa permintaan',()=>{
      reset();const why=examine();if(why){answer.textContent=why;return;}
      const r=analyze(editor.value).review;
      approval={grant,destination:request.value,text:editor.value,entry:vault};
      answer.textContent=scopes[request.value]+' · '+r.count+' temuan · skor '+r.score+'/100. Tinjau isi di Demo sebelum menyetujui satu simulasi.';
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
        answer.textContent='Satu simulasi disetujui untuk '+scopes[request.value]+'. Tidak ada pesan atau kunci yang dikirim. Periksa lagi untuk tindakan baru.';
      }catch{answer.textContent='Verifikasi kunci gagal. Simulasi dihentikan.';}
    });
    scope.onchange=ttl.onchange=request.onchange=reset;
    if(grant)scope.value=request.value=grant.scope;
    reset();sync();
    root.append(status,actions(scopeLabel,ttlLabel,issue,revoke),actions(link(vault?'Kelola kunci uji':'Buat kunci di Brankas','#privasi/vault')),
      node('h2','Uji satu permintaan'),node('p','Tujuan harus sama dengan izin aktif. Draf kosong, pesan yang ditahan, dan mode Monitor akan ditolak.'),
      actions(requestLabel,preflight,approve),answer,actions(link('Edit draf di Demo','#demo'),link('Tinjau kebijakan','#privasi/kebijakan')));
    const timer=setInterval(()=>{if(!status.isConnected)clearInterval(timer);else if(grant&&grant.until<=Date.now())sync();},1000);
  }
  section('agen','Izin agen','idcard',agentView);
  section('vault','Brankas','lock',vaultView);
})();
