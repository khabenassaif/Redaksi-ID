'use strict';
const privacyRisk=(()=>{
  const levels={
    EMAIL:[30,'Email','Alamat dengan nama pengguna dan domain berformat email.'],
    HP:[35,'Nomor HP','Pola nomor Indonesia dengan awalan 08, 628, atau +628.'],
    NIK:[80,'NIK','Enam belas digit cocok dengan kode wilayah dan pola tanggal lahir.'],
    KARTU:[85,'Kartu pembayaran','Panjang dan awalan cocok dengan nomor kartu serta lolos pemeriksaan Luhn.'],
    NPWP:[70,'NPWP','Format pajak, label NPWP, atau pola 15–16 digit. Angka tanpa label bisa salah dikenali.'],
    KK:[80,'Kartu keluarga'],PASPOR:[80,'Paspor'],SIM:[70,'SIM'],PLAT:[45,'Plat nomor'],NIM:[40,'NIM'],NISN:[55,'NISN'],
    NAMA:[30,'Nama'],LAHIR:[45,'Tanggal lahir'],ALAMAT:[60,'Alamat'],REKENING:[75,'Rekening'],
    VA:[65,'Virtual account'],BPJS:[75,'BPJS atau JKN'],RM:[80,'Nomor rekam medis'],DIAGNOSIS:[85,'Diagnosis'],
    PERANGKAT:[65,'Identitas perangkat','Konteks perangkat menunjukkan kemungkinan nomor IMEI.'],
    RUJUKAN:[50,'Referensi internal','Konteks inventaris, transaksi, atau pesanan.']
  };
  function inspect(text,result=redact(text),hold=[],guard=blockedInput(text)){
    const rows=[],types={},tokens=new Map();
    for(const m of result.masked.matchAll(/\[([A-Z]+)_\d+\]/g)){
      const token=m[0], key=m[1];
      if(!result.values.has(token))continue;
      if(!tokens.has(token)){
        const [weight,label,reason]=levels[key]||[80,key];
        const finding={key,token,weight:Math.max(weight,levels[result.aliases?.[token]]?.[0]||0),label,reason:reason||'Label dan format isian cocok dengan aturan '+label+'.',count:0};
        rows.push(finding);tokens.set(token,finding);
      }
      ++tokens.get(token).count;types[key]=(types[key]||0)+1;
    }
    const count=Object.values(types).reduce((a,b)=>a+b,0),unique=rows.length;
    const base=rows.reduce((a,b)=>Math.max(a,b.weight),0);
    const bonus=10*Math.max(0,Object.keys(types).length-1)+5*(unique-Object.keys(types).length);
    const rule=Object.keys(types).concat(Object.values(result.aliases||{})).find(k=>hold.includes(k));
    const blocked=guard||!!rule,score=guard?100:Math.min(99,base+bonus);
    const band=guard?'Kritis':score>=70?'Tinggi':score>=40?'Sedang':score?'Rendah':'Tidak ada pola';
    return {rows,types,score,base,bonus,band,count,unique,blocked,rule,guard,empty:!text.trim()};
  }
  return {inspect,levels};
})();
