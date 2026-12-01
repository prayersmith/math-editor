import re, subprocess, shutil, os
SRC=open('/home/claude/work/arabic-math-editor.html',encoding='utf-8').read()
def run(src_text,out,orig):
    open('/tmp/_in.html','w',encoding='utf-8').write(src_text)
    subprocess.run(['python3','/home/claude/work/build/webprotect/build.py','/tmp/_in.html',out,'1',orig],check=True)
GH='https://prayersmith.github.io/math-editor/'
# 1. Claude link: full credits + banner to the official link
s=SRC; m=re.search(r'<body[^>]*>',s)
bar='\n<div class="offbar"><span>📢 الرابط الرسمي لمحرر المعادلات العربي صار:</span> <a href="https://prayersmith.github.io/math-editor/" target="_blank" rel="noopener" dir="ltr">prayersmith.github.io/math-editor</a> <span>افتحه واحفظه عندك.</span></div>'
s=s[:m.end()]+bar+s[m.end():]
s=s.replace("</style>",".offbar{background:#e6f3ef;color:#0b4f3f;border-bottom:1px solid #b9ddd2;text-align:center;padding:9px 12px;font-size:15px;line-height:1.7}.offbar a{color:#0b6b4f;font-weight:700;text-decoration:underline;word-break:break-all}\n</style>",1)
a='Object.assign(EN,{'; assert s.count(a)==1
s=s.replace(a,a+'"📢 الرابط الرسمي لمحرر المعادلات العربي صار:":"📢 The official link of the Arabic Math Editor is now:","افتحه واحفظه عندك.":"Open it and bookmark it.",',1)
run(s,'/home/claude/work/build/web-protected.html',GH)
# 2. GitHub: local fonts + app head
s=SRC
s=re.sub(r'<link rel="preconnect"[^>]*>\n','',s)
s=re.sub(r'<link href="https://fonts.googleapis.com[^>]*>','<link rel="stylesheet" href="fonts.css">',s); assert 'googleapis' not in s
head='<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color" content="#0e6658">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="محرر المعادلات">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="icon" href="icon-192.png">\n'
site_src=s.replace('<head>\n','<head>\n'+head,1)
# 2a. public: name and rights only
p=re.sub(r'\s*<div class="school">.*?</div>','',site_src,count=1,flags=re.S)
p,n=re.subn(r'\s*<div class="sup">.*?</ul>\s*</div>','',p,flags=re.S); assert n==2
run(p,'/home/claude/work/build/site/index.html',GH)
# 2b. review page: all credits, in a sub-folder
r=re.sub(r'<link rel="manifest"[^>]*>\n|<meta name="theme-color"[^>]*>\n|<meta name="apple-mobile-web-app-capable"[^>]*>\n|<meta name="mobile-web-app-capable"[^>]*>\n|<meta name="apple-mobile-web-app-title"[^>]*>\n|<link rel="apple-touch-icon"[^>]*>\n','',site_src)
r=r.replace("const FONT_BASE='mfonts/'","const FONT_BASE='../mfonts/'",1)
r=r.replace("new URL('pdfjs/',location.href)","new URL('../pdfjs/',location.href)",1)
r=r.replace('<link rel="icon" href="icon-192.png">','<link rel="icon" href="../icon-192.png">\n<meta name="robots" content="noindex,nofollow">',1).replace('<link rel="stylesheet" href="fonts.css">','<link rel="stylesheet" href="../fonts.css">',1)
run(r,'/home/claude/work/build/rev/review-67ba23uj/index.html',GH)
sw=open('/home/claude/work/build/site/sw.js').read(); sw=re.sub(r"const VERSION='v\d+'","const VERSION='v21'",sw); open('/home/claude/work/build/site/sw.js','w').write(sw); shutil.copy('/home/claude/work/build/site/sw.js','/home/claude/work/build/rev/sw.js')
print('built')
