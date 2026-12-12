'use strict';
// Match the PHP fixtures exactly. Expected labels and spans never come from the detector.
function standardCases() {
  const rows=[];
  const pad=(n,len=2)=>String(n).padStart(len,'0');
  for(let i=0;i<160;i++){
    const t=i%4;
    const base='41111111000'+pad(i,4);
    let sum=0;
    for(let j=0;j<15;j++){
      const d=Number(base[j])*(j%2?1:2);
      sum+=d>9?d-9:d;
    }
    const card=base+(10-sum%10)%10;
    const examples={
      HP:['0812 3334 ','+62 811-2222-','628129082','0812-3456-'][t]+pad(i,4),
      NIK:['317101','327301','110101','317102'][t]+pad(i%28+1+40*(i%2))+pad(i%12+1)+pad(i%99)+pad(i+1,4),
      EMAIL:'peserta.'+t+'+uji'+i+'@example.'+['org','test','co.id','com'][t],
      NPWP:i%2?'01.234.567.8-901.'+pad(i,3):'0123456789012'+pad(i,3),
      KARTU:i%2?card.match(/.{4}/g).join(' '):card
    };
    for(const [type,value] of Object.entries(examples)){
      const text=['Tolong cek '+type+' '+value+'.','Data '+type+' saya '+value+', sudah benar?',
        'Halaman '+type+' ('+value+') gagal dimuat.','Perbarui '+type+' '+value+' sekarang.'][t];
      rows.push([text,type,value]);
    }
  }
  for(let i=0;i<200;i++){
    const text=['Pesanan 230'+pad(i,5)+', total Rp100.000.','Rapat 17-10-2026 jam 10.00, ruang '+i+'.',
      'Kode referensi '+i+' dan 12345678901.','Pesan dari admin@localhost ke unit '+i+'.',
      'Kartu dummy tidak valid 4111 1111 1111 1112, uji '+i+'.'][i%5];
    rows.push([text,null,null]);
  }
  return rows;
}

// Exploratory cases with one or zero target spans. Keep separate from the PRD corpus.
function edgeCases(){
  return [
    ['Hubungi 0812.3456.7890.','HP','0812.3456.7890'],
    ['Nomor +62 812 0000 1234.','HP','+62 812 0000 1234'],
    ['WhatsApp (0812) 3456 7890.','HP','(0812) 3456 7890'],
    ['NIK 317101-510299-0001','NIK','317101-510299-0001'],
    ['Cek 3171016902000001.','NIK','3171016902000001'],
    ['NIK 3171 0151 0299 0001','NIK','3171 0151 0299 0001'],
    ['Kirim ke uji+kelas@example.test.','EMAIL','uji+kelas@example.test'],
    ['Email nama.panjang@example.co.id','EMAIL','nama.panjang@example.co.id'],
    ['Kontak: UJI@EXAMPLE.ORG','EMAIL','UJI@EXAMPLE.ORG'],
    ['NPWP: 0123456789012000','NPWP','0123456789012000'],
    ['NPWP 01 234 567 8 901 000','NPWP','01 234 567 8 901 000'],
    ['NPWP 01.234.567.8-901.000','NPWP','01.234.567.8-901.000'],
    ['Kartu 4111-1111-1111-1111','KARTU','4111-1111-1111-1111'],
    ['Kartu 4111.1111.1111.1111','KARTU','4111.1111.1111.1111'],
    ['Nomor kartu 4111111111111111','KARTU','4111111111111111'],
    ['Nomor referensi gudang 990000000000001.',null,null],
    ['Total 2.500.000 rupiah.',null,null],
    ['Alamat tidak lengkap: nama@localhost.',null,null],
    ['Nomor inventaris 9999999999999999.',null,null],
    ['Versi 1.2.3, catatan nomor 17.',null,null]
  ];
}

function evaluateCases(cases,detect=redact){
  const empty=()=>({tp:0,fp:0,fn:0});
  const byType={NIK:empty(),HP:empty(),EMAIL:empty(),NPWP:empty(),KARTU:empty()};
  const total=empty();
  const rows=cases.map(([line,kind,value],index)=>{
    const {masked,values}=detect(line);
    const found=[...values.keys()].map(token=>token.slice(1,token.indexOf('_')));
    const exact=kind!==null && found.length===1 && found[0]===kind && masked===line.replace(value,'['+kind+'_1]');
    const restored=masked.replace(/\[\w+_\d+\]/g,t=>values.get(t)??t)===line;
    const tp=Number(exact),fp=found.length-tp,fn=Number(kind!==null&&!exact);
    if(exact)byType[kind].tp++;
    else{
      if(kind)byType[kind].fn++;
      found.forEach(type=>byType[type].fp++);
    }
    total.tp+=tp;total.fp+=fp;total.fn+=fn;
    return {id:index+1,line,kind,found,masked,tp,fp,fn,restored};
  });
  const meets=total.tp>=.9*(total.tp+total.fp) && ['NIK','HP','EMAIL'].every(k=>{
    const {tp,fn}=byType[k];
    return tp>0 && tp>=.95*(tp+fn);
  });
  return {rows,byType,total,meets};
}
