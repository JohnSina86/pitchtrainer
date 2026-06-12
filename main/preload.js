'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pitchTrainer', {
  version: process.env.npm_package_version || '0.1.0',
  getAudioDevices: () => ipcRenderer.invoke('get-audio-devices'),
  log:             (msg) => ipcRenderer.send('log', msg),
  minimize:        ()    => ipcRenderer.send('window-minimize'),
  maximize:        ()    => ipcRenderer.send('window-maximize'),
  close:           ()    => ipcRenderer.send('window-close'),
});

