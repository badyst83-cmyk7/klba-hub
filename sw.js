/* KLBA · 대한로컬밴드협회 허브 — 홈 화면 앱(오프라인 실행)용 서비스 워커
   - 화면(HTML): 네트워크 우선 → 실패하면 마지막으로 연 화면
   - 이미지·MP3: 캐시 우선(한 번 받으면 저장) → 백그라운드로 새로 받기
   - 다른 곳(애드센스·유튜브 등)의 요청은 손대지 않고 그대로 보낸다. */
const CACHE = "klba-hub-v1";
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  const isMedia = /\.(mp3|m4a|jpg|jpeg|png|webp|gif|svg|woff2?)$/i.test(url.pathname);

  if (isMedia) {
    // 캐시 우선 + 뒤에서 갱신
    event.respondWith(
      caches.match(req).then((hit) => {
        const fresh = fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        }).catch(() => hit);
        return hit || fresh;
      })
    );
    return;
  }

  // 화면은 네트워크 우선(매일 09:30 갱신되는 허브가 낡지 않게)
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
      }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
  );
});
