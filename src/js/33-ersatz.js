/* ---------- Ersatz-Eintrag für gelöschte Gesänge (Build 134, Auftrag Matthias 02.01.2027) ----------
   S.reg[key].ers = Schlüssel des Eintrags, der einen gelöschten ersetzt. lookupChant liefert dann den Ersatz (Noten, Links);
   Vorschläge und Vorlagen für kommende Termine zeigen auch dessen Titel. Gespeicherte kommende Pläne werden beim Festlegen einmal umgeschrieben
   (mit «Rückgängig»), vergangene Pläne behalten ihren Wortlaut. */
function ersZiel(r,reg){ /* Kette folgen (der Ersatz kann später selbst ersetzt worden sein); Kreis oder Ende ohne aktiven Eintrag → null */
  const seen=new Set();
  while(r&&r.hide&&r.ers){if(seen.has(r.key))return null;seen.add(r.key);const k=r.ers;r=reg.find(x=>x.key===k)}
  return r&&!r.hide&&seen.size?r:null}
/* Genauer Titel eines gelöschten Eintrags mit Ersatz; ein aktiver Eintrag mit demselben Titel hat Vorrang */
function ersExakt(row,reg){
  const t=norm(row.t);if(!t)return null;const gl=r=>norm(r.name)===t||norm(r.orig)===t;
  const l=reg.filter(r=>r.hide&&r.ers&&gl(r));if(!l.length||reg.some(r=>!r.hide&&gl(r)))return null;
  for(const r of l){const z=ersZiel(r,reg);if(z)return {von:r,zu:z}}
  return null}
const ersDa=()=>Object.keys(S.reg).some(k=>S.reg[k]&&S.reg[k].hide&&S.reg[k].ers);
/* Planzeilen mit dem Titel des Ersatz-Eintrags (neue Zeilen-Objekte); unverändert → dasselbe Array */
function ersRows(rows,reg){
  if(!Array.isArray(rows)||!ersDa())return rows;reg=reg||REG();let ch=false;
  const out=rows.map(r=>{if(!r||!(isChant(r)||r.k==='C'))return r;const x=ersExakt(r,reg);if(!x)return r;
    const m=/^SR\s*(\d+)/.exec(x.zu.nr||'');ch=true;return {...r,t:x.zu.name,...(m?{b:'SR',n:m[1]}:{})}});
  return ch?out:rows}
/* gespeicherte Pläne ab heute umschreiben; Rückgabe: [{k, vor, nach}] für «Rückgängig» */
function ersTermine(){
  const reg=REG(),out=[];
  Object.keys(S.termine).forEach(k=>{const e=evByKey[k],t=S.termine[k];if(!e||e.act||!e.d||e.d<TODAY||!t)return;
    const a=ersRows(t.rows,reg),vs=t.vars||{},nv={};let cv=false;
    Object.keys(vs).forEach(s=>{const v=vs[s],b=v&&ersRows(v.rows,reg);if(v&&b!==v.rows){nv[s]={...v,rows:b};cv=true}else nv[s]=v});
    if(a===t.rows&&!cv)return;
    const vor=JSON.stringify([t.rows,t.vars]);t.rows=a;if(cv)t.vars=nv;
    out.push({k,vor,nach:JSON.stringify([t.rows,t.vars])});dbPut('termine',k)});
  return out}
function ersZurueck(l){l.forEach(x=>{const t=S.termine[x.k];if(!t||JSON.stringify([t.rows,t.vars])!==x.nach)return; /* inzwischen geändert: stehen lassen */
  const [r,v]=JSON.parse(x.vor);t.rows=r;if(v)t.vars=v;else delete t.vars;dbPut('termine',x.k)})}
/* Eintrag löschen (ers = Schlüssel des Ersatzes oder ''), auch zum späteren Festlegen bei schon gelöschten */
function regLoeschen(key,ers){
  const vor=S.reg[key]?JSON.stringify(S.reg[key]):'',o=S.reg[key]=S.reg[key]||{},war=!!o.hide;
  o.hide=true;if(ers&&ers!==key)o.ers=ers;else delete o.ers;
  const T=o.ers?ersTermine():[];save();regPut(key);for(const k in AUTO)delete AUTO[k];ersNeu();
  const z=o.ers&&ersZiel({...REG().find(r=>r.key===key)},REG());
  toast((war?'Ersatz '+(z?'festgelegt: ':'entfernt'):'Eintrag gelöscht')+(z?(war?'':' – Ersatz: ')+'«'+z.name+'»':'')+(T.length?' · '+T.length+(T.length===1?' gespeicherter Plan':' gespeicherte Pläne')+' angepasst':''),
    ()=>{S.reg[key]=vor?JSON.parse(vor):{hide:false};ersZurueck(T);save();regPut(key);for(const k in AUTO)delete AUTO[k];ersNeu()})}
const ersNeu=()=>{if(S.tab==="ges")drawGes();else render()};
/* Kommende Termine, deren Zeilen auf diesen Eintrag führen */
function ersNutzung(key){
  const reg=REG(),out=[];
  EV.forEach(e=>{if(e.act||!e.d||e.d<TODAY)return;if(getTermin(e).rows.some(r=>{if(!(r.t||r.n)||!(isChant(r)||r.k==='C'))return false;const c=lookupRoh(r,reg);return !!c&&c.key===key}))out.push(e)});
  return out}
/* Mögliche Ersatz-Einträge, ähnlichste zuerst; sicher = Vorauswahl erlaubt (sehr ähnlich, nicht andere Art in Klammern) */
function ersKand(r,q){
  const qn=norm(q||''),w=wordsOf(r.name),wo=wordsOf(r.orig),a=artTag(r.name);
  let l=REG().filter(x=>!x.hide&&x.key!==r.key).map(x=>{const b=wordsOf(x.name),t=artTag(x.name);
    return {r:x,s:Math.max(simScore(w,b),simScore(wo,b)),fremd:!!(a&&t&&a!==t)}});
  if(qn)l=l.filter(x=>norm(x.r.name+' '+x.r.orig+' '+x.r.nr).includes(qn));
  return l.sort((x,y)=>y.s-x.s||x.r.name.localeCompare(y.r.name,'de')).slice(0,qn?40:8).filter(x=>qn||x.s>=0.45)}
function ersDlg(key){
  const r=REG().find(x=>x.key===key);if(!r)return;
  const nut=ersNutzung(key),k0=ersKand(r,''),hat=x=>[x.cn&&'Choral',x.on&&canOrgan()&&'Orgel',x.nt&&showNtl()&&'Notator'].filter(Boolean).join(', ')||'ohne Noten';
  let sel=r.hide?(r.ers||''):(k0[0]&&k0[0].s>=0.9&&!k0[0].fremd&&!(k0[1]&&k0[1].s===k0[0].s)?k0[0].r.key:'');
  const o=document.createElement('div');o.id='ersdlg';o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
  const b=document.createElement('div');b.style.cssText='background:var(--surface);color:var(--ink);max-width:560px;width:100%;max-height:90vh;display:flex;flex-direction:column;border-radius:10px;padding:18px;box-shadow:0 8px 30px rgba(0,0,0,.3);border:1px solid #8884';
  b.innerHTML=`<h3 style="margin:0 0 4px">${r.hide?'Ersatz für «'+esc(r.name)+'»':'«'+esc(r.name)+'» löschen'}</h3>
   <p class="small" style="margin:0 0 8px">${nut.length?`Steht in <b>${nut.length}</b> kommenden Termin${nut.length===1?'':'en'}: ${nut.slice(0,3).map(e=>esc(fmtD(e.d)+' '+e.n)).join(' · ')}${nut.length>3?' …':''}.`:'Steht in keinem kommenden Termin.'} Welcher Eintrag soll stattdessen gelten? Die Pläne übernehmen dessen Titel und Noten.</p>
   <input type="search" id="erq" placeholder="Eintrag suchen …" autocomplete="off" style="margin:0 0 6px">
   <div id="erl" style="overflow:auto;flex:1;min-height:120px;border:1px solid #8883;border-radius:6px;padding:6px"></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" id="ers"></button><button class="btn" id="erc">Abbrechen</button></div>`;
  o.appendChild(b);document.body.appendChild(o);
  const Q=x=>b.querySelector(x),zeile=(k,h)=>`<label class="chk" style="display:flex;gap:8px;align-items:flex-start;padding:5px 0"><input type="radio" name="erz" value="${esc(k)}" ${k===sel?'checked':''}><span>${h}</span></label>`;
  const btn=()=>{Q('#ers').textContent=r.hide?'Speichern':sel?'Löschen und ersetzen':'Ohne Ersatz löschen'};
  const draw=()=>{let l=ersKand(r,Q('#erq').value).map(x=>x.r);if(sel&&!l.some(x=>x.key===sel)){const g=REG().find(x=>x.key===sel);if(g)l=[g,...l]}
    Q('#erl').innerHTML=zeile('','<i>kein Ersatz</i>')+l.map(x=>zeile(x.key,`${esc(x.name)}${x.nr?` <span class="muted small">${esc(x.nr)}</span>`:''}<br><span class="muted small">${esc(String(x.art).replace(/ \(.*\)$/,''))} · ${esc(hat(x))}</span>`)).join('');btn()};
  draw();Q('#erq').oninput=draw;Q('#erl').onchange=e=>{if(e.target.name==='erz'){sel=e.target.value;btn()}};
  const zu=()=>o.remove();Q('#erc').onclick=zu;o.onclick=e=>{if(e.target===o)zu()};
  Q('#ers').onclick=()=>{zu();regLoeschen(key,sel)}}
/* Prüfbericht: gelöschte Einträge ohne Ersatz, auf die kommende Pläne noch führen */
function ersOffen(){
  const reg=REG(),m=new Map();
  EV.forEach(e=>{if(e.act||!e.d||e.d<TODAY)return;getTermin(e).rows.forEach(r=>{if(!(r.t||r.n)||!(isChant(r)||r.k==='C'))return;const c=lookupChant(r,reg);if(!c||!c.hide)return;
    const x=m.get(c.key)||{r:c,ev:[]};if(!x.ev.includes(e))x.ev.push(e);m.set(c.key,x)})});
  return [...m.values()].sort((a,b)=>a.ev[0].d.localeCompare(b.ev[0].d))}
