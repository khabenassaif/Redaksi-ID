'use strict';
// The model sees only local context and phrase shape, never a dictionary of people.
const personContext=(()=>{
  const skip=/^(?:Besok|Kemarin|Nanti|Hari|Tadi|Kini|Lalu|Tolong|Hubungi|Mohon|Undang|Temui|Sapa|Bersama|Kepada|Pak|Bu|Bapak|Ibu|Kak|Saudara|Dari|Untuk|Di|Pada|Saya|Nama|Sore|Pagi|Siang|Malam|Setelah|Sebelum|Selamat|Halo|Hai|Tomorrow|Yesterday|Today|Tonight|Later|Please|Contact|Invite|Meet|Ask|Dear|Hello|Hi|Professor|Mr|Ms|Mrs|From|With|At|On|By|To|Call|Email|Thanks|Peserta|Pasien|Mahasiswa|Dosen|Student|Patient|Narasumber|Ketua|Dokter|Presiden|Wakil|Menteri|Gubernur|Bupati|Walikota|Wali|Rektor|Dekan|Direktur|Jenderal|Panglima)$/u;
  const nonPerson=/^(?:universitas|university|institute|institut|kampus|politeknik|college|school|sekolah|rumah|hotel|kota|kabupaten|jalan|gedung|ruang|provinsi|departemen|laboratorium|kelas|pusat|museum|taman|toko|kantor|kecamatan|fakultas|bank|klinik|daerah|stasiun|tim|komunitas|seminar|rapat|workshop|konferensi|festival|pameran|diskusi|acara|hari|bulan|tahun|jadwal|data|kartu|nomor|surat|judul|dokumen|laporan|buku|tugas|proyek|program|aplikasi|sistem|portal|room|office|city|hospital|clinic|campus|team|project|conference|meeting|group|report|indonesia|senin|selasa|rabu|kamis|jumat|sabtu|minggu|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/u;
  function features(left,candidate,right){
    const a=left.toLowerCase().match(/\p{L}+/gu)||[],b=right.toLowerCase().match(/\p{L}+/gu)||[],c=candidate.toLowerCase().split(/[ \t]+/);
    const before=a.at(-1)||'',first=b[0]||'',second=b[1]||'';
    const f=['L:'+before,'R:'+first,'R2:'+second,'n:'+Math.min(3,c.length)];
    if(c.some(w=>nonPerson.test(w)))f.push('topic');
    if(/^(?:kepada|temui|panggil|hubungi|kontak|undang|bersama|oleh|menemui|sapa|pak|bu|bapak|ibu|kak|saudara|dosen|peserta|pasien|nama|dokter|narasumber|with|contact|invite|meet|ask|call|dear|mr|mrs|ms|professor|patient|student|called|named|name|email|by)$/.test(before))f.push('personal');
    if(/^(?:saya|my|is|ialah)$/.test(before)&&/\b(nama|name)\b/i.test(left))f.push('personal');
    if([first,second].some(w=>/^(?:hadir|datang|menulis|mengajar|memimpin|menjawab|bergabung|berbicara|bertanya|menunggu|mengirim|menyerahkan|menghadiri|menandatangani|berangkat|bertugas|memeriksa|meminta|menghubungi|meneliti|duduk|menelepon|attend|attended|arrived|join|joined|speak|spoke|asked|called|sent|replied|teaches|wrote|signed|present|leads|reviewed|approved)$/.test(w)))f.push('action');
    if(/^(di|ke|dari|lokasi|at|in|from|near|on|menuju|judul|versi)$/.test(before))f.push('location');
    if(/^(?:pagi|siang|malam|morning|tonight|tadi|besok|kemarin|hari|nanti|today|yesterday|tomorrow|later)$/.test(before))f.push('time');
    return [...new Set(f)];
  }
  function classify(left,candidate,right){
    const f=features(left,candidate,right);
    let z=nameModel.bias;
    for(const x of f)z+=nameModel.weights[x]||0;
    return 1/(1+Math.exp(-z))>=nameModel.cutoff;
  }
  function replace(text,tag){
    const pattern=/(?<![\p{L}\p{N}_@\[])(?:\p{Lu}[\p{Ll}\p{M}’'-]{1,32})(?:[ \t]+\p{Lu}[\p{Ll}\p{M}’'-]{1,32}){1,6}(?![\p{L}\p{N}_@])/gu;
    return text.replace(pattern,(phrase,start)=>{
      const tokens=phrase.split(/[ \t]+/);let k=0;
      while(k<tokens.length&&skip.test(tokens[k]))k++;
      if(tokens.length-k<2||tokens.length-k>4)return phrase;
      const offset=phrase.split(/([ \t]+)/).slice(0,2*k).join('').length,value=phrase.slice(offset);
      const prefix=text.slice(Math.max(0,start+offset-65),start+offset).split(/[.!?;\n]/).at(-1);
      const suffix=text.slice(start+phrase.length,start+phrase.length+62).split(/[.!?;\n]/)[0];
      if(!classify(prefix,value,suffix))return phrase;
      return phrase.slice(0,offset)+tag('NAMA',value);
    });
  }
  return Object.freeze({features,replace});
})();
