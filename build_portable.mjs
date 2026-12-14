import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {zipSync,unzipSync} from 'fflate';
const read=path=>readFileSync(path,'utf8').replace(/\r\n/g,'\n');
const sha=data=>createHash('sha256').update(data).digest('base64');
function pack(name,files){
  const items={};
  for(const [key,value] of Object.entries(files)){
    if(!/^[\w.-]+$/.test(key)||!value)throw Error('Invalid distribution entry');
    items[key]=[Buffer.from(value),{mtime:new Date(2026,0,1,0,0,0)}];
  }
  const data=zipSync(items,{level:9}),check=unzipSync(data);
  for(const [key,[value]] of Object.entries(items))if(!value.equals(Buffer.from(check[key])))throw Error(key);
  writeFileSync('dist/'+name+'.zip',data);
}
// Use the clean paths for the standalone HTML and the hashed paths on the web.
const page=read('dist/tulis.html').replace(/\?v=[a-f0-9]{12}(?=")/g,''),scripts=[...page.matchAll(/<script defer src="([\w.-]+)"><\/script>/g)].map(m=>m[1]);
const shared=scripts.slice(0,-2).map(f=>read('dist/'+f)).join('\n');
const engine=read('platform/engine.mjs');
if(engine!==shared+'\nexport {screenText,accessPolicy,contextPrivacy};\n'||scripts.slice(-2).join(',')!=='contoh.js,tulis.js')throw Error('Filter mismatch');
const js=shared+'\n'+scripts.slice(-2).map(f=>read('dist/'+f)).join('\n');
const css=read('dist/tulis.css').replace('url(jakarta.woff2)','url(data:font/woff2;base64,'+readFileSync('dist/jakarta.woff2').toString('base64')+')');
if(/<\/script/i.test(js)||/<\/style/i.test(css))throw Error('Unsafe inline resources');
// Hash only these exact resources. Keep the offline edition free of network references.
const offline=page.replace(/<script defer src="[^"]+"><\/script>/g,'')
 .replace('<link rel="stylesheet" href="tulis.css">',()=>'<style>'+css+'</style>')
 .replace("script-src 'self'; style-src 'self'; font-src 'self';","script-src 'sha256-"+sha(js)+"'; style-src 'sha256-"+sha(css)+"'; font-src data:;")
 .replace(/<a [^>]*data-web>[\s\S]*?<\/a>/g,'').replace('id="offline" hidden','id="offline"')
 .replace('</body>',()=>'<script>'+js+'</script></body>');
const license={'wilayah-LICENSE.txt':read('dist/wilayah-LICENSE.txt')};
pack('redaksi-portabel',{'Redaksi-ID.html':offline,'PETUNJUK.txt':read('portable/offline.txt'),'font-license.txt':read('dist/font-license.txt'),...license});
const api=shared+'\n'+read('platform/middleware.mjs').replace(/^import [^\n]+\n/,'');
const files=['README.md','redaksi.py','redaksi-cli.mjs','contoh.css','contoh.mjs','contoh.html','contoh.txt'];
pack('redaksi-sdk',{'redaksi.mjs':api,...Object.fromEntries(files.map(f=>[f,read('portable/'+f)])),...license});

// On return visits, prevent cached scripts from an older detector or UI
// from running alongside a new page. Identical files keep the same URL.
const revision=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,12);
const assetRev=file=>revision(readFileSync('dist/'+file));
const downloads=['id','extension','kit','portabel','sdk'].map(key=>assetRev('redaksi-'+key+'.zip'));
for(const path of ['dist/index.html','dist/tulis.html']){
  const source=read(path);
  const stamped=source.replace(/\b(src|href)="([\w.-]+\.(?:js|css|zip))(?:\?v=[a-f0-9]{12})?"/g,
      (_,attr,file)=>attr+'="'+file+'?v='+assetRev(file)+'"')
    .replace(/id="getPackage" data-rev="[a-f0-9]*"/,'id="getPackage" data-rev="'+revision(downloads.join(','))+'"');
  if(stamped!==source)writeFileSync(path,stamped);
}
