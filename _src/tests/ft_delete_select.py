from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1400,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
    pg.goto('file:///tmp/desk_final.html'); pg.wait_for_timeout(3000); pg.evaluate("document.querySelectorAll('#tour,#phTour').forEach(e=>e.remove())")
    def txt(): return pg.evaluate("document.querySelector('#editor')?document.querySelector('#editor').innerText:document.body.innerText.slice(0,200)")
    pg.evaluate("""()=>{const A=window.__hwApi; const f=A.F.frac(); f.c[0].items=[A.ch('٣')]; f.c[1].items=[A.ch('٤')]; A.ins([{items:[A.ch('س'),A.ch('='),f,A.ch('+'),A.ch('ص')]}]);}""")
    pg.wait_for_timeout(500); print('has buttons',pg.evaluate("!!document.getElementById('btnDelSel')&&!!document.getElementById('btnPickEl')"))
    n0=pg.evaluate("document.getElementById('status')?1:0")
    def count(): return pg.evaluate("(()=>{const c=document.querySelectorAll('canvas, svg, .row');return 0})()")
    # use serialization via saved text: copy-all text through doc is internal; use screenshot compare sizes
    pg.screenshot(path='/tmp/a0.png')
    pg.click('#btnDelSel'); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/a1.png')      # deletes ص (before cursor)
    pg.click('#btnPickEl'); pg.wait_for_timeout(300); pg.click('#btnPickEl'); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/a2.png')
    pg.click('#btnDelSel'); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/a3.png')
    print(pg.evaluate("document.getElementById('status').textContent"),errs[:3]); b.close()
