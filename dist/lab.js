'use strict';
const privacyLab=(()=>{
  const corpus=[
    ['IMEI terdaftar 490154203237518','PERANGKAT','490154203237518'],
    ['Tolong cek nomor inventaris 9999999999999999.','RUJUKAN','9999999999999999'],
    ['Nomor referensi gudang 990000000000001.','RUJUKAN','990000000000001'],
    ['Periksa order 111222333444555','RUJUKAN','111222333444555'],
    ['ID transaksi pembayaran 1100110011001100','RUJUKAN','1100110011001100'],
    ['Nomor invoice 551200987654321','RUJUKAN','551200987654321'],
    ['Device serial 490154203237518','PERANGKAT','490154203237518'],
    ['Cek kode referensi barang 314159265358979','RUJUKAN','314159265358979'],
    ['NPWP pribadi 0123456789012000','NPWP','0123456789012000'],
    ['Kartu pembayaran 4111111111111111','KARTU','4111111111111111'],
    ['NIK 3171015102990001','NIK','3171015102990001'],
    ['Akun email uji [at] contoh [dot] test','EMAIL','uji [at] contoh [dot] test'],
    ['Kirim ke demo@example.test','EMAIL','demo@example.test'],
    ['Resi pesanan 76543',null,null],['Kapan barang dikirim?',null,null],
    ['Telepon 0812-0000-1234','HP','0812-0000-1234']
  ];
  const suites={context:['Konteks · 16 contoh',()=>corpus],main:['Utama · 1.000 kalimat',standardCases],edge:['Variasi · 20 kalimat',edgeCases],extra:['Tambahan · 64 kalimat',criticalCases]};
  function compare(set){
    const data=suites[set][1]();
    return [['Aturan awal',redact],['Hibrida',hybridRedact]].map(([label,fn])=>{
      const {total,rows}=evaluateCases(data,fn);
      const {tp,fp,fn:missed}=total;
      const pct=(n,d)=>d?Number((n*100/d).toFixed(2)):null;
      return {label,...total,n:data.length,precision:pct(tp,tp+fp),recall:pct(tp,tp+missed),f1:pct(2*tp,2*tp+fp+missed),rows};
    });
  }
  return {compare,suites};
})();
