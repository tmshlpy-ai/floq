const CACHE="smart-test-shell-v1";
const SHELL=["/","/student/","/teacher/","/offline.html","/manifest.webmanifest","/icon.svg","/pwa.js"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("smart-test-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",event=>{
 const request=event.request;if(request.method!=="GET")return;
 const url=new URL(request.url);if(url.origin!==self.location.origin)return;
 if(/\/admin(?:\/|$)/.test(url.pathname))return;
 if(request.mode==="navigate"){
  event.respondWith(fetch(request).then(response=>{if(!response.ok)throw new Error("HTTP");const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));return response;}).catch(async()=>await caches.match(request)||await caches.match("/offline.html")));
  return;
 }
 if(/\/(?:_next|assets)\//.test(url.pathname)||/\.(?:css|js|svg|png|woff2?)$/.test(url.pathname)){
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}return response;})));
 }
});