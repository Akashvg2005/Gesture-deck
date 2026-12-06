const CACHE_NAME = 'gesturedeck-offline-v2';

const PRECACHE_REL = [
  '',
  'index.html',
  'mediapipe/models/hand_landmarker.task',
  'mediapipe/models/face_landmarker.task',
  'mediapipe/wasm/vision_wasm_internal.js',
  'mediapipe/wasm/vision_wasm_internal.wasm',
];

function scopedUrls() {
  const scope = self.registration.scope;
  return PRECACHE_REL.map((rel) => new URL(rel, scope).href);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(scopedUrls()))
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

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache converter API endpoints
  if (
    url.pathname.endsWith('/health') ||
    url.pathname.endsWith('/convert') ||
    url.pathname.endsWith('/notes')
  ) {
    return;
  }

  // Network-first for HTML navigation so fresh deploys load immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached ?? caches.match(new URL('index.html', self.registration.scope).href);
        }),
    );
    return;
  }

  // Cache-first for static assets, hashed bundles, and MediaPipe WASM/models
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    }),
  );
});
