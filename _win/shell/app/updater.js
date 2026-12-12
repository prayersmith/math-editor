'use strict';
// Finds the newest release of the program on GitHub.
// Electron's net.fetch does not report the final address after a redirect, so the tag is read from the page itself.
const {net}=require('electron');
const REPO='https://github.com/prayersmith/math-editor';
const SETUP_NAME='ArabicMathEditor-Setup.exe';
const verNum=v=>String(v).replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0);
function newer(a,b){ const x=verNum(a), y=verNum(b); for(let i=0;i<3;i++){ if((x[i]||0)!==(y[i]||0)) return (x[i]||0)>(y[i]||0); } return false; }
async function page(url){ const r=await net.fetch(url,{redirect:'follow',cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status); return r.text(); }
// -> {tag:'v1.2.3', version:'1.2.3'} or null when nothing is published
async function latest(){
  const m=/\/releases\/tag\/(v?(\d+\.\d+\.\d+))["?#\/<\s]/.exec(await page(REPO+'/releases/latest'));
  return m?{tag:m[1],version:m[2]}:null;
}
// The installer attached to that release: any .exe is accepted, whatever it was named when uploaded.
async function installerUrl(tag){
  try{
    const html=await page(REPO+'/releases/expanded_assets/'+encodeURIComponent(tag));
    const m=/href="(\/prayersmith\/math-editor\/releases\/download\/[^"]+\.exe)"/i.exec(html);
    if(m) return 'https://github.com'+m[1].replace(/&amp;/g,'&');
  }catch(e){}
  return REPO+'/releases/download/'+tag+'/'+SETUP_NAME;
}
module.exports={newer,latest,installerUrl,REPO};
