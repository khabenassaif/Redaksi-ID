import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {accessPolicy} from '../platform/engine.mjs';
import {protect} from '../platform/middleware.mjs';
const lab=runInNewContext(readFileSync('dist/flow-lab.js','utf8')+';flowLab',{accessPolicy});
const summary=[];
for(const [mode,held] of [['normal',24],['health',48],['contact',96]]){
 const {rows,totals:t}=lab.run(mode);
 assert.equal(t.total,192);assert.equal(t.sensitive,168);
 assert.equal(t.blocked,held);assert.equal(t.correct,192);assert.equal(t.exposed,0);
 let attempts=0;
 for(const row of rows){
   const echo=protect(async value=>{
     assert(!row.expectedHold);assert.equal(value,row.output);attempts++;
     if(row.exposed){assert.equal(row.kind,'NAMA');assert(row.input.startsWith('Besok '));}
     if(row.kind&&!row.exposed)assert(!value.includes(row.value));
     return 'Diterima';
   },{hold:t.hold});
   const result=await echo(row.input);
   assert.equal(result.status==='blocked',row.expectedHold);
 }
 assert.equal(attempts,192-held);
 summary.push({policy:mode,messages:t.total,held,outputs:attempts,exact:t.correct,exposed:t.exposed});
}
console.log(JSON.stringify(summary));
