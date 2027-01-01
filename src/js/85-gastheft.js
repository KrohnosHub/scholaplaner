/* --- Link für Gäste (Build 129): ein Notenheft (PDF) je Termin für Personen ohne Google-Konto -------------------------------
   Seite 1 = Liederplan mit Seitenzahlen, danach die Choralnoten in der Reihenfolge des Ablaufs (gibt es nur eine alte Fassung: diese).
   Öffentlich per Link ist nur dieses eine PDF im Ordner «Schola-Planer-Gäste» (Drive-Stamm des Besitzers, nicht geteilt).
   Die Ordner «Liturgie» und «Notator» bleiben unverändert. Hinweise und Notizen kommen nie ins Heft (können Namen enthalten).
   Aktualisieren ersetzt den Inhalt der gleichen Datei (Link bleibt). Sperren und Ablauf: zuerst Freigabe entfernen, dann Papierkorb –
   eine Datei im Papierkorb bliebe sonst für Gäste weiterhin lesbar. */
const GA_DIR='Schola-Planer-Gäste',GA_TAGE=14,GA_V='1';
const GA={ev:null,f:null,org:false,busy:false,msg:'',err:false,hint:'',neu:false};
const gaApi=(p,o,inter)=>GD.fetch('https://www.googleapis.com/drive/v3/files'+(p[0]==='?'?'':p?'/':'')+p,o||{},inter!==false);
const gaJson=b=>({headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const gaLink=id=>'https://drive.google.com/file/d/'+id+'/view?usp=sharing';
const gaEnde=d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+GA_TAGE);return x.toISOString().slice(0,10)};
const gaFertig=(d,heute)=>gaEnde(d)<heute;
/* Inhalt: Zeilen des Liederplans, je Zeile die Dateien (unabhängig vom Haken «Alte Versionen») */
function gaPick(s,pos){const cur=linksSel(s,pos,x=>!isAlt(x.u)),old=!cur.length,l=old?linksSel(s,pos,x=>isAlt(x.u)):cur;
  const seen=new Set();return l.map(x=>({id:driveId(x.u),n:x.l||'',old})).filter(x=>x.id&&!seen.has(x.id)&&seen.add(x.id))}
/* «Sanctus, Agnus Dei» in einer Zeile: Noten beider Teile */
const gaTeile=p=>{const m=[...String(p||'').matchAll(/(?:^|[^A-Za-z])(Kyrie|Gloria|Sanctus|Agnus|Ite)\b/gi)].map(x=>x[1]);return m.length>1?m:[p]};
function gaPicks(s,pos){const seen=new Set();return gaTeile(pos).flatMap(p=>gaPick(s,p)).filter(x=>!seen.has(x.id)&&seen.add(x.id))}
function gaPlan(ev,org){
  const t=getTermin(ev),reg=REG();
  return t.rows.filter(r=>r.t||r.n||r.k==='O').map(r=>{
    const ch=okind(r)!=='OX'&&(isChant(r)||r.k==='C'),c=ch?lookupChant(r,reg):null;
    const files=c?gaPicks(c.cn,r.p).concat(org?gaPicks(c.on,r.p).map(x=>({...x,org:true})):[]):[];
    return {pos:r.p||'',nr:rowNr(r),title:rowTitle(r),chant:ch,files,nt:!!(c&&c.nt&&!files.length&&ntUrl(c.name,c,r.p).includes('#drive='))}})}
async function gaSig(ev,pl,org){return (await sha256hex(JSON.stringify([GA_V,ev.n,ev.d,getTermin(ev).sch,org,pl.map(x=>[x.pos,x.nr,x.title,x.files.map(f=>f.id+(f.old?'a':''))])]))).slice(0,24)}
/* Zeichen, die die PDF-Standardschrift kennt; Rest ohne Akzent bzw. umschrieben */
const GA_WIN='€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const gaTx=s=>String(s==null?'':s).normalize('NFC').replace(/℣/g,'V.').replace(/℟/g,'R.').replace(/[\u0000-\u001f\u007f-\u009f\u00ad]+/g,' ').replace(/[^\u0020-ÿ]/g,c=>{if(GA_WIN.includes(c))return c;const b=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');return /^[\u0020-ÿ]*$/.test(b)?b:'?'}).trim();
function gaWrap(font,size,text,w,max){
  const out=[];let cur='';
  for(const wd of gaTx(text).split(/\s+/)){const n=cur?cur+' '+wd:wd;if(!cur||font.widthOfTextAtSize(n,size)<=w)cur=n;else{out.push(cur);cur=wd}}
  if(cur)out.push(cur);
  const cut=l=>{if(font.widthOfTextAtSize(l,size)<=w)return l;while(l.length>1&&font.widthOfTextAtSize(l+'…',size)>w)l=l.slice(0,-1);return l+'…'};
  if(max&&out.length>max){out.length=max;out[max-1]=cut(out[max-1]+' …')}
  return out.map(cut)}
/* Fusszeile (Stück, Seite) in einem angehängten Streifen unter der Seite – auch bei gedrehten Seiten unten; nichts wird überdeckt */
function gaFuss(pg,font,left,right){
  const L=PDFLib,B=20,rot=((pg.getRotation().angle%360)+360)%360,c=pg.getCropBox(),q=rot===90||rot===270;
  const len=q?c.height:c.width,box={x:c.x,y:c.y,width:c.width,height:c.height};let strip,at;
  if(rot===0){box.y-=B;box.height+=B;strip=[c.x,c.y-B,c.width,B];at=u=>[c.x+u,c.y-B+7]}
  else if(rot===90){box.width+=B;strip=[c.x+c.width,c.y,B,c.height];at=u=>[c.x+c.width+B-7,c.y+u]}
  else if(rot===180){box.height+=B;strip=[c.x,c.y+c.height,c.width,B];at=u=>[c.x+c.width-u,c.y+c.height+B-7]}
  else{box.x-=B;box.width+=B;strip=[c.x-B,c.y,B,c.height];at=u=>[c.x-B+7,c.y+c.height-u]}
  const m=pg.getMediaBox(),x0=Math.min(m.x,box.x),y0=Math.min(m.y,box.y),x1=Math.max(m.x+m.width,box.x+box.width),y1=Math.max(m.y+m.height,box.y+box.height);
  pg.setMediaBox(x0,y0,x1-x0,y1-y0);pg.setCropBox(box.x,box.y,box.width,box.height);
  pg.drawRectangle({x:strip[0],y:strip[1],width:strip[2],height:strip[3],color:L.rgb(1,1,1)});
  const sz=9,rw=font.widthOfTextAtSize(right,sz),put=(tx,u)=>{const [x,y]=at(u);pg.drawText(tx,{x,y,size:sz,font,color:L.rgb(.3,.3,.3),rotate:L.degrees(rot)})};
  const l=gaWrap(font,sz,left,Math.max(40,len-rw-52),1)[0];if(l)put(l,18);put(right,len-18-rw)}
/* Notfall für PDFs, die sich nicht kopieren lassen (z. B. geschützt): Seiten als Bilder */
async function gaRaster(buf){
  const lib=await pvLib(),doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise,out=[];
  try{for(let n=1;n<=doc.numPages;n++){const pg=await doc.getPage(n),v1=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(2.6,3200/Math.max(v1.width,v1.height))}),c=document.createElement('canvas');
    c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);await pg.render({canvasContext:c.getContext('2d'),viewport:vp,background:'#fff'}).promise;
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));out.push({w:v1.width,h:v1.height,jpg:await b.arrayBuffer()})}}
  finally{try{doc.destroy()}catch(e){}}
  return out}
/* aktuelle Fassung: Offline-Kopie nur, wenn die Datei in Drive nicht neuer ist */
async function gaBytes(id){const b=await idbGet('pdf:'+id);const n=b&&b.size?((await pvFresh(id))||b):await pvNet(id);return await n.arrayBuffer()}
async function gaBuild(ev,pl,get,say){
  await loadPdfLib();const L=PDFLib,doc=await L.PDFDocument.create();
  const fN=await doc.embedFont(L.StandardFonts.TimesRoman),fB=await doc.embedFont(L.StandardFonts.TimesRomanBold),hN=await doc.embedFont(L.StandardFonts.Helvetica),hB=await doc.embedFont(L.StandardFonts.HelveticaBold);
  const t=getTermin(ev),G=L.rgb(.4,.4,.4),K=L.rgb(.08,.08,.08),BL=L.rgb(.11,.24,.61),W=595.28,H=841.89,M=50,fehlt=[];
  /* 1. Noten laden (jede Datei einmal) */
  const ids=[...new Set(pl.flatMap(x=>x.files.map(f=>f.id)))],src=new Map();let n=0;
  for(const id of ids){
    say&&say('Lade Noten '+(++n)+' von '+ids.length+' …');
    const wer=()=>{const x=pl.find(y=>y.files.some(f=>f.id===id));return (x.pos?x.pos+': ':'')+x.title};
    let buf;try{buf=await get(id)}catch(e){if(isGoneErr(e)){fehlt.push(wer()+' (Datei in Drive nicht gefunden)');continue}throw new Error('«'+wer()+'» konnte nicht geladen werden: '+(e&&e.message||e))}
    try{if(String.fromCharCode(...new Uint8Array(buf.slice(0,5)))!=='%PDF-')throw new Error('keine PDF-Datei');
      try{const d=await L.PDFDocument.load(buf.slice(0));if(!d.getPageCount())throw new Error('leer');src.set(id,{d,n:d.getPageCount()})}
      catch(e){const im=await gaRaster(buf.slice(0));if(!im.length)throw e;src.set(id,{im,n:im.length})}}
    catch(e){console.warn('gastheft',id,e);fehlt.push(wer()+' (PDF nicht lesbar)')}}
  /* 2. Liederplan umbrechen, damit die Seitenzahlen feststehen */
  const rows=pl.map(x=>{const fs=x.files.filter(f=>src.has(f.id));return {x,fs,pos:gaWrap(hB,8,x.pos.toUpperCase(),104,2),nr:gaWrap(hB,10.5,x.nr,68,3),ti:gaWrap(fN,13,x.title,270),
    alt:fs.length&&fs.some(f=>f.old),no:x.chant&&!fs.length}});
  const hoehe=r=>Math.max(r.ti.length*16+(r.alt||r.no?12:0),r.pos.length*10+2,r.nr.length*12+2,16)+8;
  const kopf=gaWrap(fB,22,ev.n,W-2*M,3),blatt=[[]];let y=H-60-kopf.length*26-40;
  rows.forEach(r=>{const h=hoehe(r);if(y-h<70){blatt.push([]);y=H-60}blatt[blatt.length-1].push(r);y-=h});
  let s=blatt.length+1;const start=new Map(),folge=[];
  rows.forEach(r=>r.fs.forEach(f=>{if(start.has(f.id))return;start.set(f.id,s);folge.push({f,r});s+=src.get(f.id).n}));
  const total=s-1;
  /* 3. Liederplan zeichnen */
  const cover=blatt.map(()=>doc.addPage([W,H])),links=[];
  blatt.forEach((rs,i)=>{const pg=cover[i];let y=H-60;
    if(!i){kopf.forEach(l=>{pg.drawText(l,{x:M,y:y-16,size:22,font:fB,color:K});y-=26});
      pg.drawText(gaTx(wdOf(ev.d)+', '+fmtD(ev.d)+(t.sch&&t.sch!=='keine'?'  ·  Schola: '+t.sch:'')),{x:M,y:y-8,size:11,font:hN,color:G});y-=20;
      pg.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.7,color:L.rgb(.7,.7,.7)});y-=20}
    rs.forEach(r=>{
      r.pos.forEach((l,k)=>pg.drawText(l,{x:M,y:y-10-k*10,size:8,font:hB,color:G}));
      r.nr.forEach((l,k)=>pg.drawText(l,{x:M+112,y:y-11-k*12,size:10.5,font:hB,color:K}));
      r.ti.forEach((l,k)=>pg.drawText(l,{x:M+184,y:y-11-k*16,size:13,font:fN,color:K}));
      const zt=r.no?'keine Noten vorhanden':r.alt?'alte Fassung':'';
      if(zt)pg.drawText(zt,{x:M+184,y:y-11-(Math.max(1,r.ti.length)-1)*16-12,size:9,font:hN,color:L.rgb(.66,.36,0)});
      if(r.fs.length){const p=start.get(r.fs[0].id),tx='S. '+p,w=hB.widthOfTextAtSize(tx,11);pg.drawText(tx,{x:W-M-w,y:y-11,size:11,font:hB,color:BL});links.push({pg,rect:[M,y-hoehe(r)+4,W-M,y+3],p})}
      y-=hoehe(r)});
    const ft=gaTx('Schola St. Pelagiberg  ·  Stand '+fmtD(TODAY)),sn=(i+1)+' / '+total;
    pg.drawText(ft,{x:M,y:36,size:9,font:hN,color:G});pg.drawText(sn,{x:W-M-hN.widthOfTextAtSize(sn,9),y:36,size:9,font:hN,color:G})});
  /* 4. Noten anhängen */
  say&&say('Notenheft wird zusammengestellt …');
  for(const {f,r} of folge){
    const q=src.get(f.id);let pgs;
    if(q.d)pgs=(await doc.copyPages(q.d,q.d.getPageIndices())).map(p=>doc.addPage(p));
    else{pgs=[];for(const im of q.im){const p=doc.addPage([im.w,im.h]);p.drawImage(await doc.embedJpg(im.jpg),{x:0,y:0,width:im.w,height:im.h});pgs.push(p)}}
    const lab=(r.x.pos?r.x.pos+' – ':'')+r.x.title+(f.org?' · Orgel':'')+(f.old?' · alte Fassung':'');
    pgs.forEach((p,i)=>gaFuss(p,hN,lab,(start.get(f.id)+i)+' / '+total))}
  /* 5. Zeilen auf Seite 1 führen direkt zu den Noten */
  links.forEach(l=>{const a=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:l.rect,Border:[0,0,0],Dest:[doc.getPage(l.p-1).ref,'Fit']}));l.pg.node.addAnnot(a)});
  doc.setTitle(gaTx(ev.n+', '+fmtD(ev.d)));doc.setLanguage('de-CH');
  return {bytes:await doc.save(),pages:total,stuecke:rows.filter(r=>r.fs.length).length,fehlt}}
/* ---------- Drive ---------- */
const GA_FELD='id,name,modifiedTime,size,appProperties,permissions(id,type)';
async function gaListe(inter){
  const out=[];let tok='';
  do{const j=await (await gaApi('?'+new URLSearchParams({q:"appProperties has { key='spGast' and value='1' } and 'me' in owners and trashed=false",fields:'nextPageToken,files('+GA_FELD+')',pageSize:'100',...(tok?{pageToken:tok}:{})}),{},inter)).json();
    out.push(...(j.files||[]));tok=j.nextPageToken||''}while(tok);
  return out}
const gaKey=async ev=>(await sha256hex(ev.key)).slice(0,24);
async function gaFind(ev){const k=await gaKey(ev);return (await gaListe()).find(f=>f.appProperties&&f.appProperties.k===k)||null}
async function gaOrdner(){
  const j=await (await gaApi('?'+new URLSearchParams({q:"appProperties has { key='spGastDir' and value='1' } and 'me' in owners and trashed=false",fields:'files(id)',pageSize:'1'}))).json();
  if((j.files||[])[0])return j.files[0].id;
  return (await (await gaApi('?fields=id',{method:'POST',...gaJson({name:GA_DIR,parents:['root'],mimeType:'application/vnd.google-apps.folder',appProperties:{spGastDir:'1'}})})).json()).id}
async function gaUpload(id,bytes){
  const u='https://www.googleapis.com/upload/drive/v3/files/'+id,body=new Blob([bytes],{type:'application/pdf'}),h={'Content-Type':'application/pdf'};
  /* über 5 MB verlangt Google den fortsetzbaren Upload */
  if(bytes.length>4.5e6){const r=await GD.fetch(u+'?uploadType=resumable',{method:'PATCH',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':'application/pdf'},body:'{}'},true);
    const loc=r.headers&&r.headers.get('Location');if(loc&&/^https:\/\/www\.googleapis\.com\//.test(loc)){await GD.fetch(loc,{method:'PUT',headers:h,body},true);return}}
  await GD.fetch(u+'?uploadType=media',{method:'PATCH',headers:h,body},true)}
/* Freigabe entfernen, dann Papierkorb. Schlägt das Entfernen fehl, wird nicht gelöscht (sonst bliebe die Datei unbemerkt öffentlich). */
async function gaWeg(f,inter){
  const ps=(await (await gaApi(f.id+'/permissions?fields=permissions(id,type)',{},inter)).json()).permissions||[];
  for(const p of ps.filter(p=>p.type==='anyone'))await gaApi(f.id+'/permissions/'+p.id,{method:'DELETE'},inter);
  await gaApi(f.id+'?fields=id',{method:'PATCH',...gaJson({trashed:true})},inter)}
const gaOffen=f=>!!f&&(f.permissions||[]).some(p=>p.type==='anyone');
async function gaErstellen(ev,org,f,say){
  const pl=gaPlan(ev,org),sig=await gaSig(ev,pl,org),res=await gaBuild(ev,pl,gaBytes,say);
  if(!res.stuecke)throw new Error('Für diesen Termin gibt es noch keine Noten – es wurde nichts erstellt.');
  say&&say('Speichere in Drive ('+(res.bytes.length/1048576).toFixed(1)+' MB) …');
  const meta={name:(ev.d+' '+ev.n).replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim()+' – Noten.pdf',appProperties:{spGast:'1',d:ev.d,k:await gaKey(ev),s:sig,o:org?'1':'0'}};
  let id=f&&f.id;const neu=!id;
  if(neu)id=(await (await gaApi('?fields=id',{method:'POST',...gaJson({...meta,mimeType:'application/pdf',parents:[await gaOrdner()]})})).json()).id;
  try{await gaUpload(id,res.bytes);
    if(!neu)await gaApi(id+'?fields=id',{method:'PATCH',...gaJson(meta)});
    if(!gaOffen(f))await gaApi(id+'/permissions?fields=id',{method:'POST',...gaJson({type:'anyone',role:'reader',allowFileDiscovery:false})})}
  catch(e){if(neu)try{await gaWeg({id})}catch(x){console.warn('gastheft',x)}throw e}
  return {res,f:await (await gaApi(id+'?fields='+GA_FELD)).json()}}
/* Nur der Besitzer der Drive-Ordner kann Links erstellen */
async function gaOwner(){
  try{if(!GD.cached())return LS.get('sp.own',false);const j=await (await gaApi(OB_LIT+'?fields=ownedByMe',{},false)).json();LS.set('sp.own',!!j.ownedByMe);return !!j.ownedByMe}catch(e){return LS.get('sp.own',false)}}
function gaKnopf(ev){const b=$('#gast');if(!b)return;if(!canEdit()||gaFertig(ev.d,TODAY))return;
  b.onclick=()=>gaOpen(ev);if(LS.get('sp.own',false))b.hidden=false;gaOwner().then(o=>{b.hidden=!o})}
/* Abgelaufene Hefte (14 Tage nach dem Termin): einmal täglich beim Öffnen des Planers */
async function gaAufraeumen(){
  try{if(!canEdit()||!GD.cached()||LS.get('sp.gaclean','')===TODAY||!(await gaOwner()))return 0;
    let n=0,bad=0;for(const f of await gaListe(false)){const d=(f.appProperties||{}).d;if(!/^\d{4}-\d\d-\d\d$/.test(d||'')||!gaFertig(d,TODAY))continue;try{await gaWeg(f,false);n++}catch(e){bad++;console.warn('gaAufraeumen',e)}}
    if(!bad)LS.set('sp.gaclean',TODAY);if(n)toast(n===1?'1 abgelaufener Gast-Link entfernt':n+' abgelaufene Gast-Links entfernt');return n}catch(e){console.warn('gaAufraeumen',e);return 0}}
/* ---------- Dialog ---------- */
function gaZu(){if(GA.busy)return;const e=$('#ga');if(e)e.remove();GA.ev=null}
function gaDraw(){
  const b=$('#gab');if(!b||!GA.ev)return;const ev=GA.ev,f=GA.f,t=getTermin(ev),pl=gaPlan(ev,GA.org),d=GA.busy?'disabled':'';
  const mit=pl.filter(x=>x.files.length),alt=mit.filter(x=>x.files.some(y=>y.old)),ohne=pl.filter(x=>x.chant&&!x.files.length),li=(a,z)=>`<ul class="small" style="margin:4px 0 10px;padding-left:18px">${a.map(x=>`<li>${esc((x.pos?x.pos+': ':'')+x.title)}${z&&x.nt?' <span class="muted">(Notator-Datei vorhanden, PDF fehlt)</span>':''}</li>`).join('')}</ul>`;
  b.innerHTML=`<h3 style="margin:0 0 4px">Link für Gäste</h3><p class="small muted" style="margin:0 0 10px">${esc(ev.n)}, ${fmtD(ev.d)}</p>
  ${f?`<div style="border:1px solid var(--line);border-radius:8px;padding:10px;margin-bottom:12px"><b>${gaOffen(f)?'✓ Link ist aktiv':'Link ist nicht freigegeben'}</b><div class="small muted">Stand ${fmtDT(Date.parse(f.modifiedTime))} · gültig bis ${fmtD(gaEnde(ev.d))}</div>
    ${GA.neu?'<p class="small" style="margin:6px 0 0;color:#a85c00"><b>⚠ Plan oder Noten haben sich seither geändert.</b> Mit «Aktualisieren» sehen Gäste den neuen Stand, der Link bleibt gleich.</p>':''}
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">${gaOffen(f)?`<button class="btn pri" data-ga="teilen" ${d}>Link teilen</button><button class="btn" data-ga="kopie" ${d}>Link kopieren</button>`:''}<button class="btn" data-ga="sehen" ${d}>Ansehen</button></div></div>`
   :`<p class="small" style="margin:0 0 10px">Erstellt ein PDF mit dem Liederplan und allen Choralnoten dieses Termins. Wer den Link hat, kann es <b>ohne Google-Konto</b> öffnen und weitergeben. Deine Ordner bleiben geschützt; Hinweise und Notizen sind nicht enthalten.</p>`}
  ${!t.rows.length?'<p class="note small">Dieser Termin hat noch keinen Plan.</p>':t.status==='offen'||t.status==='Vorschlag'?`<p class="note small" style="margin:0 0 10px">Der Plan hat noch den Status «${esc(t.status)}».</p>`:''}
  <div class="small"><b>${mit.length} ${mit.length===1?'Stück':'Stücke'} mit Noten</b>${alt.length?`, davon ${alt.length} nur als alte Fassung:${li(alt)}`:''}</div>
  ${ohne.length?`<div class="small"><b>Ohne Noten:</b>${li(ohne,true)}</div>`:''}
  <label class="small" style="display:block;margin:8px 0 12px"><input type="checkbox" id="gaorg" ${GA.org?'checked':''} ${d}> Orgelnoten auch aufnehmen</label>
  ${GA.msg?`<p class="small" role="status" style="margin:0 0 10px;${GA.err?'color:#a8322d;font-weight:600':''}">${esc(GA.msg)}</p>`:''}${GA.hint?`<p class="small" style="margin:0 0 10px;color:#a85c00">${esc(GA.hint)}</p>`:''}
  <div style="display:flex;flex-wrap:wrap;gap:8px"><button class="btn${f&&!GA.neu?'':' pri'}" data-ga="bau" ${d||(mit.length&&GA.da?'':'disabled')}>${f?'Aktualisieren':'Notenheft und Link erstellen'}</button>${f?`<button class="btn" data-ga="weg" ${d}>Link sperren</button>`:''}<button class="btn" data-ga="zu" ${d}>Schliessen</button></div>`;
  $('#gaorg').onchange=e=>{GA.org=e.target.checked;gaNeu().then(gaDraw)}}
/* Haben sich Plan oder Notendateien seit der Erstellung geändert? */
async function gaNeu(){const f=GA.f,ev=GA.ev;if(!f||!ev){GA.neu=false;return}
  const pl=gaPlan(ev,GA.org);if((await gaSig(ev,pl,GA.org))!==(f.appProperties||{}).s){GA.neu=true;return}
  const ids=[...new Set(pl.flatMap(x=>x.files.map(y=>y.id)))];
  const ms=await Promise.all(ids.map(id=>gaApi(id+'?fields=modifiedTime,trashed').then(r=>r.json()).catch(()=>({}))));
  if(GA.ev===ev)GA.neu=ms.some(m=>m.trashed||(m.modifiedTime||'')>(f.modifiedTime||''))}
async function gaCopy(tx){try{await navigator.clipboard.writeText(tx);toast('Link kopiert')}catch(e){prompt('Link kopieren:',tx)}}
async function gaTeilen(){const ev=GA.ev,url=gaLink(GA.f.id),text='Liederplan und Noten: '+ev.n+', '+wdOf(ev.d)+' '+fmtD(ev.d);
  if(navigator.share){try{await navigator.share({title:text,text,url});return}catch(e){if(e&&e.name==='AbortError')return}}
  await gaCopy(text+'\n'+url)}
async function gaTun(k){
  if(GA.busy)return;if(k==='zu')return gaZu();
  if(k==='teilen')return gaTeilen();if(k==='kopie')return gaCopy(gaLink(GA.f.id));
  if(k==='sehen'){window.open(gaLink(GA.f.id),'_blank','noopener');return}
  if(k==='weg'&&!confirm('Link sperren? Das Notenheft wird gelöscht und der verschickte Link geht nicht mehr. Ein neues Heft bekommt einen neuen Link.'))return;
  const ev=GA.ev;GA.busy=true;GA.err=false;GA.hint='';GA.msg=k==='weg'?'Link wird gesperrt …':'Einen Moment …';gaDraw();
  try{
    if(k==='weg'){await gaWeg(GA.f);GA.f=null;GA.neu=false;GA.msg='Link gesperrt. Bereits heruntergeladene Kopien bleiben bei den Empfängern.'}
    else{const r=await gaErstellen(ev,GA.org,GA.f,m=>{GA.msg=m;gaDraw()});GA.f=r.f;GA.neu=false;GA.msg='Fertig: '+r.res.pages+' Seiten, '+(r.res.bytes.length/1048576).toFixed(1)+' MB.';
      if(r.res.fehlt.length)GA.hint='Nicht im Heft: '+r.res.fehlt.join(' · ')}
  }catch(e){GA.err=true;GA.msg=String(e&&e.message||e)}
  GA.busy=false;gaDraw()}
async function gaOpen(ev){
  gaZu();Object.assign(GA,{ev,f:null,org:false,busy:true,da:false,msg:'Prüfe, ob es schon einen Link gibt …',err:false,hint:'',neu:false});
  const o=document.createElement('div');o.id='ga';o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:8000;display:flex;align-items:center;justify-content:center;padding:12px';
  o.innerHTML='<div id="gab" role="dialog" aria-modal="true" aria-label="Link für Gäste" style="background:var(--surface);color:var(--ink);max-width:560px;width:100%;max-height:calc(100dvh - 24px);overflow:auto;border-radius:10px;padding:16px;box-shadow:0 8px 30px rgba(0,0,0,.3);border:1px solid #8884"></div>';
  document.body.appendChild(o);o.onclick=e=>{if(e.target===o)return gaZu();const b=e.target.closest('[data-ga]');if(b&&!b.disabled)gaTun(b.dataset.ga)};gaDraw();
  try{await GD.token(true);if(!ALT_IDS.size)await altLoad(true);else await altLoad();
    if(!ALT_IDS.size)throw new Error('Alte Fassungen konnten nicht erkannt werden'+(ALT_ERR?' ('+ALT_ERR+')':'')+'. Bitte nochmals versuchen.');
    const f=await gaFind(ev);if(GA.ev!==ev)return;GA.f=f;GA.org=!!f&&(f.appProperties||{}).o==='1';GA.da=true;GA.msg='';await gaNeu()}
  catch(e){GA.err=true;GA.msg=String(e&&e.message||e)}
  if(GA.ev===ev){GA.busy=false;gaDraw()}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('ga'))gaZu()});
