/* WORD TIME PWA - Service Worker
 * 전략: 네트워크 우선(network-first) + 캐시 폴백(cache fallback)
 *  - 설치할 때는 꼭 필요한 작은 파일만 미리 받아 둡니다(21MB 오디오는 받지 않음).
 *  - 한 번 열어 본 파일(오디오 포함)은 그때그때 캐시에 저장해 두었다가,
 *    인터넷이 없거나 느릴 때 캐시에서 바로 꺼내 씁니다.
 */
const CACHE_NAME = 'wordtime-v8';
const CORE_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png?v=momonga',
  'icon-512.png?v=momonga'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return Promise.all(CORE_FILES.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'default')) {
          const copy = res.clone();
          caches.open(CACHE_NAME)
            .then(function (cache) { return cache.put(req, copy); })
            .catch(function () {});
        }
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('index.html');
          return new Response('', { status: 504, statusText: 'offline' });
        });
      })
  );
});
