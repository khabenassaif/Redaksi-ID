// Reproducible binary logistic model. No network or user drafts.
const fs=require('node:fs'),vm=require('node:vm');
const extract=vm.runInNewContext(fs.readFileSync('dist/names.js','utf8')+';personContext.features');
const labels=[
  ['Damar Arka','Ika Laras','Noah Hart','Alma Wren','Dian Ayu Rama','Agus Wisnu Praba','Jamie Lee Morgan','Nora Lynn Baker'],
  ['Ruang Riset','Kota Contoh','Conference Room','Universitas Selatan','Festival Buku Baru','Pusat Seni Kota','Project Data Privacy','Team Blue Valley'],
  ['Cahaya Utara','Batu Bulan','Green Valley','Silver Lake','Bintang Timur Raya','Tanah Bukit Laut','White River Falls','East Meadow Park']
];
const patterns=[
  ['Tolong hubungi % nanti','Kepada % dengan hormat','Saya berbicara bersama % kemarin','Undang % juga','Bu % sudah membalas','Tolong temui %','Dokter % bertugas','Dokumen oleh %','Pagi ini % datang ke sini','Kemarin % sudah hadir','Nanti % akan bergabung','Tadi % mengajar','% akan menulis laporan','% memimpin rapat','Pagi ini % mengirim catatan','% sedang menjawab','Please contact % today','Meet % at noon','A letter by %','I asked Ms % yesterday','Please invite %','I spoke with %','Dear %','Student %','Yesterday % spoke first','Later % will join us','% teaches chemistry','% will attend class','% sent feedback','Today % signed a form','% arrived here','% asked me'],
  ['Jadwal % besok','Di % besok','Kemarin % sudah dibuka','Nanti % akan hadir','% akan datang kembali','Undang % ke acara','Hubungi % untuk bantuan','Rapat bersama %','% tersedia','Pagi ini % dimulai','In % today','Today % will open','Contact % here','Yesterday % joined us','Invite % too','% will attend','% starts tomorrow','Meet % at noon','% opens soon','At % tomorrow'],
  ['Kunjungi % selama liburan','Saya di % besok','Dari % kemarin','% adalah lokasi wisata','Nanti % akan direnovasi','Menuju %','Kemarin % sudah tutup','Judul %','At % tomorrow','% opens today','Today % will reopen','In % now','Visit % next year','From % yesterday','Near %','% is a lake','% sudah tersedia','% terdengar jauh','% menjadi tujuan','Lokasi % dekat kantor']
];
const rows=[];
for(let i=0;i<labels.length;i++)for(const template of patterns[i])for(const value of labels[i]){
 const [a,b]=template.split('%');
 rows.push({f:extract(a,value,b),y:Number(i===0)});
}
const weights=Object.fromEntries([...new Set(rows.flatMap(row=>[...row.f]))].sort().map(x=>[x,0]));
let bias=0;
for(let step=0;step<1100;step++){
  const grad=Object.fromEntries(Object.entries(weights).map(([k,v])=>[k,v*0.55]));
  let db=0;
  for(const {f,y} of rows){
    const z=f.reduce((s,x)=>s+weights[x],bias);
    const error=1/(1+Math.exp(-z))-y;
    db+=error;for(const x of f)grad[x]+=error;
  }
  for(const k in weights)weights[k]-=0.012*grad[k];
  bias-=0.012*db;
}
const round=x=>+x.toFixed(6);
const model={version:'0.7.0',train:rows.length,templates:patterns.flat().length,cutoff:0.72,bias:round(bias),weights:Object.fromEntries(Object.entries(weights).map(([k,v])=>[k,round(v)]))};
const out="'use strict';\n// Synthetic logistic model. Regenerate with node research/train_names.cjs.\nconst nameModel="+JSON.stringify(model)+";\n";
if(process.argv.includes('--check'))require('node:assert/strict').equal(out,fs.readFileSync('dist/name-model.js','utf8'));
else fs.writeFileSync('dist/name-model.js',out);
console.log('Name model:',model.train,'rows,',model.templates,'templates,',Object.keys(weights).length,'features');
