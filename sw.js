// One cache per deployment. Never intercept downloads, other repos or player data.
const root=self.registration.scope;
const prefix='myblocks:'+root+':', cacheName=prefix+'e38275c88db5ad09';
const lake=new URL('lake-dd25f89de2ec.webp',root).href;
const index=new URL('index.html',root).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  // Reuse the browser's copy when possible. Don't cache error and login pages.
  const page=await fetch(root,{cache:'force-cache'});
  if(!page.ok||page.redirected||!(await page.clone().text()).includes('<meta name="myblocks-web" content="e38275c88db5ad09">'))
    throw Error('Unexpected game page');
  await cache.put(root,page);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)
    await caches.delete(name);
  await self.clients.claim();
})()));
async function openGame(request){
  const cache=await caches.open(cacheName);
  const saved=await cache.match(root);
  if(!saved)return fetch(request);
  // Fast networks get the current release. On slow return visits play from disk.
  const network=fetch(request).then(r=>r.status>=500?saved:r).catch(()=>saved);
  return Promise.race([network,new Promise(resolve=>setTimeout(()=>resolve(saved),3000))]);
}
async function scenery(request){
  const cache=await caches.open(cacheName), image=await cache.match(lake);
  if(image)return image;
  const response=await fetch(request);
  if(response.ok&&response.headers.get('Content-Type')?.startsWith('image/webp')){
    try{await cache.put(lake,response.clone())}catch{}
  }
  return response;
}
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET')return;
  if(r.mode==='navigate'&&(r.url===root||r.url===index))event.respondWith(openGame(r));
  else if(r.url===lake||r.url===lake+'?retry=1')event.respondWith(scenery(r));
});
