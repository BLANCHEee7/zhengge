const home=self.registration.scope
const name='zhengge-offline-v3'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const r=await fetch(home+'index.html?v=3',{cache:'reload'})
 if(!r.ok||!(await r.clone().text()).includes('zg-photo'))throw Error('Unavailable')
 await (await caches.open(name)).put(home,r)
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.mode!=='navigate'||u.origin!==location.origin||![home,home+'index.html'].includes(u.origin+u.pathname))return
 e.respondWith((async()=>{
 const cache=await caches.open(name)
 return (await cache.match(home))||fetch(e.request)
 })())
})
