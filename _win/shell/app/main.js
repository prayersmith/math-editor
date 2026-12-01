'use strict';
// محرر المعادلات العربي — Windows program shell.
// Plain launch: the editor on its own.
// Word launch:  ArabicMathEditor.exe --word --out "<base path>" [--in "<file with equation code>"]
//   On "insert/update" it writes <base>.png, <base>.code.txt, <base>.size.txt, <base>.table.html (tables only), then <base>.done
//   --cells "<file>": the text a table's cells hold in Word, so editing keeps what was typed there
//   On cancel or window close it writes <base>.cancel
const {app,BrowserWindow,ipcMain,clipboard,nativeImage,dialog,Menu,shell,net}=require('electron');
const {spawn}=require('child_process'), os=require('os');
const path=require('path'), fs=require('fs');

const args=process.argv.slice(1);
const argVal=k=>{ const i=args.indexOf(k); return i>=0&&i+1<args.length?args[i+1]:null; };
const wordMode=args.includes('--word');
const outBase=argVal('--out');
const inFile=argVal('--in');
const cellsFile=argVal('--cells');   // a table being edited: the text of its cells in Word (UTF-16, rows split by \x1e, cells by \x1f)
let finished=false, win=null;

// interface language chosen in the editor (ar/en), remembered for the program's own dialogs
let lang='ar';
const langFile=()=>path.join(app.getPath('userData'),'lang.txt');
function loadLang(){ try{ lang=fs.readFileSync(langFile(),'utf8').trim()==='en'?'en':'ar'; }catch(e){} }
const T=(ar,en)=>lang==='en'?en:ar;
const winTitle=()=>T('محرر المعادلات العربي — إعداد: أ. محمد حسن المتولي','Arabic Math Editor — by Mohammed Hassan Al-Metwally');
// Word is "linked" when our add-in sits in Word's startup folder; Word is present when its user folder exists
const wordDir=()=>path.join(process.env.APPDATA||app.getPath('appData'),'Microsoft','Word');
const isLinked=()=>{ try{ return fs.existsSync(path.join(wordDir(),'STARTUP','ArabicMathEditor.dotm')); }catch(e){ return false; } };
const hasWord=()=>{ try{ return fs.existsSync(wordDir()); }catch(e){ return false; } };

app.setName('ArabicMathEditor');
app.setAppUserModelId('com.almetwally.arabicmatheditor');

// tell the Word macro where the program lives (read from %APPDATA%\ArabicMathEditor\exe-path.txt)
function recordExePath(){
  try{ const dir=app.getPath('userData'); fs.mkdirSync(dir,{recursive:true}); fs.writeFileSync(path.join(dir,'exe-path.txt'),Buffer.concat([Buffer.from([0xFF,0xFE]),Buffer.from(process.execPath,'utf16le')])); }catch(e){}  // UTF-16 so the Word macro reads Arabic folder names correctly
}

function writeCancel(){ if(wordMode&&outBase&&!finished){ finished=true; try{ fs.writeFileSync(outBase+'.cancel','1'); }catch(e){} } }

function createWindow(){
  win=new BrowserWindow({
    width:wordMode?1100:1240, height:wordMode?820:900, minWidth:720, minHeight:560,
    title:winTitle(),
    icon:path.join(__dirname,'icon.png'),
    alwaysOnTop:wordMode, autoHideMenuBar:true, backgroundColor:'#edf0f3',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:false}
  });
  win.loadFile(path.join(__dirname,'index.html'));
  // links in the editor open in the normal browser, never inside the program
  win.webContents.setWindowOpenHandler(({url})=>{ if(/^https?:/.test(url)) shell.openExternal(url); return {action:'deny'}; });
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.on('page-title-updated',e=>e.preventDefault());
  win.on('closed',()=>{ writeCancel(); win=null; });
  if(wordMode){ win.once('ready-to-show',()=>{ win.show(); win.focus(); }); win.on('show',()=>setTimeout(()=>{ if(win) win.setAlwaysOnTop(false); },1500)); }
}

ipcMain.handle('info',()=>{
  let code=null;
  if(wordMode&&inFile){ try{ code=fs.readFileSync(inFile,'utf8').trim(); }catch(e){} }
  let cells=null;
  if(wordMode&&cellsFile){ try{ const b=fs.readFileSync(cellsFile); const t=(b[0]===0xFF&&b[1]===0xFE)?b.slice(2).toString('utf16le'):b.toString('utf8'); cells=t.split('\x1e').map(r=>r.split('\x1f')); }catch(e){} }
  return {mode:wordMode?'word':'app',code,cells,store:!!process.windowsStore,linked:isLinked(),hasWord:hasWord()};
});
ipcMain.handle('copy',(e,{png,code,table})=>{
  // a table goes to Word as a real table (cells you can type in), with its code kept for editing later
  if(table){ clipboard.write({html:table,text:'ARABIC-EQ:'+code}); return true; }
  const img=nativeImage.createFromBuffer(Buffer.from(png));
  const b64=Buffer.from(png).toString('base64'); const sz=img.getSize();
  const html=`<img src="data:image/png;base64,${b64}" width="${Math.round(sz.width/2)}" height="${Math.round(sz.height/2)}" alt="ARABIC-EQ:${code}">`;
  clipboard.write({image:img,html,text:'ARABIC-EQ:'+code});
  return true;
});
ipcMain.handle('savePng',async(e,{filename,data})=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),filename),filters:[{name:(path.extname(filename).slice(1)||'png').toUpperCase(),extensions:[path.extname(filename).slice(1)||'png']}]});
  if(r.canceled||!r.filePath) return false;
  fs.writeFileSync(r.filePath,Buffer.from(data)); return true;
});
ipcMain.handle('finish',(e,{png,code,wPt,hPt,descPt,table})=>{
  if(!wordMode||!outBase) return false;
  if(table) fs.writeFileSync(outBase+'.table.html','<!DOCTYPE html><html><head><meta charset="utf-8"></head>'+String(table).replace(/^<html>/,'').replace(/<\/html>$/,'')+'</html>','utf8');
  fs.writeFileSync(outBase+'.png',Buffer.from(png));
  fs.writeFileSync(outBase+'.code.txt',code,'ascii');
  fs.writeFileSync(outBase+'.size.txt',[wPt,hPt,descPt].map(v=>v.toFixed(2)).join(';'),'ascii');
  fs.writeFileSync(outBase+'.done','1');
  finished=true; app.quit(); return true;
});
ipcMain.handle('cancel',()=>{ writeCancel(); app.quit(); return true; });

/* ---------------- updates ----------------
   The newest installer is published as a GitHub release of prayersmith/math-editor:
   tag  vX.Y.Z   and one file named  ArabicMathEditor-Setup.exe
   The program reads the tag of the latest release and offers the update; nothing installs without the user's consent. */
const upd=require('./updater');
const content=require('./content');
let updating=false;
async function checkUpdate(manual){
  if(updating||wordMode) return;
  if(!process.windowsStore){ const cr=await content.check(); if(cr.state==='new'&&manual&&win) await dialog.showMessageBox(win,{type:'info',title:T('التحديث','Updates'),message:T('نُزّل تحديث للمحرر.','An editor update was downloaded.'),detail:T('يظهر بعد إغلاق البرنامج وفتحه مرة أخرى.','It appears after you close the program and open it again.'),buttons:[T('موافق','OK')]}); }
  if(process.windowsStore){   // the Microsoft Store delivers updates for the Store edition
    if(manual&&win) dialog.showMessageBox(win,{type:'info',title:T('التحديث','Updates'),message:T('تصل تحديثات هذه النسخة تلقائيًا من متجر Microsoft.','This edition is updated automatically by the Microsoft Store.'),detail:T('الإصدار الحالي: ','Current version: ')+app.getVersion(),buttons:[T('موافق','OK')]});
    return;
  }
  let latest=null;
  try{ latest=await upd.latest(); }catch(e){ if(manual&&win) dialog.showMessageBox(win,{type:'warning',title:T('التحديث','Updates'),message:T('تعذّر الاتصال للبحث عن تحديث.','Could not connect to check for updates.'),detail:T('تأكد من اتصال الإنترنت ثم حاول مرة أخرى.','Check your internet connection and try again.'),buttons:[T('موافق','OK')]}); return; }
  if(!latest||!upd.newer(latest.version,app.getVersion())){
    if(manual&&win) dialog.showMessageBox(win,{type:'info',title:T('التحديث','Updates'),message:T('أنت تستخدم أحدث إصدار.','You have the latest version.'),detail:T('الإصدار الحالي: ','Current version: ')+app.getVersion(),buttons:[T('موافق','OK')]});
    return;
  }
  if(!win) return;
  const ans=await dialog.showMessageBox(win,{type:'info',title:T('تحديث محرر المعادلات العربي','Arabic Math Editor update'),message:T('يوجد إصدار جديد: ','A new version is available: ')+latest.version,
    detail:T('الإصدار الحالي: ','Current version: ')+app.getVersion()+T('\nسيُنزَّل التحديث ثم يبدأ التثبيت، وأغلق Word قبل المتابعة.','\nThe update will download and then install. Close Word before you continue.'),buttons:[T('تحديث الآن','Update now'),T('لاحقًا','Later')],defaultId:0,cancelId:1,noLink:true});
  if(ans.response!==0) return;
  updating=true;
  try{
    if(win){ win.setProgressBar(2); win.setTitle(T('جارٍ تنزيل التحديث…','Downloading the update…')); }
    const r=await net.fetch(await upd.installerUrl(latest.tag),{redirect:'follow',cache:'no-store'});
    if(!r.ok) throw new Error('HTTP '+r.status);
    const buf=Buffer.from(await r.arrayBuffer());
    if(buf.length<5e6||buf[0]!==0x4D||buf[1]!==0x5A) throw new Error('bad file');
    const file=path.join(os.tmpdir(),'ArabicMathEditor-Setup-'+latest.version+'.exe');
    fs.writeFileSync(file,buf);
    spawn(file,[],{detached:true,stdio:'ignore'}).unref();
    app.quit();
  }catch(e){
    updating=false;
    if(win){ win.setProgressBar(-1); win.setTitle(winTitle());
      dialog.showMessageBox(win,{type:'warning',title:T('التحديث','Updates'),message:T('تعذّر تنزيل التحديث.','The update could not be downloaded.'),detail:T('حاول لاحقًا من قائمة «مساعدة ← البحث عن تحديث».','Try again later from “Help → Check for updates”.'),buttons:[T('موافق','OK')]}); }
  }
}
ipcMain.handle('checkUpdate',()=>{ checkUpdate(true); return true; });
ipcMain.handle('version',()=>app.getVersion());
ipcMain.handle('setLang',(e,l)=>{ lang=l==='en'?'en':'ar'; try{ fs.mkdirSync(app.getPath('userData'),{recursive:true}); fs.writeFileSync(langFile(),lang); }catch(err){} if(win&&!updating) win.setTitle(winTitle()); return true; });
// links the editor to Word: runs the same script the installer runs (the Store edition has no installer step)
ipcMain.handle('linkWord',()=>{
  const script=path.join(process.resourcesPath,'word','setup-word.vbs');
  const wscript=path.join(process.env.SystemRoot||'C:\\Windows','System32','wscript.exe');
  if(!fs.existsSync(script)) return false;
  spawn(wscript,['//nologo',script].concat(process.windowsStore?['/store']:[]),{detached:true,stdio:'ignore'}).unref();
  return true;
});
ipcMain.handle('about',()=>{ if(win) dialog.showMessageBox(win,{type:'info',title:T('عن المحرر','About'),message:T('محرر المعادلات العربي','Arabic Math Editor'),detail:T('الإصدار ','Version ')+app.getVersion()+' ('+content.current()+')'+T('\nإعداد: أ. محمد حسن المتولي','\nBy Mohammed Hassan Al-Metwally'),buttons:[T('موافق','OK')]}); return true; });

app.whenReady().then(()=>{ Menu.setApplicationMenu(null); loadLang(); recordExePath();
  if(!process.windowsStore) content.install();           // the Store edition takes its updates from the Store only
  createWindow();
  if(!process.windowsStore) setTimeout(()=>content.check(),wordMode?6000:2500);   // silent: a newer editor page is stored for the next launch
  if(!wordMode) setTimeout(()=>checkUpdate(false),4000); });
app.on('window-all-closed',()=>{ writeCancel(); app.quit(); });
