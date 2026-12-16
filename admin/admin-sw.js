/* Aarogyam India Admin - Isolated Service Worker (V78) */

const CACHE_NAME = 'aarogyam-admin-shell-v101';

const OFFLINE_FALLBACK = '/admin/offline.html';

const APP_SHELL_ASSETS = [
  '/admin/index.html',
  '/admin/ai-brain.html',
  '/admin/tube-studio.html',
  '/admin/page-studio.html',
  '/admin/page-editor.html',
  '/admin/offline.html',
  '/admin/admin-manifest.json',
  '/css/admin-panel.css',
  '/css/admin-components.css',
  '/images/logo/fevicon.png',
  '/images/logo/logo.png'
];

// Install: Skip waiting immediately
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Admin SW] Caching Admin App Shell assets');
      return cache.addAll(APP_SHELL_ASSETS).catch((err) => {
        console.warn('[Admin SW] Cache on install warning:', err);
      });
    })
  );
});

// Activate: Clean up old admin caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith('aarogyam-admin-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => {
      console.log('[Admin SW] Claiming clients for immediate control');
      return self.clients.claim();
    })
  );
});

// Message listener for instant skip waiting
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Fetch: Strategy Implementation
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Localhost development: Always Network-first / Network-only with valid Response fallback
  if (['localhost', '127.0.0.1'].includes(url.hostname)) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response('', { status: 408, statusText: 'Dev Offline' });
      })
    );
    return;
  }

  // 1. Live Database & Supabase APIs: ALWAYS Network Only
  if (url.hostname.includes('supabase.co') || url.pathname.includes('/rest/v1/')) {
    event.respondWith(fetch(request));
    return;
  }

  // 2. CRITICAL: ALL Admin scripts (/js/admin-*.js), configs (/data/*) and APIs (/api/*) MUST BE ALWAYS NETWORK-ONLY NO-CACHE!
  if (url.pathname.includes('/js/admin-') || url.pathname.includes('/data/') || url.pathname.includes('/api/')) {
    event.respondWith(fetch(request, { cache: 'no-cache' }));
    return;
  }

  // 2. Navigation Requests (HTML pages): Network First (revalidated), fallback to cached shell / offline page
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cachedIndex = await cache.match('/admin/index.html');
          if (cachedIndex) return cachedIndex;
          const cachedOffline = await cache.match(OFFLINE_FALLBACK);
          return cachedOffline || new Response('Offline Mode — Admin Panel', { headers: { 'Content-Type': 'text/html' } });
        })
    );
    return;
  }

  // 3. Static Assets (CSS, JS, Images, Fonts): Network First, fallback to cache
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && request.method === 'GET') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) return cachedResponse;
        return new Response('', { status: 408, statusText: 'Offline' });
      })
  );
});

// Background Push & Click Support inside Admin Scope
self.addEventListener('push', (event) => {
  let data = { title: 'आरोग्यम इंडिया 🌾', body: 'नई सूचना प्राप्त हुई है!', url: '/admin/' };
  try {
    if (event.data) data = event.data.json();
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }
  const origin = self.location ? self.location.origin : 'https://aarogyamindia.online';
  const iconUrl = (data.icon && data.icon.startsWith('http')) ? data.icon : (origin + (data.icon || '/images/icons/pwa-icon-192x192.png'));
  const badgeUrl = origin + '/images/icons/badge-silhouette-96x96.png';
  const tag = data.tag || ('aarogyam_admin_push_' + Date.now());
  event.waitUntil(
    self.registration.showNotification(data.title || 'आरोग्यम इंडिया 🌾', {
      body: data.body || '',
      icon: iconUrl,
      badge: badgeUrl,
      tag,
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 100, 400, 100, 300],
      data: { url: data.url || '/admin/' }
    }).catch(() => {})
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/admin/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          if ('navigate' in c) c.navigate(targetUrl);
          return c.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
