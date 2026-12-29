// Guarda o app no celular para abrir sem internet. Com internet, busca sempre a versão mais nova.
const CACHE='diario-llk-v5';
const ARQ=['./','index.html','estilo.css','app.js','presenca.js','acesso.js','planilha.js','github.js','relatorio.js','jspdf.umd.min.js','manifest.webmanifest','icone-192.png','icone-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARQ)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('diario-llk-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const salvo=await c.match(e.request,{ignoreSearch:true});
    const rede=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(!salvo)return rede;
    rede.catch(()=>{});
    return Promise.race([rede.catch(()=>salvo),new Promise(ok=>setTimeout(()=>ok(salvo),2500))]);
  })());
});
