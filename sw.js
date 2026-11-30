'use strict';
const PREFIX = `tennis-de-table-eps:${encodeURIComponent(new URL(self.registration.scope).pathname)}:`;
const CACHE = `${PREFIX}0.2.2-__BUILD_ID__`;
const ASSETS = [
  './','index.html','styles.css','app.js','engine.js','model.js','storage.js','meetings.js','pwa.js',
  'catalog.json','manifest.webmanifest','icon.svg','icons/icon-192.png','icons/icon-512.png',
  'icons/maskable-512.png','icons/apple-touch-icon.png',
  'theme/eps-theme-boot.js','theme/eps-theme.css','theme/tokens.json','integration/eps-suite.json'
];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('message',event=>{if(event.data?.type === 'SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const response=await cache.match(event.request,{ignoreSearch:true});
    if(response)return response;
    try{return await fetch(event.request);}catch(error){
      if(event.request.mode==='navigate')return (await cache.match('index.html'))||Response.error();
      throw error;
    }
  })());
});
