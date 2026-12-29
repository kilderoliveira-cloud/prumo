'use strict';

const scope = new URL(self.registration.scope);
const index = new URL('index.html', scope);
const cachePrefix = 'prumo-shell:' + scope.pathname + ':';
const cacheName = cachePrefix + 'v11';
const assets = ['prumo-assets/prumo-logo.png','prumo-assets/prumo-symbol.png','prumo-assets/offshore-welcome.webp'].map(path=>new URL(path, scope));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await Promise.all([index,...assets].map(url=>cache.add(new Request(url, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if(request.method==='GET' && assets.some(asset=>asset.href===url.href)){
    event.respondWith((async()=>{const cached=await caches.match(url,{cacheName});return cached||fetch(request)})());
    return;
  }
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== scope.origin ||
      (url.pathname !== scope.pathname && url.pathname !== index.pathname)) return;
  event.respondWith(openPrumo());
});

async function openPrumo() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(index, { cache: 'no-cache', signal: controller.signal });
    if (response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
      try {
        const cache = await caches.open(cacheName);
        await cache.put(index, response.clone());
      } catch (_) {
        // A storage failure must not prevent opening the online page.
      }
      return response;
    }
  } catch (_) {
    // Connection lost, or too slow: use the offline copy.
  } finally {
    clearTimeout(timer);
  }
  const cached = await caches.match(index, { cacheName });
  return cached || new Response('Abra o Prumo com internet para preparar o modo offline.', {
    status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}
