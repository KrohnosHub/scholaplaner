/* ---------- Register-Zugriff ---------- */
/* Gleicher Titel, verschiedene Gesänge (Build 130): Art in Klammern am Ende, z. B. «Viderunt omnes (Graduale)» / «Viderunt omnes (Communio)» */
const ART_RE=[['Introitus',/^introit/],['Graduale',/^gradual/],['Alleluia',/^allelu/],['Tractus',/^tractus/],['Sequenz',/^sequen/],['Offertorium',/^off(ert|\b)/],['Communio',/^(commun|kommun)/]];
const artWort=x=>{const n=norm(x),a=ART_RE.find(y=>y[1].test(n));return a?a[0]:''};
const artTag=n=>{const m=String(n||'').match(/\([^()]*\)/g);if(!m)return '';for(let i=m.length-1;i>=0;i--){const a=artWort(m[i].slice(1,-1));if(a)return a}return ''};
/* Arten, die zu einer Position im Plan oder Register passen («Graduale/Alleluia» = beide) */
const posArts=p=>{const n=norm(p),o=[];[['Introitus',/introit/],['Graduale',/gradual/],['Alleluia',/allelu/],['Tractus',/tractus/],['Sequenz',/sequen/],['Offertorium',/offert|opfer/],['Communio',/commun/]].forEach(x=>{if(x[1].test(n))o.push(x[0])});if(/kommun/.test(n))o.push('Communio');return o};
const artPo=n=>{const t=artTag(n);return !t?'':/^(Graduale|Alleluia|Tractus|Sequenz)$/.test(t)?'Graduale/Alleluia':t};
/* Planzeile x meint den Registereintrag r: Titel gleich und, falls r eine Art trägt, Art bzw. Position passend */
const rowIs=(x,r)=>{if(!(sameT(x.t,r.name)||sameT(x.t,r.orig)))return false;const t=artTag(r.name);if(!t)return true;const xt=artTag(x.t);if(xt)return xt===t;const a=posArts(x.p);return !a.length||a.includes(t)};
const regKey=(a,nr,name)=>a+'|'+nr+'|'+name;
/* Dateien im Papierkorb (ID-Liste, lokal gemerkt): Links darauf werden nie angezeigt */
let DEAD=new Set(LS.get('sp.dead',[]));
const isDriveRef=u=>/drive\.google\.com|docs\.google\.com/.test(u||'')||/^[\w-]{25,}$/.test(String(u||'').trim());
const deadId=u=>{const id=isDriveRef(u)&&ntMid(u);return id&&DEAD.has(id)?id:null};
function regStrip(l){if(!DEAD.size)return l;
  return l.map(r=>{let x=r;['cn','on','yt'].forEach(f=>{const a=parseLinks(r[f]);if(a.some(y=>deadId(y.u))){if(x===r)x={...r};x[f]=lnkStr(a.filter(y=>!deadId(y.u)))}});
    if(r.nt){const a=ntParse(r.nt);if(a.some(y=>deadId(y.u))){if(x===r)x={...r};x.nt=ntStr(a.filter(y=>!deadId(y.u)))}}return x})}
const REG=()=>regStrip(REG0());
const REG0=()=>{
  const base=D.chants.map(c=>({art:c[0],nr:c[1],name:c[2],use:c[3],cnt:c[4],last:c[5],hint:c[6],yt:c[7]||'',cn:c[8]||'',on:c[9]||'',fe0:c[10]||[],po0:c[11]!=null?c[11]:(c[3]||''),key:regKey(c[0],c[1],c[2]),base:true}));
  const cu=S.custom.map(c=>({art:c.art,nr:c.nr||'',name:c.name,use:'',cnt:'',last:'',hint:'',yt:'',fe0:[],po0:'',key:regKey(c.art,c.nr||'',c.name),base:false}));
  return base.concat(cu).map(r=>{const o=S.reg[r.key]||{};const x={...r,orig:r.name,onr:r.nr,hide:!!o.hide,ers:o.ers||'',art0:r.art};if(o.art)x.art=o.art;
    ['cn','yt','on'].forEach(k=>{if(o[k]==='-')x[k]='';else if(o[k])x[k]=o[k]});if(o.nt)x.nt=o.nt;x.fx=Array.isArray(o.fe);x.fe=x.fx?akFe(o.fe,x.fe0,o.upd):x.fe0;x.po=o.po!=null&&o.po!==''?o.po:x.po0;if(o.nm)x.name=o.nm;if(!x.po)x.po=artPo(x.name);if(o.nrs)x.nr=o.nr||'';x.raw={cn:x.cn||'',on:x.on||'',nt:x.nt||''};const nl=normLinks(x);x.cn=nl.cn;x.on=nl.on;x.nt=nl.nt;return x});
};
/* Links: «Bezeichnung|URL ; Bezeichnung|URL» oder nur URLs */
const parseLinks=s=>String(s||'').split(/\s*;\s*/).map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('|');return i>0&&/^https?:/.test(x.slice(i+1))?{l:x.slice(0,i).replace(/^Choralnoten\b/i,'Choral').replace(/^Organistennoten\b/i,'Orgel'),u:x.slice(i+1)}:/^https?:/.test(x)?{l:'',u:x}:null}).filter(Boolean);
const partOf=p=>{const m=/(?:^|[^A-Za-z])(Kyrie|Gloria|Sanctus|Agnus|Ite\b)/i.exec(String(p||'').trim());return m?m[1].toLowerCase():''};
const lnkStr=l=>l.map(x=>(x.l?x.l+'|':'')+x.u).join(' ; ');
/* Links eines Gesangs; bei Messteilen (Kyrie, Gloria …) nur die Links mit passender Teil-Bezeichnung */
/* Alte Versionen (Build 91): Dateien im Drive-Ordner «alt» (ohne Unterordner). Kategorie «Notator» = alles andere. */
const ALT_FOLDER='1na4i6KGlePisA8ENF0tQU6mOdrBnd_PO';
let ALT_IDS=new Set(LS.get('sp.altids',[]));
/* «#aktuell» am Link (im Link-Editor gesetzt) hebt die Kennzeichnung «alt» für diese Datei auf (Build 110) */
const isAlt=u=>{const id=ntMid(u);return !!id&&ALT_IDS.has(id)&&!/#aktuell\s*$/.test(String(u||''))};
const altOn=()=>!!S.alt;
const altVis=x=>altOn()||!isAlt(x.u);
let ALT_ERR='';
let ALT_NAMES=new Map(); /* ID → Dateiname im Ordner «Liturgie», nur nach dem Einlesen (für den Abgleich) */
async function altLoad(force){
  try{ALT_ERR='';if(!GD.cached()){ALT_ERR='nicht angemeldet';return false}
    if(!force&&Date.now()-LS.get('sp.altt',0)<6*36e5)return false;
    const ids=[];let tok='';
    do{const u='https://www.googleapis.com/drive/v3/files?'+new URLSearchParams({q:"'"+ALT_FOLDER+"' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'",fields:'nextPageToken,files(id,name)',pageSize:'1000',...(tok?{pageToken:tok}:{})});
      const j=await (await GD.fetch(u,{},false)).json();(j.files||[]).forEach(f=>{ids.push(f.id);ALT_NAMES.set(f.id,f.name||'')});tok=j.nextPageToken||''}while(tok);
    const ch=ids.length!==ALT_IDS.size||ids.some(i=>!ALT_IDS.has(i));
    ALT_IDS=new Set(ids);LS.set('sp.altids',ids);LS.set('sp.altt',Date.now());return ch}catch(e){ALT_ERR=String(e&&e.message||e);console.warn('altLoad',e);return false}}
const linksSel=(s,pos,pred)=>{const l=parseLinks(s).filter(pred),pp=partOf(pos);if(!pp)return l;if(!l.some(x=>partOf(x.l)))return l;const own=l.filter(x=>partOf(x.l)===pp);return own.length?own:l.filter(x=>!partOf(x.l))}; const linksFor=(s,pos)=>linksSel(s,pos,altVis); /* Build 105: hat ein Messteil eigene Links, gelten nur diese – unbezeichnete Links erscheinen nur bei Teilen ohne eigenen Link */
/* Build 119: gibt es nur «alte» Versionen (Ordner Liturgie, nicht als «aktuell» markiert), gelten diese – mit Kennzeichen old, damit Termin und Auftrittsmodus warnen können */
function linksOrOld(s,pos){const cur=linksFor(s,pos);if(cur.length||altOn())return {l:cur,old:false};
  const o=linksSel(s,pos,x=>isAlt(x.u));return {l:o,old:o.length>0}}
/* Stücke eines Termins, zu denen nur eine alte Version vorliegt: [{t,kind}] */
function oldOnlyList(ev){const out=[],reg=REG();
  getTermin(ev).rows.filter(r=>(r.t||r.n)&&okind(r)!=='OX'&&(isChant(r)||r.k==='C')).forEach(r=>{const c=lookupChant(r,reg);if(!c)return;
    [['cn','Choral'],...(canOrgan()?[['on','Orgel']]:[])].forEach(([k,n])=>{if(c[k]&&linksOrOld(c[k],r.p).old)out.push({t:rowTitle(r)||c.name,kind:n})})});
  return out}
function oldBanner(ev){const l=oldOnlyList(ev);if(!l.length)return '';
  return `<div class="card" style="border-left:4px solid #c77c00;background:#fff7e6"><b>⚠ Nur alte Version vorhanden</b><p class="small" style="margin:4px 0 0">${l.map(x=>esc(x.t)+' <span class="muted">('+x.kind+')</span>').join(' · ')}<br>Im Auftrittsmodus werden die alten Noten angezeigt, solange es keine aktuelle Fassung gibt.</p></div>`}

/* ---- Notator-Dateien (nt) und Link-Bereinigung ---- */
const ntMid=u=>{const m=/\/d\/([\w-]{15,})|[?&]id=([\w-]{15,})|^([\w-]{25,})$/.exec(String(u||'').trim());return m&&(m[1]||m[2]||m[3])};
/* nt: eine Datei (URL/ID) oder «Teil|URL ; Teil|URL» (z. B. Kyrie, Gloria …) */
const ntParse=s=>String(s||'').split(/\s*;\s*/).map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('|');const l=i>0&&!/^https?:/.test(x.slice(0,i))?x.slice(0,i).trim():'';const u=(l?x.slice(i+1):x).trim();return ntMid(u)?{l,u}:null}).filter(Boolean);
const ntStr=l=>l.map(x=>(x.l?x.l+'|':'')+x.u).join(' ; ');
const PART_RANK=[/introit/i,/kyrie/i,/gloria/i,/graduale|tractus|absolve|alleluia/i,/sequenz|dies irae/i,/credo/i,/offert/i,/sanctus/i,/agnus/i,/communio|kommunion/i,/^ite\b/i];
const partRank=l=>{const i=PART_RANK.findIndex(r=>r.test(l||''));return i};
const sortParts=a=>a.map((x,i)=>({x,i,r:partRank(x.l)})).sort((p,q)=>p.r-q.r||p.i-q.i).map(p=>p.x);
const NT_LAB=/\.notator|Notator-Datei/i;
/* Bezeichnung bereinigen: «Choral»/«Orgel»/«(Notator-PDF)» sind überflüssig; Messteil bleibt */
const cleanLab=l=>{let s=String(l||'').trim();
  s=s.replace(/^.*_(Kyrie|Gloria|Sanctus|Agnus Dei|Ite missa est)$/i,'$1');
  s=s.replace(/\s*[–-]?\s*Notator-Datei.*$/i,'').replace(/\s*\(\.notator\)\s*$/i,'');
  s=s.replace(/\s*\((?:Choral|Orgel)[^)]*\)\s*$/i,'').replace(/\s*[–-]\s*(?:Choral|Orgel)\s*$/i,'');
  if(/^(Choral|Orgel|Choralnoten|Organistennoten)(\s*\d+)?$/i.test(s)) s='';
  return s.trim()};
const dedupL=a=>{const seen=new Set();return a.filter(x=>{const k=ntMid(x.u)||x.u;if(seen.has(k))return false;seen.add(k);return true})};
function normLinks(x){
  let nts=ntParse(x.nt); const out={};
  for(const k of ['cn','on']){const keep=[];
    for(const l of parseLinks(x[k])){
      if(NT_LAB.test(l.l||'')){const lab=cleanLab(l.l);if(!nts.some(n=>ntMid(n.u)===ntMid(l.u)))nts.push({l:lab,u:l.u});continue}
      keep.push({l:cleanLab(l.l),u:l.u})}
    out[k]=lnkStr(sortParts(dedupL(keep)))}
  nts=sortParts(dedupL(nts.map(n=>({l:cleanLab(n.l),u:n.u}))));
  return {cn:out.cn,on:out.on,nt:ntStr(nts)}}
/* bereinigte Links dauerhaft im Register speichern (nur Bearbeiter) */
function persistNorm(){let n=0;
  REG().forEach(r=>{const w=r.raw;if(!w||(w.cn===r.cn&&w.on===r.on&&w.nt===r.nt))return;
    const ob=S.reg[r.key]=S.reg[r.key]||{};ob.cn=r.cn||(w.cn?'-':'');ob.on=r.on||(w.on?'-':'');ob.nt=r.nt||'';save();regPut(r.key);n++});
  return n}
/* Anzeigename: eigene Bezeichnung, sonst «Orgel»; nur mehrere unbenannte Links werden nummeriert */
const lnkName0=(a,i,lab)=>{const x=a[i];if(x.l)return x.l;const u=a.filter(y=>!y.l);return u.length>1?lab+' '+(u.indexOf(x)+1):lab};
const lnkName=(a,i,lab)=>lnkName0(a,i,lab)+(isAlt(a[i].u)?' (alt)':'');
const lnkHtml=(s,lab)=>parseLinks(s).filter(altVis).map((x,i,a)=>`<a class="l1" href="${esc(x.u)}" target="_blank" rel="noopener">${esc(lnkName(a,i,lab))}</a>`).join('');
const ntTitle=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)/g,' ').replace(/\b(Männerschola|Maennerschola|Frauenschola|Männerchor|Chörli|Chor|Schola)\b/gi,' ').replace(/\bSR\s*\d+/gi,' ').replace(/[….:;*]+/g,' ').replace(/\s+/g,' ').trim().split(/\s+/).slice(0,6).join(' ');
const ntLink=(n,x)=>'https://krohnoshub.github.io/notator/#drive='+ntMid(x.u)+'&song='+encodeURIComponent(ntTitle(n));
const NT_PART_NAME={kyrie:'Kyrie',gloria:'Gloria',sanctus:'Sanctus',agnus:'Agnus Dei',ite:'Ite missa est'};
const ntUrl=(n,c,pos)=>{const t=encodeURIComponent(ntTitle(n));
  if(c&&c.nt){const l=ntParse(c.nt),pp=partOf(pos);
    const x=(pp&&l.find(y=>partOf(y.l)===pp))||l.find(y=>!y.l)||(!pp&&l[0]);
    if(x)return ntLink(n,x);
    /* Messteil ohne eigene Datei (z. B. Ite, nur Kyrie/Agnus verknüpft): nicht nur den Messtitel suchen –
       sonst öffnet Notator die Datei «Messe XVII» eines anderen Teils –, sondern «Messe XVII – Ite missa est». */
    if(pp&&l.some(y=>partOf(y.l)))return 'https://krohnoshub.github.io/notator/#song='+encodeURIComponent(ntTitle(n)+' – '+NT_PART_NAME[pp])}
  return 'https://krohnoshub.github.io/notator/#song='+t};
const regPut=k=>{const o=S.reg[k]||{};
  /* Build 130: eine beim Lesen korrigierte Fest-Zuordnung (akFe) mitspeichern – sonst ging sie verloren, sobald am Eintrag etwas anderes geändert wurde */
  if(Array.isArray(o.fe)){const c=D.chants.find(c=>regKey(c[0],c[1],c[2])===k);if(c)o.fe=akFe(o.fe,c[10]||[],o.upd)}
  dbPut('register',k,{cn:o.cn||'',yt:o.yt||'',on:o.on||'',nm:o.nm||'',nr:o.nr||'',nrs:!!o.nrs,hide:!!o.hide,fe:Array.isArray(o.fe)?JSON.stringify(o.fe):'',po:o.po||'',nt:o.nt||''})};

/* Karte «Alte Versionen» (Verwaltung › Daten & Sicherung): zeigt, was erkannt wurde, damit man es prüfen kann */
function altCard(){
  const n=ALT_IDS.size,t=LS.get('sp.altt',0);let used=0;
  try{REG().forEach(r=>['cn','on'].forEach(k=>parseLinks(r[k]).forEach(x=>{if(isAlt(x.u))used++})))}catch(e){}
  return `<div class="card"><h2>Alte Versionen</h2><p class="small">Dateien direkt im Drive-Ordner «alt» gelten als «alt» (Zusatz « (alt)» im Link-Titel, standardmässig ausgeblendet). Alles andere gilt als «Notator».</p>
  <p class="small" id="altst">${n} Dateien im Ordner erkannt${t?' · Stand '+fmtDT(t):''} · ${used} Links im Register zeigen auf alte Dateien${ALT_ERR?` · <b style="color:#a8322d">Fehler: ${esc(ALT_ERR)}</b>`:''}</p>
  <button class="btn" id="altgo">Ordner «alt» jetzt neu einlesen</button></div>`}
function bindAlt(){const b=$('#altgo');if(b)b.onclick=async()=>{b.disabled=true;await altLoad(true);b.disabled=false;render()}}
