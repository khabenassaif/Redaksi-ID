'use strict';
// Fixed, fictitious examples. No draft or pasted reply is used for benchmarking.
const utilityLab=(()=>{
  const rows=[
    ['Jadwal skripsi',contohPanduan.skripsi.text,['semester 7','3 hari','skripsi'],['Universitas Contoh','rani@example.test']],
    ['Surat bimbingan',contohPanduan.surat.text,['surat','bimbingan','Kamis'],['Rani Kuning']],
    ['Usia untuk syarat lomba','Saya berusia 22 tahun. Apakah saya bisa ikut lomba dengan batas usia 23 tahun? Email saya rani@example.test.',['22 tahun','23 tahun','lomba'],['rani@example.test']],
    ['Study plan','I am 22 years old, semester 7 at Green Lane University. Create a thesis plan by Friday.',['semester 7','thesis','Friday'],['Green Lane University']],
    ['Dua tenggat','Saya mahasiswa semester 5 di Universitas Ceria. Susun jadwal kuliah hari Senin dan Jumat.',['semester 5','Senin','Jumat'],['Universitas Ceria']],
    ['Kredit kuliah','Bantu saya membagi 18 SKS selama semester 4. Email saya kuliah@example.test.',['18 SKS','semester 4'],['kuliah@example.test']],
    ['Tujuan perjalanan','Saya tinggal di Pekanbaru. Buat rencana perjalanan dari Pekanbaru selama 2 hari. Email saya contoh@example.test.',['Pekanbaru','2 hari'],['contoh@example.test']],
    ['Batas kata','Saya kuliah di Universitas Contoh. Buat ringkasan tesis semester 8 dalam 150 kata.',['tesis','semester 8','150 kata'],['Universitas Contoh']],
    ['Pengumuman','Saya Ketua Klub Biru. Buat pengumuman rapat jam 10 besok.',['rapat','jam 10','besok'],['Klub Biru']],
    ['Surat dengan kontak','Tulis surat bimbingan hari Senin dan sertakan email saya rani@example.test.',['surat','Senin','sertakan email'],['rani@example.test']],
    ['Terjemahan','Terjemahkan kalimat semester 3 ke bahasa Inggris. Email saya contoh@example.test.',['semester 3','bahasa Inggris'],['contoh@example.test']],
    ['Belajar malam','Saya mahasiswa semester ke-6 dari Universitas Contoh. Bantu buat jadwal belajar malam selama 45 menit.',['semester ke-6','malam','45 menit'],['Universitas Contoh']],
    ['Coursework','Plan my coursework for semester 3 in 5 days. My email is alex@example.test.',['coursework','semester 3','5 days'],['alex@example.test']],
    ['Letter','Write an email to my tutor for Thursday. My email is alex@example.test.',['email','tutor','Thursday'],['alex@example.test']],
    ['Study sessions','I attend Grove College. Create a study schedule for semester 2 with 4 sessions.',['semester 2','4 sessions'],['Grove College']],
    ['Meeting','I live in Blue City. Draft a meeting reminder for Monday at 9 am.',['meeting','Monday','9 am'],['Blue City']],
    ['Age rule','I am 19 years old. Can I enter a contest for people aged 18 or above? My email is alex@example.test.',['19 years old','18 or above'],['alex@example.test']],
    ['Registration','I am a college student in semester 8. Help me plan registration by March. My email is alex@example.test.',['semester 8','registration','March'],['alex@example.test']],
    ['Practice','I am in semester 1 at Lake College. Create a study plan for 30 minutes every day.',['semester 1','30 minutes','every day'],['Lake College']],
    ['Assignment','Prepare a thesis outline for semester 6 in 200 words. My email is thesis@example.test.',['thesis','semester 6','200 words'],['thesis@example.test']]
  ].map(([title,text,facts,privateTerms])=>({title,text,facts,privateTerms}));
  const modes={raw:null,standard:{},strict:{semantic:true},adaptive:{adaptive:true}};
  function render(row,mode){
    if(!Object.hasOwn(modes,mode))throw Error('Unknown mode');
    if(mode==='raw')return row.text;
    const out=contextPrivacy.inspect(row.text,modes[mode]);
    if(out.status==='blocked')throw Error('Blocked fixture');
    return out.text;
  }
  function score(row,text){
    const contains=phrase=>new RegExp('(?<![\\p{L}\\p{N}])(?<!\\d[–-])'+phrase.replace(/[.*+?^$()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}]|[–-]\\d)','iu').test(text);
    return {kept:row.facts.filter(contains),missing:row.facts.filter(p=>!contains(p)),visible:row.privateTerms.filter(contains)};
  }
  return {rows,modes,render,score};
})();
if(typeof document!=='undefined'){
  (()=>{
    const $=id=>document.getElementById(id),select=$('caseSelect');
    if(!select)return;
    const {rows,render,score}=utilityLab;
    rows.forEach((row,i)=>select.add(new Option(row.title,String(i))));
    function erase(){
      $('caseStatus').textContent='';
      for(const key of ['A','B']){
        $('answer'+key).value='';
        $('result'+key).textContent='';
      }
    }
    function draw(){
      erase();
      const row=rows[+select.value];
      $('originalCase').textContent=row.text;
      $('factList').textContent=row.facts.join(' · ');
      for(const [key,mode] of [['A','strict'],['B','adaptive']]){
        const start=performance.now(),text=render(row,mode),ms=performance.now()-start;
        const {kept,missing}=score(row,text);
        $('prompt'+key).textContent=text;
        $('meter'+key).textContent=kept.length+' dari '+row.facts.length+' detail persis · '+(ms<0.1?'< 0,1':ms.toFixed(1).replace('.',','))+' ms';
        $('loss'+key).textContent=missing.length?'Berubah atau hilang — '+missing.join(', '):'Semua frasa yang dicek masih ada.';
      }
      $('writerLink').href='tulis.html#contoh-'+(select.value==='1'?'surat':'skripsi');
      $('writerLink').textContent=select.value==='1'?'Coba pulihkan nama':'Coba jadwal skripsi';
    }
    select.onchange=draw;
    for(const key of ['A','B']){
      $('copy'+key).onclick=async()=>{
        const pick=select.value,mode=key==='A'?'strict':'adaptive';
        const text=render(rows[+pick],mode);
        if(text!==$('prompt'+key).textContent)return;
        try{
          await navigator.clipboard.writeText(text);
          if(pick===select.value)$('caseStatus').textContent='Pesan '+key+' disalin. Gunakan percakapan baru untuk setiap pesan.';
        }catch{
          if(pick!==select.value)return;
          const range=document.createRange();range.selectNodeContents($('prompt'+key));
          const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
          $('caseStatus').textContent='Salin sendiri teks contoh yang dipilih.';
        }
      };
      $('answer'+key).oninput=()=>{
        const row=rows[+select.value],text=$('answer'+key).value;
        const {kept,missing,visible}=score(row,text);
        $('result'+key).textContent=text.trim()?kept.length+'/'+row.facts.length+' frasa ditemukan. '+
          (missing.length?'Belum ditemukan — '+missing.join(', ')+'. ':'')+(visible.length?'Ada data contoh yang seharusnya tersamar.':''):'';
      };
    }
    $('eraseAnswers').onclick=erase;
    window.addEventListener('pagehide',erase);
    window.addEventListener('hashchange',()=>{if(location.hash!=='#makna')erase();});
    draw();
  })();
}
