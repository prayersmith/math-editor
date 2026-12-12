'use strict';
// Content updates: the editor page itself is downloaded from GitHub Pages in the background, so a new installer
// is only needed when the program shell (this file, main.js, preload.js) changes.
//   <BASE>version.json  {c, sha256, size, minShell}     <BASE>index.html  the page
// The page is verified (sha256), kept in the user's profile and used from the next launch.
const {app,net,protocol}=require('electron');
const path=require('path'), fs=require('fs'), crypto=require('crypto'), {pathToFileURL,fileURLToPath}=require('url');
const SHELL=1;                                   // raise it when the page needs a newer shell (preload/main)
const BASE=(!app.isPackaged&&process.env.AME_CONTENT_BASE)||'https://prayersmith.github.io/math-editor/desktop/';   // the override works in development only
const dir=()=>path.join(app.getPath('userData'),'content');
const readJSON=f=>{ try{ return JSON.parse(fs.readFileSync(f,'utf8')); }catch(e){ return null; } };
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const bundled=()=>readJSON(path.join(__dirname,'content.json'))||{c:0};
function cached(){
  try{
    const m=readJSON(path.join(dir(),'meta.json')); if(!m||!(m.c>bundled().c)||(m.minShell||1)>SHELL) return null;
    const buf=fs.readFileSync(path.join(dir(),'index.html')); if(sha(buf)!==m.sha256) return null;
    return {meta:m,buf};
  }catch(e){ return null; }
}
let active=null;
// call before the window opens: when a newer verified page is stored, serve it in place of the bundled index.html
function install(){
  active=cached(); if(!active) return;
  const idx=path.normalize(path.join(__dirname,'index.html')).toLowerCase();
  protocol.handle('file',req=>{
    try{ const p=path.normalize(fileURLToPath(req.url.split('?')[0].split('#')[0])).toLowerCase();
      if(p===idx) return new Response(active.buf,{headers:{'content-type':'text/html; charset=utf-8'}}); }catch(e){}
    return net.fetch(req.url,{bypassCustomProtocolHandlers:true});
  });
}
const current=()=>active?active.meta.c:bundled().c;
// background check; resolves {state:'new'|'same'|'error'|'blocked', c}
async function check(){
  try{
    const r=await net.fetch(BASE+'version.json?'+Date.now(),{cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status);
    const m=await r.json();
    if(!m||!Number.isInteger(m.c)||!/^[0-9a-f]{64}$/.test(m.sha256||'')) throw new Error('bad meta');
    if((m.minShell||1)>SHELL) return {state:'blocked',c:m.c};
    const have=Math.max(bundled().c, (readJSON(path.join(dir(),'meta.json'))||{c:0}).c);
    if(m.c<=have) return {state:'same',c:have};
    const rr=await net.fetch(BASE+'index.html?c='+m.c,{cache:'no-store'}); if(!rr.ok) throw new Error('HTTP '+rr.status);
    const buf=Buffer.from(await rr.arrayBuffer());
    if(buf.length<2e5||sha(buf)!==m.sha256) throw new Error('hash');
    fs.mkdirSync(dir(),{recursive:true});
    const tmp=path.join(dir(),'index.tmp'); fs.writeFileSync(tmp,buf); fs.renameSync(tmp,path.join(dir(),'index.html'));
    fs.writeFileSync(path.join(dir(),'meta.json'),JSON.stringify({c:m.c,sha256:m.sha256,minShell:m.minShell||1}));
    return {state:'new',c:m.c};
  }catch(e){ return {state:'error',err:String(e&&e.message||e)}; }
}
module.exports={install,check,current,SHELL};
