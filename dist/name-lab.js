'use strict';
// Curly braces annotate an exact span in each synthetic sentence. Never loaded by training.
const nameLab=(()=>{
  const examples={
    id:[
      'Besok {Nadia Kirana} memimpin diskusi.',
      'Silakan hubungi {Bima Satria} untuk konfirmasi.',
      'Saya sudah bertemu {Arum Wicaksana} tadi pagi.',
      'Rencana ini disusun oleh {Rifki Aditya}.',
      'Bu {Dewi Kartika} menunggu di luar.',
      '{Rama Pratama} mengirim pembaruan hari ini.',
      'Tanyakan ke {Sari Utami} setelah acara.',
      'Dokter {Anisa Rahma Putri} memeriksa berkas.',
      'Tadi {Yusuf Fikri} datang bersama temannya.',
      'Yang hadir kemarin adalah {Maya Arini}.',
      'Tolong undang {Teguh Akbar} untuk berdiskusi.',
      'Terima kasih, {Putri Lestari}.',
      'Besok Seminar Nasional akan hadir lagi.',
      'Rapat dilaksanakan di Aula Melati.',
      'Tolong hubungi Pusat Informasi untuk bantuan.',
      'Surat disampaikan oleh Tim Riset.',
      'Festival Budaya berlangsung tiga malam.',
      'Laporan Semester Genap sudah siap.',
      'Kita berangkat dari Kota Pekanbaru.',
      'Selasa siang di Kampus Mandiri.',
      'Pameran Seni akan hadir bulan depan.',
      'Silakan hubungi Langit Ekspres untuk pengiriman.',
      'Saya sedang membaca Jejak Angin.',
      'Sistem Informasi dibuka bulan depan.'
    ],
    en:[
      'Tomorrow {Mira Arden} will speak at noon.',
      'Please ask {Ian Palmer} about the draft.',
      'I met {Lila Benson} near the library.',
      'The document was signed by {Robin Meyer}.',
      'Professor {Rhea Dalton} teaches art.',
      'Yesterday {Anita Moore} replied to the team.',
      'Our new colleague is {Dylan West}.',
      'Can you contact {Bella Hughes} this afternoon?',
      'The session with {Keira Howell} was helpful.',
      '{Mason Price} submitted a note on Thursday.',
      'Please invite {Phoebe White} for lunch.',
      'Kind regards, {Milo Gray}.',
      'Meet at Meadow Square after lunch.',
      'Contact City Hall for more details.',
      'Yesterday Team Atlas joined us.',
      'The office is in New Zealand.',
      'The Summer Workshop will start later.',
      'Open Project Phoenix for the meeting.',
      'Please contact Atlas Express to track a parcel.',
      'Our class starts on Monday Morning.',
      'A new book titled Silent Ocean is available.',
      'Conference Hall will reopen in March.',
      'The report is available from North Station.',
      'The River Festival starts tomorrow.'
    ]
  };
  function run(fn=accessPolicy.screen){
    const rows=[];
    for(const [lang,lines] of Object.entries(examples)){
      for(const line of lines){
        const original=line.match(/\{([^}]+)\}/)?.[1],input=line.replace(/[{}]/g,'');
        const expected=original?input.replace(original,'[NAMA_1]'):input;
        const out=fn(input),found=out.types.NAMA||0;
        const ok=out.status!=='blocked'&&out.text===expected;
        const tp=Number(!!original&&ok);
        rows.push({lang,input,expected,observed:out.text,ok,tp,fp:found-tp,fn:Number(!!original)-tp});
      }
    }
    const metrics=['id','en','all'].map(lang=>{
      const list=rows.filter(row=>lang==='all'||lang===row.lang);
      const sum=k=>list.reduce((n,row)=>n+Number(row[k]),0);
      const tp=sum('tp'),fp=sum('fp'),fn=sum('fn');
      const pct=(x,y)=>y?Math.round(x*10000/y)/100:0;
      return {lang,total:list.length,exact:sum('ok'),tp,fp,fn,precision:pct(tp,tp+fp),recall:pct(tp,tp+fn),f1:pct(2*tp,2*tp+fp+fn)};
    });
    return {rows,metrics};
  }
  return {run};
})();
