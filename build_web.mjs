import {mkdirSync,copyFileSync} from 'node:fs';
mkdirSync('dist/vendor',{recursive:true});
for(const [from,to] of [
  ['fflate/esm/browser.js','office.mjs'],
  ['fflate/LICENSE','fflate-LICENSE.txt'],
  ['pdfjs-dist/LICENSE','pdfjs-LICENSE.txt'],
  ['pdfjs-dist/legacy/build/pdf.min.mjs','pdf.min.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs','pdf.worker.min.mjs']
]) copyFileSync('node_modules/'+from,'dist/vendor/'+to);
