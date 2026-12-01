'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('nebula', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveState: (next) => ipcRenderer.invoke('state:set', next),
  resetAll: () => ipcRenderer.invoke('app:reset'),

  addFolder: () => ipcRenderer.invoke('lib:add-folder'),
  scanLibrary: (folders) => ipcRenderer.invoke('lib:scan', folders),
  pickVideo: () => ipcRenderer.invoke('lib:pick-file'),

  verifyKey: (key) => ipcRenderer.invoke('tmdb:verify', key),
  tmdb: (route, params) => ipcRenderer.invoke('tmdb:get', { route, params }),
  findSubtitles: (filePath) => ipcRenderer.invoke('subs:find', filePath),
  onlineUrl: () => ipcRenderer.invoke('online:url'),
  trailerEmbed: (key) => ipcRenderer.invoke('trailer:embed', key),

  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  showInFolder: (filePath) => ipcRenderer.invoke('shell:show', filePath),

  mediaUrl: (filePath) => `nebula-media://file/${encodeURIComponent(filePath)}`,
  pathForFile: (file) => webUtils.getPathForFile(file),

  info: () => ipcRenderer.invoke('app:info'),
  online: (path) => ipcRenderer.invoke('online:get', path),
  downloads: {
    list: () => ipcRenderer.invoke('dl:list'),
    add: (item) => ipcRenderer.invoke('dl:add', item),
    pause: (id) => ipcRenderer.invoke('dl:pause', id),
    resume: (id) => ipcRenderer.invoke('dl:resume', id),
    remove: (id, options) => ipcRenderer.invoke('dl:remove', id, options),
    pickFolder: () => ipcRenderer.invoke('dl:pick-folder'),
    openFolder: () => ipcRenderer.invoke('dl:open-folder'),
    watched: (filePath) => ipcRenderer.invoke('dl:watched', filePath),
    onChange: (callback) => { ipcRenderer.on('dl:changed', (_event, list) => callback(list)); }
  },
  updates: {
    get: () => ipcRenderer.invoke('updates:get'),
    check: () => ipcRenderer.invoke('updates:check'),
    install: () => ipcRenderer.invoke('updates:install'),
    download: () => ipcRenderer.invoke('updates:download'),
    onChange: (callback) => {
      ipcRenderer.on('updates:changed', (_event, status) => callback(status));
    }
  },

  window: {
    minimize: () => ipcRenderer.send('win:minimize'),
    toggleMaximize: () => ipcRenderer.send('win:toggle'),
    close: () => ipcRenderer.send('win:close'),
    onMaximizedChange: (callback) => {
      ipcRenderer.on('win:maximized', (_event, isMax) => callback(Boolean(isMax)));
    }
  }
});
