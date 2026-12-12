# Minimal MSIX/APPX packer (same layout as makemsix: files, assets, AppxManifest.xml, AppxBlockMap.xml, [Content_Types].xml)
import os,sys,zlib,struct,hashlib,base64,time
from xml.sax.saxutils import escape
STAGE,ASSETS,MANIFEST,OUT=sys.argv[1:5]
BLK=65536
files=[]
for root,dirs,fs in os.walk(STAGE):
    dirs.sort()
    for f in sorted(fs):
        p=os.path.join(root,f); files.append(('app/'+os.path.relpath(p,STAGE).replace(os.sep,'/'),p))
files+= [('assets/'+f,os.path.join(ASSETS,f)) for f in sorted(os.listdir(ASSETS))]
dt=time.localtime(); DT=(dt.tm_hour<<11)|(dt.tm_min<<5)|(dt.tm_sec//2); DD=((dt.tm_year-1980)<<9)|(dt.tm_mon<<5)|dt.tm_mday
out=open(OUT,'wb'); central=[]; bm=[]
def entry(name,data,compress):
    nb=name.encode('utf-8'); flags=0x0008|(0x0800 if any(ord(c)>127 for c in name) else 0)
    off=out.tell(); method=8 if compress else 0
    out.write(struct.pack('<IHHHHHIIIHH',0x04034b50,20,flags,method,DT,DD,0,0,0,len(nb),0)); out.write(nb)
    crc=0; csize=0; blocks=[]
    for i in range(0,len(data),BLK):
        b=data[i:i+BLK]; crc=zlib.crc32(b,crc); h=base64.b64encode(hashlib.sha256(b).digest()).decode()
        if compress:
            c=zlib.compressobj(9,zlib.DEFLATED,-15); z=c.compress(b)+c.flush(zlib.Z_FULL_FLUSH)
            out.write(z); csize+=len(z); blocks.append((h,len(z)))
        else:
            out.write(b); csize+=len(b); blocks.append((h,None))
    if compress: out.write(b'\x03\x00'); csize+=2      # final empty deflate block (not part of any block size)
    out.write(struct.pack('<IIII',0x08074b50,crc&0xffffffff,csize,len(data)))
    central.append((nb,flags,method,crc&0xffffffff,csize,len(data),off))
    return 30+len(nb),blocks
def fileel(name,data,lfh,blocks):
    return '<File Name="%s" Size="%d" LfhSize="%d">%s</File>'%(escape(name.replace('/','\\'),{'"':'&quot;'}),len(data),lfh,''.join('<Block Hash="%s"%s/>'%(h,(' Size="%d"'%s) if s is not None else '') for h,s in blocks))
els=[]
for name,p in files:
    data=open(p,'rb').read(); lfh,blocks=entry(name,data,not name.lower().endswith('.png')); els.append(fileel(name,data,lfh,blocks))
# the manifest is written next, and listed in the block map; compute its entry first into a buffer-free pass
man=open(MANIFEST,'rb').read()
# block map must contain the manifest entry: compute blocks without writing
def blocks_of(data,compress=True):
    r=[]
    for i in range(0,len(data),BLK):
        b=data[i:i+BLK]; h=base64.b64encode(hashlib.sha256(b).digest()).decode()
        c=zlib.compressobj(9,zlib.DEFLATED,-15); r.append((h,len(c.compress(b)+c.flush(zlib.Z_FULL_FLUSH))))
    return r
els.append(fileel('AppxManifest.xml',man,30+len('AppxManifest.xml'),blocks_of(man)))
bmx=('<?xml version="1.0" encoding="UTF-8" standalone="no"?><BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">'+''.join(els)+'</BlockMap>').encode('utf-8')
entry('AppxManifest.xml',man,True)
entry('AppxBlockMap.xml',bmx,True)
exts=sorted({os.path.splitext(n)[1][1:].lower() for n,_ in files if os.path.splitext(n)[1]})
ct={'dll':'application/x-msdownload','exe':'application/x-msdownload','png':'image/png','html':'text/html','json':'application/json','txt':'text/plain','dotm':'application/vnd.ms-word.document.macroenabled.12'}
cts=('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+''.join('<Default ContentType="%s" Extension="%s"/>'%(ct.get(e,'application/octet-stream'),e) for e in exts if e!='xml')+'<Default ContentType="application/vnd.ms-appx.manifest+xml" Extension="xml"/><Override ContentType="application/vnd.ms-appx.blockmap+xml" PartName="/AppxBlockMap.xml"/></Types>').encode()
entry('[Content_Types].xml',cts,True)
cd=out.tell()
for nb,flags,method,crc,cs,us,off in central:
    out.write(struct.pack('<IHHHHHHIIIHHHHHII',0x02014b50,20,20,flags,method,DT,DD,crc,cs,us,len(nb),0,0,0,0,0,off)); out.write(nb)
end=out.tell()
out.write(struct.pack('<IHHHHIIH',0x06054b50,0,0,len(central),len(central),end-cd,cd,0)); out.close()
print(OUT,os.path.getsize(OUT),len(central),'entries')
