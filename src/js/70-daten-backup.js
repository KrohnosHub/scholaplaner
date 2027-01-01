/* --- Verwaltung (früher «Daten & Hilfe»), Build 92 --- */
const VSUBS=[['arch','Archiv & Abgleich'],['pruef','Prüfen'],['daten','Daten & Sicherung'],['mitgl','Mitglieder'],['hilfe','Hilfe']];
const vsubs=()=>canEdit()?VSUBS:VSUBS.filter(x=>x[0]==='hilfe');
function vsCur(){const l=vsubs();if(!l.some(x=>x[0]===S.vs)){const s=LS.get('sp.vs','arch');S.vs=l.some(x=>x[0]===s)?s:l[0][0]}return S.vs}
function goVerw(sub){S.tab='verw';S.vs=sub;LS.set('sp.vs',sub)}
const vdStand=()=>{const nT=Object.keys(S.termine).length,unsure=EV.filter(e=>/UNSICHER/.test(e.note)); return `   <div class="card"><h2>Stand</h2><p class="small">Datenbank-Stand ${fmtD(D.stand)}: ${D.plans.length} Pläne, ${EV.length} Termine (Kirchenjahre ${[...new Set(EV.map(e=>e.kj))].join(', ')}), ${D.chants.length} Choralgesänge, ${D.hym.length} Liederbuch-Nummern.</p>
     <p class="small">In diesem Browser gespeichert: ${nT} bearbeitete Termine, ${Object.keys(S.reg).length} Register-Einträge, ${S.custom.length} eigene Gesänge.</p>
     <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="exp">Eigene Änderungen exportieren (JSON)</button>
     ${canEdit()?'<label class="btn">Importieren<input type="file" id="imp" accept=".json,application/json" hidden></label>':''}</div>
     <p class="hint">Änderungen bleiben nur in diesem Browser. Zum Teilen mit anderen: Export als JSON, andere importieren die Datei. Eine gemeinsame Datenhaltung (Google Sheet) kommt als nächster Schritt.</p></div>`};
const vdSammel=()=>`   ${canEdit()?`<div class="card"><h2>Sammel-PDFs aufteilen</h2><p class="small">Teilt die Sammel-PDFs (Allerheiligen, Weihnachten Tagesmesse, Gründonnerstag, Osternacht, Ostersonntag, 1. und 4. Advent, Reminiscere, 3. So. n. Epiphanie, Rosenkranzsonntag) in Einzel-PDFs pro Gesang, legt sie im selben Drive-Ordner ab und ergänzt die Choral-/Orgel-Links der Gesänge (fehlende Einträge werden angelegt). Mehrfaches Ausführen ist unschädlich.</p><button class="btn pri" id="ahsplit">Aufteilen &amp; verlinken</button><div class="small" id="ahres" style="margin-top:8px"></div></div>
   <div class="card"><h2>Ordner-Dateien verlinken</h2><p class="small">Verlinkt PDFs aus dem Drive-Hauptordner, die noch bei keinem Gesang hinterlegt sind (ca. 40), und legt dafür fehlende Einträge an. Mehrfaches Ausführen ist unschädlich.</p><button class="btn pri" id="lnksplit">Nachtragen</button><div class="small" id="lnkres" style="margin-top:8px"></div></div>`:''}`;
const vdZu=()=>{const nT=Object.keys(S.termine).length,unsure=EV.filter(e=>/UNSICHER/.test(e.note)); return `   <div class="card"><h2>Noch zu bestätigen</h2><div class="small">${unsure.filter(e=>e.kj==='2026/27'||e.gen).map(e=>`<p style="margin:6px 0"><b>${fmtD(e.d)} ${esc(e.n)}</b><br><span class="muted">${esc(e.note)}</span></p>`).join('')||'–'}</div></div>`};
const vdHilfe=()=>`   <div class="card"><h2>So funktioniert es</h2>
    <p class="small"><b>Kirchenjahr</b>: alle Termine des Kirchenjahrs (beim Öffnen passend zum heutigen Datum) mit dem Farbstreifen der liturgischen Farbe. Ein Klick öffnet den Termin.</p>
    <p class="small"><b>Termin</b>: Die Vorschau zeigt den <i>Liederplan</i> (ohne Links, zum Weitergeben) oder den <i>Scholaplan</i> (mit Links zu den Noten). Mit den Schaltern wählst du, was angezeigt wird: <i>YouTube</i>, <i>Notator-Versionen</i> und <i>Alte Versionen</i> sind standardmässig aus${canOrgan()?'; <i>Orgelnoten</i> blendet die Organistennoten ein':''}. PDF-Export und Text kopieren stehen darunter. Unter dem Knopf «Auftrittsmodus starten» siehst du, ob alle Noten des Termins auf dem Gerät gespeichert sind (✓ offline); fehlende holt «Jetzt laden». Der <i>Auftrittsmodus</i> zeigt die Noten aller Stücke des Festes im Vollbild; unten siehst du das vorherige und das nächste Stück, «≡ Ablauf» springt direkt zu einem Stück${canOrgan()?'; oben wechselst du zwischen Orgel- und Choralnoten':''}. Noten öffnen direkt im Planer im Vollbild; oben rechts schliesst «✕ Schliessen».</p>
    <p class="small"><b>Gesänge (Schola / Chor)</b>: Register aller Gesänge mit den Links zu den Noten. «Alte Versionen» und «Notator» blenden die jeweiligen Links ein.</p>
    <p class="small"><b>Liederbuch</b>: alle Liednummern, Standard Salve Regina.</p>
    ${READONLY?'':`<p class="small"><b>Nur für Bearbeiter</b>: Im Termin stehen zusätzlich <i>Ablauf</i> (Zeilen bearbeiten) und <i>Schola</i> sowie «Vorlage laden» bereit. Die Spalte <i>Hinweis</i> erscheint auch im öffentlichen Liederplan, der <i>Orgel-Hinweis</i> nur bei Organisten und Bearbeitern. Im Advent, von Septuagesima bis Palmsonntag, am Aschermittwoch, an Quatembertagen (ausser Pfingsten) und im Requiem steht das Gloria automatisch auf «–»; an Festen in diesen Zeiten bleibt es. Das Archiv, die Prüfungen und die Mitgliederverwaltung findest du in der Verwaltung.</p><p class="small"><b>♪ Üben</b> (im Scholaplan eines Termins und unter «Gesänge»): spielt den Choral vor und zeigt die gesungene Note rot. Eine Note antippen spielt ab dort. Tempo, Tonhöhe und Klang lassen sich einstellen; «Anfangston» gibt den ersten Ton. Der Knopf erscheint bei allen Gesängen mit Notator-Datei. Zum Üben braucht es Internet.</p>
    <p class="small"><b>Link für Gäste</b> (Termin, unter der Vorschau; nur Besitzer): erstellt ein PDF mit Liederplan und Choralnoten und dazu einen Link, der ohne Google-Konto funktioniert. «Aktualisieren» behält den Link. «Link sperren» macht ihn ungültig; 14 Tage nach dem Termin geschieht das automatisch, sobald du den Planer öffnest.</p>`}
   </div>`;
function viewVerw(){
  const cur=vsCur(),nav=vsubs().length>1?`<div class="subnav" role="tablist">${vsubs().map(([k,l])=>`<button class="btn sm${cur===k?' pri':''}" role="tab" data-vs="${k}" aria-selected="${cur===k}">${l}</button>`).join('')}</div>`:'';
  let body='';
  if(cur==='arch') body=viewArch()+`<div style="height:18px"></div>`+viewAbg()+vdZu();
  else if(cur==='pruef') body=viewChk()+vdSammel();
  else if(cur==='daten') body=`<div class="grid2"><div>${vdStand()}${verlaufCard()}</div><div>${offlineCard()}${pvCard()}${altCard()}${kjCard()}</div></div>`;
  else if(cur==='mitgl') body=simCard()+onboardCard()+(READONLY?'':onboardHelp());
  else body=`<div class="grid2"><div>${vdHilfe()}</div><div>${READONLY?offlineCard():''}</div></div>`;
  return nav+body;
}
function bindVerw(){
  document.querySelectorAll('[data-vs]').forEach(b=>b.onclick=()=>{goVerw(b.dataset.vs);render();scrollTo(0,0)});
  const cur=vsCur();
  if(cur==='arch'){bindArch();bindAbg()}
  else if(cur==='pruef'){bindChk();bindDaten()}
  else{bindDaten();bindAlt();bindPv();bindSim()}
}
function bindDaten(){
  const lnb=$('#lnksplit'); if(lnb) lnb.onclick=async()=>{lnb.disabled=true;try{await linkFolderFiles($('#lnkres'))}catch(e){$('#lnkres').innerHTML+='<b style="color:#a8322d">Fehler: '+esc(e&&e.message||e)+'</b>'}lnb.disabled=false};
  const ahb=$('#ahsplit'); if(ahb) ahb.onclick=async()=>{ahb.disabled=true;try{await splitSammel($('#ahres'))}catch(e){$('#ahres').innerHTML+='<b style="color:#a8322d">Fehler: '+esc(e&&e.message||e)+'</b>'}ahb.disabled=false};
  const ex=$('#exp');if(ex)ex.onclick=async()=>{const data=JSON.stringify({v:1,termine:S.termine,reg:S.reg,custom:S.custom},null,1);
    try{dlText('schola-planer-aenderungen.json',data);toast('Exportiert')}catch(e){toast('Export nicht möglich')}};
  const impEl=$('#imp');if(impEl)impEl.onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{overlayState(JSON.parse(r.result));toast('Importiert');render()}catch(err){toast('Datei nicht lesbar')}};r.readAsText(f)};
  bindVerlauf();bindOffline();bindKjCard();bindTrash();bindOnboard();
}

function kjCard(){
  const nx=kjLabel((KJX.kjs.length?parseInt(KJX.kjs[KJX.kjs.length-1],10):Math.max(...EV.filter(e=>!e.gen).map(e=>parseInt(e.kj,10))))+1);
  return `<div class="card"><h2>Kirchenjahr fortschreiben</h2><p class="small">Neue Kirchenjahre werden automatisch aus den Regeln der vorhandenen Jahre berechnet (Ostertermin, feste Daten, Advent, Epiphanie-/Pfingstsonntage, Quatember, erste Freitage/Samstage) und etwa 14 Monate im Voraus angehängt. Alle Termine daraus sind mit «automatisch fortgeschrieben» markiert; unsichere Fälle stehen unter «Noch zu bestätigen».</p>
  <p class="small muted">${KJX.kjs.length?'Aktuell berechnet: '+KJX.kjs.join(', '):'Zurzeit nicht nötig – die Basisdaten reichen noch weit genug.'}${KJX.miss.length?'<br>Keine Regel ableitbar (nicht angelegt): '+esc(KJX.miss.join('; ')):''}</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="kjnext">${nx} jetzt vorausberechnen</button>${LS.get('sp.kjx',0)?'<button class="btn" id="kjreset">Zurück zur Automatik</button>':''}</div></div>`}
function bindKjCard(){
  const a=$('#kjnext');if(a)a.onclick=()=>{LS.set('sp.kjx',LS.get('sp.kjx',0)+1);location.reload()};
  const r=$('#kjreset');if(r)r.onclick=()=>{LS.set('sp.kjx',0);location.reload()}}

/* ---------- Backup (Drive-Schnappschuss) + Änderungsverlauf ---------- */
const BK_PRE='Schola-Planer-Backup-';
function overlayState(j){
  Object.assign(S.termine,j.termine||{});Object.assign(S.reg,j.reg||{});
  (j.custom||[]).forEach(c=>{if(!S.custom.some(x=>x.art===c.art&&x.name===c.name&&(x.nr||'')===(c.nr||'')))S.custom.push(c)});
  save();Object.keys(j.termine||{}).forEach(k=>dbPut('termine',k));Object.keys(j.reg||{}).forEach(k=>dbPut('register',k));if((j.custom||[]).length)dbPut('eigene','*');
  for(const a in AUTO)delete AUTO[a]}
async function makeBackup(auto){
  const d=new Date(),p=n=>String(n).padStart(2,'0');
  const name=BK_PRE+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+'.json';
  await GD.writeJson(name,{v:2,at:d.toISOString(),termine:S.termine,reg:S.reg,custom:S.custom});
  LS.set('sp.bk',Date.now());return name}
async function autoBackup(){
  try{if(READONLY||!GD.cached())return;
    if(!Object.keys(S.termine).length&&!Object.keys(S.reg).length&&!S.custom.length)return;
    if(Date.now()-LS.get('sp.bk',0)<7*864e5)return;
    const n=await makeBackup(true);toast('Wöchentliches Backup angelegt: '+n)}catch(e){console.warn('autoBackup',e)}}
const fmtDT=ms=>{const d=new Date(ms),p=n=>String(n).padStart(2,'0');return p(d.getDate())+'.'+p(d.getMonth()+1)+'. '+p(d.getHours())+':'+p(d.getMinutes())};
function verlaufHtml(){
  const h=LS.get('sp.hist',[]);
  if(!h.length)return '<p class="small muted">Noch keine Änderungen in diesem Browser.</p>';
  return '<div style="max-height:320px;overflow:auto">'+h.slice(0,40).map((e,i)=>`<div class="chkg" style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span class="small"><b>${esc(e.l)}</b><br><span class="muted">${fmtDT(e.ms)} · ${e.c==='termine'?'Termin':'Gesang'}${e.b===null?' · neu angelegt':''}</span></span>${canEdit()&&!(e.b===null&&e.c==='termine')?`<button class="btn sm" data-undo="${i}">Zurücksetzen</button>`:''}</div>`).join('')+'</div>'}
function verlaufCard(){return `<div class="card"><h2>Änderungsverlauf</h2><p class="small">Die letzten Änderungen an Terminen und Gesängen (nur in diesem Browser). «Zurücksetzen» stellt den Stand vor der Änderung wieder her; das wird selbst wieder als Änderung festgehalten.</p><div id="verl">${verlaufHtml()}</div></div>
 <div class="card"><h2>Backup</h2><p class="small">Schnappschuss aller Termine, Register-Einträge und eigenen Gesänge als Datei im Notator-Ordner in Google Drive (${LS.get('sp.bk',0)?'letztes Backup: '+fmtDT(LS.get('sp.bk',0)):'noch keins'}). Automatisch höchstens einmal pro Woche beim Öffnen.</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="bknow">Backup jetzt anlegen</button><button class="btn" id="bklist">Backups anzeigen</button></div><div class="small" id="bkres" style="margin-top:8px"></div></div>`}
function bindVerlauf(){
  const v=$('#verl');if(v)v.onclick=e=>{const b=e.target.closest('[data-undo]');if(!b)return;
    if(histUndo(+b.dataset.undo)){toast('Zurückgesetzt');v.innerHTML=verlaufHtml();if(!(S.tab==='verw'&&S.vs==='daten'))render()}else toast('Nicht möglich')};
  const bn=$('#bknow');if(bn)bn.onclick=async()=>{const r=$('#bkres');bn.disabled=true;
    try{if(!GD.cached())throw new Error('Nicht bei Google angemeldet');const n=await makeBackup();r.innerHTML='Angelegt: <b>'+esc(n)+'</b>'}catch(e){r.innerHTML='<b style="color:#a8322d">Fehler: '+esc(e&&e.message||e)+'</b>'}bn.disabled=false};
  const bl=$('#bklist');if(bl)bl.onclick=async()=>{const r=$('#bkres');bl.disabled=true;r.textContent='Lade …';
    try{const f=(await GD.list('Backup')).filter(x=>x.name.startsWith(BK_PRE));
      r.innerHTML=f.length?f.slice(0,20).map(x=>`<div class="chkg" style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span>${esc(x.name.replace(BK_PRE,'').replace('.json','').replace('_',' '))}</span>${canEdit()?`<button class="btn sm" data-rest="${x.id}">Wiederherstellen</button>`:''}</div>`).join('')+'<p class="hint">Wiederherstellen überlagert den aktuellen Stand: Einträge aus dem Backup ersetzen gleichnamige aktuelle, neuere Einträge, die im Backup fehlen, bleiben.</p>':'Keine Backups gefunden.';
      r.onclick=async ev=>{const b=ev.target.closest('[data-rest]');if(!b)return;if(!confirm('Backup wiederherstellen? Gleichnamige Einträge werden überschrieben.'))return;
        b.disabled=true;try{overlayState(await GD.readJson(b.dataset.rest));toast('Wiederhergestellt');render()}catch(er){r.innerHTML+='<b style="color:#a8322d">Fehler: '+esc(er&&er.message||er)+'</b>'}}}
    catch(e){r.innerHTML='<b style="color:#a8322d">Fehler: '+esc(e&&e.message||e)+'</b>'}bl.disabled=false};
}


/* --- Testumgebung: Ansicht eines Mitglieds simulieren (Build 98). Nur die Oberfläche wird umgeschaltet, Daten und Drive-Rechte bleiben unverändert. --- */
function simSet(on,org){
  if(on&&READONLY)return;
  SIM=!!on;SIMORG=!!(on&&org);READONLY=SIM?true:REAL_RO;
  if(SIM){S.tab='kj';S.vs='hilfe'}
  render();scrollTo(0,0)}
function simBar(){
  let b=document.getElementById('simbar');
  if(!SIM){if(b)b.remove();document.body.classList.remove('sim');return}
  if(!b){b=document.createElement('div');b.id='simbar';document.body.appendChild(b)}
  b.innerHTML='<span>👁 Vorschau: Ansicht eines Mitglieds mit «Nur lesen»'+(SIMORG?' (Organist)':'')+' – nur die Oberfläche, Drive-Rechte werden nicht simuliert.</span><button class="btn sm" id="simx">Vorschau beenden</button>';
  document.getElementById('simx').onclick=()=>simSet(false);document.body.classList.add('sim')}
function simCard(){
  if(READONLY)return '';
  return `<div class="card"><h2>Testumgebung: Ansicht eines Mitglieds</h2><p class="small">Zeigt die App so, wie sie ein Mitglied mit Zugriff «Nur lesen» sieht (keine Bearbeitung, keine Verwaltung, nur Hilfe). Es wird nichts verändert; die Drive-Berechtigungen selbst werden nicht simuliert – dafür ein zweites Google-Konto verwenden.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="simgo">Als Mitglied ansehen</button><button class="btn" id="simorg">Als Mitglied (Organist) ansehen</button></div></div>`}
function bindSim(){const b=$('#simgo');if(b)b.onclick=()=>simSet(true);const o=$('#simorg');if(o)o.onclick=()=>simSet(true,true)}
