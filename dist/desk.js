'use strict';
(()=>{
  const {node,button,root,link,intro,stat,hold,analyze,section,actions,summary,choice,notice}=privacy;
  const {suites,compare}=privacyLab;
  function table(labels,rows){
    const t=node('table'),head=t.createTHead().insertRow(),body=t.createTBody();
    for(const label of labels){const th=node('th',label);th.scope='col';head.append(th);}
    for(const fields of rows){
      const tr=body.insertRow();
      fields.forEach((v,i)=>{const td=tr.insertCell();td.dataset.label=labels[i];td.textContent=v;});
    }
    const region=node('div',undefined,'deskTable');region.tabIndex=0;
    region.setAttribute('role','region');region.setAttribute('aria-label',labels.join(', '));
    region.append(t);return region;
  }
  function dashboard(){
    intro('Ringkasan privasi','Aktivitas simulasi pada tab ini. Hanya metadata dari 100 catatan terakhir yang dihitung. Tidak ada koneksi ke log situs WordPress.');
    const list=entries.filter(e=>!e.fixture),data={};
    for(const e of list)for(const [key,n] of Object.entries(e.counts))data[key]=(data[key]||0)+n;
    const masked=list.filter(e=>e.mode==='redaksi').reduce((a,e)=>a+Object.values(e.counts).reduce((m,n)=>m+n,0),0);
    root.append(summary(stat(list.length,'Simulasi selesai'),stat(masked,'Nilai disamarkan'),stat(list.filter(e=>e.mode==='monitor').length,'Dalam Monitor')),
      actions(link('Buka demo','#demo','btn blue compact'),link('Periksa pesan','#privasi/inspeksi'),link('Uji data yang lolos','#privasi/aliran')));
    if(list.length){
      const box=node('div',undefined,'barGroup'),sorted=Object.entries(data).sort((a,b)=>b[1]-a[1]);
      for(const [key,count] of sorted){
        const row=node('div'),name=privacyRisk.levels[key]?.[1]||key;
        const meter=node('progress');meter.setAttribute('aria-label',name);meter.max=sorted[0][1]||1;meter.value=count;
        row.append(node('span',name),meter,node('b',count));box.append(row);
      }
      root.append(node('h2','Temuan per kategori'),sorted.length?box:node('p','Tidak ada temuan yang dikenali dalam simulasi ini.'),
        node('h2','Aktivitas terbaru'),table(['Waktu','Penyedia simulasi','Mode','Skor awal'],list.slice(0,5).map(e=>[e.cells[0],e.cells[1],e.cells[2],e.score+' / 100'])));
    }else root.append(node('h2','Coba dengan satu pesan'),node('p','Buka Demo, pilih Kontak dan tekan Simulasikan. Dua nilai akan muncul di sini sebagai hitungan per kategori.'));
    root.append(node('h2','Penyimpanan sesi'),node('p','Data contoh dari log dan draf yang ditahan tidak masuk hitungan. Muat ulang atau hapus log untuk mengosongkan riwayat.'));
    const clear=button('Kosongkan log sesi',()=>{entries=[];undo=[];showLog();privacy.show('ringkasan');});
    clear.disabled=!entries.length&&!undo.length;
    root.append(actions(link('Lihat log demo','#log/history'),clear));
  }
  function policy(){
    intro('Kebijakan sesi','Tentukan kategori yang harus menahan seluruh pesan dalam demo, pemeriksa dokumen, dan simulasi agen. Setiap perubahan langsung berlaku di tab ini.');
    const state=notice(),list=node('div',undefined,'policyList'),pairs=[];
    function refresh(){
      const r=analyze(editor.value).review;
      state.textContent=(r.empty?'Belum ada draf.':r.blocked?'Draf saat ini ditahan.':r.count?'Ada '+r.count+' temuan pada draf.':'Draf belum memiliki temuan.')+' '+hold.size+' dari 21 kategori disetel untuk ditahan. Rahasia akses dan instruksi berisiko yang terdeteksi selalu ditahan di demo.';
      render();
    }
    for(const [title,keys] of [['Identitas dan kontak','NIK KK PASPOR SIM PLAT NAMA LAHIR ALAMAT HP EMAIL'],['Pendidikan dan kesehatan','NIM NISN RM DIAGNOSIS BPJS'],['Keuangan dan referensi','KARTU NPWP REKENING VA RUJUKAN PERANGKAT']]){
      list.append(node('h2',title));
      for(const k of keys.split(' ')){
        const label=node('label'),box=node('input');box.type='checkbox';box.checked=hold.has(k);
        box.onchange=()=>{if(box.checked)hold.add(k);else hold.delete(k);refresh();};
        const desc=node('span',privacyRisk.levels[k][1]);desc.append(node('small',k));
        label.append(box,desc);list.append(label);pairs.push([box,k]);
      }
    }
    function set(keys){hold.clear();for(const k of keys)hold.add(k);for(const [b,k] of pairs)b.checked=hold.has(k);refresh();}
    root.append(state,actions(button('Tahan data kesehatan',()=>set(['RM','BPJS','DIAGNOSIS'])),button('Tahan semua',()=>set(pairs.map(x=>x[1]))),button('Pulihkan bawaan',()=>set([]))),
      node('p','Preset mengganti pilihan. Centang untuk menahan. Kategori lainnya tetap disamarkan di mode Redaksi. Monitor dapat menampilkan nilai asli untuk simulasi.','captionNote'),list,
      actions(link('Uji di demo','#demo','btn blue compact'),link('Periksa temuan','#privasi/inspeksi'),link('Ekspor izin agen','#privasi/agen')));
    refresh();
  }
  const pct=n=>n.toLocaleString('id-ID',{maximumFractionDigits:2})+'%';
  let current='context';
  function labTabs(flow){
    const tabs=node('nav',undefined,'labTabs');tabs.setAttribute('aria-label','Jenis uji');
    const detect=link('Akurasi deteksi','#privasi/lab',''),test=link('Data yang lolos','#privasi/aliran','');
    const names=link('Nama orang','#privasi/nama','');
    (flow==='name'?names:flow?test:detect).setAttribute('aria-current','page');tabs.append(detect,test,names);return tabs;
  }
  function nameView(){
    intro('Nama dalam percakapan','Uji nama tanpa label di 48 kalimat buatan. Separuh memuat nama orang, sisanya menguji nama tempat, acara dan layanan.');
    const {rows,metrics}=nameLab.run(),total=metrics.find(m=>m.lang==='all');
    const [langBox,lang]=choice('Bahasa',{all:'Kedua bahasa',id:'Indonesia',en:'Inggris'},'all');
    const [reviewBox,filter]=choice('Tampilkan',{diff:'Kesalahan',miss:'Nama terlewat',extra:'Salah samarkan',all:'Semua contoh'},'diff');
    const block=node('div',undefined,'nameReview'),summaryBox=summary(stat(total.tp+' / 24','Nama terdeteksi tepat'),stat(total.fp,'Salah samarkan'),stat(pct(total.f1),'F1 nama'));
    const results=table(['Bahasa','Kalimat','Presisi','Recall','F1'],metrics.map(m=>[m.lang==='id'?'Indonesia':m.lang==='en'?'Inggris':'Gabungan',m.total,pct(m.precision),pct(m.recall),pct(m.f1)]));
    const describe=r=>r.ok?'Sesuai':r.fn?'Nama terlewat':'Salah samarkan';
    function update(){
      const list=rows.filter(r=>(lang.value==='all'||lang.value===r.lang)&&
        (filter.value==='all'||(filter.value==='miss'?r.fn:filter.value==='extra'?r.fp:!r.ok)));
      block.replaceChildren(notice(list.length+' kalimat dalam pilihan ini. Skor di atas memakai semua kalimat.'));
      if(list.length)block.append(table(['Hasil','Teks asli','Keluaran','Acuan'],list.map(r=>[describe(r),r.input,r.observed,r.expected])));
    }
    const csv=button('Unduh 48 hasil CSV',()=>downloadCsv('redaksi-id-nama-070.csv',[
      ['Bahasa','Kalimat sintetis','Acuan','Keluaran','TP','FP','FN','Sesuai'],
      ...rows.map(r=>[r.lang,r.input,r.expected,r.observed,r.tp,r.fp,r.fn,Number(r.ok)])
    ]),'blue');
    lang.onchange=filter.onchange=update;
    root.append(labTabs('name'),summaryBox,results,
      node('p','Model regresi logistik berjalan di perangkat. Model mempelajari '+nameModel.train+' contoh dari '+nameModel.templates+' pola sintetis. Uji ini terpisah dari 192 pesan pada tab Data yang lolos.','captionNote'),
      actions(csv,link('Buka ruang tulis','tulis.html'),link('Lihat laporan','#privasi/laporan')),
      node('h2','Periksa hasil per kalimat'),actions(langBox,reviewBox),block,
      node('p','Setiap contoh memiliki paling banyak satu nama. Deteksi harus cocok dengan seluruh rentang nama. Nama yang salah dipotong dihitung sebagai satu temuan keliru dan satu nama yang terlewat. Data uji sintetis ini tidak mewakili seluruh variasi bahasa.','captionNote'));
    update();
  }
  let preset='normal';
  const presets={normal:'Aturan bawaan',health:'Tahan data kesehatan',contact:'Tahan kontak'};
  function outgoing(){
    intro('Uji data yang lolos','Periksa teks yang masih terbaca setelah penyaringan. Uji ini memakai 192 pesan sintetis dengan jawaban acuan. Tidak ada panggilan ke AI.');
    const [field,input]=choice('Aturan eksperimen',presets,preset),panel=node('div');
    const announcement=node('span','','flowAnnounce');announcement.setAttribute('role','status');
    function run(){
      preset=input.value;
      const {rows,totals:t}=flowLab.run(preset);
      const metrics=summary(stat(t.correct+' / '+t.total,'Hasil sesuai acuan'),stat(t.blocked,'Pesan ditahan'),stat(t.exposed+' / '+t.sensitive,'Nilai sensitif masih terbaca'));
      metrics.classList.add('flowMetrics');
      const example=node('div',undefined,'caseReview'),list=node('div',undefined,'scenarioGroups');
      let active=rows.findIndex(r=>!r.match),buttons=[];
      function selectExample(i){
        active=(i+rows.length)%rows.length;
        const r=rows[active];
        const prev=button('Sebelumnya',()=>selectExample(active-1)),next=button('Berikutnya',()=>selectExample(active+1));
        const focus=node('div',undefined,'caseHeader');
        focus.append(node('b','Kasus '+r.id+' dari '+rows.length+' · '+r.group),node('b',r.match?'Sesuai acuan':r.exposed?'Masih terbaca':'Hasil berbeda',r.match?'passText':'warnText'));
        const line=(title,value,mark=false)=>{
          const block=node('div'),p=node('p');
          if(mark&&value.includes(r.value)){
            const i=value.indexOf(r.value);
            p.append(value.slice(0,i),node('mark',r.value),value.slice(i+r.value.length));
          }else p.textContent=value;
          block.append(node('span',title),p);return block;
        };
        const content=node('div',undefined,'caseGrid');
        content.append(line('Pesan sintetis',r.input),line('Hasil pemeriksaan',r.blocked?'Ditahan':r.output,r.exposed),line('Hasil yang diharapkan',r.expectedHold?'Ditahan':r.expected));
        example.replaceChildren(focus,content);
        if(r.exposed)example.append(node('p','Nama tanpa petunjuk yang jelas bisa terlewat. Di Demo, pilih contoh “Nama dalam kalimat”, blok nama yang masih terlihat, lalu tekan Samarkan pilihan.','captionNote'));
        example.append(actions(prev,next,link('Buka demo','#demo')));
        for(const [group,b] of buttons)b.setAttribute('aria-pressed',String(group===r.group));
        announcement.textContent='Kasus '+r.id+'. '+(r.match?'Sesuai acuan.':'Tinjau hasil berbeda.');
      }
      for(const g of t.groups){
        const b=node('button');b.type='button';
        const chart=node('progress');chart.max=g.total;chart.value=g.correct;
        chart.setAttribute('aria-label','Hasil sesuai acuan');
        b.append(node('span',g.name),chart,node('b',g.correct+' / '+g.total));
        b.onclick=()=>{selectExample(rows.findIndex(r=>r.group===g.name&&(!r.match||g.correct===g.total)));example.scrollIntoView({block:'nearest'});};
        list.append(b);buttons.push([g.name,b]);
      }
      const csv=button('Unduh 192 hasil CSV',()=>downloadCsv('redaksi-id-aliran-'+preset+'.csv',[
        ['Versi','Aturan','ID','Kelompok','Acuan','Hasil','Sesuai','Nilai terbaca'],
        ...rows.map(r=>['0.10.0',preset,r.id,r.group,r.expectedHold?'Tahan':r.kind?'Samarkan':'Lewat',r.blocked?'Tahan':r.input===r.output?'Lewat':'Samarkan',Number(r.match),Number(r.exposed)])
      ]),'blue');
      const methods=node('details'),head=node('summary','Cara membaca hasil');head.append(node('span','+'));
      methods.append(head,node('p','Setiap kelompok berisi 24 variasi sintetis. Dari 192 pesan, 168 memuat satu nilai sensitif unik per pesan. Satu email bisa disebut dua kali. Sisa 24 pesan menjadi kontrol tanpa nilai sensitif.'),
        node('p','Hasil dinilai sesuai jika keputusan menahan cocok atau teks sesudah penyaringan persis sama dengan acuan. Nilai masih terbaca bila nilai asli muncul utuh di keluaran. Pesan yang ditahan tidak punya keluaran.'),
        node('p','Uji ini menggunakan mesin yang sama dengan kit Node.js. Pola kalimat berulang dan sebagian digunakan selama pengembangan. Hasil tidak mewakili risiko populasi atau menggantikan korpus skripsi.'));
      panel.replaceChildren(metrics,node('p','Eksperimen ini berdiri sendiri. Pilihan di sini tidak mengubah Kebijakan sesi.','captionNote'),
        node('p','Delapan nama yang terlewat pada versi 0.6 kini diuji ulang dengan pola lama. Cek juga variasi bahasa yang masih menyulitkan model.'),actions(link('Lihat 48 uji nama','#privasi/nama')),node('h2','Periksa satu kasus'),example,node('h2','Hasil sesuai acuan per kelompok'),
        node('p','Pilih kelompok untuk membuka contohnya. Jika ada perbedaan, contoh pertama yang berbeda akan tampil.'),list,methods,actions(csv,link('Buka laporan','#privasi/laporan')));
      selectExample(active<0?0:active);
    }
    input.onchange=run;
    root.append(labTabs(true),actions(field,button('Uji ulang',run,'blue')),announcement,panel);run();
  }
  function lab(){
    intro('Lab deteksi','Jalankan dua metode pada contoh sintetis yang sama. Amati kapan model mengubah label dan kapan hasilnya masih keliru.');
    const [field,input]=choice('Korpus',Object.fromEntries(Object.entries(suites).map(([k,v])=>[k,v[0]])),current);
    const panel=node('div');panel.setAttribute('aria-live','polite');
    const run=()=>{
      current=input.value;
      const results=compare(current),[a,b]=results;
      panel.replaceChildren(table(['Metode','TP','FP','FN','Presisi','Recall','F1 mikro'],results.map(r=>[r.label,r.tp,r.fp,r.fn,...[r.precision,r.recall,r.f1].map(pct)])));
      const diff=a.rows.filter((r,i)=>r.masked!==b.rows[i].masked);
      panel.append(node('h2',diff.length+' hasil berbeda dari '+a.n+' contoh'));
      if(!diff.length)panel.append(node('p','Kedua metode menghasilkan teks yang sama pada korpus ini.'));
      if(diff.length)panel.append(table(['Kasus','Acuan','Aturan awal','Hibrida'],diff.map(r=>[r.id+' · '+r.line,r.kind||'Tanpa sasaran',r.found.join(', ')||'Tidak ada',b.rows[r.id-1].found.join(', ')||'Tidak ada'])));
      const errors=b.rows.filter(r=>r.fp||r.fn);
      if(errors.length)panel.append(node('h2','Kesalahan yang tersisa pada metode hibrida'),
          table(['Kasus','Acuan','Hasil hibrida'],errors.map(r=>[r.id+' · '+r.line,r.kind||'Tanpa sasaran',r.found.join(', ')||'Tidak ada'])));
      panel.append(node('p','Penilaian memerlukan label dan rentang tepat. Pada korpus Variasi, nomor referensi yang tetap disamarkan dihitung sebagai positif palsu sesuai acuan awal.','captionNote'));
    };
    input.onchange=run;
    root.append(labTabs(false),actions(field,button('Uji ulang',run,'blue')),panel,node('h2','Apa yang dibandingkan?'),
      node('p','Hibrida memakai aturan, pola email tersamar, model nama dan model konteks nomor. Model nomor dilatih pada '+contextModel.train+' frasa sintetis Indonesia dan Inggris. Label baru tidak membuka nilai asli.'),
      node('p','Korpus konteks adalah contoh pengembangan. Skor ini tidak menyatakan akurasi populasi atau mengganti hasil skripsi.','captionNote'),
      actions(link('Buat laporan','#privasi/laporan','btn blue compact'),link('Eksperimen ML awal','#log/ml')));
    run();
  }
  function reportView(){
    intro('Laporan pengujian','Bandingkan empat korpus dan unduh hasil yang dihitung di perangkat ini. Laporan tidak menyertakan isi draf, dokumen, kunci, atau log sesi.');
    const stamp=new Date().toISOString();
    const records=Object.keys(suites).flatMap(id=>compare(id).map(r=>{const {rows,...rest}=r;return {corpus:id,...rest};}));
    const egress=Object.keys(presets).map(id=>flowLab.run(id).totals);
    const names=nameLab.run().metrics;
    const info={egress,names,nameTrainingRows:nameModel.train,version:'0.10.0',timeUTC:stamp,source:'Korpus sintetis web. Terpisah dari korpus A dan B skripsi.',metric:'Exact label and span. Micro scores in percent.',trainingPrefixes:contextModel.train,records};
    const json=button('Unduh JSON',()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(info,null,2)],{type:'application/json'}));
      const a=link('',url);a.download='redaksi-id-v070.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    const csv=button('Unduh CSV',()=>downloadCsv('redaksi-id-v070.csv',[['Versi','UTC','Korpus web sintetis','Metode','Kalimat','TP','FP','FN','Presisi (%)','Recall (%)','F1 mikro (%)'],...records.map(r=>[info.version,stamp,r.corpus,r.label,r.n,r.tp,r.fp,r.fn,r.precision,r.recall,r.f1])]),'blue');
    root.append(notice('Redaksi-ID v0.10.0 · '+new Date(stamp).toLocaleString('id-ID')),
      table(['Korpus web','Metode','Kalimat','TP','FP','FN','F1 mikro'],records.map(r=>[suites[r.corpus][0].split(' · ')[0],r.label,r.n,r.tp,r.fp,r.fn,pct(r.f1)])),
      actions(csv,json,button('Cetak / PDF',()=>window.print())),
      node('h2','Uji data yang lolos'),node('p','192 pesan yang sama diuji di tiga pengaturan. Masing-masing berisi 168 pesan sensitif dan 24 kontrol biasa.'),
      table(['Aturan','Sesuai acuan','Pesan ditahan','Nilai terbaca'],egress.map(r=>[presets[r.preset],r.correct+' / '+r.total,r.blocked,r.exposed+' / '+r.sensitive])),
      node('p','CSV di atas memuat empat korpus deteksi. JSON juga mencakup ringkasan tiga pengaturan. Unduh per kasus dari halaman uji.','captionNote'),
      actions(link('Periksa data yang lolos','#privasi/aliran')),node('h2','Deteksi nama dalam dua bahasa'),
      table(['Bahasa','Kalimat','TP','FP','FN','F1'],names.map(m=>[m.lang==='all'?'Gabungan':m.lang==='id'?'Indonesia':'Inggris',m.total,m.tp,m.fp,m.fn,pct(m.f1)])),
      actions(link('Tinjau nama dan unduh CSV','#privasi/nama')),node('h2','Catatan metode'),
      node('p','Uji sintetis dengan kecocokan jenis dan rentang tepat. Beberapa contoh dipakai untuk pengembangan aturan. Bandingkan per korpus, jangan jumlahkan menjadi satu set uji independen.'),
      node('p','Korpus B skripsi berisi 1.581 nilai dalam 1.000 dokumen dan F1 mikro B1 sebesar 0,935. Tabel ini memakai korpus web yang berbeda.','captionNote'));
  }
  section('ringkasan','Ringkasan','panel',dashboard);
  section('kebijakan','Kebijakan','shield',policy);
  section('nama','Nama orang','layers',nameView);
  section('aliran','Uji data yang lolos','layers',outgoing);
  section('lab','Lab deteksi','layers',lab);
  section('laporan','Laporan','download',reportView);
})();
