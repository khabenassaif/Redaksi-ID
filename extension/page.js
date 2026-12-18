// Runs in the page, isolated from its scripts, only after the user asks. Shows the bar next to the selected text.
globalThis.redaksiBar??=(()=>{
  const inputs=/^(?:text|search|url|tel)$/;
  let close=()=>{},last=null;

  // The selection: plain page text, a text field or a rich editor, also inside open shadow roots.
  function find(){
    let root=document,active=document.activeElement;
    while(active?.shadowRoot?.activeElement){root=active.shadowRoot;active=root.activeElement;}
    // Asked again while the bar is open: the same selection.
    if(last&&active?.localName==='redaksi-id-bar')return last;
    if(active?.tagName==='INPUT'&&active.type==='password')return {password:true,text:''};
    if(active?.tagName==='TEXTAREA'||(active?.tagName==='INPUT'&&inputs.test(active.type))){
      const start=active.selectionStart,end=active.selectionEnd;
      if(start!==end)return {root,field:active,start,end,text:active.value.slice(start,end),editable:!active.readOnly&&!active.disabled};
    }
    const selection=root.getSelection?.()??document.getSelection();
    if(!selection?.rangeCount||selection.isCollapsed)return {text:selection?.toString()||''};
    const range=selection.getRangeAt(0).cloneRange(),box=range.commonAncestorContainer;
    const editor=(box.nodeType===1?box:box.parentElement)?.closest('[contenteditable]');
    return {root,range,selection,editor,text:selection.toString(),editable:!!editor?.isContentEditable};
  }
  // The bar keeps the place read here, even if the page moves the selection before the bar opens.
  function read(){
    last=find();
    const focus=document.hasFocus()?/^I?FRAME$/.test(document.activeElement?.tagName)?'inner':'here':'';
    return {text:last.text,password:!!last.password,focus,origin:location.origin};
  }

  const css=`
    :host{color-scheme:light dark}
    *{box-sizing:border-box}
    .bar{--ink:#132747;--soft:#4c607b;--line:#c9d5e6;--back:#fff;--blue:#154ed7;--on:#fff;--chip:#e4edff;--chipink:#0f3fae;--warn:#784300;--warnback:#fff1d6;
      width:min(440px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;padding:14px 16px 16px;border:1px solid var(--line);border-radius:14px;background:var(--back);color:var(--ink);
      box-shadow:0 10px 30px rgb(10 25 60/.22);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:start}
    @media (prefers-color-scheme:dark){.bar{--ink:#e9effa;--soft:#aebcd2;--line:#46566f;--back:#1a2333;--blue:#8db2ff;--on:#0c1730;--chip:#2a3f6b;--chipink:#d5e3ff;--warn:#ffd591;--warnback:#4a3512;box-shadow:0 10px 30px rgb(0 0 0/.5)}}
    header{display:flex;align-items:center;gap:10px}
    h2{flex:1;margin:0;font-size:15px;font-weight:650;line-height:1.4}
    svg{flex:none;display:block}
    button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;border-radius:8px}
    button:focus-visible{outline:3px solid var(--blue);outline-offset:1px}
    .x{width:32px;height:32px;margin:-4px -6px -4px 0;display:grid;place-items:center}
    .x:hover{background:var(--chip)}
    .text{margin:6px -5px 0;padding:4px 5px;max-height:min(220px,38vh);overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.85}
    .text button{padding:0 1px;margin:0 -1px;border-radius:4px;white-space:pre-wrap;text-align:start;line-height:1.5}
    .text button:focus-visible{outline-width:2px;outline-offset:0}
    .text button:hover{box-shadow:inset 0 -2px var(--blue)}
    .text .hidden{padding:1px 6px;margin:0;background:var(--chip);color:var(--chipink);font-weight:600}
    .text .shown{background:var(--warnback);color:var(--warn)}
    .text .note{color:var(--soft);font-size:13px;padding:0 2px}
    .text.read{user-select:none;-webkit-user-select:none}
    .text.read span{padding:1px 4px;border-radius:4px;background:var(--warnback);color:var(--warn);font-weight:600}
    .forget{display:block;margin-top:10px;padding:4px 2px;color:var(--blue);font-size:13px;text-decoration:underline;text-underline-offset:2px}
    p{margin:8px 0 0;color:var(--soft);font-size:13px}
    .why{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--warnback);color:var(--warn);font-size:14px}
    .actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
    .actions button{min-height:38px;padding:7px 14px;border:1px solid var(--line);font-weight:600;font-size:14px}
    .actions .main{background:var(--blue);border-color:var(--blue);color:var(--on)}
    [hidden]{display:none!important}`;
  const reasons={
    secret:'Ada OTP, PIN, kata sandi, atau kunci akses. Hapus dulu bagian itu, lalu coba lagi.',
    long:'Teks ini lebih dari 8.192 karakter. Blok sebagian saja, lalu coba lagi.',
    format:'Bentuk teks ini belum bisa diperiksa, misalnya kode JSON. Blok kalimat biasa saja.'
  };
  const make=(tag,props={},...children)=>{const el=document.createElement(tag);Object.assign(el,props);el.append(...children);return el;};

  function show(text,result){
    close();
    const spot=last?.text===text?last:find(),same=spot.text===text;
    const host=document.createElement('redaksi-id-bar');
    // Inline !important keeps page styles such as "* {display:none!important}" away from the bar.
    for(const [name,value] of Object.entries({all:'initial',position:'fixed',display:'block',inset:'auto',margin:'0',padding:'0',border:'0',background:'transparent',overflow:'visible',width:'auto',height:'auto','max-width':'none','max-height':'none',opacity:'1',visibility:'visible','pointer-events':'auto','z-index':'2147483647'}))host.style.setProperty(name,value,'important');
    const shadow=host.attachShadow({mode:'closed'});
    const sheet=new CSSStyleSheet();sheet.replaceSync(css);shadow.adoptedStyleSheets=[sheet];

    // Words and tokens that can be switched between hidden and shown.
    const items=[];
    for(const part of result.parts){
      if(part.token)items.push({text:part.text,token:part.token,hidden:true,found:true,note:part.note||'',noteOn:!!part.note,gender:part.gender||''});
      else for(const piece of part.text.split(/([\p{L}\p{N}](?:[\p{L}\p{N}\p{M}@._’'+/-]*[\p{L}\p{N}\p{M}])?)/u))if(piece)items.push({text:piece,word:/^[\p{L}\p{N}]/u.test(piece),hidden:false});
    }
    // Words hidden by hand share one token when only spaces stand between them. Words hidden by hand earlier in
    // this conversation keep their token.
    const known=result.known||{taken:[],data:[]},kept=new Map(known.data);
    const runs=()=>{
      const out=[],names=new Map();
      for(let i=0;i<items.length;i++){
        const item=items[i];
        if(!item.hidden||item.found){out.push({from:i,to:i,text:item.hidden?item.token+(item.noteOn?' ('+item.note+')':''):item.text,item});continue;}
        let to=i;
        while(/^[ \t]+$/.test(items[to+1]?.text||'')&&items[to+2]?.hidden&&!items[to+2].found)to+=2;
        const original=items.slice(i,to+1).map(x=>x.text).join('');
        if(!names.has(original)){
          const again=[...kept].find(([value])=>value.toLowerCase()===original.toLowerCase())?.[1];
          if(again)names.set(original,again);
          else{let n=1;while(text.includes('[DATA_'+n+']')||known.taken.includes('[DATA_'+n+']')||[...names.values()].includes('[DATA_'+n+']'))n++;names.set(original,'[DATA_'+n+']');}
        }
        out.push({from:i,to,text:names.get(original),item,original});i=to;
      }
      return out;
    };
    const output=()=>runs().map(r=>r.text).join('');
    const hiddenCount=()=>runs().filter(r=>r.item.hidden).length;

    const title=make('h2',{id:'judul'}),preview=make('div',{className:'text'}),hint=make('p'),note=make('p');
    note.setAttribute('role','status');
    const copy=make('button',{type:'button',className:'main',textContent:'Salin versi samaran'});
    const replace=make('button',{type:'button',textContent:'Ganti di sini'});
    const shut=make('button',{type:'button',className:'x',title:'Tutup'});
    shut.setAttribute('aria-label','Tutup');
    const svg=(size,box,draw)=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({width:size[0],height:size[1],viewBox:box,'aria-hidden':'true'}))el.setAttribute(k,v);
      for(const [d,attrs] of draw){const p=document.createElementNS(el.namespaceURI,'path');p.setAttribute('d',d);for(const [k,v] of Object.entries(attrs))p.setAttribute(k,v);el.append(p);}return el;};
    shut.append(svg([14,14],'0 0 14 14',[['M2 2l10 10M12 2L2 12',{stroke:'currentColor','stroke-width':'2','stroke-linecap':'round',fill:'none'}]]));
    const mark=svg([20,22],'0 0 40 44',[['M20 1c6 3.6 12 5 19 6v12c0 11-8 19-19 24C9 38 1 30 1 19V7C8 6 14 4.6 20 1Z',{fill:'#1957f4'}],['M10 12h21l-3 5H7zm4 8h17l-3 5H11zm4 8h9l-3 5h-9z',{fill:'#fff'}]]);
    const actions=make('div',{className:'actions'},copy,replace);
    const forgetAll=make('button',{type:'button',className:'forget',textContent:'Lupakan data obrolan ini',hidden:!result.remembered});
    const bar=make('div',{className:'bar',lang:'id'},make('header',{},mark,title,shut));
    bar.setAttribute('role','dialog');bar.setAttribute('aria-labelledby','judul');

    const reading=result.status==='restore';
    const usable=result.status==='masked'||result.status==='unmatched';
    if(reading){
      // A reply made of tokens from this conversation, shown with the originals. Only here: the page never
      // gets them, and they cannot be selected; the button copies them.
      title.textContent='Versi asli untuk dibaca';
      preview.className='text read';preview.setAttribute('aria-label','Balasan dengan data asli');
      preview.replaceChildren(...result.parts.map(p=>p.original?make('span',{textContent:p.original,title:p.text}):document.createTextNode(p.text)));
      hint.textContent='Hanya tampil di bilah ini. Halaman ini tidak menerima data aslinya.';
      copy.textContent='Salin versi asli';replace.hidden=true;forgetAll.hidden=false;
      bar.append(preview,hint,actions,forgetAll,note);
    }else if(usable){
      preview.setAttribute('role','group');preview.setAttribute('aria-label','Hasil. Panah kiri dan kanan untuk berpindah kata, Enter untuk menyamarkan atau menampilkan.');
      bar.append(preview,hint,actions,forgetAll,note);
      draw();
    }else{
      const texts={empty:['Belum ada teks yang diblok','Blok teks di halaman ini, lalu tekan pintasan yang sama atau klik kanan dan pilih Samarkan data pribadi.'],
        password:['Kolom kata sandi tidak dibaca','Redaksi-ID tidak membaca atau mengubah isi kolom kata sandi.'],
        blocked:['Teks ini ditahan',reasons[result.reason]||reasons.format]}[result.status];
      title.textContent=texts[0];
      const why=make('div',{className:'why',textContent:texts[1]});why.setAttribute('role','status');
      bar.append(why);
    }
    function draw(focus=-1){
      const count=hiddenCount();
      title.textContent=count?count+' data disamarkan':'Tidak ada data yang dikenali';
      hint.textContent=(count?'Ada yang terlewat? Klik katanya untuk ikut disamarkan. Klik kode untuk menampilkan aslinya.':
        'Data tetap bisa luput dari pemeriksaan. Klik kata yang ingin Anda samarkan.')+
        (items.some(x=>x.found&&x.hidden&&x.noteOn)?' Keterangan dalam kurung membantu AI; klik untuk menghapusnya.':'');
      const top=preview.scrollTop;
      preview.replaceChildren(...runs().flatMap(({from,to,text:label,item})=>{
        if(!item.word&&!item.found)return [document.createTextNode(label)];
        const el=make('button',{type:'button',textContent:item.hidden&&item.found?item.token:label,tabIndex:-1,className:item.hidden?'hidden':item.found?'shown':''});
        el.dataset.from=from;el.dataset.to=to;
        el.setAttribute('aria-pressed',String(item.hidden));
        el.title=item.hidden?'Tampilkan lagi: '+items.slice(from,to+1).map(x=>x.text).join(''):'Samarkan';
        if(!(item.hidden&&item.found&&item.noteOn))return [el];
        // A hint for the AI, such as an age or a city, sent with the token. One click removes it.
        const hintEl=make('button',{type:'button',className:'note',textContent:'('+item.note+')',tabIndex:-1,title:'Hapus keterangan ini'});
        hintEl.dataset.from=from;hintEl.dataset.to=to;hintEl.dataset.note='1';
        return [el,document.createTextNode(' '),hintEl];
      }));
      const stops=[...preview.querySelectorAll('button')];
      const current=stops.find(b=>+b.dataset.from<=focus&&focus<=+b.dataset.to&&!b.dataset.note)||stops.find(b=>b.className==='hidden')||stops[0];
      if(current){current.tabIndex=0;if(focus>=0)current.focus();}
      preview.scrollTop=top;
      copy.hidden=!count;replace.hidden=!count||!same||!spot.editable;actions.hidden=!count;
      copy.textContent='Salin versi samaran';note.textContent='';note.hidden=true;
      place();
    }
    const say=message=>{note.hidden=false;note.textContent=message;place();};
    // Only real clicks and key presses count, not events made by a page script.
    const on=(el,fn)=>el.addEventListener('click',event=>{if(event.isTrusted)fn(event);});
    on(preview,event=>{
      const el=event.target.closest('button');if(!el)return;
      if(el.dataset.note){items[+el.dataset.from].noteOn=false;draw(+el.dataset.from);return;}
      const from=+el.dataset.from,to=+el.dataset.to,hide=!items[from].hidden;
      for(let i=from;i<=to;i++)if(items[i].word||items[i].found)items[i].hidden=hide;
      draw(from);
    });
    preview.addEventListener('keydown',event=>{
      const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];if(!step)return;
      const stops=[...preview.querySelectorAll('button')],next=stops[stops.indexOf(shadow.activeElement)+step];
      if(next){stops.forEach(b=>{b.tabIndex=-1;});next.tabIndex=0;next.focus();}
      event.preventDefault();
    });
    // What was sent is remembered for this conversation, so the next message and the reply use the same tokens.
    const remember=()=>{
      const list=runs().filter(r=>r.item.hidden).map(r=>r.item.found?[r.item.token,r.item.text.trim(),...(r.item.gender?[r.item.gender]:[])]:[r.text,r.original.trim()]);
      if(!list.length)return;
      try{chrome.runtime.sendMessage({ask:'ingat',pairs:list}).catch(()=>{});forgetAll.hidden=false;}catch{/* The extension was reloaded. */}
    };
    on(forgetAll,async()=>{
      let ok=false;
      try{ok=(await chrome.runtime.sendMessage({ask:'lupakan'}))?.ok===true;}catch{/* The extension was reloaded. */}
      if(ok){forgetAll.hidden=true;say('Data obrolan di tab ini sudah dilupakan. Penanda di balasan tidak bisa dibaca lagi.');(copy.hidden?shut:copy).focus();}
      else say('Belum bisa melupakan. Tutup tab ini untuk menghapusnya.');
    });
    on(copy,async()=>{
      const value=reading?result.parts.map(p=>p.original??p.text).join(''):output();let done=false;
      try{await navigator.clipboard.writeText(value);done=true;}
      catch{
        // Pages without HTTPS have no clipboard API.
        const put=event=>{event.clipboardData.setData('text/plain',value);event.preventDefault();event.stopImmediatePropagation();done=true;};
        window.addEventListener('copy',put,true);document.execCommand('copy');window.removeEventListener('copy',put,true);
      }
      if(done&&reading){copy.textContent='Tersalin';say('Versi asli ada di papan klip.');}
      else if(done){copy.textContent='Tersalin';remember();say('Versi samaran ada di papan klip. Periksa lagi sebelum mengirim.');}
      else say('Browser menolak menyalin. Blok hasilnya, lalu salin dengan Ctrl+C.');
    });
    let busy=false,stop=false;
    // Closing while words are being replaced stops the rest; the bar stays to say how far it got.
    const leave=back=>{if(busy)stop=true;else close(back);};
    on(replace,async()=>{
      if(busy)return;
      busy=true;stop=false;
      const value=output();
      let ok='partial';
      try{ok=await (spot.field?inField(spot,value):inEditor(spot,value,runs(),items,()=>stop||!host.isConnected));}
      catch{/* The page changed the field while it was being edited. */}
      finally{busy=false;}
      if(ok===true){remember();last=null;actions.hidden=true;preview.hidden=true;hint.hidden=true;title.textContent='Teks sudah diganti';say('Tekan Ctrl+Z di kolom itu untuk mengembalikannya. Ulangi jika baru sebagian yang kembali.');shut.focus();}
      else{
        say(ok==='partial'?'Penggantian tidak tuntas. Periksa kolom itu, tekan Ctrl+Z bila perlu, lalu pakai Salin versi samaran.':
        ok==='changed'?'Teks di halaman sudah berubah. Blok lagi, lalu ulangi.':'Kolom ini menolak diganti. Pakai Salin versi samaran.');
        // Back to the bar, unless the user went elsewhere.
        if(!stop)copy.focus();
      }
    });
    on(shut,()=>leave(true));
    host.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();leave(true);}});
    for(const type of ['keyup','keypress','input','mousedown','mouseup','click','pointerdown','pointerup'])host.addEventListener(type,event=>event.stopPropagation());

    function place(){
      if(!host.isConnected)return;
      const anchor=spot.field?.getBoundingClientRect()??spot.range?.getBoundingClientRect();
      const box=bar.getBoundingClientRect(),gap=8,w=innerWidth,h=innerHeight;
      let left=w-box.width-gap,top=gap;
      if(anchor&&(anchor.width||anchor.height)){
        left=anchor.left;top=anchor.bottom+gap;
        if(top+box.height>h-gap&&anchor.top-gap-box.height>=gap)top=anchor.top-gap-box.height;
      }
      host.style.setProperty('left',Math.max(gap,Math.min(left,w-box.width-gap))+'px','important');
      host.style.setProperty('top',Math.max(gap,Math.min(top,h-box.height-gap))+'px','important');
    }
    const outside=event=>{if(event.isTrusted&&!event.composedPath().includes(host))leave();};
    const follow=()=>requestAnimationFrame(place);
    close=back=>{
      close=()=>{};
      host.remove();
      removeEventListener('pointerdown',outside,true);removeEventListener('scroll',follow,true);removeEventListener('resize',follow);
      if(back)focusBack(spot);
    };
    shadow.append(bar);
    // Inside an open modal dialog everything else is inert, so the bar goes there too.
    const near=spot.field||spot.editor||spot.range?.commonAncestorContainer;
    ((near?.nodeType===1?near:near?.parentElement)?.closest('dialog[open]')||document.documentElement).append(host);
    host.popover='manual';host.showPopover();
    place();
    addEventListener('pointerdown',outside,true);addEventListener('scroll',follow,true);addEventListener('resize',follow);
    ((usable||reading)&&!copy.hidden?copy:shut).focus();
  }

  function focusBack(spot){
    if(spot.field?.isConnected){
      spot.field.focus();
      try{spot.field.setSelectionRange(spot.start,Math.min(spot.end,spot.field.value.length));}catch{/* The field changed its type. */}
    }
    else if(spot.range){spot.editor?.focus();spot.selection.removeAllRanges();spot.selection.addRange(spot.range);}
  }
  // Text goes in through the browser's own editing command: the page sees a normal edit and Ctrl+Z works.
  const insert=value=>document.execCommand('insertText',false,value);
  const tick=(ms=0)=>new Promise(done=>setTimeout(done,ms));
  // The page may refuse, shorten or undo an edit, also a moment later or by drawing a new field.
  // true: the content is as intended twice in a row. false: nothing changed.
  async function outcome(place,now,before,wanted){
    let seen,good=0;
    for(const ms of [60,90,90,90]){await tick(ms);seen=place.isConnected?now():null;good=seen===wanted?good+1:0;if(good===2)return true;}
    return seen===before?false:'partial';
  }
  async function inField({root,field,start,end,text},value){
    const before=field.value;
    if(!field.isConnected||before.slice(start,end)!==text)return 'changed';
    field.focus();field.setSelectionRange(start,end);
    if(root.activeElement!==field||field.value!==before||field.selectionStart!==start||field.selectionEnd!==end)return 'changed';
    insert(value);
    return outcome(field,()=>field.value,before,before.slice(0,start)+value+before.slice(end));
  }
  // Characters that a selection and the text nodes behind it may hold differently.
  const loose=/[\s\u200B\u2060\uFEFF]/;
  const plain=text=>text.replace(/[\u200B\u2060\uFEFF]/g,'').replace(/\s+/g,' ').trim();
  // The place of every character of the selected text in the text nodes. Breaks between blocks have no text node.
  function align(text,flat,from,to){
    const place=[];let at=from;
    for(let i=0;i<text.length;i++){
      if(loose.test(text[i]))continue;
      while(at<to&&flat[at]!==text[i]&&loose.test(flat[at]))at++;
      if(at>=to||flat[at]!==text[i])return null;
      place[i]=at++;
    }
    return place;
  }
  async function inEditor({root,editor,range,selection,text},value,runs,items,stopped){
    if(!editor.isConnected)return 'changed';
    const aim=r=>{selection.removeAllRanges();selection.addRange(r.cloneRange());};
    editor.focus();aim(range);
    const host=root.activeElement;
    if(selection.toString()!==text||!host?.contains(editor))return 'changed';
    // Positions count characters in the whole editor, because an editor may rebuild its nodes after every change.
    const read=()=>{
      const nodes=[],walk=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);let flat='';
      for(let node=walk.nextNode();node;node=walk.nextNode()){nodes.push([node,flat.length]);flat+=node.data;}
      return {nodes,flat};
    };
    const offset=(node,at)=>{const r=document.createRange();r.setStart(editor,0);r.setEnd(node,at);return r.toString().length;};
    // The edit goes to the browser's current selection, so that must still be the reviewed place.
    const aimed=(from,to)=>{
      if(stopped()||root.activeElement!==host||!selection.rangeCount)return false;
      const r=selection.getRangeAt(0);
      return editor.contains(r.startContainer)&&editor.contains(r.endContainer)&&offset(r.startContainer,r.startOffset)===from&&offset(r.endContainer,r.endOffset)===to;
    };
    const before=read().flat,from=offset(range.startContainer,range.startOffset),to=offset(range.endContainer,range.endOffset);
    const finish=wanted=>outcome(editor,()=>plain(read().flat),plain(before),plain(wanted));
    if(!text.includes('\n')&&!range.cloneContents().querySelector(':not(br,div,p,span),[style],[class]')){
      if(!aimed(from,to))return 'changed';
      insert(value);
      return finish(before.slice(0,from)+value+before.slice(to));
    }
    // Several paragraphs or formatted text: change only the hidden words, so paragraphs, bold text, links and lists stay.
    const places=align(text,before,from,to),spots=[];
    if(!places||items.map(x=>x.text).join('')!==text)return false;
    let end=0;const ends=items.map(x=>end+=x.text.length);
    for(const run of runs){
      if(!run.item.hidden)continue;
      const own=places.slice(ends[run.from]-items[run.from].text.length,ends[run.to]).filter(x=>x!==undefined);
      if(own.length)spots.push([own[0],own.at(-1)+1,run.text]);
    }
    let wanted=before,changed=false;
    // The last word first, so earlier positions stay valid.
    for(const [a,b,token] of spots.reverse()){
      const {nodes}=read(),stop=changed?'partial':'changed',same=()=>{const {flat}=read();return flat.slice(a,b)===before.slice(a,b)&&plain(flat)===plain(wanted);};
      if(!same())return stop;
      const point=(pos,last)=>{const [node,start]=nodes.findLast(([,n])=>last?n<pos:n<=pos);return [node,pos-start];};
      const r=document.createRange();r.setStart(...point(a));r.setEnd(...point(b,true));
      aim(r);
      // Editors such as ProseMirror read the new selection a moment later.
      await tick();
      if(!aimed(a,b)||!same())return stop;
      if(!insert(token))return changed?'partial':false;
      changed=true;wanted=wanted.slice(0,a)+token+wanted.slice(b);
      await tick();
    }
    return finish(wanted);
  }
  return {read,show};
})();
