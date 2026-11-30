'use strict';

/**
 * Auto-updates.
 *
 * Installer builds (NSIS) with a feed use electron-updater: background
 * download, "Restart and update" prompt, and install on quit.
 *
 * Portable builds, and installers without app-update.yml, fall back to a
 * lightweight checker that reads the same feed (latest.yml or the GitHub
 * latest release) and offers the download page.
 *
 * The feed is baked in at build time (scripts/build.js writes
 * src/update-feed.json) from NEBULA_UPDATE_URL or NEBULA_UPDATE_GITHUB.
 */

const { app, ipcMain, shell } = require('electron');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const releases = require('./releases');
const { compareVersions, parseLatestYml } = require('./update-utils');

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;
const FOCUS_RECHECK_MS = 60 * 60 * 1000;

function readFeed() {
  try {
    const feed = JSON.parse(readFileSync(path.join(__dirname, 'update-feed.json'), 'utf8'));
    if (feed.provider === 'github' && /^[\w.-]+\/[\w.-]+$/.test(feed.repo || '')) return feed;
    if (feed.provider === 'generic' && /^https:\/\//.test(feed.url || '')) return feed;
  } catch { /* no feed baked in */ }
  return null;
}

/** Lite check for portable builds: resolves { version, url } or null. */
async function liteLatest(feed) {
  const headers = { 'user-agent': `Nebula/${app.getVersion()}` };
  if (feed.provider === 'github') {
    const response = await fetch(`https://api.github.com/repos/${feed.repo}/releases/latest`, {
      headers: { ...headers, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const release = await response.json();
    const asset = (release.assets || []).find((a) => /Portable.*\.exe$/i.test(a.name)) ||
      (release.assets || []).find((a) => /\.exe$/i.test(a.name));
    return { version: String(release.tag_name || '').replace(/^v/, ''), url: asset?.browser_download_url || release.html_url, notes: release.body || '' };
  }
  const base = feed.url.endsWith('/') ? feed.url : `${feed.url}/`;
  const response = await fetch(new URL('latest.yml', base), { headers, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Feed answered ${response.status}`);
  const latest = parseLatestYml(await response.text());
  if (!latest) throw new Error('Feed has no version');
  const file = latest.path ? latest.path.replace('Setup', 'Portable') : '';
  return { version: latest.version, url: file ? new URL(file, base).href : base };
}

function registerUpdates(getWindow, readState) {
  const feed = readFeed();
  const portable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
  const full = app.isPackaged && process.platform === 'win32' && !portable &&
    existsSync(path.join(process.resourcesPath, 'app-update.yml'));
  const lite = !full && app.isPackaged && Boolean(feed);
  const updater = full ? require('electron-updater').autoUpdater : null;

  let status = full || lite ? { phase: 'idle', mode: full ? 'full' : 'lite' } : {
    phase: 'unsupported',
    reason: !app.isPackaged ? 'development' : portable ? 'portable' : 'feed'
  };
  let operation = null;
  let lastCheck = 0;

  function publish(phase, details = {}) {
    status = { ...details, phase, mode: status.mode, checkedAt: lastCheck || undefined };
    const window = getWindow();
    if (window && !window.isDestroyed()) window.webContents.send('updates:changed', status);
  }

  async function runLite() {
    const latest = await liteLatest(feed);
    if (latest.version && compareVersions(latest.version, app.getVersion()) > 0) {
      publish('available', { version: latest.version, url: latest.url });
    } else {
      publish('current');
    }
  }

  async function check() {
    if ((!updater && !lite) || operation || ['ready', 'installing'].includes(status.phase)) return status;
    operation = (async () => {
      lastCheck = Date.now();
      publish('checking');
      try {
        if (updater) {
          const result = await updater.checkForUpdates();
          if (result?.downloadPromise) await result.downloadPromise;
          if (status.phase === 'checking') publish('current');
        } else {
          await runLite();
        }
      } catch (error) {
        publish('error', { message: String(error?.message || error).slice(0, 200) });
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
    // A downloaded update also installs quietly when Nebula quits.
    updater.autoInstallOnAppQuit = true;
    updater.allowDowngrade = false;
    updater.on('error', (error) => publish('error', { message: String(error?.message || error).slice(0, 200) }));
    updater.on('update-not-available', () => publish('current'));
    updater.on('update-available', ({ version }) => publish('downloading', { version, percent: 0 }));
    updater.on('download-progress', ({ percent, bytesPerSecond }) => {
      const progress = Math.max(0, Math.min(100, Math.round(percent)));
      if (status.phase === 'downloading' && Number.isFinite(progress) && progress !== status.percent) {
        publish('downloading', { version: status.version, percent: progress, speed: Math.round(bytesPerSecond || 0) });
      }
    });
    updater.on('update-downloaded', ({ version }) => publish('ready', { version }));
  }

  if (updater || lite) {
    const automatic = () => readState().prefs.autoUpdates !== false;
    setTimeout(() => automatic() && void check(), 5000).unref();
    setInterval(() => automatic() && void check(), CHECK_EVERY_MS).unref();
    app.on('browser-window-focus', () => {
      if (automatic() && Date.now() - lastCheck > FOCUS_RECHECK_MS) void check();
    });
  }

  ipcMain.handle('updates:get', () => ({
    status,
    version: app.getVersion(),
    notes: releases[app.getVersion()] || [],
    feed: feed ? (feed.provider === 'github' ? `github.com/${feed.repo}` : new URL(feed.url).host) : null
  }));
  ipcMain.handle('updates:check', check);
  ipcMain.handle('updates:download', async () => {
    if (status.phase === 'available' && /^https:\/\//.test(status.url || '')) await shell.openExternal(status.url);
  });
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
