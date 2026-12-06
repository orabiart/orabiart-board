const CACHE = "board-mirror-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  const netFirst = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/data.json") || url.pathname.endsWith("/index.html");
  if (netFirst) {
    e.respondWith(
      fetch(req).then((r) => {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return r;
      }).catch(() => caches.match(req).then((m) => m || caches.match("./index.html")))
    );
    return;
  }
  e.respondWith(caches.match(req).then((m) => m || fetch(req)));
});

// Web Push: either a text payload from the sender, or a bare push where the
// worker asks the board for the current "waiting on you" count.
self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    let title = "الورشة", body = "فيه حاجة مستنياك على الورشة", tag = "board";
    try {
      if (e.data) {
        const d = e.data.json();
        if (d.title) title = d.title;
        if (d.body) body = d.body;
      } else {
        const r = await fetch("/api/push/pending", { cache: "no-store" });
        if (r.ok) {
          const d = await r.json();
          if (d && d.count > 0) body = "مستنياك: " + d.count + " حاجة على الورشة";
        }
      }
    } catch (err) {}
    await self.registration.showNotification(title, {
      body, tag, renotify: true, dir: "rtl", lang: "ar",
      icon: "icons/icon-192.png", badge: "icons/icon-192.png",
      data: { url: "./" }
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { await c.focus(); return; } }
    await self.clients.openWindow("./");
  })());
});

self.addEventListener("message", (e) => {
  if (e.data === "skipWaiting") self.skipWaiting();
});
