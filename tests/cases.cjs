// node tests/cases.cjs unlabeled|people — the browser engine uses redact() and hybridRedact().
const fs=require('node:fs'),vm=require('node:vm');
const set=process.argv[2]||'unlabeled';
const files=['regions','policy','filter','benchmark','context-model','name-model','names','context'];
const ctx=vm.createContext({});
vm.runInContext(files.map(s=>fs.readFileSync(__dirname+'/../dist/'+s+'.js','utf8')).join('\n'),ctx);
const run=vm.runInContext(set==='unlabeled'?'t=>redact(t)':'t=>hybridRedact(t)',ctx);
const cases=JSON.parse(fs.readFileSync(__dirname+'/'+set+'.json','utf8'));
let failed=0;
for(const [input,want] of cases){
  const out=run(input),got=out.masked;
  if(got!==want){failed++;console.log(`FAIL: ${input} => ${got} (harusnya ${want})`);continue;}
  for(const [token,value] of out.values)if(!input.includes(value)){failed++;console.log(`FAIL value ${token}: ${input}`);}
}
console.log(`${cases.length-failed}/${cases.length} JS ${set}`);
process.exit(failed?1:0);
