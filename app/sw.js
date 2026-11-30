"use strict";
const base=new URL("./",self.location.href);
const CACHE="criterion-"+base.pathname+"-0304a25d71eb";
const CORE=["","index.html","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(CORE.map(p=>new URL(p,base)));
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const prefix="criterion-"+base.pathname+"-";
  await Promise.all((await caches.keys()).filter(x=>x.startsWith(prefix)&&x!==CACHE).map(x=>caches.delete(x)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=="GET"||url.origin!==base.origin||!CORE.includes(url.pathname.slice(base.pathname.length))||!url.pathname.startsWith(base.pathname))return;
  event.respondWith(fetch(event.request).catch(async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(url,{ignoreSearch:true})) || new Response("Offline. Try opening Criterion again while connected.",{status:503});
  }));
});
