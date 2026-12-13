"""Render the Indonesian lab report and the workflow illustration from recorded results."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase.pdfmetrics import stringWidth
from xml.sax.saxutils import escape
import json
root=Path(__file__).resolve().parents[1]
def load(key):return json.loads((root/f'research/results/{key}.json').read_text())
t=load('metrics')['tests'];lat=load('latency');before=load('before');after=load('after');edge=load('edge')
W,H=A4
c=Canvas(str(root/'dist/laporan-redaksi-id.pdf'),pagesize=A4,invariant=1)
c.setTitle('Redaksi-ID | Alur sistem dan evaluasi lokal v0.1.1')
c.setAuthor('Redaksi-ID')
ink='#132642';muted='#405976';blue='#154AD5';pale='#EBF2FF';line='#D4E1F1';white='#FFFFFF';amber='#934609'
def box(x,y,w,h,fill,stroke=None,r=0):
 c.setFillColor(HexColor(fill));c.setStrokeColor(HexColor(stroke or fill));c.setLineWidth(.8)
 c.roundRect(x,H-y-h,w,h,r,stroke=int(bool(stroke)),fill=1)
def txt(x,y,s,size=10,b=False,col=ink,align='left',width=None):
 f='Helvetica-Bold' if b else 'Helvetica'
 if width:assert stringWidth(str(s),f,size)<=width,(s,width)
 c.setFont(f,size);c.setFillColor(HexColor(col))
 {'left':c.drawString,'right':c.drawRightString,'center':c.drawCentredString}[align](x,H-y,str(s))
def para(y,s,x=43,w=509,size=11,leading=16,col=muted):
 for a in simpleSplit(s,'Helvetica',size,w):
  txt(x,y,a,size,False,col);y+=leading
 return y
def section(y,title):txt(43,y,title,14,True)
def page(n,g,title,sub):
 box(42,32,20,20,blue,r=5);txt(52,46,'R',12,True,white,'center')
 txt(70,46,'Redaksi-ID',12,True);txt(552,46,'v0.1.1    /    13 DESEMBER 2026',9,True,muted,'right')
 box(42,65,510,1,line)
 txt(43,91,g.upper(),9,True,blue)
 txt(42,122,title,24,True,width=515)
 assert para(146,sub)<=181
 box(42,788,510,1,line);txt(43,808,'Redaksi-ID    /    Laboratorium WordPress    /    Data sintetis',9,False,muted)
 txt(552,808,f'{n:02}   /   05',9,True,blue,'right')
def table(y,labels,rows,widths,h=29,size=10):
 for j,row in enumerate([labels]+rows):
  box(42,y,510,h,ink if not j else (pale if j%2 else '#F7F9FC'))
  x=42
  for k,(v,w) in enumerate(zip(row,widths)):
   txt(x+8,y+h*.64,v,size,not j or not k,white if not j else ink,width=w-12);x+=w
  y+=h
 return y
def note(y,title,text,height=78):
 box(42,y,510,height,pale,r=9);txt(56,y+21,title,11.5,True,blue)
 assert para(y+40,text,56,480,10.5,14)<=y+height+5
def fmt(n):return str(n).replace('.',',')
def pct(n):return fmt(n).replace(',0§','§')+'%'
def arr(n):return [f'{v:.2f}'.replace('.',',')+'%' for v in n]
page(1,'Rancangan penelitian  /  Bab III','Metode pengujian Redaksi-ID','Evaluasi ini mengukur pengenalan lima jenis data, ketepatan pemulihan token, perlindungan jalur keluar, dan tambahan waktu pada instalasi lokal.')
section(194,'Pertanyaan penelitian')
para(215,'Seberapa tepat filter berbasis aturan mengenali jenis data dalam satu kalimat jika dibandingkan dengan regresi logistik? Apakah nilai asli yang dikenali masih muncul di isi permintaan atau log saat mode Redaksi aktif?')
section(286,'Pemisahan data')
table(302,['Kumpulan','Kalimat','Fungsi dalam eksperimen'],[
 ['Latih ML','1.800','300 per kelas, termasuk kelas tanpa data sasaran'],
 ['Utama','1.000','160 per jenis data dan 200 negatif sesuai PRD'],
 ['Variasi','20','15 positif dan 5 negatif untuk pengembangan aturan'],
 ['Transfer','360','60 per kelas dengan templat dan format lain']],[112,73,325])
para(469,'Data sintetis dibuat dengan seed 731 untuk pelatihan dan 732 untuk transfer. Skrip memeriksa irisan kalimat dan nilai sasaran antara data latih dan ketiga set evaluasi. Tidak ada irisan persis. Pola antarset tetap bisa serupa.')
section(541,'Prosedur yang dapat diulang')
for j,(title,body) in enumerate([
 ('Siapkan contoh.','Gunakan label NIK, HP, EMAIL, NPWP, KARTU, dan NONE. Satu kalimat memiliki paling banyak satu rentang sasaran.'),
 ('Latih satu model.','Ekstrak TF-IDF karakter 2–5 gram pada data latih saja. Gunakan regresi logistik, C = 4, solver lbfgs dan scikit-learn 1.8.0.'),
 ('Bandingkan keluaran.','Nilai label kalimat dengan metrik mikro atas lima kelas sasaran. Periksa juga rentang penggantian dan pemulihan pada filter.'),
 ('Uji kontrol.','Gunakan WordPress 7.2, PHP 8.4.27, SQLite dan respons tiruan. Pisahkan pengujian koneksi pada Nginx dari uji plugin.')]):
 y=568+j*50;txt(43,y,title,10.2,True,blue);para(y,body,171,378,10.3,14)
c.showPage()
page(2,'Desain sistem  /  Bab III','Aliran satu permintaan AI','Batas sistem dimulai saat plugin AI memakai WordPress HTTP API. Panggilan langsung dari browser atau SDK yang melewati API ini tidak dapat diperiksa.')
# Use identical geometry for the printable diagram and the browser SVG.
svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="32 165 532 539" role="img"><title>Alur penyaringan Redaksi-ID</title><rect x="32" y="165" width="532" height="539" fill="white"/>']
def stroke(points,color=muted,width=1.2,fill=None):
 c.setStrokeColor(HexColor(color));c.setLineWidth(width)
 p=c.beginPath();p.moveTo(points[0][0],H-points[0][1])
 for x,y in points[1:]:p.lineTo(x,H-y)
 if fill:p.close();c.setFillColor(HexColor(fill))
 c.drawPath(p,fill=int(bool(fill)),stroke=1)
 svg.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in points)+f'" fill="{fill or "none"}" stroke="{color}" stroke-width="{width}"/>')
def label(x,y,s,sz=10,color=ink,b=True):
 txt(x,y,s,sz,b,color,'center')
 svg.append(f'<text x="{x}" y="{y}" text-anchor="middle" font-family="Arial, sans-serif" font-size="{sz}" font-weight="{700 if b else 400}" fill="{color}">{escape(s)}</text>')
def arrow(x,y,u,v,caption=None):
 stroke([(x,y),(u,v)])
 dx=0 if x==u else (1 if u>x else -1);dy=0 if y==v else (1 if v>y else -1)
 stroke([(u,v),(u-5*dx+2.2*dy,v-5*dy+2.2*dx),(u-5*dx-2.2*dy,v-5*dy-2.2*dx),(u,v)],muted,1,muted)
 if caption:label((x+u)/2+(13 if dy else 0),(y+v)/2+(-5 if dx else 3),caption,8,blue)
def node(x,y,w,lines,style='normal',h=40):
 bg,fg,bd={'normal':(pale,ink,'#B5CBF2'),'main':(blue,white,blue),'stop':('#FFF3DF',amber,'#E8C08C'),'neutral':('#F5F8FC',muted,line)}[style]
 box(x-w/2,y-h/2,w,h,bg,bd,7)
 svg.append(f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" fill="{bg}" stroke="{bd}" rx="7"/>')
 for i,s in enumerate(lines):label(x,y+3+12*(i-(len(lines)-1)/2),s,9.8 if i==0 else 9.3,fg,i==0)
def choice(y,a,b):
 stroke([(186,y-27),(281,y),(186,y+27),(91,y),(186,y-27)],blue,1,white)
 label(186,y-2,a,9.7,blue);label(186,y+10,b,9.7,blue)
node(186,193,252,['Plugin AI di WordPress','http_request_args'],'main')
arrow(186,213,186,228)
choice(255,'Host','terdaftar?');arrow(281,255,357,255,'Tidak');node(455,255,194,['Di luar cakupan','Permintaan tidak diubah'],'neutral')
arrow(186,282,186,303,'Ya')
choice(330,'HTTPS dan','header valid?');arrow(281,330,357,330,'Tidak');node(455,330,194,['Hentikan pengiriman','Catat peristiwa transport'],'stop')
arrow(186,357,186,377,'Ya');node(186,397,252,['Verifikasi sertifikat dan saring isi','Hapus cookie dan matikan pengalihan'])
arrow(186,417,186,436);choice(463,'Mode','Redaksi?')
arrow(281,463,357,463,'Tidak');node(455,463,194,['Monitor','Isi asli tetap diteruskan'],'stop')
arrow(186,490,186,509,'Ya')
node(186,529,252,['Ganti temuan dengan token','Jika pemeriksaan gagal, hentikan'])
arrow(186,549,186,573,'Lolos');node(186,593,252,['Layanan AI melalui HTTPS','Catat metadata permintaan'],'main')
stroke([(455,483),(455,593)]);arrow(455,593,312,593)
arrow(186,613,186,636)
node(186,658,252,['Balasan utuh diterima','Pulihkan token yang sama bila ada'],h=44)
arrow(312,658,357,658)
node(455,658,194,['Kirim balasan ke plugin','Buang peta dari memori'],h=44)
svg.append('</svg>')
(root/'research/results/alur-v011.svg').write_text('\n'.join(svg))
note(697,'Batas privasi','Log berisi waktu, host, mode, peristiwa, jenis dan jumlah temuan. Peta hanya dibuat untuk permintaan blocking dengan temuan pada mode Redaksi tanpa streaming.',77)
c.showPage()
page(3,'Hasil dan pembahasan  /  Bab IV','Aturan dan machine learning','Kedua metode memprediksi label kalimat yang sama. Model hanya mengklasifikasikan kalimat. Pemilihan rentang, penyamaran, dan pemulihan tetap dilakukan oleh filter.')
rows=[]
for k,n in [('utama','Utama'),('variasi','Variasi'),('transfer','Transfer')]:
 for key,label in [('rule','Aturan'),('ml','ML')]:
  s=t[k][key]
  rows.append([n,label,f"{s['correct']} / {t[k]['n']}",*arr(s['micro'])])
table(185,['Korpus','Metode','Sesuai','Presisi','Recall','F1 mikro'],rows,[92,76,94,82,77,89],27)
para(397,'Presisi = TP / (TP + FP). Recall = TP / (TP + FN). F1 = 2TP / (2TP + FP + FN). Perhitungan mikro menjumlahkan TP, FP dan FN dari lima jenis data. Kolom sesuai mencakup kelas NONE. Salah jenis menambah satu FP dan satu FN.',size=10.5,leading=15)
section(470,'Apa yang berubah pada data berbeda?')
para(492,'Pada korpus utama, filter mencapai target presisi 90% dan recall 95% untuk setiap NIK, HP, serta email. Angka sempurna ini hanya berlaku pada korpus buatan dengan pola berulang. Pada uji transfer, recall HP turun ke 80% karena 12 nomor dengan pemisah garis miring luput.')
para(563,'Perbaikan pada format HP, NIK, NPWP dan kartu menaikkan hasil korpus variasi dari 13 menjadi 18 kalimat sesuai. Dua nomor referensi masih dianggap NPWP. Korpus ini dipakai saat memperbaiki aturan sehingga tidak tepat dijadikan bukti generalisasi.')
note(634,'Implikasi untuk produk','Pertahankan filter aturan sebagai penyaring utama. Model pembanding salah mengelompokkan 47 dari 60 nomor HP sebagai NPWP pada korpus transfer. Pengujian model lanjutan perlu variasi data latih yang lebih luas dan set uji baru.',96)
para(752,'Hasil PHP dan JavaScript cocok untuk 1.380 kalimat. Semua nilai yang diuji bersifat sintetis.',size=10)
c.showPage()
page(4,'Analisis kesalahan  /  Bab IV','Matriks kebingungan','Korpus transfer memuat 360 kalimat. Baris menunjukkan label acuan dan kolom menunjukkan prediksi. NONE berarti kalimat tanpa jenis data sasaran.')
for off,key,name in [(191,'rule','Filter berbasis aturan'),(459,'ml','Regresi logistik')]:
 section(off,name)
 labs=['NIK','HP','EMAIL','NPWP','KARTU','NONE']
 table(off+14,['Acuan']+labs,[[l]+list(map(str,row)) for l,row in zip(labs,t['transfer'][key]['matrix'])],[86,67,64,74,74,74,71],25)
 txt(43,off+211,'F1 mikro   '+arr(t['transfer'][key]['micro'])[2]+'       /       F1 makro   '+arr(t['transfer'][key]['macro'])[2],10.5,True,blue)
para(707,'Catatan pembacaan. Sepuluh nomor inventaris salah ditandai sebagai NPWP oleh filter. Pada model pembanding, sembilan kalimat negatif juga salah diberi label NPWP. Perluasan pola harus mempertimbangkan risiko menutupi data yang sebenarnya aman.',size=10.5,leading=15)
c.showPage()
page(5,'Validasi dan tindak lanjut  /  Bab IV–V','Kontrol keamanan dan batas uji','Uji lokal mengukur perilaku tertentu dengan data sintetis. Konfigurasi situs produksi, kesiapan seluruh plugin, dan kepatuhan hukum masih perlu penilaian terpisah.')
table(180,['Pengujian','Hasil lokal'],[
 ['Kontrol plugin',f"{sum(before['checks'].values())}/28 sebelum penguatan dan {sum(after['checks'].values())}/28 sesudahnya"],
 ['Catatan WordPress',f"{lat['private_matches']} penanda uji ditemukan dalam {lat['log_rows']} baris pengukuran waktu"],
 ['Pemulihan JSON','2.000 struktur bertingkat lolos lima pemeriksaan per kasus'],
 ['Tambahan waktu p95',fmt(lat['p95_delta_ms'])+' ms dari 500 pasangan dengan dan tanpa filter'],
 ['Kompatibilitas','AI Engine 4.0.1 dan AI Puffer 2.5.39 dengan respons tiruan'],
 ['Pembatasan lokal','5 permintaan diterima, 2 dibatasi dengan HTTP 429'],
 ['Cookie tiruan','Secure, HttpOnly dan SameSite=Lax pada dua cookie'],
 ['TLS lokal','TLS 1.3 berhasil. CA asing dan nama host keliru ditolak']],[157,353],25,10)
section(434,'Cara mengartikan hasil')
para(455,'WordPress lokal memakai 20 pasangan pemanasan dan 500 pasangan terukur dengan urutan bergantian. Persentil ke-95 dihitung dari selisih waktu setiap pasangan. Nilai ini belum memverifikasi batas 50 ms pada hosting workshop.',size=10.6,leading=15)
para(516,'Uji Nginx memakai endpoint kosong di loopback. Tidak ada percobaan kata sandi, akun produksi atau penyadapan. Hasil ini menguji pembatasan per alamat, atribut cookie dan pemeriksaan sertifikat pada lingkungan tiruan. Audit pasif Burp Suite belum dilakukan.',size=10.6,leading=15)
note(580,'Pekerjaan lanjutan','Uji hosting workshop, periksa cookie sesi dan kebijakan akun pada staging, serta lakukan audit pasif berizin. Ukur SUS pada 5–8 admin dengan sasaran awal 68. Verifikasi rujukan peraturan sebelum membuat klaim hukum.',92)
txt(43,697,'Rujukan teknis dan bukti pengujian',11,True)
for i,(title,url) in enumerate([('WordPress Developer Resources · WP_Http::request','https://developer.wordpress.org/reference/classes/wp_http/request/'),('OWASP · Session Management Cheat Sheet','https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html'),('NGINX · Pembatasan permintaan','https://nginx.org/en/docs/http/ngx_http_limit_req_module.html'),('NGINX · Atribut cookie proksi','https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_cookie_flags'),('Redaksi-ID · Skrip dan hasil pengukuran','https://github.com/khabenassaif/Redaksi-ID/tree/main/research')]):
 x=43+(i%2)*262;y=717+(i//2)*18
 txt(x,y,title,8.8,False,blue);c.linkURL(url,(x,H-y-2,x+246,H-y+10))
c.showPage();c.save()
