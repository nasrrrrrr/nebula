'use strict';

/**
 * Auto-updates from GitHub Releases (or any static HTTPS feed).
 *
 * Nebula checks every time it starts and then every hour. A downloaded update
 * installs by itself and Nebula reopens on the new version: straight away when
 * nothing is playing, otherwise as soon as the film stops (extras.js). How an update lands depends on the build:
 *
 *   full  Windows installer (NSIS) and Linux AppImage: electron-updater
 *         downloads in the background and installs on restart or quit.
 *   self  The single Windows portable .exe: downloads the new exe next to
 *         itself, verifies it, and swaps it in on restart or quit
 *         (see self-update.js).
 *   lite  macOS (unsigned apps can't replace themselves) and Linux .deb:
 *         shows the new version with a Download button.
 *
 * The feed is baked in at build time (scripts/build.js writes
 * src/update-feed.json) from NEBULA_UPDATE_GITHUB or NEBULA_UPDATE_URL.
 */

const { app, ipcMain, shell } = require('electron');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const releases = require('./releases');
const selfUpdate = require('./self-update');
const { compareVersions, parseLatestYml, pickAsset } = require('./update-utils');

const FIRST_CHECK_MS = 1500;
const CHECK_EVERY_MS = 60 * 60 * 1000;
const FOCUS_RECHECK_MS = 60 * 60 * 1000;

function readFeed() {
  try {
    const feed = JSON.parse(readFileSync(path.join(__dirname, 'update-feed.json'), 'utf8'));
    if (feed.provider === 'github' && /^[\w.-]+\/[\w.-]+$/.test(feed.repo || '')) return feed;
    if (feed.provider === 'generic' && /^https:\/\//.test(feed.url || '')) return feed;
  } catch { /* no feed baked in */ }
  return null;
}

const userAgent = () => `Nebula/${app.getVersion()} (${process.platform})`;

/** Newest release on the feed: { version, url, asset?, notes }. */
async function latestRelease(feed, kind) {
  if (feed.provider === 'github') {
    const response = await fetch(`https://api.github.com/repos/${feed.repo}/releases/latest`, {
      headers: { 'user-agent': userAgent(), accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15000)
    });
    if (response.status === 404) return null; // no release published yet
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const release = await response.json();
    const asset = pickAsset(release.assets || [], kind, process.arch);
    return {
      version: String(release.tag_name || '').replace(/^v/, ''),
      url: asset?.browser_download_url || release.html_url,
      asset,
      notes: release.body || ''
    };
  }
  const base = feed.url.endsWith('/') ? feed.url : `${feed.url}/`;
  const response = await fetch(new URL('latest.yml', base), { headers: { 'user-agent': userAgent() }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Feed answered ${response.status}`);
  const latest = parseLatestYml(await response.text());
  if (!latest) throw new Error('Feed has no version');
  const file = latest.path ? latest.path.replace('Setup', 'Portable') : '';
  return { version: latest.version, url: file ? new URL(file, base).href : base };
}

function updateMode(feed) {
  if (!app.isPackaged || !feed) return null;
  const portable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
  const hasUpdateYml = existsSync(path.join(process.resourcesPath, 'app-update.yml'));
  if (process.platform === 'win32' && portable) return feed.provider === 'github' ? 'self' : 'lite';
  if (process.platform === 'win32' && hasUpdateYml) return 'full';
  if (process.platform === 'linux' && process.env.APPIMAGE && hasUpdateYml) return 'full';
  return 'lite';
}

/** Kind of download a lite / self build should look for in a release. */
function assetKind() {
  if (process.platform === 'win32') return 'portable';
  if (process.platform === 'darwin') return 'dmg';
  return process.env.APPIMAGE ? 'appimage' : 'deb';
}

/**
 * Runs before the window opens. A portable update downloaded last session but
 * not swapped in (Nebula was killed, or the PC shut down) is applied now.
 * Returns true when Nebula is restarting into the new version.
 */
function applyPendingUpdate() {
  if (!app.isPackaged || process.platform !== 'win32' || !selfUpdate.exePath()) return false;
  selfUpdate.cleanupPrevious();
  return selfUpdate.hasStaged() && selfUpdate.applyStaged({ relaunch: true });
}

function registerUpdates(getWindow, readState) {
  const feed = readFeed();
  const mode = updateMode(feed);
  const updater = mode === 'full' ? require('electron-updater').autoUpdater : null;

  let status = mode ? { phase: 'idle', mode } : {
    phase: 'unsupported',
    reason: !app.isPackaged ? 'development' : 'feed'
  };
  let operation = null;
  let lastCheck = 0;

  function publish(phase, details = {}) {
    status = { ...details, phase, mode: status.mode, checkedAt: lastCheck || undefined };
    const window = getWindow();
    if (window && !window.isDestroyed()) window.webContents.send('updates:changed', status);
  }

  async function runPortable() {
    const latest = await latestRelease(feed, assetKind());
    if (!latest?.version || compareVersions(latest.version, app.getVersion()) <= 0) return publish('current');
    if (mode === 'lite' || !latest.asset) return publish('available', { version: latest.version, url: latest.url });
    publish('downloading', { version: latest.version, percent: 0 });
    await selfUpdate.download(latest.asset, userAgent(), (percent) => {
      publish('downloading', { version: latest.version, percent });
    });
    publish('ready', { version: latest.version });
  }

  async function check() {
    if (!mode || operation || ['ready', 'installing'].includes(status.phase)) return status;
    operation = (async () => {
      lastCheck = Date.now();
      publish('checking');
      try {
        if (updater) {
          const result = await updater.checkForUpdates();
          if (result?.downloadPromise) await result.downloadPromise;
          if (status.phase === 'checking') publish('current');
        } else {
          await runPortable();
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

  if (mode === 'self') {
    // Like the installer: a downloaded update is swapped in when Nebula quits.
    app.on('will-quit', () => {
      if (status.phase === 'ready') selfUpdate.applyStaged({ relaunch: false });
    });
  }

  if (mode) {
    const automatic = () => readState().prefs.autoUpdates !== false;
    setTimeout(() => automatic() && void check(), FIRST_CHECK_MS).unref();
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
      if (updater) {
        // Silent install, then Nebula starts again on the new version.
        updater.quitAndInstall(true, true);
      } else if (selfUpdate.applyStaged({ relaunch: true })) {
        app.quit();
      } else {
        throw new Error('The update could not be installed');
      }
    } catch (error) {
      publish('error', { message: String(error?.message || error).slice(0, 200) });
      throw error;
    }
  });
}

module.exports = { registerUpdates, applyPendingUpdate };
