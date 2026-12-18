// Offline support. Change VERSION whenever the files are updated.
const VERSION = 'v138';
const CACHE='arabic-eq-'+VERSION;
const ASSETS=["./", "index.html", "fonts.css", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "fonts/amiri-arabic-400-italic.woff2", "fonts/amiri-arabic-400-normal.woff2", "fonts/amiri-latin-400-italic.woff2", "fonts/amiri-latin-400-normal.woff2", "fonts/amiri-latin-ext-400-italic.woff2", "fonts/amiri-latin-ext-400-normal.woff2", "fonts/aref-ruqaa-arabic-700-normal.woff2", "fonts/aref-ruqaa-latin-700-normal.woff2", "fonts/aref-ruqaa-latin-ext-700-normal.woff2", "fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2", "fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2", "fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2", "fonts/ibm-plex-sans-arabic-cyrillic-ext-400-normal.woff2", "fonts/ibm-plex-sans-arabic-cyrillic-ext-500-normal.woff2", "fonts/ibm-plex-sans-arabic-cyrillic-ext-600-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-400-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-500-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-600-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-ext-400-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-ext-500-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-ext-600-normal.woff2", "fonts/noto-sans-math-latin-400-normal.woff2"];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('arabic-eq-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
// Faster open: a quick HEAD check (ETag) decides whether the saved page is still the newest one.
const T=3000;
const sig=r=>r.headers.get('etag')||(r.headers.get('last-modified')?r.headers.get('last-modified')+'|'+(r.headers.get('content-length')||''):'');
async function save(r,s){ if(!r.ok) return; const h=new Headers(r.headers); ['content-encoding','content-length','transfer-encoding'].forEach(k=>h.delete(k)); if(s) h.set('x-ame-sig',s); const b=await r.blob(); await (await caches.open(CACHE)).put('index.html',new Response(b,{status:r.status,statusText:r.statusText,headers:h})); }
async function fresh(url,s){ const r=await fetch(url,{cache:'no-store'}); s=s||sig(r); save(r.clone(),s).catch(()=>{}); return r; }
async function page(e){
  const url=e.request.url, hit=await caches.match('index.html',{cacheName:CACHE});
  if(!hit) return fresh(url);
  let h=null;
  try{ h=await Promise.race([fetch(url,{method:'HEAD',cache:'no-store'}),new Promise((_,j)=>setTimeout(()=>j(0),T))]); }catch(x){}
  if(!h){ e.waitUntil(fresh(url).catch(()=>{})); return hit; }   // slow or offline: saved copy now, newest next time
  const s=h.ok?sig(h):'';
  if(s&&s===hit.headers.get('x-ame-sig')) return hit;             // unchanged: open the saved copy
  return fresh(url,s).catch(()=>hit);                              // changed or unknown: newest page
}
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET'||new URL(req.url).origin!==location.origin) return;
  if(req.mode==='navigate'){
    const root=new URL('./',self.registration.scope).pathname, p=new URL(req.url).pathname;
    if(p!==root&&p!==root+'index.html') return;   // other pages (e.g. a review copy) are left to the network
    e.respondWith(page(e));   // saved page if a quick check says unchanged; newest page if changed; saved copy when offline or slow
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>hit||fetch(req)));
});
