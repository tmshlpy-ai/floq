const CACHE_NAME = "floq-shell-v3";
const APP_ROOT = "/floq/";
const OFFLINE_URL = APP_ROOT + "offline.html";
const CORE_URLS = [
  APP_ROOT,
  OFFLINE_URL,
  APP_ROOT + "icon.svg",
  APP_ROOT + "icon-192.png",
  APP_ROOT + "icon-512.png",
  APP_ROOT + "manifest.webmanifest",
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
        keys.filter((key) => key.startsWith("floq-shell-") && key !== CACHE_NAME)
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
    event.respondWith((async () => {
      // Firefox and some browser caches can resolve a navigation from HTTP cache while offline.
      // Prefer the explicit offline shell whenever the browser reports no network.
      if (self.navigator.onLine === false) {
        const cachedPage = await caches.match(request, { ignoreSearch: true });
        if (cachedPage) return cachedPage;
        const offlinePage = await caches.match(OFFLINE_URL, { ignoreSearch: true });
        if (offlinePage) return offlinePage;
      }
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
          return response;
        }
      } catch {
        // Use the offline shell below when the network is unavailable.
      }
      const cachedPage = await caches.match(request, { ignoreSearch: true });
      if (cachedPage) return cachedPage;
      const offlinePage = await caches.match(OFFLINE_URL, { ignoreSearch: true });
      if (offlinePage) return offlinePage;
      return new Response(
        "<!doctype html><html lang=\"ar\" dir=\"rtl\"><meta charset=\"utf-8\"><title>غير متصل</title><h1>أنت غير متصل بالإنترنت</h1><p>لا يمكنك تسجيل الدخول أو بدء اختبار جديد دون اتصال.</p></html>",
        { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 200 }
      );
    })());
    return;
  }

  if (url.pathname.includes("/_next/static/") || url.pathname.endsWith(".svg") || url.pathname.endsWith(".webmanifest")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
