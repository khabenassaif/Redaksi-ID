'use strict';
const $ = s => document.querySelector(s);
const menu = $('#hamburger');
const nav = $('#nav');
function openMenu(open) {
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'Tutup navigasi':'Buka navigasi');
  if (open) nav.querySelector('a').focus();
}
menu.onclick=()=>openMenu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{ if (!menu.contains(e.target)) openMenu(false) });
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && nav.classList.contains('open')) { openMenu(false); menu.focus(); }
});

const examples = {
  kontak:'Halo, saya ingin cek status pesanan. Tolong hubungi saya di 0812-3456-7890 atau kirim kabar ke rina@example.com.',
  identitas:'Bisa bantu cek pendaftaran untuk NIK 3171015102990001? Kirim konfirmasinya ke peserta@example.org.',
  keuangan:'Saya perlu faktur untuk NPWP 01.234.567.8-901.000. Pembayaran menggunakan kartu 4111 1111 1111 1111.'
};
const pattern=/(?<![\w.+%-])[\w.!#$%&'*+/=?^`{|}~-]+@(?:[\w-]+\.)+[a-z]{2,63}(?![\w-])|(?<!\d)\d{2,3}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}(?!\d)|(?<![\d+])\d{15,16}(?!\d)|(?<![\d+])(?:\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4}(?:[ -]\d{3})?|\d{4}[ -]\d{6}[ -]\d{5}|\d{17,19}|\d{13,14})(?!\d)|(?<![\d+])(?:\+?62[ -]?8|08)(?:[ -]?\d){8,12}(?!\d)/gi;
function validNik(n) {
  if(n.length!==16 || !regionCodes.has(n.slice(0,6)))return false;
  let day=Number(n.slice(6,8));
  if(day>40)day-=40;
  const month=Number(n.slice(8,10)), year=2000+Number(n.slice(10,12));
  return day>0 && month>=1 && month<=12 && day<=new Date(Date.UTC(year,month,0)).getUTCDate();
}
function validCard(n) {
  if (!/^[2-6]\d{12,18}$/.test(n))return false;
  return [...n].reverse().reduce((s,d,i)=>{
    const v=Number(d)*(i%2?2:1);
    return s+(v>9?v-9:v);
  },0)%10===0;
}
function typeOfValue(value,prefix) {
  if(value.includes('@')) {
    const [local,domain]=value.split('@');
    return local.length<=64 && value.length<=254 && !/(^\.|\.$|\.\.)/.test(local) && domain.split('.').every(part=>!/^[-]|[-]$|_/.test(part)&&part.length<=63)?'EMAIL':null;
  }
  const digits=value.replace(/\D/g,'');
  const tax=[15,16].includes(digits.length);
  if (tax && (value.includes('.') || /\bNPWP\s*[:#=-]?\s*$/i.test(prefix)))return 'NPWP';
  if (/^(?:\+?62[ -]?8|08)(?:[ -]?\d){8,12}$/.test(value))return 'HP';
  if(validNik(digits))return 'NIK';
  if(validCard(digits))return 'KARTU';
  return tax && /^\d+$/.test(value)?'NPWP':null;
}
function redact(text) {
  const taken=new Set((text.match(/\[(?:HP|EMAIL|NIK|NPWP|KARTU)_\d+\]/gi)||[]).map(s=>s.toUpperCase()));
  const seq={}, values=new Map(), lookup=new Map();
  let count=0;
  const masked=text.replace(pattern,(v,pos)=>{
    const type=typeOfValue(v,text.slice(Math.max(0,pos-24),pos));
    if(!type)return v;
    count++;
    const key=type+':'+v;
    if(lookup.has(key))return lookup.get(key);
    let token;
    do {
      seq[type]=(seq[type]||0)+1;
      token='['+type+'_'+seq[type]+']';
    } while(taken.has(token));
    lookup.set(key,token);
    values.set(token,v);
    return token;
  });
  return {masked,values,count};
}
function highlight(el, text, values) {
  const parts=text.split(/(\[(?:HP|EMAIL|NIK|NPWP|KARTU)_\d+\])/g);
  el.replaceChildren(...parts.map(p=>{
    if(!values.has(p))return document.createTextNode(p);
    const tag=document.createElement('mark');
    tag.textContent=p;
    return tag;
  }));
}
let selected='kontak';
const editor=$('#pesan'), output=$('#keluar'), reply=$('#reply'), restore=$('#restore');
function collapse(){
  reply.hidden=true;
  restore.setAttribute('aria-expanded','false');
  restore.textContent='Lihat balasan';
  $('#replied').replaceChildren();
  $('#returned').replaceChildren();
}
function render(){
  collapse();
  const {masked,values,count}=redact(editor.value);
  highlight(output,masked,values);
  $('#stats').textContent=count===0?'Tidak ada pola terdeteksi':count+' data disamarkan';
  $('#counter').textContent=editor.value.length+' / 2000';
  $('#salin').disabled=!masked.trim();
  restore.disabled=!count;
  document.querySelectorAll('[data-sample]').forEach(b=>b.setAttribute('aria-pressed',String(examples[b.dataset.sample]===editor.value)));
}
function sample(key){
  selected=key;editor.value=examples[key];render();
}
document.querySelectorAll('[data-sample]').forEach(btn=>btn.onclick=()=>sample(btn.dataset.sample));
$('#reset').onclick=()=>sample(selected);
editor.addEventListener('input',render);
restore.onclick=()=>{
  if (!reply.hidden){collapse();return}
  const {values}=redact(editor.value);
  const list=[...values.keys()];
  const text='Terima kasih. Mohon pastikan data berikut sudah benar sebelum melanjutkan. '+list.join(', ')+'.';
  highlight($('#replied'),text,values);
  $('#returned').textContent=text.replace(/\[\w+_\d+\]/g,s=>values.get(s)??s);
  restore.textContent='Tutup balasan';
  restore.setAttribute('aria-expanded','true');
  reply.hidden=false;
  reply.scrollIntoView({block:'nearest'});
};
async function copy(text,target,original) {
  try{
    await navigator.clipboard.writeText(text);
    target.textContent='Tersalin';
  } catch {
    const field=document.createElement('textarea');
    field.value=text;field.style.cssText='position:fixed;left:0;top:0;opacity:0';
    document.body.append(field);field.select();
    let done=false;
    try{done=document.execCommand('copy')}catch{}
    field.remove();
    target.textContent=done?'Tersalin':'Pilih teks untuk menyalin';
  }
  setTimeout(()=>target.textContent=original,2000);
}
$('#salin').onclick=()=>copy(output.textContent,$('#salin span'),'Salin');
$('.snippet').onclick=()=>copy('[redaksi_id_notice]',$('#copied'),'');
sample(selected);
