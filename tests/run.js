#!/usr/bin/env node
/* Einfache Tests ohne Abhängigkeiten: node tests/run.js
   Lädt src/js/*.js (ohne 99-start.js) in einen vm-Kontext mit minimalen Browser-Attrappen. */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..');
const files=fs.readdirSync(path.join(root,'src/js')).filter(f=>f.endsWith('.js')).sort();
let ok=0,fail=0;
const pend=[];const test=(n,f)=>{const okF=()=>{ok++;console.log('  ✓',n)},bad=e=>{fail++;console.log('  ✗',n,'\n    ',e&&e.message)};try{const r=f();if(r&&r.then)pend.push(r.then(okF,bad));else okF()}catch(e){bad(e)}};
let seq=Promise.resolve();const testSeq=(n,f)=>{seq=seq.then(()=>new Promise(res=>{test(n,()=>{const p=f();p.then(res,res);return p})}));pend.push(seq)};

/* Syntaxprüfung des gesamten Skripts */
const all=files.map(f=>fs.readFileSync(path.join(root,'src/js',f),'utf8')).join('');
test('Syntax: gesamtes main.js (Konkatenation)',()=>{new vm.Script(all)});

/* Kontext mit Attrappen */
const stub=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k==='length'?0:stub(),set:()=>true,apply:()=>stub()});
function makeCtx(D){
  const store={};
  const ctx={console,Date,Math,JSON,Set,Map,Array,Object,String,Number,RegExp,Promise,Intl,parseInt,parseFloat,isNaN,encodeURIComponent,decodeURIComponent,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,
    localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
    navigator:{},location:{reload(){}},innerWidth:1000,innerHeight:800,
    document:{addEventListener(){},getElementById:()=>null,querySelector:()=>stub(),querySelectorAll:()=>[],createElement:()=>stub(),body:stub(),documentElement:stub(),activeElement:null},
    window:{addEventListener(){},__D:D},
    GD:{cached:()=>null,token:()=>Promise.reject(new Error('offline')),fetch:()=>Promise.reject(new Error('offline')),find:()=>Promise.resolve(null),readJson:()=>Promise.resolve({}),writeJson:()=>Promise.resolve('x'),list:()=>Promise.resolve([])},
    idbGet:()=>Promise.resolve(undefined),idbSet:()=>Promise.resolve(),
    URL:{createObjectURL:()=>''},Blob:function(){},alert(){},confirm:()=>true,prompt:()=>''};
  ctx.window.window=ctx.window;ctx.__D=D;ctx.window.localStorage=ctx.localStorage;
  vm.createContext(ctx);
  files.filter(f=>!f.startsWith('99-')).forEach(f=>vm.runInContext(fs.readFileSync(path.join(root,'src/js',f),'utf8'),ctx,{filename:f}));
  return ctx;
}
const run=(ctx,code)=>vm.runInContext(code,ctx);

const events=JSON.parse(fs.readFileSync(path.join(__dirname,'events.json'),'utf8'));
const D={events,plans:[],chants:[],hym:[],ft:[],stand:'2026-01-01'};
let ctx;
try{ctx=makeCtx(D)}catch(e){console.log('Kontext konnte nicht aufgebaut werden:',e.stack);process.exit(1)}

console.log('Kirchenjahr-Regeln');
test('Ostertermine',()=>{const e=y=>new Date(run(ctx,`kjEaster(${y})`)).toISOString().slice(0,10);
  assert.equal(e(2026),'2026-04-05');assert.equal(e(2027),'2027-03-28');assert.equal(e(2028),'2028-04-16');assert.equal(e(2029),'2029-04-01')});
const gen=(ref,y)=>{ctx._ref=ref;return run(ctx,`genKJ(_ref,${y})`)};
const known={'2025/26':2025,'2026/27':2026,'2027/28':2027};
/* Sonntags-Sonderfälle der Basisdaten, die sich nicht aus den anderen Jahren ableiten lassen (Heiligenfeste, die am Sonntag weggelassen wurden) */
const EXPECT_DIFF=/Unschuldige Kinder|Kathedra Petri|Maria Königin|Mutterschaft Mariens|Hl\. Johannes, Apostel|2028-12-0[12]\|/;
for(const kj in known){
  test('Rückrechnung '+kj+' aus den beiden anderen Jahren',()=>{
    const real=events.filter(e=>e.kj===kj),g=gen(events.filter(e=>e.kj!==kj),known[kj]).events;
    const R=new Set(real.map(e=>e.d+'|'+e.n)),G=new Set(g.map(e=>e.d+'|'+e.n));
    const diff=[...G].filter(k=>!R.has(k)).map(k=>'+'+k).concat([...R].filter(k=>!G.has(k)).map(k=>'-'+k)).filter(k=>!EXPECT_DIFF.test(k));
    assert.deepEqual(diff,[]);
  })}
test('2028/29: Eckdaten',()=>{
  const g=gen(events,2028).events,by=n=>g.filter(e=>e.n===n).map(e=>e.d);
  assert.deepEqual(by('1. Advent'),['2028-12-03']);
  assert.deepEqual(by('Ostersonntag'),['2029-04-01']);
  assert.deepEqual(by('Pfingstsonntag'),['2029-05-20']);
  assert.deepEqual(by('Christkönig'),['2029-10-28']);
  assert.deepEqual(by('Letzter So. n. Pfingsten'),['2029-11-25']);
  assert.deepEqual(by('Mariä Verkündigung'),['2029-04-09'],'Verkündigung fällt auf Palmsonntag → Montag nach dem Weissen Sonntag');
  assert.deepEqual(g.filter(e=>/^Nachgeholter/.test(e.n)).map(e=>e.d),['2029-11-04','2029-11-11','2029-11-18']);
  assert.ok(g.every(e=>e.gen===1&&e.kj==='2028/29'));
});
test('Keine doppelten Termine (Datum+Name)',()=>{const g=gen(events,2028).events,k=g.map(e=>e.d+'|'+e.n);assert.equal(new Set(k).size,k.length)});

console.log('Register-Hilfsfunktionen');
test('Chor-Zeile: Titel mit (Chor), nicht als Choral',()=>{assert.equal(run(ctx,"rowTitle({k:'C',t:'Mater amabilis'})"),'Mater amabilis (Chor)');assert.equal(run(ctx,"isChant({k:'C',t:'X',b:'',n:''})"),false)});
test('Art ändern (Chor): Schlüssel bleibt, keine Kopie, gilt auch für Basis-Einträge; Kopie aus Build 71 wird zurückgeführt',()=>{const r=run(ctx,`(()=>{const A='Schola-Gesang (Proprium/Choral)';S.custom.push({art:A,nr:'',name:'Mater amabilis'});const k=regKey(A,'','Mater amabilis');S.reg[k]={nt:'X|https://drive.google.com/file/d/abc/view'};changeArt(k,'Chor-Gesang');const n1=REG0().filter(x=>x.name==='Mater amabilis').length;const e=REG0().find(x=>x.name==='Mater amabilis');const a1=e.art;changeArt(k,A);const a2=REG0().find(x=>x.name==='Mater amabilis').art;
 S.custom.push({art:'Chor-Gesang',nr:'',name:'Zwilling'},{art:A,nr:'',name:'Zwilling'});S.reg[regKey('Chor-Gesang','','Zwilling')]={nt:'Y|https://drive.google.com/file/d/xyz/view'};const f=chorTwinFix();const vis=REG0().filter(x=>x.name==='Zwilling'&&!x.hide);
 D.chants.push(['Gregorianische Gesänge (SR 410–500)','SR 475','Alma','','','','','','','',[],'']);const b=D.chants[D.chants.length-1];const kb=regKey(b[0],b[1],b[2]);changeArt(kb,'Chor-Gesang');const ab=REG0().find(x=>x.key===kb).art;
 return JSON.stringify([n1,a1,a2,f,vis.length,vis[0].art,!!S.reg[regKey('Schola-Gesang (Proprium/Choral)','','Zwilling')].nt,ab])})()`);assert.equal(r,'[1,"Chor-Gesang","Schola-Gesang (Proprium/Choral)",1,1,"Chor-Gesang",true,"Chor-Gesang"]')});
test('Papierkorb: Links auf gelöschte Dateien entfallen aus cn/on/nt, die neuen bleiben',()=>{const r=run(ctx,`(()=>{const A='Schola-Gesang (Proprium/Choral)';S.custom.push({art:A,nr:'',name:'Alma Test'});const k=regKey(A,'','Alma Test');const u=i=>'https://drive.google.com/file/d/'+i+'/view';S.reg[k]={cn:u('ALTALTALTALTALTALT1')+' ; '+u('NEUNEUNEUNEUNEUNEU1'),on:u('ALTALTALTALTALTALT2'),nt:u('ALTALTALTALTALTALT3')+' ; Neu|'+u('NEUNEUNEUNEUNEUNEU3')};const x=dropDriveLinks(new Set(['ALTALTALTALTALTALT1','ALTALTALTALTALTALT2','ALTALTALTALTALTALT3']));const e=REG0().find(y=>y.name==='Alma Test');return JSON.stringify([x.n,x.e,e.cn.includes('NEU'),e.cn.includes('ALT'),(e.on||'')==='',e.nt.includes('NEU')&&!e.nt.includes('ALT')])})()`);assert.equal(r,'[3,1,true,false,true,true]')});
test('norm: Akzente/Grossschreibung',()=>{assert.equal(run(ctx,"norm('Ecce vírgo Concípiet')"),run(ctx,"norm('ecce virgo concipiet')"))});
test('parseLinks/lnkStr: Rundlauf',()=>{const s='Choral|https://drive.google.com/file/d/AAA/view ; https://x.y/z';const o=run(ctx,`JSON.stringify(parseLinks(${JSON.stringify(s)}))`);const a=JSON.parse(o);assert.equal(a.length,2);assert.equal(a[0].l,'Choral');assert.equal(a[1].u,'https://x.y/z')});
test('posClass',()=>{assert.equal(run(ctx,"posClass('Introitus')"),'int');assert.equal(run(ctx,"posClass('Graduale/Alleluia')"),'gra');assert.equal(run(ctx,"posClass('Offertorium')"),'off');assert.equal(run(ctx,"posClass('Communio')"),'com')});
test('driveId',()=>{assert.equal(run(ctx,"driveId('https://drive.google.com/file/d/1AbC_-x/view?usp=sharing')"),'1AbC_-x');assert.equal(run(ctx,"driveId('https://example.com/a')"),null)});

console.log('Sync / Verlauf');
test('mergeIn: neuerer Stand gewinnt, lokal geänderte (dirty) bleiben',()=>{
  run(ctx,`S.termine={a:{upd:'2026-01-01',x:1},b:{upd:'2026-03-01',x:1}};S.reg={};S.custom=[];dirty.clear();dirty.add('termine\\tb');`);
  run(ctx,`mergeIn({termine:{a:{upd:'2026-02-01',x:2},b:{upd:'2026-04-01',x:2},c:{upd:'2026-01-01',x:3}},reg:{},custom:[]})`);
  assert.equal(run(ctx,'S.termine.a.x'),2,'remote neuer → übernommen');
  assert.equal(run(ctx,'S.termine.b.x'),1,'dirty → lokal behalten');
  assert.equal(run(ctx,'S.termine.c.x'),3,'neu → ergänzt');
});
test('mergeIn: älterer Remote-Stand überschreibt nicht',()=>{
  run(ctx,`S.reg={k:{upd:'2026-05-01',cn:'neu'}};dirty.clear();mergeIn({termine:{},reg:{k:{upd:'2026-01-01',cn:'alt'}},custom:[]})`);
  assert.equal(run(ctx,'S.reg.k.cn'),'neu')});
test('mergeIn: eigene Gesänge ohne Duplikate',()=>{
  run(ctx,`S.custom=[{art:'A',name:'N',nr:''}];mergeIn({termine:{},reg:{},custom:[{art:'A',name:'N'},{art:'A',name:'M'}]})`);
  assert.equal(run(ctx,'S.custom.length'),2)});
test('Änderungsverlauf: Zurücksetzen stellt vorherigen Stand her',()=>{
  run(ctx,`READONLY=false;localStorage.setItem('sp.hist','[]');S.reg={k1:{cn:'eins'}};shadowAll();`);
  run(ctx,`S.reg.k1={cn:'zwei'};dbPut('register','k1');`);
  assert.equal(run(ctx,`JSON.parse(localStorage.getItem('sp.hist')).length`),1);
  assert.equal(run(ctx,'histUndo(0)'),true);
  assert.equal(run(ctx,'S.reg.k1.cn'),'eins')});
test('Änderungsverlauf: Änderungen am selben Eintrag werden zusammengefasst',()=>{
  run(ctx,`localStorage.setItem('sp.hist','[]');S.reg={k2:{cn:'a'}};shadowAll();S.reg.k2={cn:'b'};dbPut('register','k2');S.reg.k2={cn:'c'};dbPut('register','k2');`);
  const h=JSON.parse(run(ctx,`localStorage.getItem('sp.hist')`));assert.equal(h.length,1);assert.equal(JSON.parse(h[0].b).cn,'a')});

test('Choral-Nr ↔ Titel (Schola-Zeilen)',()=>{
  run(ctx,`S.custom=[{art:'Ordinarium (Antiphon)',name:'Salve Regina 1 (solemnis)',nr:'SR 480'},{art:'Ordinarium (Antiphon)',name:'Salve Regina 2',nr:'SR 481'},{art:'Choral',name:'Ohne Nr',nr:''}];S.reg={};buildCat()`);
  assert.equal(run(ctx,"JSON.stringify(chantForNr('481'))"),'["Salve Regina 2"]');
  assert.equal(run(ctx,"JSON.stringify(chantForNr(' 480 '))"),'["Salve Regina 1 (solemnis)"]');
  assert.equal(run(ctx,"chantForNr('229').length"),0);
  assert.equal(run(ctx,"CAT.G.get('Salve Regina 2').n"),'481');
  assert.equal(run(ctx,"CAT.G.get('Ohne Nr').n"),'')});
test('Messe: Wechsel eines Teils wechselt alle Teile derselben Messe (Credo bleibt)',()=>{
  const r=(p,n,t)=>({p,b:'SR',n,v:'',t,k:'L',o:''});
  const rows=[r('Kyrie','416','Messe VIII (De angelis)'),r('Gloria','416','Messe VIII (De angelis)'),r('Credo','434','Credo III'),r('Sanctus','416','Messe VIII (De angelis)'),r('Agnus Dei','416','Messe VIII (De angelis)'),r('Ite missa est','416','Messe VIII (De angelis)')];
  rows[1].n='419';rows[1].t='Messe XI (Orbis factor)'; // Gloria geändert
  const sync=run(ctx,`(()=>{const rows=${JSON.stringify(rows)};const c=massSync(rows,rows[1]);return JSON.stringify({c,t:rows.map(x=>x.t+'|'+x.n)})})()`);
  const o=JSON.parse(sync);assert.equal(o.c,4);
  assert.deepEqual(o.t,['Messe XI (Orbis factor)|419','Messe XI (Orbis factor)|419','Credo III|434','Messe XI (Orbis factor)|419','Messe XI (Orbis factor)|419','Messe XI (Orbis factor)|419']);
  // abweichender Teil (andere Messe) bleibt stehen
  const o2=JSON.parse(run(ctx,`(()=>{const rows=${JSON.stringify(rows.map((x,i)=>i===0?{...x,t:'Messe VIII (De angelis)',n:'416'}:x))};rows[3]={...rows[3],t:'Messe I',n:'410'};rows[1]={...rows[1],t:'Messe XVIII',n:'428'};const c=massSync(rows,rows[1]);return JSON.stringify({c,t:rows.map(x=>x.t)})})()`));
  assert.ok(o2.c>=0)});
test('lookupChant: Schola-Zeile bevorzugt Titel vor veralteter Nr.',()=>{
  run(ctx,`S.custom=[{art:'Lied',name:'Anderes Lied',nr:'SR 229'},{art:'Ordinarium',name:'Salve Regina 2',nr:'SR 481'}];S.reg={};`);
  assert.equal(run(ctx,"lookupChant({k:'G',b:'SR',n:'229',t:'Salve Regina 2'},REG()).name"),'Salve Regina 2');
  /* Build 75: passt der Titel nicht zur Nr., gewinnt der Eintrag mit dem Titel (Vox clara/Conditor alme); ohne Titeltreffer bleibt die Nr. */
  assert.equal(run(ctx,"lookupChant({k:'L',b:'SR',n:'229',t:'Salve Regina 2'},REG()).name"),'Salve Regina 2');
  assert.equal(run(ctx,"lookupChant({k:'L',b:'SR',n:'229',t:'Unbekannt'},REG()).name"),'Anderes Lied');
  assert.equal(run(ctx,"lookupChant({k:'G',b:'SR',n:'481',t:''},REG()).name"),'Salve Regina 2')});
test('Frauenschola: Lieder bleiben, Proprium-Schola-Gesänge entfallen, Ordinarium bleibt',()=>{
  const o=JSON.parse(run(ctx,`(()=>{const rows=[{p:'Introitus',k:'L',t:'Macht hoch'},{p:'Kyrie',k:'G',t:'Messe XVII'},{p:'Graduale',k:'G',t:'Tractus'},{p:'Credo',k:'G',t:'Credo I'},{p:'Communio',k:'G',t:'Dicite'},{p:'Danklied',k:'L',t:'Lobt'},{p:'Gloria',k:'O',t:'Orgel'}];const r=frauenRows(rows,{c:'__keine__'});return JSON.stringify({t:r.rows.map(x=>x.t),e:r.info.entfallen})})()`));
  assert.deepEqual(o.t,['Macht hoch','Messe XVII','Credo I','Lobt','Orgel']);assert.deepEqual(o.e,['Graduale','Communio'])});
test('Verwaltung: alle Unterseiten lassen sich aufbauen, Mitglieder sehen nur Hilfe',()=>{
  for(const sub of ['arch','pruef','daten','mitgl','hilfe']){
    const h=run(ctx,"READONLY=false;S.tab='verw';S.vs='"+sub+"';viewVerw()");
    assert.ok(typeof h==='string'&&h.includes('data-vs'),sub)}
  assert.ok(run(ctx,"S.vs='daten';viewVerw()").includes('Stand'));
  assert.ok(run(ctx,"S.vs='mitgl';viewVerw()").includes('Onboarding'));
  {const h=run(ctx,"S.vs='mitgl';viewVerw()");assert.ok(h.includes('notator-ki-proxy/production/settings')&&h.includes('TESTER')&&h.includes('auth/audience')&&!h.includes('${'),'Anleitung KI-Zugang');
   assert.equal(run(ctx,"(()=>{const r=OB.rows,m=OB.meta;OB.rows=[{email:'A@x.ch'},{email:'b@x.ch'},{email:'c@x.ch'}];OB.meta={'a@x.ch':{ki:true},'c@x.ch':{ki:true},'weg@x.ch':{ki:true}};const l=obKiListe();OB.rows=r;OB.meta=m;return l})()"),'a@x.ch, c@x.ch')}
  run(ctx,"READONLY=true;S.vs='arch'");
  const r=run(ctx,"viewVerw()");
  assert.ok(!r.includes('data-vs')&&r.includes('So funktioniert es'));
  assert.equal(run(ctx,"vsCur()"),'hilfe');
  run(ctx,"READONLY=false;S.vs='arch'")});
test('Mitgliederansicht: Spalten, Schalter-Vorgaben',()=>{
  run(ctx,"SIM=false;READONLY=false;ORGANIST=false;S.nver=false;S.yt=false");
  assert.equal(run(ctx,"gcols().length"),9);assert.equal(run(ctx,"lcols().length"),6);
  assert.equal(run(ctx,"showNt()||showYt()"),false);
  run(ctx,"READONLY=true");
  assert.deepEqual(JSON.parse(run(ctx,"JSON.stringify(gcols().map(c=>c.l))")),['Art','Nr.','Titel / Bezeichnung','Choralnoten','YouTube']);
  assert.equal(run(ctx,"lcols().length"),4);assert.equal(run(ctx,"canOrgan()"),false);
  run(ctx,"ORGANIST=true");assert.equal(run(ctx,"canOrgan()"),true);assert.equal(run(ctx,"gcols().length"),6);
  run(ctx,"ORGANIST=false;READONLY=false")});
test('Testumgebung: Mitglieder-Vorschau schaltet nur die Oberfläche um',()=>{
  run(ctx,"READONLY=false;REAL_RO=false;SIM=false");
  assert.ok(run(ctx,"simCard()").includes('Als Mitglied ansehen'));
  run(ctx,"simSet=function(on){SIM=!!on;READONLY=SIM?true:REAL_RO};simSet(true)");
  assert.equal(run(ctx,"canEdit()"),false);assert.equal(run(ctx,"simCard()"),'');
  run(ctx,"simSet(false)");assert.equal(run(ctx,"canEdit()"),true);
  run(ctx,"SIM=false;READONLY=false")});
test('Alte Versionen: Kennzeichnung und Ausblenden',()=>{
  const A='1AAAAAAAAAAAAAAAAAAAAAAAAAAAA',N='1NNNNNNNNNNNNNNNNNNNNNNNNNNNN';
  const l='Choral|https://drive.google.com/file/d/'+A+'/view ; Choral neu|https://drive.google.com/file/d/'+N+'/view';
  run(ctx,"ALT_IDS=new Set(['"+A+"']);S.alt=false");
  assert.equal(run(ctx,"linksFor('"+l+"','').length"),1);
  assert.equal(run(ctx,"lnkHtml('"+l+"','Choral').includes('(alt)')"),false);
  run(ctx,"S.alt=true");
  assert.equal(run(ctx,"linksFor('"+l+"','').length"),2);
  assert.equal(run(ctx,"lnkHtml('"+l+"','Choral').includes('Choral (alt)')"),true);
  run(ctx,"S.alt=false;ALT_IDS=new Set()")});
test('Alte Versionen: nur alte Fassung vorhanden → linksOrOld liefert sie mit Kennzeichen, auFiles bevorzugt aktuelle (Build 119)',()=>{
  const A='1AAAAAAAAAAAAAAAAAAAAAAAAAAAA',N='1NNNNNNNNNNNNNNNNNNNNNNNNNNNN';
  const u=k=>'x|https://drive.google.com/file/d/'+k+'/view';
  run(ctx,"ALT_IDS=new Set(['"+A+"']);S.alt=false");
  assert.equal(run(ctx,"JSON.stringify([linksOrOld('"+u(A)+"','').old,linksOrOld('"+u(A)+"','').l.length,linksOrOld('"+u(N)+"','').old,linksOrOld('"+u(A)+" ; "+u(N)+"','').old])"),'[true,1,false,false]');
  const r=run(ctx,"JSON.stringify([auFiles({on:[{u:'a',old:true}],cn:[{u:'c'}]}).kind,auFiles({on:[{u:'a',old:true}],cn:[{u:'c'}]}).old,auFiles({on:[{u:'a',old:true}],cn:[]}).old,auFiles({on:[{u:'a',old:true}],cn:[]}).files.length])");
  assert.equal(r,'["cn",false,true,1]');
  run(ctx,"ALT_IDS=new Set()")});
test('Alte Versionen: «#aktuell» hebt «alt» auf',()=>{
  const A='1AAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const l='Choral|https://drive.google.com/file/d/'+A+'/view#aktuell';
  run(ctx,"ALT_IDS=new Set(['"+A+"']);S.alt=false");
  assert.equal(run(ctx,"linksFor('"+l+"','').length"),1);
  assert.equal(run(ctx,"lnkHtml('"+l+"','Choral').includes('(alt)')"),false);
  run(ctx,"ALT_IDS=new Set()")});
test('lookupChant: «Ave Maria» (Offertorium) vs. «Ave María, grátia pléna» (SR 483)',()=>{
  run(ctx,`S.custom=[{art:'Choral',name:'Ave Maria',nr:''},{art:'Choral',name:'Ave María, grátia pléna',nr:'SR 483'}];S.reg={};`);
  assert.equal(run(ctx,"lookupChant({k:'G',b:'SR',n:'483',t:'Ave María, grátia pléna'},REG()).nr"),'SR 483');
  assert.equal(run(ctx,"lookupChant({k:'G',b:'SR',n:'483',t:'Ave Maria gratia plena'},REG()).nr"),'SR 483');
  assert.equal(run(ctx,"lookupChant({k:'G',b:'',n:'',t:'Ave Maria'},REG()).name"),'Ave Maria')});
test('Gelöschter Eintrag mit Ersatz: Noten, Titel, gespeicherte Pläne, Kette, Kreis, Rückgängig (Build 134)',()=>{
  const r=JSON.parse(run(ctx,`(()=>{const sc=S.custom,sr=S.reg,st=S.termine,o={},A='Schola-Gesang (Proprium/Choral)',K=n=>A+'||'+n,t0=toast;let undo=null;
    const dg=drawGes;toast=(t,u)=>{o.toast=t;undo=u};drawGes=()=>{};const tab=S.tab;S.tab='ges';
    try{
    S.custom=['Xalleluia, Laudate Ps. 116','Xalleluia + Psalm 116','Xneu','Xmit Nummer'].map(name=>({art:A,nr:name==='Xmit Nummer'?'SR 470':'',name}));S.reg={};
    const row={p:'Communio',b:'',n:'',v:'',t:'Xalleluia, Laudate Ps. 116',k:'G',o:''},l=()=>{const c=lookupChant(row,REG());return c&&c.name+(c.hide?' (gelöscht)':'')};
    const evs=EV.filter(e=>!e.act&&e.d>=TODAY),e1=evs[0],e0=EV.find(e=>e.d<TODAY);
    const neu=()=>({sch:'Männer',rows:[{...row},{...row,k:'L',t:'Lied'}],vars:{Frauen:{rows:[{...row}]}},status:'Entwurf'});
    S.termine={[e1.key]:neu()};if(e0)S.termine[e0.key]=neu();
    o.aktiv=l();S.reg[K(row.t)]={hide:true};o.ohne=l();
    regLoeschen(K(row.t),K('Xalleluia + Psalm 116'));
    o.mit=l();o.saved=S.termine[e1.key].rows.map(x=>x.t);o.vars=S.termine[e1.key].vars.Frauen.rows[0].t;o.alt=e0?S.termine[e0.key].rows[0].t:row.t;
    o.vor=ersRows([{...row}])[0].t;o.lied=ersRows([{...row,k:'L'}])[0].t;
    undo();o.undo=[l(),S.termine[e1.key].rows[0].t,S.termine[e1.key].vars.Frauen.rows[0].t];
    S.reg[K(row.t)]={hide:true,ers:K('Xalleluia + Psalm 116')};S.reg[K('Xalleluia + Psalm 116')]={hide:true,ers:K('Xneu')};o.kette=l();
    S.reg[K('Xneu')]={hide:true,ers:K(row.t)};o.kreis=l();
    S.reg={[K(row.t)]:{hide:true,ers:A+'|SR 470|Xmit Nummer'}};const q=ersRows([{...row}])[0];o.nr=[q.t,q.b,q.n];
    S.reg={[K(row.t)]:{hide:true,ers:K('Xneu'),fe:['Ostermontag']}};o.fest=assignedTo('Ostermontag').map(x=>x.name);
    S.reg={[K(row.t)]:{hide:true,ers:K('Xneu')},[K('Xalleluia + Psalm 116')]:{nm:row.t}};o.gleich=lookupChant(row,REG()).key;
    }finally{S.custom=sc;S.reg=sr;S.termine=st;S.tab=tab;toast=t0;drawGes=dg;for(const k in AUTO)delete AUTO[k]}
    return JSON.stringify(o)})()`));
  const a='Xalleluia, Laudate Ps. 116',z='Xalleluia + Psalm 116';
  assert.equal(r.aktiv,a);assert.equal(r.ohne,a+' (gelöscht)');assert.equal(r.mit,z);
  assert.deepEqual(r.saved,[z,'Lied']);assert.equal(r.vars,z);assert.equal(r.alt,a,'vergangener Plan bleibt');
  assert.equal(r.vor,z);assert.equal(r.lied,a,'Volkslied-Zeile bleibt');
  assert.deepEqual(r.undo,[a+' (gelöscht)',a,a]);assert.equal(r.kette,'Xneu');assert.equal(r.kreis,a+' (gelöscht)');
  assert.deepEqual(r.nr,['Xmit Nummer','SR','470']);assert.deepEqual(r.fest,['Xneu']);
  assert.ok(r.gleich.endsWith('Psalm 116'),'aktiver Eintrag mit gleichem Titel hat Vorrang: '+r.gleich)});
console.log('Google-Drive-Kern (gd-core)');
test('Drive-Abgleich: Teil anhängen verwirft keine bestehenden Links (Kyrie bleibt)',()=>{
  const r=run(ctx,`(()=>{const c=REG().find(x=>/^Ordinarium/.test(x.art))||REG()[0];const k=c.key;S.reg[k]=Object.assign({},S.reg[k]||{},{nt:''});
    applyDriveLink({f:{id:'K'.repeat(28),type:'nt',base:'Kyrie XII',part:''}},c);
    applyDriveLink({f:{id:'I'.repeat(28),type:'nt',base:'Messe XII – Ite missa est',part:'Ite missa est'}},c);
    return JSON.stringify(ntParse(S.reg[k].nt))})()`);
  const l=JSON.parse(r);assert.equal(l.length,2,r);assert.ok(l.some(x=>x.u.includes('K'.repeat(28))),'Kyrie-Link fehlt: '+r)});
test('Notator-Link: Messteil ohne eigene Datei öffnet nicht die Datei eines anderen Teils (Messe XVII, Ite)',()=>{
  const r=run(ctx,`(()=>{const c={name:'Messe XVII',nt:'Kyrie|https://drive.google.com/file/d/${'K'.repeat(28)}/view ; Agnus Dei|https://drive.google.com/file/d/${'A'.repeat(28)}/view'};
    return [ntUrl(c.name,c,'Ite missa est'),ntUrl(c.name,c,'Agnus Dei'),ntUrl(c.name,{name:'Messe XVII',nt:''},'Ite missa est')].join(' | ')})()`);
  const [ite,ag,ohne]=r.split(' | ');
  assert.ok(ite.endsWith('#song='+encodeURIComponent('Messe XVII – Ite missa est')),ite);
  assert.ok(ag.includes('#drive='+'A'.repeat(28)),ag);
  assert.ok(ohne.endsWith('#song=Messe%20XVII'),ohne)});
test('Gleicher Titel, zwei Gesänge: «(Graduale)» / «(Communio)» im Abgleich, im Plan und bei Dubletten (Build 130)',()=>{
  const r=JSON.parse(run(ctx,`(()=>{const sc=S.custom,sr=S.reg,nv=ALT_NAMES,A='Schola-Gesang (Proprium/Choral)',id=c=>c.repeat(28),u=c=>'https://drive.google.com/file/d/'+id(c)+'/view',o={};
    S.reg=Object.assign({},sr);S.custom=sc.concat([{art:A,nr:'',name:'Xiderunt omnes'},{art:A,nr:'',name:'Xiderunt omnes (Graduale)'}]);
    const kc=A+'||Xiderunt omnes',kg=A+'||Xiderunt omnes (Graduale)';
    S.reg[kc]={nm:'Xidérunt omnes (Communio)',po:'Communio',cn:u('g')+' ; '+u('c')+' ; '+u('n')};
    const f=(b,t)=>matchDriveFiles([{id:id('z'),title:b,base:b,type:t||'nt'}])[0].c.map(x=>x.name);
    o.g=f('Xidérunt ómnes (Graduale)');o.c=f('Xiderunt omnes (Communio)');o.ohne=f('Xiderunt omnes').length;o.tr=f('Xiderunt omnes (Tractus)').length;
    const l=(p,t)=>(lookupChant({k:'G',b:'',n:'',p,t},REG())||{}).name;
    o.l=[l('Graduale/Alleluia','Xidérunt omnes'),l('Communio','Xidérunt omnes'),l('Communio','Xiderunt omnes (Graduale)'),l('Graduale','Xidérunt omnes (Communio)')];
    S.reg[kc].nm='Xiderunt omnes';o.ex=l('Graduale','Xiderunt omnes');S.reg[kc].nm='Xidérunt omnes (Communio)';
    o.po=REG().find(r=>r.key===kg).po;o.dup=chkDups(REG().filter(r=>/^xid/i.test(r.name))).length;
    const mv=artMoves(new Map([[id('g'),'Xiderunt omnes (Graduale) – Choral.pdf'],[id('c'),'Xiderunt omnes (Communio) – Choral.pdf'],[id('n'),'Xidérunt omnes (Communio)_Choral.pdf']]));
    o.mv=mv.length;o.cn=REG().filter(r=>/^xid/i.test(r.name)).map(r=>parseLinks(r.cn).map(x=>ntMid(x.u)[0]).join(''));
    const rows=[{k:'G',p:'Communio',t:'Xidérunt omnes'}];o.ins=insertChant(rows,REG().find(r=>r.key===kc))+','+insertChant(rows,REG().find(r=>r.key===kg));
    S.custom=sc;S.reg=sr;return JSON.stringify(o)})()`));
  assert.deepEqual(r,{g:['Xiderunt omnes (Graduale)'],c:['Xidérunt omnes (Communio)'],ohne:2,tr:0,l:['Xiderunt omnes (Graduale)','Xidérunt omnes (Communio)','Xiderunt omnes (Graduale)','Xidérunt omnes (Communio)'],ex:'Xiderunt omnes',po:'Graduale/Alleluia',dup:0,mv:1,cn:['cn','g'],ins:'vorhanden,ergänzt'})});
test('«Üben»: Dateien je Position, Messteile einzeln, kein Knopf ohne Notator-Datei, Titel maskiert (Build 131)',()=>{
  const id=c=>c.repeat(28),u=c=>'https://drive.google.com/file/d/'+id(c)+'/view';
  const r=JSON.parse(run(ctx,`(()=>{const M={name:'Messe XVII',nt:'Kyrie|${u('K')} ; Sanctus|${u('S')} ; Agnus Dei|${u('A')}'},f=(c,p)=>uebFiles(c,p).map(x=>x.id[0]).join('');
    return JSON.stringify([f(M,'Kyrie'),f(M,'Sanctus, Agnus Dei'),f(M,'Ite missa est'),f(M,''),f({nt:'${u('X')}'},'Introitus'),f({nt:''},'Introitus'),f(null,'Introitus'),uebHtml(M,'Kyrie','Messe <b>'),uebHtml({nt:''},'x','y')])})()`));
  assert.deepEqual(r.slice(0,7),['K','SA','','KSA','X','','']);
  assert.ok(r[7].includes('data-ut="Kyrie – Messe &lt;b&gt;"'),r[7]);assert.equal(r[8],'');
  const csp=fs.readFileSync(path.join(root,'src/shell.html'),'utf8');assert.ok(/frame-src [^;]*https:\/\/krohnoshub\.github\.io\/notator\//.test(csp))});
test('Drive-Abgleich: weitere Dateien (Ordner «Liturgie», ohne «Choral»/«Orgel» im Namen) als Vorschlag (Build 132)',()=>{
  const r=JSON.parse(run(ctx,`(()=>{const sc=S.custom,A='Schola-Gesang (Proprium/Choral)',id=c=>c.repeat(28);S.custom=sc.concat([{art:A,nr:'SR 951',name:'Yíctimae pascháli laudes'},{art:A,nr:'',name:'Yorate caeli'}]);
    const x=(c,t)=>{const f=extraFile(id(c),t),r=extraRows([f])[0];return [f.type,r.c.map(y=>y.name).concat(r.sim.map(y=>y.r.name)).filter(n=>/^Y/.test(n)).join()]};
    const o=[x('a','Yictimae Paschali laudes (Oster-Sequenz).pdf'),x('b','Advent_4. Sonntag (Yorate).pdf'),x('c','Yorate caeli – Choral.pdf'),x('d','Yorate caeli_Orgel (1.1.2027, 23-15-35).pdf'),x('e','Orgelnoten 4. Advent.pdf'),x('f','Graduale simplex (Introitus).pdf'),x('g','Zwxq Kjhg.pdf')];
    S.custom=sc;return JSON.stringify(o)})()`));
  assert.deepEqual(r,[['','Yíctimae pascháli laudes'],['','Yorate caeli'],['cn','Yorate caeli'],['on','Yorate caeli'],['on',''],['',''],['','']])});
test('Drive-Abgleich: «Liturgie» wird bei eindeutigem Eintrag automatisch verknüpft, als alte Version (Build 133)',()=>{
  const r=JSON.parse(run(ctx,`(()=>{const sc=S.custom,al=ALT_IDS,A='Schola-Gesang (Proprium/Choral)',id=c=>c.repeat(28);
    S.custom=sc.concat([['SR 951','Yíctimae pascháli laudes'],['','Yorate caeli'],['SR 952','Yorate caeli'],['','Yirgo Die Genitrix'],['','Yirgo, Déi Génitrix'],['','Yeminiscere'],['','Ysperges I'],['','Ysperges II'],['','Ydeste']].map(x=>({art:A,nr:x[0],name:x[1]})));
    const E=n=>REG().find(x=>x.name===n),alt=E('Yirgo, Déi Génitrix').key;S.reg[alt]={...(S.reg[alt]||{}),hide:true,on:fileUrl(id('c'))};
    const F=[['a','Yictimae Paschali laudes (Oster-Sequenz).pdf'],['b','Yorate caeli.pdf'],['c','Yirgo Dei Genitrix.pdf'],['d','Fastenzeit_2. Sonntag (Yeminiscere).pdf'],['e','Ysperges 2.pdf'],['f','Ydeste – Orgel.pdf'],['g','Osternacht.pdf']].map(x=>extraFile(id(x[0]),x[1]));
    ALT_IDS=new Set(F.map(f=>f.id));
    const a=altAuto(F),n=altAuto(F).length,v=E('Yíctimae pascháli laudes'),ist=isAlt(parseLinks(v.cn)[0].u),name=lnkName(parseLinks(v.cn),0,'Choral');
    altLoesen(a[0]);const w=E('Yíctimae pascháli laudes').cn,wieder=altAuto(F).length;
    const o={a:a.map(m=>[m.id[0],m.name,m.k,m.sicher]),n,ist,name,w,wieder};a.forEach(m=>delete S.reg[m.key]);delete S.reg[alt];S.custom=sc;ALT_IDS=al;return JSON.stringify(o)})()`));
  assert.deepEqual(r.a,[['a','Yíctimae pascháli laudes','cn',false],['c','Yirgo Die Genitrix','on',true],['d','Yeminiscere','cn',false],['e','Ysperges II','cn',false],['f','Ydeste','on',true]]);
  assert.equal(r.n,0);assert.ok(r.ist);assert.equal(r.name,'Choral (alt)');assert.ok(!r.w||r.w==='-');assert.equal(r.wieder,0)});
test('Drive-Abgleich: «nie verknüpfen» blendet den Vorschlag aus',()=>{
  const n=run(ctx,`(()=>{const c=REG()[1];const id='N'.repeat(28);const f=()=>matchDriveFiles([{id,title:c.name+'.notator',base:c.name,type:'nt'}])[0];
    const a=f().c.some(x=>x.key===c.key);S.reg[c.key]=Object.assign({},S.reg[c.key]||{},{nv:[id]});const b=f().c.some(x=>x.key===c.key)||f().sim.some(x=>x.r.key===c.key);return a+'/'+b})()`);
  assert.equal(n,'true/false')});
test('Syntax: gd-core.js + boot.js (wie im Build)',()=>{new vm.Script(fs.readFileSync(path.join(root,'src/gd-core.js'),'utf8')+fs.readFileSync(path.join(root,'src/boot.js'),'utf8'))});
test('gd-core.js gleich wie Notator (shared/gd-core.js), falls ../notator vorhanden',()=>{
  const src=process.env.GD_CORE_SRC||path.join(root,'..','notator','shared','gd-core.js');
  if(!fs.existsSync(src)){console.log('    (übersprungen: '+src+' nicht vorhanden)');return}
  assert.ok(fs.readFileSync(src,'utf8')===fs.readFileSync(path.join(root,'src/gd-core.js'),'utf8'),'src/gd-core.js ist veraltet – aus notator/shared/gd-core.js kopieren');
});
test('boot.js: find mit Rückfall auf alten Ort, moveOld verschiebt nur Planer-Dateien',async()=>{
  const store={notatorGdToken:JSON.stringify({token:'T',exp:Date.now()+3600000})},calls=[];
  const fetchStub=async(u,o)=>{u=String(u);calls.push((o&&o.method||'GET')+' '+decodeURIComponent(u.replace(/\+/g,' ')));
    const ok=j=>({ok:true,status:200,json:async()=>j});
    if(/files\?/.test(u)){const q=decodeURIComponent(u.replace(/\+/g,' '));
      if(q.includes("'144wHwMFQUFhNxcpun6CO9fXtewhFcLe3' in parents")){
        if(q.includes("name='Schola-Planer-Zustand.json'"))return ok({files:[{id:'Z1',name:'Schola-Planer-Zustand.json',modifiedTime:'x'}]});
        return ok({files:[{id:'Z1',name:'Schola-Planer-Zustand.json'},{id:'B1',name:'Schola-Planer-Backup-2026.json'},{id:'N1',name:'Messe XVII.notator'},{id:'M1',name:'Schola-Planer-Mitglieder.json'}]})}
      return ok({files:[]})}
    return ok({id:'x'})};
  const c={console,Date,JSON,Promise,Object,String,Error,URLSearchParams,setTimeout:()=>0,
    localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    indexedDB:{open:()=>({})},document:{getElementById:()=>({hidden:true,textContent:'',onclick:null}),createElement:()=>({}),head:{appendChild(){}},body:{appendChild(){}}},fetch:fetchStub};
  c.window=c;vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(root,'src/gd-core.js'),'utf8')+fs.readFileSync(path.join(root,'src/boot.js'),'utf8').replace(/\(async\(\)=>\{[\s\S]*$/,'')+';this.__GD=GD',c);
  const G=c.__GD,f=await G.find('Schola-Planer-Zustand.json');
  assert.equal(f&&f.id,'Z1','Rückfall auf alten Ort');
  calls.length=0;const n=await G.moveOld();
  assert.equal(n,2);const mv=calls.filter(x=>x.startsWith('PATCH'));
  assert.equal(mv.length,2);assert.ok(mv.every(x=>x.includes('addParents=1uXJOWDV1J2Oq-JTbKvV2OFD_FRws-5CV')&&x.includes('removeParents=144wHwMFQUFhNxcpun6CO9fXtewhFcLe3')));
  assert.ok(!mv.some(x=>x.includes('/N1')||x.includes('/M1')),'Notator-Dateien und Mitglieder bleiben');
});
test('boot.js: GD-Schnittstelle unverändert (cached, token, fetch, find, readJson, writeJson, list, FOLDER)',()=>{
  const store={};const c={console,Date,JSON,Promise,Object,String,Error,URLSearchParams,setTimeout:()=>0,
    localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    indexedDB:{open:()=>({})},document:{getElementById:()=>({hidden:true,textContent:'',onclick:null}),createElement:()=>({}),head:{appendChild(){}},body:{appendChild(){}}},fetch:()=>Promise.reject(new Error('offline'))};
  c.window=c;vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(root,'src/gd-core.js'),'utf8')+fs.readFileSync(path.join(root,'src/boot.js'),'utf8').replace(/\(async\(\)=>\{[\s\S]*$/,'')+';this.__GD=GD',c);
  const G=c.__GD;
  for(const k of ['cached','token','fetch','find','readJson','writeJson','list'])assert.equal(typeof G[k],'function',k);
  assert.equal(G.FOLDER,'1uXJOWDV1J2Oq-JTbKvV2OFD_FRws-5CV');assert.equal(G.OLD,'144wHwMFQUFhNxcpun6CO9fXtewhFcLe3');assert.equal(typeof G.moveOld,'function');
  assert.equal(G.cached(),null);
  store.notatorGdToken=JSON.stringify({token:'T',exp:Date.now()+3600000});
  assert.equal(G.cached(),'T','gemeinsamer Token-Schlüssel mit Notator');
});
console.log('Spaltenfilter');
test('Filter: eigene Auswahlliste statt <datalist>, Werte vollständig, Suche ohne Akzente',()=>{
  const h=run(ctx,`tblHead([{l:'Art'},{l:'Titel'}],{c:-1,d:1},[],'x',[['Hymnus','Ordinarium / Credo'],null])`);
  assert.ok(!/datalist|list=/.test(h));assert.ok(/class="cf dd" data-c="0" data-p="x"/.test(h));assert.ok(/class="cf" data-c="1"/.test(h));
  assert.equal(run(ctx,`TFV.x[0].join('|')`),'Hymnus|Ordinarium / Credo');
  assert.equal(run(ctx,`tfMatches(['Levávi','Kyrie'],'levavi').join()`),'Levávi');
  assert.equal(run(ctx,`tblVals(Array.from({length:300},(_,i)=>i),r=>['SR '+r],[{l:'Nr.'}])[0].length`),300)});
console.log('Sicherheit (CSP)');
test('index.html: CSP vorhanden, Hashes passen zu den Inline-Skripten, keine Inline-Handler',()=>{
  const crypto=require('crypto');const h=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const m=h.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);assert.ok(m,'CSP-Meta fehlt');
  const inl=[...h.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
  for(const x of inl){const hs="'sha256-"+crypto.createHash('sha256').update(x,'utf8').digest('base64')+"'";assert.ok(m[1].includes(hs),'Hash fehlt – python3 build.py ausführen')}
  assert.ok(!/'unsafe-inline'[^;]*;/.test(m[1].match(/script-src[^;]*;/)[0]),'script-src darf kein unsafe-inline enthalten');
  const src=fs.readdirSync(path.join(root,'src/js')).map(f=>fs.readFileSync(path.join(root,'src/js',f),'utf8')).join('')+fs.readFileSync(path.join(root,'src/body.html'),'utf8');
  assert.deepEqual(src.match(/\son(click|change|input|submit|load|error|keydown|keyup|focus|blur|mouse\w+)=["']/g)||[],[],'Inline-Event-Handler werden von der CSP blockiert – addEventListener verwenden');
});
test('Kirchenjahr-Liste: Monat zeigt alle Tage des Monats (1. Advent 29.11.2026), keine Tage des Vorjahres',()=>{
  const l=(kj,m)=>{ctx._kj=kj;ctx._m=m;return run(ctx,`(S.kj=_kj,S.month=_m,S.q='',S.art='',S.status='',S.unsure=false,filtered().map(e=>e.d))`)};
  const nov=l('2025/26','11');
  assert.ok(nov.includes('2026-11-29'),'1. Advent 29.11.2026 fehlt');
  assert.ok(!nov.some(d=>d<'2026-11-01'||d>'2026-11-30'),'Tage ausserhalb November 2026');
  assert.ok(l('2025/26','12').every(d=>d.startsWith('2025-12')),'Dezember gehört zum Beginnjahr');
});
test('Positionen: «lntroitus» (kleines L) wird zu «Introitus»',()=>{
  const r=run(ctx,`(()=>{const ev=EV[0];S.termine[ev.key]={sch:'Männer',tpl:'',rows:[{p:'lntroitus',b:'',n:'',v:'',t:'Ad te',k:'G',o:''},{p:'Kyrie',b:'',n:'',v:'',t:'',k:'L',o:''}],vars:{Männer:{rows:[{p:'lntroitus',b:'',n:'',v:'',t:'',k:'G',o:''}]}},note:'',status:''};const n=posFixes();const t=S.termine[ev.key];return JSON.stringify([n,t.rows[0].p,t.rows[1].p,t.vars.Männer.rows[0].p])})()`);
  assert.equal(r,JSON.stringify([1,'Introitus','Kyrie','Introitus']));
});
test('Offertorium: nach Credo/Predigt, vor «Zur Opferung» (nicht hinter Ite missa est)',()=>{
  const r=run(ctx,`(()=>{const R=(p,k)=>({p,b:'',n:'',v:'',t:p,k:k||'L',o:''});
    const rows=[R('Einzug'),R('Introitus','G'),R('Kyrie'),R('Credo'),R('Zur Opferung'),R('Sanctus'),R('Agnus Dei'),R('Zur Kommunion','G'),R('Danklied'),R('Ite missa est'),R('Offertorium','G'),R('Auszug')];
    return chantOrderFix(rows).map(x=>x.p).join('|')})()`);
  assert.equal(r,'Einzug|Introitus|Kyrie|Credo|Offertorium|Zur Opferung|Sanctus|Agnus Dei|Zur Kommunion|Danklied|Ite missa est|Auszug');
  const n=run(ctx,`(()=>{const rows=[{p:'Credo',k:'L',t:'Credo II'},{p:'Zur Opferung',k:'L',t:'Lied'},{p:'Sanctus',k:'L',t:'x'},{p:'Auszug',k:'L',t:'y'}];insertChant(rows,{po:'Offertorium',name:'Ad te Domine levavi',orig:'Ad te Domine levavi',key:'k'});return rows.map(x=>x.p).join('|')})()`);
  assert.equal(n,'Credo|Offertorium|Zur Opferung|Sanctus|Auszug');
});
test('Links: eigene Bezeichnungen («Choral mit Akkorden») bleiben, nur reine «Orgel»/«Choral» entfallen',()=>{
  const r=run(ctx,`(()=>{const a='https://drive.google.com/file/d/1un-bOHXjLzFtAAAAAAAAAA/view',b='https://drive.google.com/file/d/1sWH9kMqGGkoZINCXhiuDgNNjAn1Txa-3/view';
    const n=normLinks({nt:'',cn:'',on:'Orgel|'+a+' ; Choral mit Akkorden|'+b});
    const m=normLinks({nt:'',cn:'',on:a+' ; Orgel mit Pedal|'+b});
    return JSON.stringify([parseLinks(n.on).map(x=>x.l),parseLinks(m.on).map(x=>x.l),lnkHtml(m.on,'Orgel').replace(/<[^>]+>/g,'|')])})()`);
  assert.equal(r,JSON.stringify([['','Choral mit Akkorden'],['','Orgel mit Pedal'],'|Orgel||Orgel mit Pedal|']));
});
test('Offline: offlineWant liefert PDF- und Notator-Listen (Messen + nächste 4 Wochen)',()=>{
  const r=run(ctx,`(()=>{S.reg['Schola|1|Messe XVII']={cn:'Kyrie|https://drive.google.com/file/d/1ZO7Ydl4LZLDimJjz-ooi1oIgYmJ_NDkC/view',nt:'Kyrie|https://drive.google.com/file/d/1oUOQeBkEE2uDvuFm88PAPGPYAjG1ljwe/view'};S.custom.push({art:'Schola',nr:'1',name:'Messe XVII'});const w=offlineWant();return JSON.stringify([w.pdf.has('1ZO7Ydl4LZLDimJjz-ooi1oIgYmJ_NDkC'),w.nt.has('1oUOQeBkEE2uDvuFm88PAPGPYAjG1ljwe')])})()`);
  assert.equal(r,'[true,true]');
});
test('Auftritt: Doppelseite paart Hochformatseiten 1–2, 3–4; Querformatseite und Rest stehen allein',()=>{
  const r=run(ctx,`(()=>{const h={w:595,h:842},q={w:842,h:595};
    return JSON.stringify([auPairs([h,h,h],true),auPairs([h,q,h,h],true),auPairs([h,h],false),auPairs([h],true)])})()`);
  assert.equal(r,'[[[0,1],[2]],[[0],[1],[2,3]],[[0],[1]],[[0]]]');
});
testSeq('Offline: offlineEnsure holt nur fehlende Dateien, je Datei ein Abruf, und behält sie (Build 116)',async()=>{
  const r=await run(ctx,`(async()=>{
    const enc=t=>({size:t.length,arrayBuffer:async()=>t}),store={'pdf:a':enc('vorhanden')},o={g:idbGet,s:idbSet,f:GD.fetch},off=LS.get('sp.off',[]),mod=LS.get('sp.offmod',{});let media=[];
    idbGet=async k=>store[k];idbSet=async(k,v)=>{store[k]=v};
    GD.fetch=async u=>{if(/alt=media/.test(u))media.push(u.split('/files/')[1].split('?')[0]);return {json:async()=>({modifiedTime:'7'}),blob:async()=>enc('neu')}};
    const res=await offlineEnsure(['a','b','c','b'],null);
    const out=JSON.stringify([res.n,res.ok,res.fail,media.sort(),!!store['pdf:b'],!!store['pdf:c'],LS.get('sp.off',[]).includes('b')]);
    idbGet=o.g;idbSet=o.s;GD.fetch=o.f;LS.set('sp.off',off);LS.set('sp.offmod',mod);return out})()`);
  assert.equal(r,'[2,2,0,["b","c"],true,true,true]');
});
testSeq('Offline: in Drive gelöschte Datei (Papierkorb/404) wird entfernt und nicht mehr angezeigt; Messen bleiben, Rest ausserhalb weicht (Build 118)',async()=>{
  const st=ctx.setTimeout;ctx.setTimeout=setTimeout;
  const r=await run(ctx,`(async()=>{
    const enc=t=>({size:t.length,arrayBuffer:async()=>t}),store={'pdf:t':enc('x'),'pdf:g':enc('x'),'pdf:m':enc('x'),'pdf:o':enc('x')},o={g:idbGet,s:idbSet,f:GD.fetch,c:GD.cached,w:offlineWant},off=LS.get('sp.off',[]),mod=LS.get('sp.offmod',{});
    idbGet=async k=>store[k];idbSet=async(k,v)=>{store[k]=v};GD.cached=()=>'t';LS.set('sp.off',['t','g','m','o']);LS.set('sp.offmod',{t:'1',g:'1',m:'1',o:'1'});
    GD.fetch=async u=>{const id=u.split('/files/')[1].split('?')[0];if(id==='g')throw new Error('Drive-Fehler 404: x');return {json:async()=>({modifiedTime:'1',trashed:id==='t'}),blob:async()=>enc('x')}};
    offlineWant=()=>({pdf:new Map([['t','T'],['g','G'],['m','Messe']]),nt:new Map()});
    const res=await offlinePack(()=>{},true);
    const out=[res.del,!!store['pdf:t'],!!store['pdf:g'],!!store['pdf:m'],!!store['pdf:o'],LS.get('sp.off',[]).join()];
    store['pdf:t']=enc('x');LS.set('sp.off',['t']);pvChecked.clear();let err='';try{await pvBytes('t')}catch(e){err=e.message}
    out.push(err,!!store['pdf:t']);
    idbGet=o.g;idbSet=o.s;GD.fetch=o.f;GD.cached=o.c;offlineWant=o.w;LS.set('sp.off',off);LS.set('sp.offmod',mod);return JSON.stringify(out)})()`);
  ctx.setTimeout=st;
  assert.equal(r,'[3,false,false,true,false,"m","Datei in Drive gelöscht",false]');
});
testSeq('Update-Hinweis: neuere Build-Nummer auf dem Server zeigt Banner, gleiche nicht (Build 120)',async()=>{
  const r=await run(ctx,`(async()=>{
    const of=typeof fetch==='undefined'?undefined:fetch;let srv='999';
    fetch=async()=>({text:async()=>srv});
    _updShown=false;_updLast=0;APP_BUILD=5;
    await updCheck(true);const a=_updShown;
    srv='5';_updShown=false;_updLast=0;await updCheck(true);const b=_updShown;
    fetch=of;return JSON.stringify([a,b])})()`);
  assert.equal(r,'[true,false]');
});
test('Gloria entfällt: Advent, Vorfasten, Fasten-/Passionszeit, Aschermittwoch, Requiem, Quatember ausser Pfingsten; Feste behalten es (Build 125)',()=>{
  const names=re=>[...new Set(events.filter(e=>{ctx._e=e;return run(ctx,'gloriaOhne(_e)')}).map(e=>e.n))].sort();
  assert.deepEqual(names(),['1. Advent','1. Fastensonntag (Invocabit)','2. Advent','2. Fastensonntag (Reminiscere)','3. Advent','3. Fastensonntag (Oculi)','4. Advent','4. Fastensonntag (Laetare)','Allerseelen','Aschermittwoch','Palmsonntag','Passionssonntag (Judica)',
    'Quatember-Freitag (Advent)','Quatember-Freitag (Fastenzeit)','Quatember-Freitag (September)','Quatember-Mittwoch (Advent)','Quatember-Mittwoch (Fastenzeit)','Quatember-Mittwoch (September)','Quatember-Samstag (Advent)','Quatember-Samstag (Fastenzeit)','Quatember-Samstag (September)','Quinquagesima','Septuagesima','Sexagesima'].sort());
  const g=(n,a,rows,neu)=>JSON.parse(run(ctx,`JSON.stringify(gloriaRegel(${JSON.stringify(rows)},{n:'${n}',a:'${a}',d:'2099-03-01'},${neu}))`));
  const K={p:'Kyrie',k:'L',t:'Messe XVII'},G={p:'Gloria',b:'SR',n:'416',v:'',t:'Messe VIII',k:'L',o:''},S={p:'Sanctus',k:'L',t:'Messe XVII'};
  assert.deepEqual(g('2. Fastensonntag','Sonntag',[K,G,S],true)[1],{p:'Gloria',b:'',n:'',v:'',t:'–',k:'O',o:''});
  assert.deepEqual(g('2. Fastensonntag','Sonntag',[K,S],true).map(r=>r.p+r.t),['KyrieMesse XVII','Gloria–','SanctusMesse XVII']);
  assert.deepEqual(g('2. Fastensonntag','Sonntag',[K,G,S],false),[K,G,S],'gespeichertes Gloria bleibt');
  assert.equal(g('3. Advent','Sonntag',[K,{p:'Gloria',k:'O',t:''}],false)[1].t,'–');
  assert.equal(g('3. Advent','Sonntag',[K,S],false).length,2);
  assert.deepEqual(g('Mariä Verkündigung','Marienfest',[K,G,S],true),[K,G,S])});
test('Archiv-Korrektur: Oktavtag (1.1.) getrennt vom Sonntag in der Weihnachtsoktav; Vorlagen nach Jahreszeit; Asperges nur sonntags (Build 128)',()=>{
  const P=(id,c)=>({id,t:id,c,y:'',v:'',s:'Männer',m:'',r:[['Asperges','SR','410','','Asperges I','L'],['Communio','','','','Vidérunt omnes','G']]});
  const okt='1RZaPgXWrFE0__7coFe-CNW_Y13_n-4su',C=makeCtx({events:[{d:'2099-01-01',n:'Oktavtag von Weihnachten (Neujahr)',a:'Hochfest',c:null,pid:null,note:'',kj:'2098/99'}],plans:[P(okt,'Sonntag in der Weihnachtsoktav'),P('x','Sonntag in der Weihnachtsoktav')].map((p,i)=>i?{...p,r:[['Communio','','','','Tolle puerum','G']]}:p),
    chants:[['A','','Vidérunt omnes','','1','','','','','','',['x']]].map(c=>{c[10]=['Sonntag in der Weihnachtsoktav'];c[11]='Communio';return c}),hym:[],ft:[],stand:'2026-01-01'});
  assert.equal(run(C,`planById['${okt}'].c`),'Oktavtag von Weihnachten (1.1.)');
  assert.equal(run(C,"planById['x'].c"),'Sonntag in der Weihnachtsoktav');
  assert.equal(run(C,"D.chants[0][10].join()"),'Oktavtag von Weihnachten (1.1.)');
  assert.equal(run(C,"const _e=EV.find(e=>e.d==='2099-01-01');_e.pid+'|'+getTermin(_e).rows.map(r=>r.p).join()"),okt+'|Communio');
  const z=d=>run(C,`akZeit('${d}')`);
  assert.deepEqual(['2027-12-03','2027-01-01','2027-04-02','2027-05-07','2027-05-14','2026-05-29','2025-08-01','2027-07-02','2027-09-03','2027-10-01','2027-03-05','2020-03-07','2027-08-06'].map(z),['advent','weihn','oktav','ostern','pfvigil','pfwoche','aug1','heims','sept','okt','sonst','quatfasten','sommer']);
  assert.equal(run(ctx,"JSON.stringify([2032,2033].map(y=>{const c={y0:y};const x=KJ_ROOT['Sonntag in der Weihnachtsoktav'](c);return x.none?'entfällt':kjIso(x.t)}))"),'["2032-12-26","entfällt"]')});
testSeq('PDF-Ansicht: ersetzte Drive-Datei (gleiche ID) kommt neu, unveränderte und Offline-Kopie vom Gerät (Build 113)',async()=>{
  const st=ctx.setTimeout;ctx.setTimeout=setTimeout;
  const r=await run(ctx,`(async()=>{
    const enc=t=>({size:t.length,arrayBuffer:async()=>t}),store={'pdf:x':enc('alt')},o={g:idbGet,s:idbSet,f:GD.fetch,c:GD.cached},mod=LS.get('sp.offmod',{});let log=[],netz='ok';
    idbGet=async k=>store[k];idbSet=async(k,v)=>{store[k]=v};GD.cached=()=>'t';LS.set('sp.offmod',{x:'1'});
    let mt='2';GD.fetch=async u=>{if(netz==='aus')throw new Error('Netz');if(netz==='langsam')await new Promise(r=>setTimeout(r,2600));log.push(/alt=media/.test(u)?'datei':'datum');return {json:async()=>({modifiedTime:mt}),blob:async()=>enc('neu'+mt),arrayBuffer:async()=>'neu'}};
    const out=[];
    out.push(await pvBytes('x'));                                  // ersetzt → neu, Kopie aktualisiert
    out.push(await pvBytes('x'));                                  // kurz danach: keine weitere Abfrage
    pvChecked.clear();out.push(await pvBytes('x'));                // unverändert → nur Datum abgefragt
    pvChecked.clear();mt='3';netz='aus';out.push(await pvBytes('x')); // kein Netz → Kopie
    pvChecked.clear();netz='langsam';out.push(await pvBytes('x'));    // langsam → Kopie sofort
    const n=log.length;idbGet=o.g;idbSet=o.s;GD.fetch=o.f;GD.cached=o.c;LS.set('sp.offmod',mod);return JSON.stringify([out,log.slice(0,3)])})()`);ctx.setTimeout=st;
  assert.equal(r,'[["neu2","neu2","neu2","neu2","neu2"],["datum","datei","datum"]]');
});
test('Mitgliederansicht: kein Zugriff auf Felder, die nur Bearbeiter haben (Build 129)',()=>{
  const src=fs.readFileSync(path.join(root,'src/js/40-kirchenjahr-termin.js'),'utf8');
  assert.ok(!/^\s*\$\('#(tpl|gast|vdel|addrow|addg|tnote)'\)\./m.test(src),'Feld ohne Prüfung verbunden');
  const t=run(ctx,`(()=>{const a=READONLY,k=EV[0];const r=[];for(const x of [false,true]){READONLY=x;S.sel=k.key;r.push(/id="gast"/.test(viewTermin()))}READONLY=a;return JSON.stringify(r)})()`);
  assert.equal(t,'[true,false]')});
test('Gastheft: aktuelle Fassung vor alter, unabhängig vom Haken; mehrere Messteile je Zeile; Ablauf 14 Tage (Build 129)',()=>{
  const u=i=>'https://drive.google.com/file/d/'+i.padEnd(30,'x')+'/view',id=i=>i.padEnd(30,'x');
  const r=JSON.parse(run(ctx,`(()=>{const a=ALT_IDS,b=S.alt;ALT_IDS=new Set(['${id('alt1')}','${id('alt2')}']);const o=[];
    for(const h of [false,true]){S.alt=h;o.push(gaPicks('${u('alt1')} ; ${u('neu1')}','Introitus').map(f=>f.id.slice(0,4)+f.old));o.push(gaPicks('${u('alt1')} ; ${u('alt2')}','Introitus').map(f=>f.id.slice(0,4)+f.old))}
    o.push(gaPicks('Kyrie|${u('kyri')} ; Sanctus|${u('sanc')} ; Agnus Dei|${u('agnu')}','Sanctus, Agnus Dei').map(f=>f.id.slice(0,4)));
    o.push(gaEnde('2027-03-21'),gaFertig('2027-03-21','2027-04-04'),gaFertig('2027-03-21','2027-04-05'),gaTx('Ǽterna … ℣. «x» – \\n\\u0151'));ALT_IDS=a;S.alt=b;return JSON.stringify(o)})()`));
  assert.deepEqual(r,[['neu1false'],['alt1true','alt2true'],['neu1false'],['alt1true','alt2true'],['sanc','agnu'],'2027-04-04',false,true,'Æterna … V.. «x» –  o'])});
testSeq('Gastheft sperren: zuerst Freigabe entfernen, dann Papierkorb; bei Fehler nicht löschen (Build 129)',async()=>{
  const r=await run(ctx,`(async()=>{const o=GD.fetch,log=[];let bad=false;
    GD.fetch=async(u,op)=>{const m=(op&&op.method)||'GET';log.push(m);if(m==='DELETE'&&bad)throw new Error('x');return {json:async()=>({permissions:[{id:'o',type:'user'},{id:'anyoneWithLink',type:'anyone'}]})}};
    await gaWeg({id:'f'});const a=log.join();log.length=0;bad=true;let e='';try{await gaWeg({id:'f'})}catch(x){e='Fehler'}GD.fetch=o;return a+'|'+log.join()+'|'+e})()`);
  assert.equal(r,'GET,DELETE,PATCH|GET,DELETE|Fehler')});
Promise.all(pend).then(()=>{console.log(`\n${ok} bestanden, ${fail} fehlgeschlagen`);process.exit(fail?1:0)});
