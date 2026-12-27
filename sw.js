// Service Worker：讓 App 在日本沒有網路（或網路很慢）時也能開、能聽。
// - 頁面、程式、樣式、地圖函式庫：安裝時先存好，之後先用快取、背景更新。
// - 景點資料（data/*.json）：先上網拿最新的，拿不到才用快取（每天會有新語音、新照片）。
// - 照片、語音：先用快取。語音要支援 Range（播放器跳轉、拖進度條都靠它）。
// - 地圖圖磚、字型：看過的存起來，圖磚最多留 3000 張。
const VERSION = "v2";
const SHELL = `shell-${VERSION}`;
const DATA = "data";
const MEDIA = "media";   // 照片
const AUDIO = "audio";   // 語音（使用者按「下載」或聽過的）
const TILES = "tiles";
const FONTS = "fonts";
const KEEP = [SHELL, DATA, MEDIA, AUDIO, TILES, FONTS];
const MAX_TILES = 3000;

const SHELL_FILES = [
  "./", "index.html", "css/app.css", "js/config.js", "js/app.js", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(SHELL_FILES);
    const d = await caches.open(DATA);
    await Promise.all(["data/spots.json", "data/areas.json"].map((u) => d.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!KEEP.includes(k)) await caches.delete(k);
    // 不用 clients.claim()：第一次打開時正在播的語音如果中途改由 Service Worker 提供，Chrome 會中斷播放
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname.endsWith("tile.openstreetmap.org")) { e.respondWith(tile(req)); return; }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(cacheFirst(FONTS, req)); return;
  }
  if (url.origin !== location.origin) return;

  const path = url.pathname;
  if (/\/audio\/[^/]+\.mp3$/.test(path)) { e.respondWith(audioResponse(req)); return; }
  if (/\/photos\/[^/]+$/.test(path)) { e.respondWith(cacheFirst(MEDIA, req)); return; }
  if (/\/data\/[^/]+\.json$/.test(path)) { e.respondWith(networkFirst(DATA, req)); return; }
  if (req.mode === "navigate") { e.respondWith(staleWhileRevalidate(SHELL, new Request("index.html"))); return; }
  e.respondWith(staleWhileRevalidate(SHELL, req));
});

async function cacheFirst(name, req) {
  const c = await caches.open(name);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") c.put(req, res.clone());
  return res;
}
async function networkFirst(name, req) {
  const c = await caches.open(name);
  try {
    const res = await fetch(req, { cache: "no-cache" });
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw new Error("offline");
  }
}
async function staleWhileRevalidate(name, req) {
  const c = await caches.open(name);
  const hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || new Response("離線中", { status: 503 });
}

// 圖磚：先用快取；存滿就丟掉最早的
let tileCount = null;
async function tile(req) {
  const c = await caches.open(TILES);
  const hit = await c.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === "opaque") {
      await c.put(req, res.clone());
      if (tileCount === null) tileCount = (await c.keys()).length;
      if (++tileCount > MAX_TILES) {
        const keys = await c.keys();
        await Promise.all(keys.slice(0, keys.length - MAX_TILES + 200).map((k) => c.delete(k)));
        tileCount = MAX_TILES - 200;
      }
    }
    return res;
  } catch {
    return new Response("", { status: 504 });
  }
}

// 語音：有存就從快取切出瀏覽器要的那一段（206），沒存就直接上網
async function audioResponse(req) {
  const c = await caches.open(AUDIO);
  const hit = await c.match(req.url, { ignoreSearch: true });
  if (!hit) {
    // 包成同一種 Response：避免同一段語音一半來自網路、一半來自快取時，Chrome 判定來源不一致而中斷播放
    const res = await fetch(req);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
  }
  const range = req.headers.get("range");
  if (!range) return hit;
  const buf = await hit.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start = m && m[1] ? +m[1] : 0;
  let end = m && m[2] ? +m[2] : size - 1;
  if (m && !m[1] && m[2]) { start = Math.max(0, size - +m[2]); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
