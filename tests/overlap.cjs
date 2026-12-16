// A plate match must never uncover data that another rule masks when the two are written side by side.
const fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(['regions','policy','filter','benchmark','context-model','name-model','names','context'].map(s=>fs.readFileSync(__dirname+'/../dist/'+s+'.js','utf8')).join('\n'),ctx);
// Which characters of the input are replaced by a token.
function covered(run,text){
  const out=ctx[run](text),on=new Uint8Array(text.length);
  let at=0;
  for(const part of out.masked.split(/(\[[A-Z]+_\d+\])/)){
    const value=out.values.get(part);
    if(value!==undefined)on.fill(1,at,at+value.length);
    at+=(value??part).length;
  }
  return on;
}
const read=set=>JSON.parse(fs.readFileSync(__dirname+'/'+set+'.json','utf8')).map(r=>r[0]);
const rows=[...ctx.standardCases(),...ctx.edgeCases(),...ctx.criticalCases()];
const data=[...new Set([...rows.filter(r=>r[1]).map(r=>r[2]),...ctx.criticalCases().map(r=>r[0]),...read('unlabeled'),...read('people')])];
const cues=['Nopol ','Plat nomor B ','Plat AB ','Mobil B ','Mobil Avanza putih D ','Nopol B 1234 ','Nopol B 1234 XYZ ','License plate B 12 '];
let checks=0,failed=0;
for(const run of ['redact','hybridRedact'])for(const item of data){
  // The name model also reads the word before a name, so require a match after a neutral word too.
  const alone=covered(run,item),after=covered(run,'Catatan '+item);
  for(const cue of cues){
    const text=cue+item,both=covered(run,text);
    checks++;
    if([...item].some((c,i)=>alone[i]&&after[8+i]&&!both[cue.length+i]&&/[a-z0-9]/i.test(c))&&failed++<5)
      console.log('FAIL',run,JSON.stringify(text),'=>',ctx[run](text).masked);
  }
}
console.log(`${checks-failed}/${checks} plate overlaps`);
process.exit(failed?1:0);
