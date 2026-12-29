const VERSION = 'agua-v3'; // súbela cada vez que cambies un archivo
const ARCHIVOS = ['./', 'index.html', 'manifest.json', 'assets/app.css', 'assets/icon-192.png', 'assets/icon-512.png',
  'js/app.js', 'js/core/db.js', 'js/core/api.js', 'js/core/sync.js', 'js/core/router.js', 'js/modules/config.js', 'js/modules/gestion.js', 'js/modules/socios.js', 'js/modules/tarjeta.js', 'js/core/util.js', 'js/core/printer.js', 'js/modules/cobros.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('agua-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
