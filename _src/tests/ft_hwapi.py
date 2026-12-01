import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for n,f in [('rev_before','/tmp/rev_before.html'),('rev_now','/tmp/rev_now.html'),('pub_now','/home/claude/math-editor/index.html'),('desk_now','/tmp/desk2.html'),('desk_old','/tmp/old_desk.html'),('r632','/tmp/r632.html'),('p632','/tmp/p632.html')]:
            pg=await b.new_page(viewport={'width':1400,'height':900})
            async def h(route):
                u=route.request.url.split('math-editor/')[1].split('?')[0]
                await route.fulfill(path='/home/claude/math-editor/'+u)
            await pg.route('https://prayersmith.github.io/**',h)
            await pg.goto('file://'+f); await pg.wait_for_timeout(2500)
            print(n, await pg.evaluate("typeof window.__hwApi"))
            await pg.close()
        await b.close()
asyncio.run(main())
