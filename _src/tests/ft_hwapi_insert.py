import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1400,'height':900})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8766/rv/index.html'); await pg.wait_for_timeout(3000)
        r=await pg.evaluate("""()=>{const A=window.__hwApi; if(!A) return 'no api';
          const f=A.F.frac(); f.c[0].items=[A.ch('٣')]; f.c[1].items=[A.ch('٤')];
          A.ins([{items:[A.ch('س'),A.ch('='),f]},{items:[A.ch('ص')]}]);
          return Object.keys(A).join(',')}""")
        await pg.wait_for_timeout(800)
        txt=await pg.evaluate("document.querySelector('#editor, #stage, .paper, main')?.innerText||document.body.innerText.slice(0,300)")
        await pg.screenshot(path='/tmp/ft4.png')
        ok=isinstance(r,str) and 'ins' in r and not errs
        print('PASS' if ok else 'FAIL',r,errs[:3])
        if not ok: sys.exit(1)
        await b.close()
asyncio.run(main())
