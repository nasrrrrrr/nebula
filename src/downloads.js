'use strict';

/**
 * Offline downloads (main process).
 *
 * Only files Nebula may legally keep are accepted: public-domain films served
 * by archive.org. Downloads queue, run with a configurable concurrency, pause
 * and resume with HTTP Range, survive restarts (downloads.json) and are added
 * to the local library when they finish so they play without a connection.
 */

const { app, ipcMain, dialog, shell } = require('electron');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const ALLOWED_HOST = /(^|\.)archive\.org$/i;
const VIDEO_EXT = /\.(mp4|m4v|webm|mkv|mov|ogv|mpe?g|avi)$/i;

function allowedUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && ALLOWED_HOST.test(url.hostname) && VIDEO_EXT.test(url.pathname) ? url : null;
  } catch {
    return null;
  }
}

function safeName(text) {
  return String(text || 'video').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'video';
}

function registerDownloads({ getWindow, readState, writeState }) {
  const indexFile = path.join(app.getPath('userData'), 'downloads.json');
  const active = new Map(); // id -> AbortController
  let items = [];
  let saveTimer = 0;
  let lastEmit = 0;

  try {
    items = JSON.parse(fs.readFileSync(indexFile, 'utf8')).filter((x) => x && x.id && allowedUrl(x.url));
    // Interrupted downloads resume as paused.
    for (const item of items) if (item.status === 'downloading' || item.status === 'queued') item.status = 'paused';
  } catch {
    items = [];
  }

  const prefs = () => readState().prefs || {};
  const folder = () => {
    const dir = prefs().downloadDir;
    return typeof dir === 'string' && path.isAbsolute(dir) ? dir : path.join(app.getPath('videos'), 'Nebula');
  };
  const concurrency = () => Math.max(1, Math.min(3, Number(prefs().downloadConcurrency) || 2));
  const publicList = () => items.map(({ id, title, poster, status, received, total, speed, error, file, addedAt, doneAt }) =>
    ({ id, title, poster, status, received, total, speed, error, file: status === 'done' ? file : null, addedAt, doneAt }));

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      fs.mkdirSync(path.dirname(indexFile), { recursive: true });
      fs.writeFileSync(indexFile, JSON.stringify(items, null, 2));
    }, 300);
  }

  function emit(force = false) {
    const now = Date.now();
    if (!force && now - lastEmit < 250) return;
    lastEmit = now;
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send('dl:changed', publicList());
  }

  const update = (item, patch, force = true) => {
    Object.assign(item, patch);
    save();
    emit(force);
  };

  function addToLibrary(item) {
    const state = readState();
    const files = state.files.filter((f) => f.path.toLowerCase() !== item.file.toLowerCase());
    let size = 0;
    try { size = fs.statSync(item.file).size; } catch { /* ignore */ }
    files.unshift({ path: item.file, name: path.basename(item.file), size, mtime: Date.now(), offline: true, title: item.title });
    writeState({ ...state, files });
  }

  async function run(item) {
    const controller = new AbortController();
    active.set(item.id, controller);
    const part = `${item.file}.part`;
    let start = 0;
    try {
      await fsp.mkdir(path.dirname(item.file), { recursive: true });
      try { start = (await fsp.stat(part)).size; } catch { start = 0; }
      update(item, { status: 'downloading', error: null });
      const response = await fetch(item.url, {
        headers: start ? { Range: `bytes=${start}-` } : {},
        redirect: 'follow',
        signal: controller.signal
      });
      if (!allowedUrl(response.url || item.url)) throw new Error('The download left archive.org');
      if (!response.ok) throw new Error(`Server answered HTTP ${response.status}`);
      const resumed = response.status === 206;
      if (!resumed) start = 0;
      const length = Number(response.headers.get('content-length')) || 0;
      item.total = length ? start + length : item.total || 0;
      item.received = start;
      let windowBytes = 0;
      let windowStart = Date.now();
      const meter = new Transform({
        transform(chunk, _enc, done) {
          item.received += chunk.length;
          windowBytes += chunk.length;
          const now = Date.now();
          if (now - windowStart >= 1000) {
            item.speed = Math.round((windowBytes * 1000) / (now - windowStart));
            windowBytes = 0;
            windowStart = now;
            save();
          }
          emit();
          done(null, chunk);
        }
      });
      await pipeline(Readable.fromWeb(response.body), meter, fs.createWriteStream(part, { flags: resumed ? 'a' : 'w' }));
      await fsp.rename(part, item.file);
      update(item, { status: 'done', speed: 0, doneAt: Date.now(), received: item.total || item.received });
      addToLibrary(item);
    } catch (error) {
      if (controller.signal.aborted) {
        if (item.status !== 'removed') update(item, { status: 'paused', speed: 0 });
      } else {
        update(item, { status: 'error', speed: 0, error: String(error?.message || error).slice(0, 160) });
      }
    } finally {
      active.delete(item.id);
      pump();
    }
  }

  function pump() {
    for (const item of items) {
      if (active.size >= concurrency()) return;
      if (item.status === 'queued' && !active.has(item.id)) run(item);
    }
  }

  ipcMain.handle('dl:list', () => ({ items: publicList(), folder: folder() }));

  ipcMain.handle('dl:add', (_event, payload) => {
    const url = allowedUrl(payload?.url);
    const id = String(payload?.id || '').slice(0, 120);
    if (!url || !id) return { ok: false, error: 'Only public-domain films can be downloaded.' };
    const existing = items.find((x) => x.id === id);
    if (existing) {
      if (['paused', 'error'].includes(existing.status)) update(existing, { status: 'queued' });
      pump();
      return { ok: true, status: existing.status };
    }
    const ext = path.extname(url.pathname) || '.mp4';
    const item = {
      id, url: url.href, title: String(payload.title || 'Film').slice(0, 120),
      poster: typeof payload.poster === 'string' && /^https:\/\//.test(payload.poster) ? payload.poster : null,
      file: path.join(folder(), `${safeName(payload.title)}${ext}`),
      status: 'queued', received: 0, total: 0, speed: 0, error: null, addedAt: Date.now()
    };
    items.push(item);
    update(item, {});
    pump();
    return { ok: true, status: 'queued' };
  });

  ipcMain.handle('dl:pause', (_event, id) => {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    if (active.has(id)) active.get(id).abort();
    else if (item.status === 'queued') update(item, { status: 'paused' });
  });

  ipcMain.handle('dl:resume', (_event, id) => {
    const item = items.find((x) => x.id === id);
    if (item && ['paused', 'error'].includes(item.status)) {
      update(item, { status: 'queued' });
      pump();
    }
  });

  ipcMain.handle('dl:remove', async (_event, id, { deleteFile = true } = {}) => {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    item.status = 'removed';
    active.get(id)?.abort();
    items = items.filter((x) => x !== item);
    if (deleteFile) {
      await fsp.rm(`${item.file}.part`, { force: true });
      await fsp.rm(item.file, { force: true });
      const state = readState();
      writeState({ ...state, files: state.files.filter((f) => f.path.toLowerCase() !== item.file.toLowerCase()) });
    }
    save();
    emit(true);
    pump();
  });

  ipcMain.handle('dl:pick-folder', async () => {
    const result = await dialog.showOpenDialog(getWindow(), { title: 'Choose where downloads are saved', properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('dl:open-folder', async () => {
    await fsp.mkdir(folder(), { recursive: true });
    shell.openPath(folder());
  });

  // Delete watched downloads when the preference is on.
  ipcMain.handle('dl:watched', async (_event, filePath) => {
    if (!prefs().downloadAutoDelete) return false;
    const item = items.find((x) => x.status === 'done' && x.file.toLowerCase() === String(filePath).toLowerCase());
    if (!item) return false;
    items = items.filter((x) => x !== item);
    await fsp.rm(item.file, { force: true });
    const state = readState();
    writeState({ ...state, files: state.files.filter((f) => f.path.toLowerCase() !== item.file.toLowerCase()) });
    save();
    emit(true);
    return true;
  });

  app.whenReady().then(() => setTimeout(pump, 3000));
}

module.exports = { registerDownloads, allowedUrl };
