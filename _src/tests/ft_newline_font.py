from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1400,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
    pg.goto('file:///tmp/desk_final.html'); pg.wait_for_timeout(3000); pg.evaluate("document.querySelectorAll('#tour,#phTour').forEach(e=>e.remove())")
    print('btn',pg.evaluate("!!document.getElementById('btnNewLine')"))
    pg.evaluate("window.__hwApi.ins([{items:[window.__hwApi.ch('س')]}])"); pg.wait_for_timeout(300)
    pg.click('#btnNewLine'); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/nl.png')
    print(pg.evaluate("[...document.fonts].filter(f=>f.family.includes('Mathar')).map(f=>f.family+':'+f.status)"))
    print(pg.evaluate("[...document.querySelectorAll('option')].filter(o=>/Mathar|مثار/.test(o.textContent)).length"), pg.evaluate("document.getElementById('status').textContent"),errs[:3]); b.close()
