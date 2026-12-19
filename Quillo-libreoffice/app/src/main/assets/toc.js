/* Quillo – automatic table of contents (like Word / WPS "Automatic Table")
   Built from Heading 1-6 paragraphs; entries have dot leaders and right-aligned page numbers that follow the
   page numbering of each section (1,2,3 / i,ii,iii / I,II,III). Tap an entry to jump, tap the title to edit. */
(function(){
const $=s=>document.querySelector(s);
const DEF={title:'Table of Contents',levels:3,nums:true,right:true,leader:'dots',smart:true};
let busy=false,uid=0,timer=null;
const css=document.createElement('style');css.textContent=`
#ed p.toc-title{margin:0;padding:0 0 8px;font:700 21.33px/1.25 Calibri,Carlito,sans-serif;color:#2f5496;user-select:none;cursor:pointer;text-align:left;text-indent:0}
#ed p.toc-e{margin-right:0;padding:0 0 6.67px;display:flex;align-items:baseline;font:14.67px/1.3 Calibri,Carlito,sans-serif;color:#000;user-select:none;cursor:pointer;white-space:normal;text-align:left;text-indent:0;margin-top:0;margin-bottom:0}
.toc-t{flex:0 1 auto;min-width:0}.toc-n{flex:none}
.toc-d{flex:1 1 24px;min-width:18px;margin:0 4px;align-self:baseline;height:0;border-bottom:1.5px dotted #222}
.toc-d[data-l=dash]{border-bottom:1.5px dashed #222}.toc-d[data-l=line]{border-bottom:1px solid #222}.toc-d[data-l=none]{border-bottom:0}.toc-d.toc-gap{flex:0 0 12px}
/* contents links never change colour: not on tap, not when visited */
#ed p.toc-e,#ed p.toc-e *,#ed p.toc-e:active,#ed p.toc-e:focus,#ed p.toc-e:visited{color:#000!important;text-decoration:none!important;-webkit-tap-highlight-color:transparent;outline:0}
#ed .toc-flash{background-color:rgba(255,226,64,.65);transition:background-color .5s}
#ed p.toc-empty{color:#667;font-style:italic;display:block}
#tocdlg{position:fixed;inset:0;background:#000a;z-index:62;display:none;align-items:center;justify-content:center;padding:12px}#tocdlg.on{display:flex}
#tocdlg .card{background:#fff;color:#111;border-radius:18px;padding:16px;width:min(100%,380px);max-height:96vh;overflow:auto;box-shadow:0 14px 40px #0008;font:14px system-ui,sans-serif}
#tocdlg h3{margin:0 0 10px;font:700 17px system-ui}#tocdlg .pre{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
#tocdlg .pre button{border:1.5px solid #cdd3df;background:#f6f8fc;border-radius:12px;padding:8px;text-align:left;color:#111;font:12px system-ui}
#tocdlg .pre b{display:block;color:#2f5496;font-size:14px;margin-bottom:4px}#tocdlg .pre i{display:block;font-style:normal;color:#333;line-height:1.5}
#tocdlg .pre i em{float:right;font-style:normal}
#tocdlg label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:7px 0}#tocdlg input[type=text],#tocdlg select{width:58%;height:34px;border:1px solid #cdd3df;border-radius:8px;padding:0 8px;font:14px system-ui;color:#111;background:#fff}
#tocdlg input[type=checkbox]{width:20px;height:20px}#tocdlg .btns{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
#tocdlg .btns button{flex:1;min-width:80px;height:40px;border-radius:10px;border:1px solid #cdd3df;background:#f3f5fa;font:600 14px system-ui;color:#111}#tocdlg .btns .pri{background:#2f6fed;border-color:#2f6fed;color:#fff}#tocdlg .btns .dng{color:#c0392b}`;
document.head.appendChild(css);

/* groups: '1' = table of contents, 'cat:<key>' = a list built from captions (figures, tables, appendices, plates ...) */
const tocEls=g=>[...ed.children].filter(e=>e.dataset&&e.dataset.toc&&(g===undefined||e.dataset.toc===g));
const groups=()=>[...new Set(tocEls().map(e=>e.dataset.toc))];
const getOpts=(g='1')=>{const t=tocEls(g).find(e=>e.dataset.opts);try{return t?JSON.parse(t.dataset.opts):null}catch(e){return null}};
const grp=o=>o.kind==='cat'?'cat:'+o.key:'1';
/* ---------- list types: Figure / Table / Appendix are built in, more (Plate, Chart ...) can be added ---------- */
const BUILTIN=[{key:'figure',label:'Figure',title:'List of Figures',rx:'fig(?:ure)?\\.?'},{key:'table',label:'Table',title:'List of Tables',rx:'tables?'},{key:'appendix',label:'Appendix',title:'List of Appendices',rx:'appendix|appendices'}];
let custom=[];try{custom=JSON.parse(localStorage.getItem('quillo-cats')||'[]')}catch(e){}
const cats=()=>BUILTIN.concat(custom),catBy=k=>cats().find(c=>c.key===k);
const plural=l=>/(s|x|ch|sh)$/i.test(l)?l+'es':/[^aeiou]y$/i.test(l)?l.slice(0,-1)+'ies':l+'s';
function addCat(label,persist=true){label=label.trim().replace(/\s+/g,' ');if(!label)return null;const key=label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||('c'+Date.now());
 let c=catBy(key);if(c)return c;c={key,label,title:'List of '+plural(label),rx:label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')};custom.push(c);
 if(persist){try{localStorage.setItem('quillo-cats',JSON.stringify(custom))}catch(e){}}styleOptions();return c}
function docCats(){groups().forEach(g=>{if(g.startsWith('cat:')){const o=getOpts(g);if(o&&o.label&&!catBy(o.key)){custom.push({key:o.key,label:o.label,title:o.title,rx:o.rx||o.label});}}})}

/* ---------- smart heading detection: real headings + "CHAPTER ONE", "1. Title", "1.1 Title", "1.1.1 Title", "A. Title", ABSTRACT, REFERENCES ... ---------- */
const NUMW='one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty';
const reCh=new RegExp('^(chapter|part|unit)\\s+([0-9]+|[ivxlc]+|'+NUMW+')\\b[\\s:.\\u2013\\u2014-]*(.*)$','i');
const reKey=/^(abstract|acknowledg(?:e)?ments?|declaration|certification|dedication|references|bibliography|appendix(?:es)?(?:\s+[a-z0-9]+)?|list of (?:tables|figures|abbreviations|plates|symbols))\s*$/i;
const reMulti=/^(\d+(?:\.\d+)+)\.?\s*(\S.*)$/,reSingle=/^(\d+)[.)]\s*(\S.*)$/,reLetter=/^([A-Z])[.)]\s*(\S.*)$/;
const txtOf=el=>el.textContent.replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
function emph(el,t){const L=t.replace(/[^A-Za-z]/g,''),caps=L.length>2&&L===L.toUpperCase();let bold=false;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){if(n.textContent.trim()){bold=+getComputedStyle(n.parentElement).fontWeight>=600;break}}return{caps,bold}}
const isBlk=b=>b&&/^(P|DIV)$/.test(b.tagName)&&!b.dataset.toc&&!b.classList.contains('sb')&&!b.classList.contains('pb');
function sib(b,dir){let n=dir<0?b.previousElementSibling:b.nextElementSibling;while(n&&isBlk(n)&&!txtOf(n)&&!n.querySelector('img'))n=dir<0?n.previousElementSibling:n.nextElementSibling;return n}
function collect(lv,smart){const items=[];
 ed.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(h=>{if(h.closest('[data-toc]')||h.dataset.notoc)return;const t=txtOf(h);if(t&&+h.tagName[1]<=6)items.push({el:h,lv:+h.tagName[1],text:t})});
 if(smart){const skip=new Set();
  [...ed.children].filter(isBlk).forEach(b=>{if(skip.has(b)||b.querySelector('table,img'))return;const t=txtOf(b);if(!t||t.length>150)return;const words=t.split(' ').length,sent=/[.;,]$/.test(t);let m;
   if(m=t.match(reCh)){if(words>16)return;let text=t.replace(/\s*[:\-–—]\s*$/,'');
    if(!m[3]){const nx=sib(b,1);if(isBlk(nx)){const u=txtOf(nx);if(u&&u.split(' ').length<=10&&!/[.;,]$/.test(u)&&!reMulti.test(u)&&!reSingle.test(u)&&!reCh.test(u)){const e=emph(nx,u);if(e.caps||e.bold){text=text+': '+u;skip.add(nx)}}}}
    items.push({el:b,lv:1,text,smart:1});return}
   if(reKey.test(t)&&words<=5){items.push({el:b,lv:1,text:t,smart:1});return}
   if(m=t.match(reMulti)){if(words>18||sent)return;const e=emph(b,t);if(!(e.caps||e.bold||words<=12))return;items.push({el:b,lv:Math.min(6,m[1].split('.').length),text:t,smart:1});return}
   if(m=t.match(reSingle)){if(words>14||sent)return;const e=emph(b,t);if(!(e.caps||e.bold))return;const p=sib(b,-1),n=sib(b,1);
    if((isBlk(p)&&reSingle.test(txtOf(p)))||(isBlk(n)&&reSingle.test(txtOf(n))))return; /* consecutive 1. 2. 3. lines are a list, not headings */
    items.push({el:b,lv:1,text:t,smart:1});return}
   if(m=t.match(reLetter)){if(words>10||sent)return;const e=emph(b,t);if(!e.bold)return;const p=sib(b,-1),n=sib(b,1);
    if((isBlk(p)&&reLetter.test(txtOf(p)))||(isBlk(n)&&reLetter.test(txtOf(n))))return;items.push({el:b,lv:0,text:t,smart:1,letter:1});return}
   /* unnumbered titles: a short BOLD or ALL-CAPS line standing right above a body paragraph */
   if(!sent&&!/[:?!]$/.test(t)&&words<=10&&!/^(table|figure|fig\.?|plate|equation|eq\.?)\s*\d/i.test(t)&&!/^(table of )?contents?$/i.test(t)){
    const e=emph(b,t);if(e.caps||e.bold){const n=sib(b,1);if(isBlk(n)&&txtOf(n).split(' ').length>=20&&!reSingle.test(txtOf(n))&&!reMulti.test(txtOf(n)))items.push({el:b,lv:e.caps?1:2,text:t,smart:1,unn:1})}}})}
 items.sort((a,b)=>a.el.compareDocumentPosition(b.el)&4?-1:1);
 let prev=null,seen1=false;items.forEach(it=>{if(it.letter)it.lv=Math.min(6,(prev?prev.lv:1)+1);else{if(it.unn&&it.lv==2&&!seen1)it.lv=1;prev=it}if(it.lv==1)seen1=true});
 return items.filter(it=>it.lv<=lv)}
const headings=lv=>collect(lv,true).map(i=>i.el);
const isItalic=el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.textContent.trim())return getComputedStyle(n.parentElement).fontStyle==='italic'}return false};
function isCaption(b,t,c){const m=t.match(new RegExp('^(?:'+c.rx+')\\s*(\\d+(?:[.\\-]\\d+)*|[A-Za-z0-9]{1,3})\\b','i'));if(!m)return false;const id=m[1];if(!/^\d/.test(id)&&!/^[A-Z0-9]{1,3}$/.test(id))return false;
 const rest=t.slice(m[0].length),words=t.split(' ').length,punct=!rest.trim()||/^\s*[:.\-–—]/.test(rest);
 if(c.key==='appendix'){const e=emph(b,t);return words<=16&&(punct||e.bold||e.caps||/^H[1-6]$/.test(b.tagName))}
 if(punct)return words<=40;const e=emph(b,t);return words<=24&&(getComputedStyle(b).textAlign==='center'||e.bold||isItalic(b))}
function collectCat(c,auto){const out=[];
 [...ed.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6')].filter(b=>!b.closest('[data-toc]')&&!b.classList.contains('sb')&&!b.classList.contains('pb')&&!b.querySelector('p,div,h1,h2,h3,h4,h5,h6,table,ul,ol')).forEach(b=>{
  const t=txtOf(b);if(!t||t.length>240)return;
  if(b.dataset.cap){if(b.dataset.cap===c.key)out.push({el:b,text:t,lv:1});return}
  if(auto&&isCaption(b,t,c))out.push({el:b,text:t,lv:1})});
 return out}
function pageOf(el){const PR=paper.getBoundingClientRect(),k=PR.width/paper.offsetWidth,H=dim()[1],r=el.getBoundingClientRect();return Math.max(0,Math.floor(((r.top-PR.top)/k+2)/H))}
const label=p=>(window.__pgLabels&&window.__pgLabels[p])||String(p+1);
const mk=(tag,cls,g='1')=>{const e=document.createElement(tag);e.className=cls;e.dataset.toc=g;e.contentEditable='false';return e};
function build(o,nums,g){const out=[],t=mk('p','toc-title',g);t.dataset.opts=JSON.stringify(o);t.dataset.kn='1';t.textContent=o.title||'Table of Contents';out.push(t);
 let hs;
 if(o.kind==='cat'){hs=collectCat(o,o.smart!==false);
  if(!hs.length){const e=mk('p','toc-e toc-empty',g);e.dataset.lv='1';e.textContent='No '+plural(o.label.toLowerCase())+' found. Start captions with "'+o.label+' 1:" or choose "'+o.label+' caption" in the paragraph style box, then tap here and choose Update.';out.push(e)}}
 else{ed.querySelectorAll('[data-hlv]').forEach(e=>e.removeAttribute('data-hlv'));hs=collect(o.levels,o.smart!==false);
  if(!hs.length){const e=mk('p','toc-e toc-empty',g);e.dataset.lv='1';e.textContent='No table of contents entries found. Apply Heading styles, or number your titles (CHAPTER ONE, 1.1, 1.1.1), then tap here and choose Update.';out.push(e)}}
 hs.forEach(it=>{const h=it.el,id=h.dataset.hid||(h.dataset.hid='h'+(++uid)+Math.random().toString(36).slice(2,6)),lv=it.lv,e=mk('p','toc-e',g);if(it.smart&&o.kind!=='cat')h.dataset.hlv=lv;
  e.dataset.t=id;e.dataset.lv=lv;e.dataset.leader=o.leader;e.style.marginLeft=((lv-1)*14.67)+'px';
  const s=document.createElement('span');s.className='toc-t';s.textContent=it.text;e.appendChild(s);
  if(o.nums){const d=document.createElement('span');d.className='toc-d';d.dataset.l=o.right?o.leader:'none';if(!o.right)d.classList.add('toc-gap');e.appendChild(d);
   const n=document.createElement('span');n.className='toc-n';n.textContent=nums[id]||'0';e.appendChild(n)}
  out.push(e)});
 return out}
function setNums(){let ch=false;tocEls().forEach(e=>{if(!e.dataset.t)return;const h=ed.querySelector('[data-hid="'+e.dataset.t+'"]'),n=e.querySelector('.toc-n');if(!h||!n)return;
 const lab=label(pageOf(h));if(n.textContent!==lab){n.textContent=lab;ch=true}});return ch}
const sig=o=>JSON.stringify((o.kind==='cat'?collectCat(o,o.smart!==false):collect(o.levels,o.smart!==false)).map(i=>[i.lv,i.text,label(pageOf(i.el))]));
const lastSig={};
function refresh(o,quiet){if(busy)return;busy=true;
 try{const g=grp(o),old=tocEls(g),nums={};old.forEach(e=>{if(e.dataset.t){const n=e.querySelector('.toc-n');if(n)nums[e.dataset.t]=n.textContent}});
  const els=build(o,nums,g);
  if(old.length){old[0].before(...els);old.forEach(e=>e.remove())}
  else{restore();const b=curBlock();if(b)b.after(...els);else ed.prepend(...els)}
  layout();for(let i=0;i<4;i++){if(!setNums())break;layout()}
  lastSig[g]=sig(o);if(!quiet)toast((o.kind==='cat'?o.title:'Table of contents')+' updated')}
 finally{busy=false}}
function refreshAll(quiet){groups().forEach(g=>{const o=getOpts(g);if(o)refresh(o,quiet)})}
/* keep page numbers right while the document changes */
const _layout=window.layout;
window.layout=function(){const r=_layout.apply(this,arguments);if(!busy&&tocEls().length){clearTimeout(timer);timer=setTimeout(()=>{if(busy)return;groups().forEach(g=>{const o=getOpts(g);if(o&&sig(o)!==lastSig[g])refresh(o,true)})},1300)}return r};
for(const n of['expDocx','expPdf']){const f=window[n];if(typeof f=='function')window[n]=async function(){if(!busy)refreshAll(true);return f.apply(this,arguments)}}

/* ---------- dialog ---------- */
const dlg=document.createElement('div');dlg.id='tocdlg';
dlg.innerHTML=`<div class="card"><h3>Contents &amp; lists</h3>
<label>Build<select id="toc-kind"></select></label>
<div id="toc-newcat" class="newc" style="display:none"><input type="text" id="toc-newname" placeholder="New list type, e.g. Plate, Chart, Map"><button id="toc-addcat">Add</button></div>
<div class="pre" id="toc-pre"><button data-p="Contents"><b>Automatic Table 1</b><i>Contents</i><i>Heading 1<em>1</em></i><i>&nbsp;&nbsp;Heading 2<em>2</em></i></button><button data-p="Table of Contents"><b>Automatic Table 2</b><i>Table of Contents</i><i>Heading 1<em>1</em></i><i>&nbsp;&nbsp;Heading 2<em>2</em></i></button></div>
<label>Title<input type="text" id="toc-title"></label>
<label id="toc-lvrow">Show levels<select id="toc-lv">${[1,2,3,4,5,6].map(n=>`<option>${n}</option>`).join('')}</select></label>
<label><span id="toc-smlab">Smart titles (CHAPTER, 1.1, 1.1.1)</span><input type="checkbox" id="toc-smart"></label>
<label>Show page numbers<input type="checkbox" id="toc-num"></label>
<label>Right-align page numbers<input type="checkbox" id="toc-right"></label>
<label>Tab leader<select id="toc-leader"><option value="dots">Dots ........</option><option value="dash">Dashes - - - -</option><option value="line">Line ________</option><option value="none">None</option></select></label>
<div class="btns"><button id="toc-x">Close</button><button id="toc-rm" class="dng">Remove</button><button id="toc-all">Update all</button><button id="toc-up">Update</button><button id="toc-ok" class="pri">Insert</button></div></div>`;
document.body.appendChild(dlg);
const f=id=>document.getElementById(id);
const kindVal=g=>g==='1'?'contents':g.slice(4),gOf=kv=>kv==='contents'?'1':'cat:'+kv;
function kindOptions(sel){docCats();const s=f('toc-kind');s.innerHTML='';const add=(v,l)=>s.add(new Option(l,v));add('contents','Table of contents');cats().forEach(c=>add(c.key,c.title));add('__new','＋ New list type…');s.value=sel||'contents'}
function defaults(kv){if(kv==='contents')return {...DEF,kind:'contents'};const c=catBy(kv);return{kind:'cat',key:c.key,label:c.label,rx:c.rx,title:c.title,levels:1,nums:true,right:true,leader:'dots',smart:true}}
function fill(o){f('toc-title').value=o.title;f('toc-lv').value=o.levels||3;f('toc-num').checked=o.nums;f('toc-smart').checked=o.smart!==false;f('toc-right').checked=o.right;f('toc-leader').value=o.leader}
function show(kv){const cat=kv!=='contents',g=gOf(kv),has=tocEls(g).length>0,o=getOpts(g)||defaults(kv);fill(o);
 f('toc-pre').style.display=cat?'none':'';f('toc-lvrow').style.display=cat?'none':'';f('toc-smlab').textContent=cat?'Detect captions automatically ('+catBy(kv).label+' 1:)':'Smart titles (CHAPTER, 1.1, 1.1.1)';
 f('toc-rm').style.display=has?'':'none';f('toc-up').style.display=has?'':'none';f('toc-ok').textContent=has?'Apply':'Insert';f('toc-all').style.display=groups().length>1?'':'none'}
const read=()=>{const kv=f('toc-kind').value,base=defaults(kv);return{...base,title:f('toc-title').value.trim()||base.title,levels:+f('toc-lv').value||3,nums:f('toc-num').checked,smart:f('toc-smart').checked,right:f('toc-right').checked,leader:f('toc-leader').value}};
function open(g='1'){kindOptions(kindVal(g));f('toc-newcat').style.display='none';show(kindVal(g));dlg.classList.add('on')}
f('toc-kind').onchange=()=>{const v=f('toc-kind').value;if(v==='__new'){f('toc-newcat').style.display='flex';f('toc-newname').focus();return}f('toc-newcat').style.display='none';show(v)};
f('toc-addcat').onclick=()=>{const c=addCat(f('toc-newname').value);if(!c)return;f('toc-newname').value='';f('toc-newcat').style.display='none';kindOptions(c.key);show(c.key);toast('Added "'+c.label+'" – use the "'+c.label+' caption" paragraph style')};
dlg.querySelectorAll('.pre button').forEach(b=>b.onclick=()=>{fill({...DEF,title:b.dataset.p});refresh(read());dlg.classList.remove('on')});
f('toc-ok').onclick=()=>{refresh(read());dlg.classList.remove('on')};
f('toc-up').onclick=()=>{refresh(read());dlg.classList.remove('on')};
f('toc-all').onclick=()=>{refreshAll();dlg.classList.remove('on')};
f('toc-rm').onclick=()=>{const g=gOf(f('toc-kind').value);tocEls(g).forEach(e=>e.remove());layout();dlg.classList.remove('on');toast('Removed')};
f('toc-x').onclick=()=>dlg.classList.remove('on');
dlg.addEventListener('mousedown',e=>{if(!/INPUT|SELECT/.test(e.target.tagName))e.preventDefault()});
css.textContent+='\n#tocdlg .newc{display:flex;gap:8px;margin:6px 0}#tocdlg .newc input{flex:1;height:36px;border:1px solid #cdd3df;border-radius:8px;padding:0 8px;font:14px system-ui}#tocdlg .newc button{height:36px;padding:0 14px;border-radius:8px;border:0;background:#2f6fed;color:#fff;font:600 14px system-ui}';
/* ---------- paragraph style box: Figure / Table / Appendix (and your own) caption styles ---------- */
const blk=document.getElementById('blk');
function styleOptions(){if(!blk)return;[...blk.options].filter(o=>o.dataset.capopt).forEach(o=>o.remove());
 cats().forEach(c=>{const o=new Option(c.key==='appendix'?'Appendix title':c.label+' caption','cap:'+c.key);o.dataset.capopt='1';blk.add(o)});const n=new Option('＋ New list type…','__new');n.dataset.capopt='1';blk.add(n)}
function blockOfSel(){const r=saved;if(!r||!ed.contains(r.startContainer))return null;let n=r.startContainer;n=n.nodeType===3?n.parentElement:n;while(n&&n!==ed&&!/^(P|DIV|H[1-6]|LI|TD|TH|BLOCKQUOTE)$/.test(n.tagName))n=n.parentElement;return n&&n!==ed?n:null}
if(blk){['h4','h5','h6'].forEach(v=>{if(![...blk.options].some(o=>o.value==v))blk.add(new Option('Heading '+v[1],v))});
 blk.addEventListener('change',e=>{const v=blk.value;
  if(v==='__new'){e.stopImmediatePropagation();open('1');kindOptions('__new');f('toc-kind').value='__new';f('toc-newcat').style.display='flex';setTimeout(()=>f('toc-newname').focus(),50);return}
  if(v.startsWith('cap:')){e.stopImmediatePropagation();restore();const b=blockOfSel(),k=v.slice(4);if(!b){toast('Tap a paragraph first');return}
   if(b.dataset.cap===k){delete b.dataset.cap;toast('Caption style removed')}else{b.dataset.cap=k;toast('Marked as '+(catBy(k)?catBy(k).label:k)+' caption – it will appear in that list')}sync();if(window.__upd)window.__upd()}},true)}
/* ---------- insert caption ---------- */
const cdlg=document.createElement('div');cdlg.id='capdlg';
cdlg.innerHTML=`<div class="card"><h3>Insert caption</h3>
<label>Label<select id="cap-label"></select></label>
<label>Text<input type="text" id="cap-text" placeholder="e.g. Trace metal concentration"></label>
<label>Position<select id="cap-pos"><option value="below">Below the selected item</option><option value="above">Above the selected item</option></select></label>
<div class="btns"><button id="cap-x">Cancel</button><button id="cap-ok" class="pri">Insert</button></div></div>`;
document.body.appendChild(cdlg);
css.textContent+='\n'+css.textContent.split('\n').filter(l=>l.includes('#tocdlg')&&!l.includes('.newc')).join('\n').replace(/#tocdlg/g,'#capdlg');
const c$=id=>document.getElementById(id);
function capOpen(){docCats();const s=c$('cap-label');s.innerHTML='';cats().forEach(c=>s.add(new Option(c.label,c.key)));c$('cap-pos').value='below';c$('cap-text').value='';cdlg.classList.add('on');setTimeout(()=>c$('cap-text').focus(),60)}
c$('cap-label').onchange=()=>{c$('cap-pos').value=c$('cap-label').value==='table'?'above':'below'};
c$('cap-x').onclick=()=>cdlg.classList.remove('on');
cdlg.addEventListener('mousedown',e=>{if(!/INPUT|SELECT/.test(e.target.tagName))e.preventDefault()});
c$('cap-ok').onclick=()=>{const key=c$('cap-label').value,c=catBy(key),txt=c$('cap-text').value.trim();cdlg.classList.remove('on');
 const n=collectCat(c,true).length+1,num=key==='appendix'?String.fromCharCode(64+((n-1)%26)+1):String(n),lab=key==='appendix'?'Appendix '+num:c.label+' '+num;
 const p=document.createElement('p');p.dataset.cap=key;p.textContent=txt?lab+': '+txt:lab;p.style.cssText='text-align:center;font-style:italic;font-size:13.33px;padding:4px 0 10px;margin:0';
 restore();let b=curBlock();if(!b)b=ed.lastElementChild;
 if(c$('cap-pos').value==='above')b.before(p);else b.after(p);layout();toast(lab+' added')};
/* tap an entry = jump to the heading (like a Word contents list), tap the title = options */
function goTo(en){let h=ed.querySelector('[data-hid="'+en.dataset.t+'"]');
 if(!h){const t=(en.querySelector('.toc-t')||en).textContent.trim();h=headings(6).find(x=>x.textContent.trim().replace(/\s+/g,' ')===t)}
 if(!h){toast('Heading not found – update the table');return}
 const w=document.getElementById('wrap');
 /* let the engine do the scrolling (correct under any zoom), then fine-tune until the heading sits at the top */
 h.scrollIntoView({block:'start',behavior:'auto'});
 let n=0,last=1e9;(function fix(){const d=h.getBoundingClientRect().top-w.getBoundingClientRect().top-18;if(Math.abs(d)>3&&Math.abs(d)<last&&n++<14){last=Math.abs(d);w.scrollTop+=d;requestAnimationFrame(fix)}})();
 h.classList.add('toc-flash');setTimeout(()=>h.classList.remove('toc-flash'),1500)}
let tap=null,lastGo=0;
const hit=e=>e.target.closest&&e.target.closest('.toc-e');
function act(e){const en=hit(e),ti=e.target.closest&&e.target.closest('.toc-title');
 if(ti){open(ti.dataset.toc);return true}
 if(en&&en.dataset.t){if(Date.now()-lastGo>400){lastGo=Date.now();goTo(en)}return true}
 if(en&&en.classList.contains('toc-empty')){open(en.dataset.toc);return true}return false}
ed.addEventListener('pointerdown',e=>{tap=hit(e)||(e.target.closest&&e.target.closest('.toc-title'))?{x:e.clientX,y:e.clientY,t:Date.now()}:null});
ed.addEventListener('pointerup',e=>{if(!tap)return;const m=Math.hypot(e.clientX-tap.x,e.clientY-tap.y),d=Date.now()-tap.t;tap=null;if(m<12&&d<700)act(e)});
ed.addEventListener('click',e=>{act(e)});
/* Insert tab buttons */
const anchor=document.getElementById('iPaste')||document.getElementById('iBlank');
if(anchor){const b=document.createElement('button');b.id='iToc';b.title='Table of contents and lists of figures / tables / appendices';
 b.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 6h10M4 12h10M4 18h10M17 6h3M17 12h3M17 18h3"/></svg>Contents &amp; lists';anchor.after(b);b.onclick=()=>open('1');
 const c=document.createElement('button');c.id='iCap';c.title='Insert a numbered caption (Figure 1, Table 1, Appendix A ...)';
 c.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="11" rx="2"/><path d="M7 19h10"/></svg>Caption';b.after(c);c.onclick=capOpen}
styleOptions();docCats();
/* Word export: entries become paragraphs with a right tab + leader */
window.tocLinks=(pdf,p,H)=>{const PR=paper.getBoundingClientRect(),k=PR.width/paper.offsetWidth;
 tocEls().forEach(e=>{if(!e.dataset.t)return;const h=ed.querySelector('[data-hid="'+e.dataset.t+'"]');if(!h)return;const r=e.getBoundingClientRect(),y=(r.top-PR.top)/k;
  if(y<p*H||y>=(p+1)*H)return;try{pdf.link((r.left-PR.left)/k,y-p*H,r.width/k,r.height/k,{pageNumber:pageOf(h)+1})}catch(x){}})};
window.tocPara=c=>{const D=window.docx;
 if(c.classList.contains('toc-title'))return new D.Paragraph({children:[new D.TextRun({text:c.textContent.trim(),bold:true,size:32,color:'2F5496'})],spacing:{after:200}});
 const lv=+c.dataset.lv||1,t=c.querySelector('.toc-t'),n=c.querySelector('.toc-n'),txt=t?t.textContent:c.textContent;
 const anchor=c.dataset.t?'_Toc'+c.dataset.t:null,link=kids=>anchor?[new D.InternalHyperlink({anchor,children:kids})]:kids;
 const run=o=>new D.TextRun({style:'Hyperlink',...o});
 /* Word-native layout: the entries sit inside one TOC field (begin ... end), so Word / WPS / Polaris treat them as a real table of contents */
 const isMain=c.dataset.toc==='1',ents=tocEls(c.dataset.toc).filter(e=>e.dataset.t),first=isMain&&ents[0]===c,last=isMain&&ents[ents.length-1]===c,o=getOpts('1')||DEF;
 const X=s=>{const c=D.ImportedXmlComponent.fromXmlString(s);return(c.root&&c.root[0])?c.root[0]:c};let head=[];
 if(first&&anchor){try{head=[X('<w:r><w:fldChar w:fldCharType="begin"/></w:r>'),X('<w:r><w:instrText xml:space="preserve"> TOC \\o "1-'+o.levels+'" \\h \\z \\u </w:instrText></w:r>'),X('<w:r><w:fldChar w:fldCharType="separate"/></w:r>')]}catch(e){head=[]}}
 let p;
 if(!n)p=new D.Paragraph({indent:{left:(lv-1)*220},spacing:{after:100},children:head.concat(link([run({text:txt})]))});
 else{
  const lead={dots:D.LeaderType.DOT,dash:D.LeaderType.HYPHEN,line:D.LeaderType.UNDERSCORE,none:D.LeaderType.NONE}[c.dataset.leader||'dots'];
  const right=c.querySelector('.toc-d')&&!c.querySelector('.toc-d').classList.contains('toc-gap');
  p=new D.Paragraph({indent:{left:(lv-1)*220},spacing:{after:100},tabStops:right?[{type:D.TabStopType.RIGHT,position:Math.round((paper.offsetWidth-mg.l-mg.r)*15),leader:lead}]:[],
   children:head.concat(link(right?[run({text:txt}),run({children:[new D.Tab(),n.textContent]})]:[run({text:txt+'  '+n.textContent})]))})}
 if(last&&anchor){try{return[p,new D.Paragraph({children:[X('<w:r><w:fldChar w:fldCharType="end"/></w:r>')]})]}catch(e){}}
 return p};
window.openToc=open;
})();
