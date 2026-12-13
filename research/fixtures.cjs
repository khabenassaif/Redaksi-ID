// Run the same JS code shipped to the static site, without a DOM or network.
const fs = require('node:fs'), vm=require('node:vm');
const ctx=vm.createContext({});
for(const file of ['regions','policy','filter','benchmark']){
  vm.runInContext(fs.readFileSync(__dirname+'/../dist/'+file+'.js','utf8'),ctx);
}
const more=JSON.parse(fs.readFileSync(0,'utf8'));
const data={utama:ctx.standardCases(),variasi:ctx.edgeCases(),transfer:more};
for(const rows of Object.values(data)){
  for(const row of rows){
    const result=ctx.redact(row[0]);
    const types=[...result.values.keys()].map(v=>v.slice(1,v.indexOf('_')));
    if(types.length>1)throw Error('Expected at most one match per sentence');
    row.push(types[0]||'NONE',result.masked);
  }
}
process.stdout.write(JSON.stringify(data));
