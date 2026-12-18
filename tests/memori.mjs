// Conversation memory: the same person keeps one token in every message, replies can be read with the
// originals, and simple hints (age, city, gender for English) tell the AI what a task needs.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {contextPrivacy as cp} from '../platform/engine.mjs';

const now=Date.UTC(2026,11,18,3,0,0); // 18 December 2026, 10:00 in Jakarta
const ttl=30*60*1000;
const empty={used:now,pairs:[]};
// What the AI receives: tokens, with their hints.
const sent=r=>r.parts.map(p=>p.token?p.token+(p.note?' ('+p.note+')':''):p.text).join('');
// What the reader sees in a reply.
const read=r=>r.parts.map(p=>p.original??p.text).join('');
// The bar remembers only what was sent.
function remember(memory,r){
  const pairs=[...memory.pairs];
  for(const p of r.parts)if(p.token&&!pairs.some(([t])=>t===p.token))pairs.push([p.token,p.text,...(p.gender?[p.gender]:[])]);
  return {used:now,pairs};
}
const review=(text,memory,more={})=>cp.review(text,{memory,now,...more});
const first=review('Saya Budi Santoso, tolong buatkan surat izin untuk Siti Rahma.',empty);
const after=remember(empty,first);

test('Memory has a 30 minute limit',()=>assert.equal(cp.memoryTtl,ttl));

test('The same person keeps the same token in the next message',()=>{
  assert.equal(sent(first),'Saya [NAMA_1], tolong buatkan surat izin untuk [NAMA_2].');
  assert.equal(sent(review('Sekarang buatkan surat untuk Siti Rahma saja, HP 0812-3456-7890.',after)),'Sekarang buatkan surat untuk [NAMA_2] saja, HP [HP_1].');
  // Without memory, she was [NAMA_1] in the second message, the token that meant Budi before.
  assert.equal(sent(cp.review('Sekarang buatkan surat untuk Siti Rahma saja, HP 0812-3456-7890.')),'Sekarang buatkan surat untuk [NAMA_1] saja, HP [HP_1].');
  assert.equal(sent(review('Saya Hendra Wijaya.',after)),'Saya [NAMA_3].');
});

test('A remembered name is hidden even where the rules miss it',()=>{
  assert.equal(cp.review('Siti Rahma sudah sembuh, surat dikirim besok.').status,'unmatched');
  const r=review('Siti Rahma sudah sembuh, surat dikirim besok.',after);
  assert.equal(r.status,'masked');assert.equal(sent(r),'[NAMA_2] sudah sembuh, surat dikirim besok.');
  assert.equal(sent(review('Ternyata siti  rahma juga ikut.',after)),'Ternyata [NAMA_2] juga ikut.');
  // Another person whose name starts the same way is not her.
  assert(!sent(review('Siti Rahmawati juga datang.',after)).includes('[NAMA_2]'));
  assert(!sent(review('Kak Siti Rahma2 juga.',after)).includes('[NAMA_2]'));
});

test('Phone numbers written another way keep their token',()=>{
  const m=remember(after,review('HP saya 0812-3456-7890.',after));
  assert.equal(sent(review('Kalau nomor 081234567890 tidak aktif, bagaimana?',m)),'Kalau nomor [HP_1] tidak aktif, bagaimana?');
  assert.equal(sent(review('Coba hubungi +62 812-3456-7890 lagi.',m)),'Coba hubungi [HP_1] lagi.');
  assert.equal(sent(review('HP lain: 0813-9999-0000.',m)),'HP lain: [HP_2].');
});

test('A reply with remembered tokens is read with the originals, from memory only',()=>{
  const m=remember(after,review('HP saya 0812-3456-7890.',after));
  const reply='Dengan hormat, [NAMA_1] memohon izin untuk [NAMA_2]. Hubungi [HP_1] atau [NAMA_9].';
  const r=review(reply,m);
  assert.equal(r.status,'restore');
  assert.equal(read(r),'Dengan hormat, Budi Santoso memohon izin untuk Siti Rahma. Hubungi 0812-3456-7890 atau [NAMA_9].');
  for(const p of r.parts)if(p.original)assert.match(p.text,/^\[[A-Z]+_\d+\]$/);
  assert.equal(r.parts.filter(p=>p.original).length,3);
  // No memory, no originals.
  for(const r2 of [cp.review(reply),review(reply,{used:now-ttl,pairs:m.pairs}),review(reply,null)]){
    assert.equal(r2.status,'unmatched');assert(r2.parts.every(p=>p.original===undefined));
  }
});

test('Tokens pasted back keep their meaning, and new data gets new numbers',()=>{
  const m=remember(after,review('HP saya 0812-3456-7890.',after));
  const r=review('Ubah surat untuk [NAMA_2] jadi lebih formal, HP baru 0813-9999-0000.',m);
  assert.equal(r.status,'masked');
  assert.equal(sent(r),'Ubah surat untuk [NAMA_2] jadi lebih formal, HP baru [HP_2].');
  assert(r.parts.every(p=>p.token!=='[NAMA_2]'));
  // A token that only exists in the text is never reused for someone else.
  assert.equal(sent(review('Untuk [NAMA_4] dan Saya Rani Biru.',empty)),'Untuk [NAMA_4] dan Saya [NAMA_1].');
  assert.equal(sent(review('Untuk [NAMA_3]. Saya Rani Biru.',after)),'Untuk [NAMA_3]. Saya [NAMA_4].');
});

test('Age is given in place of a birth date when hints are on',()=>{
  const h={hints:true};
  assert.equal(sent(review('Tanggal lahir: 12 Mei 2007.',empty,h)),'Tanggal lahir: [LAHIR_1] (umur 19 tahun).');
  assert.equal(sent(review('Tgl. lahir 03/04/2001',empty,h)),'Tgl. lahir [LAHIR_1] (umur 25 tahun)');
  assert.equal(sent(review('Tanggal lahir: 19 Desember 2008',empty,h)),'Tanggal lahir: [LAHIR_1] (umur 17 tahun)');
  assert.equal(sent(review('Tanggal lahir: 18 Desember 2009',empty,h)),'Tanggal lahir: [LAHIR_1] (umur 17 tahun)');
  assert.equal(sent(review('My date of birth: 16 May 2001. Am I old enough to rent a car?',empty,h)),'My date of birth: [LAHIR_1] (age 25). Am I old enough to rent a car?');
  // Hints are off unless asked for, so other screens are unchanged.
  assert.equal(sent(review('Tanggal lahir: 12 Mei 2007.',empty)),'Tanggal lahir: [LAHIR_1].');
  // A date that cannot be read, or one in the future, gives no hint.
  assert.equal(sent(review('Tanggal lahir: 31/02/2007',empty,h)),'Tanggal lahir: [LAHIR_1]');
  assert.equal(sent(review('Tanggal lahir: 12 Mei 2030',empty,h)),'Tanggal lahir: [LAHIR_1]');
});

test('The city is given in place of a full address when hints are on',()=>{
  const h={hints:true};
  assert.equal(sent(review('Alamat: Jl. Melati No. 5, Kota Bandung.',empty,h)),'Alamat: [ALAMAT_1] (di Bandung).');
  assert.equal(sent(review('Alamat: Jalan Simulasi 14, Kabupaten Sleman',empty,h)),'Alamat: [ALAMAT_1] (di Kabupaten Sleman)');
  assert.equal(sent(review('Alamat rumah: Jl. Kenanga 2, Sukajadi, Bandung',empty,h)),'Alamat rumah: [ALAMAT_1] (di Bandung)');
  assert.equal(sent(review('Alamat: Jl. Kenanga 2, Jakarta Selatan',empty,h)),'Alamat: [ALAMAT_1] (di Jakarta Selatan)');
  // A street named after a city is not the city.
  assert.equal(sent(review('Alamat: Jl. Bandung No. 3',empty,h)),'Alamat: [ALAMAT_1]');
  assert.equal(sent(review('Home address = 12 Demo Lane, Surabaya',empty,h)),'Home address = [ALAMAT_1] (in Surabaya)');
});

test('Gender is given only where the language needs it and nothing in the text says it',()=>{
  const h={hints:true};
  assert.equal(sent(review('Terjemahkan ke bahasa Inggris: Siti Rahma sedang sakit dan tidak bisa masuk.',after,h)),
    'Terjemahkan ke bahasa Inggris: [NAMA_2] (perempuan) sedang sakit dan tidak bisa masuk.');
  assert.equal(sent(review('Write a reference letter in English for Siti Rahma.',after,h)),'Write a reference letter in English for [NAMA_2] (female).');
  assert.equal(sent(review('Write a short note about Budi Santoso and Siti Rahma.',after,h)),'Write a short note about [NAMA_1] (male) and [NAMA_2] (female).');
  // Once per message.
  assert.equal(sent(review('Write to Siti Rahma. Siti Rahma will reply.',after,h)),'Write to [NAMA_2] (female). [NAMA_2] will reply.');
  // Indonesian does not need it.
  assert.equal(sent(review('Siti Rahma sudah sembuh.',after,h)),'[NAMA_2] sudah sembuh.');
  // A title or a pronoun already says it; the gender is still kept for later messages.
  const titled=review('Write a letter to Mrs. Siti Rahma.',after,h);
  assert.equal(sent(titled),'Write a letter to Mrs. [NAMA_2].');assert.equal(titled.parts.find(p=>p.token).gender,'perempuan');
  assert.equal(sent(review('Write a reference letter for Siti Rahma, she is my student.',after,h)),'Write a reference letter for [NAMA_2], she is my student.');
  const bu=review('Surat untuk Bu Kirana Biru.',empty,h);
  assert.equal(bu.parts.find(p=>p.token).gender,'perempuan');
  // A name that does not say it gets no guess, unless an earlier message did.
  const kirana={used:now,pairs:[['[NAMA_1]','Kirana Biru']]};
  assert.equal(sent(review('Write to Kirana Biru.',kirana,h)),'Write to [NAMA_1].');
  assert.equal(sent(review('Write to Kirana Biru.',{used:now,pairs:[['[NAMA_1]','Kirana Biru','perempuan']]},h)),'Write to [NAMA_1] (female).');
});

test('Words hidden by hand are remembered and their tokens are passed to the bar',()=>{
  const m={used:now,pairs:[['[NAMA_1]','Budi Santoso'],['[DATA_1]','Melati Indah']]};
  const r=review('Proposal untuk Melati Indah dikirim besok.',m);
  assert.equal(sent(r),'Proposal untuk [DATA_1] dikirim besok.');
  assert.deepEqual(r.known,{taken:['[NAMA_1]','[DATA_1]'],data:[['Melati Indah','[DATA_1]']]});
  assert.equal(cp.review('Halo').known,undefined);
});

test('Memory from outside is checked before use',()=>{
  const bad={used:now,pairs:[['NAMA_1','Budi'],['[nama_1]','Budi Santoso'],['[NAMA_1]x','Budi Santoso'],['[DATA_1]','a[b'],['[DATA_2]',''],
    ['[DATA_3]','ab'],['[DATA_4]','x'.repeat(201)],['[DATA_5]',5],['[DATA_6]','a.b*c'],'kosong',null]};
  assert.equal(sent(review('Kode a.b*c dan axb c, Budi Santoso, ab.',bad)),'Kode [DATA_6] dan axb c, Budi Santoso, ab.');
  for(const memory of [{used:now,pairs:'x'},{used:'x',pairs:[]},{pairs:[]},5,'x',[]])assert.equal(sent(review('Saya Rani Biru.',memory)),'Saya [NAMA_1].');
  const many={used:now,pairs:Array.from({length:300},(_,i)=>['[DATA_'+(i+1)+']','kata'+i])};
  // At most 200 pairs are read, the newest ones.
  const r=review('kata1 dan kata299',many);
  assert.equal(sent(r),'kata1 dan [DATA_300]');
});

test('Without memory or hints the result is the same as before',()=>{
  for(const text of ['Halo, saya Budi Santoso. HP 0812-3456-7890 ya','Tanggal lahir: 12 Mei 2007','Besok kita belajar','Kode OTP: 000000'])
    assert.deepEqual(cp.review(text,{}),cp.review(text));
});
