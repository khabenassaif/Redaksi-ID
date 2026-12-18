'use strict';
(()=>{
  const el=id=>document.getElementById(id);
  const kit='redaksi-kit.zip',download='Unduh kit Node.js',version='Node.js 22+ · Kit v0.10.0';
  const platforms={
    tulis:{title:'Tulis sekali, pakai di mana saja',version:'Browser HP dan komputer · v0.10.0',file:'redaksi-portabel.zip',download:'Unduh versi offline',
      what:'Coba tiga pesan untuk melihat jejak identitas. Perumum detail sebelum menyalin hasil ke ChatGPT, Gemini, Claude, atau email. Tanpa akun dan kunci API.',
      steps:['Buka ruang tulis. Untuk bekerja offline, ekstrak ZIP dan buka Redaksi-ID.html di browser komputer.','Tulis pesan atau buka berkas TXT atau MD. Blok bagian yang luput, lalu pilih Samarkan pilihan.','Periksa hasil dan centang kotak persetujuan. Salin hasil ke aplikasi tujuan atau unduh sebagai TXT.'],
      hint:'Coba pesan fiktif atau lihat apa yang terjadi saat pesan memuat kode akses.',
      limit:'Hanya teks di ruang tulis yang disaring. Aplikasi tujuan dan papan klip bisa menyimpan hasil yang Anda salin.'},
    sdk:{title:'Penyaring untuk aplikasi Anda',version:'JavaScript · Python 3.9+ dengan Node.js 22+ · v0.10.0',file:'redaksi-sdk.zip',download:'Unduh SDK',
      what:'Tambahkan penyaringan lokal ke formulir website, backend JavaScript, atau program Python. Tanpa WordPress atau API key.',
      steps:['Ekstrak ZIP. Buka README.md untuk menjalankan contoh formulir.','Pilih contoh bahasa di bawah. Jalankan penyaring sebelum pesan masuk ke log, riwayat atau model.','Hentikan pengiriman saat status blocked atau terjadi kesalahan. Tinjau teks hasil sebelum menggunakannya.'],
      hint:'Ubah pesan untuk melihat struktur hasil penyaringan. Pesan yang ditahan menghasilkan teks kosong.',
      limit:'Penyaringan di browser dapat dilewati oleh klien. Periksa kembali di backend. Jangan simpan kunci penyedia di halaman web.'},
    web:{title:'Blok teks, klik kanan, samarkan',version:'Chrome dan Edge desktop · v0.10.0',file:'redaksi-extension.zip',download:'Unduh ekstensi ZIP',
      what:'Blok teks di halaman mana pun, lalu salin versi samarannya atau ganti langsung di kolom yang sedang diketik. Orang yang sama tetap satu penanda selama obrolan, dan balasan AI bisa dibaca dengan data aslinya.',
      steps:['Ekstrak ZIP, lalu buka halaman Ekstensi di browser.','Aktifkan Mode pengembang dan pilih Load unpacked. Pilih folder yang berisi manifest.json.','Blok teks fiktif di sebuah halaman, klik kanan, lalu pilih Samarkan data pribadi. Pintasannya Alt+Shift+S.'],
      hint:'Ubah contoh untuk melihat hasil samarannya.',
      limit:'Hanya teks yang Anda blok yang diperiksa. Lampiran berada di luar jangkauan ekstensi, dan isi balasan tidak diperiksa. Periksa hasil sebelum menyalin.'},
    agent:{title:'Middleware dan MCP',version,file:kit,download,
      what:'Gunakan middleware sebelum model membaca pesan. Alat MCP dapat menyaring teks lokal atau mengirim hasil melalui gateway yang memiliki izin.',
      steps:['Ekstrak kit dan jalankan node smoke.mjs di terminal.','Salin entri mcp.example.json ke klien MCP. Sesuaikan jalur absolut menuju mcp.mjs.','Mulai dengan redact_text. Untuk send_protected, konfigurasikan token klien dan penyedia sesuai README.md.'],
      hint:'Coba ubah izin klien. Permintaan hanya boleh menuju penyedia yang sama dengan izinnya.',
      limit:'Pemanggilan alat MCP setelah prompt dibaca model tidak menghapus paparan sebelumnya. Mulai penyaringan di aplikasi pengirim.'},
    local:{title:'Proxy lokal untuk teks',version,file:kit,download,
      what:'Hubungkan aplikasi ke layanan di perangkat Anda. Rute /v1/redact hanya menyaring teks dan tidak memerlukan kunci penyedia.',
      steps:['Ekstrak kit. Jalankan node setup.mjs grant redact di terminal privat.','Jalankan node server.mjs untuk membuka 127.0.0.1 pada port 8787.','Ikuti README.md untuk mengatur token klien, lalu uji dengan node client.mjs.'],
      hint:'Lihat contoh keluaran JSON dari rute penyaringan lokal.',
      limit:'Proxy hanya memproses aplikasi yang diarahkan kepadanya. Format chat mendukung satu pesan teks tanpa streaming.'},
    gateway:{title:'Gateway HTTPS untuk backend',version,file:kit,download,
      what:'Backend situs mengirim teks dan alias penyedia. Gateway memeriksa izin klien, memilih kunci dari penyimpanan terenkripsi, lalu menyaring jawaban.',
      steps:['Siapkan sertifikat TLS dan nama host sesuai README.md.','Daftarkan kunci di terminal gateway dan buat izin terpisah untuk setiap klien.','Jalankan node server.mjs --https. Panggil /v1/chat dari backend Anda.'],
      hint:'Bandingkan izin klien dan tujuan. Kunci penyedia tidak dimasukkan ke dalam isi pesan.',
      limit:'Gateway perlu dijalankan di server Anda. Jangan simpan token klien di JavaScript publik. Permintaan penyedia bisa berbiaya.'},
    wp:{title:'Plugin untuk WordPress',version:'WordPress 6.5+ · Plugin v0.2.0',file:'redaksi-id.zip',download:'Unduh plugin ZIP',
      what:'Saring isi permintaan dari plugin AI yang memakai WordPress HTTP API. Gunakan mode Redaksi agar data yang dikenali diganti dengan token.',
      steps:['Unggah ZIP melalui menu Plugin, lalu aktifkan.','Periksa daftar host di Pengaturan › Redaksi-ID.','Matikan streaming dan fungsi eksternal di plugin AI. Periksa log menggunakan pesan fiktif.'],
      hint:'Ilustrasi pesan keluar dalam mode Redaksi tanpa pemulihan kontak.',
      limit:'Plugin hanya memeriksa host terdaftar. Mode Monitor mengirim pesan asli. Gunakan Redaksi untuk percakapan publik.'}
  };
  let selected='tulis';
  const examples={
    js:["import {screen} from './redaksi.mjs';\nconst hasil = screen('Kirim ke uji@example.test');\nif (hasil.status !== 'blocked') {\n  console.log(hasil.text);\n}",'Gunakan modul JavaScript di browser atau Node.js. Contoh formulir ada di contoh.html.'],
    py:["from redaksi import saring\nhasil = saring('Kirim ke uji@example.test')\nif hasil['status'] != 'blocked':\n    print(hasil['text'])",'Simpan redaksi.py bersama dua berkas modul .mjs Redaksi-ID. Pastikan perintah node tersedia di PATH.'],
    cli:['node redaksi-cli.mjs --hold=BPJS,RM < contoh.txt','Jalankan dari folder SDK melalui Bash atau Command Prompt. Gunakan masukan standar untuk teks.']
  };
  function snippet(){
    const [code,tip]=examples[el('sdkLang').value];
    el('sdkExample').textContent=code;el('sdkTip').textContent=tip;
  }
  el('sdkLang').onchange=snippet;snippet();
  const sample='Kirim bukti ke uji@example.test untuk rekening 0000012345.',secret='Kode OTP: 000000';
  const draft=el('draftSample');
  function preview(){
    const text=draft.value,ref=el('target').value,scope=el('scope').value;
    const denied=!el('scopeSelectors').hidden&&ref!==scope;
    const data=selected==='wp'?screenText(text):accessPolicy.screen(text);
    const held=data.status==='blocked';
    const empty=!text.trim();
    el('toggleSecret').textContent=text===secret?'Contoh biasa':'Coba OTP';
    el('accessResult').classList.toggle('refused',!empty&&(denied||held));
    el('verdictTitle').textContent=empty?'Menunggu contoh':denied?'Izin ditolak':held?'Pesan ditahan':['local','sdk'].includes(selected)?'Hasil JSON':
      el('scopeSelectors').hidden?'Pratinjau hasil':'Izin sesuai · '+(ref==='gemini'?'Gemini':'OpenAI');
    el('verdictBody').textContent=selected==='sdk'&&!empty?JSON.stringify(data,null,2):empty?'Masukkan pesan fiktif.':denied?'Pilih izin yang sesuai dengan tujuan sebelum mengirim.':
      held?'Periksa rahasia akses, format, atau instruksi berisiko.':['local','sdk'].includes(selected)?JSON.stringify(data,null,2):data.text;
  }
  function show(key){
    selected=Object.hasOwn(platforms,key)?key:'tulis';
    const p=platforms[selected];
    for(const btn of document.querySelectorAll('[data-platform]'))btn.setAttribute('aria-pressed',String(btn.dataset.platform===selected));
    for(const [name,value] of Object.entries({channel:p.title,release:p.version,what:p.what,scopeHelp:p.hint,limitNote:p.limit}))
      el(name).textContent=value;
    el('how').replaceChildren(...p.steps.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
    el('getPackage').href=p.file+'?v='+el('getPackage').dataset.rev;
    el('getPackage').querySelector('span').textContent=p.download;
    el('specific').hidden=selected!=='wp';
    el('writeNow').hidden=selected!=='tulis';
    el('sdkHelp').hidden=selected!=='sdk';
    el('getPackage').classList.toggle('blue',selected!=='tulis');
    el('getPackage').classList.toggle('light',selected==='tulis');
    el('scopeSelectors').hidden=!['gateway','agent'].includes(selected);
    el('scenarioTitle').textContent=el('scopeSelectors').hidden?'Simulasi lokal':'Simulasi izin akses';
    preview();
  }
  for(const b of document.querySelectorAll('[data-platform]'))b.onclick=()=>{
    history.replaceState(null,'','#integrasi/'+b.dataset.platform);
    show(b.dataset.platform);
  };
  draft.value=sample;
  draft.oninput=el('scope').onchange=el('target').onchange=preview;
  el('toggleSecret').onclick=()=>{draft.value=draft.value===secret?sample:secret;preview();};
  function refresh(){
    const [route,key]=location.hash.slice(1).split('/');
    if(route==='integrasi')show(key);
  }
  window.addEventListener('hashchange',refresh);refresh();
})();
