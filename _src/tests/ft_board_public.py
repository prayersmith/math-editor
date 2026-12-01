from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--host-resolver-rules=MAP * 127.0.0.1'])
    pg=b.new_page(viewport={'width':1400,'height':900}); errs=[]; bad=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:120])); pg.on('response',lambda r: bad.append((r.status,r.url[-50:])) if r.status>=400 else None)
    pg.goto('http://editor.arabmathlab.com:8768/board/index.html'); pg.wait_for_timeout(9000)
    print('blocked',pg.evaluate("/غير أصلية/.test(document.body.innerText)"))
    print(pg.evaluate("[...document.querySelectorAll('button,[title]')].map(e=>(e.title||e.textContent||'').trim()).filter(x=>/مسطرة|منقلة|فرجار|مؤقت|مدرسة|طالب/.test(x)).slice(0,8)"))
    pg.evaluate("document.getElementById('btnEq').click()"); pg.wait_for_timeout(5000)
    print('frames',[f.url[-40:] for f in pg.frames]); print('inner blocked',[f.evaluate("/غير أصلية/.test(document.body.innerText)") for f in pg.frames if 'board=' in f.url])
    print(errs[:3],bad[:5]); b.close()
