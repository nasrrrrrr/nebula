'use strict';

const { app, ipcMain } = require('electron');
const { existsSync } = require('node:fs');
const path = require('node:path');
const releases = require('./releases');

function registerUpdates(getWindow, readState) {
  const supported = app.isPackaged && process.platform === 'win32' &&
    !process.env.PORTABLE_EXECUTABLE_FILE &&
    existsSync(path.join(process.resourcesPath, 'app-update.yml'));
  const updater = supported ? require('electron-updater').autoUpdater : null;
  let status = supported ? { phase: 'idle' } : {
    phase: 'unsupported',
    reason: !app.isPackaged ? 'development' : process.env.PORTABLE_EXECUTABLE_FILE ? 'portable' : 'feed'
  };
  let operation = null;

  function publish(phase, details = {}) {
    status = { ...details, phase };
    const window = getWindow();
    if (window && !window.isDestroyed()) window.webContents.send('updates:changed', status);
  }

  async function check() {
    if (!updater || operation || ['ready', 'installing'].includes(status.phase)) return status;
    operation = (async () => {
      publish('checking');
      try {
        const result = await updater.checkForUpdates();
        if (result?.downloadPromise) await result.downloadPromise;
        if (status.phase === 'checking') publish('current');
      } catch {
        publish('error');
      }
    })();
    try {
      await operation;
    } finally {
      operation = null;
    }
    return status;
  }

  if (updater) {
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = false;
    updater.allowDowngrade = false;
    updater.on('error', () => publish('error'));
    updater.on('update-not-available', () => publish('current'));
    updater.on('update-available', ({ version }) => publish('downloading', { version, percent: 0 }));
    updater.on('download-progress', ({ percent }) => {
      const progress = Math.max(0, Math.min(100, Math.round(percent)));
      if (status.phase === 'downloading' && Number.isFinite(progress) && progress !== status.percent) {
        publish('downloading', { version: status.version, percent: progress });
      }
    });
    updater.on('update-downloaded', ({ version }) => publish('ready', { version }));

    const periodicCheck = () => {
      if (readState().prefs.autoUpdates !== false) void check();
    };
    setTimeout(periodicCheck, 5000).unref();
    setInterval(periodicCheck, 4 * 60 * 60 * 1000).unref();
  }

  ipcMain.handle('updates:get', () => ({
    status,
    version: app.getVersion(),
    notes: releases[app.getVersion()] || []
  }));
  ipcMain.handle('updates:check', check);
  ipcMain.handle('updates:install', () => {
    if (status.phase !== 'ready') return;
    publish('installing', { version: status.version });
    try {
      updater.quitAndInstall(false, true);
    } catch (error) {
      publish('error');
      throw error;
    }
  });
}

module.exports = { registerUpdates };
