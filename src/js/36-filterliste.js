/* ---------- Eigene Auswahlliste für die Spaltenfilter (statt <datalist>: Handy-Browser zeigen sie gar nicht oder nur als leere Chips über der Tastatur) ---------- */
const TFV={};            /* Werte je Tabelle: TFV['g'][Spalte] */
const TF_MAX=200;        /* so viele Einträge höchstens auf einmal zeigen */
let _tfBox=null,_tfInp=null,_tfAll=true;
/* Kurze Listen am Touchgerät ohne Bildschirmtastatur öffnen */
const tfNoKb=n=>n>0&&n<=25&&typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
function tfMatches(vals,q){const n=norm(q);return n?vals.filter(v=>norm(v).includes(n)):vals}
function tfHide(){if(_tfInp)_tfInp.setAttribute('aria-expanded','false');if(_tfBox){_tfBox.remove();_tfBox=null}_tfInp=null}
function tfPick(v){const i=_tfInp;if(!i)return;tfHide();i.value=v;i.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:'tf'}));
  if(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches)i.blur();else i.focus()}
function tfPos(){
  if(!_tfBox||!_tfInp)return;
  if(!_tfInp.isConnected)return tfHide();
  const r=_tfInp.getBoundingClientRect(),vv=window.visualViewport,vh=vv?vv.height:innerHeight,off=vv?vv.offsetTop:0,W=document.documentElement.clientWidth;
  /* Feld (noch) ausserhalb des sichtbaren Bereichs, z. B. während die Tastatur aufgeht: nur ausblenden */
  const s=_tfBox.style,aus=r.bottom<off||r.top>off+vh||r.right<0||r.left>W;s.visibility=aus?'hidden':'';if(aus)return;
  const below=off+vh-r.bottom-8,above=r.top-off-8;
  s.minWidth=Math.min(Math.max(r.width,150),W-8)+'px';s.maxWidth=(W-8)+'px';s.maxHeight='none';
  const need=_tfBox.scrollHeight+2,down=below>=Math.min(need,220)||below>=above;
  s.maxHeight=Math.max(90,Math.min(down?below:above,420))+'px';
  const h=_tfBox.offsetHeight;
  s.top=(down?r.bottom+2:Math.max(off+4,r.top-h-2))+'px';
  s.left=Math.max(4,Math.min(r.left,W-_tfBox.offsetWidth-4))+'px'}
function tfShow(inp,all){
  const vals=(TFV[inp.dataset.p]||[])[+inp.dataset.c];if(!vals||!vals.length)return tfHide();
  _tfAll=all;const l=tfMatches(vals,all?'':inp.value);
  if(_tfInp&&_tfInp!==inp)tfHide();
  if(!l.length)return tfHide();
  if(!_tfBox){_tfBox=document.createElement('div');_tfBox.className='acbox tfbox';_tfBox.id='tfbox';_tfBox.setAttribute('role','listbox');document.body.appendChild(_tfBox);
    const keep=e=>e.preventDefault();_tfBox.addEventListener('pointerdown',keep);_tfBox.addEventListener('mousedown',keep);
    _tfBox.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)tfPick(b.dataset.v)})}
  _tfInp=inp;inp.setAttribute('aria-expanded','true');
  const cur=inp.value;
  _tfBox.innerHTML=(cur?'<button type="button" class="aci tfall" role="option" tabindex="-1" data-v="">✕ Filter löschen</button>':'')
    +l.slice(0,TF_MAX).map(v=>`<button type="button" class="aci" role="option" tabindex="-1" aria-selected="${v===cur}" data-v="${esc(v)}">${esc(v)}</button>`).join('')
    +(l.length>TF_MAX?`<div class="aci muted small">… ${l.length-TF_MAX} weitere – tippen zum Eingrenzen</div>`:'');
  _tfBox.scrollTop=0;tfPos()}
const tfIs=t=>!!(t&&t.classList&&t.classList.contains('cf'));
document.addEventListener('focusin',e=>{if(tfIs(e.target))tfShow(e.target,true);else if(!(e.target.closest&&e.target.closest('.tfbox')))tfHide()});
document.addEventListener('click',e=>{if(tfIs(e.target)&&!_tfBox)tfShow(e.target,true)});
document.addEventListener('input',e=>{if(tfIs(e.target)&&e.detail!=='tf')tfShow(e.target,false)});
document.addEventListener('pointerdown',e=>{if(_tfBox&&!tfIs(e.target)&&!(e.target.closest&&e.target.closest('.tfbox')))tfHide()},true);
document.addEventListener('keydown',e=>{
  if(!tfIs(e.target))return;
  if(!_tfBox){if(e.key==='ArrowDown'){e.preventDefault();tfShow(e.target,true)}return}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();tfHide();return}
  if(e.key==='Tab'){tfHide();return}
  const bs=[..._tfBox.querySelectorAll('[data-v]')],i=bs.findIndex(b=>b.classList.contains('on'));
  if(e.key==='Enter'){if(i>=0){e.preventDefault();tfPick(bs[i].dataset.v)}else tfHide();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=e.key==='ArrowDown'?(i+1)%bs.length:(i<=0?bs.length:i)-1;
    bs.forEach((b,k)=>b.classList.toggle('on',k===n));bs[n].scrollIntoView({block:'nearest'})}},true);
document.addEventListener('scroll',e=>{if(_tfBox&&e.target!==_tfBox)tfPos()},true);
window.addEventListener('resize',()=>tfPos());
if(window.visualViewport){visualViewport.addEventListener('resize',tfPos);visualViewport.addEventListener('scroll',tfPos)}

