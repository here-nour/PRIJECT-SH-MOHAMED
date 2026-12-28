const CACHE_NAME = 'mohamedgazia-shell-v6';

const APP_SHELL_ASSETS = [
  '/manifest.json',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/sheikh-portrait.jpg',
  '/assets/aistudio/______________9b6a6827.png',
  '/assets/logo-ivory-v2.webp',
];

const BYPASS_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'i.ytimg.com',
  'ytimg.com',
  'googlevideo.com',
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'api.aladhan.com',
  'huggingface.co',
  'hf.co',
  'xethub.hf.co',
  'soundcloud.com',
  'w.soundcloud.com',
  'sndcdn.com',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin video, Firebase, or prayer-times API calls
  if (BYPASS_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    return;
  }

  // Never intercept API endpoints, SEO endpoints, or admin routes
  if (
    url.origin === self.location.origin &&
    (url.pathname === '/api' ||
      url.pathname.startsWith('/api/') ||
      url.pathname === '/admin' ||
      url.pathname.startsWith('/admin/') ||
      url.pathname === '/sitemap.xml' ||
      url.pathname === '/robots.txt' ||
      url.pathname === '/sw.js')
  ) {
    return;
  }

  // Keep HTML navigations network-first so server-side SEO meta tags stay fresh,
  // and cache the latest successful public HTML page under "/" as offline fallback.
  if (request.mode === 'navigate') {
    const isSameOriginPublic =
      url.origin === self.location.origin &&
      url.pathname !== '/admin' &&
      !url.pathname.startsWith('/admin/') &&
      url.pathname !== '/api' &&
      !url.pathname.startsWith('/api/');

    event.respondWith(
      fetch(request)
        .then((response) => {
          const contentType = response?.headers?.get('content-type') || '';
          if (
            isSameOriginPublic &&
            response &&
            response.status === 200 &&
            response.type === 'basic' &&
            contentType.includes('text/html')
          ) {
            const clone = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put('/', clone))
              .catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // Cache-first only for same-origin static app-shell assets (JS/CSS/images/icons/fonts)
  if (
    url.origin === self.location.origin &&
    /\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const clone = response.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, clone))
                .catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);
      }),
    );
  }
});
