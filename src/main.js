'use strict';

/**
 * Nebula - main process.
 * Frameless shell, local JSON persistence, folder indexing, a range-capable
 * protocol for local video, and a small proxy for the TMDB API.
 */

const { app, BrowserWindow, ipcMain, dialog, shell, protocol, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { Readable } = require('node:stream');
const { registerUpdates, applyPendingUpdate } = require('./updates');
const { registerDownloads } = require('./downloads');

const MEDIA_SCHEME = 'nebula-media';
const IS_DEV = process.env.NEBULA_DEV === '1';
const IS_SMOKE = process.env.NEBULA_SMOKE === '1';

if (IS_SMOKE && process.env.NEBULA_SMOKE_DATA) {
  app.setPath('userData', process.env.NEBULA_SMOKE_DATA);
} else if (!app.isPackaged && process.env.NEBULA_DATA_DIR) {
  // Development: run against a separate profile folder.
  app.setPath('userData', process.env.NEBULA_DATA_DIR);
}

const VIDEO_EXT = new Set([
  '.mp4', '.mkv', '.webm', '.mov', '.m4v', '.avi',
  '.wmv', '.flv', '.ts', '.mpg', '.mpeg', '.ogv'
]);

const MIME = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',
  '.ts': 'video/mp2t',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
  '.ogv': 'video/ogg'
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: MEDIA_SCHEME,
    privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true }
  }
]);

/* ------------------------------------------------------------------ state */

const DEFAULT_STATE = {
  wizardDone: false,
  prefs: {
    theme: 'dark',
    accent: 'mono',
    tmdbKey: '',
    autoplay: true,
    subtitles: true,
    volume: 0.9,
    startMaximized: false,
    density: 'cozy',
    homeLayout: 'cinema',
    sidebar: 'full',
    libraryLayout: 'grid',
    playbackSpeed: 1,
    reduceMotion: false,
    showArtwork: true,
    autoUpdates: true
  },
  watchlist: [],
  snapshots: {},
  progress: {},
  folders: [],
  files: [],
  profiles: [],
  activeProfileId: null
};

// Release builds carry a TMDB key (scripts/build.js, from a GitHub secret), so
// nobody has to make their own. A key set in Settings still wins.
const BUILD_CONFIG = (() => {
  try { return require('./build-config.json'); } catch { return {}; }
})();
const BUILT_IN_TMDB_KEY = String(BUILD_CONFIG.tmdbKey || '').trim();
// AI search works out of the box with the app's Groq key; a key in Settings wins.
const BUILT_IN_GROQ_KEY = String(BUILD_CONFIG.groqKey || '').trim();

const statePath = () => path.join(app.getPath('userData'), 'nebula.json');

function normalizeState(raw) {
  const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
  base.prefs.tmdbKey = BUILT_IN_TMDB_KEY;
  if (!raw || typeof raw !== 'object') return base;

  const snapshots = raw.snapshots && typeof raw.snapshots === 'object' ? raw.snapshots : {};
  const progress = raw.progress && typeof raw.progress === 'object' ? raw.progress : {};

  const cleanStrings = (list) =>
    Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];

  const profiles = Array.isArray(raw.profiles)
    ? raw.profiles.filter((p) => p && typeof p.id === 'string').map((p) => ({
      id: p.id,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 28) : 'Profile',
      avatar: typeof p.avatar === 'string' ? p.avatar.slice(0, 12) : '🪐',
      photo: typeof p.photo === 'string' && p.photo.startsWith('data:image/') && p.photo.length < 400000
        ? p.photo
        : '',
      color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#c9c9ce',
      kids: Boolean(p.kids),
      pinHash: /^[0-9a-f]{64}$/.test(p.pinHash || '') ? p.pinHash : '',
      data: {
        watchlist: cleanStrings(p.data?.watchlist),
        snapshots: p.data?.snapshots && typeof p.data.snapshots === 'object' ? p.data.snapshots : {},
        progress: p.data?.progress && typeof p.data.progress === 'object' ? p.data.progress : {},
        lists: Array.isArray(p.data?.lists) ? p.data.lists
          .filter((list) => typeof list?.id === 'string' && typeof list.name === 'string' && list.name.trim())
          .map(({ id, name, items }) => ({ id, name: name.trim().slice(0, 40), items: [...new Set(cleanStrings(items))] })) : []
      }
    }))
    : [];

  const activeProfileId = profiles.some((p) => p.id === raw.activeProfileId)
    ? raw.activeProfileId
    : profiles[0]?.id || null;

  return {
    ...base,
    ...raw,
    prefs: { ...base.prefs, ...(raw.prefs || {}), tmdbKey: String(raw.prefs?.tmdbKey || '').trim() || BUILT_IN_TMDB_KEY },
    watchlist: cleanStrings(raw.watchlist),
    snapshots,
    progress,
    folders: cleanStrings(raw.folders),
    files: Array.isArray(raw.files) ? raw.files.filter((f) => f && typeof f.path === 'string') : [],
    profiles,
    activeProfileId
  };
}

function readState() {
  try {
    return normalizeState(JSON.parse(fs.readFileSync(statePath(), 'utf8')));
  } catch {
    return normalizeState(null);
  }
}

function writeState(next) {
  const clean = normalizeState(next);
  const file = statePath();
  const tmp = `${file}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(clean, null, 2), 'utf8');
  fs.renameSync(tmp, file);
  return clean;
}

/* ------------------------------------------------------------ media files */

async function walk(root, depth, out) {
  if (depth > 6 || out.length >= 8000) return;
  let entries;
  try {
    entries = await fsp.readdir(root, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (out.length >= 8000) return;
    if (entry.name.startsWith('.')) continue;

    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '$RECYCLE.BIN') continue;
      await walk(full, depth + 1, out);
    } else if (entry.isFile() && VIDEO_EXT.has(path.extname(entry.name).toLowerCase())) {
      try {
        const stat = await fsp.stat(full);
        out.push({ path: full, name: entry.name, size: stat.size, mtime: stat.mtimeMs });
      } catch {
        /* unreadable, skip */
      }
    }
  }
}

// Offline downloads live outside library folders; keep them across rescans.
function keepOffline(state, files) {
  const seen = new Set(files.map((f) => f.path.toLowerCase()));
  return [...state.files.filter((f) => f.offline && !seen.has(f.path.toLowerCase()) && fs.existsSync(f.path)), ...files];
}

async function scanFolders(folders) {
  const found = [];
  for (const folder of folders) {
    await walk(folder, 0, found);
  }
  const seen = new Set();
  return found.filter((file) => {
    const key = file.path.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ---------------------------------------------------------------- window */

let mainWindow = null;

function createWindow() {
  const saved = readState();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    show: false,
    frame: false,
    title: 'Nebula',
    backgroundColor: '#0b0b0e',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      // The intro sound plays before the first click.
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  if (saved.prefs.startMaximized) mainWindow.maximize();

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (IS_DEV) mainWindow.webContents.openDevTools({ mode: 'detach' });
  });

  const notifyMax = () => {
    if (!mainWindow?.isDestroyed()) {
      mainWindow.webContents.send('win:maximized', mainWindow.isMaximized());
    }
  };
  mainWindow.on('maximize', notifyMax);
  mainWindow.on('unmaximize', notifyMax);

  // External links chosen in Nebula use shell:open. Embedded players cannot launch popups.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== mainWindow.webContents.getURL()) event.preventDefault();
  });

  if (IS_DEV || IS_SMOKE) {
    mainWindow.webContents.on('console-message', (details) => {
      console.log(`[renderer:${details.level}] ${details.message}${details.level === "error" ? ` (${details.sourceId}:${details.lineNumber})` : ""}`);
    });
    mainWindow.webContents.on('render-process-gone', (_event, details) => {
      console.log('[renderer-gone]', JSON.stringify(details));
    });
  }

  // NEBULA_SHOTS=<dir>: capture Home and the online player to PNGs, then quit (visual checks).
  if (IS_SMOKE && process.env.NEBULA_SHOTS) {
    const dir = process.env.NEBULA_SHOTS;
    const shot = async (name) => fs.writeFileSync(path.join(dir, `${name}.png`), (await mainWindow.webContents.capturePage()).toPNG());
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        fs.mkdirSync(dir, { recursive: true });
        // Stray clicks on the test window would change what gets captured.
        mainWindow.setIgnoreMouseEvents(true);
        await wait(600);
        await shot('0-splash');
        await wait(2600);
        await mainWindow.webContents.executeJavaScript('closeWizard(); setView("home");');
        await wait(900);
        await shot('1-home');
        await mainWindow.webContents.executeJavaScript('openOnline({ id: "tt1300854", type: "movie" })');
        await wait(7000);
        await shot('2-online');
        // Look the player frame up fresh for every step: a stale handle throws once its frame is replaced.
        const playerFrame = { executeJavaScript: async (code) => {
          const frame = mainWindow.webContents.mainFrame.framesInSubtree.find((f) => f.url.includes('/player.html'));
          if (!frame) throw new Error('player frame missing at: ' + code.slice(0, 60));
          return frame.executeJavaScript(code);
        } };
        {
          await playerFrame.executeJavaScript("document.getElementById('speedBtn').click()");
          await wait(500);
          await shot('2b-speed');
          await playerFrame.executeJavaScript("document.body.click(); document.getElementById('ccBtn').click()");
          await wait(700);
          await shot('2c-drawer');
          await playerFrame.executeJavaScript("document.getElementById('drawerClose').click()");
          await playerFrame.executeJavaScript("NebulaPlayer.openOverview({ imdb_id: 'tt1318514', title: 'Rise of the Planet of the Apes', media: 'movie' })");
          await wait(12000);
          await shot('2d-overview');
          await playerFrame.executeJavaScript("document.getElementById('ovSeriesBlock').scrollIntoView({ block: 'center' })");
          await wait(1200);
          await shot('2e-overview-rows');
          await playerFrame.executeJavaScript("document.getElementById('home').click()");
          await wait(7000);
          await shot('2f-home');
          await playerFrame.executeJavaScript("document.getElementById('searchBtn').click()");
          await wait(4000);
          await shot('2g-search');
          await playerFrame.executeJavaScript("document.querySelector('[data-mode=\"ai\"]').click(); document.getElementById('bigQ').value = 'a scary movie about a haunted house'; document.getElementById('bigFind').requestSubmit()");
          await wait(9000);
          await shot('2h-ai-search');
        }
        await mainWindow.webContents.executeJavaScript('closeOnline(); openCommands(); document.getElementById("command-search").value = ""');
        await wait(800);
        await shot('3-commands');
        const accountFlow = await mainWindow.webContents.executeJavaScript(`(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const out = {};
          document.getElementById('commands').close();
          handleAction({ dataset: { act: 'account' } });
          await wait(400);
          out.accountOpen = document.getElementById('account-dialog').open;
          handleAction({ dataset: { act: 'pin-set' } });
          for (const k of '12341234') await pinKey(k);
          await wait(100);
          out.pinSaved = /^[0-9a-f]{64}$/.test(activeProfile().pinHash || '');
          lockNow();
          await wait(200);
          out.locked = document.body.classList.contains('locked') && document.getElementById('pin-dialog').open;
          for (const k of '0000') await pinKey(k);
          await wait(250);
          out.wrongStaysLocked = document.body.classList.contains('locked');
          for (const k of '1234') await pinKey(k);
          await wait(100);
          out.unlocked = !document.body.classList.contains('locked');
          handleAction({ dataset: { act: 'account' } });
          await wait(400);
          return JSON.stringify(out);
        })()`);
        console.log('ACCOUNT', accountFlow);
        await shot('4-account');
        const offlineFlow = await mainWindow.webContents.executeJavaScript(`(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const out = {};
          document.querySelectorAll('dialog[open]').forEach((d) => { d.dataset.locked = ''; d.close(); });
          out.freeTabGone = !document.querySelector('.nav-item[data-view="free"]');
          out.downloadsTab = Boolean(document.querySelector('.nav-item[data-view="downloads"]'));
          setView('downloads');
          await wait(400);
          out.picks = document.querySelectorAll('.dl-pick').length;
          handleAction({ dataset: { act: 'dl-add', id: 'free:his-girl-friday' } });
          await wait(6000);
          const row = offline.items.find((x) => x.id === 'free:his-girl-friday');
          out.started = Boolean(row && (row.status === 'downloading' || row.status === 'done') && row.received > 0);
          out.rowShown = Boolean(document.querySelector('[data-dl="free:his-girl-friday"]'));
          await api.downloads.pause('free:his-girl-friday');
          await wait(600);
          out.paused = offline.items.find((x) => x.id === 'free:his-girl-friday')?.status === 'paused';
          return JSON.stringify(out);
        })()`);
        console.log('OFFLINE', offlineFlow);
        await shot('5-downloads');
        await mainWindow.webContents.executeJavaScript(`api.downloads.remove('free:his-girl-friday'); setView('settings'); document.querySelector('.prefs-extra')?.scrollIntoView()`);
        await wait(800);
        await shot('6-preferences');
        await mainWindow.webContents.executeJavaScript('setView("home")');
        await wait(4000);
        console.log('BECAUSE', await mainWindow.webContents.executeJavaScript('document.querySelectorAll(".because-rail .online-card").length'));
        await mainWindow.webContents.executeJavaScript('document.querySelector(".because-rail")?.scrollIntoView({ block: "center" })');
        await wait(800);
        await shot('7-because');
        console.log('SHOTS_OK');
      } catch (error) {
        console.log('SHOTS_FAILED', error.message);
      }
      app.quit();
    });
  } else if (IS_SMOKE) {
    const smokeVideo = process.env.NEBULA_SMOKE_VIDEO || 'C:/smoke.mp4';
    mainWindow.webContents.once('did-finish-load', async () => {
      console.log('SMOKE: renderer loaded');
      await new Promise((resolve) => setTimeout(resolve, 2500));
      try {
        const probe = await mainWindow.webContents.executeJavaScript(`JSON.stringify({
          navItems: document.querySelectorAll('.nav-item').length,
          sidebar: Boolean(document.querySelector('.sidebar')),
          tiles: document.querySelectorAll('.tile').length,
          wizardOpen: !document.getElementById('wizard').hidden,
          wizardStep: document.querySelector('.wiz-step')?.textContent || null,
          heading: document.querySelector('.page-title')?.textContent || document.querySelector('.hero-title')?.textContent || null,
          banner: (document.querySelector('.banner')?.textContent || '').trim().slice(0, 110) || null,
          bodyChars: document.getElementById('view').innerHTML.length
        })`);
        console.log('SMOKE: dom', probe);

        const flow = await mainWindow.webContents.executeJavaScript(`(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const out = {};
          document.querySelector('.tile')?.click();
          await wait(150);
          out.detailOpen = !document.getElementById('detail').hidden;
          out.detailTitle = document.querySelector('.detail-title')?.textContent || null;
          out.detailSections = document.querySelectorAll('.detail-section').length;
          document.querySelector('[data-act="close-detail"]')?.click();
          await wait(120);
          out.detailClosed = document.getElementById('detail').hidden;
          document.querySelector('[data-act="wiz-next"]')?.click();
          await wait(120);
          out.stepTwo = document.querySelector('.wiz-step')?.textContent || null;

          document.querySelector('[data-act="view"][data-view="anime"]')?.click();
          await wait(150);
          out.animeTitle = document.querySelector('.page-title')?.textContent || null;
          out.animeTiles = document.querySelectorAll('.grid .tile').length;
          out.animeActive = Boolean(document.querySelector('.nav-item.active'));
          out.animeKinds = document.querySelectorAll('[data-act="kind"]').length;

          openPlayer({ id: 'smoke', source: 'local', media: 'local', title: 'Smoke Test',
            path: ${JSON.stringify(smokeVideo)}, year: null, rating: null, poster: null, backdrop: null,
            overview: '', genres: [], cast: [] }, ${JSON.stringify(smokeVideo)});
          await wait(900);
          out.playerOpen = !document.getElementById('player').hidden;
          out.playerControls = document.querySelectorAll('.pl-btn, .pl-rate').length;
          out.playerSeek = Boolean(document.querySelector('.pl-seek'));
          out.playerDuration = Math.round(document.querySelector('#player video')?.duration || 0);
          out.playerSubs = !document.querySelector('[data-act="pl-cc"]')?.hidden;
          document.querySelector('[data-act="pl-speed-menu"]')?.click();
          await wait(80);
          out.speedMenu = !document.querySelector('.pl-menu')?.hidden;
          document.querySelector('[data-act="pl-rate"][data-rate="1.5"]')?.click();
          await wait(80);
          out.playbackRate = document.querySelector('#player video')?.playbackRate || null;
          document.querySelector('#player [data-act="pl-mute"]')?.click();
          out.muted = Boolean(document.querySelector('#player video')?.muted);
          document.querySelector('#player [data-act="close-player"]')?.click();
          await wait(150);
          out.playerClosed = document.getElementById('player').hidden;

          const embed = await window.nebula.trailerEmbed('M7lc1UVf-VE');
          out.trailerEmbed = Boolean(embed && embed.ok && embed.url.includes('127.0.0.1') && embed.url.includes('/trailer/'));
          await openTrailer('M7lc1UVf-VE', 'Smoke Trailer', 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
          await wait(1500);
          out.trailerOpen = !document.getElementById('trailer').hidden;
          out.trailerFrame = Boolean(document.querySelector('.tr-stage iframe'));
          closeTrailer();
          await wait(100);
          out.trailerClosed = document.getElementById('trailer').hidden;

          const parsed = parseProviders({ 'watch/providers': { results: { US: {
            flatrate: [{ provider_name: 'Netflix', logo_path: '/abc.jpg' }],
            link: 'https://www.themoviedb.org/movie/1/watch'
          } } } });
          out.providers = Boolean(parsed && parsed.link && parsed.groups[0].items[0].name === 'Netflix');

          closeWizard();
          setView('home');
          backStack.length = 0;
          render();
          await wait(150);

          setView('discover');
          await wait(200);
          out.discover = document.querySelector('.page-title')?.textContent || null;
          out.brands = document.querySelectorAll('.brand').length;
          out.moods = document.querySelectorAll('.mood').length;
          out.servicesEmpty = Boolean(document.querySelector('.services-empty'));
          out.pageBack = Boolean(document.querySelector('.page-back'));

          openDetail('free:his-girl-friday');
          await wait(250);
          out.freeDetail = Boolean(document.querySelector('[data-act="play-free"]'));
          const closeBtn = document.querySelector('.detail-close');
          if (closeBtn) {
            const rect = closeBtn.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            out.closeHit = Boolean(hit && hit.closest('[data-act="close-detail"]'));
          }
          document.querySelector('[data-act="close-detail"]')?.click();
          await wait(150);
          out.freeDetailClosed = document.getElementById('detail').hidden;

          document.querySelector('.page-back')?.click();
          await wait(250);
          out.backHome = Boolean(document.querySelector('.home-title')) && !document.querySelector('.page-title');
          out.railArrows = document.querySelectorAll('.rail-btn').length;
          out.railScrollable = document.querySelectorAll('.rail-wrap.scrollable').length;
          const nextRail = document.querySelector('.rail-wrap.scrollable .rail-btn.next');
          if (nextRail) {
            nextRail.click();
            await wait(700);
            const rail = nextRail.closest('.rail-wrap')?.querySelector('.rail');
            out.railScrolled = Boolean(rail && rail.scrollLeft > 0);
          }

          const film = findItem('free:his-girl-friday');
          out.freeStream = Boolean(film && film.streamUrl && film.streamUrl.startsWith('https://archive.org/download/'));
          openPlayer(film, film.streamUrl, { remote: true });
          await wait(8000);
          out.freePlayerOpen = !document.getElementById('player').hidden;
          out.freeDuration = Math.round(document.querySelector('#player video')?.duration || 0);
          out.freeReady = document.querySelector('#player video')?.readyState || 0;
          out.freeError = Boolean(document.querySelector('.pl-error') && !document.querySelector('.pl-error').hidden);
          document.querySelector('#player [data-act="close-player"]')?.click();
          await wait(150);

          const before = state.profiles.length;
          openProfileEditor(null);
          document.getElementById('pedit-name').value = 'Kids';
          ui.editingProfile.kids = true;
          saveProfile();
          await wait(150);
          out.profilesAdded = state.profiles.length === before + 1;
          const kid = state.profiles.find((p) => p.kids);
          if (kid) {
            switchProfile(kid.id);
            await wait(400);
            out.kidsActive = activeProfile()?.kids === true;
            out.kidsTiles = document.querySelectorAll('.tile').length;
            out.kidsFiltered = Object.values(state.snapshots || {}).every(kidSafe);
          }
          out.avatarChrome = Boolean(document.querySelector('#profile-btn .avatar'));

          setView('settings');
          await wait(200);
          out.setSections = document.querySelectorAll('.set-section').length;
          out.profileRows = document.querySelectorAll('.profile-row').length;
          out.accentPicker = Boolean(document.getElementById('accent-color'));
          openProfileEditor(state.profiles[0].id);
          await wait(120);
          out.editor = Boolean(document.querySelector('.pedit-card'));
          out.avatarPicks = document.querySelectorAll('.avatar-pick').length;
          closeProfileEditor();
          openProfilesPicker();
          await wait(120);
          out.pickerCards = document.querySelectorAll('.profile-card').length;
          closeProfiles();

          openCollection(collectionBySlug('marvel'));
          await wait(300);
          out.collectionTitle = document.querySelector('.page-title')?.textContent || null;
          out.collectionChips = document.querySelectorAll('[data-act="collection-media"]').length;
          document.querySelector('[data-act="collection-media"][data-media="tv"]')?.click();
          await wait(300);
          out.collectionTv = Boolean(document.querySelector('[data-act="collection-media"][data-media="tv"].active'));

          setView('movies');
          await wait(500);
          out.movieTiles = document.querySelectorAll('#view .grid .tile').length;
          out.movieSub = document.querySelector('.page-sub')?.textContent || null;
          out.moviePages = paging.movies.pages;
          out.loadMore = Boolean(document.querySelector('[data-act="load-more"]'));
          document.querySelector('[data-act="load-more"]')?.click();
          await wait(1500);
          out.movieTilesMore = document.querySelectorAll('#view .grid .tile').length;
          setView('home');
          await wait(250);
          out.homeShortcuts = document.querySelectorAll('.home-shortcuts button').length === 3;
          document.querySelector('[data-act="commands"]').click();
          const commandInput = document.getElementById('command-search');
          commandInput.value = 'history';
          commandInput.dispatchEvent(new Event('input'));
          commandInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          out.commandHistory = document.querySelector('.page-title')?.textContent === 'Playback history';
          out.commandClosed = !document.getElementById('commands').open;
          out.releaseBanner = !document.getElementById('release-banner').hidden;
          document.querySelector('#release-banner [data-act="release-notes"]')?.click();
          out.releaseNotes = document.getElementById('release-notes').open;
          out.releaseDismissed = document.getElementById('release-banner').hidden;
          document.getElementById('release-notes').close();
          setView('settings');
          document.querySelector('[data-theme="system"][data-act="theme"]').click();
          out.systemTheme = state.prefs.theme === 'system';
          document.querySelector('[data-key="showArtwork"]').click();
          out.artworkToggle = state.prefs.showArtwork === false;
          out.updateSettings = Boolean(document.querySelector('#update-settings [data-act="check-update"]'));
          setView('lists');
          document.querySelector('[data-act="list-new"]').click();
          document.getElementById('collection-name').value = 'Movie night';
          document.querySelector('#collection-editor form').requestSubmit();
          out.collectionCreated = document.querySelector('.page-title')?.textContent === 'Movie night';
          out.collectionClosed = !document.getElementById('collection-editor').open;
          return JSON.stringify(out);
        })()`);
        console.log('SMOKE: flow', flow);
      } catch (error) {
        console.log('SMOKE: probe failed', error.message);
      }
      setTimeout(() => {
        console.log('SMOKE: quitting');
        app.quit();
      }, 800);
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
    if (input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    }
  });
}

/* ------------------------------------------------------------- media pipe */

function parseRange(header, size) {
  const match = /bytes=(\d*)-(\d*)/.exec(header || '');
  if (!match) return null;

  const startRaw = match[1];
  const endRaw = match[2];
  if (!startRaw && !endRaw) return null;

  let start = startRaw ? Number(startRaw) : size - Number(endRaw);
  let end = startRaw && endRaw ? Number(endRaw) : size - 1;
  if (Number.isNaN(start) || Number.isNaN(end)) return null;

  start = Math.max(0, start);
  end = Math.min(end, size - 1);
  if (start > end) return null;
  return { start, end };
}

function registerMediaProtocol() {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      const decoded = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
      const filePath = path.normalize(decoded);

      if (!VIDEO_EXT.has(path.extname(filePath).toLowerCase())) {
        return new Response('Unsupported media type', { status: 415 });
      }

      const stat = await fsp.stat(filePath);
      if (!stat.isFile()) return new Response('Not found', { status: 404 });

      const type = MIME[path.extname(filePath).toLowerCase()] || 'video/mp4';
      const range = parseRange(request.headers.get('range'), stat.size);

      if (range) {
        const stream = fs.createReadStream(filePath, { start: range.start, end: range.end });
        return new Response(Readable.toWeb(stream), {
          status: 206,
          headers: {
            'Content-Type': type,
            'Content-Length': String(range.end - range.start + 1),
            'Content-Range': `bytes ${range.start}-${range.end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-store'
          }
        });
      }

      const stream = fs.createReadStream(filePath);
      return new Response(Readable.toWeb(stream), {
        status: 200,
        headers: {
          'Content-Type': type,
          'Content-Length': String(stat.size),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store'
        }
      });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

/* ------------------------------------------------------------- subtitles */

const SUB_EXT = new Set(['.srt', '.vtt']);

function toVtt(text) {
  const body = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (/^\s*WEBVTT/.test(body)) return body;
  return `WEBVTT\n\n${body.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')}`;
}

async function findSubtitle(filePath) {
  if (typeof filePath !== 'string' || !filePath) return { ok: false };
  const dir = path.dirname(filePath);
  const base = path.basename(filePath, path.extname(filePath));
  const lower = base.toLowerCase();

  let names;
  try {
    names = await fsp.readdir(dir);
  } catch {
    return { ok: false };
  }

  const candidates = names.filter((name) => {
    const low = name.toLowerCase();
    if (!SUB_EXT.has(path.extname(low))) return false;
    return low.startsWith(lower) && low.length <= lower.length + 28;
  });

  if (!candidates.length) return { ok: false };

  const score = (name) => {
    const low = name.toLowerCase();
    let value = 10;
    if (low === `${lower}.srt`) value = 0;
    else if (low === `${lower}.vtt`) value = 1;
    else if (/\.(en|eng|english)\./.test(low)) value = 2;
    else if (low.endsWith('.srt')) value = 4;
    return value;
  };

  candidates.sort((a, b) => score(a) - score(b) || a.length - b.length);
  const chosen = path.join(dir, candidates[0]);

  try {
    const text = await fsp.readFile(chosen, 'utf8');
    if (!text.trim()) return { ok: false };
    return { ok: true, vtt: toVtt(text), name: candidates[0] };
  } catch {
    return { ok: false };
  }
}

/* ------------------------------------------------------------------ tmdb */

const TMDB_BASE = 'https://api.themoviedb.org/3';

async function tmdbRequest(route, params = {}, candidate = readState().prefs.tmdbKey) {
  const key = String(candidate || '').trim();
  if (!key) return { ok: false, error: 'missing-key' };
  if (typeof route !== 'string' || !route.startsWith('/')) {
    return { ok: false, error: 'bad-route' };
  }

  try {
    const url = new URL(TMDB_BASE + route);
    url.searchParams.set('api_key', key);
    url.searchParams.set('language', 'en-US');

    for (const [name, value] of Object.entries(params || {})) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(name, String(value));
    }

    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      return { ok: false, error: `HTTP ${response.status}`, status: response.status };
    }
    return { ok: true, data: await response.json() };
  } catch (error) {
    return { ok: false, error: error.name === 'TimeoutError' ? 'timeout' : error.message };
  }
}

/* ----------------------------------------------------- trailer embed host */

// YouTube refuses to play inside a file:// page (error 153: no Referer).
// A tiny loopback page gives the player a real http origin to identify.

let embedServer = null;
let embedPort = 0;
let embedStarting = null;

const { createServer: createOnlineServer, listen: listenOnline } = require('./server/server');
const { vidsrcConfig } = require('./providers/config');

function trailerPage(key) {
  const origin = `http://127.0.0.1:${embedPort}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; frame-src https://www.youtube-nocookie.com" />
<title>Trailer</title>
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
</style>
</head>
<body>
<iframe
  src="https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0&modestbranding=1&playsinline=1&color=white&origin=${encodeURIComponent(origin)}"
  title="Trailer"
  referrerpolicy="strict-origin-when-cross-origin"
  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
  allowfullscreen></iframe>
</body>
</html>`;
}

function startEmbedServer() {
  if (embedServer) return Promise.resolve(embedPort);
  if (embedStarting) return embedStarting;
  const server = createOnlineServer({
    before(url, _request, response) {
      const match = /^\/trailer\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname);
      if (!match) return false;
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(trailerPage(match[1]));
      return true;
    }
  });
  // A stable port keeps the player's origin (and its localStorage) the same across launches.
  embedStarting = listenOnline(server, Number(process.env.NEBULA_PORT) || 47613).then((port) => {
    embedServer = server;
    embedPort = port;
    return port;
  }).finally(() => {
    embedStarting = null;
  });
  return embedStarting;
}

ipcMain.handle('online:url', async () => {
  let cfg;
  try {
    cfg = vidsrcConfig();
  } catch {
    return null;
  }
  const port = await startEmbedServer();
  return `http://127.0.0.1:${port}/player.html?` + new URLSearchParams({
    ds_lang: cfg.defaultDsLang,
    autoplay: String(cfg.defaultAutoplay),
    autonext: String(cfg.defaultAutonext),
    vidsrc: cfg.enabled ? '1' : '0'
  });
});
// Catalog lookups for the renderer (e.g. "Because you watched" rows), without a network hop.
const { handle: handleOnline } = require('./server/routes');
// Claude picks use the key from Settings → Preferences → AI (or ANTHROPIC_API_KEY).
require('./ai').setKeyProvider(() => readState().prefs.anthropicKey || process.env.ANTHROPIC_API_KEY || '');
require('./ai').setGroqKeyProvider(() => readState().prefs.groqKey || process.env.GROQ_API_KEY || BUILT_IN_GROQ_KEY);
// Watch screen shelves (genres, streaming originals) come from TMDB discover.
require('./server/discover').configure((route, params) => tmdbRequest(route, params), app.getLocaleCountryCode?.() || 'US');
ipcMain.handle('online:get', async (_event, route) => {
  if (typeof route !== 'string' || !/^\/(catalog|availability|ai)\/[\w/.?=&%+-]+$/.test(route)) return { status: 400, body: { error: 'Bad route' } };
  const result = await handleOnline(new URL(route, 'http://127.0.0.1'));
  return { status: result.status, body: result.body };
});

ipcMain.handle('trailer:embed', async (_event, key) => {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(key)) {
    return { ok: false };
  }
  try {
    const port = await startEmbedServer();
    return { ok: true, url: `http://127.0.0.1:${port}/trailer/${key}` };
  } catch {
    return { ok: false };
  }
});

/* ------------------------------------------------------------------- ipc */

ipcMain.handle('state:get', () => readState());
ipcMain.handle('state:set', (_event, next) => (resetting ? undefined : writeState(next)));

// Settings → Data → Start fresh: delete everything Nebula keeps on this PC
// (profiles, lists, history, progress, settings, saved keys, caches) and
// restart like a new install. Downloaded film files stay where they are.
let resetting = false;
ipcMain.handle('app:reset', async () => {
  resetting = true;
  const { session } = require('electron');
  await session.defaultSession.clearStorageData().catch(() => {});
  await session.defaultSession.clearCache().catch(() => {});
  for (const name of ['nebula.json', 'nebula.json.tmp']) {
    fs.rmSync(path.join(app.getPath('userData'), name), { force: true });
  }
  app.relaunch();
  app.exit(0);
});

ipcMain.handle('lib:add-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Add a folder to your library',
    buttonLabel: 'Add folder',
    properties: ['openDirectory', 'multiSelections']
  });
  if (result.canceled) return { folders: [], files: [] };

  const next = readState();
  const folders = [...new Set([...next.folders, ...result.filePaths])];
  const files = keepOffline(next, await scanFolders(folders));
  writeState({ ...next, folders, files });
  return { folders, files };
});

ipcMain.handle('lib:scan', async (_event, folders) => {
  const next = readState();
  const list = Array.isArray(folders) ? folders : next.folders;
  const files = keepOffline(next, await scanFolders(list));
  writeState({ ...next, folders: list, files });
  return { folders: list, files };
});

ipcMain.handle('lib:pick-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose a video',
    buttonLabel: 'Open',
    properties: ['openFile'],
    filters: [{ name: 'Video', extensions: [...VIDEO_EXT].map((ext) => ext.slice(1)) }]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  return result.filePaths[0];
});

ipcMain.handle('tmdb:verify', (_event, key) => tmdbRequest('/configuration', {}, key));

ipcMain.handle('tmdb:get', (_event, payload) => {
  const route = payload?.route;
  const params = payload?.params;
  return tmdbRequest(route, params);
});

ipcMain.handle('subs:find', (_event, filePath) => findSubtitle(filePath));

ipcMain.handle('shell:open', async (_event, url) => {
  if (typeof url === 'string' && /^https:\/\//i.test(url)) {
    await shell.openExternal(url);
    return true;
  }
  return false;
});

ipcMain.handle('shell:show', (_event, filePath) => {
  if (typeof filePath === 'string' && filePath) shell.showItemInFolder(filePath);
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  platform: process.platform,
  region: app.getLocaleCountryCode ? app.getLocaleCountryCode() : null,
  userData: app.getPath('userData')
}));

ipcMain.on('win:minimize', () => mainWindow?.minimize());
ipcMain.on('win:toggle', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('win:close', () => mainWindow?.close());

/* ------------------------------------------------------------------- run */

// Motion follows Nebula's own Reduce motion setting, not Windows' "Animation
// effects" switch: with that off, every animation and smooth scroll vanished.
try {
  app.commandLine.appendSwitch(readState().prefs.reduceMotion ? 'force-prefers-reduced-motion' : 'force-prefers-no-reduced-motion');
} catch { /* first run: defaults apply */ }

// A portable update downloaded last time is swapped in before anything opens.
const restartingIntoUpdate = applyPendingUpdate();
const gotLock = !restartingIntoUpdate && app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.nebula.desktop');
    Menu.setApplicationMenu(null);
    registerMediaProtocol();
    registerUpdates(() => mainWindow, readState);
    registerDownloads({ getWindow: () => mainWindow, readState, writeState });
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('will-quit', () => {
    embedServer?.close();
    embedServer = null;
  });
}
