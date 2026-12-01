from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    b=p.chromium.launch(args=['--host-resolver-rules=MAP * 127.0.0.1'])
    pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
    pg.goto('http://editor.arabmathlab.com:8768/hw/index.html'); pg.wait_for_timeout(5000)
    r=pg.evaluate("""async()=>{ if(!window.HW) return 'no HW'; const sd=await (await fetch('seed.json')).json(); let ok=0,n=0,ex=null;
      for(const s of sd){ try{ const r=HW.classifyStrokes(s.strokes,3); n++; const t=JSON.stringify(r[0]); if(!ex) ex=[t.slice(0,80),s.label]; if(t.includes(s.label)) ok++; }catch(e){ return 'err '+e.message; } }
      // full recognize on a multi-stroke seed
      let rec=null; try{ rec=JSON.stringify(HW.recognize(sd[0].strokes)).slice(0,160);}catch(e){rec='rec err '+e.message}
      return {n,ok,ex,rec,model:!!HW.model}}""")
    print(r, errs[:3]); b.close()
