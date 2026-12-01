from playwright.sync_api import sync_playwright
HOSTS=[('editor.arabmathlab.com',True),('arabmathlab.com',True),('www.arabmathlab.com',True),('prayersmith.github.io',True),('localhost',True),
       ('evil.example.com',False),('arabmathlab.com.evil.com',False),('notarabmathlab.com',False)]
def probe(p,page,host):
    b=p.chromium.launch(args=['--host-resolver-rules=MAP * 127.0.0.1'])
    pg=b.new_page(viewport={'width':1280,'height':800}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:100]))
    pg.goto(f'http://{host}:8766/{page}/index.html',wait_until='load'); pg.wait_for_timeout(8000)  # past the 3s check + one 6s interval
    r=pg.evaluate("({kp:!!document.getElementById('keypad')||!!document.getElementById('btnWs'),ok:!!document.getElementById('btnWs')&&document.getElementById('btnWs').getBoundingClientRect().width>2,title:document.title.slice(0,40)})")
    b.close(); return r
with sync_playwright() as p:
    for page in ('rv','pub'):
        print('==',page)
        for h,exp in HOSTS:
            r=probe(p,page,h); res='LOADS' if r['ok'] else 'BLOCKED'
            print(f'  {h:28} expected={"loads" if exp else "blocked":8} got={res:8} {"OK" if (res=="LOADS")==exp else "<<< MISMATCH"}')
