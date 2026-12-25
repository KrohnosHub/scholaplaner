/* Build 120: Hinweis «Neue Version verfügbar» für alle (auch Mitglieder). Vergleicht die laufende Build-Nummer mit version.txt auf dem Server (beim Start, beim Zurückkehren in die App, alle 10 Minuten) und reagiert, wenn der Service-Worker wechselt. Kein automatisches Neuladen (z. B. mitten im Auftritt). */
let APP_BUILD=parseInt('<!--BUILD-->',10)||0;
let _updShown=false,_updLast=0;
function updBanner(){
  if(_updShown||document.getElementById('updbar'))return;_updShown=true;
  const el=document.createElement('div');el.id='updbar';el.setAttribute('role','status');
  el.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:100000;background:#1f3a5f;color:#fff;border-radius:10px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 2px 12px rgba(0,0,0,.35);font-size:15px';
  el.innerHTML='<span>Neue Version des Planers verfügbar.</span><span style="display:flex;gap:6px"><button class="btn sm pri" data-u="go">Jetzt neu laden</button><button class="btn sm" data-u="x" aria-label="Später">Später</button></span>';
  el.onclick=e=>{const b=e.target.closest('[data-u]');if(!b)return;
    if(b.dataset.u==='x'){el.remove();_updShown=false;_updLast=Date.now()+30*60*1000;return}
    b.disabled=true;(async()=>{try{const r=await navigator.serviceWorker.getRegistration();if(r)await r.update()}catch(x){}location.reload()})()};
  document.body.appendChild(el)}
async function updCheck(force){
  try{
    if(!force&&Date.now()<_updLast+60*1000)return;_updLast=Date.now();
    if((typeof navigator!=='undefined'&&navigator.onLine===false)||_updShown)return;
    try{if(typeof navigator!=='undefined'&&'serviceWorker' in navigator){const r=await navigator.serviceWorker.getRegistration();if(r)r.update().catch(()=>{})}}catch(e){}
    const t=(await (await fetch('version.txt',{cache:'no-store'})).text()).trim();
    const v=parseInt(t,10);if(v&&APP_BUILD&&v>APP_BUILD)updBanner()
  }catch(e){}}
if(typeof navigator!=='undefined'&&'serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)updBanner()})}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')updCheck()});
if(typeof window!=='undefined')window.addEventListener('online',()=>updCheck());
setTimeout(()=>updCheck(true),4000);setInterval(()=>updCheck(),10*60*1000);
