'use strict';
(()=>{
  const by=id=>document.getElementById(id);
  const tabs=[...document.querySelectorAll('#panduan [data-lesson]')];
  const semantic=by('guideSemantic');
  let key='kontak';
  function highlight(host,content,terms){
    host.replaceChildren();
    let pos=0;
    for(const term of terms){
      const next=content.indexOf(term,pos);
      if(next<0)continue;
      const mark=document.createElement('mark');
      mark.textContent=term;
      host.append(content.slice(pos,next),mark);
      pos=next+term.length;
    }
    host.append(content.slice(pos));
  }
  function update(){
    const example=contohPanduan[key],general=!!example.semantic&&semantic.checked;
    const result=contextPrivacy.inspect(example.text,{semantic:general,hold:example.policy==='contact'?['EMAIL','HP']:[]});
    const held=result.status==='blocked';
    const same=result.text===example.text;
    by('guideCompare').classList.toggle('paused',held);
    by('guideCaption').textContent=held?'Pesan ditahan':same?'Detail masih terlihat':general?'Detail diperumum':'Hasil penyaringan';
    const terms=general?['20–29 tahun','sebuah perguruan tinggi']:same?example.values:result.text.match(/\[[A-Z]+_\d+\]/g)||[];
    highlight(by('guideResult'),held?'Ada alamat email dalam pesan. Hapus alamat itu sebelum menyalin.':result.text,terms);
    by('guideWhy').textContent=same?'Usia dan kampus masih terlihat. Jika dua detail ini tidak diperlukan, aktifkan “Perumum detail”.':example.reason;
    by('guideOpen').href='tulis.html#contoh-'+key+(example.semantic&&!general?'-rinci':'');
    by('guideOption').hidden=!example.semantic;
    by('guideRule').textContent=example.policy==='contact'?'Tahan kontak':'Samarkan data';
  }
  for(const button of tabs)button.onclick=()=>{
    key=button.dataset.lesson;
    for(const item of tabs)item.setAttribute('aria-pressed',String(button===item));
    semantic.checked=!!contohPanduan[key].semantic;
    highlight(by('guideOriginal'),contohPanduan[key].text,contohPanduan[key].values);
    update();
  };
  semantic.onchange=update;
  tabs[0].click();
})();
