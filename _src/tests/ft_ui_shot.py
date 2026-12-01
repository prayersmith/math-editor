from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':800}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:100]))
    pg.goto('file:///tmp/desk_final.html'); pg.wait_for_timeout(3500); pg.evaluate("document.querySelectorAll('#tour,#phTour').forEach(e=>e.remove())")
    print('pen visible',pg.evaluate("(()=>{const e=document.getElementById('btnPen');return e&&e.getClientRects().length})()"), 'hw btn',pg.evaluate("!!document.querySelector('.mb-hwpen')"))
    pg.screenshot(path='/tmp/ui.png'); print(errs[:2]); b.close()
