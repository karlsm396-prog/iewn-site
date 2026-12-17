const V = '0.48.17';
const SHELL = 'iewn-shell-v' + V;
const FILES = ['./index.html?v=' + V, './app.js?v=' + V, './styles.css?v=' + V, './public.css?v=' + V, './manifest.webmanifest?v=' + V, './img/icon.svg', './img/icon-180.png?v=' + V, './scales.js?v=' + V, './map.js?v=' + V, './charts.js?v=' + V, './charts/basemap.json?v=' + V, './map/coast.json?v=' + V, './map/counties.json?v=' + V];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('iewn-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => caches.match(e.request)));
});
