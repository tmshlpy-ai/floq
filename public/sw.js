const CACHE_NAME = "smart-test-shell-v3";
const APP_ROOT = new URL(self.registration.scope).pathname;
const APP_ROOT_URL = self.registration.scope;
const OFFLINE_URL = new URL("offline.html", self.registration.scope).href;
const CORE_URLS = [
  APP_ROOT_URL,
  OFFLINE_URL,
  new URL("icon.svg", self.registration.scope).href,
  new URL("icon-192.png", self.registration.scope).href,
  new URL("icon-512.png", self.registration.scope).href,
  new URL("manifest.webmanifest", self.registration.scope).href
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("smart-test-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(APP_ROOT)) return;
  if (/\/(auth|rest|storage|realtime)\/v1\//.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (!response.ok) throw new Error("Network response was not successful");
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          const offlinePage = await caches.match(OFFLINE_URL);
          if (offlinePage) return offlinePage;
          return new Response(
            '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>أنت غير متصل — SMART TEST</title><body style="font-family:system-ui,sans-serif;background:#F5F6F8;color:#172B4D;padding:2rem;line-height:1.9"><main><h1>أنت غير متصل بالإنترنت</h1><p>لا يمكنك تسجيل الدخول أو بدء اختبار جديد دون اتصال. أعد الاتصال بالإنترنت ثم حاول مرة أخرى.</p><p>إذا كنت قد بدأت اختبارًا، لا تغلق التطبيق حتى تعود الشبكة وتتم مزامنة إجاباتك.</p></main></body></html>',
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        })
    );
    return;
  }

  const isHashedNextAsset = url.pathname.includes("/_next/static/");
  const isBrandAsset = url.pathname.endsWith(".svg") || url.pathname.endsWith(".webmanifest");

  if (isHashedNextAsset) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
        }
        return response;
      }))
    );
    return;
  }

  if (isBrandAsset) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || Response.error())
    );
  }
});
