// Model and destination come only from the server operator. No URL or headers from clients.
export function provider(ref,key,model,send=fetch){
  if(!['gemini','openai'].includes(ref)||typeof key!=='string'||!/^[\x21-\x7e]{16,512}$/.test(key)||!model||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(model))throw Error('Configuration');
  const google=ref==='gemini';
  const url=google?'https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent':'https://api.openai.com/v1/chat/completions';
  return async text=>{
    if(text.includes(key))throw Error('Sensitive value');
    const headers={'content-type':'application/json',...(google?{'x-goog-api-key':key}:{authorization:'Bearer '+key})};
    const body=google?{contents:[{role:'user',parts:[{text}]}],generationConfig:{maxOutputTokens:1024}}:
      {model,messages:[{role:'user',content:text}],stream:false,max_completion_tokens:1024};
    const r=await send(url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)});
    if(r.status!==200||!/^application\/json\b/i.test(r.headers.get('content-type')||''))throw Error('Provider');
    const chunks=[];
    let size=0;
    for await(const part of r.body){
      if((size+=part.length)>262144)throw Error('Size');
      chunks.push(part);
    }
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
    if(data.error)throw Error('Provider');
    let value;
    if(google){
      const c=data.candidates?.[0],parts=c?.content?.parts;
      if(data.candidates?.length!==1||c.finishReason!=='STOP'||c.content?.role!=='model'||!Array.isArray(parts)||parts.length!==1||parts[0].thought||parts[0].functionCall||parts[0].executableCode)throw Error('Response');
      value=parts[0].text;
    }else{
      const choice=data.choices?.[0],m=choice?.message;
      if(data.choices?.length!==1||choice.finish_reason!=='stop'||m?.role!=='assistant'||m.tool_calls||m.function_call||m.refusal)throw Error('Response');
      value=m.content;
    }
    if(typeof value!=='string'||value.includes(key))throw Error('Response');
    return value;
  };
}
