/* ---------- Netzstatus: grün = Internet erreichbar (WLAN oder Hotspot), rot = offline ---------- */
/* navigator.onLine meldet auch «online», wenn das WLAN keinen Internetzugang hat (Hotspot ohne Daten) – deshalb zusätzlich eine echte Anfrage.
   Die Anfrage geht an Google (no-cors, die Antwort selbst ist egal): sie umgeht den Service-Worker, der Anfragen der App sonst aus dem Cache beantworten würde. */
const NET={ok:true,t:null};
function netShow(){const e=document.getElementById('net');if(!e)return;e.className='net '+(NET.ok?'on':'off');
  e.title=NET.ok?'Internet erreichbar (WLAN oder Hotspot)':'Kein Internet – WLAN oder Hotspot des Handys prüfen. Gespeicherte Daten sind weiter nutzbar.';
  e.innerHTML='<i></i><span>'+(NET.ok?'Online':'Offline')+'</span>'}
async function netCheck(){
  let ok=false;
  if(typeof navigator!=='undefined'&&navigator.onLine===false)ok=false;
  else{try{const c=new AbortController(),t=setTimeout(()=>c.abort(),6000);
      await fetch('https://www.googleapis.com/drive/v3/about?fields=kind&_='+Date.now(),{mode:'no-cors',cache:'no-store',signal:c.signal});clearTimeout(t);ok=true}catch(e){ok=false}}
  if(ok!==NET.ok||!NET.shown){NET.ok=ok;NET.shown=true;netShow();if(ok&&typeof flush==='function'&&dirty.size){try{flush()}catch(e){}}
    if(ok&&typeof offlineAuto==='function')setTimeout(()=>offlineAuto(),8000);}
  return ok}
function netInit(){
  netShow();netCheck();
  window.addEventListener('online',netCheck);window.addEventListener('offline',()=>{NET.ok=false;netShow()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)netCheck()});
  setInterval(()=>{if(!document.hidden){netCheck();if(typeof offlineAuto==='function')offlineAuto()}},15000)}
