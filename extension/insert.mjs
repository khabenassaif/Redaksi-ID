// Serialized by chrome.scripting. Uses no closure, clipboard, key simulation or auto-submit.
export function insertReviewed(text){
  const chat=location.origin==='https://chatgpt.com';
  if(!chat&&location.origin!=='https://gemini.google.com')return 'wrong-site';
  if(typeof text!=='string'||!text.trim()||text.length>8192)return 'empty';
  const selector=chat?'#prompt-textarea[contenteditable="true"],textarea#prompt-textarea':
    'rich-textarea [contenteditable="true"],[contenteditable="true"].ql-editor[role="textbox"]';
  const fields=[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length&&!el.closest('[inert],[aria-hidden="true"]'));
  if(fields.length!==1)return 'unavailable';
  const field=fields[0],plain=field.tagName==='TEXTAREA';
  const value=()=>plain?field.value:field.textContent;
  if(field.disabled||field.readOnly||field.getAttribute('aria-disabled')==='true'||value().trim()||field.querySelector('img,video,audio,[contenteditable="false"]'))return 'occupied';
  field.focus();
  if(document.activeElement!==field)return 'unavailable';
  if(value().trim())return 'occupied';
  if(plain){
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,text);
    field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
  }else{
    // Let rich editors track changes through their native input pipeline.
    if(!document.execCommand('insertText',false,text))return 'unavailable';
  }
  return value().trim()?'inserted':'unavailable';
}
