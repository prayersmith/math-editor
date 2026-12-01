import json,sys
from playwright.sync_api import sync_playwright
URL='http://localhost:8765/review-67ba23uj/index.html'
def run(p,w,h,tag):
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,
      user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',locale='ar')
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append('pageerror: '+str(e)[:200]))
    pg.on('console',lambda m:errs.append('console.'+m.type+': '+m.text[:200]) if m.type=='error' else None)
    pg.goto(URL,wait_until='load'); pg.wait_for_timeout(3500)
    r={'tag':tag,'viewport':[w,h]}
    r['dev']=pg.evaluate("document.documentElement.getAttribute('data-dev')")
    r['tour_visible']=pg.evaluate("(()=>{const t=document.getElementById('phTour');return !!t&&!t.hidden})()")
    pg.screenshot(path=f'/home/claude/work/shots/{tag}_tour1.png')
    titles=[];n=0
    while pg.evaluate("(()=>{const t=document.getElementById('phTour');return !!t&&!t.hidden})()") and n<40:
        titles.append(pg.inner_text('#phTour .pht-n')+' | '+pg.inner_text('#phTour .pht-t'))
        if n==3: pg.screenshot(path=f'/home/claude/work/shots/{tag}_tour4.png')
        nxt=pg.inner_text('#phTour .pht-next')
        pg.click('#phTour .pht-next'); pg.wait_for_timeout(300); n+=1
        if nxt=='ابدأ الكتابة': break
    r['tour_steps']=titles
    r['tour_closed']=pg.evaluate("document.getElementById('phTour').hidden")
    r['seen_flag']=pg.evaluate("localStorage.getItem('ph-tour-v1')")
    pg.wait_for_timeout(400)
    # text key
    r['txt_key']=pg.evaluate("""(()=>{const k=document.querySelector('#keypad [data-k="@txt"]');if(!k)return null;const q=k.getBoundingClientRect();return {text:k.textContent.trim(),vis:q.width>4&&q.height>4,bottom:Math.round(q.bottom)}})()""")
    # last keypad row
    r['keypad']=pg.evaluate("""(()=>{const kp=document.getElementById('keypad');const q=kp.getBoundingClientRect();const bs=[...kp.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>4&&r.height>4});const maxB=Math.max(...bs.map(b=>b.getBoundingClientRect().bottom));const vv=window.visualViewport;return {kpBottom:Math.round(q.bottom),lastBtnBottom:Math.round(maxB),innerH:innerHeight,vvH:Math.round(vv.height),btnCount:bs.length}})()""")
    r['last_row_clickable']=pg.evaluate("""(()=>{const kp=document.getElementById('keypad');const bs=[...kp.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>4&&r.height>4});let m=bs[0];for(const b of bs)if(b.getBoundingClientRect().bottom>m.getBoundingClientRect().bottom)m=b;const r=m.getBoundingClientRect();const el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {k:m.dataset.k||m.textContent.trim(),hit:m===el||m.contains(el)}})()""")
    pg.screenshot(path=f'/home/claude/work/shots/{tag}_main.png')
    # toggle text key
    if r['txt_key'] and r['txt_key']['vis']:
        pg.click('#keypad [data-k="@txt"]'); pg.wait_for_timeout(300)
        r['txt_on']={'tag_visible':pg.evaluate("(()=>{const m=document.getElementById('modeTag');return m&&!m.hidden})()"),'pressed':pg.evaluate("document.querySelector('#keypad [data-k=\"@txt\"]').getAttribute('aria-pressed')")}
        pg.screenshot(path=f'/home/claude/work/shots/{tag}_txt.png')
        pg.click('#keypad [data-k="@txt"]'); pg.wait_for_timeout(200)
    # replay tour from menu
    pg.click('#phMenuBtn'); pg.wait_for_timeout(400)
    r['menu_tour_btn']=pg.evaluate("(()=>{const b=document.getElementById('phTourBtn');if(!b)return null;const q=b.getBoundingClientRect();return {text:b.textContent,vis:q.width>4&&q.height>4}})()")
    pg.screenshot(path=f'/home/claude/work/shots/{tag}_menu.png')
    if r['menu_tour_btn'] and r['menu_tour_btn']['vis']:
        pg.click('#phTourBtn'); pg.wait_for_timeout(900)
        r['replay_visible']=pg.evaluate("(()=>{const t=document.getElementById('phTour');return !!t&&!t.hidden})()")
    r['errors']=errs
    b.close(); return r
with sync_playwright() as p:
    out=[run(p,390,664,'short'),run(p,390,844,'tall')]
print(json.dumps(out,ensure_ascii=False,indent=1))
