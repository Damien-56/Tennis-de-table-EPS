'use strict';
let installPrompt, waitingWorker, updating = false;
addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPrompt=event;document.getElementById('install').hidden=false;
});
document.getElementById('install').addEventListener('click',async()=>{
  if(!installPrompt)return;
  await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;
  document.getElementById('install').hidden=true;
});
addEventListener('appinstalled',()=>{document.getElementById('install').hidden=true;installPrompt=null;});
document.getElementById('apply-update').addEventListener('click',async()=>{
  try {
    await saveDraftFields();
    if(busy){showError(new Error('Attendre la fin de l’enregistrement avant la mise à jour.'));return;}
    updating=true;waitingWorker?.postMessage({type:'SKIP_WAITING'});
  } catch(error) { showError(error); }
});
function offerUpdate(worker){waitingWorker=worker;document.getElementById('update').hidden=false;}
if('serviceWorker'in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updating)location.reload();});
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(async registration=>{
    if(registration.waiting)offerUpdate(registration.waiting);
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)offerUpdate(worker);});
    });
    await navigator.serviceWorker.ready;
    const status=document.createElement('span');status.id='offline-ready';status.textContent='Hors connexion prêt';
    document.querySelector('.status-bar').appendChild(status);
  }).catch(()=>{
    const status=document.createElement('span');status.textContent='Hors connexion indisponible · réessayer en ligne';
    document.querySelector('.status-bar').appendChild(status);
  });
}
