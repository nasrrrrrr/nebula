'use strict';

/* Nebula 2.6 extras, loaded last:
 *  - interface sounds and the intro sound (Web Audio, synthesised: no files)
 *  - the intro animation on the launch screen
 *  - theater mode, trailers and sounds asked for by the Watch player
 *  - Settings in tabs
 *  - History: the films and episodes you watched, newest first
 */

/* ================================================================ sounds */

const sound = (() => {
  let ctx = null;
  let master = null;
  const enabled = () => state?.prefs?.uiSounds !== false;

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone({ freq = 880, to = null, type = 'sine', at = 0, dur = 0.08, gain = 0.05, attack = 0.004 }) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise({ at = 0, dur = 0.3, gain = 0.05, from = 400, to = 4000, q = 0.8 }) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at;
    const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buffer;
    const filter = a.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t);
  }

  const cues = {
    hover: () => tone({ freq: 2600, dur: 0.03, gain: 0.008 }),
    tick: () => tone({ freq: 1500, to: 1200, type: 'triangle', dur: 0.05, gain: 0.03 }),
    select: () => { tone({ freq: 660, type: 'triangle', dur: 0.07, gain: 0.035 }); tone({ freq: 990, type: 'triangle', at: 0.05, dur: 0.1, gain: 0.03 }); },
    open: () => noise({ dur: 0.28, gain: 0.03, from: 500, to: 3500 }),
    close: () => noise({ dur: 0.22, gain: 0.025, from: 3000, to: 500 }),
    play: () => {
      tone({ freq: 110, to: 55, dur: 0.45, gain: 0.12, type: 'sine' });
      tone({ freq: 523, type: 'triangle', at: 0.04, dur: 0.3, gain: 0.03 });
      tone({ freq: 784, type: 'triangle', at: 0.1, dur: 0.4, gain: 0.025 });
    },
    // The intro: a deep hit, a rising swell and a bright chord that blooms and fades.
    intro: () => {
      tone({ freq: 70, to: 32, dur: 1.4, gain: 0.32, attack: 0.01 });
      tone({ freq: 140, to: 70, dur: 0.6, gain: 0.08, type: 'triangle', attack: 0.005 });
      noise({ at: 0, dur: 1.1, gain: 0.05, from: 180, to: 6000, q: 0.6 });
      [261.6, 329.6, 392, 493.9, 587.3].forEach((f, i) => {
        tone({ freq: f, type: 'sine', at: 0.35 + i * 0.07, dur: 2.2, gain: 0.035, attack: 0.25 });
        tone({ freq: f * 2, type: 'triangle', at: 0.45 + i * 0.07, dur: 1.6, gain: 0.008, attack: 0.3 });
      });
    }
  };

  function play(name, { force = false } = {}) {
    if (!force && !enabled()) return;
    if (document.body.classList.contains('reduce-motion') && name === 'hover') return;
    try { cues[name]?.(); } catch { /* audio is optional */ }
  }

  return { play };
})();

// Sounds for Nebula's own controls.
document.addEventListener('click', (event) => {
  const b = event.target.closest('button, .tile, [data-act]');
  if (!b || b.disabled) return;
  if (b.matches('.tile, .online-card')) sound.play('select');
  else if (b.closest('dialog') && /close|cancel/i.test(b.dataset.act || '')) sound.play('close');
  else sound.play('tick');
}, true);
let hoveredTile = null;
document.addEventListener('pointerover', (event) => {
  const tile = event.target.closest?.('.tile, .online-card, .shell-nav button');
  if (tile && tile !== hoveredTile) { hoveredTile = tile; sound.play('hover'); }
  else if (!tile) hoveredTile = null;
}, { passive: true });
new MutationObserver((records) => {
  for (const r of records) if (r.target.matches?.('dialog') && r.target.open) sound.play('open');
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

/* ================================================================= intro */

const intro = { done: false, started: performance.now(), skip: null };

(function runIntro() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  // Intro on unless turned off in Settings (state may still be loading).
  const off = () => state?.prefs?.introAnimation === false || document.body.classList.contains('reduce-motion');
  splash.classList.add('intro');
  splash.innerHTML = `
    <div class="intro-stage">
      <div class="intro-rays" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--r:${i * (360 / 14)}deg;--d:${(i % 5) * 60}ms"></i>`).join('')}</div>
      <div class="intro-glow"></div>
      <img class="intro-mark" src="../../assets/icon.png" alt="" />
      <div class="intro-word">${'nebula'.split('').map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
      <div class="intro-load"><i></i></div>
      <p class="intro-note">Getting your films ready…</p>
    </div>`;
  const finish = () => { intro.done = true; };
  const length = 2600;
  intro.timer = setTimeout(finish, length);
  intro.skip = () => { clearTimeout(intro.timer); finish(); hideSplash(); };
  splash.addEventListener('click', () => intro.skip());
  window.addEventListener('keydown', function skipKey() { if (!intro.done) intro.skip(); window.removeEventListener('keydown', skipKey); });
  // The sound waits for state, so the setting is respected.
  const start = Date.now();
  (function waitState() {
    if (typeof state !== 'undefined' && state?.prefs) {
      if (off()) { clearTimeout(intro.timer); finish(); return; }
      if (state.prefs.introSound !== false) sound.play('intro', { force: true });
      return;
    }
    if (Date.now() - start < 1500) setTimeout(waitState, 30);
  })();
  setTimeout(() => splash.classList.add('slow'), 4500);
})();

// The launch screen stays until the intro has played, then flies into the app.
const hideSplashBase = hideSplash;
hideSplash = function hideSplashAfterIntro() {
  if (!intro.done) {
    const left = 2600 - (performance.now() - intro.started);
    return setTimeout(() => { intro.done = true; hideSplashAfterIntro(); }, Math.max(0, left));
  }
  hideSplashBase();
};

// "Who's watching?" and the first-run wizard wait for the intro to finish.
for (const name of ['openProfilesPicker', 'openWizard']) {
  const base = window[name];
  if (typeof base !== 'function') continue;
  window[name] = function afterIntro(...args) {
    if (document.getElementById('splash') && !document.getElementById('splash').classList.contains('gone')) {
      return setTimeout(() => afterIntro(...args), 120);
    }
    return base(...args);
  };
}

/* ============================================== messages from Watch player */

window.addEventListener('message', (event) => {
  const frame = document.querySelector('#online iframe');
  if (!frame || event.source !== frame.contentWindow) return;
  const data = event.data || {};
  if (data.type === 'online-cinema') {
    document.body.classList.toggle('theater', Boolean(data.on));
  } else if (data.type === 'online-sfx') {
    if (['hover', 'tick', 'select', 'open', 'close', 'play'].includes(data.name)) sound.play(data.name);
  } else if (data.type === 'online-trailer') {
    const key = String(data.key || '');
    if (/^[\w-]{11}$/.test(key)) openTrailer(key, String(data.title || 'Trailer').slice(0, 200));
  }
});

/* ======================================================= settings in tabs */

const MAKER = { discord: 'https://discord.com/users/1308117682259759205', github: 'https://github.com/nasrrrrrr/nebula' };
const DISCORD_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="none" aria-hidden="true"><path d="M19.6 5.4A17 17 0 0 0 15.4 4l-.5 1.1a15.6 15.6 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.4C1.7 9.4 1 13.3 1.4 17.1a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 11.2 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.5-4.4-.8-8.3-3-11.7ZM8.7 14.8c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm6.6 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z"/></svg>';
const GITHUB_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="none" aria-hidden="true"><path d="M12 1.5a10.5 10.5 0 0 0-3.3 20.5c.5.1.7-.2.7-.5v-1.8c-2.9.6-3.5-1.4-3.5-1.4-.5-1.2-1.2-1.5-1.2-1.5-.9-.7.1-.6.1-.6 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.5 1.1 3.1.9.1-.7.4-1.1.7-1.4-2.3-.3-4.8-1.2-4.8-5.2 0-1.1.4-2.1 1.1-2.8-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 2.9 1.1a10 10 0 0 1 5.2 0c2-1.4 2.9-1.1 2.9-1.1.6 1.4.2 2.5.1 2.8.7.7 1.1 1.7 1.1 2.8 0 4-2.5 4.9-4.8 5.2.4.3.7 1 .7 2v2.9c0 .3.2.6.7.5A10.5 10.5 0 0 0 12 1.5Z"/></svg>';
document.addEventListener('click', (event) => {
  const b = event.target.closest('[data-act="open-link"]');
  if (!b || !/^https:\/\/(discord\.com|github\.com)\//.test(b.dataset.url || '')) return;
  event.stopPropagation();
  api.openExternal(b.dataset.url);
}, true);

const SETTINGS_TABS = [
  ['general', 'General', ['Appearance']],
  ['profiles', 'Profiles', ['Profiles']],
  ['playback', 'Playback', ['Playback', 'Watch online', 'Sound and motion']],
  ['library', 'Library', ['Library', 'Catalog', 'Downloads']],
  ['home', 'Home', ['Home']],
  ['ai', 'AI', ['AI']],
  ['data', 'Data', ['Data']],
  ['about', 'About', ['Updates & About']]
];
let settingsTab = 'general';

function soundMotionHtml() {
  return `<section class="set-section" data-generated="sound">
    <h2>Sound and motion</h2>
    ${switchRow('Interface sounds', 'Soft clicks and swishes as you move around Nebula.', 'uiSounds', true)}
    ${switchRow('Intro animation', 'Play the Nebula intro when the app starts.', 'introAnimation', true)}
    ${switchRow('Intro sound', 'Play a sound with the intro.', 'introSound', true)}
  </section>`;
}

function tabbedSettings() {
  const settings = document.querySelector('#view .settings');
  if (!settings || settings.dataset.tabbed) return;
  settings.dataset.tabbed = '1';
  // Preferences holds several groups under h3 headings: give each its own section.
  const prefs = settings.querySelector('.prefs-extra');
  if (prefs) {
    let current = null;
    for (const node of [...prefs.children]) {
      if (node.matches('h3.set-h3')) {
        current = document.createElement('section');
        current.className = 'set-section';
        current.innerHTML = `<h2>${esc(node.textContent)}</h2>`;
        prefs.before(current);
        node.remove();
      } else if (current && !node.matches('h2, .set-sub')) {
        current.append(node);
      }
    }
    prefs.remove();
  }
  settings.querySelector('.set-section')?.insertAdjacentHTML('beforebegin', soundMotionHtml());
  // About: who made Nebula.
  const aboutSection = [...settings.querySelectorAll('.set-section')].find((x) => x.querySelector('h2')?.textContent.trim() === 'Updates & About');
  aboutSection?.insertAdjacentHTML('afterbegin', `<div class="maker">
    <img src="../../assets/icon.png" alt="" />
    <div class="maker-copy"><strong>Nebula</strong><span>Designed and made by <b>Nasr</b>.</span></div>
    <div class="maker-links">
      <button class="btn ghost" data-act="open-link" data-url="${MAKER.discord}">${DISCORD_ICON} Discord</button>
      <button class="btn ghost" data-act="open-link" data-url="${MAKER.github}">${GITHUB_ICON} GitHub</button>
    </div></div>`);
  const dataSection = [...settings.querySelectorAll('.set-section')].find((x) => x.querySelector('h2')?.textContent.trim() === 'Data');
  dataSection?.insertAdjacentHTML('beforeend', `<div class="set-row fresh-row"><div class="set-copy"><strong>Start fresh</strong>
    <span>Delete every profile, My list, history, Continue watching and setting on this PC, and open Nebula like a new install. Downloaded films stay in your downloads folder.</span></div>
    <button class="btn danger-btn" data-act="start-fresh">Start fresh</button></div>`);
  const sections = [...settings.querySelectorAll('.set-section')];
  const tabOf = (section) => {
    const title = section.querySelector('h2')?.textContent.trim() || '';
    return (SETTINGS_TABS.find(([, , names]) => names.includes(title)) || SETTINGS_TABS[0])[0];
  };
  sections.forEach((s) => { s.dataset.tab = tabOf(s); });
  const used = SETTINGS_TABS.filter(([id]) => sections.some((s) => s.dataset.tab === id));
  if (!used.some(([id]) => id === settingsTab)) settingsTab = used[0]?.[0] || 'general';
  const bar = document.createElement('nav');
  bar.className = 'set-tabs';
  bar.setAttribute('role', 'tablist');
  bar.innerHTML = used.map(([id, label]) => `<button type="button" role="tab" data-set-tab="${id}" class="${id === settingsTab ? 'active' : ''}" aria-selected="${id === settingsTab}">${esc(label)}</button>`).join('') + '<span class="set-tabs-ink" aria-hidden="true"></span>';
  settings.prepend(bar);
  showSettingsTab(settingsTab, { instant: true });
}

function showSettingsTab(id, { instant = false } = {}) {
  settingsTab = id;
  const settings = document.querySelector('#view .settings');
  if (!settings) return;
  settings.querySelectorAll('[data-set-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.setTab === id);
    b.setAttribute('aria-selected', String(b.dataset.setTab === id));
  });
  settings.querySelectorAll('.set-section').forEach((s) => {
    const show = s.dataset.tab === id;
    s.hidden = !show;
    if (show && !instant) {
      s.classList.remove('set-in');
      void s.offsetWidth;
      s.classList.add('set-in');
    }
  });
  const active = settings.querySelector('[data-set-tab].active');
  const ink = settings.querySelector('.set-tabs-ink');
  if (active && ink) {
    ink.style.width = `${active.offsetWidth}px`;
    ink.style.transform = `translateX(${active.offsetLeft}px)`;
  }
}

document.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-set-tab]');
  if (tab) showSettingsTab(tab.dataset.setTab);
});

/* ============================================================== history */

function watchedOnline() {
  try {
    const list = JSON.parse(localStorage.getItem(`online.${state.activeProfileId}.vidsrc.recent`) || '[]');
    return Array.isArray(list) ? list.filter((x) => x && x.id && x.title) : [];
  } catch {
    return [];
  }
}

function dayLabel(at) {
  const d = new Date(at);
  const today = new Date();
  const days = Math.floor((new Date(today.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function historyPage() {
  const page = document.querySelector('#view .page');
  if (!page || page.querySelector('.watched')) return;
  const items = watchedOnline().sort((a, b) => (b.at || 0) - (a.at || 0));
  const head = page.querySelector('.page-head');
  if (head) {
    const title = head.querySelector('.page-title');
    if (title) title.textContent = 'History';
    const sub = head.querySelector('.page-sub') || head.querySelector('div')?.appendChild(document.createElement('p'));
    if (sub) { sub.className = 'page-sub'; sub.textContent = items.length ? `${items.length} title${items.length === 1 ? '' : 's'} you've watched, newest first.` : ''; }
  }
  const box = document.createElement('div');
  box.className = 'watched';
  if (!items.length) {
    box.innerHTML = `<div class="watched-empty"><strong>Nothing watched yet</strong><span>Films and episodes you play show up here so you can pick them up again.</span>
      <button class="btn primary" data-act="shell-go" data-view="watch">Find something to watch</button></div>`;
  } else {
    let lastDay = '';
    box.innerHTML = items.map((x, i) => {
      const day = dayLabel(x.at || Date.now());
      const header = day !== lastDay ? `<h2 class="watched-day">${esc(day)}</h2>` : '';
      lastDay = day;
      const art = String(x.backdrop || x.poster || '').replace('/t/p/original/', x.backdrop ? '/t/p/w780/' : '/t/p/w342/');
      const pct = x.progress && x.duration ? Math.min(100, (x.progress / x.duration) * 100) : 0;
      const done = pct > 92;
      const ep = x.season ? `S${x.season} · E${x.episode}` : (x.type === 'tv' ? 'Series' : 'Film');
      const time = x.at ? new Date(x.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '';
      return `${header}<button class="watched-row" style="--i:${i % 14}" data-act="watched-open" data-id="${esc(x.id)}" data-type="${x.type === 'tv' ? 'tv' : 'movie'}" data-season="${x.season || ''}" data-episode="${x.episode || ''}">
        <span class="watched-art ${x.backdrop ? 'wide' : ''}">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : ''}${pct ? `<span class="bar"><i style="width:${pct}%"></i></span>` : ''}</span>
        <span class="watched-copy"><strong>${esc(x.title)}</strong><small>${esc([ep, done ? 'Finished' : pct ? `${Math.round(pct)}% watched` : '', time].filter(Boolean).join('  ·  '))}</small></span>
        <span class="watched-go">${icon(done ? 'play' : 'play', 16)}<span>${done ? 'Watch again' : 'Continue'}</span></span>
      </button>`;
    }).join('');
  }
  (head || page.firstElementChild)?.after(box);
  // Local videos you played stay below, under their own heading.
  const rest = [...page.children].filter((n) => n !== head && n !== box);
  if (rest.length && items.length) {
    const empty = page.querySelector(':scope > .empty');
    if (empty) empty.remove();
    else box.insertAdjacentHTML('afterend', '<h2 class="watched-day local">Videos on this computer</h2>');
  } else if (!items.length) {
    page.querySelector(':scope > .empty')?.remove();
  }
  hydrateIcons(box);
}

document.addEventListener('click', (event) => {
  const row = event.target.closest('[data-act="watched-open"]');
  if (!row) return;
  event.stopPropagation();
  openOnline({ id: row.dataset.id, type: row.dataset.type, season: row.dataset.season, episode: row.dataset.episode });
}, true);

/* ========================================================== render hook */

const renderBeforeExtras = render;
render = function renderWithExtras() {
  renderBeforeExtras();
  try {
    const kidsNow = Boolean(activeProfile()?.kids);
    document.body.classList.toggle('kids-profile', kidsNow);
    // Kids get their own colourful logo in the sidebar.
    const mark = document.querySelector('.shell-side .shell-mark img');
    const logo = kidsNow ? '../../assets/logo-kids.svg' : '../../assets/icon.png';
    if (mark && !mark.src.endsWith(logo.replace('../..', ''))) mark.src = logo;
    // The old Home page is gone: Watch is home. Anything that lands on
    // "home" (a profile switch, unlocking, going back) opens Watch instead.
    if (ui.view === 'home' && !ui.query.trim() && !ui.detail && !document.getElementById('splash')
      && document.getElementById('online')?.hidden && !document.body.classList.contains('locked')) {
      setTimeout(() => { if (ui.view === 'home' && document.getElementById('online').hidden) openOnline(); }, 0);
    }
    if (ui.view === 'settings' && !ui.query.trim()) tabbedSettings();
    if (ui.view === 'history' && !ui.query.trim()) historyPage();
  } catch (error) {
    console.error('Nebula extras', error);
  }
};

/* ===================================================== profile photo crop
 * Pick which part of a picture becomes the profile picture: drag to move,
 * slider or wheel to zoom, inside a round preview. */

const CROP = 260;

handleProfilePhoto = async function handleProfilePhotoWithCrop(file) {
  if (!file || !/^image\//.test(file.type) || !ui.editingProfile) return;
  const url = URL.createObjectURL(file);
  const image = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  if (!image) return toast('That picture could not be opened', 'bad');
  openCrop(image, () => URL.revokeObjectURL(url));
};

function openCrop(image, done) {
  let dialog = document.getElementById('crop-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'crop-dialog';
    dialog.className = 'workspace-dialog crop-dialog';
    document.body.append(dialog);
  }
  const base = CROP / Math.min(image.naturalWidth, image.naturalHeight);
  const view = { zoom: 1, x: 0, y: 0 };
  dialog.innerHTML = `
    <header class="dialog-head"><h2>Choose your picture</h2></header>
    <p class="crop-hint">Drag the photo to choose what shows. Zoom to fit.</p>
    <div class="crop-stage"><img class="crop-img" src="${esc(image.src)}" alt="" draggable="false" /><div class="crop-ring"></div></div>
    <label class="crop-zoom">${icon('search', 14)}<input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom" /></label>
    <div class="crop-actions"><button class="btn ghost" data-crop="cancel">Cancel</button><button class="btn primary" data-crop="use">Use this picture</button></div>`;
  hydrateIcons(dialog);
  const img = dialog.querySelector('.crop-img');
  const slider = dialog.querySelector('input[type=range]');
  img.style.width = `${image.naturalWidth}px`;
  img.style.height = `${image.naturalHeight}px`;

  const clamp = () => {
    const s = base * view.zoom;
    const mx = Math.max(0, (image.naturalWidth * s) / 2 - CROP / 2);
    const my = Math.max(0, (image.naturalHeight * s) / 2 - CROP / 2);
    view.x = Math.min(mx, Math.max(-mx, view.x));
    view.y = Math.min(my, Math.max(-my, view.y));
  };
  const paint = () => {
    clamp();
    img.style.transform = `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${base * view.zoom})`;
  };
  const stage = dialog.querySelector('.crop-stage');
  let drag = null;
  stage.onpointerdown = (e) => { drag = { x: e.clientX - view.x, y: e.clientY - view.y }; stage.setPointerCapture(e.pointerId); stage.classList.add('grabbing'); };
  stage.onpointermove = (e) => { if (!drag) return; view.x = e.clientX - drag.x; view.y = e.clientY - drag.y; paint(); };
  stage.onpointerup = () => { drag = null; stage.classList.remove('grabbing'); };
  stage.onwheel = (e) => { e.preventDefault(); view.zoom = Math.min(4, Math.max(1, view.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); slider.value = view.zoom; paint(); };
  slider.oninput = () => { view.zoom = Number(slider.value); paint(); };
  dialog.onclick = (e) => {
    const b = e.target.closest('[data-crop]');
    if (!b) return;
    if (b.dataset.crop === 'use') {
      const s = base * view.zoom;
      const size = CROP / s;
      const cx = image.naturalWidth / 2 - view.x / s;
      const cy = image.naturalHeight / 2 - view.y / s;
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      canvas.getContext('2d').drawImage(image, cx - size / 2, cy - size / 2, size, size, 0, 0, 256, 256);
      ui.editingProfile.photo = canvas.toDataURL('image/jpeg', 0.86);
      renderProfileEditor();
    }
    dialog.close();
    done?.();
  };
  paint();
  dialog.showModal();
}

/* ======================================================= profile switches */

// The Watch screen belongs to a profile: reopen it as the new one (kids get
// their own catalogue), and tint Nebula for kids profiles.
const switchProfileBase = switchProfile;
switchProfile = async function switchProfileAndWatch(id) {
  const before = state.activeProfileId;
  const result = await switchProfileBase(id);
  if (state.activeProfileId !== before) {
    const wasOpen = !document.getElementById('online').hidden;
    closeOnline();
    if (wasOpen || state.prefs.startInWatch !== false) setTimeout(() => openOnline(), 380);
  }
  return result;
};

// Closing Watch while "home" is underneath would leave an empty page: Watch is home.
const closeOnlineBase = closeOnline;
closeOnline = function closeOnlineToHome(...args) {
  const result = closeOnlineBase(...args);
  setTimeout(() => {
    if (ui.view === 'home' && !ui.query.trim() && !ui.detail && !document.body.classList.contains('locked')
      && document.getElementById('online').hidden) openOnline();
  }, 420);
  return result;
};

/* ============================================================ auto-update
 * A downloaded update installs by itself: right away when nothing is playing,
 * otherwise once the film stops. Nebula restarts on the new version. */
let updateCountdown = 0;
function installWhenIdle(status) {
  if (status?.phase !== 'ready' || state?.prefs?.autoUpdates === false) return;
  clearTimeout(updateCountdown);
  const tryInstall = () => {
    const watching = document.body.classList.contains('theater') || (player?.video && !player.video.paused);
    if (watching) {
      updateCountdown = setTimeout(tryInstall, 15000);
      return;
    }
    toast(`Updating Nebula to ${status.version || 'the newest version'}…`);
    updateCountdown = setTimeout(() => {
      if (document.body.classList.contains('theater')) return tryInstall();
      // Save first, then install and restart.
      Promise.resolve(persistNow({ required: true })).catch(() => {})
        .finally(() => api.updates.install().catch(() => {}));
    }, 4000);
  };
  tryInstall();
}
api.updates.onChange(installWhenIdle);
api.updates.get().then((r) => installWhenIdle(r?.status)).catch(() => {});

/* ============================================================== My list
 * One list: the sidebar's My list opens the Watch screen on its My list tab. */
function openWatchTab(tab) {
  const post = (frame) => frame?.contentWindow?.postMessage({ type: 'online-tab', tab }, '*');
  const frame = document.querySelector('#online iframe');
  if (frame && !document.getElementById('online').hidden) return post(frame);
  openOnline();
  // Wait for the new Watch frame to load, then switch its tab.
  const started = Date.now();
  (function waitFrame() {
    const f = document.querySelector('#online iframe');
    if (f && f.dataset.tabHooked !== '1') {
      f.dataset.tabHooked = '1';
      f.addEventListener('load', () => setTimeout(() => post(f), 600), { once: true });
      return;
    }
    if (Date.now() - started < 4000) setTimeout(waitFrame, 50);
  })();
}
document.addEventListener('click', (event) => {
  const b = event.target.closest('[data-act="shell-go"][data-view="watchlist"]');
  if (!b) return;
  event.preventDefault();
  event.stopPropagation();
  sound.play('tick');
  openWatchTab('continue');
}, true);

// Titles saved in Nebula's old list move into the Watch screen's My list once per profile.
const openOnlineBeforeMerge = openOnline;
openOnline = async function openOnlineAndMerge(...args) {
  const result = await openOnlineBeforeMerge(...args);
  const pid = state?.activeProfileId;
  const old = (state?.watchlist || []).map((id) => /^tmdb:(movie|tv):(\d+)$/.exec(String(id))).filter(Boolean).map((m) => ({ media: m[1], id: m[2] }));
  if (pid && old.length && !state.prefs.listMerged?.[pid]) {
    const frame = document.querySelector('#online iframe');
    frame?.addEventListener('load', () => setTimeout(() => {
      frame.contentWindow?.postMessage({ type: 'online-merge-list', items: old }, '*');
      state.prefs = { ...state.prefs, listMerged: { ...(state.prefs.listMerged || {}), [pid]: true } };
      persist();
    }, 1500), { once: true });
  }
  return result;
};

/* The profile editor redraws when a switch or avatar changes; only its first
 * opening animates, so toggling "Kids profile" doesn't flash the whole card. */
const renderProfileEditorBase = renderProfileEditor;
renderProfileEditor = function renderProfileEditorSteady(...args) {
  const wasOpen = Boolean(document.querySelector('.pedit-card'));
  const result = renderProfileEditorBase(...args);
  const card = document.querySelector('.pedit-card');
  if (wasOpen && card) {
    card.classList.add('settled');
    card.parentElement?.classList.add('settled');
  }
  return result;
};

/* ============================================================ start fresh */
function confirmStartFresh() {
  let dialog = document.getElementById('fresh-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'fresh-dialog';
    dialog.className = 'workspace-dialog fresh-dialog';
    document.body.append(dialog);
  }
  dialog.innerHTML = `
    <h2>Start fresh?</h2>
    <p>This deletes everything Nebula keeps on this PC: ${(state.profiles || []).length} profile${(state.profiles || []).length === 1 ? '' : 's'}, My list, history, Continue watching, settings and saved keys. It can't be undone.</p>
    <p class="fresh-keep">Downloaded films stay in your downloads folder.</p>
    <div class="fresh-actions"><button class="btn ghost" data-fresh="cancel">Cancel</button><button class="btn danger-btn" data-fresh="go">Delete everything</button></div>`;
  dialog.onclick = (event) => {
    const b = event.target.closest('[data-fresh]');
    if (!b && event.target !== dialog) return;
    if (b?.dataset.fresh === 'go') {
      b.disabled = true;
      b.textContent = 'Starting fresh…';
      api.resetAll().catch(() => toast('Nebula could not reset. Close it and try again.', 'bad'));
      return;
    }
    dialog.close();
  };
  dialog.showModal();
  dialog.querySelector('[data-fresh="cancel"]').focus();
}
document.addEventListener('click', (event) => {
  if (!event.target.closest('[data-act="start-fresh"]')) return;
  event.stopPropagation();
  confirmStartFresh();
}, true);
