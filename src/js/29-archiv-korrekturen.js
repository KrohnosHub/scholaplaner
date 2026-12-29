/* ---------- Archiv-Korrekturen und Vorlagenwahl (Build 128) ----------
   Die Basisdaten (Schola-Planer-Basis.json) bleiben unverändert; falsch einsortierte Pläne und fehlende Zuordnungen werden beim Start berichtigt.
   Oktavtag ≠ Sonntag (Hinweis Matthias 29.12.2026): «Oktav v. Weihnachten» = Oktavtag, immer 1.1.; «Sonntag in der Weihnachtsoktav» = Sonntag nach Weihnachten (26.–31.12.).
   Ist Weihnachten ein Sonntag, fällt beides auf den 1.1.: der Oktavtag (I. Klasse) hat Vorrang, der Sonntag entfällt (Rubriken 1960). */
const C_OKT='Oktavtag von Weihnachten (1.1.)',C_SIO='Sonntag in der Weihnachtsoktav';
const AK_TYP={
 '1Irn_nSTj6_IH2Ic01Z6et6BoBR6etkCc':C_OKT,'1aHPBntFzEAcI_tn4sBRwrW6kv8Hjj83W':C_OKT,'12qWajoGFYoArSWtQeh9QG7rEnr1YS8yc':C_OKT,
 '1enmOqZRCAodg0eIF8aP9lI0JKA8eRBm6':C_OKT,'1RZaPgXWrFE0__7coFe-CNW_Y13_n-4su':C_OKT,
 '1637u3xQRdWBChijXeaWb-9NcNWzpxlBT':'Sühnenacht',      // «Sühnenacht in der Oktav von Ostern»
 '1LdOpyiAX8sn80-JsFW7CZwWaNW0Exddq':'4. Advent'};      // «Vigil v. Weihnachten an einem Sonntag» (24.12. = 4. Advent)
/* Pläne aus dem Drive, die im Archiv fehlten */
const AK_NEU=[
 {id:'1E7BOrRSEs_WX24aBsmmG7G0VunDLp8F4',t:'Jahresabschlussandacht - Ablauf',c:'Jahresschlussandacht (31.12.)',y:'',v:'',s:'Männer',m:'',r:[
  ['Aussetzungslied','SR','203','','Wir beten an','L'],['Jahresabschlussgebet (nur «A»-Teil)','Blatt/KGB','92','','Jahresabschlussgebet','L'],['Danklitanei','Blatt/KGB','772','','Danklitanei','L'],
  ['Stille Anbetung','','','','persönlicher Dank','L'],['Rosenkranz','','','','ein Gesätzlein als Sühne für die Sünden, die in dieser Nacht begangen werden','L'],
  ['Gebet','','','','Vater unser & Gegrüsset seist du nach Meinung des Hl. Vaters','L'],['Gesang','SR','471','','Tu es Petrus','L'],['Te Deum','SR','308','','Grosser Gott','L'],['Schlusslied','SR','314','','Lobt froh den Herrn','L']]},
 {id:'1gkXfnbVgqspS19-CqwqmYZR36zuPaBUQ',t:'Kreuzerhöhung an So',c:'Kreuzerhöhung (14.9.)',y:'2025',v:'Frauenschola, Kurhaus, am Sonntag',s:'Frauen',m:'2025-09-14',r:[
  ['Einzug','','','','','O'],['Introitus','SR','138','','Heiliges Kreuz, sei hochverehret','L'],['Kyrie','SR','416','','Messe VIII (De angelis)','L'],['Gloria','SR','416','','Messe VIII (De angelis)','L'],
  ['Graduale/Alleluia','','','','','O'],['Predigtlied','SR','166','','Der Geist des Herrn erfüllt das All','L'],['Credo','SR','427','','Credo III','L'],['Lied zur Opferung','SR','142','','O du hochheilig Kreuze','L'],
  ['Sanctus','SR','416','','Messe VIII (De angelis)','L'],['Agnus Dei','SR','416','','Messe VIII (De angelis)','L'],['Danklied','SR','221','','O Jesus! All mein Leben bist du','L'],['Zum Schlussevangelium','','','','','O'],['Nach Wettersegen','SR','247','','Maria, breit den Mantel aus','L']]}];
/* Herz-Jesu-Freitag und Sühnenacht: Plan passend zur Jahreszeit (vorher ganzjährig derselbe, z. B. «Weihnachtszeit» im Juli) */
const AK_HJF={advent:'1APDPFIiJ8KR6gT1pLjDmtyHQH63EPYRj',weihn:'176Q5nlrDvPxaA-ZjEpD59NlwAFvoPZWL',oktav:'15JCeshufXyUpHu8eZlpfgtpqqsCpCq8Q',ostern:'1Gk1vT8AjAson2Vtnm2ODsrFiSFom9WjG',pfvigil:'129c0Isi0f09fs1C3zvqonJ6x7x5jBK0U',
 pfwoche:'18TPJmHMfSbQc5E1IyziOVp7pAGx_aZ7F',aug1:'1_WjfMgdHO3BAPG-RosjjhdDFevMMk9HO',rosenkranz:'1SsT1ANdQSAmV8c_As-IS7hqbc4MjSEy2',sept:'1Q-cqodEtg6ThCgFBKtSMw0objta-6paG',sommer:'1eTdqwBUDp_x3v9OC_MlLPFIqAy7IDKwU',sonst:'15t283XTxda7qyis3ND-m0kQRKlGnfd7s'};
const AK_SN={advent:'1a1AQucvcn3iCcvi0Y_T0d_LGe54G3Xhm',oktav:'1d_365y4vjGZ2IHPCmoWkV7x4zJcrTxdn',ostern:'1d_365y4vjGZ2IHPCmoWkV7x4zJcrTxdn',pfvigil:'1up2ldL_moJxozjDEkbmaKQWOHM9Gz1zq',pfwoche:'1hxAAP2RPnAAcYqunLMCQbAM7hTwbEnjC',
 aug1:'1TPpIODcgZJ35PoZlqRLQ_BqQDLmNvMY8',heims:'1uYcPPVaEGCaPFEAy-5z7puCIc-jFIkqv',quatfasten:'1e6BX5rUj-0XrkveyIDKBe4wMoQaDDmg6',sept:'1ST2v5fqY8ajJyqGDuWoIziN5rFGDZvn8',okt:'12rQSLWtxhthz3spBbiAzL3pD6hnZh74j',sommer:'1kQZI3agK0agLEE_LinUmvoSm7HqMoizc',sonst:'1h3NzVSaCiepkFCj5fahJmQanVPMR2x7H'};
function akZeit(d){
  const t=kjT(d),y=+d.slice(0,4),md=d.slice(5),o=Math.round((t-kjEaster(y))/KJ_DAY),adv=kjOn(kjU(y,11,27),0);
  if(t>=adv&&md<'12-25')return 'advent';
  if(md>='12-25'||md<='01-13')return 'weihn';
  if(o===-36)return 'quatfasten';
  if(o>=0&&o<=7)return 'oktav';
  if(o===47||o===48)return 'pfvigil';
  if(o>7&&o<47)return 'ostern';
  if(o>=49&&o<=55)return 'pfwoche';
  if(md==='08-01')return 'aug1';if(md==='07-02')return 'heims';if(md==='10-07')return 'rosenkranz';
  const m=md.slice(0,2);return m==='09'?'sept':m==='10'?'okt':(m>='05'&&m<='08')?'sommer':'sonst'}
/* Termin → {c,pid}; null = Basisdaten gelten */
function akTermin(e){
  if(e.act)return null;const n=e.n,so=kjWd(kjT(e.d))===0;
  if(/^Herz-Jesu-Freitag/.test(n)){const z=akZeit(e.d);return {c:'Herz-Jesu-Freitag',pid:AK_HJF[z]||(z==='heims'?AK_HJF.sommer:AK_HJF.sonst)}}
  if(/^Sühnenacht/.test(n)){const z=akZeit(e.d);return {c:'Sühnenacht',pid:AK_SN[z]||(z==='rosenkranz'?AK_SN.okt:AK_SN.sonst)}}
  if(/^Oktavtag von Weihnachten/.test(n))return {c:C_OKT,pid:so?'1enmOqZRCAodg0eIF8aP9lI0JKA8eRBm6':'1RZaPgXWrFE0__7coFe-CNW_Y13_n-4su'};
  if(e.pid)return null;
  if(n==='Jahresschlussandacht')return {c:AK_NEU[0].c,pid:AK_NEU[0].id};
  if(n==='Kreuzerhöhung')return {c:AK_NEU[1].c,pid:AK_NEU[1].id};
  if(n==='Kirchweihe der Lateranbasilika')return {c:'Kirchweihe',pid:'1a3z7HJHr8jF5Cd00HOJISnj0MqL2Z9fI'}; // Plan vom 9.11.2025
  if(n==='Rosenkranzfest')return {c:'Rosenkranzsonntag',pid:'1DSh_bFN6oL0_AdZLKeO9Zza9YCj-_HTc'};
  return null}
/* nur setzen, wenn es den Plan im Archiv gibt */
const akFix=(e,has)=>{const x=akTermin(e);return x&&has(x.pid)?{...e,...x}:e};
/* Asperges / Vidi aquam nur am Sonntag (Festregel Matthias; in den Fronleichnam-Plänen steht «SO: Asperges»). Nur für Vorschläge und geladene Vorlagen. */
function aspergesRegel(rows,ev){
  if(!ev||ev.act||!ev.d||ev.d<TODAY||kjWd(kjT(ev.d))===0)return rows;
  const out=rows.filter(r=>!/^(SO:\s*)?(Asperge|Vidi aquam)/i.test(String(r.p||'').trim()));return out.length===rows.length?rows:out}
const akN=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
function archivKorrektur(D){
  if(D._ak)return D;D._ak=true;D.plans=D.plans||[];
  D.plans.forEach(p=>{if(AK_TYP[p.id])p.c=AK_TYP[p.id]});
  const ids=new Set(D.plans.map(p=>p.id));if(D.plans.length)AK_NEU.forEach(p=>{if(!ids.has(p.id))D.plans.push(p)});
  /* Fest-Zuordnung der Gesänge neu ableiten: Oktavtag statt bzw. neben dem Sonntag */
  const sung=c=>{const l=D.plans.filter(p=>p.c===c).flatMap(p=>p.r.map(r=>akN(r[4])));return nm=>{const k=akN(nm).slice(0,12);return k.length>=6&&l.some(x=>x.includes(k))}};
  if(D.plans.some(p=>p.c===C_OKT)){const okt=sung(C_OKT),sio=sung(C_SIO);
    (D.chants||[]).forEach(c=>{if(!(c[10]||[]).includes(C_SIO)||!okt(c[2]))return;const f=c[10].filter(x=>x!==C_SIO||sio(c[2]));if(!f.includes(C_OKT))f.push(C_OKT);c[10]=f})}
  return D}
/* im Register gespeicherte Zuordnungen von vor der Korrektur mitziehen (z. B. «Vidérunt omnes») */
const akFe=(fe,fe0,upd)=>Array.isArray(fe)&&fe.includes(C_SIO)&&!fe.includes(C_OKT)&&fe0.includes(C_OKT)&&String(upd||'')<'2026-12-29'?[...fe.filter(x=>x!==C_SIO||fe0.includes(C_SIO)),C_OKT]:fe;
archivKorrektur(D);
