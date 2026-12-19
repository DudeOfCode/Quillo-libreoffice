/* Quillo edit tools: change case, tab / back-tab, find & replace (whole document or a page range) */
(function(){
const $=s=>document.querySelector(s);
const css=document.createElement('style');css.textContent=`
::highlight(qfind){background-color:#ffe066;color:#000}::highlight(qcur){background-color:#ff9f1c;color:#000}
#frbar{position:fixed;left:8px;right:8px;z-index:55;display:none;background:var(--bar,#fff);color:var(--ink,#111);border:1px solid var(--line,#d0d5df);border-radius:16px;box-shadow:0 12px 34px rgba(20,30,60,.32);padding:8px 10px;font:13px system-ui,sans-serif}
#frbar.on{display:block}#frbar .r{display:flex;gap:6px;align-items:center;margin:5px 0}
#frbar input[type=text]{flex:1;min-width:0;height:38px;border:1px solid var(--line,#ccd);border-radius:10px;padding:0 10px;font:15px system-ui;background:transparent;color:inherit}
#frbar button{height:38px;min-width:38px;padding:0 10px;border-radius:10px;border:1px solid var(--line,#ccd);background:var(--bar,#fff);color:inherit;font:600 13px system-ui}
#frbar .pri{background:#2f6fed;color:#fff;border-color:#2f6fed}#frbar .cnt{min-width:58px;text-align:center;font-size:12px;opacity:.75}
#frbar .opt{display:none;flex-wrap:wrap;gap:10px}#frbar.more .opt{display:flex}#frbar label{display:flex;gap:6px;align-items:center}
#frbar select,#frbar input[type=number]{height:34px;border:1px solid var(--line,#ccd);border-radius:8px;padding:0 6px;background:transparent;color:inherit;font:13px system-ui}
#frbar input[type=checkbox]{width:18px;height:18px}`;
document.head.appendChild(css);

/* ================= change case ================= */
const isL=ch=>/[\p{L}\p{N}'’]/u.test(ch||'');
function tx(S,before,mode){
 const map=f=>[...S].map(c=>{const r=f(c);return r.length===1?r:c}).join('');
 if(mode==='upper')return map(c=>c.toUpperCase());
 if(mode==='lower')return map(c=>c.toLowerCase());
 if(mode==='title'){let prev=before||'';return [...S].map(c=>{const o=isL(prev)?c.toLowerCase():c.toUpperCase();prev=c;return o.length===1?o:c}).join('')}
 if(mode==='sentence'){let start=!before||/[.!?]\s*$/.test(before)||/\n\s*$/.test(before);let out='';
  for(const c of [...S]){if(/[\p{L}]/u.test(c)){out+=start?c.toUpperCase():c.toLowerCase();start=false}else{out+=c;if(/[.!?]/.test(c))start=true}}return out}
 return S}
function caseSel(mode){restore();let r=saved;if(!r){toast('Select some text first');return}
 r=r.cloneRange();
 if(r.collapsed){const n=r.startContainer;if(n.nodeType!==3){toast('Select some text first');return}let a=r.startOffset,b=a;while(a>0&&isL(n.data[a-1]))a--;while(b<n.length&&isL(n.data[b]))b++;if(a===b){toast('Select some text first');return}r.setStart(n,a);r.setEnd(n,b)}
 const root=r.commonAncestorContainer.nodeType===3?r.commonAncestorContainer.parentNode:r.commonAncestorContainer,tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),segs=[];let n;
 while(n=tw.nextNode()){if(!r.intersectsNode(n)||n.parentElement.closest('[data-toc],.pgbrk'))continue;let s=0,e=n.length;if(n===r.startContainer)s=r.startOffset;if(n===r.endContainer)e=r.endOffset;if(e>s)segs.push({n,s,e})}
 if(!segs.length)return;
 const S=segs.map(x=>x.n.data.slice(x.s,x.e)).join('');let before='';const f=segs[0];
 if(f.s>0)before=f.n.data.slice(0,f.s);else{const t2=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);t2.currentNode=f.n;const pv=t2.previousNode();if(pv&&pv.parentElement.closest('p,h1,h2,h3,h4,h5,h6,li,td,th,div')===f.n.parentElement.closest('p,h1,h2,h3,h4,h5,h6,li,td,th,div'))before=pv.data}
 const T=tx(S,before,mode);let pos=0;segs.forEach(x=>{const len=x.e-x.s;x.n.replaceData(x.s,len,T.slice(pos,pos+len));pos+=len});sync()}

/* ================= tab / back-tab ================= */
function insertTab(){restore();if(!document.execCommand('insertText',false,'\t')){const s=getSelection();if(s.rangeCount){const r=s.getRangeAt(0);r.deleteContents();const t=document.createTextNode('\t');r.insertNode(t);r.setStartAfter(t);r.collapse(true);s.removeAllRanges();s.addRange(r)}}sync()}
function backTab(){restore();const s=getSelection();if(!s.rangeCount)return;const r=s.getRangeAt(0);if(!r.collapsed)return;const n=r.startContainer;
 if(n.nodeType===3&&r.startOffset>0&&n.data[r.startOffset-1]==='\t'){n.deleteData(r.startOffset-1,1);sync();return}
 if(n.nodeType===3&&r.startOffset<n.length&&n.data[r.startOffset]==='\t'){n.deleteData(r.startOffset,1);sync();return}toast('No tab before the cursor')}
ed.addEventListener('keydown',e=>{if(e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey)return;const s=getSelection();if(!s.rangeCount)return;const nd=s.anchorNode,el=nd&&(nd.nodeType===3?nd.parentElement:nd),td=el&&el.closest&&el.closest('td,th');e.preventDefault();
 if(td){const cells=[...td.closest('table').querySelectorAll('td,th')],i=cells.indexOf(td),nx=cells[i+(e.shiftKey?-1:1)];if(nx){const r=document.createRange();r.selectNodeContents(nx);r.collapse(true);s.removeAllRanges();s.addRange(r)}return}
 e.shiftKey?backTab():insertTab()});

/* ================= find & replace ================= */
const bar=document.createElement('div');bar.id='frbar';
bar.innerHTML=`<div class="r"><input type="text" id="fr-q" placeholder="Find" autocapitalize="off" autocomplete="off"><button id="fr-prev" title="Previous">↑</button><button id="fr-next" title="Next">↓</button><span class="cnt" id="fr-cnt"></span><button id="fr-x" title="Close">✕</button></div>
<div class="r"><input type="text" id="fr-r" placeholder="Replace with" autocapitalize="off" autocomplete="off"><button id="fr-one">Replace</button><button id="fr-opt" title="Options">⋯</button></div>
<div class="r opt"><label><input type="checkbox" id="fr-case">Match case</label><label><input type="checkbox" id="fr-word">Whole word</label></div>
<div class="r opt"><label>Search in <select id="fr-scope"><option value="all">Entire document</option><option value="pages">Pages…</option><option value="cur">This page only</option></select></label><span id="fr-pg" style="display:none">from <input type="number" id="fr-from" min="1" style="width:58px"> to <input type="number" id="fr-to" min="1" style="width:58px"></span></div>
<div class="r"><button class="pri" id="fr-all" style="flex:1">Replace all</button></div>`;
document.body.appendChild(bar);
let M=[],cur=-1,hl=null,hc=null;
if(window.CSS&&CSS.highlights&&window.Highlight){hl=new Highlight();hc=new Highlight();CSS.highlights.set('qfind',hl);CSS.highlights.set('qcur',hc)}
const NP=()=>+paper.dataset.pages||1;
function curPage(){const wr=$('#wrap').getBoundingClientRect(),PR=paper.getBoundingClientRect(),k=PR.width/paper.offsetWidth,y=(wr.top+wr.height*.4-PR.top)/k;return Math.max(1,Math.min(NP(),Math.floor(y/dim()[1])+1))}
function scope(){const v=$('#fr-scope').value,N=NP();if(v==='all')return null;if(v==='cur'){const p=curPage();return{from:p,to:p}}
 let a=Math.max(1,Math.min(N,+$('#fr-from').value||1)),b=Math.max(a,Math.min(N,+$('#fr-to').value||N));return{from:a,to:b}}
function label(){const sc=scope(),b=$('#fr-all');b.textContent=!sc?'Replace all':(sc.from===sc.to?'Replace on page '+sc.from:'Replace pages '+sc.from+'–'+sc.to)}
const rx=o=>{const e=o.q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return new RegExp((o.ww?'(?<![\\p{L}\\p{N}_])':'')+e+(o.ww?'(?![\\p{L}\\p{N}_])':''),'gu'+(o.mc?'':'i'))};
const leaves=()=>[...ed.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th,div,blockquote')].filter(b=>!b.closest('[data-toc]')&&!b.classList.contains('sb')&&!b.classList.contains('pb')&&!b.querySelector('p,h1,h2,h3,h4,h5,h6,li,td,th,div,blockquote,table'));
function pageOfRange(r){const PR=paper.getBoundingClientRect(),k=PR.width/paper.offsetWidth,q=r.getClientRects()[0]||r.getBoundingClientRect();return Math.max(0,Math.floor(((q.top-PR.top)/k+2)/dim()[1]))+1}
function scan(){M=[];const q=$('#fr-q').value;if(!q)return;let re;try{re=rx({q,mc:$('#fr-case').checked,ww:$('#fr-word').checked})}catch(e){return}
 for(const b of leaves()){const tw=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),segs=[];let n,pos=0,txt='';
  while(n=tw.nextNode()){if(n.parentElement.closest('.pgbrk'))continue;segs.push({n,s:pos,e:pos+n.length});txt+=n.data;pos+=n.length}
  if(!txt)continue;re.lastIndex=0;let m;
  while((m=re.exec(txt))){if(!m[0].length){re.lastIndex++;continue}const a=m.index,z=a+m[0].length,parts=[];
   for(const sg of segs){if(sg.e<=a||sg.s>=z)continue;parts.push({n:sg.n,s:Math.max(a,sg.s)-sg.s,e:Math.min(z,sg.e)-sg.s})}
   if(!parts.length)continue;const rg=document.createRange();rg.setStart(parts[0].n,parts[0].s);rg.setEnd(parts[parts.length-1].n,parts[parts.length-1].e);M.push({rg,parts})}}
 const sc=scope();if(sc)M=M.filter(x=>{const p=pageOfRange(x.rg);return p>=sc.from&&p<=sc.to})}
function paint(){if(!hl)return;hl.clear();hc.clear();M.forEach(x=>hl.add(x.rg));if(cur>=0&&M[cur])hc.add(M[cur].rg)}
function count(){const c=$('#fr-cnt');c.textContent=!$('#fr-q').value?'':(M.length?(cur+1)+' / '+M.length:'None')}
function reveal(i){const x=M[i];if(!x)return;const el=x.rg.startContainer.parentElement;if(el)el.scrollIntoView({block:'center'});const w=$('#wrap');let n=0,last=1e9;
 (function fix(){const r=x.rg.getBoundingClientRect(),wr=w.getBoundingClientRect(),d=r.top-(wr.top+wr.height*.6);if(Math.abs(d)>6&&Math.abs(d)<last&&n++<10){last=Math.abs(d);w.scrollTop+=d;requestAnimationFrame(fix)}})()}
function startIndex(){const c=saved&&ed.contains(saved.startContainer)?saved:null;if(!c)return 0;const i=M.findIndex(x=>x.rg.compareBoundaryPoints(Range.START_TO_START,c)>=0);return i<0?0:i}
function refresh(jump){scan();if(!M.length)cur=-1;else if(jump)cur=startIndex();else cur=Math.max(0,Math.min(cur,M.length-1));paint();count();if(jump&&cur>=0)reveal(cur)}
function step(d){if(!M.length){refresh(true);return}cur=(cur+d+M.length)%M.length;paint();count();reveal(cur)}
function rep(x,t){x.parts.forEach((p,i)=>p.n.replaceData(p.s,p.e-p.s,i===0?t:''))}
function replaceOne(){if(!M.length)refresh(true);if(cur<0||!M[cur]){toast('Nothing to replace');return}const t=$('#fr-r').value,keep=cur;rep(M[cur],t);layout();scan();cur=M.length?Math.min(keep,M.length-1):-1;paint();count();if(cur>=0)reveal(cur);sync()}
function replaceAll(){scan();const n=M.length;if(!n){toast('No matches in this range');return}const t=$('#fr-r').value;for(let i=n-1;i>=0;i--)rep(M[i],t);layout();scan();cur=M.length?0:-1;paint();count();sync();toast('Replaced '+n+(n===1?' match':' matches'))}
function open(){const q=$('#fr-q');const r=saved;if(r&&!r.collapsed&&String(r).length<80&&!/\n/.test(String(r)))q.value=String(r);
 bar.style.top=(document.getElementById('top').getBoundingClientRect().bottom+6)+'px';$('#fr-to').value=$('#fr-to').value||NP();$('#fr-from').value=$('#fr-from').value||1;
 bar.classList.add('on');label();setTimeout(()=>{q.focus();q.select();refresh(true)},40)}
function close(){bar.classList.remove('on');if(hl){hl.clear();hc.clear()}if(cur>=0&&M[cur]){try{const s=getSelection();ed.focus();s.removeAllRanges();s.addRange(M[cur].rg.cloneRange());saved=M[cur].rg.cloneRange()}catch(e){}}}
let tm;const live=()=>{clearTimeout(tm);tm=setTimeout(()=>refresh(true),220)};
$('#fr-q').addEventListener('input',live);$('#fr-case').addEventListener('change',()=>refresh(true));$('#fr-word').addEventListener('change',()=>refresh(true));
$('#fr-q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();step(e.shiftKey?-1:1)}});
$('#fr-scope').addEventListener('change',()=>{$('#fr-pg').style.display=$('#fr-scope').value==='pages'?'inline':'none';label();refresh(true)});
['#fr-from','#fr-to'].forEach(s=>$(s).addEventListener('input',()=>{label();live()}));
$('#fr-next').onclick=()=>step(1);$('#fr-prev').onclick=()=>step(-1);$('#fr-one').onclick=replaceOne;$('#fr-all').onclick=replaceAll;$('#fr-x').onclick=close;
$('#fr-opt').onclick=()=>{bar.classList.toggle('more');label()};
bar.addEventListener('mousedown',e=>{if(!/INPUT|SELECT/.test(e.target.tagName))e.preventDefault()});
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();open()}if(e.key==='Escape'&&bar.classList.contains('on'))close()});
window.openFind=open;

/* ================= Home tab buttons ================= */
(function(){const h=$('#p-home');if(!h)return;
 const ic=p=>'<svg viewBox="0 0 24 24">'+p+'</svg>';
 const mk=(label,html)=>{const g=document.createElement('div');g.className='grp';g.innerHTML='<span class="lb">'+label+'</span>'+html;h.appendChild(g);return g};
 const g1=mk('Case','<button data-case="upper" title="UPPERCASE">AA</button><button data-case="lower" title="lowercase">aa</button><button data-case="title" title="Capitalize Each Word">Aa</button><button data-case="sentence" title="Sentence case: first letter of each sentence">A.</button>');
 g1.querySelectorAll('button').forEach(b=>b.onclick=()=>caseSel(b.dataset.case));
 const g2=mk('Tab','<button id="tabBtn" title="Tab – pushes the text after the cursor forward">'+ic('<path d="M3 12h14M13 7l5 5-5 5M21 5v14"/>')+'</button><button id="btabBtn" title="Remove the tab before the cursor">'+ic('<path d="M21 12H7M11 7l-5 5 5 5M3 5v14"/>')+'</button>');
 $('#tabBtn').onclick=insertTab;$('#btabBtn').onclick=backTab;
 const g3=mk('Find','<button id="findBtn" title="Find and replace">'+ic('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>')+'</button>');$('#findBtn').onclick=open})();
})();
