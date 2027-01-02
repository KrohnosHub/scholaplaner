/* Build 117: Zeile im Ablauf nur nach Bestätigung löschen */
function confirmDelRow(r){const n=[r&&r.p,r&&(r.t||r.n)].filter(Boolean).join(': ');return confirm('Zeile «'+(n||'leer')+'» löschen?')}
/* --- Kirchenjahr --- */
function viewKJ(){
  const arts=[...new Set(EV.map(e=>e.a))].sort();
  return `<div class="tools">
    <label>Kirchenjahr<select id="kj">${[...new Set(EV.map(e=>e.kj))].map(k=>`<option>${k}</option>`).join('')}</select></label>
    <label>Monat<select id="mon"><option value="">alle</option>${MON.map((m,i)=>`<option value="${i+1}" ${S.month==String(i+1)?'selected':''}>${m}</option>`).join('')}</select></label>
    <label>Suche<input type="search" id="q" placeholder="Fest, Datum, Hinweis" value="${esc(S.q)}"></label>
    <label>Art<select id="art"><option value="">alle</option>${arts.map(a=>`<option ${S.art===a?'selected':''}>${esc(a)}</option>`).join('')}</select></label>
    <label>Status<select id="status"><option value="">alle</option>${['offen','Vorschlag','Entwurf','fertig'].map(a=>`<option ${S.status===a?'selected':''}>${a}</option>`).join('')}</select></label>
    <span class="count" id="cnt"></span>
  </div>
  <div class="tw"><table><thead><tr><th>Datum</th><th>Tag</th><th>Fest / Sonntag</th><th>Art</th><th>Schola</th><th>Status</th><th>Hinweis</th></tr></thead><tbody id="list"></tbody></table></div>
  <p class="hint">Farbstreifen = liturgische Farbe. Klick auf eine Zeile öffnet den Termin.</p>`;
}
function filtered(){
  const q=norm(S.q);
  /* Monat gewählt: alle Tage dieses Kalendermonats (auch aus dem Folge-Kirchenjahr, z. B. 1. Advent am 29.11.) –
     im Jahr, das zum gewählten Kirchenjahr gehört (Kirchenjahr 2025/26: Dez. 2025 … Nov. 2026), nie Tage des Vorjahres */
  const y0=parseInt(S.kj,10),cy=S.month&&y0?String(+S.month>=12?y0:y0+1):'';
  return EV.filter(e=>(S.month&&cy?(e.d.slice(0,4)===cy&&+e.d.slice(5,7)===+S.month):e.kj===S.kj&&(!S.month||+e.d.slice(5,7)===+S.month))&&(!S.art||e.a===S.art)&&(!S.status||statusOf(e)===S.status)
    &&(!q||norm(e.n+' '+e.note+' '+fmtD(e.d)+' '+wdOf(e.d)).includes(q))).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
}
function drawList(){
  const l=filtered(); let last=''; const out=[];
  l.forEach(e=>{
    const m=MON[+e.d.slice(5,7)-1]+' '+e.d.slice(0,4);
    if(m!==last){out.push(`<tr class="month"><td colspan="7">${m}</td></tr>`);last=m}
    const t=getTermin(e); const st=statusOf(e);
    const un=/UNSICHER|prüfen|bestätigen/i.test(e.note);
    out.push(`<tr class="row-ev ${e.a==='Sonntag'?'sun':''}" tabindex="0" data-key="${esc(e.key)}" style="--lc:${lcolor(e)}">
      <td class="num">${fmtD(e.d)}</td><td>${wdOf(e.d).slice(0,2)}</td><td><span class="sw"></span>${esc(e.n)}</td><td class="small muted">${esc(e.a)}</td>
      <td class="small">${esc(t.sch)}</td>
      <td><span class="pill ${st==='fertig'?'ok':st==='Entwurf'?'draft':''}">${st}</span></td>
      <td class="small">${un?'<span class="pill warn">unsicher</span> ':''}${esc(e.note.replace(/^UNSICHER:?\s*/,''))}</td></tr>`);
  });
  $('#list').innerHTML=out.join('')||'<tr><td colspan="7" class="muted">Keine Treffer.</td></tr>';
  $('#cnt').textContent=l.length+' Einträge';
}
function bindKJ(){
  $('#kj').value=S.kj; drawList();
  $('#kj').onchange=e=>{S.kj=e.target.value;drawList()};
  $('#mon').onchange=e=>{S.month=e.target.value;drawList()};
  $('#q').oninput=e=>{S.q=e.target.value;drawList()};
  $('#art').onchange=e=>{S.art=e.target.value;drawList()};
  $('#status').onchange=e=>{S.status=e.target.value;drawList()};
  const open=el=>{const tr=el.closest('tr.row-ev');if(tr){S.sel=tr.dataset.key;S.tab='termin';render();scrollTo(0,0)}};
  $('#list').onclick=e=>open(e.target);
  $('#list').onkeydown=e=>{if(e.key==='Enter')open(e.target)};
}

/* --- Termin --- */
function viewTermin(){
  const ev=S.sel&&evByKey[S.sel];
  if(!ev) return `<div class="card"><h2>Termin</h2><p class="muted">Wähle im Reiter «Kirchenjahr» einen Termin, oder lege hier einen freien Termin an (Sonderanlass).</p>
    ${canEdit()?`<div class="fields"><label><span>Datum</span><input type="date" id="fd"></label><label><span>Bezeichnung</span><input type="text" id="fn" placeholder="z.B. Wallfahrt, Hochzeit"></label></div>
    <button class="btn pri" id="fadd">Termin anlegen</button>`:''}</div>`;
  const t=getTermin(ev); const ro=!canEdit();
  const sugg=bestPlans(ev.c,t.sch);
  const dis=ro?'disabled':'';
  const tplOpts=(sugg.length?`<optgroup label="Passend zum Fest (${esc(ev.c||'')})">${sugg.map(p=>`<option value="${p.id}" ${t.tpl===p.id?'selected':''}>${esc(planLabel(p))}</option>`).join('')}</optgroup>`:'')
    +`<optgroup label="Anderer Festtyp"><option value="">– Festtyp wählen –</option>${CANONS.map(c=>`<option value="c:${esc(c)}">${esc(c)}</option>`).join('')}</optgroup>`;
  return `<div class="grid2 tv" data-tsub="${ro?'vorschau':(S.tsub||'vorschau')}" data-rv="${LS.get('sp.rv',innerWidth<=900?'list':'table')}"><div>
   ${oldBanner(ev)}${ro?'':gloriaBanner(ev,t)}<div class="card">
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn sm" id="back">← Kirchenjahr</button>
     <h2 style="flex:1;min-width:200px"><span class="sw" style="--lc:${lcolor(ev)}"></span>${esc(ev.n)}</h2></div>
    <div class="muted" style="margin-top:4px">${wdOf(ev.d)}, ${fmtD(ev.d)} · ${esc(ev.a)}</div>
    ${ev.note?`<p class="note" style="margin:10px 0 0">${esc(ev.note)}</p>`:''}
    ${ev.gen?`<p class="note small" style="margin:10px 0 0">Automatisch fortgeschrieben (Regeln aus 2025–2028). Datum bitte vor der Planung prüfen.</p>`:''}
    ${ro?'':(()=>{const p=t.tpl&&planById[t.tpl];return p?`<p class="small muted" style="margin:10px 0 0">Vorlage: <a href="https://drive.google.com/file/d/${p.id}/view" target="_blank" rel="noopener">${esc(planLabel(p))}</a>${ev.act&&t.tpl===ev.act?' · tatsächlicher Plan aus dem Archiv':(t.tpl===ev.pid?' · Vorschlag aus dem Vorjahr':'')}</p>`:`<p class="small muted" style="margin:10px 0 0">Keine Vorlage zugeordnet. Festtyp unter «Vorlage laden» wählen.</p>`})()}
    <details class="kopfd" id="kopfd" ${(S.kopf!==undefined?S.kopf:innerWidth>560)?'open':''}><summary>${esc(t.sch)} · ${esc(t.status)} · Einstellungen</summary>
    <div class="fields">
      <label><span>Schola</span><select id="sch" ${dis}>${['Männer','Frauen','Männer + Frauen','keine'].map(x=>`<option value="${x}" ${t.sch===x?'selected':''}>${x}${(t.vars&&t.vars[x]&&t.vars[x].rows&&t.vars[x].rows.length)?' ● Version':''}</option>`).join('')}</select></label>
      <label><span>Status</span><select id="st" ${dis}>${['offen','Vorschlag','Entwurf','fertig'].map(x=>`<option ${t.status===x?'selected':''}>${x}</option>`).join('')}</select></label>
      ${ro?'':`<label class="wide"><span>Vorlage laden</span><select id="tpl" ${dis}>${tplOpts}</select></label>`}
    </div>
    ${ro||t.sch==='Männer'||!(t.vars&&t.vars[t.sch])?'':`<div class="fields"><button type="button" class="btn sm" id="vdel">Version «${esc(t.sch)}» verwerfen (zurück zu Männer)</button></div>`}
    ${ro?'':`<div class="fields"><label style="grid-column:1/-1"><span>Notiz zum Termin (intern)</span><input type="text" id="tnote" value="${esc(t.note)}"></label></div>`}
    </details>
    <button class="btn pri" id="play" style="margin-top:12px;width:100%;font-size:17px;padding:12px 14px">▶ Auftrittsmodus starten</button>
    <div class="small" id="offev" aria-live="polite" style="margin-top:8px"></div>
    ${t.rows.length||!ro?'':`<p class="muted">Noch kein Plan angelegt.</p>`}
   </div>
   ${ro?'':`<div class="seg tsw" role="tablist" aria-label="Bereich">${[['vorschau','Vorschau'],['ablauf','Ablauf'],['schola','Schola'+(ev.c?' ('+assignedTo(ev.c).length+')':'')]].map(([k,l])=>`<button data-tsub="${k}" aria-pressed="${(S.tsub||'vorschau')===k}">${l}</button>`).join('')}</div>`}
   <div class="card" data-sec="ablauf"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3>Ablauf</h3><span><button class="btn sm" id="rvt" title="Ansicht wechseln">Tabelle</button> ${ro?'':`<button class="btn sm" id="addrow">+ Zeile</button> <button class="btn sm" id="addg">+ Schola-Gesang</button>`}</span></div>
    <div class="rlw" id="edl"></div><div class="rowsw"><table class="ed" id="ed"><thead><tr><th>Position</th><th>Buch</th><th>Nr.</th><th>Strophen</th><th>Titel / Incipit</th><th>Typ</th><th>Hinweis</th>${canOrgan()?'<th>Orgel-Hinweis</th>':''}<th></th></tr></thead><tbody id="edb"></tbody></table></div>
    <p class="hint">Typ «Schola» = Choralgesang (erscheint im Liederplan nur als Titel (mit Nr., falls eingetragen), im Scholaplan zusätzlich mit Links). Typ «Chor» = Stück, das ein Chor singt (nicht Volk, nicht Choral-Schola): wie «Lied» frei eintragbar, im Plan mit «(Chor)». Buch SR = Salve Regina (Standard).</p>
   </div><div id="regc" data-sec="schola"></div></div>
   <div data-sec="vorschau">
    <div class="card">
     <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
      <div class="seg" role="group" aria-label="Vorschau">
        <button data-prev="lieder" aria-pressed="${S.prev==='lieder'}">Liederplan</button>
        ${canSchola()?`<button data-prev="schola" aria-pressed="${S.prev==='schola'}">Scholaplan</button>`:''}
      </div>
      ${S.prev==='schola'?`<span style="display:flex;gap:12px;flex-wrap:wrap">${canOrgan()?`<label class="small"><input type="checkbox" id="organ" ${showOrgan()?'checked':''}> Orgelnoten</label>`:''}<label class="small"><input type="checkbox" id="showyt" ${showYt()?'checked':''}> YouTube</label><label class="small"><input type="checkbox" id="nver" ${showNt()?'checked':''}> Notator-Versionen</label><label class="small"><input type="checkbox" id="showalt" ${S.alt?'checked':''}> Alte Versionen</label></span>`:''}
     </div>
     <div id="prev" style="margin-top:12px"></div>
     <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
       <button class="btn pri" id="pdf">PDF ${S.prev==='lieder'?'Liederplan':'Scholaplan'}</button>
       <button class="btn" id="copy">Text kopieren</button>
       ${ro?'':'<button class="btn" id="gast" hidden>Link für Gäste</button>'}
     </div>
     <p class="hint" style="margin-top:8px">Der Liederplan enthält nie YouTube-Links und ist zum Weitergeben gedacht. Die Spalte «Hinweis» erscheint darin, der «Orgel-Hinweis» nicht.</p>
    </div><div id="abg"></div></div></div>`;
}
/* Nummer -> Titel aus dem Liederverzeichnis (Katalog); mehrere Treffer = mehrdeutig */
function titleForNr(b,n){const hit=[];for(const x of (CAT.L||new Map()).values())if(String(x.n)===String(n)&&(x.b||'SR')===(b||'SR')&&x.t&&!hit.includes(x.t))hit.push(x.t);return hit}
/* Nummer -> Choral-Titel aus dem Register (Schola-Zeilen, SR 410–500) */
function chantForNr(n){const hit=[];REG().forEach(r=>{if(r.hide)return;const m=/^SR\s*(\d+)\b/.exec(r.nr||'');if(m&&m[1]===String(n).trim()&&!hit.includes(r.name))hit.push(r.name)});return hit}
/* Messe: Wird bei einem Messteil (Kyrie, Gloria, Sanctus, Agnus Dei, Ite) die Messe geändert (Titel/Nr./Buch), wechseln alle übrigen
   Teile mit derselben bisherigen Messe mit. Credo bleibt unberührt; bewusst abweichende Teile (andere Messe) bleiben ebenfalls. */
const isMassPart=r=>!!r&&r.k==='L'&&/^(Kyrie|Gloria|Sanctus|Agnus|Ite)\b/i.test(String(r.p||'').trim());
function massSync(rows,r){
  if(!isMassPart(r)) return 0;
  const sig=x=>[x.b||'',String(x.n||'').trim(),x.t||''].join('|');
  const others=rows.filter(x=>x!==r&&isMassPart(x)); if(!others.length) return 0;
  const cnt={}; others.forEach(x=>{const k=sig(x);cnt[k]=(cnt[k]||0)+1});
  const top=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]); if(top.length>1&&cnt[top[0]]===cnt[top[1]]) return 0; // unklar, welche Messe gemeint ist
  if(sig(r)===top[0]) return 0;
  const tgt=others.filter(x=>sig(x)===top[0]); tgt.forEach(x=>{x.b=r.b;x.n=r.n;x.t=r.t});
  return tgt.length;
}
/* Katalog-Auswahl für die Titel-Spalte: Vorschläge aus Register/Liederbuch, Freitext bleibt möglich */
let CAT={G:new Map(),L:new Map(),C:new Map()};
function buildCat(){
  const G=new Map(),L=new Map();
  REG().filter(r=>!r.hide).forEach(r=>{
    const sr=/^SR\s*(\d+)/.exec(r.nr||'');
    if(/^Ordinarium/.test(r.art)&&sr){const v='SR '+sr[1]+' · '+r.name;if(!L.has(v))L.set(v,{b:'SR',n:sr[1],t:r.name,lab:r.art.split('/')[0].trim()})}
    if(!G.has(r.name)){const lk=parseLinks((r.cn||'')+' ; '+(r.on||'')+' ; '+(r.yt||'')).map(x=>x.l||'').join(' ');
      G.set(r.name,{t:r.name,lab:String(r.art||'').split('(')[0].trim()+(r.nr?' · '+r.nr:'')+(r.po?' · '+r.po.split('|')[0].trim():'')+(r.fe&&r.fe.length?' · '+r.fe.slice(0,2).join(', ')+(r.fe.length>2?' …':''):''),
        s:norm([r.name,r.orig,r.nr,r.po,(r.fe||[]).join(' '),lk].join(' ')),key:r.key,n:sr?sr[1]:'',po:String(r.po||'').split('|')[0].split('/')[0].trim()})}});
  D.hym.forEach(h=>{const num=h[0]==='SR'&&/^\d+/.test(h[1]);const v=num?'SR '+h[1]+' · '+h[2]:h[2];
    if(!L.has(v))L.set(v,num?{b:'SR',n:h[1],t:h[2],lab:h[3]||''}:{b:'',n:'',t:h[2],lab:h[0]!==h[2]?h[0]:''})});
  [G,L].forEach(m=>m.forEach((x,v)=>{if(!x.s)x.s=norm(v+' '+(x.lab||''))}));
  const C=new Map(L);REG().filter(r=>!r.hide&&/^Chor/.test(r.art)).forEach(r=>{if(!C.has(r.name))C.set(r.name,{b:'',n:'',t:r.name,lab:'Chor',s:norm(r.name+' '+r.orig)})});
  CAT={G,L,C};
}
const catOpts=k=>[...CAT[k]].map(([v,x])=>`<option value="${esc(v)}">${esc(x.lab||'')}</option>`).join('');
/* Detail-Ansicht einer Ablauf-Zeile (Blatt über der Liste) */
function drawSheet(ev,t,full){
  const i=window._rsI,C=window._rsCtx;let sh=document.getElementById('rsheet');
  if(i==null||!t.rows[i]||!C){if(sh)sh.remove();window._rsI=null;document.body.style.overflow='';return}
  const r=t.rows[i];
  if(sh&&!full&&sh.dataset.i==String(i)&&sh.dataset.k===r.k&&sh.dataset.n===String(t.rows.length)){
    sh.querySelectorAll('[data-f]').forEach(x=>{if(x!==document.activeElement)x.value=r[x.dataset.f]||''});return}
  if(!sh){sh=document.createElement('div');sh.id='rsheet';document.body.appendChild(sh)}
  sh.dataset.i=i;sh.dataset.k=r.k;sh.dataset.n=t.rows.length;
  const ed=canEdit();
  sh.innerHTML=`<div class="rsb" role="dialog" aria-label="Zeile bearbeiten"><div class="rsh"><b>Zeile ${i+1} von ${t.rows.length}</b><button class="btn pri" data-s="close">Fertig</button></div>
   <table class="ed rs"><tbody id="edd">${window._trHtml(r,i,true)}</tbody></table>
   <div class="rsa"><button class="btn" data-s="prev" ${i?'':'disabled'}>← Vorherige</button><button class="btn" data-s="next" ${i<t.rows.length-1?'':'disabled'}>Nächste →</button>${ed?`<button class="btn" data-s="up" ${i?'':'disabled'} title="nach oben">↑</button><button class="btn" data-s="dn" ${i<t.rows.length-1?'':'disabled'} title="nach unten">↓</button><button class="btn" data-s="del">✕ Löschen</button>`:''}</div></div>`;
  document.body.style.overflow='hidden';
  const e=$('#edd');if(C.h){e.oninput=C.h.i;e.onchange=C.h.c}
  sh.onclick=ev2=>{const b=ev2.target.closest('[data-s]');
    if(!b){if(ev2.target===sh){window._rsI=null;drawSheet(ev,t);drawRows(ev,t)}return}
    const a=b.dataset.s,j=window._rsI;
    if(a==='close'){window._rsI=null;drawSheet(ev,t);drawRows(ev,t);return}
    if(a==='prev')window._rsI=j-1;else if(a==='next')window._rsI=j+1;
    else if(a==='del'){if(!confirmDelRow(t.rows[j]))return;t.rows.splice(j,1);C.commit();C.pv();window._rsI=t.rows.length?Math.min(j,t.rows.length-1):null}
    else if(a==='up'&&j>0){[t.rows[j-1],t.rows[j]]=[t.rows[j],t.rows[j-1]];window._rsI=j-1;C.commit();C.pv()}
    else if(a==='dn'&&j<t.rows.length-1){[t.rows[j+1],t.rows[j]]=[t.rows[j],t.rows[j+1]];window._rsI=j+1;C.commit();C.pv()}
    drawRows(ev,t);if(window._rsI!=null)drawSheet(ev,t,true)}}
function drawRows(ev,t){
  const ro=!canEdit();
  buildCat();
  const trHtml=(r,i,sh)=>{
    const d=ro?'disabled':'';
    const hnr=r.k==='G'&&!r.b&&!r.n&&!r.v, ho=!r.o, hh=!r.h;
    const mh=hnr&&!sh?' mhid':'';
    return `<tr class="${r.k==='G'?'g':''}" data-i="${i}">
     <td class="c-pos"><input type="text" data-f="p" value="${esc(r.p)}" ${d}></td>
     <td class="c-book${mh}"><select data-f="b" ${d}>${['','SR','Adoremus','Heft','Blatt','Zettel','OM'].map(x=>`<option value="${x}" ${r.b===x?'selected':''}>${x||'–'}</option>`).join('')}</select></td>
     <td class="c-nr${mh}"><input type="text" data-f="n" value="${esc(r.n)}" ${d}></td>
     <td class="c-v${mh}"><input type="text" data-f="v" value="${esc(r.v)}" ${d}></td>
     <td class="c-t"><input type="text" data-f="t" value="${esc(r.t)}" ${r.k==='O'?'':'autocomplete="off" placeholder="Tippen zum Suchen im Katalog oder frei eintippen"'} ${d}></td>
     <td class="c-k"><select data-f="k" ${d}><option value="L" ${r.k==='L'?'selected':''}>Lied</option><option value="G" ${r.k==='G'?'selected':''}>Schola</option><option value="C" ${r.k==='C'?'selected':''}>Chor</option><option value="O" ${okind(r)==='O'?'selected':''}>Orgel</option><option value="OS" ${okind(r)==='OS'?'selected':''}>Stille</option><option value="OX" ${okind(r)==='OX'?'selected':''}>Entfällt (–)</option></select></td>
     <td class="c-h${hh&&!sh?' mhid':''}"><input type="text" data-f="h" value="${esc(r.h)}" placeholder="Hinweis" ${d}></td>
     ${canOrgan()?`<td class="c-o${ho&&!sh?' mhid':''}"><input type="text" data-f="o" value="${esc(r.o)}" placeholder="Orgel-Hinweis" ${d}></td>`:''}
     ${sh?'':`<td class="c-x">${ro?'':`<span class="act-full"><button class="btn sm" data-rm="${i}" title="Zeile darüber/darunter einfügen" aria-label="Zeile einfügen">＋</button> <button class="btn sm" data-a="up" title="nach oben">↑</button> <button class="btn sm" data-a="dn" title="nach unten">↓</button> <button class="btn sm" data-a="del" title="Zeile löschen">✕</button></span><details class="rmenu"><summary class="btn sm" aria-label="Zeilenmenü">⋯</summary><div class="rmp"><button class="btn sm" data-ins="${i}">＋ darüber</button><button class="btn sm" data-ins="${i+1}">＋ darunter</button>${hh?'<button class="btn sm" data-a="shh">+ Hinweis</button>':''}${canOrgan()&&ho?'<button class="btn sm" data-a="sho">+ Orgel-Hinweis</button>':''}${hnr?'<button class="btn sm" data-a="shnr">+ Nr.</button>':''}<button class="btn sm" data-a="up" title="nach oben">↑</button><button class="btn sm" data-a="dn" title="nach unten">↓</button><button class="btn sm" data-a="del" title="Zeile löschen">✕</button></div></details>`}</td>`}</tr>`;
  };
  window._trHtml=trHtml;
  const insTr=i=>ro?'':`<tr class="ins"><td colspan="9"><button type="button" class="insb" data-ins="${i}" aria-label="Zeile einfügen" title="Hier einfügen">＋</button></td></tr>`;
  $('#edb').innerHTML=(t.rows.length?t.rows.map((r,i)=>insTr(i)+trHtml(r,i,false)).join('')+insTr(t.rows.length):'')||`<tr><td colspan="8" class="muted" style="padding:10px">Keine Zeilen. Vorlage laden oder Zeile hinzufügen.</td></tr>`;
  const el=$('#edl');const lIns=i=>ro?'':`<button type="button" class="rli" data-ins="${i}" aria-label="Zeile einfügen">＋</button>`;
  if(el)el.innerHTML=(t.rows.length?t.rows.map((r,i)=>{const nr=rowNr(r);return lIns(i)+`<div class="rlr"><button type="button" class="rl${r.k==='G'?' g':''}" data-i="${i}"><span class="rlp">${esc(r.p)||'–'}${r.k==='G'?' · Schola':r.k==='C'?' · Chor':r.k==='O'?' · '+({O:'Orgel',OS:'Stille',OX:'entfällt'}[okind(r)]):''}</span><span class="rlt">${nr?`<b class="rln">${esc(nr)}</b>`:''}${esc(r.t||'')||'<i class="muted">(leer)</i>'}</span>${r.h?`<span class="rlo">Hinweis: ${esc(r.h)}</span>`:''}${r.o?`<span class="rlo">Orgel: ${esc(r.o)}</span>`:''}</button>${ro?'':`<button type="button" class="rlm" data-rm="${i}" aria-label="Zeilenmenü">⋯</button>`}</div>`}).join('')+lIns(t.rows.length):'')||'<p class="muted" style="margin:8px 0">Keine Zeilen. Vorlage laden oder Zeile hinzufügen.</p>';
  if(window._rsI!=null)drawSheet(ev,t);
  let dl=document.getElementById('catdl'); if(!dl){dl=document.createElement('div');dl.id='catdl';document.body.appendChild(dl)}
  dl.innerHTML=`<datalist id="catG">${catOpts('G')}</datalist><datalist id="catL">${catOpts('L')}</datalist>`;
}

const POSS=['Introitus','Graduale/Alleluia','Offertorium','Communio','Einzug','Sonstiges'];
function schPlanCard(ev,t){
  const reg=REG(),g=t.rows.map((r,i)=>[r,i]).filter(x=>x[0].k==='G'&&(x[0].t||'').trim()).sort((a,b)=>messRank(a[0].p)-messRank(b[0].p)||a[1]-b[1]).map(x=>x[0]);
  const li=g.map(r=>{const c=lookupChant(r,reg);const st=!c?'<span class="pill warn">nicht im Register</span>':(!c.cn&&!c.yt?'<span class="pill warn">Links fehlen</span>':(c.cn&&linksOrOld(c.cn,r.p).old?'<span class="pill warn">nur alte Version</span>':'<span class="pill ok">verlinkt</span>'));
    return `<li>${esc(r.t)} <span class="muted small">· ${esc(r.p)}</span> ${st}</li>`}).join('');
  return `<div class="card"><h3>Schola-Gesänge im Plan</h3>${li?`<ul class="small" style="margin:6px 0 0;padding-left:18px">${li}</ul>`:'<p class="small muted" style="margin:6px 0 0">Im Ablauf sind noch keine Schola-Gesänge (Typ «Schola») eingetragen.</p>'}</div>`}
function regCard(ev,t){
  if(!ev.c) return '';
  const as=assignedTo(ev.c), dr=dropped(ev.c), ro=!canEdit();
  const inPlan=r=>t.rows.some(x=>x.k==='G'&&rowIs(x,r));
  const inf=t.regInfo||{add:[],del:[]};
  const list=as.map(r=>`<li>${esc(r.name)} <span class="muted small">· ${esc(chantPos(r))}</span> ${inPlan(r)?'<span class="pill ok">im Plan</span>':(ro?'<span class="pill warn">nicht im Plan</span>':`<button class="btn sm" data-add="${esc(r.key)}">+ in Plan</button>`)}</li>`).join('');
  return `<div class="card"><h3>Gesänge für «${esc(ev.c)}»</h3>
   <p class="small muted" style="margin:4px 0 8px">Im Register diesem Fest zugeordnete Gesänge werden bei neuen Plänen (Vorschlag, Vorlage laden) automatisch eingesetzt.</p>
   ${inf.add.length||inf.del.length?`<p class="note small" style="margin:0 0 8px">Aus dem Register angepasst: ${inf.add.length?'eingesetzt: '+esc(inf.add.join(', ')):''}${inf.add.length&&inf.del.length?' · ':''}${inf.del.length?'entfernt: '+esc(inf.del.join(', ')):''}</p>`:''}
   ${list?`<ul class="small" style="margin:0 0 8px;padding-left:18px">${list}</ul>`:'<p class="small muted">Noch keine Gesänge fest zugeordnet.</p>'}
   ${dr.length?`<p class="small muted">Bewusst nicht mehr zugeordnet: ${esc(dr.map(r=>r.name).join(', '))}</p>`:''}
   ${ro?'':`<div class="fields" style="align-items:end"><label style="grid-column:span 2"><span>Gesang diesem Fest zuordnen</span><input type="text" id="rcn" autocomplete="off" placeholder="Incipit tippen (auch ohne Akzente)"></label><label><span>Position</span><select id="rcp">${POSS.map(x=>`<option ${x==='Communio'?'selected':''}>${x}</option>`).join('')}</select></label></div><div class="sgl" id="rcs" hidden></div><button class="btn sm" id="rca" style="margin-top:6px">Zuordnen + in Plan einsetzen</button>`}
  </div>`}
/* Build 125: Gloria steht im Plan, obwohl es an diesem Tag entfällt (nur Hinweis, nichts wird geändert) */
function gloriaBanner(ev,t){
  if(ev.act||ev.d<TODAY||!gloriaOhne(ev))return '';const g=t.rows.find(r=>isGloria(r)&&okind(r)!=='OX'&&(r.t||r.n));if(!g)return '';
  return `<div class="card" style="border-left:4px solid #c77c00;background:#fff7e6"><b>⚠ Gloria entfällt an diesem Tag</b><p class="small" style="margin:4px 0 0">Im Ablauf steht aber «${esc(rowTitle(g)||rowNr(g))}». Falls das nicht gewollt ist: bei der Zeile den Typ «Entfällt (–)» wählen.</p></div>`}
function previewHTML(ev,t){
  const sch=S.prev==='schola'&&canSchola();
  const reg=sch?REG():[];
  const rows=t.rows.filter(r=>r.t||r.n||r.k==='O');
  let h=`<div class="paper">${sch?'<div class="intern">Intern · Scholaplan</div>':''}<h3>${esc(ev.n)}</h3><div class="sub">${wdOf(ev.d)}, ${fmtD(ev.d)}${t.sch&&t.sch!=='keine'?' · Schola: '+esc(t.sch):''}</div>`;
  if(!rows.length) return h+'<p class="sub">Noch keine Zeilen.</p></div>';
  h+='<table>';
  rows.forEach(r=>{
    if(sch&&r.k==='L'&&!/Kyrie|Gloria|Credo|Sanctus|Agnus|Asperges|Vidi|Introit|Graduale|Communio|Offert/i.test(r.p)) {}
    let extra='';
    if(sch&&(isChant(r)||r.k==='C')){
      const c=lookupChant(r,reg);
      const lk=[];
      if(c&&c.cn){const x=linksOrOld(c.cn,r.p);lk.push(lnkHtml(lnkStr(x.l),'Choral'));if(x.old)lk.push('<span style="color:#c77c00;font-weight:600">⚠ nur alte Version</span>')}
      if(c){const u=uebHtml(c,r.p,rowTitle(r)||c.name);if(u)lk.push(u)}
      if(c&&c.yt&&showYt()) lk.push(lnkHtml(c.yt,'YouTube'));
      if(c&&showNt()&&ntUrl(c.name,c,r.p).includes('#drive=')) lk.push(`<a href="${esc(ntUrl(c.name,c,r.p))}" target="_blank" rel="noopener">Notator</a>`);
      if(!c){if(r.k!=='C')lk.push('<span style="color:#a8322d">nicht im Register</span>')}
      else if(!c.cn&&!(c.yt&&showYt())) lk.push('<span style="color:#888">Links fehlen</span>');
      const oi=offRowIds(r,reg);if(oi.length)lk.push(`<span class="offp" data-offp="${esc(oi.join(' '))}"></span>`);
      extra=`<span class="lk">${lk.join('')}</span>`;
      if(showOrgan()&&canOrgan()){
        if(c&&c.on){const x=linksOrOld(c.on,r.p);extra+=`<span class="org">${lnkHtml(lnkStr(x.l),'Orgel')}${x.old?'<span style="color:#c77c00;font-weight:600">⚠ nur alte Version</span>':''}</span>`}
      }
    }
    if(r.h) extra+=`<span class="org" style="color:#555">${esc(r.h)}</span>`;
    if(sch&&showOrgan()&&canOrgan()&&r.o) extra+=`<span class="org">Orgel: ${esc(r.o)}</span>`;
    h+=`<tr><td class="p">${pBreak(r.p)}</td><td class="n">${esc(rowNr(r))}</td><td>${esc(rowTitle(r))}${extra}</td></tr>`;
  });
  return h+'</table></div>';
}
/* Beschriftung mit richtigen Trennstellen (Build 81): Browser-Silbentrennung trennte «Schlus-sevange-lium» */
const pBreak=p=>esc(p).replace(/\//g,'/<wbr>').replace(/(Schluss)(evangelium)/gi,'$1&shy;$2').replace(/(Predigt)(lied)/gi,'$1&shy;$2');
function ask(title,text,btns){return new Promise(res=>{
  const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
  const b=document.createElement('div');b.style.cssText='background:var(--surface);color:var(--ink);max-width:520px;width:100%;border-radius:10px;padding:18px;box-shadow:0 8px 30px rgba(0,0,0,.3);border:1px solid #8884';
  b.innerHTML='<h3 style="margin:0 0 8px">'+esc(title)+'</h3><p class="small" style="margin:0 0 14px">'+esc(text)+'</p>';
  const w=document.createElement('div');w.style.cssText='display:flex;flex-direction:column;gap:8px';
  btns.forEach(x=>{const e=document.createElement('button');e.className='btn'+(x.pri?' pri':'');e.textContent=x.t;e.style.textAlign='left';e.onclick=()=>{o.remove();res(x.k)};w.appendChild(e)});
  b.appendChild(w);o.appendChild(b);o.onclick=ev=>{if(ev.target===o){o.remove();res('no')}};document.body.appendChild(o);});}
function bindTermin(){
  const ev=S.sel&&evByKey[S.sel];
  if(!ev){
    const a=$('#fadd'); if(a) a.onclick=()=>{
      const d=$('#fd').value,n=$('#fn').value.trim(); if(!d||!n){toast('Datum und Bezeichnung eingeben');return}
      const e={d,n,a:'Sonderanlass',c:null,note:'',kj:S.kj,key:d+'|'+n,i:EV.length};
      EV.push(e);evByKey[e.key]=e;S.sel=e.key;render();
    };
    return;
  }
  let t=getTermin(ev);
  const commit=()=>{if(canEdit()){if(t.rows.length){t.vars=t.vars||{};t.vars[t.sch]={rows:JSON.parse(JSON.stringify(t.rows)),tpl:t.tpl||''}}setTermin(ev,t)}};
  window._rsI=null;drawSheet(ev,t);
  drawRows(ev,t); const pv=()=>{$('#prev').innerHTML=previewHTML(ev,t);$('#abg').innerHTML=abgCard(ev,t);offEvDraw()}; pv();
  window._rsCtx={commit,pv,ev,t};
  const rvNow=()=>LS.get('sp.rv',innerWidth<=900?'list':'table');
  const rvApply=()=>{const tv=$('.tv');if(tv)tv.dataset.rv=rvNow();const b=$('#rvt');if(b)b.textContent=rvNow()==='list'?'Tabelle':'Liste'};
  rvApply();$('#rvt').onclick=()=>{LS.set('sp.rv',rvNow()==='list'?'table':'list');rvApply()};
  $('#edl').onclick=e=>{const ib=e.target.closest('[data-ins]');if(ib&&window._insAt){window._insAt(ib,+ib.dataset.ins);return}const mb=e.target.closest('[data-rm]');if(mb&&window._rowMenu){window._rowMenu(mb,+mb.dataset.rm);return}const b=e.target.closest('.rl');if(!b)return;window._rsI=+b.dataset.i;drawSheet(ev,t,true)};
  $('#back').onclick=()=>{S.tab='kj';render()};
  document.querySelectorAll('[data-tsub]').forEach(b=>b.onclick=()=>{S.tsub=b.dataset.tsub;const tv=$('.tv');if(tv)tv.dataset.tsub=S.tsub;document.querySelectorAll('[data-tsub]').forEach(x=>{if(x.tagName==='BUTTON')x.setAttribute('aria-pressed',x.dataset.tsub===S.tsub)})});
  const kd=$('#kopfd'); if(kd) kd.ontoggle=()=>{if(innerWidth<=560)S.kopf=kd.open};
  const sch=$('#sch'); if(sch){sch.onchange=async e=>{
      const to=e.target.value, from=t.sch; if(to===from) return;
      t.vars=t.vars||{};
      if(t.rows.length) t.vars[from]={rows:JSON.parse(JSON.stringify(t.rows)),tpl:t.tpl||''};
      const load=(v,msg)=>{t.sch=to;t.schaSet=true;t.rows=JSON.parse(JSON.stringify(v.rows));t.tpl=v.tpl||'';if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf';commit();render();toast(msg)};
      if(t.vars[to]&&t.vars[to].rows&&t.vars[to].rows.length){load(t.vars[to],'Version «'+to+'» geladen');return}
      if(!t.rows.length||to==='keine'){t.sch=to;t.schaSet=true;commit();pv();return}
      const arch=bestPlans(ev.c,to).filter(p=>p.s===to)[0];
      const fr=to==='Frauen'?frauenRows(t.rows,ev):null;
      const btns=[{k:'new',t:'Neue Version «'+to+'» anlegen'+(fr?' (Lieder bleiben, Proprium-Schola-Gesänge entfallen)':' (Kopie)'),pri:1}];
      if(arch) btns.push({k:'arch',t:'Archiv-Vorlage «'+to+'» laden: '+planLabel(arch)});
      btns.push({k:'same',t:'Nur Schola umstellen (gleiche Zeilen)'},{k:'no',t:'Abbrechen'});
      const a=await ask('Neue Version für «'+to+'»?','Für «'+to+'» ist bei diesem Termin noch keine eigene Version abgelegt. Die Version «'+from+'» bleibt erhalten und lässt sich jederzeit über das Schola-Feld wieder wählen.',btns);
      if(a==='new'){const rows=fr?fr.rows:t.rows;load({rows,tpl:t.tpl},'Neue Version «'+to+'» angelegt'+(fr?(fr.info.ersetzt.length?'; Lied statt Schola-Gesang bei: '+fr.info.ersetzt.join(', '):'')+(fr.info.entfallen.length?'; ohne Ersatz entfallen: '+fr.info.entfallen.join(', '):''):''));}
      else if(a==='arch'){t.sch=to;t.schaSet=true;applyTemplate(ev,t,arch.id);commit();render();toast('Archiv-Vorlage «'+to+'» geladen')}
      else if(a==='same'){t.sch=to;t.schaSet=true;commit();render();toast('Schola umgestellt')}
      else{e.target.value=from}
    };
    const vd=$('#vdel');if(vd)vd.onclick=async()=>{const cur=t.sch,m=t.vars&&t.vars['Männer'];
      const a=await ask('Version «'+cur+'» verwerfen?','Die gespeicherte Version «'+cur+'» wird gelöscht und '+(m&&m.rows&&m.rows.length?'die Version «Männer» wieder geladen':'die Schola auf «Männer» gestellt (Zeilen bleiben)')+'. Beim nächsten Wechsel auf «'+cur+'» wird sie neu aufgebaut.',[{k:'ok',t:'Verwerfen',pri:1},{k:'no',t:'Abbrechen'}]);
      if(a!=='ok')return;
      delete t.vars[cur];t.sch='Männer';t.schaSet=true;if(m&&m.rows&&m.rows.length){t.rows=JSON.parse(JSON.stringify(m.rows));t.tpl=m.tpl||''}
      setTermin(ev,t);render();toast('Version «'+cur+'» verworfen')};
    $('#st').onchange=e=>{t.status=e.target.value;commit()};
    /* Build 129: bei Mitgliedern (nur lesen) fehlt das Feld – ohne die Prüfung brach hier ab, was danach verbunden wird (Auftrittsmodus, PDF, Schalter) */
    const tplE=$('#tpl');if(tplE)tplE.onchange=e=>{
      const v=e.target.value; if(!v) return;
      if(v.startsWith('c:')){const c=v.slice(2);const l=bestPlans(c,t.sch);if(!l.length){toast('Kein Plan zu diesem Festtyp');return}
        const o=$('#tpl');o.innerHTML=`<optgroup label="${esc(c)}">${l.map(p=>`<option value="${p.id}">${esc(planLabel(p))}</option>`).join('')}</optgroup>`;toast('Jetzt Plan wählen');return}
      if(t.rows.length&&!t._ok){t._ok=true;toast('Vorhandene Zeilen werden ersetzt. Nochmals wählen zum Bestätigen.');e.target.value='';return}
      t._ok=false;applyTemplate(ev,t,v);commit();render();toast('Vorlage geladen');
    };
    const tn=$('#tnote'); if(tn) tn.oninput=e=>{t.note=e.target.value;commit()};
    const insMenu=(anchor,items)=>{const o=document.getElementById('insmenu');if(o)o.remove();const m=document.createElement('div');m.id='insmenu';m.className='insmenu';
      items.forEach(([l,fn])=>{const b=document.createElement('button');b.type='button';b.className='btn sm';b.textContent=l;b.onclick=()=>{m.remove();fn()};m.appendChild(b)});
      document.body.appendChild(m);const r=anchor.getBoundingClientRect();
      m.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-m.offsetHeight-8))+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';
      const h=e=>{if(m.contains(e.target))return;m.remove();document.removeEventListener('click',h,true)};setTimeout(()=>document.addEventListener('click',h,true),0)};
    const touched=()=>{if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf'};
    const insertRow=(at,kind,src)=>{const prev=t.rows[at-1],g=kind==='G';
      t.rows.splice(at,0,src?Object.assign({},src):{p:prev?prev.p:(g?'Communio':''),b:g?'':'SR',n:'',v:'',t:'',k:kind==='C'?'C':g?'G':'L',o:''});
      touched();commit();drawRows(ev,t);pv();
      if(rvNow()==='list'){window._rsI=at;drawSheet(ev,t,true)}else{const f=document.querySelector('#edb tr[data-i="'+at+'"] .c-t input');if(f)f.focus()}};
    window._insAt=(anchor,at)=>insMenu(anchor,[['Zeile',()=>insertRow(at,'L')],['Schola-Gesang',()=>insertRow(at,'G')],['Chor-Gesang',()=>insertRow(at,'C')]]);
    window._rowMenu=(anchor,i)=>insMenu(anchor,[['＋ Zeile darüber',()=>insertRow(i,'L')],['＋ Zeile darunter',()=>insertRow(i+1,'L')],['＋ Schola-Gesang darüber',()=>insertRow(i,'G')],['＋ Schola-Gesang darunter',()=>insertRow(i+1,'G')],['＋ Chor-Gesang darüber',()=>insertRow(i,'C')],['＋ Chor-Gesang darunter',()=>insertRow(i+1,'C')],['Duplizieren',()=>insertRow(i+1,t.rows[i].k,t.rows[i])],['Löschen',()=>{if(!confirmDelRow(t.rows[i]))return;t.rows.splice(i,1);touched();commit();drawRows(ev,t);pv()}]]);
    if($('#addrow'))$('#addrow').onclick=()=>{t.rows.push({p:'',b:'SR',n:'',v:'',t:'',k:'L',o:''});if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf';commit();drawRows(ev,t);pv();if(rvNow()==='list'){window._rsI=t.rows.length-1;drawSheet(ev,t,true)}};
    if($('#addg'))$('#addg').onclick=()=>{t.rows.push({p:'Communio',b:'',n:'',v:'',t:'',k:'G',o:''});if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf';commit();drawRows(ev,t);pv();if(rvNow()==='list'){window._rsI=t.rows.length-1;drawSheet(ev,t,true)}};
    $('#edb').oninput=e=>{const tr=e.target.closest('tr');if(!tr||!e.target.dataset.f)return;const r=t.rows[+tr.dataset.i];r[e.target.dataset.f]=e.target.value;if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf';commit();pv()};
    const edbChange=e=>{if(e.target.dataset.f==='n'){const tr=e.target.closest('tr');const r=t.rows[+tr.dataset.i];const n=String(r.n||'').trim();
        if(n&&r.k==='G'){if(!r.b||r.b==='SR'){const c=chantForNr(n);if(c.length===1){if(r.t!==c[0]){r.t=c[0];commit();drawRows(ev,t);pv();toast('Titel aus Choral-Register: '+c[0])}}else if(c.length>1)toast('Nr. '+n+' ist mehrdeutig – Titel bitte wählen')}}
        else if(n&&r.k!=='G'){const c=titleForNr(r.b,n);if(c.length===1){if(r.t!==c[0]){r.t=c[0];r.v=r.v||'';commit();drawRows(ev,t);pv();toast('Titel aus Liederverzeichnis: '+c[0])}}else if(c.length>1)toast('Nr. '+n+' ist mehrdeutig – Titel bitte wählen')}
        return}
      if(e.target.dataset.f==='t'){const tr=e.target.closest('tr');const r=t.rows[+tr.dataset.i];const x=(CAT[r.k]||new Map()).get(e.target.value);if(x){r.t=x.t;/* Build 83: Position übernehmen (Ave Maria → Offertorium), wenn sie leer ist oder von der Zeile darüber kopiert wurde */
        if(r.k==='G'&&x.po){const pv0=t.rows[+tr.dataset.i-1];if(!String(r.p||'').trim()||(pv0&&String(pv0.p||'')===String(r.p||'')&&norm(x.po)!==norm(r.p))){r.p=x.po;toast('Position: '+x.po)}}
        if(r.k!=='G'){r.b=x.b;r.n=x.n;r.v=''}else if(x.n){r.b='SR';r.n=x.n;r.v='';toast('Nr. SR '+x.n+' übernommen')}else if(r.n&&r.b==='SR'&&chantForNr(r.n).some(z=>z!==x.t)){r.n='';r.v=''}commit();drawRows(ev,t);pv()}return}if(e.target.dataset.f==='k'||e.target.dataset.f==='b'){const tr=e.target.closest('tr');const r=t.rows[+tr.dataset.i];r[e.target.dataset.f]=e.target.value;if(e.target.dataset.f==='k'&&/^O/.test(r.k)){const m=r.k;r.k='O';r.t=m==='OS'?'Stille':m==='OX'?'–':'';r.b='';r.n='';r.v=''}/* Build 82: Orgel/Stille – Titel, Buch, Nr. entfallen, Hinweis (o) bleibt */
        if(r.k==='G'&&(!r.b||r.b==='SR')&&String(r.n||'').trim()){const c=chantForNr(r.n);
          /* Build 76: ein vorhandener Titel bleibt; passt die Nr. nicht dazu, wird sie ersetzt/geleert (vorher überschrieb die Nr. den Titel: «Vox clara» wurde zu «Conditor alme») */
          if(!String(r.t||'').trim()){if(c.length===1)r.t=c[0]}
          else if(c.length&&!c.some(z=>sameT(z,r.t))){const x=(CAT.G||new Map()).get(r.t);r.n=x&&x.n?x.n:'';r.v='';if(r.n)r.b='SR';toast(r.n?'Nr. auf SR '+r.n+' angepasst (passend zum Titel)':'Nr. entfernt – passte nicht zum Titel')}}commit();drawRows(ev,t);pv()}};
    $('#edb').onclick=e=>{const mb=e.target.closest('[data-rm]');if(mb&&window._rowMenu){window._rowMenu(mb,+mb.dataset.rm);return}const ib=e.target.closest('[data-ins]');if(ib){const dt=ib.closest('details');if(dt)dt.open=false;window._insAt(ib,+ib.dataset.ins);return}const b=e.target.closest('button[data-a]');if(!b)return;const i=+b.closest('tr').dataset.i;
      if(b.dataset.a==='sho'||b.dataset.a==='shh'||b.dataset.a==='shnr'){const tr=b.closest('tr');tr.querySelectorAll(b.dataset.a==='sho'?'.c-o':b.dataset.a==='shh'?'.c-h':'.c-book,.c-nr,.c-v').forEach(x=>x.classList.remove('mhid'));b.closest('details').open=false;const f=tr.querySelector(b.dataset.a==='sho'?'.c-o input':b.dataset.a==='shh'?'.c-h input':'.c-nr input');if(f)f.focus();return}
      if(b.dataset.a==='del'){if(!confirmDelRow(t.rows[i]))return;t.rows.splice(i,1)}
      if(b.dataset.a==='up'&&i>0)[t.rows[i-1],t.rows[i]]=[t.rows[i],t.rows[i-1]];
      if(b.dataset.a==='dn'&&i<t.rows.length-1)[t.rows[i+1],t.rows[i]]=[t.rows[i],t.rows[i+1]];
      commit();drawRows(ev,t);pv()};
    $('#edb').onchange=e=>{edbChange(e);const f=e.target.dataset&&e.target.dataset.f;
      if(f==='t'||f==='n'||f==='b'){const tr=e.target.closest('tr');const r=tr&&t.rows[+tr.dataset.i];const c=r?massSync(t.rows,r):0;
        if(c){commit();drawRows(ev,t);pv();toast('Messe «'+r.t+'» auch bei '+c+' weiteren Teil'+(c>1?'en':'')+' übernommen')}}};
    window._rsCtx.h={i:$('#edb').oninput,c:$('#edb').onchange};
  }

  const drawRegc=()=>{const e=$('#regc');if(e)e.innerHTML=schPlanCard(ev,t)+(ev.c?regCard(ev,t):'<div class="card"><p class="small muted" style="margin:0">Diesem Termin ist kein Fest im Register zugeordnet.</p></div>')};drawRegc();
  const regc=$('#regc'); if(regc){
    regc.onclick=e=>{const b=e.target.closest('[data-add]');if(!b)return;const r=REG().find(x=>x.key===b.dataset.add);if(!r)return;
      insertChant(t.rows,r);if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf';commit();drawRows(ev,t);pv();drawRegc()};
    regc.onchange=e=>{};
    /* Vorschläge zur Eingabe: eigene Liste statt <datalist> (Handy-Browser zeigen sie oft nicht; Akzente wie «levávi» verhindern Treffer) */
    regc.addEventListener('input',e=>{if(e.target.id!=='rcn')return;const q=norm(e.target.value),box=$('#rcs');if(!box)return;
      const hits=q?REG().filter(r=>!r.hide&&/^Schola/.test(r.art)&&(norm(r.name).includes(q)||norm(r.orig).includes(q))).slice(0,8):[];
      box.innerHTML=hits.map(r=>`<button type="button" data-pick="${esc(r.key)}">${esc(r.name)} <span class="muted small">· ${esc(chantPos(r))}</span></button>`).join('');box.hidden=!hits.length});
    regc.addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(!b)return;const r=REG().find(x=>x.key===b.dataset.pick);if(!r)return;
      $('#rcn').value=r.name;const po=$('#rcp');if(po&&r.po&&[...po.options].some(o=>o.value===chantPos(r)||o.text===chantPos(r)))po.value=chantPos(r);const box=$('#rcs');box.hidden=true;box.innerHTML=''});
    regc.addEventListener('click',e=>{if(e.target.id!=='rca')return;const nm=$('#rcn').value.trim(),po=$('#rcp').value;if(!nm){toast('Gesang wählen');return}
      const r=REG().find(x=>!x.hide&&(x.name===nm||x.orig===nm));if(!r){toast('Nicht im Register – zuerst im Reiter «Gesänge» anlegen');return}
      const o=S.reg[r.key]=S.reg[r.key]||{};const fe=(Array.isArray(o.fe)?o.fe:r.fe0).slice();if(!fe.includes(ev.c))fe.push(ev.c);o.fe=fe;if(po!==chantPos(r)||!r.po)o.po=po;
      save();regPut(r.key);for(const k in AUTO)delete AUTO[k];
      const r2=REG().find(x=>x.key===r.key);insertChant(t.rows,r2);if(t.status==='offen'||t.status==='Vorschlag')t.status='Entwurf';commit();drawRows(ev,t);pv();drawRegc();toast('«'+r.name+'» ist jetzt «'+ev.c+'» zugeordnet')})}
  document.querySelectorAll('[data-prev]').forEach(b=>b.onclick=()=>{S.prev=b.dataset.prev;render()});
  const og=$('#organ'); if(og) og.onchange=e=>{S.organ=e.target.checked;LS.set('sp.organ2',S.organ);pv()};
  const sa=$('#showalt'); if(sa) sa.onchange=e=>{S.alt=e.target.checked;LS.set('sp.showalt',S.alt);pv()};
  const sy=$('#showyt'); if(sy) sy.onchange=e=>{S.yt=e.target.checked;LS.set('sp.showyt',S.yt);pv()};
  const nv=$('#nver'); if(nv) nv.onchange=e=>{S.nver=e.target.checked;LS.set('sp.nv3',S.nver);pv()};
  $('#copy').onclick=async()=>{const tx=planText(ev,t);try{await navigator.clipboard.writeText(tx);toast('Liederplan kopiert')}catch(e){const ta=document.createElement('textarea');ta.value=tx;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('Liederplan kopiert')}catch(_){toast('Kopieren nicht möglich')}ta.remove()}};
  $('#pdf').onclick=()=>makePdf(ev,t,S.prev==='schola'&&canSchola());
  const pl=$('#play');if(pl)pl.onclick=()=>playOpen(ev.key);
  gaKnopf(ev);
}

/* --- Abgleich Vorschlag / tatsächlicher Plan --- */
const pkey=p=>norm(p).replace(/^lied /,'').replace(/^zum /,'').replace(/^zur /,'');
const sig=r=>r.k==='O'?(r.t&&!/^orgel/i.test(r.t)?'o:'+norm(r.t).slice(0,16):'orgel'):r.k==='G'?'g:'+norm(r.t).slice(0,18):((r.b||'SR')+' '+norm(r.n||r.t)).trim();
const show=r=>r?((rowNr(r)+' '+rowTitle(r)).trim()||'–'):'–';
function cmpRows(cur,prop){
  const a=cur.filter(r=>r.t||r.n||r.k==='O'), b=prop.filter(r=>r.t||r.n||r.k==='O'); const used=new Set(); const out=[]; let same=0;
  a.forEach(r=>{
    let j=b.findIndex((x,i)=>!used.has(i)&&pkey(x.p)===pkey(r.p));
    if(j<0) j=b.findIndex((x,i)=>!used.has(i)&&sig(x)===sig(r)&&sig(r)!=='orgel');
    if(j<0){out.push({p:r.p,a:r,b:null,st:'fehlt'});return}
    used.add(j); const ok=sig(b[j])===sig(r); if(ok)same++;
    out.push({p:r.p,a:r,b:b[j],st:ok?'gleich':'anders'});
  });
  b.forEach((x,i)=>{if(!used.has(i))out.push({p:x.p,a:null,b:x,st:'nur Vorschlag'})});
  return {same,total:a.length,out,score:a.length?same/a.length:0};
}
function abgCard(ev,t){
  const pp=ev.pid&&planById[ev.pid]; if(!pp||t.src==='vorschlag'||!t.rows.length) return '';
  const c=cmpRows(t.rows,ersRows(pp.r.map(rowFromArr)));
  const rows=c.out.filter(x=>x.st!=='gleich');
  return `<div class="card" style="margin-top:14px"><h3>Abgleich mit Vorschlag</h3>
   <p class="small">${c.same} von ${c.total} Positionen stimmen überein (${Math.round(c.score*100)} %). Vorschlag: <a href="https://drive.google.com/file/d/${pp.id}/view" target="_blank" rel="noopener">${esc(planLabel(pp))}</a></p>
   ${rows.length?`<div class="tw"><table><thead><tr><th>Position</th><th>Dein Plan</th><th>Vorschlag</th></tr></thead><tbody>${rows.map(x=>`<tr><td class="small">${esc(x.p)}</td><td class="small">${x.a?esc(show(x.a)):'<span class="muted">–</span>'}</td><td class="small">${x.b?esc(show(x.b)):'<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="small">Keine Abweichungen.</p>'}</div>`;
}
function abgData(){
  return EV.filter(e=>e.kj==='2025/26'&&e.pid).map(e=>{
    const t=getTermin(e); if(t.src==='vorschlag'||!t.rows.length) return null;
    const c=cmpRows(t.rows,ersRows(planById[e.pid].r.map(rowFromArr))); return {e,c,t};
  }).filter(Boolean);
}
function viewAbg(){
  const l=abgData(); const tot=l.reduce((s,x)=>s+x.c.total,0), same=l.reduce((s,x)=>s+x.c.same,0);
  const open=EV.filter(e=>e.kj==='2025/26'&&e.pid&&getTermin(e).src==='vorschlag'&&e.d>=new Date().toISOString().slice(0,10)).length;
  return `<div class="card"><h2>Abgleich Kirchenjahr 2025/26</h2>
   <p class="small">Der Vorschlag wurde nur aus Plänen vor dem 30.11.2025 gebildet (Vorjahr bevorzugt, Männerschola, Standard-Variante). Verglichen wird mit dem tatsächlichen Plan: bei vergangenen Terminen aus dem Archiv (Zuordnung über Datum bzw. Änderungsdatum der Datei, deshalb nur ein Teil der Termine), bei den kommenden Wochen mit dem Plan, den du im Reiter «Termin» erfasst.</p>
   <p><b>${l.length}</b> Termine verglichen · <b>${tot?Math.round(same/tot*100):0} %</b> der Positionen identisch (${same} von ${tot}) · ${open} kommende Termine noch ohne eigenen Plan</p></div>
   <div class="tw" style="margin-top:14px"><table><thead><tr><th>Datum</th><th>Fest</th><th class="num">Treffer</th><th class="num">Positionen</th><th></th></tr></thead><tbody id="abgb">
   ${l.sort((a,b)=>a.e.d.localeCompare(b.e.d)).map(x=>`<tr class="row-ev" tabindex="0" data-key="${esc(x.e.key)}" style="--lc:${lcolor(x.e)}"><td class="num">${fmtD(x.e.d)}</td><td><span class="sw"></span>${esc(x.e.n)}</td><td class="num">${Math.round(x.c.score*100)} %</td><td class="num">${x.c.same} / ${x.c.total}</td><td class="small muted">${x.t.src==='archiv'?'Archiv':'erfasst'}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">Noch keine vergleichbaren Termine.</td></tr>'}
   </tbody></table></div>`;
}
function bindAbg(){const open=el=>{const tr=el.closest('tr.row-ev');if(tr){S.sel=tr.dataset.key;S.tab='termin';render();scrollTo(0,0)}};
  const tb=$('#abgb');tb.onclick=e=>open(e.target);tb.onkeydown=e=>{if(e.key==='Enter')open(e.target)}}

/* --- PDF --- */
function lat(s){return String(s==null?'':s).normalize('NFC').replace(/[‘’´`]/g,"'").replace(/[“”„]/g,'"').replace(/[–—]/g,'-').replace(/[^\u0000-ÿ]/g,c=>{const b=c.normalize('NFD').replace(/[̀-ͯ]/g,'');return /^[\u0000-ÿ]*$/.test(b)?b:'?'})}
async function makePdf(ev,t,intern){
  if(!window.jspdf){toast('PDF-Bibliothek nicht geladen');return}
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  const W=210,M=18; let y=24;
  const reg=intern?REG():[];
  const pageBreak=n=>{if(y+n>280){doc.addPage();y=22}};
  if(intern){doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(168,50,45);doc.text('INTERN - SCHOLAPLAN',M,y-8);}
  doc.setTextColor(20);doc.setFont('times','bold');doc.setFontSize(20);doc.text(lat(ev.n),M,y);y+=8;
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(90);
  doc.text(lat(`${wdOf(ev.d)}, ${fmtD(ev.d)}${t.sch&&t.sch!=='keine'?'   |   Schola: '+t.sch:''}`),M,y);y+=6;
  doc.setDrawColor(180);doc.line(M,y,W-M,y);y+=9;
  const rows=t.rows.filter(r=>r.t||r.n||r.k==='O');
  rows.forEach(r=>{
    const title=lat(rowTitle(r)); const nr=lat(rowNr(r));
    const lines=doc.setFont('times','normal').setFontSize(12).splitTextToSize(title,W-M-M-62);
    const c=intern&&(isChant(r)||r.k==='C')?lookupChant(r,reg):null;
    const extra=[];
    if(intern&&(isChant(r)||r.k==='C')){ if(c&&c.cn)linksOrOld(c.cn,r.p).l.forEach((x,i,a)=>extra.push([lnkName(a,i,'Choral'),x.u]));if(c&&showNt()&&ntUrl(c.name,c,r.p).includes('#drive='))extra.push(['Notator',ntUrl(c.name,c,r.p)]); if(c&&c.yt&&showYt())parseLinks(c.yt).forEach(x=>extra.push([x.l||'YouTube',x.u])); if(showOrgan()&&canOrgan()&&c&&c.on)linksOrOld(c.on,r.p).l.forEach((x,i,a)=>extra.push([x.l||'Orgel',x.u]));}
    /* allgemeiner Hinweis: seit Build 125 auch im öffentlichen Liederplan */
    doc.setFont('helvetica','italic');doc.setFontSize(9);const hl=r.h?doc.splitTextToSize(lat(r.h),W-M-M-62):[];
    const orgn=intern&&showOrgan()&&canOrgan()&&r.o;
    /* Position: bei Bedarf auf bis zu 2 Zeilen umbrechen (Spalte 36 mm), Nummer: Schrift verkleinern, bis sie in die Spalte (23 mm) passt */
    const ptxt=lat(r.p).toUpperCase();let pfs=8;doc.setFont('helvetica','bold');doc.setFontSize(pfs);
    while(pfs>6.5&&doc.getTextWidth(ptxt)>36){pfs-=.25;doc.setFontSize(pfs)}
    const plines=doc.splitTextToSize(ptxt,36).slice(0,2);
    let nfs=11;doc.setFontSize(nfs);while(nfs>6&&doc.getTextWidth(nr)>23){nfs-=.5;doc.setFontSize(nfs)}
    pageBreak(Math.max(lines.length*5.2,plines.length*3.4)+(orgn?5:0)+(hl.length*4.5)+6);
    doc.setFont('helvetica','bold');doc.setFontSize(pfs);doc.setTextColor(100);doc.text(plines,M,y,{lineHeightFactor:1.25});
    doc.setFont('helvetica','bold');doc.setFontSize(nfs);doc.setTextColor(20);doc.text(nr,M+38,y);
    doc.setFont('times','normal');doc.setFontSize(12);doc.text(lines,M+62,y);
    y+=Math.max(lines.length*5.2,(plines.length-1)*3.6+3.2);
    if(extra.length){let x=M+62;doc.setFont('helvetica','normal');doc.setFontSize(9);
      extra.forEach(([l,u])=>{doc.setTextColor(28,60,156);doc.textWithLink(l,x,y,{url:u});x+=doc.getTextWidth(l)+6});y+=4.5;}
    if(intern&&r.k==='G'&&!c){doc.setFont('helvetica','italic');doc.setFontSize(9);doc.setTextColor(168,50,45);doc.text('nicht im Register',M+62,y);y+=4.5}
    if(hl.length){doc.setFont('helvetica','italic');doc.setFontSize(9);doc.setTextColor(90);doc.text(hl,M+62,y);y+=4.5*hl.length}
    if(orgn){doc.setFont('helvetica','italic');doc.setFontSize(9);doc.setTextColor(106,63,158);doc.text(lat('Orgel: '+r.o),M+62,y);y+=4.5}
    y+=2.2;
  });
  const name=lat(`${intern?'Scholaplan':'Liederplan'} ${ev.d} ${ev.n}`).replace(/[^\w\- .]+/g,'').replace(/\s+/g,'_')+'.pdf';
  const buf=doc.output('arraybuffer');
  try{doc.save(name);toast('PDF gespeichert')}catch(e){toast('PDF konnte nicht gespeichert werden')}
}

