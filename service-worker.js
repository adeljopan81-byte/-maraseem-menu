const CACHE_NAME="maraseem-food-images-v1";
const ALLOWED_IMAGE_HOSTS=new Set(["images.unsplash.com","images.pexels.com"]);
const MAX_CACHED_IMAGES=120;
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 await self.clients.claim();
 const names=await caches.keys();
 await Promise.all(names.filter(name=>name.startsWith("maraseem-food-images-")&&name!==CACHE_NAME).map(name=>caches.delete(name)));
})()));
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET"||request.destination!=="image")return;
 let url;
 try{url=new URL(request.url)}catch{return}
 if(url.protocol!=="https:"||!ALLOWED_IMAGE_HOSTS.has(url.hostname))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME);
  const cached=await cache.match(request);
  const refresh=fetch(request).then(async response=>{
   if(response&&(response.ok||response.type==="opaque")){
    await cache.put(request,response.clone());
    const keys=await cache.keys();
    while(keys.length>MAX_CACHED_IMAGES){const oldest=keys.shift();await cache.delete(oldest);}
   }
   return response;
  });
  if(cached){event.waitUntil(refresh.catch(()=>{}));return cached;}
  try{return await refresh;}catch{return new Response("",{status:504,statusText:"Image unavailable"});}
 })());
});
