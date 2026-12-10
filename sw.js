const CACHE_NAME = 'market-opening-shell-v3';
const SHELL = ['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('market-opening-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Canal compatível para a página solicitar notificações pelo Service Worker.
self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type !== 'SHOW_NOTIFICATION') return;
  event.waitUntil(self.registration.showNotification(data.title || 'MARKET OPENING', {
    body: data.body || 'Evento econômico próximo.',
    icon: './icons/icon-192.png', badge: './icons/icon-192.png',
    tag: data.tag || 'market-opening-event', renotify: false,
    requireInteraction: true, timestamp: Date.now(), vibrate: [180,80,180],
    data: { url: data.url || './', eventId: data.eventId || null }
  }));
});

// Preparado para push futuro. GitHub Pages sozinho não envia nem agenda push.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch (_) { data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'MARKET OPENING', {
    body: data.body || 'Há uma atualização de mercado.',
    icon: './icons/icon-192.png', badge: './icons/icon-192.png',
    tag: data.tag || 'market-opening-push', renotify: false,
    requireInteraction: true, timestamp: Date.now(),
    data: { url: data.url || './', eventId: data.eventId || null }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const rawTarget = event.notification.data && event.notification.data.url ? event.notification.data.url : './';
  const targetUrl = new URL(rawTarget, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
      for (const client of clients) {
        if (new URL(client.url).origin !== self.location.origin) continue;
        if ('navigate' in client && client.url !== targetUrl) {
          try { await client.navigate(targetUrl); } catch (_) {}
        }
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Não interceptar chamadas do Google Apps Script nem endpoints Google.
  if (url.pathname.includes('/macros/') || url.hostname.includes('googleusercontent.com')) return;

  event.respondWith(
    fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
      return Response.error();
    })
  );
});
