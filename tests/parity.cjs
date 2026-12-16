// PHP plugin and browser engine must mask the same spans. Requires PHP CLI.
const fs=require('node:fs'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const files=['regions','policy','filter','benchmark','context-model','name-model','names','context','lab'];
const ctx=vm.createContext({});
vm.runInContext(files.map(s=>fs.readFileSync(__dirname+'/../dist/'+s+'.js','utf8')).join('\n'),ctx);
const lines=[...new Set(vm.runInContext(`[...standardCases(),...edgeCases(),...criticalCases(),...privacyLab.suites.context[1]()].map(r=>r[0])`,ctx)
  .concat(...['unlabeled','people'].map(s=>JSON.parse(fs.readFileSync(__dirname+'/'+s+'.json','utf8')).map(r=>r[0]))))];
const php=JSON.parse(execFileSync('php',[__dirname+'/parity.php'],{input:JSON.stringify(lines),maxBuffer:1<<26}));
// The browser relabels some numbers (RUJUKAN, PERANGKAT); compare the masked spans, not token names.
const spans=s=>s.replace(/\[[A-Z]+_\d+\]/g,'[*]');
let base=0,people=0;
lines.forEach((line,i)=>{
  const js=vm.runInContext('x=>[redact(x).masked,hybridRedact(x).masked]',ctx)(line);
  if(js[0]!==php[i][0]){base++;if(base<6)console.log('BASE  JS :',js[0],'\n      PHP:',php[i][0]);}
  if(spans(js[1])!==spans(php[i][1])){people++;if(people<6)console.log('PEOPLE JS :',js[1],'\n       PHP:',php[i][1]);}
});
console.log(`${lines.length} lines: ${base} base differences, ${people} name-pass differences`);
process.exit(base||people?1:0);
