/* --- Start --- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){S.tab=b.dataset.tab;render();scrollTo(0,0)}});
// Start: Kirchenjahr, Monat und Termin nach dem heutigen Datum (nächster Sonntag/Fest). Läuft die App über einen Tageswechsel hinweg
// offen (installierte App), wird beim Zurückkehren neu gesetzt.
let _kjDay='';
function kjToday(init){
  const d=new Date(),today=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  if(_kjDay===today)return false;_kjDay=today;
  const nx=EV.find(e=>e.d>=today&&e.a==='Sonntag')||EV[0];
  S.kj=nx.kj;S.month=String(d.getMonth()+1);if(init){S.sel=nx.key;S.tab='kj'}
  return true}
kjToday(true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&kjToday(false)&&S.tab==='kj'&&!busy())render()});
render();
shadowAll();
initDb();
netInit();
