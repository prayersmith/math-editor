from playwright.sync_api import sync_playwright
INIT="window.desk=new Proxy({},{get:(t,k)=>k==='version'?()=>Promise.resolve('1.6.0'):()=>Promise.resolve(null)});"
with sync_playwright() as p:
    for tag in ('o','d'):
        b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':900}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:160]))
        pg.add_init_script(INIT)
        pg.goto(f'http://localhost:8767/{tag}/index.html'); pg.wait_for_timeout(3500)
        pg.evaluate("(()=>{const t=document.getElementById('tour');if(t)t.style.display='none'})()")
        pg.keyboard.type('x'); pg.wait_for_timeout(300)
        r=pg.evaluate("({ver:document.getElementById('appVer').textContent,tabs:[...document.querySelectorAll('#tabs button')].length,ws:!!document.getElementById('btnWs'),credit:!!document.querySelector('footer.credit')})")
        pg.evaluate("[...document.querySelectorAll('#tabs button')].find(b=>b.textContent.trim()==='الحروف').click()"); pg.wait_for_timeout(700)
        r['letters_svg']=pg.evaluate("document.querySelectorAll('#pal .key svg').length")
        pg.screenshot(path=f'shots/desk_{tag}.png')
        print(tag,r,errs); b.close()
