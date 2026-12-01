from playwright.sync_api import sync_playwright
URL='http://localhost:8765/review-67ba23uj/index.html'
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':664},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',locale='ar')
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.add_init_script("try{localStorage.setItem('ph-tour-v1','1')}catch(e){}")
    pg.goto(URL); pg.wait_for_timeout(3500); pg.evaluate("document.getElementById('phTour').hidden=true;document.getElementById('phTour').style.display='none'")
    cdp=ctx.new_cdp_session(pg)
    def tp(t,x,y): cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':([{'x':x,'y':y}] if t!='touchEnd' else [])})
    def lp(sel,hold=700):
        bb=pg.locator(sel).first.bounding_box(); x=bb['x']+bb['width']/2;y=bb['y']+bb['height']/2
        tp('touchStart',x,y); pg.wait_for_timeout(hold); return x,y
    n_lp=pg.evaluate("document.querySelectorAll('#keypad button.lp').length"); print('keys with dot',n_lp)
    lp('#keypad [data-k="س"]'); print('popup',pg.evaluate("document.querySelector('.kp-lp')?document.querySelector('.kp-lp').children.length:0"))
    pg.screenshot(path='shots/lp1.png')
    it=pg.locator('.kp-lp button').first.bounding_box(); tp('touchMove',it['x']+it['width']/2,it['y']+it['height']/2); pg.wait_for_timeout(150); print('hot',pg.evaluate("[...document.querySelectorAll('.kp-lp button')].map(c=>c.className).join(',')")); tp('touchEnd',0,0); pg.wait_for_timeout(300)
    print('hot',pg.evaluate("[...document.querySelectorAll('.kp-lp button')].map(c=>c.className).join(',')")); print('popup closed',pg.evaluate("!document.querySelector('.kp-lp')"),'glyph nodes',pg.evaluate("document.querySelectorAll('#editor svg, #stage svg').length"))
    # short tap still works
    pg.screenshot(path='shots/lp2.png')
    # page 2
    pg.click('#keypad [data-k="@more"]'); pg.wait_for_timeout(300)
    print('p2 ص keys',pg.evaluate("[...document.querySelectorAll('#keypad button')].filter(b=>b.dataset.k.includes('tld{ص}')).length"))
    pg.screenshot(path='shots/lp3.png')
    lp('#keypad [data-k="@fx:\\\\tld{ص}"]'); print('p2 popup',pg.evaluate("document.querySelector('.kp-lp')?document.querySelector('.kp-lp').children.length:0")); pg.screenshot(path='shots/lp4.png'); tp('touchEnd',0,0)
    print('errors',errs)
    b.close()
