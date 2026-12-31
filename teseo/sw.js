/* Caché del recorrido del Teseo y EP-7.
   Imágenes, modelos, música y three.js: se sirven desde la caché al instante y se actualizan en segundo plano.
   Las páginas (html, js y datos json propios): primero la red, para ver siempre la última versión; la caché si no hay conexión. */
const C='teseo-v2'; /* subirlo cuando un dato o modelo cambie de forma incompatible: borra lo guardado */
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('teseo-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{ const r=e.request; if(r.method!=='GET') return; const u=new URL(r.url);
  const asset=/\.(png|jpe?g|webp|gif|mp3|ogg|glb|woff2?)$/i.test(u.pathname)||/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/.test(u.host);
  if(asset){ e.respondWith(caches.open(C).then(c=>c.match(r).then(hit=>{ const net=fetch(r).then(res=>{ if(res&&(res.ok||res.type==='opaque')) c.put(r,res.clone()); return res; }).catch(()=>hit); return hit||net; }))); return; }
  if(u.origin===location.origin) e.respondWith(fetch(r).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(C).then(c=>c.put(r,cp)); } return res; }).catch(()=>caches.match(r)));
});
