/* ---- authorship guard (web build) ---- */
(function(){
  const D=s=>decodeURIComponent(escape(atob(s)));
  const NA=D('__NA__'), NE=D('__NE__'), ORIG=D('__ORIG__');
  const GOOD=/(^|\.)(claude\.ai|claude\.com|claude\.site|claudeusercontent\.com|anthropic\.com|prayersmith\.github\.io|arabmathlab\.com)$|claude|anthropic|^localhost$|^127\.0\.0\.1$/i;
  function foreign(u){ try{ const x=new URL(u); return /^https?:$/.test(x.protocol)&&!GOOD.test(x.hostname); }catch(e){ return false; } }
  function hostOk(){
    try{
      if(__LOCK_FILE__&&location.protocol==='file:'&&window.top===window.self) return false;   // a saved copy opened from disk
      if(foreign(location.href)) return false;
      if(location.ancestorOrigins) for(const o of location.ancestorOrigins) if(foreign(o)) return false;
      if(window.top!==window.self&&document.referrer&&foreign(document.referrer)) return false;
    }catch(e){}
    return true;
  }
  function nameOk(){
    const b=document.body; if(!b) return true;
    const t=b.textContent||'', n=(t.split(NA).length-1)+(t.split(NE).length-1);
    if(n<2) return false;
    if(window.top!==window.self){ try{ const fe=window.frameElement; if(fe&&!fe.getClientRects().length) return true; }catch(e){} }   // docked editor inside the whiteboard while the dock is hidden
    const ws=document.getElementById('ws'); if(ws&&!ws.hidden) return true;
    const c=document.querySelector('.credit'); if(!c) return false;
    const ct=c.textContent||''; if(ct.indexOf(NA)<0&&ct.indexOf(NE)<0) return false;
    const cs=getComputedStyle(c); if(!c.getClientRects().length||cs.visibility==='hidden'||+cs.opacity<0.2) return false;
    return true;
  }
  let done=false;
  function stop(){
    if(done) return; done=true;
    document.documentElement.innerHTML='<head><meta charset="utf-8"><title>'+D('__TTL__')+'</title></head><body dir="rtl" style="margin:0;font:18px/1.9 system-ui,sans-serif;background:#f4f6f8;color:#14202b;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box"><div style="max-width:560px;background:#fff;border-radius:14px;padding:28px;box-shadow:0 4px 18px rgba(0,0,0,.08)"><div style="font-size:22px;font-weight:700;margin-bottom:10px">'+D('__T1__')+'</div><div>'+D('__T2__')+'</div><div style="margin-top:14px"><a href="'+ORIG+'" target="_blank" rel="noopener" style="color:#0b6b4f;font-weight:700;word-break:break-all">'+ORIG+'</a></div><div dir="ltr" style="margin-top:16px;font-size:14px;color:#5b6573">'+D('__T3__')+'</div></div></body>';
  }
  if(!hostOk()){ stop(); return; }
  /* name check disabled by the owner's decision: a hidden/short credit line never blocks the page (host check above stays) */
})();
