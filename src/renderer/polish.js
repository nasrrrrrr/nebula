'use strict';

/* Nebula polish layer, loaded after app.js and workspace.js:
 *  - launch splash with the Nebula mark
 *  - sliding nav indicator, card spotlight / tilt, button ripples
 *  - full-window online player (VidSrc / 2Embed) with Continue-watching rail
 *  - tools: sleep timer, frame capture, watch stats, shortcuts sheet, surprise pick
 *  - account: profile card, PIN lock, backup export / import, history reset
 */

const polish = {
  sleepTimer: 0,
  sleepEnds: 0,
  sleepTick: 0
};

const motionOk = () => !document.body.classList.contains('reduce-motion');

/* ------------------------------------------------------------------ brand */

function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash || splash.classList.contains('gone')) return;
  splash.classList.add('gone');
  setTimeout(() => splash.remove(), 900);
}

/* ------------------------------------------------------------ nav ink */

function syncNavInk() {
  const side = document.querySelector('.sidebar');
  if (!side) return;
  let ink = side.querySelector('.nav-ink');
  if (!ink) {
    ink = document.createElement('span');
    ink.className = 'nav-ink';
    ink.setAttribute('aria-hidden', 'true');
    side.append(ink);
  }
  const active = side.querySelector('.nav-item.active');
  if (!active) {
    ink.style.opacity = '0';
    return;
  }
  const s = side.getBoundingClientRect();
  const r = active.getBoundingClientRect();
  ink.style.opacity = '1';
  ink.style.height = `${r.height}px`;
  ink.style.width = `${r.width}px`;
  ink.style.transform = `translate(${r.left - s.left}px, ${r.top - s.top + side.scrollTop}px)`;
}

/* ------------------------------------------------ render hook (sync) */

const baseRender = render;
// Reassigning the global binding keeps every existing render() call working.
render = function renderWithPolish() {
  baseRender();
  syncNavInk();
  syncShell();
  if (ui.view === 'home' && !ui.query.trim()) injectOnlineRail();
};

/* ------------------------------------------------ pointer effects */

function bindPointerFx() {
  document.addEventListener('pointermove', (event) => {
    if (!motionOk()) return;
    const tile = event.target.closest?.('.tile');
    if (!tile) return;
    const poster = tile.querySelector('.poster');
    if (!poster) return;
    const r = poster.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width;
    const y = (event.clientY - r.top) / r.height;
    poster.style.setProperty('--mx', `${x * 100}%`);
    poster.style.setProperty('--my', `${y * 100}%`);
    poster.style.setProperty('--rx', `${(0.5 - y) * 7}deg`);
    poster.style.setProperty('--ry', `${(x - 0.5) * 9}deg`);
  }, { passive: true });
  document.addEventListener('pointerout', (event) => {
    const tile = event.target.closest?.('.tile');
    if (!tile || tile.contains(event.relatedTarget)) return;
    const poster = tile.querySelector('.poster');
    poster?.style.setProperty('--rx', '0deg');
    poster?.style.setProperty('--ry', '0deg');
  });
  document.addEventListener('pointerdown', (event) => {
    if (!motionOk()) return;
    const button = event.target.closest?.('.btn, .nav-item, .command-result');
    if (!button || button.disabled) return;
    const r = button.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const size = Math.max(r.width, r.height) * 2.2;
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${event.clientX - r.left - size / 2}px`;
    ripple.style.top = `${event.clientY - r.top - size / 2}px`;
    button.append(ripple);
    setTimeout(() => ripple.remove(), 650);
  });
  window.addEventListener('resize', () => requestAnimationFrame(syncNavInk));
}

/* ======================================================== online player */

function onlinePrefix() {
  return `online.${state.activeProfileId}.`;
}

function onlineRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(`${onlinePrefix()}vidsrc.recent`) || '[]');
    return Array.isArray(list) ? list.filter((x) => x && x.id && x.title).slice(0, 16) : [];
  } catch {
    return [];
  }
}

async function openOnline({ id = '', type = 'movie', season = '', episode = '' } = {}) {
  let base;
  try {
    base = await api.onlineUrl();
  } catch {
    base = null;
  }
  if (!base) return toast('Online playback is disabled (VIDSRC_ENABLED=false).', 'bad');
  const url = new URL(base);
  url.searchParams.set('profile', state.activeProfileId || 'default');
  url.searchParams.set('embedded', '1');
  // The player follows Nebula's theme and accent.
  const css = getComputedStyle(document.body);
  url.searchParams.set('theme', document.body.dataset.theme === 'light' ? 'light' : 'dark');
  url.searchParams.set('accent', css.getPropertyValue('--accent').trim());
  url.searchParams.set('ink', css.getPropertyValue('--accent-ink').trim());
  // Preferences from Settings → Preferences. pv tells the player they changed.
  const prefs = state.prefs || {};
  url.searchParams.set('ds_lang', prefs.onlineLang || 'en');
  url.searchParams.set('autonext', prefs.onlineAutonext === false ? '0' : '1');
  url.searchParams.set('provider', ['cinesrc', 'vidsrc', '2embed'].includes(prefs.onlineProvider) ? prefs.onlineProvider : 'cinesrc');
  url.searchParams.set('pv', String(prefs.onlinePrefsAt || 0));
  url.searchParams.set('fullscreen', prefs.playFullscreen === false ? '0' : '1');
  if (id) {
    url.searchParams.set('id', id);
    url.searchParams.set('type', type === 'tv' ? 'tv' : 'movie');
    if (season && episode) {
      url.searchParams.set('season', season);
      url.searchParams.set('episode', episode);
    }
  }
  const overlay = document.getElementById('online');
  overlay.innerHTML = `
    <iframe title="Online player" allow="autoplay; fullscreen; encrypted-media; picture-in-picture; screen-wake-lock" allowfullscreen></iframe>`;
  overlay.querySelector('iframe').src = url.href;
  overlay.hidden = false;
  requestAnimationFrame(() => overlay.classList.add('open'));
  syncShell();
}

function closeOnline() {
  const overlay = document.getElementById('online');
  if (!overlay || overlay.hidden) return;
  overlay.classList.remove('open');
  setTimeout(() => {
    overlay.hidden = true;
    overlay.innerHTML = '';
    if (ui.view === 'home') render();
    syncShell();
  }, motionOk() ? 280 : 0);
}

function injectOnlineRail() {
  const items = onlineRecent();
  const page = document.querySelector('#view .page');
  if (!items.length || !page || page.querySelector('.online-rail')) return;
  const section = document.createElement('section');
  section.className = 'online-rail';
  section.innerHTML = `
    <div class="section-head"><h2>Continue watching online</h2>
      <button class="btn ghost" data-act="online-player">Open player ${icon('chevronRight', 13)}</button></div>
    <div class="online-cards">${items.map((x, i) => {
      const pct = x.progress && x.duration ? Math.min(100, (x.progress / x.duration) * 100) : 0;
      const poster = x.poster ? String(x.poster).replace('/t/p/original/', '/t/p/w342/') : '';
      return `<button class="online-card" data-act="online-resume" data-id="${esc(x.id)}" data-type="${esc(x.type)}"
          data-season="${esc(x.season || '')}" data-episode="${esc(x.episode || '')}" style="--i:${i}">
        <span class="oc-art">${poster ? `<img src="${esc(poster)}" alt="" loading="lazy">` : ''}
          <span class="oc-play">${icon('play', 16)}</span>${pct ? `<span class="oc-bar"><i style="width:${pct}%"></i></span>` : ''}</span>
        <strong>${esc(x.title)}</strong><small>${x.season ? `S${esc(x.season)} · E${esc(x.episode)}` : 'Movie'}</small>
      </button>`;
    }).join('')}</div>`;
  const anchor = page.querySelector('.home-shortcuts') || page.firstElementChild;
  if (anchor?.nextSibling) page.insertBefore(section, anchor.nextSibling);
  else page.append(section);
}

/* ============================================================== shell */

// One minimal top strip for the whole app, like the website: Watch is the
// home screen and every Nebula page opens below the same strip.
const SHELL_ITEMS = [
  ['watch', 'play', 'Watch'],
  ['library', 'folder', 'Library'],
  ['downloads', 'download', 'Downloads'],
  ['watchlist', 'bookmark', 'My list'],
  ['history', 'clock', 'History'],
  ['settings', 'sliders', 'Settings']
];

function mountShell() {
  document.body.classList.add('shell');
  // Sections live in a slim sidebar; the top strip only holds the window buttons.
  const side = document.createElement('aside');
  side.className = 'shell-side';
  side.id = 'shell-side';
  side.innerHTML = `
    <button class="shell-mark" data-act="shell-go" data-view="watch" aria-label="Nebula" title="Nebula"><img src="../../assets/icon.png" alt="" /></button>
    <nav class="shell-nav" aria-label="Sections">${SHELL_ITEMS.map(([view, ic, label]) =>
      `<button data-act="shell-go" data-view="${view}" title="${label}">${icon(ic, 19)}<span>${label}</span></button>`).join('')}</nav>
    <span class="shell-space"></span>
    <button class="shell-icon" data-act="commands" title="Commands (Ctrl+Shift+K)" aria-label="Commands">${icon('search', 18)}</button>
    <button class="shell-icon shell-avatar" data-act="account" title="Account" aria-label="Account"></button>`;
  const bar = document.createElement('header');
  bar.className = 'shell-bar';
  bar.id = 'shell-bar';
  bar.innerHTML = `
    <div class="shell-win">
      <button data-act="win-min" aria-label="Minimize">${icon('min', 13)}</button>
      <button data-act="win-max" aria-label="Maximize">${icon('max', 12)}</button>
      <button data-act="win-close" class="close" aria-label="Close">${icon('close', 13)}</button>
    </div>`;
  document.body.prepend(bar);
  document.body.prepend(side);
  syncShell();
}

function syncShell() {
  const bar = document.getElementById('shell-side');
  if (!bar) return;
  const watching = !document.getElementById('online')?.hidden;
  document.body.classList.toggle('on-watch', watching);
  bar.querySelectorAll('.shell-nav [data-view]').forEach((b) => {
    b.classList.toggle('active', watching ? b.dataset.view === 'watch' : b.dataset.view === ui.view && !ui.query.trim());
  });
  const avatar = bar.querySelector('.shell-avatar');
  if (avatar && typeof avatarHtml === 'function' && activeProfile()) avatar.innerHTML = avatarHtml(activeProfile(), 'avatar-sm');
}

/* ============================================================== tools */

function polishDialog(id, title, body) {
  let dialog = document.getElementById(id);
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = id;
    dialog.className = 'workspace-dialog polish-dialog';
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    document.body.append(dialog);
  }
  dialog.innerHTML = `<header class="dialog-head"><span class="release-icon">${icon('spark', 18)}</span>
    <h2>${esc(title)}</h2><button class="icon-btn" data-act="polish-close" aria-label="Close">${icon('close')}</button></header>
    <div class="polish-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  return dialog;
}

/* --- sleep timer */

function openSleepTimer() {
  const active = polish.sleepEnds > Date.now();
  const options = [15, 30, 45, 60, 90, 120];
  polishDialog('sleep-dialog', 'Sleep timer', `
    <p class="polish-copy">Pause playback after a while. Works for local videos and the online player.</p>
    <div class="sleep-grid">${options.map((m) => `<button class="btn ghost" data-act="sleep-set" data-min="${m}">${m < 60 ? `${m} min` : `${m / 60} h${m % 60 ? ' 30' : ''}`}</button>`).join('')}</div>
    ${active ? `<button class="btn primary" data-act="sleep-set" data-min="0">Cancel timer · ${Math.ceil((polish.sleepEnds - Date.now()) / 60000)} min left</button>` : ''}`);
}

function setSleep(minutes) {
  clearTimeout(polish.sleepTimer);
  clearInterval(polish.sleepTick);
  polish.sleepEnds = 0;
  const chip = document.getElementById('sleep-chip');
  if (!minutes) {
    chip.hidden = true;
    toast('Sleep timer off');
    return;
  }
  polish.sleepEnds = Date.now() + minutes * 60000;
  const paint = () => {
    const left = Math.max(0, polish.sleepEnds - Date.now());
    chip.querySelector('span:last-child').textContent = formatClock(Math.round(left / 1000));
  };
  chip.hidden = false;
  paint();
  polish.sleepTick = setInterval(paint, 1000);
  polish.sleepTimer = setTimeout(() => {
    clearInterval(polish.sleepTick);
    chip.hidden = true;
    polish.sleepEnds = 0;
    player.video?.pause();
    document.querySelector('#online iframe')?.contentWindow?.postMessage({ type: 'online-control', action: 'pause' }, '*');
    toast('Sleep timer: playback paused. Sleep well.');
  }, minutes * 60000);
  toast(`Pausing in ${minutes} minutes`);
}

/* --- frame capture */

function captureFrame() {
  const video = player.video;
  if (!video || !video.videoWidth) return toast('Open a local video to capture a frame', 'bad');
  try {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return toast('This video does not allow frame capture', 'bad');
      const link = document.createElement('a');
      const title = (player.item?.title || 'nebula').replace(/[^\w-]+/g, '-').slice(0, 40);
      link.download = `${title}-${formatClock(video.currentTime).replace(/:/g, '-')}.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      toast('Frame captured');
    }, 'image/png');
  } catch {
    toast('This video does not allow frame capture', 'bad');
  }
}

/* --- watch stats */

function openStats() {
  const entries = Object.entries(state.progress || {}).filter(([, e]) => e && e.seconds > 0);
  const seconds = entries.reduce((sum, [, e]) => sum + (Number(e.seconds) || 0), 0);
  const finished = entries.filter(([, e]) => e.duration && e.seconds / e.duration > 0.92).length;
  const online = onlineRecent();
  const onlineSeconds = online.reduce((sum, x) => sum + (Number(x.progress) || 0), 0);
  const tile = (value, label) => `<div class="stat"><strong>${esc(value)}</strong><span>${esc(label)}</span></div>`;
  const hours = (s) => (s >= 3600 ? `${(s / 3600).toFixed(1)} h` : `${Math.round(s / 60)} min`);
  polishDialog('stats-dialog', 'Your watch stats', `
    <div class="stat-grid">
      ${tile(hours(seconds + onlineSeconds), 'time watched')}
      ${tile(entries.length + online.length, 'titles started')}
      ${tile(finished, 'finished locally')}
      ${tile((state.watchlist || []).length, 'on your watchlist')}
      ${tile((state.files || []).length, 'local videos')}
      ${tile((activeProfile()?.data?.lists || []).length, 'collections')}
    </div>
    <p class="polish-copy">Counted for ${esc(activeProfile()?.name || 'this profile')} on this computer. Nothing leaves your device.</p>`);
}

/* --- shortcuts */

function openShortcuts() {
  const rows = [
    ['Ctrl K', 'Search'], ['Ctrl Shift K', 'Commands'], ['Alt ←', 'Back'], ['F11', 'Fullscreen window'], ['?', 'This sheet'],
    ['Space / K', 'Play or pause (player)'], ['J / L', 'Seek 10 s'], ['↑ / ↓', 'Volume'], ['M', 'Mute'], ['C', 'Subtitles'],
    ['P', 'Picture in picture'], ['S', 'Capture frame'], ['F', 'Fullscreen video'], ['Esc', 'Close player']
  ];
  polishDialog('keys-dialog', 'Keyboard shortcuts', `<dl class="keys-grid">${rows.map(([k, d]) => `<dt>${k.split(' ').map((x) => `<kbd>${esc(x)}</kbd>`).join('')}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`);
}

/* --- surprise */

function surprisePick() {
  const pool = [...store.trending, ...store.movies, ...store.series, ...store.topFilms, ...demoItems()]
    .filter((x) => x && kidSafe(x));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (!pick) return toast('Nothing to pick from yet', 'bad');
  toast(`How about ${pick.title}?`);
  openDetail(pick.id);
}

/* ------------------------------------------------- command palette hook */

const baseCommandList = commandList;
commandList = function commandListWithTools() {
  const tools = [
    { label: 'Watch online · browse movies and shows', icon: 'play', act: 'online-player' },
    { label: 'Sleep timer', icon: 'clock', act: 'sleep-timer' },
    { label: 'Capture video frame', icon: 'spark', act: 'capture-frame' },
    { label: 'Watch stats', icon: 'layers', act: 'watch-stats' },
    { label: 'Keyboard shortcuts', icon: 'spark', act: 'shortcuts' },
    { label: 'Surprise me', icon: 'spark', act: 'surprise' },
    { label: 'Check for updates', icon: 'refresh', act: 'check-update' }
  ];
  const rest = baseCommandList().filter((c) => c.act !== 'online-player');
  return [...tools, ...rest];
};

const baseHandleAction = handleAction;
handleAction = function handleActionWithTools(el) {
  const d = el.dataset || {};
  switch (d.act) {
    case 'online-player':
      return openOnline({ id: d.id || '', type: d.type || 'movie' });
    case 'online-resume':
      return openOnline({ id: d.id, type: d.type, season: d.season, episode: d.episode });
    case 'close-online':
      return closeOnline();
    case 'online-goto':
      closeOnline();
      return setView(d.view);
    case 'shell-go':
      if (d.view === 'watch') return document.getElementById('online').hidden ? openOnline() : undefined;
      closeOnline();
      return setView(d.view);
    case 'sleep-timer':
      return openSleepTimer();
    case 'sleep-set':
      document.getElementById('sleep-dialog')?.close();
      return setSleep(Number(d.min));
    case 'capture-frame':
      return captureFrame();
    case 'watch-stats':
      return openStats();
    case 'shortcuts':
      return openShortcuts();
    case 'surprise':
      return surprisePick();
    case 'download-update':
      return api.updates.download?.();
    case 'polish-close':
      return el.closest('dialog')?.close();
    default:
      return baseHandleAction(el);
  }
};

function bindPolishKeys() {
  document.addEventListener('keydown', (event) => {
    const overlay = document.getElementById('online');
    if (overlay && !overlay.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeOnline();
      } else if (!document.querySelector('dialog[open]')) {
        event.stopImmediatePropagation();
      }
      return;
    }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (player.video && event.key.toLowerCase() === 's') {
      event.preventDefault();
      event.stopImmediatePropagation();
      captureFrame();
    } else if (event.key === '?' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      openShortcuts();
    }
  }, true);
}

/* Smooth wheel scrolling: eases the wheel delta instead of jumping.
 * Skips nested scroll areas, horizontal swipes, Ctrl+wheel zoom and reduced motion. */
function smoothWheel(scroller, reduced) {
  const box = () => (scroller === window ? document.scrollingElement : scroller);
  let target = null;
  let frame = 0;
  const step = () => {
    const el = box();
    const current = el.scrollTop;
    const next = current + (target - current) * 0.18;
    const done = Math.abs(target - next) < 0.6;
    el.scrollTo({ top: done ? target : next, behavior: 'instant' });
    const stuck = !done && el.scrollTop === current; // reached an edge or layout changed
    if (done || stuck) {
      frame = 0;
      target = null;
      return;
    }
    frame = requestAnimationFrame(step);
  };
  (scroller === window ? window : scroller).addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.defaultPrevented || reduced() || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const el = box();
    for (let node = event.target; node && node !== el && node !== document.body && node.nodeType === 1; node = node.parentElement) {
      if (node.scrollHeight > node.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(node).overflowY)) return;
    }
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 36 : event.deltaMode === 2 ? el.clientHeight : 1;
    const max = el.scrollHeight - el.clientHeight;
    target = Math.max(0, Math.min(max, (target ?? el.scrollTop) + event.deltaY * unit));
    if (!frame) frame = requestAnimationFrame(step);
  }, { passive: false });
  // Scrollbar drags and keyboard scrolling take over from an unfinished glide.
  (scroller === window ? window : scroller).addEventListener('pointerdown', () => { cancelAnimationFrame(frame); frame = 0; target = null; });
  (scroller === window ? window : scroller).addEventListener('keydown', () => { cancelAnimationFrame(frame); frame = 0; target = null; });
}

/* ------------------------------------------------------------------ boot */

function bootPolish() {
  // The splash must never outlive a startup error: whatever happens below,
  // it fades out after 8 seconds.
  setTimeout(hideSplash, 8000);
  for (const step of [mountShell, bindPointerFx, bindPolishKeys]) {
    try { step(); } catch (error) { console.error('Nebula polish step failed', error); }
  }
  const view = document.getElementById('view');
  if (view) smoothWheel(view, () => !motionOk());
  const chip = document.getElementById('sleep-chip');
  chip?.addEventListener('click', openSleepTimer);
  const ready = () => setTimeout(() => {
    hideSplash();
    try { syncNavInk(); syncShell(); } catch { /* cosmetic */ }
    // Nebula opens straight into the watch screen, like the website.
    if (state?.prefs?.startInWatch !== false && !ui.wizard?.open && document.getElementById('online').hidden) openOnline();
  }, 450);
  // app.js boot() renders once state loads; wait for the first page.
  const started = Date.now();
  const wait = () => {
    if (document.querySelector('#view .page') || Date.now() - started > 6000) ready();
    else requestAnimationFrame(wait);
  };
  wait();
}

bootPolish();
