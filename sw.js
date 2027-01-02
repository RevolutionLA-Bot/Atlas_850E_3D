/* Atlas 850E 互动模型 · 离线缓存
   模型和库文件（products/、lib/）缓存优先，第二次打开不再下载；
   页面和脚本走网络优先，保证改了代码能立刻看到。换了模型文件要把 CACHE 改成新版本号。 */
var CACHE = 'atlas950-v13';

self.addEventListener('install', function (e) { self.skipWaiting(); });

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// 缓存里存解压后的内容，去掉压缩相关响应头，避免回放时被二次解压
function put(req, res) {
  res.clone().arrayBuffer().then(function (buf) {
    var h = new Headers(res.headers);
    h.delete('content-encoding'); h.delete('content-length');
    return caches.open(CACHE).then(function (c) {
      return c.put(req, new Response(buf, { status: res.status, statusText: res.statusText, headers: h }));
    });
  }).catch(function () {});
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/(products|lib)\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) { if (res.ok) put(req, res); return res; });
    }));
  } else {
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) put(req, res);
      return res;
    }).catch(function () { return caches.match(req); }));
  }
});
