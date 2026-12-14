'use strict';
// Text extraction only. The site never logs filenames or file bodies.
const documentText=(()=>{
  class ReadError extends Error{}
  function bound(s){
    if(s.length>24000)throw new ReadError('Teks melebihi 24.000 karakter. Pisahkan dokumen dan periksa tiap bagian.');
    return s;
  }
  const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  async function office(bytes,ext){
    const {unzipSync}=await import('./vendor/office.mjs');
    let total=0,files=0;
    const docx=ext==='docx';
    const target=docx?/^word\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml$/:/^xl\/(?:sharedStrings|worksheets\/sheet\d+)\.xml$/;
    const content=unzipSync(bytes,{filter:item=>{
      if(++files>320)throw new ReadError('Arsip terlalu kompleks. Coba ekspor bagian yang diperlukan sebagai TXT.');
      if(!target.test(item.name))return false;
      total+=item.originalSize;
      if(total>3500000||!Number.isSafeInteger(total)||total<0)throw new ReadError('Ukuran isi dokumen melampaui batas.');
      return true;
    }});
    const nodes=(x,n)=>Array.from(x.getElementsByTagNameNS('*',n));
    function xml(part){
      const source=decode(content[part]);
      if(/<!DOCTYPE|<!ENTITY/i.test(source))throw new ReadError('Struktur XML ini tidak didukung.');
      const parsed=new DOMParser().parseFromString(source,'application/xml');
      if(nodes(parsed,'parsererror').length)throw new ReadError('XML tidak terbaca.');
      return parsed;
    }
    const text=parent=>nodes(parent,'t').map(t=>t.textContent).join('');
    let value='';
    if(docx){
      if(!content['word/document.xml'])throw new ReadError('Isi utama DOCX tidak ditemukan.');
      for(const name of Object.keys(content)){
        for(const p of nodes(xml(name),'p'))value=bound(value+text(p)+'\n');
      }
    }else{
      const shared='xl/sharedStrings.xml';
      const strings=content[shared]?nodes(xml(shared),'si').map(text):[];
      const sheets=Object.keys(content).filter(x=>x!==shared).sort();
      for(const name of sheets){
        for(const row of nodes(xml(name),'row')){
          let line='';
          for(const c of nodes(row,'c')){
            const type=c.getAttribute('t'),v=nodes(c,'v')[0]?.textContent??'';
            const cell=type==='s'?strings[Number(v)]:type==='inlineStr'?text(c):v;
            if(cell===undefined)throw new ReadError('Isi sel tidak dapat dibaca.');
            line=bound(line+(line?'\t':'')+cell);
          }
          value=bound(value+line+'\n');
        }
      }
    }
    return value;
  }
  // The PDF never chooses a URL. Only bundled standard fonts are available.
  class LocalPdfAssets {
    async fetch({kind,filename}){
      if(kind!=='standardFontDataUrl'||typeof filename!=='string')throw Error('Unsupported PDF asset');
      const {default:fonts}=await import('./vendor/fonts.mjs');
      if(!Object.hasOwn(fonts,filename))throw Error('Unknown font');
      return Uint8Array.from(atob(fonts[filename]),c=>c.charCodeAt(0));
    }
  }
  async function pdf(bytes){
    const lib=await import('./vendor/pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',location.href).href;
    const task=lib.getDocument({data:bytes,BinaryDataFactory:LocalPdfAssets,useWorkerFetch:false,stopAtErrors:true,disableFontFace:true,useWasm:false,enableXfa:false,isEvalSupported:false});
    let result='';
    try{
      const doc=await task.promise;
      if(doc.numPages>15)throw new ReadError('PDF melebihi 15 halaman. Pisahkan dokumen terlebih dahulu.');
      for(let i=1;i<=doc.numPages;i++){
        const page=await doc.getPage(i),items=await page.getTextContent();
        const line=items.items.map(v=>(v.str||'')+(v.hasEOL?'\n':'')).join('');
        if(!line.trim())throw new ReadError('Halaman '+i+' tidak memiliki teks yang terbaca. PDF hasil pindai perlu OCR terlebih dahulu.');
        result=bound(result+line+'\n');page.cleanup();
      }
      return result;
    }finally{await task.destroy();}
  }
  async function read(file){
    const ext=file.name.toLowerCase().split('.').pop();
    if(!['txt','csv','md','docx','xlsx','pdf'].includes(ext))throw new ReadError('Format belum didukung. Pilih TXT, CSV, MD, DOCX, XLSX, atau PDF teks.');
    if(file.size>2097152)throw new ReadError('Ukuran berkas melebihi 2 MiB.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    const value=ext==='pdf'?await pdf(bytes):['docx','xlsx'].includes(ext)?await office(bytes,ext):bound(decode(bytes));
    if(!value.trim()||value.includes('\0'))throw new ReadError('Tidak ada teks terbaca. Gunakan berkas berisi teks UTF-8.');
    return value.trim();
  }
  return {read,ReadError};
})();
(()=>{
  const {node,root,button,intro,link,section,analyze,notice,actions}=privacy;
  function documentView(){
    intro('Periksa dokumen','Pilih berkas contoh untuk menyamarkan teks di browser. Berkas asli tidak diubah. Gunakan data fiktif selama pengujian.');
    const picker=node('label','Pilih dokumen uji','docPicker'),file=node('input');
    file.type='file';file.accept='.txt,.md,.csv,.pdf,.docx,.xlsx';picker.append(file);
    const out=node('div'),msg=notice('Pilih berkas atau coba contoh tanpa berkas.');
    let job=0;
    function reset(){job++;out.replaceChildren();file.value='';msg.textContent='Pratinjau dikosongkan.';clear.disabled=true;}
    function renderResult(text){
      const {masked,review:r}=analyze(text);clear.disabled=false;
      if(r.blocked||blockedInput(masked)){
        msg.textContent='Ditahan. '+(r.rule?'Kebijakan sesi menahan kategori '+r.rule+'.':'Pola rahasia atau instruksi berisiko terdeteksi.')+' Pratinjau dan unduhan dinonaktifkan.';
        out.append(link('Tinjau kebijakan','#privasi/kebijakan'));return;
      }
      msg.textContent=r.count+' temuan disamarkan · skor awal '+r.score+'/100 · '+r.band+'.';
      const h=node('h2','Hasil ekstraksi teks'),area=node('textarea');
      area.className='docResult';area.readOnly=true;area.rows=6;area.spellcheck=false;area.setAttribute('aria-label','Pratinjau teks setelah pemeriksaan');area.value=masked;
      const save=button('Unduh teks (.txt)',()=>{
        const url=URL.createObjectURL(new Blob([masked],{type:'text/plain;charset=utf-8'}));
        const a=link('',url);a.download='hasil-pemeriksaan.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
      });
      const review=node('label',undefined,'reviewBox'),check=node('input');check.type='checkbox';
      review.append(check,node('span','Saya sudah meninjau teks dan memeriksa sisa data sensitif.'));
      save.disabled=true;check.onchange=()=>{save.disabled=!check.checked;};
      out.append(h,node('p','Teks yang tidak dikenali masih terlihat. Periksa setiap baris sebelum mengunduh.'),area,review,save);
    }
    const clear=button('Bersihkan',reset);clear.disabled=true;
    const demo=button('Coba contoh',()=>{reset();renderResult('Catatan layanan\nKirim jawaban ke demo@example.test\nTelepon 0812-0000-1234\nNomor inventaris 9999999999999999');},'blue');
    file.onchange=async()=>{
      const f=file.files[0];reset();if(!f)return;
      const active=job;msg.textContent='Membaca teks di perangkat ini…';clear.disabled=false;
      try{
        const text=await documentText.read(f);
        if(active===job&&out.isConnected)renderResult(text);
      }catch(e){
        if(active===job&&out.isConnected)msg.textContent=e instanceof documentText.ReadError?e.message:'Berkas tidak bisa dibaca. Gunakan UTF-8, periksa format dan proteksi berkas, atau coba browser terbaru.';
      }
    };
    root.append(picker,node('p','TXT, MD, CSV, DOCX, XLSX, dan PDF teks hingga 15 halaman. Maksimum 2 MiB dan 24.000 karakter.','captionNote'),
      actions(demo,clear),msg,out,node('h2','Batas pemeriksaan'),
      node('p','Hanya teks yang berhasil diekstrak. Gambar, pemindaian, komentar, metadata, rumus dan sebagian elemen tata letak dapat terlewat. Format angka di spreadsheet dapat berubah. Unduhan hanya berupa teks biasa.'),
      node('p','Hasil dibuang saat keluar dari layar ini. Pengaturan penahanan mengikuti Kebijakan sesi.','captionNote'));
  }
  section('dokumen','Dokumen','book',documentView);
})();
