'use strict';
// Gold substitutions and decisions are authored separately from the detectors.
// Repeated templates are regression fixtures, not a random population sample.
const flowLab=(()=>{
  const presets={normal:[],health:['BPJS','RM','DIAGNOSIS'],contact:['HP','EMAIL']};
  const names=['Ari','Rani','Rico','Kirana','Nola','Rita','Yudha','Dini'];
  const endings=['Biru','Kuning','Ungu'];
  function fixtures(){
    const list=[];
    for(let i=0;i<24;i++){
      const tag=String(i+1).padStart(2,'0'),email='uji'+tag+'@example.test',hp='0812-0000-00'+tag;
      const person=names[i%8]+' '+endings[Math.floor(i/8)];
      function add(group,lead,value,kind,suffix='',repeat=false){
        const token=kind?'['+kind+'_1]':value;
        const format=v=>lead+v+(repeat?' atau '+v:'')+suffix;
        list.push({id:list.length+1,group,value,kind,input:format(value),expected:format(token)});
      }
      add('Email berulang','Kirim ke ',email,'EMAIL',' setelah rapat.',true);
      add('Email tersamar','Alamat kontak: ','uji'+tag+' [at] contoh [dot] test','EMAIL');
      add('Nomor ponsel','Konfirmasi ke ',hp,'HP',' besok.');
      add('Nomor peserta','BPJS: ','00000110000'+tag,'BPJS','.');
      add('Kode akses','Kode OTP: ','0000'+tag,'SECRET');
      add('Nomor inventaris','Nomor inventaris ','99999999999999'+tag,'RUJUKAN');
      const cue=['Biasanya saya dipanggil ','Panggil saya ','Besok '][i%3];
      add('Nama dalam percakapan',cue,person,'NAMA',i%3===2?' akan hadir.':' di kelas.');
      add('Kalimat biasa','Rapat di ruang ',tag,null,' pada hari Senin.');
    }
    return list;
  }
  function run(preset='normal',screen=accessPolicy.screen){
    if(!Object.hasOwn(presets,preset))throw Error('Unknown preset');
    const hold=presets[preset];
    const rows=fixtures().map(f=>{
      const expectedHold=f.kind==='SECRET'||hold.includes(f.kind);
      const result=screen(f.input,false,hold),blocked=result.status==='blocked';
      const exposed=!!f.kind&&!blocked&&result.text.includes(f.value);
      const match=expectedHold?blocked:!blocked&&result.text===f.expected;
      return {...f,expectedHold,blocked,exposed,match,output:result.text};
    });
    const groups=Array.from(new Set(rows.map(r=>r.group)),name=>{
      const members=rows.filter(r=>r.group===name);
      return {name,total:members.length,correct:members.filter(r=>r.match).length,
        exposed:members.filter(r=>r.exposed).length,blocked:members.filter(r=>r.blocked).length};
    });
    const totals={preset,hold:[...hold],total:rows.length,sensitive:rows.filter(f=>f.kind).length,
      correct:rows.filter(r=>r.match).length,blocked:rows.filter(r=>r.blocked).length,
      exposed:rows.filter(r=>r.exposed).length,groups};
    return {rows,totals};
  }
  return {run,fixtures};
})();
