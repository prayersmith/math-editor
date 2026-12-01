from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    pg.goto('http://localhost:8765/review-67ba23uj/index.html'); pg.wait_for_timeout(3500)
    pg.evaluate("(()=>{const t=document.getElementById('tour');if(t)t.style.display='none'})()")
    # find tab button for letters
    pg.evaluate("[...document.querySelectorAll('#tabs button')].find(b=>b.textContent.trim()==='الحروف').click()"); pg.wait_for_timeout(800)
    n=pg.evaluate("document.querySelectorAll('#pal .key svg').length"); print('svg keys',n)
    pg.evaluate("document.getElementById('pal').scrollTop=99999")
    pg.screenshot(path='shots/tab.png'); print(errs); b.close()
