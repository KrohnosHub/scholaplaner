/* --- Eigener PDF-Viewer (Build 94): Noten-PDFs aus Drive/Offline-Kopie im Planer anzeigen.
   Kein Drive-App-Popup, Vollbild, gut sichtbare Leiste mit Titel und grossem «Schliessen». Fallback: Link normal öffnen. --- */
const PDFJS_BASE='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const PV={doc:null,zoom:1,gen:0,title:''};
let _pvLib=null;
function pvLib(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  return _pvLib||(_pvLib=new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=PDFJS_BASE+'pdf.min.js';
    s.onload=()=>{if(!window.pdfjsLib){_pvLib=null;return rej(new Error('PDF-Bibliothek fehlt'))}window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_BASE+'pdf.worker.min.js';res(window.pdfjsLib)};
    s.onerror=()=>{_pvLib=null;rej(new Error('PDF-Bibliothek nicht erreichbar (offline?)'))};
    document.head.appendChild(s)}))}
/* Build 113: Die Kopie auf dem Gerät gilt nur, solange die Datei in Drive nicht neuer ist (Notator ersetzt PDFs unter gleicher ID).
   Ohne Netz, ohne Anmeldung oder bei langsamer Verbindung (> 2 s) sofort die Kopie – der Abgleich läuft dann im Hintergrund fertig. */
const pvChecked=new Map(),PV_FRESH_MS=60000;
async function pvFresh(id){
  const u='https://www.googleapis.com/drive/v3/files/'+id;
  const mt=(await (await GD.fetch(u+'?fields=modifiedTime',{},false)).json()).modifiedTime||'';
  if(!mt)return null;
  if((LS.get('sp.offmod',{}))[id]===mt){pvChecked.set(id,Date.now());return null}
  const b=await (await GD.fetch(u+'?alt=media',{},false)).blob();if(!b.size)return null;
  await idbSet('pdf:'+id,b);const m=LS.get('sp.offmod',{});m[id]=mt;LS.set('sp.offmod',m);pvChecked.set(id,Date.now());
  return b}
async function pvBytes(id){
  const b=await idbGet('pdf:'+id);
  if(b&&b.size){
    if(Date.now()-(pvChecked.get(id)||0)<PV_FRESH_MS||!GD.cached()||navigator.onLine===false||(typeof NET!=='undefined'&&!NET.ok))return await b.arrayBuffer();
    const n=await Promise.race([pvFresh(id).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),2000))]);
    return await (n||b).arrayBuffer()}
  const r=await GD.fetch('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media',{},false);
  return await r.arrayBuffer()}
const pvIsOpen=()=>!!document.getElementById('pv');
function pvHide(){
  const el=document.getElementById('pv');if(el)el.remove();
  PV.gen++;if(PV.doc){try{PV.doc.destroy()}catch(e){}PV.doc=null}
  document.body.style.overflow=$('#au')?'hidden':'';
  try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen()}catch(e){}}
function pvClose(){if(history.state&&history.state.pv){history.back();return}pvHide()}
async function pvRender(){
  const my=++PV.gen,box=$('#pvb');if(!box||!PV.doc)return;
  box.innerHTML='';const w=Math.max(200,box.clientWidth-16),hh=Math.max(200,box.clientHeight-20),dpr=Math.min(window.devicePixelRatio||1,2.5);
  for(let i=1;i<=PV.doc.numPages;i++){
    const pg=await PV.doc.getPage(i);if(my!==PV.gen)return;
    const v0=pg.getViewport({scale:1}),fit=Math.min(w/v0.width,hh/v0.height),sc=fit*PV.zoom,cssW=v0.width*sc,vp=pg.getViewport({scale:sc*dpr});
    const c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);
    c.style.width=cssW+'px';c.style.height=(vp.height/dpr)+'px';box.appendChild(c);
    await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise}}
async function pvOpen(id,title,url){
  const fallback=()=>{if(url)window.open(url,'_blank','noopener')};
  let el=document.getElementById('pv');if(el)el.remove();
  el=document.createElement('div');el.id='pv';
  el.innerHTML=`<div class="pvh"><div class="pvt" id="pvt"></div><div class="pvz"><button class="btn" id="pvm" aria-label="Verkleinern">−</button><button class="btn" id="pvw" aria-label="Ganze Seite">⤢</button><button class="btn" id="pvp" aria-label="Vergrössern">+</button></div><button class="btn pvx" id="pvx">✕ Schliessen</button></div><div class="pvb" id="pvb"><p class="pvmsg" id="pvmsg">Lade …</p></div>`;
  $('#pvt',el).textContent=title||'PDF';
  document.body.appendChild(el);document.body.style.overflow='hidden';PV.zoom=1;PV.title=title||'';
  try{history.pushState({pv:1},'')}catch(e){}
  try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch(e){}
  $('#pvx',el).onclick=pvClose;
  const zoom=z=>{PV.zoom=Math.min(4,Math.max(.5,z));pvRender()};
  $('#pvm',el).onclick=()=>zoom(PV.zoom-.25);$('#pvp',el).onclick=()=>zoom(PV.zoom+.25);$('#pvw',el).onclick=()=>zoom(1);
  try{
    const [lib,buf]=await Promise.all([pvLib(),pvBytes(id)]);
    if(!document.getElementById('pv')||document.getElementById('pv')!==el)return;
    if(String.fromCharCode(...new Uint8Array(buf.slice(0,5)))!=='%PDF-')throw new Error('keine PDF-Datei');
    PV.doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;
    await pvRender()
  }catch(e){
    console.warn('pdf-viewer',e);
    if(document.getElementById('pv')===el){pvHide();try{if(history.state&&history.state.pv)history.back()}catch(x){}}
    toast('PDF nicht im Planer anzeigbar ('+(e&&e.message||e)+') – öffne in Drive');fallback()}}
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||LS.get('sp.pdfv',true)===false)return;
  const a=e.target.closest&&e.target.closest('a.l1,a.pmb');if(!a)return;
  const id=a.dataset.id||driveId(a.getAttribute('href'));if(!id)return;
  e.preventDefault();pvOpen(id,(a.textContent||'').replace(/\s*✓\s*$/,'').trim(),a.dataset.off?'':a.getAttribute('href'))});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pvIsOpen()){e.stopImmediatePropagation();pvClose()}},true);
window.addEventListener('popstate',()=>{if(pvIsOpen())pvHide()});
function pvCard(){return `<div class="card"><h2>PDF-Ansicht</h2><label class="small"><input type="checkbox" id="pvon" ${LS.get('sp.pdfv',true)===false?'':'checked'}> Noten-PDFs im Planer anzeigen (Vollbild, ohne Drive-App)</label><p class="small muted">Aus: Links öffnen wie bisher in Drive.</p></div>`}
function bindPv(){const c=$('#pvon');if(c)c.onchange=()=>LS.set('sp.pdfv',c.checked)}
