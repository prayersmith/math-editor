from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--host-resolver-rules=MAP * 127.0.0.1'])
    pg=b.new_page(viewport={'width':1400,'height':900})
    pg.goto('http://editor.arabmathlab.com:8768/board/index.html'); pg.wait_for_timeout(2500)
    pg.evaluate("document.getElementById('btnEq').click()"); pg.wait_for_timeout(4500)
    print('typeof setDock',pg.evaluate("typeof window.setDock"))
    pg.evaluate("window.setDock&&window.setDock(false)"); pg.wait_for_timeout(9000)
    for f in pg.frames:
        try: print(f.url[:70], f.evaluate("/غير أصلية/.test(document.body.innerText)"))
        except Exception as e: print(f.url[:60],'err')
    b.close()
