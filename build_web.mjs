import {mkdirSync,copyFileSync} from 'node:fs';
mkdirSync('dist/vendor',{recursive:true});
for(const [from,to] of [
  ['fflate/esm/browser.js','office.mjs'],
  ['fflate/LICENSE','fflate-LICENSE.txt'],
  ['pdfjs-dist/LICENSE','pdfjs-LICENSE.txt'],
  ['pdfjs-dist/legacy/build/pdf.min.mjs','pdf.min.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs','pdf.worker.min.mjs']
]) copyFileSync('node_modules/'+from,'dist/vendor/'+to);

// Package the PDF standard fonts as one lazy module so connect-src stays disabled.
const fontPath='node_modules/pdfjs-dist/standard_fonts/';
const fonts={};
for(const name of readdirSync(fontPath).sort()){
  if(/^[A-Za-z-]+\.(pfb|ttf)$/.test(name))fonts[name]=readFileSync(fontPath+name).toString('base64');
  if(name.startsWith('LICENSE_'))copyFileSync(fontPath+name,'dist/vendor/'+name+'.txt');
}
if(!fonts['LiberationSans-Regular.ttf']||!fonts['FoxitSerif.pfb'])throw Error('Missing PDF fonts');
writeFileSync('dist/vendor/fonts.mjs','export default '+JSON.stringify(fonts)+';\n');

// Ensure the downloadable kit and the public simulator are running the same filter.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {unzipSync} from 'fflate';
const parts=['regions','policy','filter','guard','portable','context-model','name-model','names','context','risk','bridge','session'];
const engine=parts.map(p=>readFileSync('dist/'+p+'.js','utf8')).join('\n')+'\nexport {screenText,accessPolicy,contextPrivacy};\n';
const kit=unzipSync(readFileSync('dist/redaksi-kit.zip'));
const expectedFiles=['access.mjs','client.mjs','Dockerfile','engine.mjs','gateway.mjs','mcp.example.json','mcp.mjs',
  'middleware.mjs','package.json','provider.mjs','README.md','server.mjs','setup.mjs','smoke.mjs','wilayah-LICENSE.txt'];
if(JSON.stringify(Object.keys(kit).sort())!==JSON.stringify(expectedFiles.sort()))throw Error('Unexpected kit manifest');
for(const [key,data] of Object.entries(kit)){
  if(!/^[a-zA-Z0-9_.-]+$/.test(key)||/\.(grant|vault|key|pem)$/.test(key))throw Error('Unexpected file in kit');
  const expected=key==='engine.mjs'?Buffer.from(engine):readFileSync((key==='wilayah-LICENSE.txt'?'dist/':'platform/')+key);
  if(!expected.equals(Buffer.from(data)))throw Error('Rebuild redaksi-kit.zip with python build_platform.py: '+key);
}
writeFileSync('platform/engine.mjs',engine);
