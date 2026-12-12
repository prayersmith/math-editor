'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desk',{
  info:()=>ipcRenderer.invoke('info'),
  copy:o=>ipcRenderer.invoke('copy',o),
  savePng:o=>ipcRenderer.invoke('savePng',o),
  finish:o=>ipcRenderer.invoke('finish',o),
  cancel:()=>ipcRenderer.invoke('cancel'),
  checkUpdate:()=>ipcRenderer.invoke('checkUpdate'),
  version:()=>ipcRenderer.invoke('version'),
  about:()=>ipcRenderer.invoke('about'),
  linkWord:()=>ipcRenderer.invoke('linkWord'),
  setLang:l=>ipcRenderer.invoke('setLang',l)
});
