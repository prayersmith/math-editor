import re,subprocess
S=open('/home/claude/work/arabic-math-editor.html',encoding='utf-8').read()
s=re.sub(r'<link rel="preconnect"[^>]*>\n','',S)
s=re.sub(r'<link href="https://fonts.googleapis.com[^>]*>','<link rel="stylesheet" href="fonts.css">',s)
s=re.sub(r'\s*<div class="school">.*?</div>','',s,count=1,flags=re.S)
s,n=re.subn(r'\s*<div class="sup">.*?</ul>\s*</div>','',s,flags=re.S); assert n==2
import base64
MATHAR=base64.b64encode(open('/home/claude/math-editor/fonts/mathar.otf','rb').read()).decode()
s=s.replace('</head>','<style>@font-face{font-family:"Mathar";src:url(data:font/otf;base64,'+MATHAR+');font-display:swap}</style></head>',1)
tag='<script src="hw/pen-v3.js?v=2"></script>'; assert s.count(tag)==1
board='''<script>(function(){function add(){var nav=document.getElementById('menubar');if(!nav||document.getElementById('mbBoard'))return;var b=document.createElement('button');b.type='button';b.id='mbBoard';b.className='mb-hwpen';b.title='السبورة الرياضية العربية: تفتح في المتصفح (تحتاج إنترنت)';b.textContent='🖍 السبورة';b.onclick=function(){window.open('https://editor.arabmathlab.com/board/','_blank')};var a=document.getElementById('mbLib');a?a.after(b):nav.appendChild(b)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(add,200)});else setTimeout(add,200)})();</script>
'''
s=s.replace('</head>','<style>#btnPen,#penHint{display:none!important}</style></head>',1)
s=s.replace(tag,board+'<script src="https://prayersmith.github.io/math-editor/hw/pen-v3.js?v=2"></script>')
# PHONEOFF: the Windows program never uses the phone interface (it stays a separate version)
for a,b in [("if(vw<=700||(coarse&&(Math.min(vw,vh)<=500||sc<=500))) return 'phone';","if(vw<=700||(coarse&&(Math.min(vw,vh)<=500||sc<=500))) return 'desk';"),
            ("if(coarse&&vw<=1400) return 'tablet';",""),
            ("const pref=load(DEV_KEY)||'auto';","let pref=load(DEV_KEY)||'auto'; if(pref==='phone') pref='auto';"),
            ("const order=['auto','desk','tablet','phone'];","const order=['auto','desk','tablet'];")]:
    assert s.count(a)==1,a; s=s.replace(a,b)
open('/tmp/_desk_in.html','w',encoding='utf-8').write(s)
subprocess.run(['python3','/home/claude/work/build/webprotect/build_desk2.py','/tmp/_desk_in.html','/tmp/desk_final.html','0'],check=True)
