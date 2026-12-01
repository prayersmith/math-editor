from playwright.sync_api import sync_playwright
import base64
fb=base64.b64encode(open('/home/claude/math-editor/fonts/amiri-arabic-400-normal.woff2','rb').read()).decode()
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:100]))
    pg.goto('file:///tmp/desk_final.html'); pg.wait_for_timeout(2500)
    r=pg.evaluate("""async d=>{const ff=new FontFace('TestAm','url(data:font/woff2;base64,'+d+')'); await ff.load(); document.fonts.add(ff);
      const a=await window.glScan('TestAm',null,true); const b=await window.glScan('TestAm',null,false); const m=await window.glScan('Mathar',null,true), m2=await window.glScan('Mathar',null,false); return [a.length,b.length,m.length,m2.length]}""",fb)
    print('Amiri raw/unique, Mathar raw/unique',r,errs[:2]); b.close()
