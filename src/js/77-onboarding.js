/* ---------- Onboarding: Personen Zugriff auf Drive-Ordner geben (nur Besitzer) ----------
   Drei getrennte Ebenen, je «–» / Lesen / Bearbeiten:
   · Liturgie  = Ordner «Liturgie» (Noten, PDFs; Unterordner/Dateien erben die Freigabe)
   · Planer    = die beiden Planer-Dateien (Zustand, Basis) im Notator-Ordner
   · Notator   = ganzer Notator-Ordner (.notator-Dateien, PDF-Ordner; enthält auch die Planer-Dateien)
   Die Freigaben sind echte Google-Drive-Freigaben; die Tabelle liest sie live aus Drive (keine eigene Benutzerliste). */
const OB_LIT='1na4i6KGlePisA8ENF0tQU6mOdrBnd_PO';
const OB_ROLE={reader:'Lesen',writer:'Bearbeiten'};
const OB={rows:null,own:null,tg:null,busy:false,msg:''};
const obApi=(p,o)=>GD.fetch('https://www.googleapis.com/drive/v3/files'+(p[0]==='?'?'':'/')+p,o||{},true);
async function obTargets(){
  if(OB.tg)return OB.tg;
  const pl=[];for(const n of [ZNAME,BNAME]){try{const f=await GD.find(n);if(f)pl.push(f.id)}catch(e){}}
  return OB.tg={lit:[OB_LIT],pl,nt:[NT_FOLDER]}}
async function obIsOwner(){
  if(OB.own!==null)return OB.own;
  try{const j=await (await obApi(OB_LIT+'?fields=capabilities(canShare),ownedByMe')).json();OB.own=!!(j.ownedByMe&&j.capabilities&&j.capabilities.canShare)}catch(e){OB.own=false}
  return OB.own}
/* Namen der Mitglieder: eigene Datei im Drive-Stamm des Besitzers (nicht im geteilten Ordner, damit Mitglieder die Liste nicht sehen) */
const OB_MNAME='Schola-Planer-Mitglieder.json';
async function obMetaLoad(){
  const j=await (await obApi('?'+new URLSearchParams({q:"name='"+OB_MNAME+"' and 'root' in parents and trashed=false",fields:'files(id)',pageSize:'1'}))).json();
  const f=(j.files||[])[0];OB.mid=f?f.id:null;OB.meta={};
  if(f){try{OB.meta=(await (await obApi(f.id+'?alt=media')).json())||{}}catch(e){}}}
async function obMetaSave(){
  const body=JSON.stringify(OB.meta||{});const up='https://www.googleapis.com/upload/drive/v3/files';
  if(OB.mid){await GD.fetch(up+'/'+OB.mid+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body},true);return}
  const b='obm'+Date.now();
  const mp='--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:OB_MNAME,parents:['root'],mimeType:'application/json'})+'\r\n--'+b+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+b+'--';
  const r=await GD.fetch(up+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:mp},true);
  OB.mid=(await r.json()).id}
/* Organist-Kennzeichen: Mitglieder dürfen die Namensliste nicht sehen; für die App liegt im geteilten Notator-Ordner nur eine Liste von SHA-256-Werten der E-Mail-Adressen der Organisten */
async function sha256hex(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(s).toLowerCase().trim()));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const ROLLEN='Schola-Planer-Rollen.json';
async function rollenSave(){const hs=[];for(const [em,m] of Object.entries(OB.meta||{}))if(m&&m.org)hs.push(await sha256hex(em));
  const f=await GD.find(ROLLEN);await GD.writeJson(ROLLEN,{organisten:hs},f&&f.id)}
async function roleLoad(){
  try{if(!GD.cached())return;
    const j0=await (await GD.fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{},false)).json();
    const me=String(j0.user&&j0.user.emailAddress||'').toLowerCase();
    const f=await GD.find(ROLLEN);let org=false;
    if(f&&me){const j=await GD.readJson(f.id);org=(j.organisten||[]).includes(await sha256hex(me))}
    if(org!==ORGANIST){ORGANIST=org;LS.set('sp.org',org);if(!busy())render()}}catch(e){console.warn('roleLoad',e)}}
const obMeta=em=>(OB.meta&&OB.meta[String(em).toLowerCase()])||{};
async function obLoad(){
  await obMetaLoad();
  const tg=await obTargets();const by={};
  for(const lv of ['lit','pl','nt'])for(const id of tg[lv]){
    const j=await (await obApi(id+'/permissions?fields=permissions(id,type,role,emailAddress,displayName,permissionDetails(inherited))&pageSize=100')).json();
    (j.permissions||[]).forEach(p=>{if(p.type!=='user'||p.role==='owner'||!p.emailAddress)return;
      const k=p.emailAddress.toLowerCase();const u=by[k]||(by[k]={email:p.emailAddress,name:p.displayName||'',lit:null,pl:null,nt:null});
      const pd=p.permissionDetails||[];const inh=pd.length>0&&pd.every(d=>d.inherited);/* Build 87: nur «geerbt», wenn es keine eigene (direkte) Freigabe gibt */
      /* Planer-Ebene hat mehrere Dateien: schwächste gewinnt */
      const cur=u[lv];if(!cur||(cur.role==='writer'&&p.role!=='writer'))u[lv]={role:p.role,inh,ids:[{f:id,p:p.id}]};else cur.ids.push({f:id,p:p.id})})}
  OB.rows=Object.values(by).sort((a,b)=>a.email.localeCompare(b.email));return OB.rows}
/* Rolle einer Ebene setzen: '' = entfernen */
async function obSet(email,lv,role,mail){
  let sent=false;
  const tg=await obTargets();const u=(OB.rows||[]).find(x=>x.email.toLowerCase()===email.toLowerCase());const cur=u&&u[lv];
  for(const f of tg[lv]){
    const ex=cur&&cur.ids.find(x=>x.f===f);
    const post=async()=>{const sm=!!mail&&!sent;const body={type:'user',role,emailAddress:email};if(sm)body.emailMessage=OB_MAIL();
      await obApi(f+'/permissions?sendNotificationEmail='+sm,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(sm)sent=true};
    const NOINH='Dieses Recht ist von einem übergeordneten Ordner geerbt (Notator- bzw. Liturgie-Ordner) und kann hier nicht gesenkt oder entfernt werden – bitte dort ändern.';
    if(!role){if(ex&&cur.inh)throw new Error(NOINH);if(ex)await obApi(f+'/permissions/'+ex.p,{method:'DELETE'});continue}
    if(ex){if(cur.inh){if(role===cur.role)continue;if(role==='writer')await post();else throw new Error(NOINH);continue}
      await obApi(f+'/permissions/'+ex.p,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({role})});continue}
    await post()}
  return sent}
const OB_URL=()=>location.origin+location.pathname;
/* Ausführliche Einladung für den Mailentwurf (mailto = reiner Text; Mailprogramme machen die Adresse beim Senden meist klickbar) */
const OB_MAIL_LANG=em=>`Schola-Planer St. Pelagiberg – hier geht's direkt zum Planer:
${OB_URL()}

Du bist eingeladen – dort findest du die Übersicht aller Feste im Kirchenjahr mit den Liederplänen sowie Gesängen für die Schola inklusive Noten.

So kommst du rein:
1. Planer öffnen (Adresse oben bitte antippen bzw. in den Browser kopieren).
2. «Mit Google anmelden» – bitte mit ${em||'dieser E-Mail-Adresse'}. Beim ersten Mal erscheint eine Warnmeldung «Google hat diese App nicht überprüft» - dies bestätigen über «Erweitert» → «Weiter».
3. Tipp: Seite als App ablegen – Android/Chrome: Menü ⋮ → «Zum Startbildschirm hinzufügen»; iPhone/Safari: Teilen → «Zum Home-Bildschirm».

Wo finde ich was?
• Kirchenjahr: alle Termine, antippen öffnet den Termin.
• Termin: Plan des Tages (Liederplan bzw. Scholaplan) mit Links zu den Noten.
• Gesänge (Schola / Chor): Register aller Gesänge mit Noten.
• Liederbuch: alle Liednummern.
• Verwaltung › Hilfe: kurze Erklärungen und «Offline-Noten» (Noten auf dem Gerät speichern, damit sie auch ohne Netz verfügbar sind).

Noten öffnen sich direkt in der App im Vollbild; oben rechts schliesst «✕ Schliessen».
Wenn etwas nicht klappt, melde dich einfach bei mir.`;
const OB_MAIL=()=>'Schola-Planer St. Pelagiberg: '+location.origin+location.pathname+'\n\nDu bist zum Schola-Planer eingeladen.\nBitte mit diesem Google-Konto anmelden. Beim ersten Mal erscheint eine Warnmeldung «Google hat diese App nicht überprüft» - dies bestätigen über «Erweitert» → «Weiter».';
/* KI-Zugang (Build 127): Wer in Notator Blätter lesen darf, steht als Secret TESTER beim Cloudflare Worker «notator-ki-proxy». Cloudflare zeigt den Wert nicht mehr an, deshalb merkt sich
   das Häkchen «KI» (m.ki in der privaten Mitgliederdatei) die Personen; die fertige Liste wird von hier kopiert. Eintragen muss Matthias selbst – der Planer hat keinen Zugang zu Cloudflare. */
const OB_CF='https://dash.cloudflare.com/?to=/:account/workers/services/view/notator-ki-proxy/production/settings',OB_GC='https://console.cloud.google.com/auth/audience?project=689606502893';
const obKiListe=()=>(OB.rows||[]).map(u=>u.email.toLowerCase()).filter(em=>obMeta(em).ki).join(', ');
/* Anleitung zum Onboarding (Build 86) */
function onboardHelp(){
  return `<details class="card" id="obhelp"><summary><b>Anleitung: Mitgliedern Zugriff geben</b></summary>
  <div class="small" style="margin-top:8px;line-height:1.5">
   <p style="margin:6px 0 2px"><b>Schritt 1: Google-Konto zulassen (jedes Mitglied)</b></p>
   <ol style="margin:0 0 8px 18px;padding:0">
    <li><a href="${OB_GC}" target="_blank" rel="noopener">Google Cloud Console: Zielgruppe / Testnutzer ↗</a> öffnen → «Add users» / «Nutzer hinzufügen».</li>
    <li>Die Google-E-Mail des Mitglieds eintragen und speichern (höchstens 100 Personen). Ohne Eintrag ist die Anmeldung in Planer und Notator nicht möglich. Google schickt dabei keine Mail.</li></ol>
   <p style="margin:6px 0 2px"><b>Schritt 2: Zugriff vergeben (jedes Mitglied, Karte «Onboarding» oben)</b></p>
   <ol style="margin:0 0 8px 18px;padding:0">
    <li>Die Mitgliederliste lädt von selbst. Unter «Person hinzufügen» Name und Google-E-Mail eintragen; bei Organisten «Organist» ankreuzen (sieht Organistennoten).</li>
    <li>Rechte wählen: <b>Liturgie</b> (Noten/PDFs) meist «Lesen»; <b>Planer</b> (Termine, Register) «Lesen», «Bearbeiten» nur für Mitverwalter; <b>Notator</b> nur, wenn Notator-Dateien sichtbar sein sollen – dann «Lesen», damit deine Stücke geschützt bleiben.</li>
    <li>Häkchen «Einladung per E-Mail senden» setzen (Google verschickt die Freigabemail mit Planer-Link, eine je Person).</li>
    <li>«Hinzufügen».</li></ol>
   <p style="margin:6px 0 2px"><b>Schritt 3: KI-Zugang (nur wer in Notator Blätter lesen soll)</b></p>
   <ol style="margin:0 0 8px 18px;padding:0">
    <li>In der Tabelle oben bei der Person «KI» ankreuzen, dann «KI-Liste kopieren». Beim ersten Mal auch alle ankreuzen, die bei Cloudflare schon eingetragen sind.</li>
    <li><a href="${OB_CF}" target="_blank" rel="noopener">Cloudflare: Worker «notator-ki-proxy» → Settings ↗</a> öffnen (ganz oben «Runtime variables and secrets»).</li>
    <li>In der Zeile <b>TESTER</b> auf den Stift ✎ klicken → «Rotate» → die kopierte Liste einfügen → «Deploy». ADMIN und ANTHROPIC_API_KEY nicht anfassen.</li>
    <li>Der neue Wert <b>ersetzt</b> die ganze Liste, und Cloudflare zeigt den alten nicht mehr an. Personen, die nicht in der Tabelle stehen, von Hand anfügen (mit Komma getrennt).</li></ol>
   <p style="margin:6px 0 2px"><b>Schritt 4: Das Mitglied meldet sich an</b></p>
   <ul style="margin:0 0 8px 18px;padding:0">
    <li>Mit genau diesem Google-Konto. Beim ersten Login erscheint «Google hat diese App nicht überprüft»: «Erweitert» → «Weiter». Der Planer öffnet sich als «Nur Lesen».</li>
    <li>KI-Zugang: in Notator «PDF lesen» → «Mit Google anmelden». Kein eigener API-Key nötig; Grenze CHF 20 je Person und Monat, CHF 40 für alle zusammen.</li></ul>
   <p style="margin:6px 0 2px"><b>Zu beachten</b></p>
   <ul style="margin:0 0 4px 18px;padding:0">
    <li>Die Mail geht nur, wenn eine Freigabe neu angelegt wird, nicht bei blossen Änderungen der Rechte.</li>
    <li>Wer Lesezugriff auf einen Ordner hat, kann die Dateien in Drive trotzdem öffnen: «ausblenden» ist kein Schutz.</li>
    <li>Die App fordert vollen Drive-Zugriff an (auch auf das eigene Drive der Mitglieder).</li>
    <li>Entfernen: ✕ in der Tabelle nimmt alle Freigaben der Person weg. Separat löschen: den Testnutzer in der <a href="${OB_GC}" target="_blank" rel="noopener">Google Cloud Console ↗</a> und, bei KI-Zugang, die Adresse in TESTER bei <a href="${OB_CF}" target="_blank" rel="noopener">Cloudflare ↗</a> (Liste neu kopieren und einfügen).</li></ul>
  </div></details>`}
function onboardCard(){
  if(READONLY)return '';
  return `<div class="card" id="obcard"><h2>Onboarding (Zugriff vergeben)</h2>
   <p class="small">Gibt Personen mit Google-Konto Zugriff auf deine Drive-Ordner: <b>Liturgie</b> (Noten/PDFs, inkl. Unterordner), <b>Planer</b> (Plandaten) und optional <b>Notator</b> (Notator-Ordner). Die Freigaben werden direkt in Google Drive gesetzt und lassen sich dort auch einsehen.</p>
   <p class="small" style="margin:6px 0">Google Cloud Console (Testnutzer abgleichen): <a href="${OB_GC}" target="_blank" rel="noopener">Zielgruppe / Testnutzer ↗</a> · <a href="https://console.cloud.google.com/apis/credentials/consent?project=689606502893" target="_blank" rel="noopener">Zustimmungsbildschirm (alte Ansicht) ↗</a><br>KI-Zugang für Notator (Secret TESTER): <a href="${OB_CF}" target="_blank" rel="noopener">Cloudflare «notator-ki-proxy» ↗</a><br>Alle Schritte für neue Mitglieder: Anleitung unten.</p>
   <div id="obbody"><button class="btn" id="obload">Zugriffe laden</button></div></div>`}
function obRender(){
  const b=$('#obbody');if(!b)return;
  const sel=(lv,u)=>{const c=u[lv];const v=c?c.role:'';const dis=c&&c.inh?' title="Geerbt von einem übergeordneten Ordner: erhöhen ist möglich, senken nur dort"':'';
    return `<select data-ob="${lv}" data-em="${esc(u.email)}"${dis}><option value="">–</option>${Object.keys(OB_ROLE).map(r=>`<option value="${r}"${v===r?' selected':''}>${OB_ROLE[r]}</option>`).join('')}</select>`};
  const rows=(OB.rows||[]).map(u=>{const m=obMeta(u.email);return `<tr><td style="min-width:190px"><div style="display:flex;gap:4px"><input type="text" data-obm="first" data-em="${esc(u.email)}" value="${esc(m.first||'')}" placeholder="Vorname" style="width:50%;min-width:0"><input type="text" data-obm="last" data-em="${esc(u.email)}" value="${esc(m.last||'')}" placeholder="Nachname" style="width:50%;min-width:0"></div><input type="email" data-obmail="${esc(u.email)}" value="${esc(u.email)}" style="width:100%;margin-top:4px" title="E-Mail ändern: Rechte werden auf die neue Adresse übertragen"><input type="tel" data-obm="tel" data-em="${esc(u.email)}" value="${esc(m.tel||'')}" placeholder="Telefon / Handy (optional)" style="width:100%;margin-top:4px"><label class="small" style="display:block;margin-top:4px"><input type="checkbox" data-obo="${esc(u.email)}" ${m.org?'checked':''}> Organist (sieht Organistennoten)</label><label class="small" style="display:block;margin-top:4px" title="Merkhilfe für die Liste TESTER bei Cloudflare – eingetragen wird dort von Hand"><input type="checkbox" data-obki="${esc(u.email)}" ${m.ki?'checked':''}> KI (Blätter lesen in Notator)</label>${u.name&&!m.first&&!m.last?`<span class="small muted">Google: ${esc(u.name)}</span>`:''}</td><td>${sel('lit',u)}</td><td>${sel('pl',u)}</td><td>${sel('nt',u)}</td><td style="white-space:nowrap"><button class="btn sm" data-obinv="${esc(u.email)}" title="Einladung per E-Mail-Programm senden">✉ Einladung</button> <button class="btn sm" data-obdel="${esc(u.email)}" title="Alle Freigaben entfernen">✕</button></td></tr>`}).join('');
  const opt=`<option value="">–</option>${Object.keys(OB_ROLE).map(r=>`<option value="${r}">${OB_ROLE[r]}</option>`).join('')}`;
  b.innerHTML=`<div class="tw"><table><thead><tr><th>Person (Vorname, Nachname, E-Mail)</th><th>Liturgie</th><th>Planer</th><th>Notator</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="5" class="muted">Noch niemand freigegeben.</td></tr>'}</tbody></table></div>
   <h3 style="margin-top:14px">Person hinzufügen</h3>
   <div class="fields"><label><span>Vorname</span><input type="text" id="obfn" autocomplete="off"></label><label><span>Nachname</span><input type="text" id="obln" autocomplete="off"></label>
    <label class="wide" style="grid-column:1/-1"><span>Telefon / Handy (optional)</span><input type="tel" id="obtel" autocomplete="off"></label>
    <label class="small" style="grid-column:1/-1;display:flex;gap:6px;align-items:center"><input type="checkbox" id="oborg"> Organist (sieht Organistennoten)</label>
    <label class="wide" style="grid-column:1/-1"><span>Google-E-Mail-Adresse</span><input type="email" id="obem" placeholder="name@gmail.com" autocomplete="off"></label>
    <label><span>Liturgie</span><select id="oblit">${opt.replace('value="reader"','value="reader" selected')}</select></label>
    <label><span>Planer</span><select id="obpl">${opt.replace('value="reader"','value="reader" selected')}</select></label>
    <label><span>Notator</span><select id="obnt">${opt}</select></label></div>
   <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="obmail" checked><span>Einladung per E-Mail senden (Google-Freigabemail mit Planer-Link)</span></label>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn pri" id="obadd">Hinzufügen</button><button class="btn" id="obre">Neu laden</button><button class="btn" id="obkic" title="E-Mail-Adressen aller Personen mit Häkchen «KI», für das Secret TESTER bei Cloudflare">KI-Liste kopieren</button></div>
   <p class="small" id="obmsg" style="margin-top:8px">${esc(OB.msg)}</p>
   <p class="hint">Mit dem Häkchen «Einladung per E-Mail» schickt Google eine Freigabemail (eine je Person) mit dem Planer-Link; ohne Häkchen teilst du den Link selbst. Die Mail geht nur, wenn mindestens eine Freigabe neu angelegt wird (nicht bei blossen Änderungen). Bei bestehenden Mitgliedern öffnet «✉ Einladung» dein E-Mail-Programm mit fertigem Text (Google kann eine Freigabemail nicht erneut senden). Vor-/Nachname und Telefon werden privat in deinem Drive gespeichert («Schola-Planer-Mitglieder.json», nicht geteilt). Ändern der E-Mail überträgt die Rechte auf die neue Adresse. Das Google-Konto muss zusätzlich für die App zugelassen sein (Google Cloud Console → OAuth-Zustimmungsbildschirm → Testnutzer), sonst ist die Anmeldung im Planer nicht möglich. «Planer = Bearbeiten» erlaubt Termine/Register zu ändern; Backups kann nur der Besitzer anlegen. Liturgie «Bearbeiten» erlaubt, Dateien zu ändern und zu löschen.</p>`;
}
function bindOnboard(){
  const b=$('#obbody');if(!b)return;
  const say=t=>{OB.msg=t;const m=$('#obmsg');if(m)m.textContent=t};
  const reload=async()=>{try{await obLoad();obRender()}catch(e){b.innerHTML='<p class="small" style="color:#a8322d">Fehler: '+esc(e&&e.message||e)+'</p><button class="btn" id="obload">Nochmals versuchen</button>'}};
  const start=async()=>{b.innerHTML='<p class="small muted">Lade …</p>';if(!await obIsOwner()){b.innerHTML='<p class="small muted">Nur der Besitzer der Ordner kann Zugriffe vergeben.</p>';return}await reload()};
  b.onclick=async e=>{
    if(e.target.id==='obload'){start();return}
    if(e.target.id==='obre'){await reload();return}
    if(e.target.id==='obadd'){
      const em=($('#obem').value||'').trim().toLowerCase();const lv={lit:$('#oblit').value,pl:$('#obpl').value,nt:$('#obnt').value};
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){say('Bitte eine gültige E-Mail-Adresse eingeben.');return}
      if(!lv.lit&&!lv.pl&&!lv.nt){say('Mindestens eine Ebene wählen.');return}
      {const fn=($('#obfn').value||'').trim(),ln=($('#obln').value||'').trim();const tl=($('#obtel').value||'').trim();if(fn||ln||tl){OB.meta=OB.meta||{};OB.meta[em]=Object.assign(OB.meta[em]||{},{first:fn,last:ln,tel:tl})}}
      if($('#oborg')&&$('#oborg').checked){OB.meta=OB.meta||{};OB.meta[em]=Object.assign(OB.meta[em]||{},{org:true})}
      const txt=['Liturgie','Planer','Notator'].map((n,i)=>[lv.lit,lv.pl,lv.nt][i]?n+': '+OB_ROLE[[lv.lit,lv.pl,lv.nt][i]]:'').filter(Boolean).join(', ');
      if(!confirm('Zugriff in Google Drive vergeben an '+em+'?\n'+txt))return;
      e.target.disabled=true;say('Gebe frei …');
      try{let mail=$('#obmail')&&$('#obmail').checked;for(const k of ['nt','lit','pl']){if(lv[k]){const sent=await obSet(em,k,lv[k],mail);if(sent)mail=false}}await obMetaSave().catch(()=>{});await rollenSave().catch(()=>{});say('Freigegeben: '+em+' ('+txt+')'+($('#obmail')&&$('#obmail').checked?' – Einladung per E-Mail versendet':''));await reload()}
      catch(err){say('Fehler: '+(err&&err.message||err))}
      e.target.disabled=false;return}
    if(e.target.id==='obkic'){const tx=obKiListe();if(!tx){say('Noch niemand mit Häkchen «KI».');return}
      try{await navigator.clipboard.writeText(tx);say('KI-Liste kopiert ('+tx.split(', ').length+' Adressen). Jetzt bei Cloudflare als TESTER einfügen – sie ersetzt die bisherige Liste.')}catch(err){prompt('KI-Liste (kopieren und bei Cloudflare als TESTER einfügen):',tx)}return}
    const iv=e.target.closest('[data-obinv]');
    if(iv){const em=iv.dataset.obinv,m=obMeta(em);const nm=m.first||'';
      const body=(nm?'Hallo '+nm+',\n\n':'Hallo,\n\n')+OB_MAIL_LANG(em)+'\n\nLiebe Grüsse\nMatthias';
      location.href='mailto:'+encodeURIComponent(em).replace(/%40/,'@')+'?subject='+encodeURIComponent('Einladung Schola-Planer St. Pelagiberg')+'&body='+encodeURIComponent(body);return}
    const d=e.target.closest('[data-obdel]');
    if(d){const em=d.dataset.obdel;if(!confirm('Alle Freigaben für '+em+' entfernen (Liturgie, Planer, Notator)?'))return;
      try{for(const k of ['lit','pl','nt'])await obSet(em,k,'');const ki=obMeta(em).ki;await reload();say('Entfernt: '+em+(ki?' – hatte KI-Zugang: Liste neu kopieren und bei Cloudflare als TESTER einfügen.':''))}catch(err){say('Fehler: '+(err&&err.message||err))}}};
  b.onchange=async e=>{
    const oc=e.target.closest('input[data-obo]');
    if(oc){const em=oc.dataset.obo.toLowerCase();OB.meta=OB.meta||{};const m=OB.meta[em]=OB.meta[em]||{};if(oc.checked)m.org=true;else delete m.org;
      try{await obMetaSave();await rollenSave();say('Organist-Kennzeichen gespeichert.')}catch(err){say('Fehler beim Speichern: '+(err&&err.message||err))}return}
    const kc=e.target.closest('input[data-obki]');
    if(kc){const em=kc.dataset.obki.toLowerCase();OB.meta=OB.meta||{};const m=OB.meta[em]=OB.meta[em]||{};if(kc.checked)m.ki=true;else delete m.ki;
      try{await obMetaSave();say('Gemerkt. Jetzt «KI-Liste kopieren» und bei Cloudflare als TESTER einfügen – erst dann gilt es.')}catch(err){say('Fehler beim Speichern: '+(err&&err.message||err))}return}
    const nf=e.target.closest('input[data-obm]');
    if(nf){const em=nf.dataset.em.toLowerCase();OB.meta=OB.meta||{};const m=OB.meta[em]=OB.meta[em]||{};m[nf.dataset.obm]=nf.value.trim();
      try{await obMetaSave();say('Name gespeichert.')}catch(err){say('Fehler beim Speichern des Namens: '+(err&&err.message||err))}return}
    const ne=e.target.closest('input[data-obmail]');
    if(ne){const old=ne.dataset.obmail,nw=ne.value.trim().toLowerCase();
      if(nw===old.toLowerCase())return;
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nw)){say('Bitte eine gültige E-Mail-Adresse eingeben.');ne.value=old;return}
      const u=(OB.rows||[]).find(x=>x.email.toLowerCase()===old.toLowerCase());
      const lv=['lit','pl','nt'].filter(k=>u&&u[k]&&!u[k].inh);
      if(!confirm('E-Mail-Adresse ändern?\n'+old+' → '+nw+'\nDie Rechte werden auf die neue Adresse übertragen und für die alte entfernt (ohne Einladungsmail).'+(u&&['lit','pl','nt'].some(k=>u[k]&&u[k].inh)?'\nGeerbte Rechte lassen sich nicht übertragen.':''))){ne.value=old;return}
      try{for(const k of ['nt','lit','pl'])if(lv.includes(k))await obSet(nw,k,u[k].role,false);
        for(const k of ['lit','pl','nt'])if(lv.includes(k))await obSet(old,k,'');
        OB.meta=OB.meta||{};if(OB.meta[old.toLowerCase()]){OB.meta[nw]=OB.meta[old.toLowerCase()];delete OB.meta[old.toLowerCase()];await obMetaSave()}
        say('E-Mail geändert: '+nw);await reload()}catch(err){say('Fehler: '+(err&&err.message||err));await reload()}return}
    const s=e.target.closest('select[data-ob]');if(!s)return;
    const em=s.dataset.em,k=s.dataset.ob,r=s.value;
    if(!confirm((r?'Zugriff auf «'+{lit:'Liturgie',pl:'Planer',nt:'Notator'}[k]+'» für '+em+' ändern auf: '+OB_ROLE[r]:'Zugriff auf «'+{lit:'Liturgie',pl:'Planer',nt:'Notator'}[k]+'» für '+em+' entfernen')+'?')){await reload();return}
    try{await obSet(em,k,r);say('Gespeichert.');await reload()}catch(err){say('Fehler: '+(err&&err.message||err));await reload()}};
  /* Build 122: Mitglieder beim Öffnen der Ansicht automatisch laden (bisher nur per Knopf «Zugriffe laden»); eine schon geladene Liste erscheint sofort und wird im Hintergrund aufgefrischt */
  if(GD.cached()){if(OB.rows&&OB.rows.length){obRender();reload()}else start()}
}
