/* Quillo – Paragraph layout (like WPS "Paragraph Layout"):
   switch it on, tap a paragraph, then slide the blue handles to change the space before / after it,
   its left / right indent and its first-line indent. Values are written as normal paragraph formatting. */
(function(){
const $=s=>document.querySelector(s);
const BL=/^(P|DIV|H[1-6])$/;
let on=false,cur=null,drag=null,last='';
try{on=localStorage.getItem('quillo-playout')==='1'}catch(e){}
const css=document.createElement('style');css.textContent=`
#play{position:fixed;inset:0;pointer-events:none;z-index:36;display:none}#play.on{display:block}
#play .fr{position:absolute;border:1.5px solid #1e88ff;box-sizing:border-box;border-radius:2px}
#play .sp{position:absolute;box-sizing:border-box;background:rgba(30,136,255,.12)}
#play .sp.b{border-top:1.5px dashed #1e88ff}#play .sp.a{border-bottom:1.5px dashed #1e88ff}
#play .h{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center}
#play .h i{display:block;pointer-events:none}
#play .h .up{width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;border-bottom:17px solid #1e88ff}
#play .h .dn{width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;border-top:17px solid #1e88ff}
#play .h .bar{width:9px;height:30px;border-radius:5px;background:#1e88ff;box-shadow:0 1px 4px #0006}
#play .h .fl{width:15px;height:15px;background:#1e88ff;transform:rotate(45deg);border:2px solid #fff;box-shadow:0 1px 4px #0006}
#play .tip{position:absolute;background:#1e88ff;color:#fff;font:600 12px system-ui,sans-serif;padding:5px 10px;border-radius:999px;box-shadow:0 3px 10px #0006;white-space:nowrap;display:none;transform:translate(-50%,-135%)}
.plsw{position:relative;width:54px;height:30px;display:inline-block;vertical-align:middle}.plsw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;z-index:2;cursor:pointer}
.plsw i{position:absolute;inset:0;background:#9aa3b5;border-radius:30px;transition:background .15s}.plsw i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .15s;box-shadow:0 1px 3px #0005}
.plsw input:checked+i{background:#1e88ff}.plsw input:checked+i::after{left:27px}`;
document.head.appendChild(css);
const root=document.createElement('div');root.id='play';
root.innerHTML='<div class="sp b"></div><div class="sp a"></div><div class="fr"></div>'+
 '<div class="h" data-h="top"><i class="up"></i></div><div class="h" data-h="bot"><i class="dn"></i></div>'+
 '<div class="h" data-h="left"><i class="bar"></i></div><div class="h" data-h="right"><i class="bar"></i></div><div class="h" data-h="first"><i class="fl"></i></div><div class="tip"></div>';
document.body.appendChild(root);
const q=s=>root.querySelector(s),spB=q('.sp.b'),spA=q('.sp.a'),fr=q('.fr'),tip=q('.tip'),H={};root.querySelectorAll('.h').forEach(h=>H[h.dataset.h]=h);

/* which paragraph(s) are we editing: the ones at the cursor / in the selection */
function blockOf(){const r=saved;if(!r||!ed.contains(r.startContainer))return null;let n=r.startContainer;n=n.nodeType===3?n.parentElement:n;
 while(n&&n!==ed&&!BL.test(n.tagName))n=n.parentElement;
 if(!n||n===ed||n.dataset.toc||n.closest('[data-toc]')||n.classList.contains('sb')||n.classList.contains('pb'))return null;
 if(n.querySelector('p,div,h1,h2,h3,h4,h5,h6,table'))return null;return n}
function targets(){const r=saved;if(!r||r.collapsed||!cur)return cur?[cur]:[];const t=[...ed.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6')].filter(b=>BL.test(b.tagName)&&!b.dataset.toc&&!b.closest('[data-toc]')&&!b.classList.contains('sb')&&!b.classList.contains('pb')&&!b.querySelector('p,div,h1,h2,h3,h4,h5,h6,table')&&r.intersectsNode(b));return t.length?t:[cur]}
const dialogOpen=()=>document.querySelector('#tocdlg.on,#capdlg.on,#iedit.on,#frbar.on');
function geom(b){const PR=paper.getBoundingClientRect(),k=PR.width/paper.offsetWidth,r=b.getBoundingClientRect(),cs=getComputedStyle(b);
 return{k,r,pt:parseFloat(cs.paddingTop)||0,pb:parseFloat(cs.paddingBottom)||0,ml:parseFloat(cs.marginLeft)||0,mr:parseFloat(cs.marginRight)||0,ti:parseFloat(cs.textIndent)||0}}
const px2=(el,x,y)=>{el.style.left=x+'px';el.style.top=y+'px'};
function tick(){
 if(!on||dialogOpen()||!cur||!cur.isConnected||(document.getElementById('isel')&&document.getElementById('isel').classList.contains('on'))){if(root.classList.contains('on')){root.classList.remove('on');last=''}requestAnimationFrame(tick);return}
 const g=geom(cur),r=g.r,k=g.k,key=[r.left,r.top,r.right,r.bottom,g.pt,g.pb,g.ml,g.mr,g.ti,innerHeight].map(v=>Math.round(v*2)).join();
 if(!root.classList.contains('on')){root.classList.add('on');last=''}
 if(key!==last){last=key;const ft=r.top+g.pt*k,fb=r.bottom-g.pb*k;
  Object.assign(fr.style,{left:r.left+'px',top:ft+'px',width:r.width+'px',height:Math.max(2,fb-ft)+'px'});
  Object.assign(spB.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:g.pt*k+'px',display:g.pt>0.5?'block':'none'});
  Object.assign(spA.style,{left:r.left+'px',top:fb+'px',width:r.width+'px',height:g.pb*k+'px',display:g.pb>0.5?'block':'none'});
  const vis0=Math.max(ft,95),vis1=Math.min(fb,innerHeight-130),mid=vis1>vis0?(vis0+vis1)/2:(ft+fb)/2;
  px2(H.top,(r.left+r.right)/2,r.top-4);px2(H.bot,(r.left+r.right)/2,r.bottom+4);px2(H.left,r.left,mid);px2(H.right,r.right,mid);px2(H.first,r.left+g.ti*k,ft+2)}
 requestAnimationFrame(tick)}
requestAnimationFrame(tick);
const pt=px=>(px*0.75).toFixed(1).replace(/\.0$/,'')+' pt',inch=px=>(px/96).toFixed(2)+'″';
function showTip(h,txt){const b=H[h].getBoundingClientRect();tip.textContent=txt;tip.style.display='block';tip.style.left=(b.left+b.width/2)+'px';tip.style.top=(b.top+b.height/2)+'px'}
root.addEventListener('pointerdown',e=>{const h=e.target.closest('.h');if(!h||!cur)return;e.preventDefault();h.setPointerCapture(e.pointerId);const g=geom(cur);
 drag={h:h.dataset.h,x0:e.clientX,y0:e.clientY,k:g.k,pt:g.pt,pb:g.pb,ml:g.ml,mr:g.mr,ti:g.ti,all:targets()}});
root.addEventListener('pointermove',e=>{if(!drag)return;const d=drag,dx=(e.clientX-d.x0)/d.k,dy=(e.clientY-d.y0)/d.k;let tx='';
 const snapS=v=>Math.round(v*0.75*2)/2/0.75,snapI=v=>Math.round(v/4.8)*4.8,W=paper.offsetWidth-mg.l-mg.r;
 if(d.h==='top'){const v=Math.max(0,Math.min(240,snapS(d.pt-dy)));d.all.forEach(b=>b.style.paddingTop=v+'px');tx='Space before '+pt(v)}
 else if(d.h==='bot'){const v=Math.max(0,Math.min(240,snapS(d.pb+dy)));d.all.forEach(b=>b.style.paddingBottom=v+'px');tx='Space after '+pt(v)}
 else if(d.h==='left'){const v=Math.max(0,Math.min(W*0.8,snapI(d.ml+dx)));d.all.forEach(b=>b.style.marginLeft=v+'px');tx='Left indent '+inch(v)}
 else if(d.h==='right'){const v=Math.max(0,Math.min(W*0.8,snapI(d.mr-dx)));d.all.forEach(b=>b.style.marginRight=v+'px');tx='Right indent '+inch(v)}
 else{const v=Math.max(-d.ml,Math.min(W*0.8,snapI(d.ti+dx)));d.all.forEach(b=>b.style.textIndent=v+'px');tx=(v<0?'Hanging ':'First line ')+inch(Math.abs(v))}
 showTip(d.h,tx);last='';sync()});
const end=()=>{if(!drag)return;drag=null;tip.style.display='none';sync()};root.addEventListener('pointerup',end);root.addEventListener('pointercancel',end);

/* follow the cursor */
function follow(){const b=blockOf();if(b)cur=b}
document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&ed.contains(s.anchorNode))follow()});
ed.addEventListener('pointerup',()=>setTimeout(follow,30));ed.addEventListener('input',follow);

/* Home tab switch */
const h=$('#p-home');
if(h){const g=document.createElement('div');g.className='grp';g.innerHTML='<span class="lb">Paragraph layout</span><label class="plsw"><input type="checkbox" id="plOn"><i></i></label>';h.appendChild(g);
 const c=g.querySelector('input');c.checked=on;
 c.addEventListener('change',()=>{on=c.checked;try{localStorage.setItem('quillo-playout',on?'1':'0')}catch(e){}
  if(on){follow();if(!cur)toast('Tap a paragraph, then slide the blue handles');else toast('Slide ▲▼ for spacing, ◀▶ for indents')}else{root.classList.remove('on')}})}
window.setParagraphLayout=v=>{on=!!v;const c=$('#plOn');if(c)c.checked=on};
})();
