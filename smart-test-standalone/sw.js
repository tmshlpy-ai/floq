const CACHE="smart-test-shell-v12";
const SHELL=["/","/student/","/student.html","/teacher/","/teacher.html","/admin.html","/parent/","/offline.html","/manifest.webmanifest","/icon.svg","/icon-180.png","/pwa.js"];
async function fetchWithTimeout(request,ms=4500){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(request,{signal:controller.signal})}finally{clearTimeout(timer)}}
self.addEventListener("install",event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(SHELL);})())});
self.addEventListener("message",event=>{if(event.data?.type==="SMART_TEST_ACTIVATE_WHEN_SAFE")self.skipWaiting()});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("smart-test-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{
 const request=event.request;if(request.method!=="GET")return;const url=new URL(request.url);
 if(url.origin!==self.location.origin){if(url.hostname==="cdn.jsdelivr.net"&&url.pathname==="/npm/@supabase/supabase-js@2.57.0/dist/umd/supabase.min.js"&&request.destination==="script"){event.respondWith(caches.match(request).then(cached=>cached||fetchWithTimeout(request,5000).then(response=>{if(response&&(response.type==="opaque"||response.ok))event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,response.clone())));return response;})));}return;}
 if(/\/admin(?:\/|$)/.test(url.pathname)){event.respondWith(fetchWithTimeout(request,4500).catch(async()=>await caches.match("/offline.html")));return;}
 if(request.mode==="navigate"){
  event.respondWith((async()=>{
   // Always prefer the live page so published fixes are not hidden by an old
   // homepage cached by a previous service-worker version.
   try{
    const response=await fetchWithTimeout(request,8000);
    if(response.ok){const copy=response.clone();await caches.open(CACHE).then(cache=>cache.put(request,copy));}
    return response;
   }catch(_){
    return await caches.match(request)||(url.pathname==="/" ? await caches.match("/") : null)||await caches.match("/offline.html");
   }
  })());
  return;
 }
 if(/\/(?:_next|assets)\//.test(url.pathname)||/\.(?:css|js|svg|png|woff2?)$/.test(url.pathname)){event.respondWith(caches.match(request).then(cached=>cached||fetchWithTimeout(request,5000).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}return response;})));}
});