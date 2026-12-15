// Permite abrir la app sin internet. Los diseños del servidor siempre se piden en línea.
var CACHE = 'stencil-v2';
var FILES = ['./', 'app.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'vendor/jspdf.umd.min.js'];
var BASE = new URL('./', self.registration.scope).pathname;
var SHELL = FILES.map(function (f) { return new URL(f, self.registration.scope).pathname; });
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf(BASE + 'api/') === 0) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok && SHELL.indexOf(u.pathname) >= 0) { var c = r.clone(); caches.open(CACHE).then(function (k) { k.put(e.request, c); }); }
    return r;
  }).catch(function () {
    return caches.match(e.request).then(function (r) { return r || caches.match('./'); });
  }));
});
