import sys,asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); 
        for name,path in [('desktop-new','/home/claude/math-editor/desktop/index.html'),('desktop-old','/tmp/old_desk.html'),('review-now','/tmp/rev_now.html'),('review-before','/tmp/rev_before.html'),('public-now','/home/claude/math-editor/index.html')]:
            pg=await b.new_page(viewport={'width':1400,'height':900})
            await pg.goto('file://'+path); await pg.wait_for_timeout(2500)
            r=await pg.evaluate("""()=>{const t=[...document.querySelectorAll('button,a,[role=button],.mi,.tab')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<40);
            return {calc:t.filter(x=>/حا|Calc|🖩/.test(x)).slice(0,4),pen:t.filter(x=>/بخط اليد/.test(x)).slice(0,3),board:t.filter(x=>/سبورة|board/i.test(x)).slice(0,3),calcToggle:typeof window.calcToggle}}""")
            print(name,r); await pg.close()
        await b.close()
asyncio.run(main())
