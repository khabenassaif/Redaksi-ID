// Runs only when the user asks: a context menu click or the keyboard shortcut. Nothing is stored or sent.
import {contextPrivacy} from './engine.mjs';

const menu={id:'samarkan',title:'Samarkan data pribadi',contexts:['selection']};
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>chrome.contextMenus.create(menu)));
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId===menu.id)open(tab,info.frameId??0,info.selectionText||'');});
chrome.commands.onCommand.addListener((name,tab)=>{if(name==='samarkan')open(tab);});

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
    const {text,password}=best.result;
    selected=text;
    const result=password?{status:'password',reason:'',parts:[]}:contextPrivacy.review(text);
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
  if(sender.id!==chrome.runtime.id||message?.ask!=='waiting')return;
  const {tabId}=message;
  reply(waiting.get(tabId)??null);waiting.delete(tabId);
  chrome.action.setBadgeText({tabId,text:''});chrome.action.setTitle({tabId,title:'Redaksi-ID'});
});
