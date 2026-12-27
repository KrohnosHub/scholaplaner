/* --- Auftrittsmodus (Build 101): Noten aller Stücke eines Festes im Vollbild, Fusszeile mit Vorher/Nächstes, Ablaufliste.
   Build 112: im Querformat zwei Seiten nebeneinander (Knopf ▯▯, je Gerät gemerkt).
   Organisten/Admin: Orgelnoten oder Choralnoten (umschaltbar); Mitglieder: Choralnoten. Stücke ohne Noten erscheinen als Titelseite. --- */
const AU={ev:null,items:[],i:0,mode:'on',alt:0,zoom:1,gen:0,cache:new Map(),dbl:true,n:0,size:''};
/* Doppelseite: nur im Querformat; Paare 1–2, 3–4 …; eine querformatige Seite steht allein */
const auLand=()=>{const b=$('#aub');return !!b&&window.innerWidth>window.innerHeight&&b.clientWidth>=560};
const auDouble=()=>AU.dbl&&auLand();
function auPairs(sizes,dbl){
  const rows=[];
  sizes.forEach((s,i)=>{const last=rows[rows.length-1];
    if(dbl&&last&&last.length===1&&!last.wide&&s.w<=s.h)last.push(i);
    else{const r=[i];if(s.w>s.h)r.wide=true;rows.push(r)}});
  return rows.map(r=>r.slice())}
function auDblBtn(){const b=$('#audb');if(!b)return;b.hidden=!auLand()||AU.n<2;b.classList.toggle('pri',AU.dbl);b.setAttribute('aria-pressed',AU.dbl)}
function auItems(ev){
  const t=getTermin(ev),reg=REG();
  return t.rows.filter(r=>(r.t||r.n||r.k==='O')&&okind(r)!=='OX').map(r=>{
    const c=(isChant(r)||r.k==='C')?lookupChant(r,reg):null;
    const pick=f=>{if(!(c&&c[f]))return [];const o=linksOrOld(c[f],r.p);return o.l.map((x,i,a)=>({u:x.u,n:lnkName(a,i,f==='on'?'Orgel':'Choral'),old:o.old}))};
    return {r,pos:r.p||'',nr:rowNr(r),title:rowTitle(r),org:canOrgan()?r.o||'':'',hint:r.h||'',chant:!!c||isChant(r)||r.k==='C',on:canOrgan()?pick('on'):[],cn:pick('cn')}})}
/* Dateien des Stücks im gewählten Modus; Rückfall auf die andere Sorte (mit Hinweis) */
function auFiles(it){
  const first=AU.mode==='on'&&canOrgan()?'on':'cn',second=first==='on'?'cn':(canOrgan()?'on':'');
  const cur=a=>a.length&&!a[0].old;
  if(cur(it[first]))return {files:it[first],kind:first,fb:false,old:false};
  if(second&&cur(it[second]))return {files:it[second],kind:second,fb:true,old:false};
  /* Build 119: keine aktuelle Fassung → alte Version anzeigen (mit Warnung) */
  if(it[first].length)return {files:it[first],kind:first,fb:false,old:true};
  if(second&&it[second].length)return {files:it[second],kind:second,fb:true,old:true};
  return {files:[],kind:first,fb:false}}
const auIsOpen=()=>!!document.getElementById('au');
async function auBytes(id){
  if(AU.cache.has(id))return AU.cache.get(id).slice(0);
  const b=await pvBytes(id);AU.cache.set(id,b.slice(0));
  if(AU.cache.size>8)AU.cache.delete(AU.cache.keys().next().value);
  return b}
function auPre(i){const it=AU.items[i];if(!it)return;const f=auFiles(it).files[0];const id=f&&driveId(f.u);if(id&&!AU.cache.has(id))auBytes(id).catch(()=>{})}
function auTitleOf(it){return (it.pos?it.pos+': ':'')+(it.nr?it.nr+' ':'')+it.title}
async function auRender(it,fl,keep){
  const my=++AU.gen,box=$('#aub');if(!box)return;const at=keep&&box.scrollHeight?box.scrollTop/box.scrollHeight:0;box.innerHTML='';box.scrollTop=0;AU.n=0;AU.size=box.clientWidth+'x'+box.clientHeight;auDblBtn();
  const f=fl.files[AU.alt]||fl.files[0],id=driveId(f.u);
  const fail=m=>{box.innerHTML=`<p class="pvmsg">${esc(m)}<br><a class="btn" href="${esc(f.u)}" target="_blank" rel="noopener">In Drive öffnen</a></p>`};
  if(!id){fail('Keine Drive-Datei.');return}
  box.innerHTML='<p class="pvmsg">Lade …</p>';
  try{
    const [lib,buf]=await Promise.all([pvLib(),auBytes(id)]);if(my!==AU.gen)return;
    if(String.fromCharCode(...new Uint8Array(buf.slice(0,5)))!=='%PDF-'){fail('Keine PDF-Datei.');return}
    const doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;if(my!==AU.gen){doc.destroy();return}
    AU.n=doc.numPages;auDblBtn();
    const pages=[],sizes=[];
    for(let n=1;n<=doc.numPages;n++){const pg=await doc.getPage(n);if(my!==AU.gen){doc.destroy();return}
      const v=pg.getViewport({scale:1});pages.push(pg);sizes.push({w:v.width,h:v.height})}
    const dbl=auDouble(),rows=auPairs(sizes,dbl);
    box.innerHTML='';box.classList.toggle('dbl',dbl&&AU.zoom<=1&&rows.length>1);
    const w=Math.max(200,box.clientWidth-16),hh=Math.max(200,box.clientHeight-20),dpr=Math.min(window.devicePixelRatio||1,2.5);
    /* zuerst alle Seiten in richtiger Grösse anlegen, damit beim Zeichnen nichts springt */
    const jobs=[];
    rows.forEach(r=>{
      const row=document.createElement('div');row.className='aur';box.appendChild(row);
      const gap=10*(r.length-1),fit=Math.min((w-gap)/r.reduce((a,i)=>a+sizes[i].w,0),hh/Math.max(...r.map(i=>sizes[i].h)));
      r.forEach(i=>{const sc=fit*AU.zoom,vp=pages[i].getViewport({scale:sc*dpr}),c=document.createElement('canvas');
        c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width=(sizes[i].w*sc)+'px';c.style.height=(vp.height/dpr)+'px';row.appendChild(c);jobs.push([pages[i],c,vp])})});
    if(at)box.scrollTop=at*box.scrollHeight;
    for(const [pg,c,vp] of jobs){await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;if(my!==AU.gen){doc.destroy();return}}
    setTimeout(()=>{try{doc.destroy()}catch(e){}},0)
  }catch(e){if(my===AU.gen)fail('PDF nicht ladbar ('+(e&&e.message||e)+')')}}
function auShow(i,keepAlt,keepPos){
  if(i<0||i>=AU.items.length)return;
  AU.i=i;if(!keepAlt)AU.alt=0;
  const it=AU.items[i],fl=auFiles(it),prev=AU.items[i-1],next=AU.items[i+1];
  $('#aut').innerHTML=`<b>${esc(AU.ev.n)}</b><span class="aus">${i+1} / ${AU.items.length}</span>`;
  const tabs=fl.files.length>1?`<span class="aufl">${fl.files.map((f,k)=>`<button class="btn sm${k===AU.alt?' pri':''}" data-alt="${k}">${esc(f.n)}</button>`).join('')}</span>`:'';
  $('#aui').innerHTML=`<span class="aup">${esc(it.pos)}</span>${it.nr?`<span class="aunr">${esc(it.nr)}</span>`:''}<span class="aut2">${esc(it.title)}</span>${fl.fb?`<span class="aufb">${fl.kind==='on'?'Orgelnoten':'Choralnoten'} (keine ${AU.mode==='on'?'Orgel':'Choral'}noten hinterlegt)</span>`:''}${fl.old?`<span class="aufb" style="background:#fff0d6;padding:2px 8px;border-radius:6px">⚠ nur alte Version vorhanden</span>`:''}${tabs}`;
  const nb=(b,o,lab)=>{b.disabled=!o;b.innerHTML=o?`<span class="aul1">${lab}</span><span class="aul2">${esc(auTitleOf(o))}</span>`:`<span class="aul1">${lab}</span><span class="aul2">–</span>`};
  nb($('#aup'),prev,'◀ Vorher');nb($('#aun'),next,'Nächstes ▶');
  document.querySelectorAll('#aum [data-m]').forEach(b=>b.classList.toggle('pri',b.dataset.m===AU.mode));
  if(fl.files.length)auRender(it,fl,keepPos);
  else{AU.gen++;AU.n=0;auDblBtn();$('#aub').classList.remove('dbl');$('#aub').innerHTML=`<div class="autp"><div class="autpp">${esc(it.pos)}</div>${it.nr?`<div class="autpn">${esc(it.nr)}</div>`:''}<div class="autpt">${esc(it.title)}</div>${it.hint?`<div class="autpo">${esc(it.hint)}</div>`:''}${it.org?`<div class="autpo">Orgel: ${esc(it.org)}</div>`:''}${it.chant?'<div class="autpm">Keine Noten hinterlegt</div>':''}</div>`}
  auPre(i+1);auPre(i-1)}
/* Build 116: beim Start alle Noten dieses Auftritts (Orgel und Choral) auf das Gerät holen, soweit noch nicht vorhanden */
async function auPrefetch(){
  try{
    if(!GD.cached()||(typeof NET!=='undefined'&&!NET.ok)||navigator.onLine===false)return;
    const ids=[];AU.items.forEach(it=>[...it.cn,...it.on].forEach(f=>{const id=driveId(f.u);if(id&&!ids.includes(id))ids.push(id)}));
    if(!ids.length)return;
    const ev=AU.ev;let shown=false;
    const r=await offlineEnsure(ids,(d,n)=>{if(!shown&&n>1){shown=true;toast('Noten werden offline gespeichert …')}});
    offEvDraw();
    if(!auIsOpen()||AU.ev!==ev)return;
    if(r.n)toast(r.fail?`Offline gespeichert: ${r.ok} von ${r.n} Dateien (${r.fail} fehlgeschlagen)`:`Alle Noten dieses Auftritts sind offline verfügbar (${r.n} neu)`)
  }catch(e){console.warn('auPrefetch',e)}}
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
  AU.mode=canOrgan()?LS.get('sp.aumode','on'):'cn';AU.dbl=LS.get('sp.audbl','1')!=='0';
  let el=document.getElementById('au');if(el)el.remove();
  el=document.createElement('div');el.id='au';
  el.innerHTML=`<div class="auh"><button class="btn pvx" id="aux" aria-label="Schliessen">✕<span class="auxt"> Schliessen</span></button><div class="aut" id="aut"></div>
    ${canOrgan()?`<span class="aum" id="aum"><button class="btn" data-m="on">Orgel</button><button class="btn" data-m="cn">Choral</button></span>`:''}
    <span class="auz"><button class="btn" id="audb" title="Zwei Seiten nebeneinander (Querformat)" aria-label="Zwei Seiten nebeneinander" hidden><span class="audi"><i></i><i></i></span></button><button class="btn" id="aum1" aria-label="Verkleinern">−</button><button class="btn" id="auw" aria-label="Ganze Seite">⤢</button><button class="btn" id="aup1" aria-label="Vergrössern">+</button><button class="btn" id="aulb" aria-label="Ablauf">≡<span class="auxt"> Ablauf</span></button></span></div>
    <div class="aui" id="aui"></div><div class="aub" id="aub"></div>
    <div class="auf"><button class="aun" id="aup"></button><button class="aun" id="aun"></button></div><div class="aul" id="aul" hidden></div>`;
  document.body.appendChild(el);document.body.style.overflow='hidden';
  if(!AU.items.length){$('#aub').innerHTML='<p class="pvmsg">Noch keine Zeilen im Plan.</p>';$('#aux').onclick=auClose;return}
  try{history.pushState({au:1},'')}catch(e){}
  try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch(e){}
  playWake(true);
  auPrefetch();
  el.onclick=e=>{
    const t=e.target;
    if(t.closest('#aux')){auClose();return}
    if(t.closest('#aup')){auShow(AU.i-1);return}
    if(t.closest('#aun')){auShow(AU.i+1);return}
    if(t.closest('#aulb')||t.closest('#aulx')){auList();return}
    if(t.closest('#audb')){AU.dbl=!AU.dbl;LS.set('sp.audbl',AU.dbl?'1':'0');auShow(AU.i,true,true);return}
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
/* Tablet gedreht oder Vollbild gewechselt: Noten neu einpassen (Stelle bleibt ungefähr) */
let _auRs=null;
window.addEventListener('resize',()=>{if(!auIsOpen())return;clearTimeout(_auRs);_auRs=setTimeout(()=>{
  const b=$('#aub');if(!b||!AU.items.length)return;auDblBtn();
  if(b.clientWidth+'x'+b.clientHeight!==AU.size)auShow(AU.i,true,true)},250)});
