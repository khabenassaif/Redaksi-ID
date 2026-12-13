// Optional compatibility test. Run with the official @modelcontextprotocol/sdk 1.x installed.
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import assert from 'node:assert/strict';
const client=new Client({name:'Redaksi-ID-QA',version:'0.3.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[process.argv[2]],env:{}});
try{
  await client.connect(transport);
  const names=(await client.listTools()).tools.map(t=>t.name);
  assert.deepEqual(names,['redact_text']);
  const safe=await client.callTool({name:'redact_text',arguments:{text:'No. RM: 00-01-02'}});
  assert.equal(JSON.parse(safe.content[0].text).text,'No. RM: [RM_1]');
  const held=await client.callTool({name:'redact_text',arguments:{text:'PIN: 0000'}});
  assert.equal(held.isError,true);
  console.log('OK',client.getServerVersion(),names);
}finally{await client.close();}
