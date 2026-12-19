/* Quillo – paste options (like Word's "Paste Options"):
   text copied from WPS / Word / web pages is pasted to MATCH the document's formatting by default
   (or keeps its own formatting when the document is still empty). A small box appears at once so you can switch to
   "Keep source formatting" or "Text only". */
(function(){
const $=s=>document.querySelector(s);
const PLACEHOLDER='Start typing, or open a document…';
const hasText=()=>{const t=ed.innerText.replace(/\s+/g,' ').trim();return t.length>0&&t!==PLACEHOLDER&&t!=='Start typing, or open a .docx file…'};
let st=null,hideT=null;
const css=document.createElement('style');css.textContent=`
#pasteopt{position:fixed;z-index:48;display:none;background:#2f3135;color:#fff;border-radius:16px;padding:8px;box-shadow:0 10px 30px #0009;font:12px system-ui,sans-serif;max-width:calc(100vw - 16px)}
#pasteopt.on{display:block;animation:tpop .14s ease-out}
#pasteopt .t{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 6px 6px;font-weight:700;opacity:.9}
#pasteopt .t i{font-style:normal;cursor:pointer;padding:0 6px;font-size:16px;opacity:.8}
#pasteopt .row{display:flex;gap:6px}
#pasteopt button{background:#3d424b;color:#fff;border:1.5px solid transparent;border-radius:10px;padding:8px 10px;font:600 12px system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:92px}
#pasteopt button small{font-weight:400;opacity:.75;font-size:10.5px}
#pasteopt button.cur{border-color:#5aa2ff;background:#2b4a7a}
@keyframes tpop{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}`;
document.head.appendChild(css);
const box=document.createElement('div');box.id='pasteopt';
box.innerHTML='<div class="t"><span>Paste options</span><i title="Close">✕</i></div><div class="row"><button data-m="keep">Keep source<small>formatting</small></button><button data-m="match">Match document<small>formatting</small></button><button data-m="text">Text only<small>no formatting</small></button></div>';
document.body.appendChild(box);
box.addEventListener('mousedown',e=>e.preventDefault());

/* ---------- clean HTML copied from Word / WPS / Google Docs / web ---------- */
const ALLOW=new Set('p div span b strong i em u s strike sub sup br a ul ol li table tbody thead tr td th h1 h2 h3 h4 h5 h6 img blockquote font mark'.split(' '));
const KEEP=new Set('font-family font-size font-weight font-style text-decoration text-decoration-line color background-color text-align text-indent line-height margin-left margin-right margin-top margin-bottom vertical-align width border border-top border-bottom border-left border-right border-collapse border-color border-style border-width padding'.split(' '));
const BLOCK=/^(p|div|li|h[1-6]|blockquote)$/;
const unwrap=el=>{const p=el.parentNode;if(!p)return;while(el.firstChild)p.insertBefore(el.firstChild,el);p.removeChild(el)};
function cleanHTML(html){
 const doc=new DOMParser().parseFromString(html,'text/html');
 doc.querySelectorAll('script,style,meta,link,title,head,xml,object,iframe,svg,noscript').forEach(e=>e.remove());
 [...doc.querySelectorAll('*')].filter(e=>/^o:|^w:|^v:/i.test(e.tagName)).forEach(e=>e.remove());
 const cw=doc.createTreeWalker(doc.body,NodeFilter.SHOW_COMMENT),cs=[];let c;while(c=cw.nextNode())cs.push(c);cs.forEach(x=>x.remove());
 const FS=[7.5,10,12,13.5,18,24,36];
 (function walk(el){[...el.children].forEach(ch=>{walk(ch);let tag=ch.tagName.toLowerCase();
   if(tag==='img'){const s=ch.getAttribute('src')||'';if(!/^data:image/.test(s)){ch.remove();return}}
   if(tag==='b'&&/font-weight:\s*normal/i.test(ch.getAttribute('style')||'')){unwrap(ch);return}
   if(!ALLOW.has(tag)){unwrap(ch);return}
   if(tag==='font'){const sp=doc.createElement('span'),s=[];if(ch.getAttribute('face'))s.push('font-family:'+ch.getAttribute('face'));if(ch.getAttribute('color'))s.push('color:'+ch.getAttribute('color'));
    const z=+ch.getAttribute('size');if(z>=1&&z<=7)s.push('font-size:'+FS[z-1]+'pt');if(s.length)sp.setAttribute('style',s.join(';'));while(ch.firstChild)sp.appendChild(ch.firstChild);ch.replaceWith(sp);ch=sp;tag='span'}
   /* style attribute: keep only real formatting, map Word spacing (margins) to Quillo's paragraph spacing */
   const raw=ch.getAttribute('style')||'',out={};
   raw.split(';').forEach(d=>{const i=d.indexOf(':');if(i<0)return;const k=d.slice(0,i).trim().toLowerCase(),v=d.slice(i+1).trim();if(!v||k.startsWith('mso-')||!KEEP.has(k))return;out[k]=v});
   const al=ch.getAttribute('align');if(al&&!out['text-align'])out['text-align']=al;
   if(BLOCK.test(tag)){if(out['margin-top']){out['padding-top']=out['margin-top'];delete out['margin-top']}if(out['margin-bottom']){out['padding-bottom']=out['margin-bottom'];delete out['margin-bottom']}}
   else{delete out['margin-top'];delete out['margin-bottom'];delete out['margin-left'];delete out['margin-right'];delete out['text-indent'];delete out['text-align']}
   if(tag==='span'||tag==='a'||tag==='b'||tag==='i'||tag==='u'){delete out['width'];delete out['padding-top'];delete out['padding-bottom']}
   if(!/^(td|th|table)$/.test(tag)){delete out['width'];Object.keys(out).filter(k=>k.startsWith('border')).forEach(k=>delete out[k])}
   if(out['font-family'])out['font-family']=out['font-family'].replace(/"/g,"'");
   if(out['vertical-align']&&!/^(sub|super)$/.test(out['vertical-align']))delete out['vertical-align'];
   if(/%$/.test(out['line-height']||'')){const m=parseFloat(out['line-height'])/100,fam=(out['font-family']||(ch.querySelector('[style*="font-family"]')&&ch.querySelector('[style*="font-family"]').style.fontFamily)||getComputedStyle(ed).fontFamily);out['line-height']=String(+(m*lhFactor(fam)).toFixed(4))}
   [...ch.attributes].map(a=>a.name).forEach(n=>{if(!(n==='href'&&tag==='a')&&!(tag==='img'&&/^(src|width|height)$/.test(n))&&!(/^(td|th)$/.test(tag)&&/^(colspan|rowspan)$/.test(n)))ch.removeAttribute(n)});
   const s=Object.entries(out).map(([k,v])=>k+':'+v).join(';');if(s)ch.setAttribute('style',s)})})(doc.body);
 /* empty wrappers */
 doc.body.querySelectorAll('span').forEach(s=>{if(!s.attributes.length)unwrap(s)});
 return doc.body.innerHTML.trim()}

/* ---------- plain structure (paragraphs, list lines, tables) for "match" / "text only" ---------- */
function itemsFrom(src){const items=[];
 if(src.html){const doc=new DOMParser().parseFromString(src.html,'text/html');doc.querySelectorAll('script,style,head').forEach(e=>e.remove());
  const txt=el=>{const c=el.cloneNode(true);c.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));return c.textContent.replace(/\u00a0/g,' ').replace(/[ \t\r\f\v]+/g,' ').replace(/ ?\n ?/g,'\n').trim()};
  const sel='p,div,h1,h2,h3,h4,h5,h6,li,pre,table,blockquote',all=[...doc.body.querySelectorAll(sel)];
  all.forEach(el=>{const t=el.tagName.toLowerCase();
   if(t==='table'){if(el.parentElement&&el.parentElement.closest('table'))return;items.push({type:'table',rows:[...el.rows].map(r=>[...r.cells].map(c=>txt(c)))});return}
   if(el.closest('table'))return;
   if(el.querySelector(sel))return;
   let s=txt(el);if(t==='li'){const ol=el.parentElement&&el.parentElement.tagName==='OL',i=[...el.parentElement.children].indexOf(el)+1;s=(ol?i+'. ':'• ')+s}
   if(s||t==='p')items.push({type:'p',text:s})});
  if(!items.length){const s=txt(doc.body);if(s)s.split('\n').forEach(l=>items.push({type:'p',text:l}))}}
 else (src.text||'').replace(/\r\n?/g,'\n').split('\n').forEach(l=>items.push({type:'p',text:l}));
 while(items.length&&items[items.length-1].type==='p'&&!items[items.length-1].text)items.pop();return items}
const ex=(c,v)=>document.execCommand(c,false,v);
function insertPlain(items,noTables){let first=true;
 for(const it of items){
  if(it.type==='table'&&!noTables){if(!first)ex('insertParagraph');else if(curBlockText())ex('insertParagraph');
   const t=document.createElement('table'),cols=Math.max(...it.rows.map(r=>r.length),1),w=Math.floor((paper.offsetWidth-mg.l-mg.r)/cols);
   t.innerHTML=it.rows.map(r=>'<tr>'+r.map(c=>'<td style="width:'+w+'px"></td>').join('')+'</tr>').join('');[...t.querySelectorAll('td')].forEach((td,i)=>{const r=Math.floor(i/cols),c=i%cols;td.textContent=(it.rows[r]||[])[c]||''});
   const s=getSelection(),b=blockAt(s.getRangeAt(0).startContainer);if(b){b.before(t)}first=false;continue}
  const text=it.type==='table'?it.rows.map(r=>r.join('\t')).join('\n'):it.text;
  if(!first)ex('insertParagraph');
  text.split('\n').forEach((ln,i)=>{if(i)ex('insertLineBreak');if(ln)ex('insertText',ln)});first=false}}
const BLK=/^(P|DIV|H[1-6]|LI|TD|TH|BLOCKQUOTE)$/;
function blockAt(n){n=n&&n.nodeType===3?n.parentElement:n;while(n&&n!==ed&&!BLK.test(n.tagName))n=n.parentElement;return n&&n!==ed?n:null}
const curBlockText=()=>{const s=getSelection();if(!s.rangeCount)return false;const b=blockAt(s.getRangeAt(0).startContainer);return !!(b&&b.textContent.trim())};

/* ---------- keep source formatting ---------- */
function insertKeep(html){const wrap=document.createElement('div');wrap.innerHTML=html;
 const nodes=[...wrap.childNodes].filter(n=>!(n.nodeType===3&&!n.textContent.trim()));if(!nodes.length)return;
 const blockish=nodes.some(n=>n.nodeType===1&&/^(P|DIV|H[1-6]|UL|OL|TABLE|BLOCKQUOTE)$/.test(n.tagName));
 const s=getSelection(),r=s.getRangeAt(0),blk=blockAt(r.startContainer);
 if(!blockish||!blk||blk.closest('td,th,li')){ex('insertHTML',html);return}
 /* split the current paragraph at the cursor and put the source paragraphs in between, so each keeps its own formatting */
 const tail=document.createRange();tail.setStart(r.startContainer,r.startOffset);tail.setEnd(blk,blk.childNodes.length);
 const rest=blk.cloneNode(false),frag=tail.extractContents();rest.appendChild(frag);
 const blank=el=>!el.textContent.replace(/\u200b/g,'').trim()&&!el.querySelector('img,table,br+*');
 blk.after(...nodes,rest);
 if(blank(rest))rest.remove();else{}
 if(blank(blk)&&!blk.querySelector('img'))blk.remove();else if(!blk.firstChild)blk.innerHTML='<br>';
 const last=nodes[nodes.length-1],cr=document.createRange();
 if(last&&last.nodeType===1){const tw=document.createTreeWalker(last,NodeFilter.SHOW_TEXT);let n,lt=null;while(n=tw.nextNode())lt=n;if(lt){cr.setStart(lt,lt.length)}else{cr.setStart(last,last.childNodes.length)}}
 else cr.setStartAfter(last);cr.collapse(true);s.removeAllRanges();s.addRange(cr)}

/* ---------- main paste routine ---------- */
function apply(src,mode){
 const items=itemsFrom(src),html=src.html?cleanHTML(src.html):'';
 if(mode==='keep'&&html)insertKeep(html);
 else insertPlain(items,mode==='text');
 ed.normalize();layout();sync();
 const s=getSelection();if(s.rangeCount)saved=s.getRangeAt(0).cloneRange()}
function mark(){const s=getSelection(),r=s.getRangeAt(0),m=document.createElement('span');m.dataset.pmark='1';r.insertNode(m);const html0=snap();
 const c=document.createRange();c.setStartBefore(m);c.collapse(true);m.remove();s.removeAllRanges();s.addRange(c);return html0}
function handle(src){
 if(document.activeElement!==ed)restore();ed.focus();const s=getSelection();if(!s.rangeCount)return;
 const empty=!hasText();
 if(empty){ /* an empty document (only the starter text): start clean and keep the source formatting */
  ed.innerHTML='<p><br></p>';const r0=document.createRange();r0.setStart(ed.firstChild,0);r0.collapse(true);s.removeAllRanges();s.addRange(r0)}
 else if(!s.isCollapsed)ex('delete');
 const mode=empty?'keep':'match';
 const html0=mark();st={html0,src,mode};
 apply(src,mode);
 if(src.html&&/<(span|b|i|u|font|table|p|h\d)\b/i.test(src.html))showBox(mode);else hideBox()}
function repaste(mode){if(!st)return;ed.innerHTML=st.html0;const m=ed.querySelector('[data-pmark]');if(!m){hideBox();return}
 const s=getSelection(),r=document.createRange();r.setStartBefore(m);r.collapse(true);m.remove();ed.focus();s.removeAllRanges();s.addRange(r);
 st.mode=mode;apply(st.src,mode);showBox(mode)}
/* ---------- the small options box ---------- */
function place(){const s=getSelection();let rc=null;if(s.rangeCount){const r=s.getRangeAt(0).cloneRange();rc=r.getClientRects()[0]||r.getBoundingClientRect()}
 const top=document.getElementById('top').getBoundingClientRect().bottom+6,dock=document.getElementById('ribbon').classList.contains('collapsed')?document.getElementById('tabs'):document.getElementById('ribbon'),bot=dock.getBoundingClientRect().top-6;
 const w=box.offsetWidth,h=box.offsetHeight;let y=rc&&rc.bottom?rc.bottom+34:bot-h-6;if(y+h>bot)y=Math.max(top,(rc?rc.top-h-12:bot-h));if(y<top)y=top;
 box.style.top=y+'px';box.style.left=Math.max(8,Math.min(innerWidth-w-8,rc?(rc.left-20):8))+'px'}
function showBox(mode){box.querySelectorAll('button').forEach(b=>b.classList.toggle('cur',b.dataset.m===mode));box.classList.add('on');place();clearTimeout(hideT);hideT=setTimeout(hideBox,9000)}
function hideBox(){box.classList.remove('on');clearTimeout(hideT)}
box.addEventListener('click',e=>{if(e.target.closest('.t i')){hideBox();return}const b=e.target.closest('button');if(!b)return;repaste(b.dataset.m)});
ed.addEventListener('keydown',e=>{if(box.classList.contains('on')&&!e.ctrlKey&&!e.metaKey&&e.key.length===1)hideBox()});
ed.addEventListener('pointerdown',hideBox);

/* ---------- entry points: keyboard / IME paste, and our own Paste button ---------- */
ed.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd)return;if([...(cd.files||[])].some(f=>f.type.startsWith('image/')))return;
 const html=cd.getData('text/html'),text=cd.getData('text/plain');if(!html&&!text)return;e.preventDefault();e.stopImmediatePropagation();handle({html,text})},true);
window.qpasteFromClipboard=async function(){
 try{const items=await navigator.clipboard.read();let html='',text='';for(const it of items){if(it.types.includes('text/html'))html=await(await it.getType('text/html')).text();if(it.types.includes('text/plain'))text=await(await it.getType('text/plain')).text()}if(html||text){handle({html,text});return}}catch(e){}
 try{const t=await navigator.clipboard.readText();if(t)handle({html:'',text:t});else toast('Clipboard is empty')}catch(e){toast('Clipboard blocked – allow paste or use the keyboard')}};
window.qPasteTest=handle;
})();
