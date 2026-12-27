/* ---------- Globale Suche: Termine, Gesänge, Liederbuch, Pläne (Titel und Plan-Zeilen) ---------- */
function gsSearch(qs){
  const q=norm(qs.trim());if(q.length<2)return [];
  const out=[],lim=(t,a,n)=>{if(a.length)out.push({t,a:a.slice(0,n),more:Math.max(0,a.length-n)})};
  lim('Termine',EV.filter(e=>norm(e.n+' '+e.d+' '+fmtD(e.d)+' '+(e.note||'')).includes(q)).map(e=>({l:fmtD(e.d)+' · '+e.n,s:e.kj,go:()=>{S.sel=e.key;S.kj=e.kj;S.tab='termin'}})),6);
  lim('Gesänge (Schola / Chor)',REG().filter(r=>!r.hide&&norm(r.name+' '+(r.nr||'')+' '+(r.nm||'')).includes(q)).map(r=>({l:r.name,s:(r.fe&&r.fe.length?r.fe.slice(0,3).join(', '):'')+(r.nr?' · '+r.nr:''),go:()=>{S.rq=r.name;S.rart='';S.rfile='';S.rdup=false;S.tab='ges'}})),8);
  lim('Liederbuch',D.hym.filter(h=>norm(h[1]+' '+h[2]).includes(q)).map(h=>({l:(h[0]==='SR'&&/^\d+/.test(h[1])?'SR '+h[1]+' · ':'')+h[2],s:h[0]+(h[3]?' · '+h[3]:''),go:()=>{S.hq=h[2];S.hbook=h[0];S.hber='';S.tab='lb'}})),8);
  const PL=canEdit()?D.plans:[];
  lim('Pläne (Titel)',PL.filter(p=>norm(p.c+' '+p.t+' '+(p.y||'')).includes(q)).map(p=>({l:p.t,s:p.c+(p.y?' · '+p.y:''),go:()=>{S.aq=p.t;goVerw('arch')}})),6);
  const hit=[];PL.forEach(p=>{const m=p.r.map(rowFromArr).filter(r=>norm(r.t||'').includes(q));if(m.length)hit.push({l:m[0].t,s:p.c+' · '+p.t+(p.y?' ('+p.y+')':''),go:()=>{S.aq=p.t;goVerw('arch')}})});
  lim('In Plan-Zeilen verwendet',hit,8);
  return out}
function gsOpen(){
  let el=$('#gs');
  if(!el){el=document.createElement('div');el.id='gs';el.innerHTML='<div class="gbox"><input type="search" id="gsq" placeholder="Suche in Terminen, Gesängen, Liederbuch, Plänen …" autocomplete="off"><div class="gres" id="gsr"></div></div>';document.body.appendChild(el);
    const draw=()=>{const res=gsSearch($('#gsq').value);window._gsr=[];
      $('#gsr').innerHTML=!$('#gsq').value.trim()?'<p class="small muted" style="padding:10px 14px">Mindestens 2 Zeichen eingeben. Enter öffnet den ersten Treffer, Esc schliesst.</p>':res.length?res.map(g=>`<h4>${g.t}</h4>`+g.a.map(x=>{window._gsr.push(x);return `<button class="gi" data-i="${window._gsr.length-1}">${esc(x.l)}${x.s?`<small>${esc(x.s)}</small>`:''}</button>`}).join('')+(g.more?`<p class="small muted" style="margin:2px 14px">… ${g.more} weitere</p>`:'')).join(''):'<p class="small muted" style="padding:10px 14px">Keine Treffer.</p>'};
    const go=i=>{const x=window._gsr[i];if(!x)return;x.go();gsClose();render();scrollTo(0,0)};
    $('#gsq').oninput=draw;
    $('#gsq').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go(0)}else if(e.key==='ArrowDown'){const b=$('#gsr .gi');if(b){e.preventDefault();b.focus()}}};
    $('#gsr').onkeydown=e=>{const f=document.activeElement;if(e.key==='ArrowDown'&&f.nextElementSibling){let n=f.nextElementSibling;while(n&&!n.classList.contains('gi'))n=n.nextElementSibling;if(n){e.preventDefault();n.focus()}}
      else if(e.key==='ArrowUp'){let n=f.previousElementSibling;while(n&&!n.classList.contains('gi'))n=n.previousElementSibling;e.preventDefault();(n||$('#gsq')).focus()}};
    $('#gsr').onclick=e=>{const b=e.target.closest('.gi');if(b)go(+b.dataset.i)};
    el.onclick=e=>{if(e.target===el)gsClose()};draw()}
  el.hidden=false;$('#gsq').focus();$('#gsq').select()}
function gsClose(){const el=$('#gs');if(el)el.hidden=true}
$('#gsb').onclick=gsOpen;
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){gsClose();return}
  const t=e.target,ed=t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t&&t.isContentEditable;
  if((e.key==='/'&&!ed&&!e.ctrlKey&&!e.metaKey)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();gsOpen()}});

/* ---------- Offline-Paket: Orgel-/Choral-PDFs der nächsten Termine lokal speichern (IndexedDB), im Spielmodus ohne Netz öffnen ---------- */
const driveId=u=>{const m=/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]+)/.exec(u||'');return m?m[1]:null};
/* Was lokal vorhanden sein soll: Noten-PDFs und Notator-Dateien der Termine der nächsten 4 Wochen plus aller Messen (Messe, Credo) */
const OFF_DAYS=28;
function offlineWant(){
  const today=new Date().toISOString().slice(0,10),lim=new Date(Date.now()+OFF_DAYS*864e5).toISOString().slice(0,10),reg=REG(),pdf=new Map(),nt=new Map();
  const addPdf=(lst,pos,nm)=>parseLinks(lnkStr(pos==null?(()=>{const c=parseLinks(lst).filter(altVis);return c.length||altOn()?c:parseLinks(lst).filter(x=>isAlt(x.u))})():linksOrOld(lst,pos).l)).forEach(x=>{const id=driveId(x.u);if(id&&!pdf.has(id))pdf.set(id,(x.l||nm))});
  const addNt=(c,nm)=>ntParse(c.nt).forEach(x=>{const id=ntMid(x.u);if(id&&!nt.has(id))nt.set(id,(x.l||nm))});
  EV.filter(e=>e.d>=today&&e.d<=lim).forEach(e=>{
    getTermin(e).rows.filter(r=>isChant(r)||r.k==='C').forEach(r=>{const c=lookupChant(r,reg);if(!c)return;
      [canOrgan()?c.on:'',c.cn].filter(Boolean).forEach(f=>addPdf(f,r.p,c.name));addNt(c,c.name)})});
  reg.filter(r=>!r.hide&&/^(Messe|Credo|Missa)\b/i.test(r.name)).forEach(c=>{[canOrgan()?c.on:'',c.cn].filter(Boolean).forEach(f=>addPdf(f,null,c.name));addNt(c,c.name)});
  return {pdf,nt}}
/* Build 125: Offline-Stand eines Termins. IDs der Noten-PDFs je Zeile (Choral, für Organisten auch Orgel) – dieselbe Auswahl wie im Auftrittsmodus */
function offRowIds(r,reg){
  if(!(r&&(r.t||r.n))||okind(r)==='OX'||!(isChant(r)||r.k==='C'))return [];const c=lookupChant(r,reg);if(!c)return [];
  return [...new Set([c.cn,canOrgan()?c.on:''].filter(Boolean).flatMap(f=>linksOrOld(f,r.p).l.map(x=>driveId(x.u))).filter(Boolean))]}
/* tatsächlich gespeicherte PDFs: Liste und Datenbank müssen übereinstimmen (der Browser kann Daten von sich aus löschen) */
async function offHave(ids){const l=new Set(LS.get('sp.off',[])),h=new Set();for(const id of new Set(ids)){if(!l.has(id))continue;const b=await idbGet('pdf:'+id);if(b&&b.size)h.add(id)}return h}
let _offDraw=0;
async function offEvDraw(){
  const el=$('#offev'),ev=S.sel&&evByKey[S.sel];if(!el||!ev)return;const my=++_offDraw,reg=REG();
  const rows=getTermin(ev).rows.map(r=>({t:/^Messe\b/i.test(r.t||'')?`${r.t} – ${r.p}`:rowTitle(r)||r.p,ids:offRowIds(r,reg)})).filter(x=>x.ids.length),all=[...new Set(rows.flatMap(x=>x.ids))];
  if(!all.length){el.innerHTML='';return}
  const have=await offHave(all);if(my!==_offDraw||$('#offev')!==el)return;
  const miss=[...new Set(rows.filter(x=>x.ids.some(i=>!have.has(i))).map(x=>x.t))],can=!!GD.cached()&&!(typeof NET!=='undefined'&&!NET.ok);
  el.innerHTML=miss.length?`<b style="color:#a85f00">○ ${have.size} von ${all.length} Noten-PDFs offline</b> <span class="muted">– es fehlt: ${esc(miss.join(', '))}</span>${can?' <button class="btn sm" id="offevgo">Jetzt laden</button>':''}`
    :`<b style="color:#1f7a3d">✓ Alle ${all.length} Noten-PDFs dieses Termins sind offline verfügbar</b>`;
  const g=$('#offevgo');if(g&&miss.length&&can)g.onclick=async()=>{g.disabled=true;const r=await offlineEnsure(all,(k,n)=>{g.textContent=`Lade ${k}/${n} …`});if(r.fail)toast(r.fail+' Datei(en) nicht ladbar');offEvDraw()};
  document.querySelectorAll('[data-offp]').forEach(e=>{const ids=e.dataset.offp.split(' '),n=ids.filter(i=>have.has(i)).length,ok=n===ids.length;
    e.textContent=ok?'✓ offline':n?`○ ${n}/${ids.length} offline`:'○ nicht offline';e.classList.toggle('ok',ok)})}
let _offBusy=false;
/* Build 116: fehlende Dateien sofort holen (Auftrittsmodus): bis zu 3 gleichzeitig, mit Fortschritt; Ergebnis {n,ok,fail} */
async function offlineEnsure(ids,prog){
  const todo=[];for(const id of new Set(ids)){const b=await idbGet('pdf:'+id).catch(()=>null);if(!(b&&b.size))todo.push(id)}
  let ok=0,fail=0,i=0;
  await Promise.all([0,1,2].map(async()=>{while(i<todo.length){const id=todo[i++];try{await pvNet(id);ok++}catch(e){fail++;console.warn('offlineEnsure',id,e)}if(prog)prog(ok+fail,todo.length)}}));
  return {n:todo.length,ok,fail}}
async function offlinePack(log,quiet){
  if(_offBusy)return null;_offBusy=true;
  try{
  const t00=Date.now(),w=offlineWant(),ids=w.pdf;let ok=0,skip=0,fail=0,bytes=0,i=0,del=0;
  /* Liste der Notator-Dateien für Notator (gleiche Origin, gleicher localStorage) */
  LS.set('sp.needNt',[...w.nt].map(([id,t])=>({id,t})));
  const have=new Set(LS.get('sp.off',[])),mods=LS.get('sp.offmod',{});
  for(const [id,nm] of ids){i++;log(`Lade ${i}/${ids.size}: ${nm} …`);
    try{
      /* Build 105: geänderte Dateien neu laden (früher blieb eine ersetzte PDF-Datei mit gleicher ID für immer in der alten Fassung) */
      let mt='',gone=false;try{const j=await (await GD.fetch('https://www.googleapis.com/drive/v3/files/'+id+'?fields=modifiedTime,trashed',{},false)).json();mt=j.modifiedTime||'';gone=!!j.trashed}catch(e){if(isGoneErr(e))gone=true}
      /* Build 118: in Drive gelöscht → Kopie entfernen */
      if(gone){if(have.has(id)||await idbGet('pdf:'+id))del++;await offDrop(id);have.delete(id);delete mods[id];continue}
      if(have.has(id)&&await idbGet('pdf:'+id)&&(!mt||mods[id]===mt)){skip++;continue}
      const r=await GD.fetch('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media',{},false);const b=await r.blob();
      await idbSet('pdf:'+id,b);have.add(id);if(mt)mods[id]=mt;bytes+=b.size;ok++}catch(e){fail++;console.warn('offline',id,e)}}
  if(ids.size)for(const id of [...have]){if(!ids.has(id)){await idbSet('pdf:'+id,null);have.delete(id);delete mods[id];del++}}
  let mb=0;for(const id of have){const b=await idbGet('pdf:'+id);if(b&&b.size)mb+=b.size}
  LS.set('sp.off',[...have]);LS.set('sp.offmod',mods);LS.set('sp.offms',Date.now());LS.set('sp.offchk',t00);LS.set('sp.offmb',+(mb/1048576).toFixed(1));
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  return {n:ids.size,nt:w.nt.size,ok,skip,fail,del,mb:(bytes/1048576).toFixed(1)}
  }finally{_offBusy=false}}
/* Build 113: Zwischen den vollen Abgleichen alle 5 Minuten in einer einzigen Abfrage prüfen, ob gespeicherte PDFs in Drive ersetzt wurden */
let _offNew=0;
async function offlineNews(){
  if(_offBusy||Date.now()-_offNew<5*60*1000)return 0;_offNew=Date.now();
  const have=new Set(LS.get('sp.off',[])),since=LS.get('sp.offchk',0)||LS.get('sp.offms',0);if(!have.size||!since)return 0;
  /* Build 118: in den Papierkorb verschobene Dateien (ändert die Änderungszeit nicht) → Kopie entfernen */
  try{const tq=encodeURIComponent("mimeType = 'application/pdf' and trashed = true");let pt='';
    for(let k=0;k<5;k++){const jj=await (await GD.fetch('https://www.googleapis.com/drive/v3/files?q='+tq+'&pageSize=1000&fields=nextPageToken,files(id)'+(pt?'&pageToken='+pt:''),{},false)).json();
      for(const f of jj.files||[])if(have.has(f.id)){await offDrop(f.id);have.delete(f.id)}
      pt=jj.nextPageToken;if(!pt)break}}catch(e){console.warn('offlineNews trash',e)}
  const t0=Date.now(),q=encodeURIComponent("mimeType = 'application/pdf' and trashed = false and modifiedTime > '"+new Date(since-10*60*1000).toISOString()+"'");
  const j=await (await GD.fetch('https://www.googleapis.com/drive/v3/files?q='+q+'&pageSize=200&fields=files(id,modifiedTime)',{},false)).json();
  let n=0,bad=0;for(const f of j.files||[])if(have.has(f.id)&&LS.get('sp.offmod',{})[f.id]!==f.modifiedTime){try{if(await pvFresh(f.id))n++}catch(e){bad++}}
  if(!bad)LS.set('sp.offchk',t0);return n}
/* automatisch im Hintergrund: höchstens alle 6 Stunden, nur mit Netz und Anmeldung, ohne Rückfragen */
async function offlineAuto(force){
  try{if(!force&&LS.get('sp.offauto',true)===false)return;
    if(!GD.cached()||!window._pulled||(typeof NET!=='undefined'&&!NET.ok))return;
    if(!force&&Date.now()-LS.get('sp.offms',0)<6*3600*1000){await offlineNews();return}
    const r=await offlinePack(()=>{},true);if(r&&$('#offst'))offlineStatus();if(r)offEvDraw()}catch(e){console.warn('offlineAuto',e)}}
async function offlineClear(){const h=LS.get('sp.off',[]);LS.set('sp.offmod',{});for(const id of h)await idbSet('pdf:'+id,null);LS.set('sp.off',[])}
/* Links im Spielmodus auf lokale Kopie umbiegen, wo vorhanden */
async function offlineLinks(root){
  const have=new Set(LS.get('sp.off',[]));if(!have.size)return;
  for(const a of root.querySelectorAll('a[href]')){const id=driveId(a.getAttribute('href'));if(!id||!have.has(id))continue;
    const b=await idbGet('pdf:'+id);if(b&&b.size){a.href=URL.createObjectURL(b.type?b:new Blob([b],{type:'application/pdf'}));a.dataset.off='1';a.dataset.id=id;a.textContent+=' ✓'}}}
function offlineStatusText(){const n=LS.get('sp.off',[]).length,ms=LS.get('sp.offms',0),mb=LS.get('sp.offmb',0),nt=LS.get('sp.needNt',[]).length;
  return n||nt?`${n} Noten-PDFs (${mb} MB) und ${nt} Notator-Dateien eingeplant · Stand ${ms?fmtDT(ms):'–'}`:'Noch nichts gespeichert.'}
function offlineStatus(){const e=$('#offst');if(e)e.textContent=offlineStatusText()}
function offlineCard(){
  return `<div class="card"><h2>Offline-Noten</h2><p class="small">Speichert die Noten-PDFs der Termine der <b>nächsten 4 Wochen</b> und <b>aller Messen</b> auf diesem Gerät. Beim Öffnen im Planer werden sie dann automatisch von hier geladen – auch ohne Internet (z. B. in der Kirche). Am besten einmal mit WLAN aktualisieren; mit «automatisch» geschieht das von selbst, sobald du online bist. Andere Links (z. B. YouTube) brauchen Netz.${canEdit()?' Die zugehörigen Notator-Dateien holt Notator ab.':''}</p>
  <p class="small muted" id="offst">${esc(offlineStatusText())}</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="small"><input type="checkbox" id="offauto" ${LS.get('sp.offauto',true)===false?'':'checked'}> automatisch aktualisieren (bei Netz, alle 6 Stunden)</label><button class="btn pri" id="offgo">Jetzt aktualisieren</button>${LS.get('sp.off',[]).length?'<button class="btn" id="offdel">Löschen</button>':''}</div><div class="small" id="offres" style="margin-top:8px"></div></div>`}
function bindOffline(){
  const au=$('#offauto');if(au)au.onchange=()=>{LS.set('sp.offauto',au.checked)};
  const g=$('#offgo');if(g)g.onclick=async()=>{const r=$('#offres');g.disabled=true;
    try{if(!GD.cached())throw new Error('Nicht bei Google angemeldet');const x=await offlinePack(t=>{r.textContent=t});
      if(!x)r.textContent='Läuft bereits …';else{r.innerHTML=`Fertig: ${x.n} PDFs im Paket, ${x.ok} neu geladen (${x.mb} MB), ${x.skip} schon vorhanden${x.del?', '+x.del+' nicht mehr benötigte entfernt':''}${x.fail?', <b style="color:#a8322d">'+x.fail+' fehlgeschlagen</b>':''}. ${x.nt} Notator-Dateien für Notator vorgemerkt.`;offlineStatus()}}
    catch(e){r.innerHTML='<b style="color:#a8322d">Fehler: '+esc(e&&e.message||e)+'</b>'}g.disabled=false};
  const d=$('#offdel');if(d)d.onclick=async()=>{if(!confirm('Lokal gespeicherte Noten-Dateien löschen? (In Drive bleibt alles.)'))return;await offlineClear();toast('Gelöscht');render()}}

/* ---------- Spielmodus für den Organisten: grosse Ansicht, Orgelnoten-Links, Vor/Zurück, Bildschirm bleibt an ---------- */
let _wl=null;
async function playWake(on){try{if(on){if(navigator.wakeLock&&!_wl){_wl=await navigator.wakeLock.request('screen');_wl.addEventListener('release',()=>{_wl=null})}}else if(_wl){await _wl.release();_wl=null}}catch(e){}}

