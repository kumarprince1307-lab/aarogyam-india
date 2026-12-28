/* Aarogyam India - Universal High-Performance Service Worker (PWA Builder 100% Compliant)
   Scope: /
   Features:
   - Deep Precache Shell & Offline Fallback (/offline.html)
   - Stale-While-Revalidate for JSON Catalog & Configurations (0ms load)
   - Cache-First for static assets, WebP images, Audio Previews & Fonts
   - IndexedDB & Media Cache for zero-egress offline eBook reading
   - Web Push Notifications ('push' & 'notificationclick')
   - Strict isolation for Admin Panel (/admin/*)
*/

const STATIC_CACHE = 'aarogyam-public-static-v338.0';
const AUTO_UPDATE_BROADCAST = true;
const PAGES_CACHE = 'aarogyam-public-pages-v280.0';
const MEDIA_CACHE = 'aarogyam-public-media-v5.0';
const OFFLINE_URL = '/offline.html';


const PRECACHE_SHELL = [
  '/',
  '/index.html',
  '/aarogyam-app.html',
  '/offline.html',
  '/manifest.json',
  '/aarogyam-sakhi.html',
  '/pages/myteam.html',
  '/pages/myteam-dairy.html',
  '/pages/myteam-bahikhata.html',
  '/pages/myteam-followup.html',
  '/pages/myteam-todo.html',
  '/ucas/index.html',
  '/categories/health.html',
  '/tube.html',
  '/ebooks/ebook.html',
  '/weather.html',
  '/mandi.html',
  '/krishi-panchang.html',
  '/ebooks/index.html',
  '/ebooks/kharif-master-guide-2026.html',
  '/ebooks/kheti-dr.html',
  '/ebooks/book-landing.html',
  '/ebooks/my-library.html',
  '/ebooks/cart.html',
  '/ebooks/reader.html',
  '/bundle.html',
  '/css/bundle-landing.css',
  '/js/bundle-landing.js',
  '/data/book-bundles.json',
  '/css/style.css',
  '/css/home-revamp.css',
  '/css/landingpage.css',
  '/css/my-library.css',
  '/css/ebook.css',
  '/css/book-landing.css',
  '/css/universal-nav-drawer.css',
  '/css/aarogyam-sakhi-ai.css',
  '/css/premium-mobile-ui.css',
  '/js/public-pwa.js',
  '/js/sakhi-panchang-engine.js?v=20261030_v16_panchang_fix',
  '/js/sakhi-moderation-engine.js',
  '/js/sakhi-desi-nlp.js',
  '/js/sakhi-smart-upgrade-v3.js',
  '/js/sakhi-team-lead-bridge.js',
  '/js/sakhi-consultation-flow.js',
  '/data/sakhi-2026-extension.json',
  '/js/aarogyam-sakhi-ai.js',
  '/js/sakhi-persona-engine.js',
  '/js/sakhi-tutorial-guide.js',
  '/js/sakhi-notification-engine.js',
  '/js/sakhi-knowledge-vault-v2.js',
  '/js/universal-nav-drawer.js',
  '/js/viral-share-engine.js',
  '/js/global-guest-modal.js',
  '/js/team-security-guard.js',
  '/js/smart-etailer-engine.js',
  '/js/khatabook-pro-engine.js',
  '/js/team-network-engine.js',
  '/js/india-states-districts.js',
  '/js/free-lead-gen-engine.js',
  '/free-lead-form.html',
  '/pages/myteam-leads.html',
  '/js/myteam-tour.js',
  '/js/universal-walkthrough-tour.js',
  '/js/audio-greeting-engine.js',
  '/js/image-lightbox-viewer.js',
  '/js/universal-preview-gallery-lightbox.js',
  '/js/book-marketing-card.js',
  '/js/recent-purchase-toast.js',
  '/js/universal-book-landing.js',
  // Dynamic data catalogs excluded from static lock
  '/images/logo/logo.png',
  '/images/logo/favicon.png',
  '/images/logo/fevicon.png',
  '/images/icons/pwa-icon-192x192.png',
  '/images/icons/pwa-icon-512x512.png',
  '/images/icons/pwa-maskable-192x192.png',
  '/images/icons/pwa-maskable-512x512.png',
  '/images/books/kharif-master-guide-2026-cover.webp',
  '/images/books/fasal-ka-doctor-cover.webp',
  '/images/banners/aarogyam-app-og.webp'
];

// 0. MESSAGE: Instant Skip Waiting trigger from client
self.addEventListener('message', (event) => {
  if (event.data && (event.data.action === 'skipWaiting' || event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

// 1. INSTALL: Precache App Shell & Core Assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[Aarogyam PWA SW] Precaching Public App Shell V1.3');
      return cache.addAll(PRECACHE_SHELL).catch((err) => {
        console.warn('[Aarogyam PWA SW] Precache partial warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// 2. ACTIVATE: Cleanup Old Caches & Claim Clients
self.addEventListener('activate', (event) => {
  const allowedCaches = [STATIC_CACHE, PAGES_CACHE, MEDIA_CACHE];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => !allowedCaches.includes(name) && !name.startsWith('aarogyam-admin-'))
          .map((name) => {
            console.log('[Aarogyam PWA SW] Deleting obsolete cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      console.log('[Aarogyam PWA SW] Claiming clients for instant control');
      return self.clients.claim();
    }).then(() => {
      return self.clients.matchAll({ type: 'window' }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'SW_ACTIVATED', version: STATIC_CACHE });
        });
      });
    })
  );
});

// 3. FETCH STRATEGY: Stale-While-Revalidate for JSON / Cache First for Static & Media
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Exclude Admin Panel from Public SW
  if (url.pathname.startsWith('/admin') || url.pathname === '/admin.html') {
    return;
  }

  // Bypass Service Worker completely on localhost & 127.0.0.1 for zero-delay live development
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
    return;
  }

  // Network Only for External APIs (Supabase, Razorpay, Weather live queries if not cached)
  if (
    request.method !== 'GET' ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('razorpay.com') ||
    url.pathname.includes('/rest/v1/')
  ) {
    event.respondWith(fetch(request));
    return;
  }

  const isLiveEdit = url.searchParams.has('book_updated') || url.searchParams.has('t');

  // Navigation Requests (HTML Pages): Stale-While-Revalidate with Precache Instant Match (0ms Page Jumps)
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        // If live edit/preview or /pages/ or /tube.html or /categories/ or cart/legal pages, do network-first (instant updates, offline fallback)
        if (
          isLiveEdit ||
          url.pathname.startsWith('/pages/') ||
          url.pathname === '/tube.html' ||
          url.pathname.startsWith('/categories/') ||
          url.pathname === '/ebooks/cart.html' ||
          url.pathname === '/terms.html' ||
          url.pathname === '/disclaimer.html' ||
          url.pathname === '/' ||
          url.pathname === '/index.html' ||
          url.pathname === '/aarogyam-sakhi.html'
        ) {
          try {
            const netRes = await fetch(request, { cache: 'no-cache' });
            if (netRes && netRes.status === 200) {
              const clone = netRes.clone();
              caches.open(PAGES_CACHE).then((c) => c.put(request, clone));
            }
            return netRes;
          } catch (e) { }
        }

        const pagesCache = await caches.open(PAGES_CACHE);
        const staticCache = await caches.open(STATIC_CACHE);

        // 1. Check runtime pages cache
        let cachedPage = await pagesCache.match(request);
        // 2. Check static precache shell
        if (!cachedPage) {
          cachedPage = await staticCache.match(request);
        }
        // 3. Clean URL extension check
        if (!cachedPage && !url.pathname.endsWith('.html')) {
          cachedPage = (await pagesCache.match(url.pathname + '.html')) || (await staticCache.match(url.pathname + '.html'));
        }
        // 4. Root index check
        if (!cachedPage && (url.pathname === '/' || url.pathname === '/index.html')) {
          cachedPage = (await staticCache.match('/index.html')) || (await staticCache.match('/'));
        }

        // Background revalidation fetch (non-blocking)
        const bgFetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              pagesCache.put(request, clone);
            }
            return networkResponse;
          })
          .catch(() => null);

        // If page is cached, RETURN IMMEDIATELY (0ms jump!)
        if (cachedPage) {
          event.waitUntil(bgFetchPromise);
          return cachedPage;
        }

        // If not cached, wait for network fetch
        const netResponse = await bgFetchPromise;
        if (netResponse) return netResponse;

        // Fallback to offline page
        const cachedOffline = await staticCache.match(OFFLINE_URL);
        return cachedOffline || new Response('Offline - Aarogyam India', {
          headers: { 'Content-Type': 'text/html' }
        });
      })()
    );
    return;
  }

  // CSS, JS, JSON, Config & Data: Stale-While-Revalidate with Zero-Latency Local Match
  if (
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.json') ||
    url.pathname.startsWith('/data/') ||
    url.pathname.includes('site-pages-config') ||
    url.pathname.includes('universal-promotions') ||
    url.pathname.includes('universal-book-landing') ||
    url.searchParams.has('v')
  ) {
    // If live edit/preview query or core commerce/bridge JS/CSS/data: Network First (instant updates, offline fallback)
    if (
      isLiveEdit ||
      url.pathname.includes('smart-etailer-engine.js') ||
      url.pathname.includes('smart-etailer.css') ||
      url.pathname.includes('universal-nav-drawer.css') ||
      url.pathname.includes('khatabook-pro-engine.js') ||
      url.pathname.includes('team-network-engine.js') ||
      url.pathname.includes('myteam-tour.js') ||
      url.pathname.includes('team-security-guard.js') ||
      url.pathname.includes('session.js') ||
      url.pathname.includes('reader.js') ||
      url.pathname.includes('audio-book-engine.js') ||
      url.pathname.includes('my-library.js') ||
      url.pathname.includes('download.js') ||
      url.pathname.includes('global-guest-modal.js') ||
      url.pathname.includes('device-session-guard.js') ||
      url.pathname.includes('universal-nav-drawer.js') ||
      url.pathname.includes('supabase.js') ||
      url.pathname.includes('admin-api.js') ||
      url.pathname.includes('admin-router.js') ||
      url.pathname.includes('admin-pages-surveys.js') ||
      url.pathname.includes('admin-pages-smart-etailer.js') ||
      url.pathname.includes('live-page-cms-bridge.js') ||
      url.pathname.includes('universal-video-loader.js') ||
      url.pathname.includes('webinar-recordings.json') ||
      url.pathname.includes('universal-book-landing.js') ||
      url.pathname.includes('bundle-landing.js') ||
      url.pathname.includes('dual-whatsapp-order.js') ||
      url.pathname.includes('netsurf-products-catalog.js') ||
      url.pathname.includes('universal-promotions') ||
      url.pathname.includes('aarogyam-promotion-gateway.js') ||
      url.pathname.includes('netsurf-career.js') ||
      url.pathname.includes('pathfinder-quarter') ||
      url.pathname.includes('cart.js') ||
      url.pathname.includes('home-revamp.css') ||
      url.pathname.includes('netsurf-career.css') ||
      url.pathname.includes('netsurf-products-master.json') ||
      url.pathname.includes('aarogyam-sakhi-ai.js') ||
      url.pathname.includes('sakhi-smart-upgrade-v3.js') ||
      url.pathname.includes('sakhi-consultation-flow.js') ||
      url.pathname.includes('sakhi-2026-extension.json') ||
      url.pathname.includes('sakhi-master-200-qa.json') ||
      url.pathname.includes('sakhi-master-knowledge.json') ||
      url.pathname.includes('sakhi-products-knowledge.json') ||
      url.pathname.includes('krishi-ai-knowledge.json') ||
      url.pathname.includes('sakhi-tutorial-guide.js') ||
      url.pathname.includes('sakhi-persona-engine.js') ||
      url.pathname.includes('sakhi-desi-nlp.js') ||
      url.pathname.includes('sakhi-knowledge-vault-v2.js') ||
      url.pathname.includes('sakhi-vision-engine.js') ||
      url.pathname.includes('universal-nav-drawer.js') ||
      url.pathname.includes('universal-nav-drawer.css') ||
      url.pathname.includes('smart-etailer-engine.js') ||
      url.pathname.includes('khatabook-pro-engine.js') ||
      url.pathname.includes('team-network-engine.js') ||
      url.pathname.includes('smart-etailer.css') ||
      url.pathname.includes('user-notifications.js') ||
      url.pathname.includes('public-pwa.js') ||
      url.pathname.includes('live-toast-engine.js') ||
      url.pathname.includes('recent-purchase-toast.js') ||
      url.pathname.includes('aarogyam-telemetry.js') ||
      url.pathname.includes('ai-user-intent-brain.js') ||
      url.pathname.includes('store-shelves-config.json') ||
      url.pathname.includes('viral-share-engine.js') ||
      url.pathname.includes('site-pages-config.json')
    ) {
      event.respondWith(
        fetch(request, { cache: 'no-cache' })
          .then((netRes) => {
            if (netRes && netRes.status === 200) {
              const clone = netRes.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(request, clone));
            }
            return netRes;
          })
          .catch(async () => {
            const cache = await caches.open(STATIC_CACHE);
            return (await cache.match(request)) || new Response('', { status: 408, statusText: 'Offline' });
          })
      );
      return;
    }

    // Standard CSS/JS/JSON: Stale-While-Revalidate (0ms cached render + background refresh)
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          const fetchPromise = fetch(request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => cachedResponse);

          return cachedResponse || fetchPromise;
        });
      })
    );
    return;
  }

  // Media (Images, WebP, MP3 Previews, Fonts): Stale-While-Revalidate with Auto-Refresh & Version-Aware Network-First
  if (
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/audio/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.match(/\.(webp|jpg|jpeg|png|gif|svg|mp3|woff2|woff|ttf)$/i)
  ) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then((mediaCache) => {
        // Versioned media query (?book_updated=... or ?v=... or ?t=...): Fetch Network-First so edits update instantly worldwide
        if (url.searchParams.has('book_updated') || url.searchParams.has('v') || url.searchParams.has('t')) {
          return fetch(request)
            .then((networkMedia) => {
              if (networkMedia && networkMedia.status === 200) {
                mediaCache.put(request, networkMedia.clone());
              }
              return networkMedia;
            })
            .catch(async () => {
              return (await mediaCache.match(request)) || new Response('', { status: 408, statusText: 'Media Offline' });
            });
        }

        // Standard unversioned media: Stale-While-Revalidate (0ms cached render + background fetch for auto-refresh)
        return mediaCache.match(request).then((cachedMedia) => {
          const fetchPromise = fetch(request).then((networkMedia) => {
            if (networkMedia && networkMedia.status === 200) {
              mediaCache.put(request, networkMedia.clone());
            }
            return networkMedia;
          }).catch(() => cachedMedia);

          return cachedMedia || fetchPromise;
        });
      })
    );
    return;
  }

  // Standard Static Assets: Cache First with Background Update Fallback
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(request).then((freshResponse) => {
          if (freshResponse && freshResponse.status === 200) {
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, freshResponse));
          }
        }).catch(() => { });
        return cachedResponse;
      }

      return fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseToCache));
        }
        return networkResponse;
      }).catch(() => {
        return new Response('', { status: 408, statusText: 'Offline' });
      });
    })
  );
});

// 4. PUSH NOTIFICATIONS: Handles background push messages
self.addEventListener('push', (event) => {
  let data = { title: 'आरोग्यम इंडिया 🌾', body: 'फसल सुरक्षा व नई सलाह देखें!', url: '/' };
  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }

  const origin = self.location ? self.location.origin : 'https://aarogyamindia.online';
  const iconUrl = (data.icon && data.icon.startsWith('http')) ? data.icon : (origin + (data.icon || '/images/icons/pwa-icon-192x192.png'));
  const badgeUrl = origin + '/images/icons/badge-silhouette-96x96.png';

  const options = {
    body: data.body || '',
    icon: iconUrl,
    badge: badgeUrl,
    tag: data.tag || ('aarogyam_wakeup_' + (data.id || 'push') + '_' + Date.now()),
    renotify: true,
    requireInteraction: true, // Wakes up Android screen & stays until dismissed
    silent: false,
    color: '#f97316', // Aarogyam Kesariya Orange header accent
    vibrate: [300, 100, 400, 100, 300], // Strong vibration pattern
    data: {
      url: data.url || '/'
    }
  };

  // Only attach image if it is a valid non-empty string
  if (data.image && typeof data.image === 'string' && data.image.trim()) {
    options.image = data.image.startsWith('http') ? data.image : (origin + data.image);
  }

  // Bulletproof showNotification with safe fallback
  const promiseChain = self.registration.showNotification(data.title || 'आरोग्यम इंडिया 🌾', options)
    .catch((err) => {
      console.warn('[SW Push] Full notification failed, trying simple fallback:', err);
      return self.registration.showNotification(data.title || 'आरोग्यम इंडिया 🌾', {
        body: data.body || '',
        icon: iconUrl,
        badge: badgeUrl,
        tag: options.tag,
        renotify: true,
        requireInteraction: true,
        vibrate: [300, 100, 300],
        data: { url: data.url || '/' }
      });
    });

  event.waitUntil(promiseChain);
});

// 5. NOTIFICATION CLICK: Open URL on notification tap
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'close') return;

  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    Promise.all([
      fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/rpc/log_user_behavior', {
        method: 'POST',
        headers: {
          'apikey': 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU',
          'Authorization': 'Bearer sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_event_type: 'notification_click',
          p_target_id: String(event.notification.tag || 'push_notif').slice(0, 120),
          p_target_title: String(event.notification.title || 'Push Notification').slice(0, 200),
          p_category: 'Notification',
          p_page_path: String(targetUrl).slice(0, 240)
        })
      }).catch(() => {}),
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            if ('navigate' in client) {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
    ])
  );
});

// 6. MESSAGE: Handles SKIP_WAITING and cross-tab triggers
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const d = event.data.payload || {};
    self.registration.showNotification(d.title || 'आरोग्यम इंडिया 🌾', {
      body: d.body || '',
      icon: d.icon || '/images/icons/pwa-icon-192x192.png',
      badge: '/images/icons/pwa-icon-96x96.png',
      image: d.image || undefined,
      tag: d.tag || ('aarogyam_notif_' + Date.now()),
      renotify: true,
      vibrate: [200, 100, 200],
      data: {
        url: d.url || '/'
      }
    });
  }
});

// 7. PERIODIC BACKGROUND SYNC (Android PWA background checks)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'aarogyam-check-push') {
    event.waitUntil(checkAndDispatchBackgroundPush());
  }
});

async function checkAndDispatchBackgroundPush() {
  try {
    const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
    if (!res.ok) return;
    const json = await res.json();
    const pushConfig = json.mobile_push_config;
    if (!pushConfig || pushConfig.enabled === false) return;
    const queue = json.active_mobile_push_queue || [];
    if (queue.length === 0) return;

    const intervalHours = pushConfig.interval_hours !== undefined ? pushConfig.interval_hours : 3;
    const intervalMs = (intervalHours <= 0 ? 0 : intervalHours * 3600 * 1000);
    const now = Date.now();
    const dispatchedAt = pushConfig.dispatched_at ? new Date(pushConfig.dispatched_at).getTime() : now;

    let eligibleCount = 1;
    if (intervalMs > 0 && dispatchedAt > 0 && now >= dispatchedAt) {
      eligibleCount = Math.floor((now - dispatchedAt) / intervalMs) + 1;
    } else if (intervalMs <= 0) {
      eligibleCount = queue.length;
    }
    eligibleCount = Math.max(1, Math.min(eligibleCount, queue.length));
    const targetToast = queue[eligibleCount - 1];
    if (targetToast) {
      await self.registration.showNotification(targetToast.title || 'आरोग्यम इंडिया 🌾', {
        body: targetToast.message || '',
        icon: targetToast.image || '/images/icons/pwa-icon-192x192.png',
        badge: '/images/icons/pwa-icon-96x96.png',
        image: targetToast.image || undefined,
        tag: 'aarogyam_bg_push_' + (targetToast.id || 'now'),
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: targetToast.action_url || '/' }
      });
    }
  } catch (e) { }
}
