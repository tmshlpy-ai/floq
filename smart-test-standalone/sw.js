const CACHE="smart-test-shell-v2";
const SUPABASE_SCRIPT="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.0/dist/umd/supabase.min.js";
const SHELL=["/","/student/","/teacher/","/offline.html","/manifest.webmanifest","/icon.svg","/pwa.js"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(SHELL);
  try{
   const request=new Request(SUPABASE_SCRIPT,{mode:"no-cors"});
   const response=await fetch(request);
   if(response&&(response.type==="opaque"||response.ok))await cache.put(request,response);
  }catch(_){}
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("smart-test-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const request=event.request;if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin){
  if(url.hostname==="cdn.jsdelivr.net"&&url.pathname==="/npm/@supabase/supabase-js@2.57.0/dist/umd/supabase.min.js"&&request.destination==="script"){
   event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response&&(response.type==="opaque"||response.ok))event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,response.clone())));
    return response;
   })));
  }
  return;
 }
 if(/\/admin(?:\/|$)/.test(url.pathname)){
  event.respondWith(fetch(request).catch(async()=>await caches.match("/offline.html")));
  return;
 }
 if(request.mode==="navigate"){
  event.respondWith(fetch(request).then(response=>{
   if(!response.ok)throw new Error("HTTP");
   const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));return response;
  }).catch(async()=>await caches.match(request)||await caches.match("/offline.html")));
  return;
 }
 if(/\/(?:_next|assets)\//.test(url.pathname)||/\.(?:css|js|svg|png|woff2?)$/.test(url.pathname)){
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
   if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}
   return response;
  })));
 }
});