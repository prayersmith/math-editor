import base64, json, subprocess, sys, re
SRC, OUT, LOCKFILE = sys.argv[1], sys.argv[2], sys.argv[3]=='1'
ORIGURL = sys.argv[4] if len(sys.argv)>4 else 'https://claude.ai/artifact/2edn1jpowbcpRVsK87sPuy'
b=lambda t: base64.b64encode(t.encode('utf-8')).decode()
g=open('/home/claude/work/build/webprotect/guard.js',encoding='utf-8').read()
for k,v in {'__NA__':'محمد حسن المتولي','__NE__':'Mohammed Hassan Al-Metwally','__ORIG__':ORIGURL,
  '__TTL__':'محرر المعادلات العربي','__T1__':'هذه نسخة غير أصلية من «محرر المعادلات العربي»',
  '__T2__':'المحرر من إعداد أ. محمد حسن المتولي، وجميع حقوقه محفوظة. النسخة الأصلية المجانية متاحة على الرابط:',
  '__T3__':'This is an unofficial copy of the Arabic Math Editor by Mohammed Hassan Al-Metwally. Use the original link above.'}.items():
    g=g.replace(k,b(v))
g=g.replace('__LOCK_FILE__','true' if LOCKFILE else 'false')
s=open(SRC,encoding='utf-8').read()
i=s.index('<script>')+len('<script>'); j=s.index('</script>',i)
js=s[i:j]; k=js.rindex('})();')
js=js[:k]+g+'\n'+js[k:]
open('/tmp/in.js','w',encoding='utf-8').write(js)
opts={"compact":True,"stringArray":True,"stringArrayEncoding":["base64"],"stringArrayThreshold":0.85,"stringArrayRotate":True,"stringArrayShuffle":True,
 "identifierNamesGenerator":"hexadecimal","renameGlobals":False,"selfDefending":False,"controlFlowFlattening":False,"deadCodeInjection":False,
 "unicodeEscapeSequence":False,"transformObjectKeys":False,"splitStrings":False,"target":"browser"}
open('/tmp/obf.json','w').write(json.dumps(opts))
subprocess.run(['npx','javascript-obfuscator','/tmp/in.js','--output','/tmp/out.js','--config','/tmp/obf.json'],check=True,cwd='/home/claude/work/build/webprotect',stdout=subprocess.DEVNULL)
o=open('/tmp/out.js',encoding='utf-8').read()
assert '</script' not in o.lower()
s=s[:i]+'\n'+o+'\n'+s[j:]
open(OUT,'w',encoding='utf-8').write(s)
print(len(s))
