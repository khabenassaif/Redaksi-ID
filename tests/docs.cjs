// The plugin version and coverage claims must agree everywhere a reader sees them.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const version=read('plugin/redaksi-id/redaksi-id.php').match(/\* Version: ([0-9.]+)/)[1];
const places={
  'readme.txt Stable tag':read('plugin/redaksi-id/readme.txt').match(/Stable tag: ([0-9.]+)/)?.[1],
  'index.html download panel':read('dist/index.html').match(/Versi ([0-9.]+) · GPLv2\+/)?.[1],
  'Plugin::VERSION (asset cache key)':read('plugin/redaksi-id/redaksi-id.php').match(/const VERSION = '([0-9.]+)'/)?.[1],
  'id_ID.po':read('plugin/redaksi-id/languages/redaksi-id-id_ID.po').match(/Project-Id-Version: Redaksi-ID ([0-9.]+)/)?.[1]
};
assert.ok(read('plugin/redaksi-id/admin.php').includes('<small><?php echo esc_html(Plugin::VERSION); ?></small>'),'admin heading must show Plugin::VERSION');
for(const [where,found] of Object.entries(places))assert.equal(found,version,`${where} shows ${found}, plugin is ${version}`);
const page=read('dist/index.html');
// Claims that stopped being true in 0.3.0.
for(const stale of ['Data tanpa label bisa luput.','Nama, alamat, diagnosis, dan sejumlah nomor memerlukan label'])
  assert.ok(!page.includes(stale),'index.html still says: '+stale);
const days=read('plugin/redaksi-id/redaksi-id.php').match(/LOG_DAYS = (\d+);/)[1];
assert.ok(page.includes(`lebih tua dari ${days} hari`),'index.html FAQ does not state the '+days+'-day log retention');
assert.ok(read('plugin/redaksi-id/readme.txt').includes(`older than ${days} days`),'readme.txt does not state the retention');
const wp=read('plugin/redaksi-id/redaksi-id.php').match(/Requires at least: ([0-9.]+)/)[1];
assert.equal(read('plugin/redaksi-id/readme.txt').match(/Requires at least: ([0-9.]+)/)?.[1],wp,'readme.txt minimum WordPress differs');
assert.ok(page.includes(`WordPress ${wp} ke atas`),'index.html does not state WordPress '+wp);
assert.ok(read('TEKNIS.md').includes(`WordPress ${wp}+`),'TEKNIS.md does not state WordPress '+wp);
// The number of data types and the web demo follow the policy (KUSTOM is the owner's own rules).
const types=JSON.parse(read('plugin/redaksi-id/Policy.php').match(/const TYPES = (\[.*\]);/)[1]).filter(t=>t!=='KUSTOM');
for(const [where,text] of [['admin.php',`recognizes ${types.length} data types`],['languages/redaksi-id-id_ID.po',`mengenali ${types.length} jenis data`],['readme.txt',`= ${types.length} types of data =`]])
  assert.ok(read('plugin/redaksi-id/'+where).includes(text),`${where} does not say: ${text}`);
assert.ok(page.includes(`Coba ${types.length} jenis data`),'index.html type count');
assert.ok(read('TEKNIS.md').includes(`${types.length} jenis token`),'TEKNIS.md type count');
for(const type of types)for(const file of ['dist/risk.js','dist/app.js'])assert.match(read(file),new RegExp('\\b'+type+':\\['),`${file} has no entry for ${type}`);
// Every 0.5.0 feature is documented for site owners.
const readme=read('plugin/redaksi-id/readme.txt');
for(const heading of ['= Live preview for visitors =','= Custom rules =','= For developers ='])assert.ok(readme.includes(heading),'readme.txt has no section '+heading);
for(const term of ['redaksi_id_redact(','redaksi-id/v1/redact','data-redaksi-preview'])assert.ok(readme.includes(term),'readme.txt does not mention '+term);
console.log('Docs agree on version',version);
