// Review copy only: /review-67ba23uj/sw.js (scope /review-67ba23uj/). The main editor's /sw.js is separate and unchanged.
// Opens the editor page from the saved copy when a quick check shows the page on the site has not changed,
// and downloads the new page whenever it has, so updates always show on the same open while online.
// If the check is slow (over 3 s) or there is no internet, the saved copy opens and the new page is saved for next time.
// Fonts are kept once downloaded. Nothing else is touched: saved equations and settings live in the page's own storage.
const C='ame-rev-1', T=3000;
const PAGE=new URL('./',self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('ame-rev-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const sig=r=>r.headers.get('etag')||(r.headers.get('last-modified')?r.headers.get('last-modified')+'|'+(r.headers.get('content-length')||''):'');
async function save(r,s){ if(!r.ok||!s) return; const h=new Headers(r.headers); ['content-encoding','content-length','transfer-encoding'].forEach(k=>h.delete(k)); h.set('x-ame-sig',s); const b=await r.blob(); await (await caches.open(C)).put(PAGE,new Response(b,{status:r.status,statusText:r.statusText,headers:h})); }
async function fresh(url,s){ const r=await fetch(url,{cache:'no-store'}); s=s||sig(r); save(r.clone(),s).catch(()=>{}); return r; }
async function page(e){
  const url=e.request.url, hit=await caches.match(PAGE,{cacheName:C});
  if(!hit) return fresh(url);
  let h=null;
  try{ h=await Promise.race([fetch(url,{method:'HEAD',cache:'no-store'}),new Promise((_,j)=>setTimeout(()=>j(0),T))]); }catch(x){}
  if(!h){ e.waitUntil(fresh(url).catch(()=>{})); return hit; }   // slow or offline: saved copy now, newest next time
  const s=h.ok?sig(h):'';
  if(s&&s===hit.headers.get('x-ame-sig')) return hit;         // unchanged: open the saved copy
  return fresh(url,s).catch(()=>hit);                          // changed or unknown: newest page
}
self.addEventListener('fetch',e=>{
  const q=e.request; if(q.method!=='GET') return;
  const u=new URL(q.url); if(u.origin!==location.origin) return;
  if(q.mode==='navigate'){ if(u.href.split(/[?#]/)[0]===PAGE||u.href.split(/[?#]/)[0]===PAGE+'index.html') e.respondWith(page(e)); return; }
  if(/\.(woff2?|ttf|otf)$/i.test(u.pathname)) e.respondWith(caches.match(q).then(m=>m||fetch(q).then(r=>{ if(r.ok){ const c=r.clone(); caches.open(C).then(x=>x.put(q,c)); } return r; })));
});
