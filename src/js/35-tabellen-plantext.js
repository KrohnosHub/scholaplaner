/* ---------- Tabellen: Sortieren + Filtern je Spalte ---------- */
const numKey=v=>{const m=String(v??'').match(/\d+/);return m?parseInt(m[0],10):1e9};
function tblApply(rows,get,cols,st,fl){
  let l=rows.filter(r=>{const v=get(r);return cols.every((c,i)=>{const f=fl[i];if(!f)return true;const x=String(v[i]??'');if(f==='(leer)')return !x.trim();if(f==='(vorhanden)')return !!x.trim();return norm(x).includes(norm(f))})});
  if(st.c>=0){const c=st.c,num=cols[c].num;l=l.map(r=>[r,get(r)[c]]).sort((a,b)=>{let x=a[1],y=b[1];
    if(num){const d=numKey(x)-numKey(y);if(d)return d*st.d}
    return String(x??'').localeCompare(String(y??''),'de',{numeric:true})*st.d}).map(z=>z[0])}
  return l;
}
function tblVals(rows,get,cols){return cols.map((c,i)=>{if(c.nofilter||c.nodl)return null;const set=new Set();rows.forEach(r=>{const x=String(get(r)[i]??'').trim();if(x&&x.length<=60)set.add(x)});const a=[...set].sort((x,y)=>x.localeCompare(y,'de',{numeric:true}));return c.link?['(vorhanden)','(leer)']:a})}
function tblHead(cols,st,fl,pre,vals){
  tfHide();TFV[pre||'t']=vals||[]; /* Auswahlliste: 36-filterliste.js */
  return '<tr>'+cols.map((c,i)=>c.nosort?`<th>${c.l}</th>`:`<th class="sortable" data-c="${i}" role="button" tabindex="0" title="Sortieren">${c.l}<span class="ar">${st.c===i?(st.d>0?' ▲':' ▼'):''}</span></th>`).join('')+'</tr>'
   +'<tr class="fr">'+cols.map((c,i)=>{if(c.nofilter)return '<th></th>';const n=(vals&&vals[i]||[]).length;
     return `<th><input class="cf${n?' dd':''}" data-c="${i}" data-p="${pre||'t'}" type="search" autocomplete="off"${n?' role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="tfbox"':''}${tfNoKb(n)?' inputmode="none"':''} placeholder="${n?'wählen':'tippen'}" value="${esc(fl[i]||'')}" aria-label="Filter ${esc(c.l)}"></th>`}).join('')+'</tr>';
}
function tblBind(root,st,fl,redraw,rehead){
  root.onclick=e=>{const th=e.target.closest('th.sortable');if(!th)return;const c=+th.dataset.c;if(st.c===c)st.d=-st.d;else{st.c=c;st.d=1}rehead();redraw()};
  root.onkeydown=e=>{if(e.key==='Enter'){const th=e.target.closest('th.sortable');if(th)th.click()}};
  root.oninput=e=>{const i=e.target.closest('.cf');if(!i)return;fl[+i.dataset.c]=i.value;redraw()};
}
const isChant=r=>r.k==='G'||(r.b==='SR'&&/^\d+/.test(r.n||'')&&parseInt(r.n,10)>=410&&parseInt(r.n,10)<=500);
/* Build 134: führt die Zeile auf einen gelöschten Eintrag mit Ersatz (33-ersatz.js), gilt der Ersatz */
function lookupChant(row,reg){
  const x=ersExakt(row,reg);if(x)return x.zu;
  const c=lookupRoh(row,reg);return c&&c.hide&&c.ers?ersZiel(c,reg)||c:c}
function lookupRoh(row,reg){
  const t=norm(row.t); if(!t&&!row.n) return null;
  const hit=(n)=>{const m=norm(n);return m&&(m===t||(t.length>=8&&m.startsWith(t.slice(0,Math.min(t.length,24))))||(m.length>=8&&t.startsWith(m.slice(0,24))))};
  const byTitle=()=>t?(reg.find(r=>!r.hide&&(hit(r.name)||hit(r.orig)))||reg.find(r=>hit(r.name)||hit(r.orig))||null):null;
  /* Schola-Zeile: der Titel ist massgebend (eine alte Nr. aus einer früheren Lied-Zeile darf nicht auf ein anderes Stück zeigen) */
  if(row.k==='G'){
    /* 0. Build 130: gibt es den Titel mit Art («… (Graduale)», «… (Communio)»), entscheidet die Art im Titel der Zeile, sonst ihre Position.
       Ein Eintrag, der genau so heisst wie die Zeile, hat Vorrang («Propter veritatem» neben «Propter veritátem (Allelúia …)»). */
    if(t&&!reg.some(r=>!r.hide&&norm(r.name)===t)){const w=wordsOf(row.t).join(' '),g=reg.filter(r=>!r.hide&&artTag(r.name)&&wordsOf(r.name).join(' ')===w);
      if(g.length){const rt=artTag(row.t),a=rt?[rt]:posArts(row.p),m=g.filter(r=>a.includes(artTag(r.name)));if(m.length===1)return m[0]}}
    /* 1. exakter Titel  2. Eintrag mit der eingetragenen SR-Nr., sofern der Titel dazu passt  3. Titel-Präfix (z.B. «Ave Maria» ⊂ «Ave Maria, gratia plena» darf nicht den kürzeren Eintrag nehmen, wenn die Nr. einen anderen bestimmt) */
    const ex=t?(reg.find(r=>!r.hide&&(norm(r.name)===t||norm(r.orig)===t))||reg.find(r=>norm(r.name)===t||norm(r.orig)===t)):null;
    if(ex) return ex;
    if(row.b==='SR'&&row.n){const nx=reg.find(r=>!r.hide&&r.nr==='SR '+row.n)||reg.find(r=>r.nr==='SR '+row.n);if(nx&&(!t||hit(nx.name)||hit(nx.orig))) return nx}
    const x=byTitle();if(x)return x
  }
  /* Build 75: Die SR-Nr. gilt nur, wenn der Titel dazu passt; sonst hat ein Eintrag mit passendem Titel Vorrang
     (SR 432 «Conditor alme siderum» zeigte sonst bei «Vox clara» ohne eigene Nr. die Noten von Conditor alme). */
  if(row.b==='SR'&&row.n){const x=reg.find(r=>!r.hide&&r.nr==='SR '+row.n)||reg.find(r=>r.nr==='SR '+row.n);
    if(x&&(!t||hit(x.name)||hit(x.orig))) return x;
    const y=byTitle();if(y) return y;
    if(x) return x}
  return byTitle();
}

/* ---------- Plan-Text ---------- */
/* Orgel (O) / Stille (OS) / Entfällt (OX): alle als Zeile der Art «O»; Unterart aus dem Titel */
const okind=r=>r.k!=='O'?r.k:(/^stille/i.test(r.t||'')?'OS':/^[–-]$|^(kein|entfällt)/i.test((r.t||'').trim())?'OX':'O');
function rowNr(r){
  if(r.k==='O') return '';
  const bk=r.b&&r.b!=='SR'?r.b+' ':'';
  return (bk+(r.n||'')+(r.v?', '+r.v:'')).trim();
}
function rowTitle(r){
  if(r.k==='O') return r.t||'Orgel';
  if(r.k==='G') return (r.t||'')+(r.t?' (Schola)':'');
  if(r.k==='C') return (r.t||'')+(r.t?' (Chor)':'');
  return r.t||'';
}
function planText(ev,t){
  const lines=[`${ev.n}`,`${wdOf(ev.d)}, ${fmtD(ev.d)}`,''];
  t.rows.forEach(r=>{const n=rowNr(r);lines.push(`${r.p}: ${n?n+'  ':''}${rowTitle(r)}`.trim()+(r.h?` (${r.h})`:''))});
  return lines.join('\n');
}

/* ---------- Ansichten ---------- */
const TABS=[['kj','Kirchenjahr'],['termin','Termin'],['ges','Gesänge (Schola / Chor)'],['lb','Liederbuch'],['verw','Verwaltung']];
function renderTabs(){
  $('#tabs').innerHTML=TABS.map(([k,l])=>`<button role="tab" data-tab="${k}" aria-selected="${S.tab===k}">${l}</button>`).join('');
}
function render(){
  renderTabs();
  const v=$('#view');v.onclick=null;
  if(S.tab==='kj') v.innerHTML=viewKJ(), bindKJ();
  else if(S.tab==='termin') v.innerHTML=viewTermin(), bindTermin();
  else if(S.tab==='ges') v.innerHTML=viewGes(), bindGes();
  else if(S.tab==='lb') v.innerHTML=viewLB(), bindLB();
  else v.innerHTML=viewVerw(), bindVerw();
  simBar();
}

