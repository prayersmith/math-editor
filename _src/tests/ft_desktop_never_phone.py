from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,pref in ((600,None),(1200,'phone'),(1300,None)):
        ctx=b.new_context(viewport={'width':w,'height':800},has_touch=True); pg=ctx.new_page()
        if pref: pg.add_init_script(f"localStorage.setItem('ame_dev_mode','{pref}')")
        pg.goto('file:///tmp/desk_final.html'); pg.wait_for_timeout(2500)
        print(w,pref,pg.evaluate("document.documentElement.dataset.dev"), 'keypad visible',pg.evaluate("(()=>{const k=document.getElementById('keypad');return !!k&&k.getClientRects().length>0})()")); ctx.close()
    b.close()
