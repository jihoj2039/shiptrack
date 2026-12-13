// 와이파이가 끊겨도 앱 화면과 한 번 본 지도는 열리도록 캐시
const APP = 'shiptrack-app-v5', TILES = 'shiptrack-tiles-v1', MAX_TILES = 3000;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP && k !== TILES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.includes('script.google')) return; // 시트 통신은 캐시하지 않음

  if (/tile\.openstreetmap\.org|openseamap\.org|geo\.vliz\.be/.test(u.hostname)) {
    // 지도 타일: 네트워크 우선, 실패하면 캐시
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(TILES).then(async c => {
        await c.put(req, copy);
        const ks = await c.keys();
        for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]);
      });
      return res;
    }).catch(() => caches.match(req)));
    return;
  }

  // 앱 파일: 네트워크 우선(업데이트 반영), 실패하면 캐시
  // cache:'no-cache' → GitHub에 새로 올린 파일이 바로 반영되도록 매번 서버에 확인
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(APP).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
});
