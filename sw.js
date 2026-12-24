// Guarda la app completa en el teléfono para que abra sin internet. Cada versión se guarda entera: nunca mezcla archivos viejos y nuevos.
const VERSION = '9c94f32127', CACHE = 'mvf-asistencia-' + VERSION, ARCHIVOS = ["./","anim.js","app-logo.png","app.js","estilo.css","icono.png","mapa.js","web.js"];
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(ARCHIVOS.map(async a => { const r = await fetch(`${a}?v=${VERSION}`, { cache: 'reload' }); if (!r.ok) throw new Error(a); await cache.put(a, r); }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const c of await caches.keys()) if (c.startsWith('mvf-asistencia-') && c !== CACHE) await caches.delete(c);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // Google y los mapas van directo
  e.respondWith((async () => (await (await caches.open(CACHE)).match(e.request.mode === 'navigate' ? './' : url.origin + url.pathname)) || fetch(e.request))());
});
