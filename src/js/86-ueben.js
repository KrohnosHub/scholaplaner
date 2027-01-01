/* --- «Üben» (Build 131): Choral anhören und mitsingen ------------------------------------------------------------------------
   Öffnet die Notator-Datei eines Gesangs in Notators Ansicht «Üben» (#ueben=…, ab Notator Build 528) in einem Rahmen über dem Planer.
   Gleiche Herkunft (krohnoshub.github.io), darum gilt die Google-Anmeldung des Planers auch dort. Sichtbar für alle Rollen, unabhängig vom
   Schalter «Notator-Versionen». Bewusst nicht im Auftrittsmodus: Dort soll nie versehentlich etwas erklingen. */
const UEB_URL='https://krohnoshub.github.io/notator/';
/* Notator-Dateien zur Position; «Sanctus, Agnus Dei» in einer Zeile ergibt zwei. Messteil ohne eigene Datei: nichts (nicht die Datei eines anderen Teils) */
function uebFiles(c,pos){
  const l=ntParse(c&&c.nt),seen=new Set(),out=[];
  gaTeile(pos).forEach(p=>{const pp=partOf(p),own=pp?l.filter(x=>partOf(x.l)===pp):[];
    (own.length?own:pp&&l.some(x=>partOf(x.l))?l.filter(x=>!x.l):pp?l.slice(0,1):l).forEach(x=>{const id=ntMid(x.u);if(id&&!seen.has(id)){seen.add(id);out.push({id,l:x.l||''})}})});
  return out}
const uebHtml=(c,pos,title)=>{const a=uebFiles(c,pos),pp=a.length===1&&partOf(pos);if(pp)title=(NT_PART_NAME[pp]||pos)+' – '+title;return a.map(x=>`<button type="button" class="ueb" data-ueb="${esc(x.id)}" data-ut="${esc(title+(x.l&&a.length>1?' – '+x.l:''))}" title="Anhören und mitsingen (öffnet Notator zum Üben)">♪ Üben${a.length>1&&x.l?' '+esc(x.l):''}</button>`).join('')};
function uebHide(){const e=document.getElementById('ueb');if(!e)return;e.remove();document.body.style.overflow=''}
function uebClose(){if(history.state&&history.state.ueb){history.back();return}uebHide()}
async function uebOpen(id,title){
  uebHide();const el=document.createElement('div');el.id='ueb';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Üben: '+title);
  el.innerHTML='<div class="uebh"><div class="uebt"></div><button class="btn uebx" aria-label="Schliessen">✕ Schliessen</button></div><div class="uebb"><p class="pvmsg">Lade …</p></div>';
  $('.uebt',el).textContent=title;$('.uebx',el).onclick=uebClose;
  document.body.appendChild(el);document.body.style.overflow='hidden';try{history.pushState({ueb:1},'')}catch(e){}
  const b=$('.uebb',el);
  /* Anmeldung im Klick erneuern – der Rahmen selbst öffnet kein Google-Fenster. Ohne Netz trotzdem laden (Notator hat evtl. eine Kopie) */
  try{if(!GD.cached()&&navigator.onLine!==false)await GD.token(true)}catch(e){if(el.isConnected)b.innerHTML=`<p class="pvmsg">Google-Anmeldung nicht möglich (${esc(e&&e.message||e)}).</p>`;return}
  if(!el.isConnected)return;
  const f=document.createElement('iframe');f.title='Notator: '+title;f.allow='autoplay; screen-wake-lock; fullscreen';
  f.src=UEB_URL+'#ueben='+encodeURIComponent(id)+'&titel='+encodeURIComponent(title);
  b.replaceChildren(f);f.onload=()=>{try{f.contentWindow.focus()}catch(e){}}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ueb]');if(!b)return;e.preventDefault();e.stopPropagation();uebOpen(b.dataset.ueb,b.dataset.ut||'')},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('ueb'))uebClose()});
window.addEventListener('message',e=>{const f=$('#ueb iframe');if(f&&e.source===f.contentWindow&&e.origin===location.origin&&e.data==='notator-ueben-zu')uebClose()});
window.addEventListener('popstate',()=>{if(document.getElementById('ueb'))uebHide()});
