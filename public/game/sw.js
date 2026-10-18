/* ============================================================
 * sw.js — Service Worker: 离线可玩 + 秒开
 * 导航请求: 网络优先(保证更新可达), 失败回退缓存
 * 静态资源: 缓存优先 + 后台更新 (stale-while-revalidate)
 * 跨域(谷歌字体): 直接放行不缓存
 * 版本号: 资源变更时递增 CACHE 即可全量刷新
 * ============================================================ */
'use strict';

const CACHE = 'paper-geometry-v2';

const SHELL = [
  './index.html',
  'css/base.css',
  'css/paper.css',
  'css/screens.css',
  'css/game.css',
  'js/pieces.js',
  'js/levels.js',
  'js/audio.js',
  'js/storage.js',
  'js/fx.js',
  'js/board.js',
  'js/freecreate.js',
  'js/main.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 谷歌字体等跨域请求直接放行

  /* 页面导航: 网络优先, 失败回退缓存 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  /* 同源静态资源: 缓存优先 + 后台更新 */
  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
