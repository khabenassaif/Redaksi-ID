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
    const best=frames.find(f=>f.result.text)||frames.find(f=>f.result.password)||frames.find(f=>f.frameId===0)||frames[0];
    if(!best)throw Error('No readable frame');
    const {text,password}=best.result;
    const result=password?{status:'password',reason:'',parts:[]}:contextPrivacy.review(text);
    await chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[best.frameId]},func:(...args)=>globalThis.redaksiBar.show(...args),args:[text,result]});
  }catch{
    // Chrome's own pages, its store and the PDF viewer do not accept scripts. The popup works everywhere.
    await popup(selected);
  }
}

// Text for the popup waits in memory until the popup asks for it, once.
let waiting=null;
async function popup(text){
  waiting={text};
  try{await chrome.action.openPopup();}
  catch{
    await chrome.action.setBadgeText({text:'!'});
    await chrome.action.setTitle({title:'Bilah tidak bisa tampil di halaman ini. Klik untuk menyamarkan di jendela Redaksi-ID.'});
  }
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||message!=='waiting')return;
  reply(waiting);waiting=null;
  chrome.action.setBadgeText({text:''});chrome.action.setTitle({title:'Redaksi-ID'});
});
