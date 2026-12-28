'use strict';
const scope = self.registration.scope;
const prefix = 'constela-pwa-shell:' + scope + ':';
const cacheName = prefix + '0.10.0';
const url = path => new URL(path, scope).href;
const indexURL = url('./index.html');
const rootURL = url('./');
const manifestURL = url('./manifest.webmanifest');
const assets = [
  indexURL, manifestURL,
  ...['icon-192', 'icon-512', 'maskable-512', 'apple-touch-icon', 'favicon-32'].map(name => url('./icons/' + name + '.png'))
];
const knownAssets = new Set(assets);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(href => new Request(href, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  // Only known public app-shell paths. Never intercept or persist API requests or the user's data.
  if (req.method !== 'GET' || new URL(req.url).origin !== new URL(scope).origin) return;
  const href = req.url;
  if (req.mode === 'navigate' && (href === rootURL || href === indexURL)){
    event.respondWith((async () => {
      try {
        const response = await fetch(req);
        if (response.ok) return response;
      } catch (_) {}
      return (await caches.match(indexURL, {cacheName})) || Response.error();
    })());
  } else if (knownAssets.has(href)){
    event.respondWith((async () => (await caches.match(href, {cacheName})) || fetch(req))());
  }
});
