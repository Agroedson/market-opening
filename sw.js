
const CACHE_NAME = 'market-opening-shell-v2';

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Instalação e cache dos arquivos principais
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

// Ativação e limpeza de caches antigos
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Recebe pedidos de notificação enviados pelo index.html
self.addEventListener('message', event => {
  const data = event.data || {};

  if (data.type !== 'SHOW_NOTIFICATION') return;

  const title = data.title || 'MARKET OPENING';

  const options = {
    body: data.body || 'Evento econômico próximo.',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: data.tag || 'market-opening-event',
    renotify: true,
    requireInteraction: true,
    data: {
      url: data.url || './',
      eventId: data.eventId || null
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Clique na notificação: abre ou focaliza o painel
self.addEventListener('notificationclick', event => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || './',
    self.location.origin
  ).href;

  event.waitUntil(
    self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(clientList => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) &&
            'focus' in client) {
          return client.focus();
        }
      }

      return self.clients.openWindow(targetUrl);
    })
  );
});

// Busca de arquivos e cache
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin
  ) return;

  // Não interceptar chamadas do Google Apps Script
  if (
    url.pathname.includes('/macros/') ||
    url.hostname.includes('googleusercontent.com')
  ) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME)
            .then(cache => cache.put(request, copy));
        }

        return response;
      })
      .catch(() => caches.match(request))
  );
});
