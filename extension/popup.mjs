import {screenText} from './engine.mjs';
import {insertReviewed} from './insert.mjs';
const get=id=>document.getElementById(id);
const input=get('input'),preview=get('preview'),note=get('note'),copy=get('copy'),insert=get('insert');
const origins=['https://chatgpt.com','https://gemini.google.com'];
const hint='Tinjau hasil. Data tanpa label bisa luput. Pesan tidak dikirim otomatis.';
function draw(){
  const out=screenText(input.value),empty=!input.value.trim(),blocked=out.status==='blocked';
  copy.disabled=insert.disabled=blocked;
  preview.parentNode.classList.toggle('blocked',!empty&&blocked);
  preview.textContent=empty?'Hasil akan muncul di sini.':blocked?'Draf ditahan. Hapus informasi rahasia atau instruksi berisiko.':out.text;
  get('stats').textContent=empty?'Diproses di perangkat ini':blocked?'Tidak bisa disalin atau dimasukkan':out.count?out.count+' data disamarkan':'Tidak ada pola yang dikenali';
  note.textContent=hint;
}
function reviewed(){
  const out=screenText(input.value);
  return out.status!=='blocked'&&out.text===preview.textContent?out.text:'';
}
input.addEventListener('input',draw);
get('example').onclick=()=>{input.value='Nama: Sari Contoh; Rekening: 0000012345; Email: uji@example.test';draw();};
get('clear').onclick=()=>{input.value='';draw();input.focus();};
copy.onclick=async()=>{
  const text=reviewed();
  if(!text)return;
  try{await navigator.clipboard.writeText(text);note.textContent='Hasil disalin ke papan klip perangkat.';}
  catch{note.textContent='Pilih teks pada hasil penyaringan, lalu salin secara manual.';}
};
insert.onclick=async()=>{
  const text=reviewed();
  if(!text)return;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url||!origins.includes(new URL(tab.url).origin)){
      note.textContent='Buka chatgpt.com atau gemini.google.com, atau gunakan Salin hasil.';return;
    }
    if(text!==reviewed())return;
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:insertReviewed,args:[text]});
    note.textContent=result==='inserted'?'Periksa draf di situs sebelum mengirim.':result==='occupied'?'Kolom sudah terisi. Draf lama tidak diubah.':'Kolom tidak ditemukan. Gunakan Salin hasil.';
  }catch{note.textContent='Tab tidak tersedia. Gunakan Salin hasil.';}
};
draw();
