/* --- Auftrittsmodus (Build 101): Noten aller Stücke eines Festes im Vollbild, Fusszeile mit Vorher/Nächstes, Ablaufliste.
   Organisten/Admin: Orgelnoten oder Choralnoten (umschaltbar); Mitglieder: Choralnoten. Stücke ohne Noten erscheinen als Titelseite. --- */
const AU={ev:null,items:[],i:0,mode:'on',alt:0,zoom:1,gen:0,cache:new Map()};
function auItems(ev){
  const t=getTermin(ev),reg=REG();
  return t.rows.filter(r=>(r.t||r.n||r.k==='O')&&okind(r)!=='OX').map(r=>{
    const c=(isChant(r)||r.k==='C')?lookupChant(r,reg):null;
    const pick=f=>c&&c[f]?linksFor(c[f],r.p).map((x,i,a)=>({u:x.u,n:lnkName(a,i,f==='on'?'Orgel':'Choral')})):[];
    return {r,pos:r.p||'',nr:rowNr(r),title:rowTitle(r),org:r.o||'',hint:r.h||'',chant:!!c||isChant(r)||r.k==='C',on:canOrgan()?pick('on'):[],cn:pick('cn')}})}
/* Dateien des Stücks im gewählten Modus; Rückfall auf die andere Sorte (mit Hinweis) */
function auFiles(it){
  const first=AU.mode==='on'&&canOrgan()?'on':'cn',second=first==='on'?'cn':(canOrgan()?'on':'');
  if(it[first].length)return {files:it[first],kind:first,fb:false};
  if(second&&it[second].length)return {files:it[second],kind:second,fb:true};
  return {files:[],kind:first,fb:false}}
const auIsOpen=()=>!!document.getElementById('au');
async function auBytes(id){
  if(AU.cache.has(id))return AU.cache.get(id).slice(0);
  const b=await pvBytes(id);AU.cache.set(id,b.slice(0));
  if(AU.cache.size>8)AU.cache.delete(AU.cache.keys().next().value);
  return b}
function auPre(i){const it=AU.items[i];if(!it)return;const f=auFiles(it).files[0];const id=f&&driveId(f.u);if(id&&!AU.cache.has(id))auBytes(id).catch(()=>{})}
function auTitleOf(it){return (it.pos?it.pos+': ':'')+(it.nr?it.nr+' ':'')+it.title}
async function auRender(it,fl){
  const my=++AU.gen,box=$('#aub');if(!box)return;box.innerHTML='';box.scrollTop=0;
  const f=fl.files[AU.alt]||fl.files[0],id=driveId(f.u);
  const fail=m=>{box.innerHTML=`<p class="pvmsg">${esc(m)}<br><a class="btn" href="${esc(f.u)}" target="_blank" rel="noopener">In Drive öffnen</a></p>`};
  if(!id){fail('Keine Drive-Datei.');return}
  box.innerHTML='<p class="pvmsg">Lade …</p>';
  try{
    const [lib,buf]=await Promise.all([pvLib(),auBytes(id)]);if(my!==AU.gen)return;
    if(String.fromCharCode(...new Uint8Array(buf.slice(0,5)))!=='%PDF-'){fail('Keine PDF-Datei.');return}
    const doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;if(my!==AU.gen){doc.destroy();return}
    box.innerHTML='';const w=Math.max(200,box.clientWidth-16),hh=Math.max(200,box.clientHeight-20),dpr=Math.min(window.devicePixelRatio||1,2.5);
    for(let n=1;n<=doc.numPages;n++){
      const pg=await doc.getPage(n);if(my!==AU.gen){doc.destroy();return}
      const v0=pg.getViewport({scale:1}),fit=Math.min(w/v0.width,hh/v0.height),sc=fit*AU.zoom,cssW=v0.width*sc,vp=pg.getViewport({scale:sc*dpr});
      const c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);
      c.style.width=cssW+'px';c.style.height=(vp.height/dpr)+'px';box.appendChild(c);
      await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise}
    setTimeout(()=>{try{doc.destroy()}catch(e){}},0)
  }catch(e){if(my===AU.gen)fail('PDF nicht ladbar ('+(e&&e.message||e)+')')}}
function auShow(i,keepAlt){
  if(i<0||i>=AU.items.length)return;
  AU.i=i;if(!keepAlt)AU.alt=0;
  const it=AU.items[i],fl=auFiles(it),prev=AU.items[i-1],next=AU.items[i+1];
  $('#aut').innerHTML=`<b>${esc(AU.ev.n)}</b><span class="aus">${i+1} / ${AU.items.length}</span>`;
  const tabs=fl.files.length>1?`<span class="aufl">${fl.files.map((f,k)=>`<button class="btn sm${k===AU.alt?' pri':''}" data-alt="${k}">${esc(f.n)}</button>`).join('')}</span>`:'';
  $('#aui').innerHTML=`<span class="aup">${esc(it.pos)}</span>${it.nr?`<span class="aunr">${esc(it.nr)}</span>`:''}<span class="aut2">${esc(it.title)}</span>${fl.fb?`<span class="aufb">${fl.kind==='on'?'Orgelnoten':'Choralnoten'} (keine ${AU.mode==='on'?'Orgel':'Choral'}noten hinterlegt)</span>`:''}${tabs}`;
  const nb=(b,o,lab)=>{b.disabled=!o;b.innerHTML=o?`<span class="aul1">${lab}</span><span class="aul2">${esc(auTitleOf(o))}</span>`:`<span class="aul1">${lab}</span><span class="aul2">–</span>`};
  nb($('#aup'),prev,'◀ Vorher');nb($('#aun'),next,'Nächstes ▶');
  document.querySelectorAll('#aum [data-m]').forEach(b=>b.classList.toggle('pri',b.dataset.m===AU.mode));
  if(fl.files.length)auRender(it,fl);
  else{AU.gen++;$('#aub').innerHTML=`<div class="autp"><div class="autpp">${esc(it.pos)}</div>${it.nr?`<div class="autpn">${esc(it.nr)}</div>`:''}<div class="autpt">${esc(it.title)}</div>${it.hint?`<div class="autpo">${esc(it.hint)}</div>`:''}${it.org?`<div class="autpo">Orgel: ${esc(it.org)}</div>`:''}${it.chant?'<div class="autpm">Keine Noten hinterlegt</div>':''}</div>`}
  auPre(i+1);auPre(i-1)}
function auList(){
  const l=$('#aul');if(!l)return;
  if(!l.hidden){l.hidden=true;return}
  l.innerHTML=`<div class="aulh"><b>Ablauf</b><button class="btn sm" id="aulx">✕</button></div>`+AU.items.map((it,k)=>{const fl=auFiles(it);return `<button class="aulr${k===AU.i?' cur':''}" data-k="${k}"><span class="aulp">${esc(it.pos)}</span><span class="aulnr">${esc(it.nr)}</span><span class="ault">${esc(it.title)}</span><span class="aulm">${fl.files.length?'♪':''}</span></button>`}).join('');
  l.hidden=false;const c=l.querySelector('.cur');if(c)c.scrollIntoView({block:'center'})}
function auHide(){
  const el=document.getElementById('au');if(el)el.remove();AU.gen++;
  document.body.style.overflow='';playWake(false);
  try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen()}catch(e){}}
function auClose(){if(history.state&&history.state.au){history.back();return}auHide()}
function playOpen(key){
  const ev=evByKey[key];if(!ev)return;
  AU.ev=ev;AU.items=auItems(ev);AU.i=0;AU.alt=0;AU.zoom=1;AU.cache.clear();
  AU.mode=canOrgan()?LS.get('sp.aumode','on'):'cn';
  let el=document.getElementById('au');if(el)el.remove();
  el=document.createElement('div');el.id='au';
  el.innerHTML=`<div class="auh"><button class="btn pvx" id="aux">✕ Schliessen</button><div class="aut" id="aut"></div>
    ${canOrgan()?`<span class="aum" id="aum"><button class="btn" data-m="on">Orgel</button><button class="btn" data-m="cn">Choral</button></span>`:''}
    <span class="auz"><button class="btn" id="aum1" aria-label="Verkleinern">−</button><button class="btn" id="auw" aria-label="Ganze Seite">⤢</button><button class="btn" id="aup1" aria-label="Vergrössern">+</button><button class="btn" id="aulb">≡ Ablauf</button></span></div>
    <div class="aui" id="aui"></div><div class="aub" id="aub"></div>
    <div class="auf"><button class="aun" id="aup"></button><button class="aun" id="aun"></button></div><div class="aul" id="aul" hidden></div>`;
  document.body.appendChild(el);document.body.style.overflow='hidden';
  if(!AU.items.length){$('#aub').innerHTML='<p class="pvmsg">Noch keine Zeilen im Plan.</p>';$('#aux').onclick=auClose;return}
  try{history.pushState({au:1},'')}catch(e){}
  try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch(e){}
  playWake(true);
  el.onclick=e=>{
    const t=e.target;
    if(t.closest('#aux')){auClose();return}
    if(t.closest('#aup')){auShow(AU.i-1);return}
    if(t.closest('#aun')){auShow(AU.i+1);return}
    if(t.closest('#aulb')||t.closest('#aulx')){auList();return}
    const m=t.closest('[data-m]');if(m){AU.mode=m.dataset.m;LS.set('sp.aumode',AU.mode);auShow(AU.i);return}
    const a=t.closest('[data-alt]');if(a){AU.alt=+a.dataset.alt;auShow(AU.i,true);return}
    const r=t.closest('.aulr');if(r){$('#aul').hidden=true;auShow(+r.dataset.k);return}
    const z=z=>{AU.zoom=Math.min(4,Math.max(.5,z));auShow(AU.i,true)};
    if(t.closest('#aum1'))z(AU.zoom-.25);else if(t.closest('#aup1'))z(AU.zoom+.25);else if(t.closest('#auw'))z(1)};
  /* beim Start: erstes Stück mit Noten */
  const s=AU.items.findIndex(it=>auFiles(it).files.length);auShow(s<0?0:s)}
document.addEventListener('keydown',e=>{if(!auIsOpen())return;
  if(e.key==='Escape'){e.stopImmediatePropagation();const l=$('#aul');if(l&&!l.hidden)l.hidden=true;else auClose()}
  else if(e.key==='ArrowRight'){auShow(AU.i+1)}else if(e.key==='ArrowLeft'){auShow(AU.i-1)}},true);
window.addEventListener('popstate',()=>{if(auIsOpen())auHide()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&auIsOpen())playWake(true)});
