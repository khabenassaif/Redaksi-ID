// Runs only when the user asks: a context menu click or the keyboard shortcut. Nothing is sent anywhere.
import {contextPrivacy} from './engine.mjs';

const menu={id:'samarkan',title:'Samarkan data pribadi',contexts:['selection']};
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>chrome.contextMenus.create(menu)));
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId===menu.id)open(tab,info.frameId??0,info.selectionText||'');});
chrome.commands.onCommand.addListener((name,tab)=>{if(name==='samarkan')open(tab);});

// Conversation memory: what the user copied or put into a page, per tab and site, so the same person keeps
// one token in the next message and a reply can be read with the originals. It lives in the browser's session
// memory, which is never written to disk and which page scripts cannot read. It is forgotten after 30 quiet
// minutes, when the tab closes, when the browser closes, or on request.
const ttl=contextPrivacy.memoryTtl,limit=200,shape=/^\[[A-Z]+_\d{1,4}\]$/;
const place=(tabId,origin)=>'memori:'+tabId+':'+origin;
const ofTab=tabId=>'memori:'+tabId+':';
async function recall(tabId,origin){
  const key=place(tabId,origin),memory=(await chrome.storage.session.get(key))[key];
  return memory&&Date.now()-memory.used<ttl?memory:null;
}
async function keep(tabId,origin,memory){
  const key=place(tabId,origin);
  await chrome.storage.session.set({[key]:memory});
  await chrome.alarms.create(key,{when:memory.used+ttl});
}
async function forget(tabId){
  const keys=Object.keys(await chrome.storage.session.get(null)).filter(k=>k.startsWith(ofTab(tabId)));
  await chrome.storage.session.remove(keys);
  await Promise.all(keys.map(k=>chrome.alarms.clear(k)));
}
chrome.alarms.onAlarm.addListener(async({name})=>{
  if(!name.startsWith('memori:'))return;
  const memory=(await chrome.storage.session.get(name))[name];
  if(memory&&Date.now()-memory.used<ttl)await chrome.alarms.create(name,{when:memory.used+ttl});
  else await chrome.storage.session.remove(name);
});
chrome.tabs.onRemoved.addListener(tabId=>{waiting.delete(tabId);forget(tabId);});
function pairs(list){
  if(!Array.isArray(list)||list.length>2*limit)return [];
  return list.filter(p=>Array.isArray(p)&&p.length>=2&&p.length<=3&&typeof p[0]==='string'&&shape.test(p[0])&&
    typeof p[1]==='string'&&p[1].trim().length>=3&&p[1].length<=200&&!/[\[\]\r\n]/.test(p[1])&&
    (p.length===2||p[2]==='perempuan'||p[2]==='laki-laki'));
}

async function open(tab,frameId,selected=''){
  if(!tab?.id)return;
  // The shortcut does not say which frame holds the selection, so every frame that may be read is asked.
  const target={tabId:tab.id,...(frameId===undefined?{allFrames:true}:{frameIds:[frameId]})};
  try{
    await chrome.scripting.executeScript({target,files:['page.js']});
    const frames=(await chrome.scripting.executeScript({target,func:()=>globalThis.redaksiBar?.read()})).filter(f=>f.result);
    // The shortcut belongs to the frame in use, not to an older selection elsewhere on the page.
    const here=frameId===undefined?frames.find(f=>f.result.focus==='here'):null;
    if(frameId===undefined&&!here&&frames.some(f=>f.result.focus==='inner'))throw Error('No readable frame');
    const best=here||frames.find(f=>f.result.text)||frames.find(f=>f.result.password)||frames.find(f=>f.frameId===0)||frames[0];
    if(!best)throw Error('No readable frame');
    const {text,password,origin}=best.result;
    selected=text;
    let result;
    if(password)result={status:'password',reason:'',parts:[]};
    else{
      const memory=typeof origin==='string'?await recall(tab.id,origin).catch(()=>null):null;
      // Using the memory keeps it for another 30 minutes.
      if(memory){memory.used=Date.now();await keep(tab.id,origin,memory);}
      result={...contextPrivacy.review(text,{memory:memory??{used:Date.now(),pairs:[]},hints:true}),remembered:memory?.pairs.length??0};
    }
    await chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[best.frameId]},func:(...args)=>globalThis.redaksiBar.show(...args),args:[text,result]});
  }catch{
    // Chrome's own pages, its store and the PDF viewer do not accept scripts. The popup works everywhere.
    await popup(tab.id,selected);
  }
}

// Text for the popup waits in memory for a minute, until the popup on the same tab asks for it, once.
const waiting=new Map();
async function popup(tabId,text){
  const mine={text};
  waiting.set(tabId,mine);
  setTimeout(()=>{if(waiting.get(tabId)===mine)waiting.delete(tabId);},60000);
  try{await chrome.action.openPopup();}
  catch{
    await chrome.action.setBadgeText({tabId,text:'!'});
    await chrome.action.setTitle({tabId,title:'Bilah tidak bisa tampil di halaman ini. Klik untuk menyamarkan di jendela Redaksi-ID.'});
  }
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return;
  const page=typeof sender.tab?.id==='number'&&typeof sender.origin==='string';
  const own=!sender.tab&&typeof sender.url==='string'&&sender.url.startsWith('chrome-extension://'+chrome.runtime.id+'/');
  if(message?.ask==='waiting'){
    const {tabId}=message;
    reply(waiting.get(tabId)??null);waiting.delete(tabId);
    chrome.action.setBadgeText({tabId,text:''});chrome.action.setTitle({tabId,title:'Redaksi-ID'});
    return;
  }
  // Only the bar's own script adds what the user copied or replaced, for its own tab and site.
  if(message?.ask==='ingat'&&page){
    const added=pairs(message.pairs);
    if(!added.length)return;
    (async()=>{
      const old=await recall(sender.tab.id,sender.origin),list=(old?.pairs??[]).filter(([t])=>!added.some(([u])=>u===t));
      await keep(sender.tab.id,sender.origin,{used:Date.now(),pairs:[...list,...added].slice(-limit)});
    })().catch(()=>{});
    return;
  }
  // The bar forgets its own tab; the popup names the tab it belongs to.
  if(message?.ask==='lupakan'&&(page||(own&&Number.isInteger(message.tabId)))){
    forget(page?sender.tab.id:message.tabId).then(()=>reply({ok:true}),()=>reply({ok:false}));
    return true;
  }
});
