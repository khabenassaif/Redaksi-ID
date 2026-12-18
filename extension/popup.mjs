import {contextPrivacy} from './engine.mjs';
import {insertReviewed} from './insert.mjs';
const get=id=>document.getElementById(id);
const input=get('input'),preview=get('preview'),note=get('note'),copy=get('copy'),insert=get('insert');
const policies={basic:[],health:['BPJS','RM','DIAGNOSIS'],contact:['EMAIL','HP']};
function filter(){
  const key=get('policy').value;
  return Object.hasOwn(policies,key)?contextPrivacy.inspect(input.value,{hold:policies[key],adaptive:get('adaptive').checked,semantic:get('semantic').checked}):{status:'blocked'};
}
get('policy').onchange=draw;
for(const [key,other] of [['semantic','adaptive'],['adaptive','semantic']]){
  get(key).onchange=()=>{if(get(key).checked)get(other).checked=false;draw();};
}
const origins=['https://chatgpt.com','https://gemini.google.com'];
const hint='Tinjau hasil. Data tanpa label bisa luput. Pesan tidak dikirim otomatis.';
function draw(){
  const out=filter(),empty=!input.value.trim(),blocked=out.status==='blocked';
  copy.disabled=insert.disabled=blocked;
  preview.parentNode.classList.toggle('blocked',!empty&&blocked);
  preview.textContent=empty?'Hasil akan muncul di sini.':blocked?'Draf ditahan. Periksa aturan, pola sensitif, format dan batas 8.192 karakter.':out.text;
  get('stats').textContent=empty?'Diproses di perangkat ini':blocked?'Tidak bisa disalin atau dimasukkan':out.changes?out.changes+' detail diperumum · '+out.count+' disamarkan':out.count?out.count+' data disamarkan':'Tidak ada pola yang dikenali';
  note.textContent=(out.kept?.includes('semester')?'Semester tetap terlihat. ':'')+hint;
}
function reviewed(){
  const out=filter();
  return out.status!=='blocked'&&out.text===preview.textContent?out.text:'';
}
input.addEventListener('input',draw);
get('example').onclick=()=>{input.value=get('adaptive').checked?'Saya mahasiswa semester 7 di Universitas Contoh. Bantu buat jadwal skripsi untuk 3 hari.':'Nama: Sari Contoh; Rekening: 0000012345; Email: uji@example.test';draw();};
get('clear').onclick=()=>{input.value='';draw();input.focus();};
// The bar remembers what was sent in a tab for 30 minutes; this forgets it now.
get('forget').onclick=async()=>{
  let ok=false;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    ok=!!tab&&(await chrome.runtime.sendMessage({ask:'lupakan',tabId:tab.id}))?.ok===true;
  }catch{/* No tab to forget. */}
  note.textContent=ok?'Data obrolan di tab ini sudah dilupakan.':'Belum bisa melupakan. Tutup tab itu untuk menghapusnya.';
};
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
// Opened by the menu or the shortcut on a page that does not accept the bar: take over the selected text, once.
let touched=false;
for(const type of ['input','click'])document.addEventListener(type,()=>{touched=true;},{capture:true,once:true});
takeOver().catch(()=>{});
async function takeOver(){
  const [tab]=await globalThis.chrome?.tabs?.query({active:true,currentWindow:true})||[];
  const waiting=tab&&await chrome.runtime.sendMessage({ask:'waiting',tabId:tab.id});
  if(!waiting||touched)return;
  get('tip').textContent=waiting.text?'Bilah tidak bisa tampil di halaman ini, jadi teksnya dibuka di sini.':'Bilah tidak bisa tampil di halaman ini. Tempel teksnya di bawah.';
  if(waiting.text){input.value=waiting.text;draw();}
  input.focus();
}
showShortcut();
async function showShortcut(){
  const command=(await globalThis.chrome?.commands?.getAll?.().catch(()=>[]))?.find(c=>c.name==='samarkan');
  const key=document.querySelector('#tip kbd');
  if(command&&key)key.textContent=command.shortcut||'pintasan di chrome://extensions/shortcuts';
}
