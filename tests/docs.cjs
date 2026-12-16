// The plugin version and coverage claims must agree everywhere a reader sees them.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const version=read('plugin/redaksi-id/redaksi-id.php').match(/\* Version: ([0-9.]+)/)[1];
const places={
  'readme.txt Stable tag':read('plugin/redaksi-id/readme.txt').match(/Stable tag: ([0-9.]+)/)?.[1],
  'admin.php heading':read('plugin/redaksi-id/admin.php').match(/<small>([0-9.]+)<\/small>/)?.[1],
  'index.html download panel':read('dist/index.html').match(/Versi ([0-9.]+) · GPLv2\+/)?.[1],
  'en_US.po':read('plugin/redaksi-id/languages/redaksi-id-en_US.po').match(/Project-Id-Version: Redaksi-ID ([0-9.]+)/)?.[1]
};
for(const [where,found] of Object.entries(places))assert.equal(found,version,`${where} shows ${found}, plugin is ${version}`);
const page=read('dist/index.html');
// Claims that stopped being true in 0.3.0.
for(const stale of ['Data tanpa label bisa luput.','Nama, alamat, diagnosis, dan sejumlah nomor memerlukan label'])
  assert.ok(!page.includes(stale),'index.html still says: '+stale);
const days=read('plugin/redaksi-id/redaksi-id.php').match(/LOG_DAYS = (\d+);/)[1];
assert.ok(page.includes(`lebih tua dari ${days} hari`),'index.html FAQ does not state the '+days+'-day log retention');
assert.ok(read('plugin/redaksi-id/readme.txt').includes(`lebih tua dari ${days} hari`),'readme.txt does not state the retention');
console.log('Docs agree on version',version);
