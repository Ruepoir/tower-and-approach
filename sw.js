const C='tower-v1';   // saved maps live in this cache too: keep the name across updates
const APP=['./','index.html','icon.png','manifest.json','css/style.css','js/types.js','js/core.js','js/map.js','js/air.js','js/ground.js','js/ui.js','js/menus.js','js/icons.js','js/models.js','js/view3d.js','js/scenery.js','js/detail.js','js/vendor/three.min.js','data/airports.json','data/coast.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(APP)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),own=u.origin===location.origin&&!u.pathname.includes('/models/');
  const save=res=>{if(res.ok){const copy=res.clone();caches.open(C).then(c=>c.put(r,copy))}return res};
  // the game itself: newest if online, saved copy if not. Map tiles: saved copy first.
  e.respondWith(own?fetch(r,{cache:'no-cache'}).then(save).catch(()=>caches.match(r,{ignoreSearch:true})):caches.match(r).then(h=>h||fetch(r).then(save)));
});
