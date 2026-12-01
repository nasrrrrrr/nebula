'use strict';

/* Offline downloads, "Because you watched" rows and extra preferences.
 * Loaded after account.js. Downloads are limited to public-domain films. */

const offline = { items: [], folder: '', because: new Map() };

const dlFor = (id) => offline.items.find((x) => x.id === id);
const dlPct = (x) => (x.total ? Math.min(100, Math.round((x.received / x.total) * 100)) : 0);
const mb = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${Math.round(bytes / 1e6)} MB`);

/* ------------------------------------------------------------ buttons */

function downloadButtonHtml(item) {
  if (!item?.streamUrl) return '';
  return `<span class="dl-slot" data-id="${esc(item.id)}">${downloadButtonInner(item)}</span>`;
}

function downloadButtonInner(item) {
  const d = dlFor(item.id);
  if (d?.status === 'done') return `<span class="btn ghost dl-done" title="Plays without internet">${icon('check', 14)} Downloaded</span>`;
  if (d?.status === 'downloading') return `<button class="btn ghost" data-act="dl-pause" data-id="${esc(item.id)}">${icon('download', 14)} ${dlPct(d)}% · Pause</button>`;
  if (d?.status === 'queued') return `<button class="btn ghost" data-act="dl-pause" data-id="${esc(item.id)}">${icon('download', 14)} Queued</button>`;
  if (d?.status === 'paused' || d?.status === 'error') return `<button class="btn ghost" data-act="dl-resume" data-id="${esc(item.id)}">${icon('download', 14)} Resume download</button>`;
  return `<button class="btn ghost" data-act="dl-add" data-id="${esc(item.id)}">${icon('download', 14)} Download</button>`;
}

function addDownload(id) {
  const item = findItem(id);
  if (!item?.streamUrl) return toast('Only public-domain films can be downloaded', 'bad');
  api.downloads.add({ id: item.id, title: item.title, url: item.streamUrl, poster: item.poster }).then((r) => {
    if (r?.ok) toast(`Downloading ${item.title}`);
    else toast(r?.error || 'Could not start the download', 'bad');
  });
}

/* ------------------------------------------------------------ page */

function dlStatusText(x) {
  const pct = dlPct(x);
  return {
    queued: 'Waiting…',
    downloading: `${pct}% · ${mb(x.received)}${x.total ? ` of ${mb(x.total)}` : ''}${x.speed ? ` · ${mb(x.speed)}/s` : ''}`,
    paused: `Paused · ${pct}%`,
    error: `Failed · ${x.error || 'try again'}`,
    done: `Ready offline${x.total ? ` · ${mb(x.total)}` : ''}`
  }[x.status] || '';
}

function downloadRowHtml(x) {
  const pct = dlPct(x);
  const status = dlStatusText(x);
  const actions = x.status === 'done'
    ? `<button class="btn primary" data-act="dl-play" data-id="${esc(x.id)}">${icon('play', 13)} Play</button>`
    : x.status === 'downloading' || x.status === 'queued'
      ? `<button class="btn ghost" data-act="dl-pause" data-id="${esc(x.id)}">Pause</button>`
      : `<button class="btn ghost" data-act="dl-resume" data-id="${esc(x.id)}">Resume</button>`;
  return `<div class="dl-row" data-dl="${esc(x.id)}" data-status="${esc(x.status)}">
    <div class="dl-art">${x.poster ? `<img src="${esc(x.poster)}" alt="" loading="lazy">` : ''}</div>
    <div class="dl-copy"><strong>${esc(x.title)}</strong><span>${esc(status)}</span>
      ${x.status !== 'done' ? `<div class="dl-bar"><i style="width:${pct}%"></i></div>` : ''}</div>
    <div class="dl-actions">${actions}
      <button class="icon-btn" data-act="dl-remove" data-id="${esc(x.id)}" title="Delete download" aria-label="Delete download">${icon('trash', 15)}</button></div>
  </div>`;
}

function viewDownloads() {
  return `<div class="page">
    <div class="page-head">
      <div><h1 class="page-title">Downloads</h1>
        <p class="page-sub">Films saved here play without an internet connection.</p></div>
      <button class="btn ghost" data-act="dl-open-folder">${icon('folder', 14)} Open folder</button>
    </div>
    <div class="dl-list" id="dl-list">${offline.items.length ? offline.items.map(downloadRowHtml).join('') :
      `<div class="dl-empty">${icon('download', 22)}<strong>Nothing downloaded yet</strong><span>Press Download on a public-domain film to keep it for offline viewing.</span></div>`}</div>
  </div>`;
}

function paintDownloads() {
  if (ui.view === 'downloads' && !ui.query.trim()) {
    const list = document.getElementById('dl-list');
    const ids = offline.items.map((x) => x.id).join('|');
    if (list && list.dataset.ids === ids) {
      // Update rows in place so progress animates instead of re-rendering the page.
      for (const x of offline.items) {
        const row = list.querySelector(`[data-dl="${CSS.escape(x.id)}"]`);
        if (!row) continue;
        if (row.dataset.status !== x.status) { row.outerHTML = downloadRowHtml(x); continue; }
        row.querySelector('.dl-copy span').textContent = dlStatusText(x);
        const bar = row.querySelector('.dl-bar i');
        if (bar) bar.style.width = `${dlPct(x)}%`;
      }
      hydrateIcons(list);
    } else {
      render();
      const fresh = document.getElementById('dl-list');
      if (fresh) fresh.dataset.ids = ids;
    }
  }
  // Keep an open detail page's Download button current.
  document.querySelectorAll('#detail .dl-slot').forEach((slot) => {
    const item = findItem(slot.dataset.id);
    if (item) slot.innerHTML = downloadButtonInner(item);
  });
}

/* --------------------------------------------------- Because you watched */

function becauseSeeds() {
  const seeds = [];
  const seen = new Set();
  for (const x of onlineRecent()) {
    const id = x.imdb_id || x.tmdb_id || x.id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    seeds.push({ id, type: x.type === 'tv' ? 'tv' : 'movie', title: x.title });
  }
  for (const item of historyItems()) {
    if (!item.tmdbId) continue;
    const id = String(item.tmdbId);
    if (seen.has(id)) continue;
    seen.add(id);
    seeds.push({ id, type: item.media === 'tv' ? 'tv' : 'movie', title: item.title });
  }
  return seeds;
}

async function becauseRow(seed) {
  if (!offline.because.has(seed.id)) {
    offline.because.set(seed.id, api.online(`/ai/similar/${seed.type}/${encodeURIComponent(seed.id)}`)
      .then((r) => (r.status === 200 ? (r.body.results || []) : []))
      .catch(() => []));
  }
  const results = await offline.because.get(seed.id);
  return results.filter((x) => (x.imdb_id || x.tmdb_id) && x.poster && x.adult !== true).slice(0, 18);
}

async function injectBecause() {
  const count = Math.max(0, Math.min(3, Number(state.prefs.homeBecause ?? 2)));
  if (!count || kidMode()) return;
  const seeds = becauseSeeds().slice(0, count);
  for (const seed of seeds) {
    const items = await becauseRow(seed);
    const page = document.querySelector('#view .page');
    if (ui.view !== 'home' || ui.query.trim() || !page || !items.length) return;
    if (page.querySelector(`.because-rail[data-seed="${CSS.escape(seed.id)}"]`)) continue;
    const section = document.createElement('section');
    section.className = 'online-rail because-rail';
    section.dataset.seed = seed.id;
    section.innerHTML = `<div class="section-head"><h2><span class="because-label">Because you watched</span> ${esc(seed.title)}</h2></div>
      <div class="online-cards">${items.map((x, i) => {
        const poster = String(x.poster).replace('/t/p/original/', '/t/p/w342/');
        const title = x.title || x.name;
        return `<button class="online-card" data-act="online-player" data-id="${esc(x.imdb_id || x.tmdb_id)}" data-type="${seed.type}" style="--i:${i}">
          <span class="oc-art"><img src="${esc(poster)}" alt="" loading="lazy"><span class="oc-play">${icon('play', 16)}</span></span>
          <strong>${esc(title)}</strong><small>${esc(x.year || x.first_air_year || '')}</small></button>`;
      }).join('')}</div>`;
    const anchors = page.querySelectorAll('.online-rail');
    const after = anchors[anchors.length - 1] || page.querySelector('.home-shortcuts');
    if (after?.nextSibling) page.insertBefore(section, after.nextSibling);
    else page.append(section);
  }
}

/* -------------------------------------------------------- preferences */

const LANG_OPTIONS = { en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', nl: 'Dutch',
  ar: 'Arabic', tr: 'Turkish', ru: 'Russian', ja: 'Japanese', ko: 'Korean', zh: 'Chinese', hi: 'Hindi', none: 'Off' };

function switchRow(label, description, key, fallback) {
  const on = state.prefs[key] ?? fallback;
  return `<div class="set-row"><div class="set-copy"><strong>${esc(label)}</strong><span>${esc(description)}</span></div>
    <button class="switch ${on ? 'on' : ''}" data-act="pref-switch" data-key="${esc(key)}" data-fallback="${fallback ? 1 : 0}" role="switch" aria-checked="${Boolean(on)}" aria-label="${esc(label)}"></button></div>`;
}

function aiKeyRow(provider, label, description, saved, placeholder) {
  return `<div class="set-row"><div class="set-copy"><strong>${esc(label)}</strong><span>${esc(description)}</span></div>
    <form class="ai-key" data-ai-key="${provider}"><input type="password" autocomplete="off" spellcheck="false" placeholder="${saved ? 'Key saved' : placeholder}" aria-label="${esc(label)}" />
    <button class="btn ghost" type="submit">${saved ? 'Replace' : 'Save'}</button>${saved ? `<button class="btn ghost" type="button" data-act="ai-key-clear" data-provider="${provider}">Remove</button>` : ''}</form></div>`;
}

function preferencesHtml() {
  const p = state.prefs;
  const withDefault = (key, value) => { if (p[key] === undefined) p[key] = value; };
  withDefault('downloadConcurrency', 2);
  withDefault('onlineProvider', 'cinesrc');
  withDefault('onlineLang', 'en');
  withDefault('homeBecause', 2);
  return `<section class="set-section prefs-extra">
    <h2>Preferences</h2>
    <p class="set-sub">Tune downloads, online playback and your Home screen.</p>
    <h3 class="set-h3">Downloads</h3>
    <div class="set-row"><div class="set-copy"><strong>Save downloads to</strong><span title="${esc(offline.folder)}">${esc(offline.folder || 'Videos\\Nebula')}</span></div>
      <button class="btn ghost" data-act="dl-pick-folder">Change</button></div>
    ${preferenceRow('Downloads at once', 'How many films download at the same time.', 'downloadConcurrency', { 1: 'One', 2: 'Two', 3: 'Three' })}
    ${switchRow('Delete after watching', 'Remove a downloaded film once you finish it.', 'downloadAutoDelete', false)}
    <h3 class="set-h3">Watch online</h3>
    ${preferenceRow('Default source', 'Where the online player starts.', 'onlineProvider', { cinesrc: 'CineSrc' })}
    ${preferenceRow('Subtitle language', 'Preferred language when a title has subtitles.', 'onlineLang', LANG_OPTIONS)}
    ${switchRow('Auto-play next episode', 'Roll straight into the next episode of a series.', 'onlineAutonext', true)}
    <h3 class="set-h3">Home</h3>
    ${preferenceRow('Because you watched rows', 'Recommendations based on what you watched.', 'homeBecause', { 0: 'Off', 1: 'One row', 2: 'Two rows', 3: 'Three rows' })}
    ${switchRow('Open in Watch', 'Start Nebula on the watch screen instead of your library.', 'startInWatch', true)}
    ${switchRow('Continue watching online', 'Show titles you started in the online player.', 'homeOnlineRail', true)}
    <h3 class="set-h3">AI</h3>
    ${aiKeyRow('groq', 'Groq API key', 'Optional. Fast AI picks for mood search and More like this. Get a free key at console.groq.com. The key stays on this computer.', p.groqKey, 'gsk_…')}
    ${aiKeyRow('anthropic', 'Claude API key', 'Optional. Used instead of Groq when both are set. Without a key, Nebula matches plots and moods on this computer.', p.anthropicKey, 'sk-ant-…')}
  </section>`;
}

function injectPreferences() {
  const settings = document.querySelector('#view .settings');
  if (!settings || settings.querySelector('.prefs-extra')) return;
  const sections = [...settings.querySelectorAll('.set-section')];
  const data = sections.find((s) => s.querySelector('h2')?.textContent.trim() === 'Data') || sections[sections.length - 1];
  data.insertAdjacentHTML('beforebegin', preferencesHtml());
  hydrateIcons(settings);
}

// Online preference changes override what the player remembered.
function markOnlinePrefs() {
  state.prefs.onlinePrefsAt = Date.now();
  persist();
}
document.addEventListener('change', (event) => {
  const key = event.target.dataset?.preference;
  if (key === 'onlineProvider' || key === 'onlineLang') markOnlinePrefs();
  if (key === 'homeBecause') offline.because.clear();
});

/* -------------------------------------------------------------- hooks */

const renderBeforeOffline = render;
render = function renderWithOffline() {
  renderBeforeOffline();
  if (ui.view === 'settings' && !ui.query.trim()) injectPreferences();
  if (ui.view === 'home' && !ui.query.trim()) {
    if (state.prefs.homeOnlineRail === false) document.querySelector('#view .online-rail:not(.because-rail)')?.remove();
    injectBecause();
  }
  if (ui.view === 'downloads') {
    const list = document.getElementById('dl-list');
    if (list) list.dataset.ids = offline.items.map((x) => x.id).join('|');
  }
};

const handleActionBeforeOffline = handleAction;
handleAction = function handleActionWithOffline(el) {
  const d = el.dataset || {};
  switch (d.act) {
    case 'dl-add':
      return addDownload(d.id);
    case 'dl-pause':
      return api.downloads.pause(d.id);
    case 'dl-resume':
      return api.downloads.resume(d.id);
    case 'dl-remove': {
      const x = dlFor(d.id);
      if (x && confirm(`Delete “${x.title}” from this computer?`)) api.downloads.remove(d.id);
      return undefined;
    }
    case 'dl-play': {
      const x = dlFor(d.id);
      if (x?.file) openPlayer(findItem(x.id) || { id: `file:${x.file}`, source: 'local', media: 'local', title: x.title, path: x.file, genres: [], cast: [] }, x.file);
      return undefined;
    }
    case 'play-free': {
      // A downloaded film plays from disk, so it works offline.
      const x = dlFor(d.id);
      const item = findItem(d.id);
      if (x?.status === 'done' && x.file && item) return openPlayer(item, x.file);
      return handleActionBeforeOffline(el);
    }
    case 'dl-open-folder':
      return api.downloads.openFolder();
    case 'dl-pick-folder':
      return api.downloads.pickFolder().then((dir) => {
        if (!dir) return;
        state.prefs.downloadDir = dir;
        offline.folder = dir;
        persist();
        render();
        toast('New downloads will be saved there');
      });
    case 'ai-key-clear': {
      const groq = d.provider === 'groq';
      state.prefs = { ...state.prefs, [groq ? 'groqKey' : 'anthropicKey']: '' };
      persist();
      render();
      return toast(groq ? 'Groq key removed' : 'Claude key removed');
    }
    case 'pref-switch': {
      const key = d.key;
      const current = state.prefs[key] ?? d.fallback === '1';
      state.prefs = { ...state.prefs, [key]: !current };
      if (key === 'onlineAutonext') state.prefs.onlinePrefsAt = Date.now();
      persist();
      return render();
    }
    default:
      return handleActionBeforeOffline(el);
  }
};

const commandListBeforeOffline = commandList;
commandList = function commandListWithOffline() {
  return [...commandListBeforeOffline(), { label: 'Downloads', icon: 'download', act: 'view', view: 'downloads' }, { label: 'Free films', icon: 'play', act: 'view', view: 'free' }];
};

// Finished a downloaded film: delete it if the preference says so.
document.addEventListener('ended', (event) => {
  if (!event.target.matches?.('#player video') || !player.filePath) return;
  api.downloads.watched(player.filePath).then((deleted) => { if (deleted) toast('Downloaded film removed after watching'); });
}, true);

api.downloads.onChange((list) => {
  const before = new Map(offline.items.map((x) => [x.id, x.status]));
  offline.items = list;
  for (const x of list) if (x.status === 'done' && before.get(x.id) && before.get(x.id) !== 'done') toast(`${x.title} is ready offline`);
  paintDownloads();
});
api.downloads.list().then(({ items, folder }) => {
  offline.items = items;
  offline.folder = folder;
  if (state && ui.view === 'downloads') render();
});

/* ------------------------------------------- franchise row on detail pages */
const detailObserver = new MutationObserver(() => {
  const slot = document.querySelector('#detail .detail-franchise[data-franchise]:empty');
  const id = slot?.dataset.franchise;
  if (!slot || !id || slot.dataset.loading) return;
  slot.dataset.loading = '1';
  api.online(`/ai/franchise/movie/${encodeURIComponent(id)}`).then((r) => {
    const parts = r.status === 200 ? r.body.results || [] : [];
    if (parts.length < 2 || !slot.isConnected) return;
    slot.innerHTML = `<h3>${esc(r.body.key ? `The ${r.body.key} collection` : 'In this series')}</h3><div class="online-cards">${parts.map((x, i) => {
      const poster = String(x.poster || '').replace('/t/p/original/', '/t/p/w342/');
      const current = String(x.tmdb_id) === String(id);
      return `<button class="online-card ${current ? 'current' : ''}" data-act="online-player" data-id="${esc(x.imdb_id || x.tmdb_id)}" data-type="movie" style="--i:${i}">
        <span class="oc-art">${poster ? `<img src="${esc(poster)}" alt="" loading="lazy">` : ''}<span class="oc-play">${icon('play', 14)}</span></span>
        <strong>${esc(x.title)}</strong><small>${esc(x.year || '')}${current ? ' · This film' : ''}</small></button>`;
    }).join('')}</div>`;
  }).catch(() => {});
});
detailObserver.observe(document.getElementById('detail'), { childList: true, subtree: true });

document.addEventListener('submit', (event) => {
  if (!event.target.matches?.('[data-ai-key]')) return;
  event.preventDefault();
  const groq = event.target.dataset.aiKey === 'groq';
  const key = event.target.querySelector('input').value.trim();
  if (groq && !/^gsk_[A-Za-z0-9]{20,}$/.test(key)) return toast('That does not look like a Groq API key (it starts with gsk_)', 'bad');
  if (!groq && !/^sk-ant-[\w-]{20,}$/.test(key)) return toast('That does not look like an Anthropic API key', 'bad');
  state.prefs = { ...state.prefs, [groq ? 'groqKey' : 'anthropicKey']: key };
  persist();
  render();
  toast(groq ? 'Groq is on for AI search and recommendations' : 'Claude is on for recommendations and search');
});
