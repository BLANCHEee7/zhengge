const home=self.registration.scope
const name='zhengge-offline-v6'
const camera=home+'camera.html'
const editor=home+'smart.html'
const engine=home+'scene.js?v=4'
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name)
 await cache.addAll([editor,engine,camera].map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 const previous=['zhengge-offline-v1','zhengge-offline-v2','zhengge-offline-v3','zhengge-offline-v4','zhengge-offline-v5']
 await Promise.all(previous.map(key=>caches.delete(key)))
})()))
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 const page=request.mode==='navigate' && [home,home+'index.html',editor].includes(url.origin+url.pathname)
 if(url.href===camera){event.respondWith(caches.open(name).then(async cache=>await cache.match(camera)||fetch(request)));return}
 if(!page && url.href!==engine)return
 event.respondWith((async()=>{
   const cache=await caches.open(name)
   const key=page?editor:engine
   const stored=await cache.match(key)
   // A new worker installs a matching HTML and detector together.
   return stored || fetch(request)
 })())
})
