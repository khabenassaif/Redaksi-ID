import {screen} from './redaksi.mjs';
const el=id=>document.getElementById(id);
const draft=el('draft'),button=el('filter'),output=el('result'),hold=el('hold');
function reset(){output.textContent='Klik Saring pesan untuk memeriksa draf terbaru.';}
draft.oninput=hold.onchange=reset;
button.onclick=()=>{
  reset();
  const data=screen(draft.value,hold.checked?['EMAIL']:[]);
  output.textContent=data.status==='blocked'?'Ditahan. Jangan teruskan pesan ini.':data.text;
};
button.disabled=false;
reset();
