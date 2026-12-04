'use strict';

/* Nebula online player: VidSrc / 2Embed iframe wrapper with subtitle panel,
 * postMessage playback controls, resume, autonext, episode picker and
 * provider / mirror switching. */

(() => {
  const C = window.PlayerCore;
  const $ = (id) => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const profile = (query.get('profile') || '').replace(/[^\w-]/g, '').slice(0, 40);

  /* ------------------------------------------------------------ storage */

  // Spec keys (vidsrc.sub.dsLang, progress_{id}, …). A Nebula profile gets its own namespace.
  const ns = (key) => (profile ? `p.${profile}.${key}` : key);
  const store = {
    get(key, fallback = '') {
      try {
        const value = localStorage.getItem(ns(key));
        return value === null ? fallback : value;
      } catch { return fallback; }
    },
    set(key, value) {
      const text = String(value ?? '');
      try {
        if (text === '') localStorage.removeItem(ns(key));
        else localStorage.setItem(ns(key), text);
      } catch { /* storage full or blocked */ }
      if (parent !== window) parent.postMessage({ type: 'online-save', key, value: text }, '*');
    },
    json(key, fallback) {
      try { return JSON.parse(store.get(key, '')) ?? fallback; } catch { return fallback; }
    }
  };

  /* ------------------------------------------------------------- toasts */

  /** Small interface sounds. Nebula plays them (and honours its sound setting). */
  function sfx(name) {
    if (window.parent !== window) window.parent.postMessage({ type: 'online-sfx', name }, '*');
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('.tabs button, .chips button, .mode-chips button, .icon-round, .btn, .ctl, .chip')) sfx('tick');
  }, true);
  let hoverCard = null;
  document.addEventListener('pointerover', (e) => {
    const card = e.target.closest?.('.card:not(.skel), .ep-card');
    if (card && card !== hoverCard) { hoverCard = card; sfx('hover'); }
    else if (!card) hoverCard = null;
  }, { passive: true });

  function toast(message, kind = 'info', actions = [], ms = 5200) {
    const node = document.createElement('div');
    node.className = `toast ${kind}`;
    const text = document.createElement('span');
    text.textContent = message;
    node.append(text);
    for (const { label, run } of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = () => { dismiss(); run(); };
      node.append(button);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'x';
    close.setAttribute('aria-label', 'Dismiss');
    close.textContent = '×';
    close.onclick = () => dismiss();
    node.append(close);
    $('toasts').append(node);
    requestAnimationFrame(() => node.classList.add('in'));
    let timer = setTimeout(dismiss, actions.length ? ms * 2 : ms);
    function dismiss() {
      clearTimeout(timer);
      node.classList.remove('in');
      node.classList.add('out');
      setTimeout(() => node.remove(), 320);
    }
    node.onmouseenter = () => clearTimeout(timer);
    node.onmouseleave = () => { timer = setTimeout(dismiss, 2400); };
    return dismiss;
  }

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const img = (url, size = 'w342') => (url ? String(url).replace('/t/p/original/', `/t/p/${size}/`) : '');

  async function api(path) {
    const response = await fetch(path, { headers: { accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || `Request failed (${response.status})`), { status: response.status });
    return data;
  }

  /* -------------------------------------------------------------- state */

  const config = { vidsrc: { enabled: query.get('vidsrc') !== '0', host: 'https://vidsrc.sh', mirrors: ['https://vidsrc.sh'], defaults: {} } };
  const S = {
    tab: 'home',
    overviewItem: null,
    overviewSerial: 0,
    window: 'week',
    page: 1,
    pages: 1,
    q: '',
    items: [],
    heroItems: [],
    heroIndex: 0,
    heroTimer: 0,
    catalogSerial: 0,
    // current title
    type: 'movie',
    id: '',
    season: null,
    episode: null,
    whole: false,
    info: null,
    seasonCache: new Map(),
    // player
    serial: 0,
    origin: '',
    ready: false,
    playing: false,
    muted: false,
    progress: 0,
    duration: 0,
    pendingSeek: null,
    loadTimer: 0,
    upnextTimer: 0,
    initialStart: Math.max(0, Number(query.get('startAt')) || 0)
  };

  /* ===================================================== subtitle panel */

  const langName = (code) => (C.LANGUAGES.find(([c]) => c === code) || [code, code.toUpperCase()])[1];

  function langsState() {
    const saved = store.get(C.KEYS.dsLang, query.get('ds_lang') || config.vidsrc.defaults.ds_lang || 'en');
    if (saved === 'auto') return '';
    const norm = C.normalizeLangs(saved);
    return norm === null ? 'en' : norm;
  }

  function renderLangs() {
    const value = langsState();
    const none = value === 'none';
    const codes = none || !value ? [] : value.split(',');
    $('langNone').checked = none;
    $('langList').classList.toggle('off', none);
    $('langList').innerHTML = codes.length
      ? codes.map((code, i) => `<li data-code="${esc(code)}" style="--i:${i}">
          <span class="rank">${i + 1}</span><span class="nm">${esc(langName(code))}</span><code>${esc(code)}</code>
          <button type="button" data-move="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" data-move="1" aria-label="Move down" ${i === codes.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" data-remove aria-label="Remove">×</button></li>`).join('')
      : `<li class="empty">${none ? 'Subtitles off by default.' : 'No default language. The player decides.'}</li>`;
    const select = $('langAdd');
    select.innerHTML = C.LANGUAGES.filter(([c]) => !codes.includes(c))
      .map(([c, n]) => `<option value="${c}">${esc(n)} (${c})</option>`).join('');
    const full = codes.length >= 3 || none;
    select.disabled = full;
    $('langAddBtn').disabled = full;
  }

  function setLangs(codes) {
    const value = codes === 'none' ? 'none' : C.normalizeLangs(codes);
    if (value === null) return toast('Use up to 3 language codes.', 'bad');
    store.set(C.KEYS.dsLang, value || 'auto'); // 'auto' = no preference, the player decides
    renderLangs();
  }

  $('langList').addEventListener('click', (event) => {
    const li = event.target.closest('li[data-code]');
    if (!li) return;
    const codes = langsState().split(',').filter(Boolean);
    const i = codes.indexOf(li.dataset.code);
    if (event.target.matches('[data-remove]')) codes.splice(i, 1);
    else if (event.target.dataset.move) {
      const j = i + Number(event.target.dataset.move);
      [codes[i], codes[j]] = [codes[j], codes[i]];
    } else return;
    setLangs(codes);
  });
  $('langAddBtn').onclick = () => {
    const current = langsState();
    const codes = current && current !== 'none' ? current.split(',') : [];
    if (codes.length >= 3) return toast('The priority list holds 3 languages.', 'warn');
    codes.push($('langAdd').value);
    setLangs(codes);
  };
  $('langNone').onchange = () => {
    if ($('langNone').checked) setLangs('none');
    else setLangs(query.get('ds_lang') || 'en');
  };

  function renderCustomSub() {
    $('subUrl').value = store.get(C.KEYS.subUrl);
    $('subLabel').value = store.get(C.KEYS.subLabel);
    $('subLang').value = store.get(C.KEYS.subLang);
  }

  /** Browser-side CORS pre-check. Resolves { ok, reason }. */
  async function precheckSubtitle(url) {
    const attempt = async (method) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(url, { method, mode: 'cors', credentials: 'omit', cache: 'no-store', signal: controller.signal });
        if (!response.ok) return { ok: false, reason: `The subtitle host answered HTTP ${response.status}.` };
        if (method === 'GET') {
          const text = (await response.text()).slice(0, 2000);
          if (!/WEBVTT|-->/.test(text)) return { ok: false, soft: true, reason: 'The file does not look like WebVTT or SRT.' };
        }
        return { ok: true };
      } finally {
        clearTimeout(timer);
      }
    };
    try {
      return await attempt('GET');
    } catch (error) {
      if (error.name === 'AbortError') return { ok: false, reason: 'The subtitle host did not answer within 8 seconds.' };
      return { ok: false, cors: true, reason: 'Your browser could not read the file. The host probably does not send Access-Control-Allow-Origin.' };
    }
  }

  async function loadCustomSubtitle(force = false) {
    const check = C.validateSubUrl($('subUrl').value);
    if (!check.ok) {
      $('subUrl').classList.add('invalid');
      return toast(check.error, 'bad');
    }
    $('subUrl').classList.remove('invalid');
    const lang = $('subLang').value.trim().toLowerCase();
    if (lang && !/^[a-z]{2,3}$/.test(lang)) return toast('Subtitle language must be a 2 or 3 letter code, for example en.', 'bad');
    if (check.url && !force) {
      $('subLoad').classList.add('busy');
      const result = await precheckSubtitle(check.url);
      $('subLoad').classList.remove('busy');
      if (!result.ok) {
        return toast(result.reason, result.soft ? 'warn' : 'bad', [{ label: 'Load anyway', run: () => loadCustomSubtitle(true) }]);
      }
    }
    if (check.warning) toast(check.warning, 'warn');
    store.set(C.KEYS.subUrl, check.url);
    store.set(C.KEYS.subLabel, $('subLabel').value.trim());
    store.set(C.KEYS.subLang, lang);
    if (check.url) toast(`Subtitle “${$('subLabel').value.trim() || 'Custom subtitle'}” saved.`, 'good');
    rebuild('subtitles');
  }

  $('subForm').onsubmit = (event) => { event.preventDefault(); loadCustomSubtitle(); };
  $('subClear').onclick = () => {
    for (const key of [C.KEYS.subUrl, C.KEYS.subLabel, C.KEYS.subLang]) store.set(key, '');
    renderCustomSub();
    toast('Custom subtitle removed.');
    rebuild('subtitles');
  };
  $('applySubs').onclick = () => rebuild('subtitles');

  /* ====================================================== catalog browse */

  // Every card registers its item here; clicks look it up by data-k.
  const registry = new Map();
  let regSeq = 0;
  const titleOf = (x) => x.title || x.name || x.show_title || 'Untitled';
  const yearOf = (x) => x.year || x.first_air_year || String(x.release_date || x.first_air_date || '').slice(0, 4);
  const mediaOf = (x) => (x.media === 'tv' || x.type === 'tv' || x.type === 'episode' || (!x.title && (x.name || x.show_title)) ? 'tv' : 'movie');

  function releaseLabel(date) {
    const d = new Date(`${date}T12:00:00`);
    return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* One title, one card: lists never show the same film twice. */
  const itemKey = (x) => `${mediaOf(x)}:${x.tmdb_id || x.imdb_id || x.id || `${titleOf(x).toLowerCase()}|${yearOf(x)}`}`;
  function unique(list, seen = new Set()) {
    const out = [];
    for (const x of list || []) {
      if (!x) continue;
      const k = itemKey(x);
      const alt = `${mediaOf(x)}:${titleOf(x).toLowerCase()}|${yearOf(x)}`;
      // A series and a film with the same name look like the same card twice.
      const name = `name:${titleOf(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
      if (seen.has(k) || seen.has(alt) || seen.has(name)) continue;
      seen.add(k);
      seen.add(alt);
      seen.add(name);
      out.push(x);
    }
    return out;
  }

  /* Kids profiles get their own catalogue: family, animation and kids titles
   * only, never horror, thrillers, crime or war. Titles without genres are
   * left out rather than guessed. */
  const KIDS = query.get('kids') === '1';
  // Must be tagged Family or Kids (Animation alone also covers adult cartoons).
  const KIDS_YES = /family|kids/i;
  const KIDS_NO = /horror|thriller|crime|\bwar\b|reality|talk|news|soap/i;
  function kidsSafe(x) {
    const genres = (x?.genres || []).map((g) => (typeof g === 'string' ? g : g?.name || '')).join(', ');
    return Boolean(genres) && KIDS_YES.test(genres) && !KIDS_NO.test(genres);
  }
  const forProfile = (list) => (KIDS ? (list || []).filter(kidsSafe) : list || []);

  /* Titles saved in Nebula's old list move into My list once (looked up for titles and posters). */
  async function mergeOldList(entries) {
    const todo = entries.filter((e) => e && /^(movie|tv)$/.test(e.media) && /^\d+$/.test(String(e.id)))
      .filter((e) => !myList().some((y) => sameTitle(y, { media: e.media, tmdb_id: String(e.id) }))).slice(0, 200);
    const found = [];
    for (let i = 0; i < todo.length; i += 6) {
      const batch = await Promise.all(todo.slice(i, i + 6).map((e) => api(`/catalog/meta/${e.media}/${e.id}`)
        .then((m) => (m && m.title ? { ...m, media: e.media, tmdb_id: m.tmdb_id || String(e.id) } : null)).catch(() => null)));
      found.push(...batch.filter(Boolean));
    }
    if (!found.length) return;
    const add = found.map((x) => ({ id: x.imdb_id || String(x.tmdb_id), media: x.media, type: x.media, imdb_id: x.imdb_id || null, tmdb_id: x.tmdb_id || null,
      title: titleOf(x), poster: x.poster || null, backdrops: x.backdrops?.slice(0, 1) || [], year: yearOf(x), genres: x.genres || [], at: Date.now() }));
    store.set('vidsrc.list', JSON.stringify([...myList(), ...add].slice(0, 300)));
    if (S.tab === 'continue') loadCatalog(1);
  }

  /* My list: titles saved from a title page or the billboard. */
  const myList = () => store.json('vidsrc.list', []);
  // The same title can arrive with an IMDb ID, a TMDB ID or both.
  const idsOf = (x) => [x?.imdb_id, x?.tmdb_id && String(x.tmdb_id), x?.id && String(x.id)].filter(Boolean);
  const sameTitle = (a, b) => mediaOf(a) === mediaOf(b) && idsOf(a).some((id) => idsOf(b).includes(id));
  const inMyList = (x) => myList().some((y) => sameTitle(y, x));
  function toggleMyList(x) {
    if (!x) return false;
    const list = myList().filter((y) => !sameTitle(y, x));
    const adding = list.length === myList().length;
    if (adding) {
      list.unshift({
        id: x.imdb_id || String(x.tmdb_id || x.id), media: mediaOf(x), type: mediaOf(x), imdb_id: x.imdb_id || null, tmdb_id: x.tmdb_id || null,
        title: titleOf(x), poster: x.poster || null, backdrops: x.backdrops?.slice(0, 1) || [], year: yearOf(x), genres: x.genres || [], at: Date.now()
      });
    }
    store.set('vidsrc.list', JSON.stringify(list.slice(0, 300)));
    sfx(adding ? 'select' : 'tick');
    toast(adding ? `Added ${titleOf(x)} to My list` : `Removed ${titleOf(x)} from My list`);
    paintListButtons();
    return adding;
  }
  const LIST_ICON = (on) => on ? '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>';
  function paintListButtons() {
    const set = (btn, item) => {
      if (!btn) return;
      const on = Boolean(item) && inMyList(item);
      btn.classList.toggle('on', on);
      btn.innerHTML = `${LIST_ICON(on)}${on ? 'In My list' : 'My list'}`;
      btn.setAttribute('aria-pressed', String(on));
    };
    set($('ovList'), S.overviewItem);
    set($('heroList'), S.heroItems?.[S.heroIndex]);
  }

  function cardHtml(item, i = 0, { wide = false } = {}) {
    const k = `k${++regSeq}`;
    registry.set(k, item);
    const art = wide ? img(item.backdrops?.[0] || item.still || item.poster, 'w780') : img(item.poster);
    const title = titleOf(item);
    const sub = item.soon && item.release_date ? `Out ${releaseLabel(item.release_date)}`
      : item.season ? `S${item.season} · E${item.episode}` : [yearOf(item), item.why].filter(Boolean).join(' · ');
    const pct = item.progress && item.duration ? Math.min(100, (item.progress / item.duration) * 100) : 0;
    return `<button class="card ${wide ? 'wide' : ''}" type="button" data-k="${k}" style="--i:${i % 20}">
      <div class="art">${art ? `<img loading="lazy" decoding="async" src="${esc(art)}" alt="">` : `<span class="ph">${esc(title.slice(0, 1))}</span>`}
        ${item.current ? '<span class="q">Now</span>' : item.quality ? `<span class="q">${esc(item.quality)}</span>` : ''}
        <span class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        ${pct ? `<span class="bar"><i style="width:${pct}%"></i></span>` : ''}
      </div>
      <strong>${esc(title)}</strong><small>${esc(sub || '')}</small>
    </button>`;
  }

  /** Continue watching: a landscape still with the progress and what is left. */
  function cwHtml(item, i = 0) {
    const k = `k${++regSeq}`;
    registry.set(k, item);
    const title = titleOf(item);
    const wide = item.backdrop || item.backdrops?.[0] || item.still;
    const pct = item.progress && item.duration ? Math.min(100, (item.progress / item.duration) * 100) : 0;
    const left = item.progress && item.duration ? Math.max(0, Math.round((item.duration - item.progress) / 60)) : 0;
    const sub = [item.season ? `S${item.season} · E${item.episode}` : '', left ? `${left} min left` : ''].filter(Boolean).join('  ·  ');
    // No wide picture saved yet (entries from older versions): fetch it once.
    if (!wide && (item.imdb_id || item.tmdb_id || item.id)) fillCwArt(k, item);
    return `<button class="card cw" type="button" data-k="${k}" data-play="1" style="--i:${i % 20}">
      <div class="art">${wide ? `<img loading="lazy" decoding="async" src="${esc(img(wide, 'w780'))}" alt="">`
        : item.poster ? `<img class="cw-blur" src="${esc(img(item.poster))}" alt="">` : `<span class="ph">${esc(title.slice(0, 1))}</span>`}
        <span class="cw-resume"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>Resume</span>
        <span class="cw-shade"></span>
        <span class="cw-copy"><strong>${esc(title)}</strong><small>${esc(sub || 'Continue')}</small></span>
        <span class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        ${pct ? `<span class="bar"><i style="width:${pct}%"></i></span>` : ''}
      </div>
    </button>`;
  }

  // Older entries have no landscape picture: fetch it once and update the card.
  const cwArt = new Map();
  function fillCwArt(k, item) {
    const id = item.imdb_id || item.tmdb_id || item.id;
    if (cwArt.has(id)) return;
    cwArt.set(id, true);
    api(`/catalog/meta/${mediaOf(item)}/${encodeURIComponent(id)}`).then((meta) => {
      const art = meta?.backdrops?.[0];
      if (!art) return;
      // Remember it, so the card has its picture straight away next time.
      const list = store.json(C.KEYS.recent, []);
      const entry = list.find((x) => x.id === item.id && x.type === item.type);
      if (entry && !entry.backdrop) {
        entry.backdrop = art;
        store.set(C.KEYS.recent, JSON.stringify(list));
      }
      const card = document.querySelector(`.card.cw[data-k="${k}"] .art`);
      if (!card) return;
      const pic = new Image();
      pic.alt = '';
      pic.className = 'cw-wide';
      pic.onload = () => {
        card.querySelectorAll('img').forEach((i) => i.remove());
        card.prepend(pic);
      };
      pic.src = img(art, 'w780');
    }).catch(() => {});
  }

  const CHEVRON = (d) => `<svg viewBox="0 0 24 24"><path d="${d === 'next' ? 'm9 6 6 6-6 6' : 'm15 6-6 6 6 6'}" /></svg>`;

  function railHtml(title, items, { id = '', note = '', wide = false, cw = false } = {}) {
    if (!items.length) return '';
    return `<section class="rail-block ${cw ? 'cw-block' : ''}" ${id ? `id="${id}"` : ''}>
      <div class="rail-head"><h2>${esc(title)}</h2>${note ? `<small>${esc(note)}</small>` : ''}</div>
      <div class="rail-wrap">
        <button class="rail-arrow prev" type="button" aria-label="Scroll left">${CHEVRON('prev')}</button>
        <div class="rail ${cw ? 'cw-rail' : ''}">${unique(items).map((x, i) => (cw ? cwHtml(x, i) : cardHtml(x, i, { wide }))).join('')}</div>
        <button class="rail-arrow next" type="button" aria-label="Scroll right">${CHEVRON('next')}</button>
      </div></section>`;
  }

  /* Shelves further down Home load as they come into view, so the page opens
   * fast and stays smooth however long it gets. */
  const HOME_SHELVES = [
    ['Only on Netflix', 'tv', 'service=netflix'],
    ['Top rated films', 'movie', 'sort=top'],
    ['Disney+ originals', 'tv', 'service=disney'],
    ['Horror nights', 'movie', 'genre=horror'],
    ['Prime Video originals', 'tv', 'service=prime'],
    ['Laugh out loud', 'movie', 'genre=comedy'],
    ['Apple TV+ originals', 'tv', 'service=apple'],
    ['Animated adventures', 'movie', 'genre=animation'],
    ['HBO and Max originals', 'tv', 'service=max'],
    ['Sci-fi worlds', 'movie', 'genre=scifi'],
    ['Top rated series', 'tv', 'sort=top'],
    ['Edge-of-your-seat thrillers', 'movie', 'genre=thriller'],
    ['Crime series', 'tv', 'genre=crime'],
    ['Action and adventure', 'movie', 'genre=action'],
    ['Paramount+ originals', 'tv', 'service=paramount'],
    ['Love stories', 'movie', 'genre=romance'],
    ['Family movie night', 'movie', 'genre=family'],
    ['Mysteries to solve', 'tv', 'genre=mystery'],
    ['Real stories', 'movie', 'genre=documentary'],
    ['Fresh releases', 'movie', 'sort=new']
  ];

  const KIDS_SHELVES = [
    ['Animated adventures', 'movie', 'kids=1&genre=animation'],
    ['Cartoons and kids shows', 'tv', 'kids=1'],
    ['Family movie night', 'movie', 'kids=1&genre=family'],
    ['Disney+ for kids', 'tv', 'kids=1&service=disney'],
    ['Funny films', 'movie', 'kids=1&genre=comedy'],
    ['Magic and fantasy', 'movie', 'kids=1&genre=fantasy'],
    ['Netflix for kids', 'tv', 'kids=1&service=netflix'],
    ['Big adventures', 'movie', 'kids=1&genre=adventure'],
    ['Top rated for kids', 'movie', 'kids=1&sort=top'],
    ['New for kids', 'movie', 'kids=1&sort=new']
  ];
  const shelves = () => (KIDS ? KIDS_SHELVES : HOME_SHELVES);
  let shelfObserver = null;
  function mountShelves(serial) {
    shelfObserver?.disconnect();
    const holder = document.createElement('div');
    holder.className = 'shelves';
    holder.innerHTML = shelves().map(([title, media, q], i) => `<section class="rail-block shelf" data-shelf="${i}">
      <div class="rail-head"><h2>${esc(title)}</h2></div>${skeletons(8)}</section>`).join('');
    $('rails').append(holder);
    shelfObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const block = entry.target;
        shelfObserver.unobserve(block);
        const [title, media, q] = shelves()[Number(block.dataset.shelf)];
        api(`/discover/${media}?${q}`).then((data) => {
          if (serial !== S.catalogSerial || !block.isConnected) return;
          // Rows further down skip titles already shown above.
          const items = unique(forProfile((data.results || []).filter((x) => x.poster)), S.homeSeen).slice(0, 20);
          if (items.length < 5) return block.remove();
          block.outerHTML = railHtml(title, items);
          syncRails($('rails'));
        }).catch(() => block.remove());
      }
    }, { rootMargin: '900px 0px' });
    holder.querySelectorAll('.shelf').forEach((b) => shelfObserver.observe(b));
  }

  function syncRails(root = document) {
    root.querySelectorAll('.rail-wrap').forEach((wrap) => {
      const rail = wrap.querySelector('.rail');
      const block = wrap.closest('.rail-block');
      // The arrows sit beside the row title, clear of the posters.
      const head = block?.querySelector('.rail-head');
      if (head && wrap.querySelector('.rail-arrow')) {
        const nav = document.createElement('span');
        nav.className = 'rail-nav';
        nav.append(...wrap.querySelectorAll('.rail-arrow'));
        nav.querySelectorAll('.rail-arrow').forEach((b) => { b.innerHTML = CHEVRON(b.classList.contains('next') ? 'next' : 'prev'); });
        head.append(nav);
      }
      const update = () => {
        const start = rail.scrollLeft < 8;
        const end = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
        wrap.classList.toggle('at-start', start);
        wrap.classList.toggle('at-end', end);
        block?.classList.toggle('at-start', start);
        block?.classList.toggle('at-end', end);
      };
      if (!rail.dataset.bound) {
        rail.dataset.bound = '1';
        rail.addEventListener('scroll', update, { passive: true });
      }
      update();
    });
  }

  document.addEventListener('click', (event) => {
    const arrow = event.target.closest('.rail-arrow');
    if (arrow) {
      const rail = arrow.closest('.rail-block')?.querySelector('.rail') || arrow.parentElement.querySelector('.rail');
      rail.scrollBy({ left: (arrow.classList.contains('next') ? 1 : -1) * rail.clientWidth * 0.85, behavior: 'smooth' });
      return;
    }
    const card = event.target.closest('.card[data-k]');
    if (card) {
      sfx('select');
      if (card.dataset.play) openItem(registry.get(card.dataset.k));
      else openOverview(registry.get(card.dataset.k));
    }
  });
  document.addEventListener('pointermove', (event) => {
    const card = event.target.closest?.('.card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${((event.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty('--my', `${((event.clientY - r.top) / r.height) * 100}%`);
  }, { passive: true });

  /* Movies and Series: dropdowns for genre, decade, streaming service, rating and order. */
  S.filters = { movie: {}, tv: {} };
  const filtersFor = (tab) => {
    const f = S.filters[tab] || {};
    return Object.fromEntries(Object.entries({ genre: f.genre, decade: f.decade, service: f.service, min: f.min, sort: f.sort || 'popular' }).filter(([, v]) => v));
  };
  const SERVICES = [['', 'Any service'], ['netflix', 'Netflix'], ['disney', 'Disney+'], ['prime', 'Prime Video'], ['apple', 'Apple TV+'], ['max', 'Max'], ['paramount', 'Paramount+']];
  const DECADES = [['', 'Any year'], ['2020', '2020s'], ['2010', '2010s'], ['2000', '2000s'], ['1990', '1990s'], ['1980', '1980s'], ['1970', '1970s'], ['old', 'Before 1970']];
  const SORTS = [['popular', 'Most popular'], ['top', 'Top rated'], ['new', 'Newest'], ['az', 'A to Z']];
  const RATINGS = [['', 'Any rating'], ['6', '6+ stars'], ['7', '7+ stars'], ['8', '8+ stars']];
  async function paintFilters(tab) {
    const box = $('tabGenres');
    box.hidden = !['movie', 'tv'].includes(tab);
    if (box.hidden) return;
    if (!genreList) {
      const data = await api('/discover/genres').catch(() => ({ genres: [], moods: [] }));
      genreList = data.genres || [];
      moodList = data.moods || [];
    }
    if (!serviceLogos) {
      const data = await api('/discover/services').catch(() => ({ services: [] }));
      serviceLogos = Object.fromEntries((data.services || []).map((x) => [x.slug, x.logo]));
    }
    const f = S.filters[tab];
    // A dropdown: a pill showing the choice, opening a styled list (grouped when long).
    const dropdown = (key, label, groups) => {
      const all = groups.flatMap(([, opts]) => opts);
      const current = all.find(([v]) => v === String(f[key] || '')) || all[0];
      const pic = (logo) => (logo ? `<img src="${esc(logo)}" alt="">` : '');
      return `<div class="dd ${f[key] ? 'set' : ''}" data-dd="${key}">
        <button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false"><span class="dd-label">${esc(label)}</span>
          <span class="dd-value">${pic(current[2])}${esc(current[1])}</span><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg></button>
        <div class="dd-menu ${key === 'genre' ? 'wide' : ''}" role="listbox" hidden>${groups.map(([title, opts]) => `${title ? `<p class="dd-group">${esc(title)}</p>` : ''}
          <div class="dd-opts">${opts.map(([v, t, logo]) => `<button type="button" role="option" class="dd-opt ${v === String(f[key] || '') ? 'on' : ''}" data-value="${esc(v)}" aria-selected="${v === String(f[key] || '')}">${pic(logo)}<span>${esc(t)}</span></button>`).join('')}</div>`).join('')}</div>
      </div>`;
    };
    const genres = [[null, [['', 'All genres']]], ['Genres', genreList.filter((g) => g[tab]).map((g) => [g.slug, g.label])], ['Moods and themes', moodList.map((m) => [m.slug, m.label])]];
    const services = [[null, SERVICES.map(([v, t]) => [v, t, serviceLogos[v] || null])]];
    box.innerHTML = dropdown('genre', 'Genre', genres) + dropdown('decade', 'Year', [[null, DECADES]]) + (KIDS ? '' : dropdown('service', 'Service', services)) +
      dropdown('min', 'Rating', [[null, RATINGS]]) + dropdown('sort', 'Sort by', [[null, SORTS]]) +
      (Object.values(f).some(Boolean) ? '<button type="button" class="filter-clear" data-filter-clear>Clear filters</button>' : '');
  }
  let moodList = [];
  let serviceLogos = null;
  const closeMenus = (except) => $('tabGenres').querySelectorAll('.dd').forEach((dd) => {
    if (dd === except) return;
    dd.classList.remove('open');
    dd.querySelector('.dd-menu').hidden = true;
    dd.querySelector('.dd-btn').setAttribute('aria-expanded', 'false');
  });
  $('tabGenres').addEventListener('click', (e) => {
    const btn = e.target.closest('.dd-btn');
    const opt = e.target.closest('.dd-opt');
    if (btn) {
      const dd = btn.closest('.dd');
      const open = !dd.classList.contains('open');
      closeMenus(dd);
      dd.classList.toggle('open', open);
      dd.querySelector('.dd-menu').hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open) dd.querySelector('.dd-opt.on')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (opt) {
      const key = opt.closest('.dd').dataset.dd;
      sfx('tick');
      closeMenus();
      S.filters[S.tab][key] = opt.dataset.value;
      loadCatalog(1);
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#tabGenres .dd')) closeMenus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
  $('tabGenres').addEventListener('click', (e) => {
    if (!e.target.closest('[data-filter-clear]')) return;
    S.filters[S.tab] = {};
    loadCatalog(1);
  });

  // Endless list: after the first "Load more", reaching the bottom loads the next page.
  let moreObserver = null;
  function watchForMore() {
    if (!moreObserver) {
      moreObserver = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting) || !S.autoMore || S.loadingMore || $('more').hidden) return;
        S.loadingMore = true;
        loadCatalog(S.page + 1, true);
      }, { rootMargin: '700px 0px' });
      moreObserver.observe($('more'));
    }
  }

  /* Genre chips under Movies and Series: All, Action, Comedy, Horror, Thriller… */
  let genreList = null;
  async function paintTabGenres(tab) {
    const box = $('tabGenres');
    box.hidden = !['movie', 'tv'].includes(tab);
    if (box.hidden) return;
    if (!genreList) genreList = (await api('/discover/genres').catch(() => ({ genres: [] }))).genres || [];
    const list = genreList.filter((g) => g[tab]);
    if (!list.length) { box.hidden = true; return; }
    const key = `${tab}:${S.genre}`;
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.innerHTML = `<button type="button" data-tab-genre="" class="${S.genre ? '' : 'active'}">All</button>` +
      list.map((g) => `<button type="button" data-tab-genre="${esc(g.slug)}" class="${g.slug === S.genre ? 'active' : ''}">${esc(g.label)}</button>`).join('');
  }
  $('tabGenres').onclick = (e) => {
    const b = e.target.closest('[data-tab-genre]');
    if (!b || b.dataset.tabGenre === S.genre) return;
    sfx('tick');
    S.genre = b.dataset.tabGenre;
    $('tabGenres').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    $('tabGenres').dataset.key = `${S.tab}:${S.genre}`;
    b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    loadCatalog(1);
  };

  function setTab(tab) {
    S.tab = tab;
    S.genre = '';
    S.autoMore = false;
    document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    moveInk();
    S.q = '';
    $('q').value = '';
    loadCatalog(1);
  }

  function moveInk() {
    const active = $('tabs').querySelector('.active');
    const ink = $('tabs').querySelector('.tab-ink');
    if (!active || !ink) return;
    ink.style.width = `${active.offsetWidth}px`;
    ink.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  const skeletons = (n) => `<div class="rail">${Array.from({ length: n }, (_, i) => `<div class="card skel" style="--i:${i}"><div class="art"></div><strong></strong><small></small></div>`).join('')}</div>`;

  /** Home: rotating hero + rails. Other tabs: a grid. Search: AI picks + title matches. */
  async function loadCatalog(page, append = false) {
    const serial = ++S.catalogSerial;
    const tab = S.tab;
    $('more').hidden = true;
    $('catalogStatus').textContent = '';
    if (!append) {
      $('rails').innerHTML = tab === 'home' && !S.q ? `<section class="rail-block">${skeletons(8)}</section>`.repeat(2) : '';
      $('cards').innerHTML = '';
      $('gridHead').hidden = true;
    }
    try {
      if (S.q) return await loadSearch(serial);
      if (tab === 'home') return await loadHome(serial);
      let items = [];
      let pages = 1;
      if (tab === 'continue') {
        items = myList();
      } else if (tab === 'upcoming') {
        const data = await api('/catalog/upcoming/movie');
        items = (data.results || []).map((x) => ({ ...x, media: 'movie', soon: true }));
      } else if (tab === 'anime') {
        // Anime: Japanese animation, series and films mixed.
        const extra = KIDS ? '&kids=1' : '';
        const [tvPage, filmPage] = await Promise.all([
          api(`/discover/tv?anime=1&page=${page}${extra}`).catch(() => ({ results: [] })),
          api(`/discover/movie?anime=1&page=${page}${extra}`).catch(() => ({ results: [] }))
        ]);
        const a = tvPage.results || [];
        const b = filmPage.results || [];
        for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) items.push(a[i]); if (b[i]) items.push(b[i]); }
        pages = Math.max(tvPage.total_pages || 1, filmPage.total_pages || 1);
      } else if (tab === 'movie' || tab === 'tv') {
        // Every film or series, filtered with the dropdowns (TMDB discover).
        const data = await api(`/discover/${tab}?${new URLSearchParams({ ...filtersFor(tab), ...(KIDS ? { kids: '1' } : {}), page })}`);
        items = (data.results || []).map((x) => ({ ...x, media: tab }));
        pages = data.total_pages || 1;
      }
      if (serial !== S.catalogSerial) return;
      items = items.filter((x) => x && (x.imdb_id || x.tmdb_id) && x.adult !== true);
      if (tab !== 'continue') items = forProfile(items);
      if (!append) S.gridSeen = new Set();
      items = unique(items, S.gridSeen || (S.gridSeen = new Set()));
      S.page = page;
      S.pages = Number(pages) || 1;
      $('gridHead').hidden = false;
      $('shelfTitle').textContent = { movie: 'Movies', tv: 'Series', anime: 'Anime', upcoming: 'Coming soon', continue: 'My list' }[tab];
      $('windowChips').hidden = true;
      if (!append) paintFilters(tab);
      $('cards').insertAdjacentHTML('beforeend', items.map((x, i) => cardHtml(x, i)).join(''));
      $('more').hidden = tab === 'continue' || page >= S.pages;
      // Only Home has the billboard; the other tabs open straight on their list.
      if (!append) { stopHeroPreview(); clearInterval(S.heroTimer); $('hero').hidden = true; }
      S.loadingMore = false;
      watchForMore();
      if (!items.length) $('catalogStatus').textContent = tab === 'continue' ? 'Your list is empty. Open a title and choose My list to save it here.' : 'No titles found.';
    } catch (error) {
      if (serial !== S.catalogSerial) return;
      $('rails').innerHTML = '';
      $('catalogStatus').textContent = 'The catalog could not load.';
      toast(error.status === 404 ? 'This feature is turned off on this server.' : 'Could not reach the catalog. Check your connection.', 'bad', [{ label: 'Retry', run: () => loadCatalog(page, append) }]);
    }
  }

  async function loadHome(serial) {
    const [movies, shows, episodes] = await Promise.all([
      api('/catalog/trending/movie?time_window=week&page=1').catch(() => ({ results: [] })),
      api('/catalog/trending/tv?time_window=week&page=1').catch(() => ({ results: [] })),
      api('/catalog/upcoming/movie').catch(() => ({ results: [] }))
    ]);
    if (serial !== S.catalogSerial) return;
    S.homeSeen = new Set();
    let m = (movies.results || []).filter((x) => x.poster).map((x) => ({ ...x, media: 'movie' }));
    let t = (shows.results || []).filter((x) => x.poster).map((x) => ({ ...x, media: 'tv' }));
    let soon = (episodes.results || []).map((x) => ({ ...x, media: 'movie', soon: true }));
    if (KIDS) {
      // Kids: their own billboard and rows, nothing from the grown-up lists.
      const [km, kt] = await Promise.all([api('/discover/movie?kids=1').catch(() => ({ results: [] })), api('/discover/tv?kids=1').catch(() => ({ results: [] }))]);
      if (serial !== S.catalogSerial) return;
      m = forProfile(km.results || []);
      t = forProfile(kt.results || []);
      soon = forProfile(soon);
    }
    // The profile's own titles in progress. A film counts once 15% of it is watched;
    // finished titles drop off.
    const recent = store.json(C.KEYS.recent, []).filter((x) => {
      const share = x.duration > 0 ? x.progress / x.duration : 0;
      if (share > 0.95) return false;
      return mediaOf(x) === 'tv' ? share > 0.02 || !x.duration : share >= 0.15;
    }).slice(0, 16);
    setHero(unique([...m.slice(0, 4), ...t.slice(0, 3)]).filter((x) => x.backdrops?.length));
    const seen = S.homeSeen;
    unique([...m.slice(0, 4), ...t.slice(0, 3)], new Set()).forEach((x) => seen.add(itemKey(x)));
    $('rails').innerHTML = [
      railHtml('Continue watching', unique(recent), { cw: true }),
      railHtml(KIDS ? 'Favourite films' : 'Trending movies', unique(m, seen)),
      railHtml(KIDS ? 'Shows to watch' : 'Trending shows', unique(t, seen)),
      KIDS ? '' : railHtml('Coming soon', unique(soon, seen).slice(0, 20))
    ].join('');
    syncRails($('rails'));
    mountShelves(serial);
    // Because you watched: only a film you watched at least 80% of.
    const seed = store.json(C.KEYS.recent, []).find((x) => mediaOf(x) === 'movie' && x.duration > 0 && x.progress / x.duration >= 0.8);
    if (seed) {
      const sid = seed.imdb_id || seed.tmdb_id || seed.id;
      api(`/ai/similar/${seed.type === 'tv' ? 'tv' : 'movie'}/${encodeURIComponent(sid)}`).then((data) => {
        if (serial !== S.catalogSerial || !data.results?.length) return;
        const html = railHtml(`Because you watched ${seed.title}`, unique(forProfile(data.results), S.homeSeen).slice(0, 16), { note: data.source === 'groq' ? 'Picked by AI' : 'Matched by plot and mood' });
        const first = $('rails').querySelector('.rail-block');
        if (first) first.insertAdjacentHTML('afterend', html);
        else $('rails').insertAdjacentHTML('afterbegin', html);
        syncRails($('rails'));
      }).catch(() => {});
    }
  }

  async function loadSearch(serial) {
    const q = S.q;
    $('hero').hidden = true;
    $('rails').innerHTML = `<section class="rail-block"><div class="rail-head"><h2>Finding “${esc(q)}”…</h2></div>${skeletons(8)}</section>`;
    const [titles, shows, picks] = await Promise.all([
      api(`/catalog/search/movie?${new URLSearchParams({ q, page: 1 })}`).catch(() => ({ results: [] })),
      api(`/catalog/search/tv?${new URLSearchParams({ q, page: 1 })}`).catch(() => ({ results: [] })),
      api(`/ai/search?${new URLSearchParams({ q })}`).catch(() => ({ results: [] }))
    ]);
    if (serial !== S.catalogSerial) return;
    const exact = [...(titles.results || []).map((x) => ({ ...x, media: 'movie' })), ...(shows.results || []).map((x) => ({ ...x, media: 'tv' }))]
      .filter((x) => x.poster && x.adult !== true)
      .sort((a, b) => (Number(b.vote_count) || 0) - (Number(a.vote_count) || 0)).slice(0, 20);
    const ai = (picks.results || []).filter((x) => x.poster);
    const label = picks.source === 'groq' ? 'Picked by AI for your request' : 'Matched by genre, mood and plot';
    $('rails').innerHTML = [
      railHtml('AI picks', ai, { note: label }),
      railHtml('Titles', exact)
    ].join('') || '<p class="status">Nothing matched. Try describing it differently, like “a funny heist movie”.</p>';
    syncRails($('rails'));
  }

  /* Ambient light: average the backdrop's colour (a tiny thumbnail) into --amb,
   * which the page glow and shadows use (revamp.css). */
  const ambientCache = new Map();
  function ambient(url) {
    if (!url) return;
    const src = img(url, 'w92');
    const apply = (rgb) => {
      document.body.style.setProperty('--amb', rgb);
      // Nebula's own strip and pages share the same light.
      if (window.parent !== window) window.parent.postMessage({ type: 'online-ambient', rgb }, '*');
    };
    if (ambientCache.has(src)) return apply(ambientCache.get(src));
    const pic = new Image();
    pic.crossOrigin = 'anonymous';
    pic.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 12;
        c.height = 8;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(pic, 0, 0, 12, 8);
        const d = g.getImageData(0, 0, 12, 8).data;
        let r = 0, gr = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const max = Math.max(d[i], d[i + 1], d[i + 2]);
          const min = Math.min(d[i], d[i + 1], d[i + 2]);
          const weight = 0.15 + (max - min) / 255 + max / 510; // favour vivid, bright pixels
          r += d[i] * weight; gr += d[i + 1] * weight; b += d[i + 2] * weight; w += weight;
        }
        // Lift to a usable glow brightness without blowing out.
        let rgb = [r / w, gr / w, b / w];
        const scale = Math.min(2.2, 190 / Math.max(...rgb, 1));
        rgb = rgb.map((v) => Math.round(Math.min(255, v * scale)));
        const value = `rgb(${rgb.join(', ')})`;
        ambientCache.set(src, value);
        apply(value);
      } catch { /* image without CORS: keep the current tone */ }
    };
    pic.src = src;
  }

  // The bar turns to glass once the page scrolls.
  let scrolledFrame = 0;
  window.addEventListener('scroll', () => {
    if (scrolledFrame) return;
    scrolledFrame = requestAnimationFrame(() => {
      scrolledFrame = 0;
      document.body.classList.toggle('scrolled', window.scrollY > 24);
    });
  }, { passive: true });

  function setHero(items) {
    S.heroItems = items.filter((x) => x.backdrops?.length || x.poster);
    clearInterval(S.heroTimer);
    if (!S.heroItems.length) { $('hero').hidden = true; return; }
    $('hero').hidden = false;
    $('heroDots').innerHTML = S.heroItems.map((_, i) => `<button type="button" data-dot="${i}" aria-label="Slide ${i + 1}"><i></i></button>`).join('');
    showHero(0);
    S.heroTimer = setInterval(() => { if (!document.hidden && $('watch').hidden) showHero(S.heroIndex + 1); }, 7000);
  }

  function showHero(i) {
    const list = S.heroItems;
    if (!list.length) return;
    S.heroIndex = (i + list.length) % list.length;
    const item = list[S.heroIndex];
    const art = img(item.backdrops?.[0] || item.poster, 'original');
    // Billboard: the new slide glides in from the side it comes from while the
    // old one drifts out the other way; the picture slowly settles (Ken Burns).
    const back = S.heroDir < 0;
    $('hero').classList.toggle('back', back);
    const layer = document.createElement('div');
    layer.className = 'layer';
    layer.innerHTML = '<i></i>';
    layer.firstChild.style.backgroundImage = `url("${art.replace(/"/g, '')}")`;
    $('heroArt').querySelectorAll('.layer.in').forEach((old) => { old.classList.remove('in'); old.classList.add('out'); });
    $('heroArt').append(layer);
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('in')));
    setTimeout(() => { $('heroArt').querySelectorAll('.layer.out').forEach((x) => x.remove()); }, 1400);
    S.heroDir = 1;
    queueHeroPreview(item);
    const copy = $('hero').querySelector('.hero-copy');
    copy.classList.remove('swap');
    void copy.offsetWidth;
    copy.classList.add('swap');
    ambient(item.backdrops?.[0] || item.poster);
    $('heroEyebrow').textContent = mediaOf(item) === 'tv' ? 'Trending series' : 'Trending film';
    $('heroTitle').textContent = titleOf(item);
    $('heroTitle').classList.remove('has-logo');
    paintHeroLogo(item);
    $('heroMeta').textContent = [yearOf(item), (item.genres || []).slice(0, 3).join(' · '), item.vote_average ? `★ ${Number(item.vote_average).toFixed(1)}` : ''].filter(Boolean).join('   ');
    $('heroPlot').textContent = item.plot || item.overview || '';
    $('heroDots').querySelectorAll('button').forEach((b, n) => b.classList.toggle('active', n === S.heroIndex));
    $('heroTrailer').hidden = false;
    paintListButtons();
  }

  /* Billboard preview: two seconds on a slide and its trailer starts playing
   * behind the title, muted. The slideshow waits while it plays. */
  let previewTimer = 0;
  let previewResume = 0;
  function stopHeroPreview() {
    clearTimeout(previewTimer);
    clearTimeout(previewResume);
    $('hero').classList.remove('previewing');
    $('heroSound').hidden = true;
    $('heroArt').querySelectorAll('.hero-video').forEach((v) => { v.classList.remove('on'); setTimeout(() => v.remove(), 700); });
  }
  function queueHeroPreview(item) {
    stopHeroPreview();
    previewTimer = setTimeout(async () => {
      if ($('hero').hidden || document.body.dataset.view === 'watch' || window.scrollY > 300) return;
      let url = item.trailer;
      if (!url) {
        const id = item.imdb_id || String(item.tmdb_id || item.id);
        const meta = await api(`/catalog/meta/${mediaOf(item)}/${encodeURIComponent(id)}`).catch(() => null);
        url = meta?.trailer;
        if (url) item.trailer = url;
      }
      const key = /(?:embed\/|v=|youtu\.be\/)([\w-]{11})/.exec(url || '')?.[1];
      if (!key || S.heroItems[S.heroIndex] !== item || $('hero').hidden) return;
      clearInterval(S.heroTimer);
      const frame = document.createElement('iframe');
      frame.className = 'hero-video';
      frame.allow = 'autoplay; encrypted-media';
      frame.tabIndex = -1;
      frame.title = 'Trailer preview';
      frame.src = `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&mute=1&controls=0&disablekb=1&fs=0&playsinline=1&rel=0&iv_load_policy=3&modestbranding=1&start=6&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
      frame.dataset.preview = '1';
      // Ask YouTube for its player state: the picture only shows once it is
      // really playing (never YouTube's play / pause button), and the
      // billboard moves on when the trailer ends.
      frame.addEventListener('load', () => frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'hero', channel: 'widget' }), '*'));
      $('heroArt').append(frame);
      fitHeroVideo(frame);
      previewResume = setTimeout(() => stepHero(1), 25000);
    }, 2000);
  }
  window.addEventListener('message', (event) => {
    const frame = $('heroArt').querySelector('.hero-video');
    if (!frame || event.source !== frame.contentWindow || !/youtube/.test(event.origin)) return;
    let data = event.data;
    try { if (typeof data === 'string') data = JSON.parse(data); } catch { return; }
    const state = data?.event === 'onStateChange' ? data.info : data?.info?.playerState;
    if (state === 1 && !frame.classList.contains('on')) {
      frame.classList.add('on');
      $('hero').classList.add('previewing');
      $('heroSound').hidden = false;
      // Sound stays on for the next trailer once the viewer turned it on.
      if (!heroMuted) frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), '*');
      paintHeroSound(heroMuted);
    } else if (state === 0) {
      stepHero(1);
    }
  });

  function fitHeroVideo(frame) {
    const r = $('hero').getBoundingClientRect();
    const w = Math.max(r.width, (r.height * 16) / 9) * 1.04;
    frame.style.width = `${w}px`;
    frame.style.height = `${(w * 9) / 16}px`;
  }
  window.addEventListener('resize', () => $('heroArt').querySelectorAll('.hero-video').forEach(fitHeroVideo));
  window.addEventListener('scroll', () => { if (window.scrollY > 420 && $('hero').classList.contains('previewing')) { stopHeroPreview(); } }, { passive: true });
  let heroMuted = true;
  function paintHeroSound(muted) {
    heroMuted = muted;
    $('heroSound').innerHTML = muted
      ? '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" /></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>';
    $('heroSound').setAttribute('aria-label', muted ? 'Sound on' : 'Sound off');
  }
  $('heroSound').onclick = () => {
    const frame = $('heroArt').querySelector('.hero-video');
    if (!frame) return;
    frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: heroMuted ? 'unMute' : 'mute', args: [] }), '*');
    paintHeroSound(!heroMuted);
  };

  /* The billboard shows the film's own title artwork when TMDB has one. */
  async function paintHeroLogo(item) {
    const id = item.tmdb_id;
    if (!id) return;
    if (item.logo === undefined) {
      const data = await api(`/discover/logo/${mediaOf(item)}/${encodeURIComponent(id)}`).catch(() => ({}));
      item.logo = data.logo || null;
    }
    if (!item.logo || S.heroItems[S.heroIndex] !== item) return;
    const title = $('heroTitle');
    title.innerHTML = `<img class="hero-logo" src="${esc(img(item.logo, 'w500'))}" alt="${esc(titleOf(item))}">`;
    title.classList.add('has-logo');
  }

  // Prev / next on the billboard; the timer restarts so a slide is never cut short.
  function stepHero(delta) {
    S.heroDir = delta;
    showHero(S.heroIndex + delta);
    clearInterval(S.heroTimer);
    S.heroTimer = setInterval(() => { if (!document.hidden && $('watch').hidden) showHero(S.heroIndex + 1); }, 7000);
  }
  $('heroPrev').onclick = () => { sfx('tick'); stepHero(-1); };
  $('heroNextSlide').onclick = () => { sfx('tick'); stepHero(1); };
  $('heroTrailer').onclick = () => playTrailer(S.heroItems[S.heroIndex]);

  /** Trailer: Nebula's trailer viewer when embedded, a new tab otherwise. */
  async function playTrailer(item) {
    if (!item) return;
    sfx('open');
    let url = item.trailer;
    if (!url) {
      const id = item.imdb_id || String(item.tmdb_id || item.id);
      const meta = await api(`/catalog/meta/${mediaOf(item)}/${encodeURIComponent(id)}`).catch(() => null);
      url = meta?.trailer;
      if (url) item.trailer = url;
    }
    const key = /(?:embed\/|v=|youtu\.be\/)([\w-]{11})/.exec(url || '')?.[1];
    if (!key) return toast('No trailer for this title yet.', 'info');
    if (window.parent !== window) window.parent.postMessage({ type: 'online-trailer', key, title: titleOf(item) }, '*');
    else window.open(`https://www.youtube.com/watch?v=${key}`, '_blank', 'noopener');
  }

  $('heroDots').onclick = (e) => {
    const dot = e.target.closest('[data-dot]');
    if (!dot) return;
    setHero(S.heroItems);
    showHero(Number(dot.dataset.dot));
  };
  $('heroNext').onclick = () => openOverview(S.heroItems[S.heroIndex]);
  $('heroPlay').onclick = () => openItem(S.heroItems[S.heroIndex]);
  $('more').onclick = () => { S.autoMore = true; S.loadingMore = true; loadCatalog(S.page + 1, true); };
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { stopPlayer(); showView('browse'); $('searchBtn').classList.remove('active'); setTab(b.dataset.tab); } };
  $('windowChips').onclick = (e) => {
    const b = e.target.closest('[data-window]');
    if (!b) return;
    S.window = b.dataset.window;
    $('windowChips').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    loadCatalog(1);
  };
  $('find').onsubmit = (event) => {
    event.preventDefault();
    const text = $('q').value.trim();
    if (C.idKind(text)) return openTitle({ type: S.tab === 'tv' ? 'tv' : 'movie', id: text });
    S.q = text;
    stopPlayer();
    showView('browse');
    loadCatalog(1);
  };
  $('home').onclick = () => { stopPlayer(); showView('browse'); setTab('home'); };
  $('back').onclick = () => {
    stopPlayer();
    if (S.overviewItem) showView('overview');
    else { showView('browse'); if (!$('rails').children.length && !$('cards').children.length) loadCatalog(1); }
  };

  function openItem(item) {
    if (!item) return;
    openTitle({
      type: mediaOf(item),
      id: item.imdb_id || String(item.tmdb_id || item.id),
      season: item.season ? Number(item.season) : null,
      episode: item.episode ? Number(item.episode) : null
    });
  }

  /* ------------------------------------------------------------- search */

  const SEARCH = { mode: 'titles', timer: 0, serial: 0, trending: null };
  const recentSearches = () => store.json('vidsrc.searches', []);

  function paintRecent() {
    const list = recentSearches();
    $('recentBox').hidden = !list.length;
    $('recentChips').innerHTML = list.map((q) => `<span class="recent-chip"><button type="button" data-recent="${esc(q)}">${esc(q)}</button><button type="button" data-forget="${esc(q)}" aria-label="Remove">×</button></span>`).join('');
  }

  function rememberSearch(q) {
    const list = [q, ...recentSearches().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
    store.set('vidsrc.searches', JSON.stringify(list));
    paintRecent();
  }

  function setSearchMode(mode) {
    SEARCH.mode = mode;
    $('searchModes').querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    $('bigQ').placeholder = mode === 'ai' ? 'Describe it: “a cozy 90s mystery”, “mind-bending sci-fi like Inception”…' : 'Search for movies & TV shows…';
    $('bigQ').focus();
    if ($('bigQ').value.trim()) runSearch(true);
  }

  function grid(items, label, icon = 'trend') {
    $('searchLabel').querySelector('span').textContent = label;
    $('searchLabel').dataset.icon = icon;
    const list = unique(forProfile(items));
    $('searchGrid').innerHTML = list.length ? list.map((x, i) => cardHtml(x, i)).join('') : `<p class="status">${KIDS ? 'Nothing for kids matched. Try another word.' : 'Nothing matched. Try other words.'}</p>`;
  }

  async function showTrendingGrid() {
    if (!SEARCH.trending) {
      const [m, t] = await Promise.all([
        api('/catalog/trending/movie?time_window=week&page=1').catch(() => ({ results: [] })),
        api('/catalog/trending/tv?time_window=week&page=1').catch(() => ({ results: [] }))
      ]);
      const movies = (m.results || []).map((x) => ({ ...x, media: 'movie' }));
      const shows = (t.results || []).map((x) => ({ ...x, media: 'tv' }));
      SEARCH.trending = movies.flatMap((x, i) => [x, shows[i]]).filter((x) => x && x.poster);
    }
    if (!$('bigQ').value.trim()) grid(SEARCH.trending, 'Trending this week');
  }

  /* Genre chips: with no words they browse the genre; with words they narrow the results. */
  const GENRE_MATCH = {
    action: /action/i, adventure: /adventure/i, animation: /animation/i, comedy: /comedy/i, crime: /crime/i,
    documentary: /documentary/i, drama: /drama/i, family: /family|kids/i, fantasy: /fantasy/i, horror: /horror/i,
    mystery: /mystery/i, romance: /romance/i, scifi: /science fiction|sci-fi/i, thriller: /thriller/i, war: /war/i, western: /western/i
  };
  SEARCH.genre = '';
  SEARCH.kind = 'all';
  async function loadGenreChips() {
    const data = await api('/discover/genres').catch(() => ({ genres: [] }));
    $('genreChips').innerHTML = `<button type="button" data-genre="" class="active">All</button>` +
      (data.genres || []).map((g) => `<button type="button" data-genre="${esc(g.slug)}">${esc(g.label)}</button>`).join('');
  }
  $('genreChips').onclick = (e) => {
    const b = e.target.closest('[data-genre]');
    if (!b) return;
    sfx('tick');
    SEARCH.genre = b.dataset.genre;
    $('genreChips').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    runSearch(false);
  };
  $('kindChips').onclick = (e) => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    sfx('tick');
    SEARCH.kind = b.dataset.kind;
    $('kindChips').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    runSearch(false);
  };
  const byKind = (items) => (SEARCH.kind === 'all' ? items : items.filter((x) => mediaOf(x) === SEARCH.kind));
  const byGenre = (items) => (SEARCH.genre ? items.filter((x) => (x.genres || []).some((g) => GENRE_MATCH[SEARCH.genre]?.test(g))) : items);
  const genreLabel = () => $('genreChips').querySelector('.active')?.textContent || '';

  async function browseGenre(serial) {
    const medias = SEARCH.kind === 'all' ? ['movie', 'tv'] : [SEARCH.kind];
    $('searchGrid').innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="card skel" style="--i:${i}"><div class="art"></div><strong></strong><small></small></div>`).join('');
    const pages = await Promise.all(medias.flatMap((m) => [1, 2].map((p) => api(`/discover/${m}?genre=${SEARCH.genre}&page=${p}${KIDS ? '&kids=1' : ''}`).catch(() => ({ results: [] })))));
    if (serial !== SEARCH.serial) return;
    const lists = pages.map((d) => d.results || []);
    const mixed = [];
    for (let i = 0; i < 40; i++) for (const l of lists) if (l[i]) mixed.push(l[i]);
    if (!mixed.length && pages.every((d) => d.enabled === false)) {
      return grid([], '');
    }
    grid(mixed, `${genreLabel()}${SEARCH.kind === 'tv' ? ' series' : SEARCH.kind === 'movie' ? ' films' : ''}`, 'trend');
  }

  async function runSearch(commit = false) {
    const q = $('bigQ').value.trim();
    const serial = ++SEARCH.serial;
    if (!q && SEARCH.genre) return browseGenre(serial);
    if (!q && SEARCH.kind !== 'all') {
      await showTrendingGrid();
      return grid(byKind(SEARCH.trending || []), SEARCH.kind === 'tv' ? 'Trending series' : 'Trending films');
    }
    if (!q) return showTrendingGrid();
    if (commit) rememberSearch(q);
    $('searchGrid').innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="card skel" style="--i:${i}"><div class="art"></div><strong></strong><small></small></div>`).join('');
    if (SEARCH.mode === 'ai') {
      $('searchLabel').querySelector('span').textContent = 'Thinking…';
      const data = await api(`/ai/search?${new URLSearchParams({ q })}`).catch(() => ({ results: [] }));
      if (serial !== SEARCH.serial) return;
      return grid(byKind(byGenre((data.results || []).filter((x) => x.poster))), `Picks for “${q}”`, 'spark');
    }
    const [m, t] = await Promise.all(KIDS
      ? ['movie', 'tv'].map((media) => api(`/discover/search/${media}?${new URLSearchParams({ q })}`).catch(() => ({ results: [] })))
      : [
        api(`/catalog/search/movie?${new URLSearchParams({ q, page: 1 })}`).catch(() => ({ results: [] })),
        api(`/catalog/search/tv?${new URLSearchParams({ q, page: 1 })}`).catch(() => ({ results: [] }))
      ]);
    if (serial !== SEARCH.serial) return;
    const items = [...(m.results || []).map((x) => ({ ...x, media: 'movie' })), ...(t.results || []).map((x) => ({ ...x, media: 'tv' }))]
      .filter((x) => x.poster && x.adult !== true)
      .sort((a, b) => (Number(b.vote_count) || 0) - (Number(a.vote_count) || 0)).slice(0, 36);
    grid(byKind(byGenre(items)), `Results for “${q}”${SEARCH.genre ? ` in ${genreLabel()}` : ''}`, 'search');
  }

  function openSearch() {
    stopPlayer();
    document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.remove('active'));
    $('searchBtn').classList.add('active');
    moveInk();
    showView('search');
    paintRecent();
    if (!$('genreChips').children.length) loadGenreChips();
    runSearch(false);
    setTimeout(() => $('bigQ').focus(), 50);
  }

  $('searchBtn').onclick = openSearch;
  $('searchModes').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) setSearchMode(b.dataset.mode); };
  $('bigFind').onsubmit = (e) => {
    e.preventDefault();
    const q = $('bigQ').value.trim();
    if (C.idKind(q)) return openTitle({ type: 'movie', id: q });
    runSearch(true);
  };
  $('bigQ').addEventListener('input', () => {
    clearTimeout(SEARCH.timer);
    // Titles search as you type; AI search waits for Enter.
    if (SEARCH.mode === 'titles') SEARCH.timer = setTimeout(() => runSearch(false), 320);
    else if (!$('bigQ').value.trim()) showTrendingGrid();
  });
  $('recentChips').onclick = (e) => {
    const pick = e.target.closest('[data-recent]');
    const forget = e.target.closest('[data-forget]');
    if (forget) {
      store.set('vidsrc.searches', JSON.stringify(recentSearches().filter((x) => x !== forget.dataset.forget)));
      return paintRecent();
    }
    if (pick) { $('bigQ').value = pick.dataset.recent; runSearch(true); }
  };
  $('recentClear').onclick = () => { store.set('vidsrc.searches', ''); paintRecent(); };

  /* ----------------------------------------------------------- overview */

  async function openOverview(item) {
    if (!item) return;
    const media = mediaOf(item);
    const id = item.imdb_id || String(item.tmdb_id || item.id);
    if (!C.idKind(id)) return toast('This title has no ID to look up.', 'bad');
    S.overviewItem = { ...item, media, id };
    const serial = ++S.overviewSerial;
    paintListButtons();
    showView('overview');
    paintOverview(S.overviewItem);
    $('ovSeries').innerHTML = '';
    $('ovLike').innerHTML = skeletons(8);
    $('ovSeriesBlock').hidden = true;
    $('ovLikeBlock').hidden = false;
    const meta = await api(`/catalog/meta/${media}/${encodeURIComponent(id)}`).catch(() => null);
    if (serial !== S.overviewSerial) return;
    if (meta && meta.title) {
      S.overviewItem = { ...S.overviewItem, ...meta, backdrops: meta.backdrops?.length ? meta.backdrops : S.overviewItem.backdrops, media, id };
      paintOverview(S.overviewItem);
    }
    if (KIDS && meta && !kidsSafe(meta)) {
      S.overviewItem = null;
      showView('browse');
      return toast('That title is not available on a kids profile.', 'info');
    }
    const key = media === 'movie' ? C.progressKey(meta?.imdb_id || id) : null;
    const last = media === 'tv' ? store.json(`last_${id}`, null) : null;
    const saved = key ? Number(store.get(key, '0')) || 0 : 0;
    $('ovPlay').lastChild.textContent = saved > 15 ? ` Continue from ${C.clock(saved)}` : last ? ` Continue S${last.season} · E${last.episode}` : ' Play';
    $('ovTrailer').hidden = !(meta?.trailer || S.overviewItem.trailer);
    if (media === 'tv') paintSeasons(S.overviewItem, last?.season || 1);
    else $('ovEpisodes').hidden = true;
    if (media === 'movie') {
      api(`/ai/franchise/movie/${encodeURIComponent(id)}`).then((data) => {
        if (serial !== S.overviewSerial) return;
        const parts = forProfile(unique(data.results)).map((x) => ({ ...x, media: 'movie', current: String(x.tmdb_id) === String(meta?.tmdb_id) || x.imdb_id === meta?.imdb_id }));
        if (parts.length < 2) return;
        $('ovSeriesBlock').hidden = false;
        $('ovSeriesBlock').querySelector('h2').textContent = data.key ? `The ${data.key} collection` : 'In this series';
        $('ovSeries').innerHTML = parts.map((x, i) => cardHtml(x, i)).join('');
        syncRails($('overview'));
        $('ovSeries').querySelector('.card .q')?.closest('.card')?.scrollIntoView({ inline: 'center', block: 'nearest' });
      }).catch(() => {});
    }
    api(`/ai/similar/${media}/${encodeURIComponent(id)}`).then((data) => {
      if (serial !== S.overviewSerial) return;
      $('ovLikeNote').textContent = data.source === 'groq' ? 'Picked by AI' : 'Matched by plot and mood';
      $('ovLike').innerHTML = unique(forProfile(data.results), new Set([itemKey(S.overviewItem)])).map((x, i) => cardHtml(x, i)).join('') || '<p class="status">No recommendations yet.</p>';
      syncRails($('overview'));
    }).catch(() => { $('ovLikeBlock').hidden = true; });
  }

  function paintOverview(x) {
    const art = img(x.backdrops?.[0] || x.backdrop || x.poster, 'w1280');
    $('ovArt').style.backgroundImage = art ? `url("${art.replace(/"/g, '')}")` : '';
    ambient(x.backdrops?.[0] || x.backdrop || x.poster);
    if (x.poster) $('ovPoster').src = img(x.poster, 'w500');
    else $('ovPoster').removeAttribute('src');
    $('ovTitle').textContent = titleOf(x);
    $('ovTagline').textContent = x.tagline || '';
    const rating = Number(x.rating || x.vote_average) || 0;
    const runtime = Number(x.runtime) ? `${Math.floor(x.runtime / 60) ? `${Math.floor(x.runtime / 60)}h ` : ''}${x.runtime % 60}m` : '';
    const released = x.release_date || x.first_air_date;
    const upcoming = released && released > new Date().toISOString().slice(0, 10);
    $('ovMeta').innerHTML = [
      rating ? `<span class="fact strong">★ ${rating.toFixed(1)}</span>` : '',
      `<span class="fact">${esc([yearOf(x), x.media === 'tv' ? 'Series' : 'Film', runtime].filter(Boolean).join(' · '))}</span>`,
      released ? `<span class="pill-fact ${upcoming ? 'soon' : ''}">${upcoming ? 'Coming' : 'Released'} ${esc(releaseLabel(released))}</span>` : '',
      ...(x.genres || []).slice(0, 3).map((g) => `<span class="pill-fact">${esc(g)}</span>`)
    ].join('');
    $('ovPlot').textContent = x.overview || x.plot || 'No overview yet.';
    const cast = (x.cast || []).filter((c) => c && c.name).slice(0, 12);
    $('ovCastBlock').hidden = !cast.length;
    $('ovCast').innerHTML = cast.map((c) => `<span class="cast-chip">${c.profile ? `<img src="${esc(img(c.profile, 'w185'))}" alt="" loading="lazy">` : '<i></i>'}
      <span><b>${esc(c.name)}</b>${c.character ? `<small>${esc(c.character)}</small>` : ''}</span></span>`).join('');
    document.title = `${titleOf(x)} · Nebula`;
  }

  $('ovPlay').onclick = () => openItem(S.overviewItem);
  $('ovTrailer').onclick = () => playTrailer(S.overviewItem);
  $('ovList').onclick = () => toggleMyList(S.overviewItem);
  $('heroList').onclick = () => toggleMyList(S.heroItems[S.heroIndex]);

  /* Episodes on the title page: pick a season, scan the stills, or type a
   * number / name / "s2e5" to jump straight to an episode. */
  const EPS = { season: 1, list: [], serial: 0 };
  function paintSeasons(x, pick) {
    const seasons = (x.seasons || []).filter((s) => s.season > 0);
    $('ovEpisodes').hidden = !seasons.length;
    if (!seasons.length) return;
    EPS.season = seasons.some((s) => s.season === pick) ? pick : seasons[0].season;
    $('ovSeasons').innerHTML = seasons.map((s) => `<button type="button" data-season="${s.season}" class="${s.season === EPS.season ? 'active' : ''}">Season ${s.season}</button>`).join('');
    $('ovEpFind').value = '';
    loadEpisodes(x, EPS.season);
  }

  async function loadEpisodes(x, n) {
    const serial = ++EPS.serial;
    EPS.season = n;
    $('ovSeasons').querySelectorAll('[data-season]').forEach((b) => b.classList.toggle('active', Number(b.dataset.season) === n));
    $('ovSeasons').querySelector('.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    $('ovEpList').innerHTML = Array.from({ length: 6 }, (_, i) => `<div class="ep-card skel" style="--i:${i}"><div class="ep-still"></div><div class="ep-text"><strong></strong><small></small></div></div>`).join('');
    const data = await api(`/catalog/season/${encodeURIComponent(x.imdb_id || x.id)}/${n}`).catch(() => ({ episodes: [] }));
    if (serial !== EPS.serial) return;
    const count = (x.seasons || []).find((s) => s.season === n)?.episodes || 0;
    EPS.list = (data.episodes || []).map((e) => ({ n: e.episode_number, name: e.name, overview: e.overview, still: e.still, air: e.air_date }));
    if (!EPS.list.length && count) EPS.list = Array.from({ length: count }, (_, i) => ({ n: i + 1 }));
    paintEpisodes();
  }

  function paintEpisodes() {
    const x = S.overviewItem;
    const raw = $('ovEpFind').value.trim().toLowerCase();
    const jump = /^s?(\d{1,2})\s*[ex×]\s*(\d{1,3})$/.exec(raw);
    if (jump && Number(jump[1]) !== EPS.season && (x.seasons || []).some((s) => s.season === Number(jump[1]))) return loadEpisodes(x, Number(jump[1]));
    const want = jump ? Number(jump[2]) : /^\d+$/.test(raw) ? Number(raw) : null;
    const list = EPS.list.filter((e) => !raw || (want !== null ? e.n === want : `${e.name || ''} ${e.overview || ''}`.toLowerCase().includes(raw)));
    const rid = x.imdb_id || x.id;
    const today = new Date().toISOString().slice(0, 10);
    $('ovEpList').innerHTML = list.map((e, i) => {
      const saved = Number(store.get(C.progressKey(rid, EPS.season, e.n), '0')) || 0;
      const soon = e.air && e.air > today;
      return `<button type="button" class="ep-card" data-ep="${e.n}" style="--i:${i % 12}" ${soon ? 'disabled' : ''}>
        <span class="ep-still">${e.still ? `<img loading="lazy" src="${esc(img(e.still, 'w500'))}" alt="">` : ''}<b>${e.n}</b>
          <span class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>${saved ? '<span class="bar"><i style="width:45%"></i></span>' : ''}</span>
        <span class="ep-text"><strong>${esc(e.name || `Episode ${e.n}`)}</strong>
          <small>${esc([`Episode ${e.n}`, soon ? `Out ${releaseLabel(e.air)}` : e.air ? releaseLabel(e.air) : ''].filter(Boolean).join(' · '))}</small>
          ${e.overview ? `<span class="ep-plot">${esc(e.overview)}</span>` : ''}</span>
      </button>`;
    }).join('') || `<p class="status">No episode matches “${esc(raw)}”. Try a number, a name, or s2e5.</p>`;
  }

  $('ovSeasons').onclick = (e) => { const b = e.target.closest('[data-season]'); if (b) { sfx('tick'); $('ovEpFind').value = ''; loadEpisodes(S.overviewItem, Number(b.dataset.season)); } };
  $('ovEpFind').addEventListener('input', () => paintEpisodes());
  $('ovEpList').onclick = (e) => {
    const b = e.target.closest('[data-ep]');
    if (!b) return;
    sfx('select');
    openItem({ ...S.overviewItem, season: EPS.season, episode: Number(b.dataset.ep) });
  };
  $('ovBack').onclick = () => { S.overviewItem = null; showView('browse'); if (!$('rails').children.length && !$('cards').children.length) loadCatalog(1); };

  function showView(name) {
    const apply = () => {
      for (const view of ['browse', 'search', 'overview', 'watch']) $(view).hidden = name !== view;
      if (name !== 'search') $('searchBtn').classList.remove('active');
      document.body.classList.toggle('watching', name === 'watch');
      document.body.dataset.view = name;
      window.scrollTo({ top: 0, behavior: 'instant' });
      setCinema(name === 'watch');
    };
    // Synchronous switch; each view fades in with its own CSS animation.
    apply();
  }

  /* ======================================================== watch / embed */

  // CineSrc is the only player. The provider select stays in the DOM for older settings.
  const provider = () => 'cinesrc';
  const isVidsrc = () => provider() === 'vidsrc';
  const isCine = () => provider() === 'cinesrc';
  // Providers that accept remote commands and report events.
  const remote = () => isVidsrc() || isCine();
  const providerLabel = () => ({ cinesrc: 'CineSrc', vidsrc: 'VidSrc', '2embed': '2Embed' }[provider()]);
  const resumeId = () => S.info?.imdb_id || S.info?.tmdb_id || S.id;
  const currentKey = () => (S.type === 'tv' && !S.whole && S.season ? C.progressKey(resumeId(), S.season, S.episode) : C.progressKey(resumeId()));

  function selectedHost() {
    const value = $('mirror').value;
    if (value === 'custom') {
      const raw = $('customHost').value.trim();
      try {
        const u = new URL(raw);
        return u.protocol === 'https:' ? u.origin : '';
      } catch { return ''; }
    }
    return value;
  }

  /* Watching is Netflix-style: Play goes full screen; Esc drops to a window-
   * filling cinema (Nebula's sidebar slides away, the title bar shows when the
   * mouse is near the top). Back returns to browsing. */
  function setCinema(on) {
    if (document.body.classList.contains('theater') === on) return;
    document.body.classList.toggle('theater', on);
    if (window.parent !== window) window.parent.postMessage({ type: 'online-cinema', on }, '*');
    if (on) peekChrome();
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  let peekTimer = 0;
  function peekChrome() {
    document.body.classList.add('peek');
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => document.body.classList.remove('peek'), 3200);
  }
  // Esc leaves the film (CineSrc's own full screen handles Esc first).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('theater') && !document.fullscreenElement && !drawerOpen()) $('back').click();
  });
  document.addEventListener('fullscreenchange', () => document.body.classList.toggle('full', Boolean(document.fullscreenElement)));
  async function openTitle({ type, id, season = null, episode = null }) {
    if (!C.idKind(id)) return toast('Use an IMDb ID (tt…) or a numeric TMDB ID.', 'bad');
    if (KIDS && S.overviewItem && !kidsSafe(S.overviewItem)) return toast('That title is not available on a kids profile.', 'info');
    // CineSrc is the player: it handles full screen, volume and quality itself.
    stopHeroPreview();
    sfx('play');
    S.type = type === 'tv' ? 'tv' : 'movie';
    S.id = String(id);
    S.info = null;
    S.whole = false;
    S.season = S.type === 'tv' ? season : null;
    S.episode = S.type === 'tv' ? episode : null;
    resetPlayerUi();
    showView('watch');
    $('segEpisodes').hidden = S.type !== 'tv';
    $('epBtn').hidden = S.type !== 'tv';
    closeDrawer();
    if (S.type !== 'tv' && document.querySelector('#seg .active')?.dataset.pane === 'episodes') selectPane('subs');
    if (S.type === 'tv' && !S.season) {
      // Resume the last episode watched for this show, else S1E1.
      const last = store.json(`last_${S.id}`, null);
      S.season = last?.season || 1;
      S.episode = last?.episode || 1;
    }
    await load({ fresh: true });
  }

  function embedParams(startAt) {
    const p = new URLSearchParams();
    p.set('provider', provider());
    p.set('autoplay', $('autoplay').checked ? '1' : '0');
    if (S.type === 'tv') p.set('autonext', $('autonext').checked ? '1' : '0');
    if (startAt > 0) p.set('startAt', String(Math.floor(startAt)));
    const langs = langsState();
    p.set('ds_lang', langs); // '' = player default, 'none' = no default track
    const sub = store.get(C.KEYS.subUrl);
    if (sub) {
      p.set('sub_url', sub);
      if (store.get(C.KEYS.subLabel)) p.set('sub_label', store.get(C.KEYS.subLabel));
      if (store.get(C.KEYS.subLang)) p.set('sub_lang', store.get(C.KEYS.subLang));
    }
    const host = selectedHost();
    if (host && isVidsrc()) p.set('host', host);
    if (isCine()) {
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      if (/^#[0-9a-f]{6}$/i.test(accent)) p.set('color', accent);
      const quality = store.get('vidsrc.quality', '');
      if (quality) p.set('quality', quality);
      const server = store.get('vidsrc.server', '');
      if (server) p.set('lastserver', server);
      p.set('autoplay', '1');
    }
    return p;
  }

  function path() {
    return S.type === 'tv' && !S.whole && S.season ? `tv/${S.id}/${S.season}/${S.episode}` : `${S.type}/${S.id}`;
  }

  /**
   * (Re)build the iframe. `fresh` = first open (may prompt to resume).
   * Otherwise the current position is preserved through startAt.
   */
  async function load({ fresh = false, startAt } = {}) {
    const serial = ++S.serial;
    clearUpnext();
    // ?startAt= on the first open starts there; otherwise a fresh open starts at 0 and offers to resume.
    const initial = fresh ? S.initialStart : 0;
    S.initialStart = 0;
    const start = startAt ?? (fresh ? initial : S.progress);
    hideResume();
    veil('Finding the best source…');
    let data;
    try {
      data = await api(`/play/${path()}?${embedParams(start)}`);
    } catch (error) {
      if (serial !== S.serial) return;
      const actions = [{ label: 'Retry', run: () => load({ startAt: start }) }];
      veil(error.status === 400 ? error.message : 'The provider could not be reached. It may be down or blocked on your network.', actions, true);
      toast(error.status === 400 ? error.message : 'CineSrc could not be reached. Check your connection and retry.', 'bad');
      return;
    }
    if (serial !== S.serial) return;
    S.info = { ...(S.info || {}), ...data };
    // Auto-continue: a fresh open picks up where the viewer left off.
    let resumed = 0;
    if (fresh && !initial && data.embed_url) {
      const saved = Number(store.get(currentKey(), '0')) || 0;
      if (saved > 15) {
        const url = new URL(data.embed_url);
        if (isCine()) { url.searchParams.set('t', String(Math.floor(saved))); url.searchParams.set('continueprompt', 'false'); }
        else if (isVidsrc()) url.searchParams.set('startAt', String(Math.floor(saved)));
        if (remote()) { data.embed_url = url.href; resumed = saved; }
      }
    }
    renderAbout();
    if (S.type === 'tv') renderEpisodes();
    if (!data.available || !data.embed_url) {
      const actions = [];
      veil(`${data.title || 'This title'} is not available from ${providerLabel()}${S.season ? ` (S${S.season}E${S.episode})` : ''}.`, actions.slice(0, 2), true);
      setDeckEnabled(false, 'Nothing to control yet.');
      return;
    }
    // Saved progress key may change once the IMDb ID is known.
    S.progress = resumed || start;
    S.duration = 0;
    S.ready = false;
    paintProgress();
    paintStatus('loading');
    setDeckEnabled(false, remote()
      ? 'Press play in the video to unlock these controls.'
      : '2Embed uses its own on-screen controls. Switch source to VidSrc for these controls.');
    // Saved progress: ask first, full screen, before the film starts.
    // Continue is chosen by itself after a 3-second countdown.
    if (resumed) {
      unveil();
      const choice = await askResume(resumed, data);
      if (serial !== S.serial) return;
      if (choice === 'restart') {
        store.set(currentKey(), '');
        const url = new URL(data.embed_url);
        url.searchParams.delete('t');
        url.searchParams.delete('startAt');
        data.embed_url = url.href;
        S.progress = 0;
      }
    }
    S.origin = new URL(data.embed_url).origin;
    const frame = $('screen');
    frame.src = data.embed_url;
    clearTimeout(S.loadTimer);
    S.loadTimer = setTimeout(() => {
      if (serial !== S.serial) return;
      veil('The player is taking a long time. The host may be slow or blocked.', [
        { label: 'Keep waiting', run: () => unveil() },
        ...(isVidsrc() && config.vidsrc.mirrors.length > 1 ? [{ label: 'Next mirror', run: nextMirror }] : []),
        { label: 'Reload', run: () => load({ startAt: S.progress }) }
      ], true);
    }, 20000);
    frame.onload = () => {
      // Keyboard focus goes straight to CineSrc (space, arrows work at once).
      setTimeout(() => { try { frame.focus(); } catch { /* fine */ } }, 300);
      if (serial !== S.serial) return;
      clearTimeout(S.loadTimer);
      unveil();
    };
    $('sourceInfo').textContent = `Playing from ${S.origin}${data.quality ? ` · ${data.quality}` : ''}`;
    remember();
    if (S.type === 'tv' && !S.whole) store.set(`last_${S.id}`, JSON.stringify({ season: S.season, episode: S.episode }));
  }

  /** Rebuild after an embed-affecting change, preserving the position. */
  function rebuild(reason) {
    if ($('watch').hidden || !S.id) return;
    const at = S.progress || Number(store.get(currentKey(), '0')) || 0;
    if (reason) toast(at > 1 ? `Reloading at ${C.clock(at)} with new ${reason}.` : `Reloading with new ${reason}.`);
    load({ startAt: at });
  }

  function stopPlayer() {
    S.serial++;
    clearTimeout(S.loadTimer);
    clearUpnext();
    $('screen').removeAttribute('src');
    $('screen').src = 'about:blank';
    S.origin = '';
    S.ready = false;
  }

  function veil(text, actions = [], error = false) {
    $('veil').hidden = false;
    $('veil').classList.toggle('error', error);
    $('veilText').textContent = text;
    const box = $('veilActions');
    box.innerHTML = '';
    for (const { label, run } of actions) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn glass sm';
      b.textContent = label;
      b.onclick = run;
      box.append(b);
    }
  }
  const unveil = () => { $('veil').hidden = true; };

  function resetPlayerUi() {
    stopPlayer();
    S.progress = 0;
    S.duration = 0;
    S.playing = false;
    paintProgress();
    paintStatus('idle');
    $('title').textContent = '';
    $('meta').textContent = '';
    $('plot').textContent = '';
    $('badges').innerHTML = '';
    $('poster').removeAttribute('src');
    $('backdrop').style.backgroundImage = '';
    hideResume();
  }

  function renderAbout() {
    const i = S.info || {};
    const heading = i.title || 'Untitled';
    $('title').textContent = S.type === 'tv' && S.season && !S.whole
      ? `${heading} · S${S.season}E${S.episode}${i.episode_title ? ` · ${i.episode_title}` : ''}`
      : heading;
    $('meta').textContent = [i.year, i.runtime ? `${i.runtime} min` : '', (i.genres || []).slice(0, 3).join(', '), i.rating ? `★ ${Number(i.rating).toFixed(1)}` : '']
      .filter(Boolean).join('  ·  ');
    $('plot').textContent = i.overview || '';
    $('badges').innerHTML = '';
    if (i.poster) $('poster').src = img(i.poster, 'w342');
    const pref = store.get('vidsrc.quality', '');
    const quality = isCine() ? (pref ? `${pref}p` : 'Auto') : isVidsrc() ? i.quality || 'Auto' : 'Auto';
    $('qualityBtn').textContent = quality;
    $('qualityNow').textContent = quality;
    const art = i.backdrop || i.still || i.poster;
    if (art) $('backdrop').style.backgroundImage = `url("${img(art, 'w1280').replace(/"/g, '')}")`;
    if (art) ambient(art);
    document.title = `${heading} · Nebula`;
  }

  function remember() {
    const i = S.info || {};
    const list = store.json(C.KEYS.recent, []).filter((x) => !(x.id === S.id && x.type === S.type));
    list.unshift({
      id: S.id, type: S.type, media: S.type, imdb_id: i.imdb_id, tmdb_id: i.tmdb_id, title: i.title, poster: i.poster,
      backdrop: i.backdrops?.[0] || i.backdrop || null,
      season: S.type === 'tv' && !S.whole ? S.season : null, episode: S.type === 'tv' && !S.whole ? S.episode : null,
      progress: Math.round(S.progress), duration: Math.round(S.duration), at: Date.now()
    });
    store.set(C.KEYS.recent, JSON.stringify(list.slice(0, 40)));
  }

  /* -------------------------------------------------------------- resume */

  /* The resume question: a full-screen card over the film's backdrop.
   * Resolves to 'continue' (also after the countdown) or 'restart'. */
  function askResume(seconds, data) {
    const box = $('resumeAsk');
    const art = img(S.info?.backdrops?.[0] || S.info?.backdrop || S.overviewItem?.backdrops?.[0] || '', 'w1280');
    const total = Number(S.info?.runtime) * 60 || 0;
    $('resumeArt').style.backgroundImage = art ? `url("${art.replace(/"/g, '')}")` : '';
    $('resumeTitle').textContent = S.type === 'tv' && S.season ? `${titleOf(S.info || {})} · S${S.season} E${S.episode}` : titleOf(S.info || data || {});
    $('resumeWhere').textContent = total ? `You stopped at ${C.clock(seconds)} of ${C.clock(total)}` : `You stopped at ${C.clock(seconds)}`;
    $('resumeBar').style.width = total ? `${Math.min(100, (seconds / total) * 100)}%` : '0%';
    box.hidden = false;
    box.classList.remove('counting');
    void box.offsetWidth;
    box.classList.add('counting');
    $('resumeGo').focus();
    return new Promise((resolve) => {
      let left = 3;
      $('resumeCount').textContent = String(left);
      const tick = setInterval(() => {
        left -= 1;
        $('resumeCount').textContent = String(Math.max(left, 0));
        if (left <= 0) done('continue');
      }, 1000);
      function done(choice) {
        clearInterval(tick);
        box.hidden = true;
        $('resumeGo').onclick = $('resumeRestart').onclick = null;
        sfx(choice === 'restart' ? 'tick' : 'play');
        resolve(choice);
      }
      $('resumeGo').onclick = () => done('continue');
      $('resumeRestart').onclick = () => done('restart');
    });
  }

  function showResume(seconds) {
    $('resumeAt').textContent = C.clock(seconds);
    $('resume').hidden = false;
    $('resume').dataset.at = String(seconds);
  }
  function hideResume() { $('resume').hidden = true; }

  $('resumeYes').onclick = () => {
    const at = Number($('resume').dataset.at) || 0;
    hideResume();
    if (S.ready) send(`seek${Math.floor(at)}`);
    else load({ startAt: at });
  };
  $('resumeNo').onclick = () => {
    hideResume();
    store.set(currentKey(), '');
    if (S.ready) send('seek0');
    toast('Starting from the beginning.');
  };

  /* ------------------------------------------------------------ controls */

  function send(action, value) {
    const frame = $('screen');
    if (!S.origin || !frame.contentWindow || !remote()) return false;
    if (isCine()) {
      // Translate VidSrc-style actions to CineSrc commands.
      const step = /^seek([+-])(d+)$/.exec(action);
      const abs = /^seek(d+)$/.exec(action);
      const command = action === 'play' ? ['play'] : action === 'pause' ? ['pause']
        : action === 'mute' ? ['setMuted', [true]] : action === 'unmute' ? ['setMuted', [false]]
          : step ? ['seek', [Math.max(0, S.progress + Number(step[1] + step[2]))]]
            : abs ? ['seek', [Number(abs[1])]]
              : action === 'rate' ? ['setPlaybackRate', [Math.min(2, Number(value) || 1)]] : null;
      if (!command) return false;
      frame.contentWindow.postMessage({ type: 'cinesrc:command', command: command[0], args: command[1] || [] }, S.origin);
      return true;
    }
    const message = { player: true, action };
    if (value !== undefined) message.value = value;
    frame.contentWindow.postMessage(message, S.origin);
    return true;
  }

  function setDeckEnabled(on, note) {
    S.ready = on;
    $('deck').dataset.ready = String(on);
    document.querySelectorAll('[data-ctl]').forEach((el) => { el.disabled = !on; });
    $('track').setAttribute('aria-disabled', String(!on));
    if (note !== undefined) $('deckNote').textContent = note;
    $('deckNote').hidden = on;
  }

  function paintProgress() {
    const d = S.duration || 0;
    const pct = d ? Math.min(100, (S.progress / d) * 100) : 0;
    $('trackFill').style.width = `${pct}%`;
    $('trackKnob').style.left = `${pct}%`;
    $('now').textContent = C.clock(S.progress);
    $('dur').textContent = C.clock(d);
    $('track').setAttribute('aria-valuemax', String(Math.round(d)));
    $('track').setAttribute('aria-valuenow', String(Math.round(S.progress)));
    $('track').setAttribute('aria-valuetext', `${C.clock(S.progress)} of ${C.clock(d)}`);
  }

  function paintStatus(status) {
    $('statusPill').textContent = status;
    $('statusPill').dataset.status = status;
    S.playing = status === 'playing';
    $('toggle').classList.toggle('on', S.playing);
    $('toggle').setAttribute('aria-label', S.playing ? 'Pause' : 'Play');
  }

  const rates = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3, 4];
  $('rate').innerHTML = rates.map((r) => `<option value="${r}">${r}×</option>`).join('');
  function currentRate() { return Number(store.get(C.KEYS.rate, '1')) || 1; }
  function setRate(rate, { silent = false } = {}) {
    const r = Math.max(0.25, Math.min(4, Number(rate) || 1));
    store.set(C.KEYS.rate, String(r));
    if (![...$('rate').options].some((o) => Number(o.value) === r)) $('rate').add(new Option(`${r}×`, String(r)));
    $('rate').value = String(r);
    paintSpeed();
    if (send('rate', r) && !silent) toast(`Speed ${r}×`);
  }
  function paintSpeed() {
    const r = currentRate();
    $('speedBtn').textContent = `${r}×`;
    $('speedList').querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.rate) === r));
  }
  $('speedList').innerHTML = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((r) => `<button type="button" data-rate="${r}">${r === 1 ? 'Normal' : `${r}×`}</button>`).join('');
  $('speedList').onclick = (e) => {
    const b = e.target.closest('[data-rate]');
    if (!b) return;
    if (!S.ready && remote()) toast('Speed applies once the video is playing.', 'warn');
    setRate(b.dataset.rate);
    closePop();
  };
  function closePop() { $('speedPop').hidden = true; $('speedBtn').classList.remove('on'); }
  $('speedBtn').onclick = (e) => {
    e.stopPropagation();
    const open = $('speedPop').hidden;
    $('speedPop').hidden = !open;
    $('speedBtn').classList.toggle('on', open);
  };
  document.addEventListener('click', (e) => { if (!e.target.closest('.pop-wrap')) closePop(); });
  $('rate').value = String(currentRate());
  paintSpeed();
  $('rate').onchange = () => setRate($('rate').value);
  $('slower').onclick = () => setRate(C.stepRate(currentRate(), -1));
  $('faster').onclick = () => setRate(C.stepRate(currentRate(), 1));

  $('toggle').onclick = () => send(S.playing ? 'pause' : 'play');
  $('mute').onclick = () => {
    S.muted = !S.muted;
    send(S.muted ? 'mute' : 'unmute');
    $('mute').classList.toggle('on', S.muted);
  };
  document.querySelectorAll('[data-action]').forEach((b) => {
    b.onclick = () => {
      send(b.dataset.action);
      const step = /^seek([+-])(\d+)$/.exec(b.dataset.action);
      if (step) { S.progress = Math.max(0, S.progress + Number(step[1] + step[2])); paintProgress(); }
      if (b.dataset.action === 'seek0') { S.progress = 0; paintProgress(); }
    };
  });
  $('jump').onsubmit = (e) => {
    e.preventDefault();
    const seconds = C.parseClock($('jumpTo').value);
    if (seconds === null) return toast('Enter seconds or a time like 1:23:45.', 'bad');
    send(`seek${Math.floor(seconds)}`);
    S.progress = seconds;
    paintProgress();
    $('jumpTo').value = '';
  };
  // Seek by clicking / dragging the progress track.
  function trackSeconds(event) {
    const r = $('track').getBoundingClientRect();
    return Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)) * (S.duration || 0);
  }
  $('track').addEventListener('pointermove', (e) => {
    if (!S.duration) return;
    const r = $('track').getBoundingClientRect();
    $('trackTip').textContent = C.clock(trackSeconds(e));
    $('trackTip').style.left = `${Math.max(0, Math.min(r.width, e.clientX - r.left))}px`;
  });
  $('track').addEventListener('click', (e) => {
    if (!S.ready || !S.duration) return;
    const t = trackSeconds(e);
    send(`seek${Math.floor(t)}`);
    S.progress = t;
    paintProgress();
  });
  $('track').addEventListener('keydown', (e) => {
    if (!S.ready) return;
    if (e.key === 'ArrowRight') { send('seek+5'); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { send('seek-5'); e.preventDefault(); }
  });
  $('full').onclick = () => {
    const stage = $('stage');
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen?.().catch(() => toast('Fullscreen is not allowed here.', 'warn'));
  };

  /* ------------------------------------------------------- player events */

  let lastSave = 0;

  /** CineSrc events → the PLAYER_EVENT shape the rest of the player understands. */
  function cineEvent(msg) {
    const kind = msg.type.slice(8);
    if (kind === 'error') {
      toast('The player hit a problem loading this stream.', 'bad', [{ label: 'Reload', run: () => load({ startAt: S.progress }) }]);
      return null;
    }
    if (kind === 'nextepisode' && msg.season && msg.episode) {
      return { type: 'PLAYER_EVENT', data: { player_status: 'playing', player_progress: 0, player_duration: S.duration,
        player_info: { season: msg.season, episode: msg.episode } } };
    }
    const status = { ready: 'paused', play: 'playing', timeupdate: 'playing', pause: 'paused', seeked: 'seeked', ended: 'completed', loadedmetadata: 'paused' }[kind];
    if (!status) return null;
    if (kind === 'timeupdate' && S.status === 'paused') S.status = 'playing';
    return { type: 'PLAYER_EVENT', data: { player_status: status, player_progress: Number(msg.currentTime ?? S.progress) || 0,
      player_duration: Number(msg.duration ?? S.duration) || 0, player_info: { season: S.season, episode: S.episode } } };
  }
  window.addEventListener('message', (event) => {
    if (event.source === parent && event.data?.type === 'online-state') return applyParentState(event.data.settings);
    // Nebula tools (sleep timer) can pause playback through the wrapper.
    if (event.source === parent && event.data?.type === 'online-control' && ['pause', 'play', 'mute', 'unmute'].includes(event.data.action)) return send(event.data.action);
    if (event.source === parent && event.data?.type === 'online-merge-list' && Array.isArray(event.data.items)) return void mergeOldList(event.data.items);
    if (event.source === parent && event.data?.type === 'online-tab' && ['home', 'movie', 'tv', 'anime', 'continue'].includes(event.data.tab)) {
      stopPlayer();
      showView('browse');
      return setTab(event.data.tab);
    }
    if (event.source !== $('screen').contentWindow) return;
    let msg = event.data;
    // CineSrc's Back button and server choice.
    if (msg?.type === 'cinesrc:close' && event.origin === S.origin) return $('back').click();
    if (msg?.type === 'cinesrc:sourceused' && event.origin === S.origin && /^[\w.-]{1,40}$/.test(String(msg.sourceId || ''))) store.set('vidsrc.server', String(msg.sourceId));
    if (msg && typeof msg.type === 'string' && msg.type.startsWith('cinesrc:')) msg = cineEvent(msg);
    if (!msg || msg.type !== 'PLAYER_EVENT' || !msg.data) return;
    const d = msg.data;
    const status = String(d.player_status || '');
    if (!['playing', 'paused', 'completed', 'seeked'].includes(status)) return;

    if (!S.ready) {
      setDeckEnabled(true);
      unveil();
      clearTimeout(S.loadTimer);
      setRate(currentRate(), { silent: true });
    }
    // The whole-show picker (and autonext) can change the episode under us.
    const info = d.player_info || {};
    if (S.type === 'tv' && info.season && info.episode && (Number(info.season) !== S.season || Number(info.episode) !== S.episode)) {
      S.season = Number(info.season);
      S.episode = Number(info.episode);
      clearUpnext();
      store.set(`last_${S.id}`, JSON.stringify({ season: S.season, episode: S.episode }));
      renderAbout();
      renderEpisodes();
    }
    if (Number.isFinite(Number(d.player_progress))) S.progress = Math.max(0, Number(d.player_progress));
    if (Number(d.player_duration) > 0) S.duration = Number(d.player_duration);
    paintStatus(status);
    paintProgress();

    if (status === 'playing' || status === 'paused' || status === 'seeked') {
      const now = Date.now();
      if (status !== 'playing' || now - lastSave > 4000) {
        lastSave = now;
        if (S.progress > 5 && S.duration && S.progress < S.duration - 30) store.set(currentKey(), String(Math.floor(S.progress)));
        else if (S.duration && S.progress >= S.duration - 30) store.set(currentKey(), '');
        remember();
      }
      if (status === 'playing') hideResume();
    }
    if (status === 'completed') {
      store.set(currentKey(), '');
      remember();
      if (S.type === 'tv' && $('autonext').checked) startUpnext();
    }
  });

  /* ------------------------------------------------------------ up next */

  function nextEp() {
    return S.info?.seasons ? C.nextEpisode(S.info.seasons, S.season, S.episode) : { season: S.season, episode: S.episode + 1 };
  }

  function startUpnext() {
    const next = nextEp();
    if (!next) return toast('That was the last episode.', 'good');
    clearUpnext();
    let left = 10;
    $('upnextTitle').textContent = `Season ${next.season}, episode ${next.episode}`;
    $('upnext').hidden = false;
    const ring = $('upnextRing');
    ring.style.transition = 'none';
    ring.style.strokeDashoffset = '0';
    requestAnimationFrame(() => {
      ring.style.transition = 'stroke-dashoffset 10s linear';
      ring.style.strokeDashoffset = '100.5';
    });
    $('upnextCount').textContent = String(left);
    S.upnextTimer = setInterval(() => {
      left -= 1;
      $('upnextCount').textContent = String(left);
      if (left <= 0) goEpisode(next.season, next.episode);
    }, 1000);
  }
  function clearUpnext() {
    clearInterval(S.upnextTimer);
    $('upnext').hidden = true;
  }
  $('upnextNow').onclick = () => { const n = nextEp(); if (n) goEpisode(n.season, n.episode); };
  $('upnextCancel').onclick = clearUpnext;

  /* ----------------------------------------------------------- episodes */

  async function seasonDetail(n) {
    const key = `${S.id}:${n}`;
    if (!S.seasonCache.has(key)) {
      S.seasonCache.set(key, api(`/catalog/season/${S.info?.imdb_id || S.id}/${n}`).catch(() => ({ episodes: [] })));
    }
    return S.seasonCache.get(key);
  }

  async function renderEpisodes() {
    const seasons = (S.info?.seasons || []).filter((s) => s.season > 0);
    const sel = $('season');
    const target = S.season || 1;
    sel.innerHTML = (seasons.length ? seasons : [{ season: target }])
      .map((s) => `<option value="${s.season}" ${s.season === target ? 'selected' : ''}>Season ${s.season}${s.episodes ? ` · ${s.episodes} ep` : ''}${s.quality ? ` · ${esc(s.quality)}` : ''}</option>`).join('');
    $('wholeShow').checked = S.whole;
    $('prevEp').disabled = S.whole || !C.previousEpisode(seasons, S.season, S.episode);
    $('nextEp').disabled = S.whole || (seasons.length ? !C.nextEpisode(seasons, S.season, S.episode) : false);
    await paintEpisodeList(Number(sel.value));
  }

  async function paintEpisodeList(n) {
    const box = $('eps');
    const seasonInfo = (S.info?.seasons || []).find((s) => s.season === n);
    box.innerHTML = '<li class="loading">Loading episodes…</li>';
    const detail = await seasonDetail(n);
    if (Number($('season').value) !== n) return;
    let eps = (detail.episodes || []).map((e) => ({ n: e.episode_number, name: e.name, still: e.still, air: e.air_date }));
    const count = seasonInfo?.last_episode || seasonInfo?.episodes || 0;
    if (!eps.length && count) eps = Array.from({ length: count }, (_, i) => ({ n: i + 1 }));
    const playable = (e) => !count || e.n <= count;
    box.innerHTML = eps.map((e, i) => {
      const key = C.progressKey(resumeId(), n, e.n);
      const watched = Number(store.get(key, '0')) > 0;
      const current = !S.whole && S.season === n && S.episode === e.n;
      return `<li style="--i:${i % 16}"><button type="button" data-ep="${e.n}" class="${current ? 'current' : ''}" ${playable(e) ? '' : 'disabled title="Not available yet"'}>
        <span class="thumb">${e.still ? `<img loading="lazy" src="${esc(img(e.still, 'w300'))}" alt="">` : ''}<b>${e.n}</b></span>
        <span class="ep-copy"><strong>${esc(e.name || `Episode ${e.n}`)}</strong><small>${esc(e.air || '')}${watched ? ' · in progress' : ''}</small></span>
      </button></li>`;
    }).join('') || '<li class="loading">No episode list. Use the provider picker.</li>';
    box.querySelector('.current')?.scrollIntoView({ block: 'nearest' });
  }

  function goEpisode(season, episode) {
    clearUpnext();
    S.whole = false;
    S.season = Number(season);
    S.episode = Number(episode);
    S.progress = 0;
    load({ fresh: true });
  }

  $('season').onchange = () => paintEpisodeList(Number($('season').value));
  $('eps').onclick = (e) => {
    const b = e.target.closest('[data-ep]');
    if (b && !b.disabled) goEpisode($('season').value, b.dataset.ep);
  };
  $('prevEp').onclick = () => { const p = C.previousEpisode(S.info?.seasons, S.season, S.episode); if (p) goEpisode(p.season, p.episode); };
  $('nextEp').onclick = () => { const n = nextEp(); if (n) goEpisode(n.season, n.episode); };
  $('wholeShow').onchange = () => {
    S.whole = $('wholeShow').checked;
    if (S.whole && !isVidsrc()) {
      toast('The whole-show picker is a VidSrc feature.', 'warn');
      S.whole = false;
      $('wholeShow').checked = false;
      return;
    }
    load({ fresh: true });
  };

  /* -------------------------------------------------- playback settings */

  $('autonext').checked = store.get(C.KEYS.autonext, query.get('autonext') ?? '1') !== '0';
  $('autoplay').checked = store.get(C.KEYS.autoplay, query.get('autoplay') ?? '0') === '1';
  $('autonext').onchange = () => { store.set(C.KEYS.autonext, $('autonext').checked ? '1' : '0'); if (S.type === 'tv') rebuild('autonext setting'); };
  $('autoplay').onchange = () => {
    store.set(C.KEYS.autoplay, $('autoplay').checked ? '1' : '0');
    if ($('autoplay').checked && $('mirror').value !== 'custom') toast('Official domains still show a play button first. Direct autoplay needs a custom domain.', 'warn');
    rebuild('autoplay setting');
  };

  /* ------------------------------------------------- provider + mirrors */

  function renderMirrors() {
    const saved = store.get(C.KEYS.host, '');
    const mirrors = config.vidsrc.mirrors;
    $('mirror').innerHTML = mirrors.map((m, i) => `<option value="${esc(m)}">${esc(new URL(m).host)}${i === 0 ? ' · default' : ''}</option>`).join('') +
      '<option value="custom">Custom domain…</option>';
    $('customHost').value = store.get(C.KEYS.customHost, '');
    $('mirror').value = saved === 'custom' || mirrors.includes(saved) ? saved : mirrors[0];
    $('customBox').hidden = $('mirror').value !== 'custom';
  }

  function switchProvider(name) {
    $('provider').value = name;
    store.set(C.KEYS.provider, name);
    syncProviderUi();
    rebuild(name === '2embed' ? 'provider (2Embed)' : 'provider (VidSrc)');
  }

  function syncProviderUi() {
    const vs = isVidsrc();
    $('panel').classList.toggle('cine', isCine());
    $('qualityPref').value = store.get('vidsrc.quality', '');
    $('mirror').disabled = !vs;
    $('panel').classList.toggle('no-vidsrc', !vs);
  }

  function nextMirror() {
    const options = [...$('mirror').options].map((o) => o.value).filter((v) => v !== 'custom');
    const i = options.indexOf($('mirror').value);
    $('mirror').value = options[(i + 1) % options.length];
    store.set(C.KEYS.host, $('mirror').value);
    rebuild('mirror');
  }

  $('provider').onchange = () => switchProvider($('provider').value);
  $('qualityPref').onchange = () => { store.set('vidsrc.quality', $('qualityPref').value); renderAbout(); rebuild('quality'); };
  $('mirror').onchange = () => {
    $('customBox').hidden = $('mirror').value !== 'custom';
    store.set(C.KEYS.host, $('mirror').value);
  };
  $('applySource').onclick = () => {
    if ($('mirror').value === 'custom') {
      const host = selectedHost();
      if (!host) return toast('Enter a custom domain that starts with https://.', 'bad');
      store.set(C.KEYS.customHost, host);
    }
    rebuild('source');
  };

  /* ------------------------------------------------------------ panes */

  function selectPane(name) {
    document.querySelectorAll('#seg [data-pane]').forEach((b) => b.classList.toggle('active', b.dataset.pane === name));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === name));
  }
  $('seg').onclick = (e) => { const b = e.target.closest('[data-pane]'); if (b) selectPane(b.dataset.pane); };

  function openDrawer(pane) {
    selectPane(pane);
    $('scrim').hidden = false;
    requestAnimationFrame(() => { $('panel').classList.add('open'); $('scrim').classList.add('open'); });
    if (pane === 'episodes') $('eps').querySelector('.current')?.scrollIntoView({ block: 'center' });
  }
  function closeDrawer() {
    $('panel').classList.remove('open');
    $('scrim').classList.remove('open');
    setTimeout(() => { if (!$('panel').classList.contains('open')) $('scrim').hidden = true; }, 350);
  }
  const drawerOpen = () => $('panel').classList.contains('open');
  $('ccBtn').onclick = () => (drawerOpen() && $('seg').querySelector('.active')?.dataset.pane === 'subs' ? closeDrawer() : openDrawer('subs'));
  $('qualityBtn').onclick = () => openDrawer('source');
  $('epBtn').onclick = () => openDrawer('episodes');
  $('moreBtn').onclick = () => openDrawer('playback');
  $('drawerClose').onclick = closeDrawer;
  $('scrim').onclick = closeDrawer;
  $('applySubs').addEventListener('click', closeDrawer);
  $('applySource').addEventListener('click', closeDrawer);
  $('eps').addEventListener('click', (e) => { if (e.target.closest('[data-ep]')) closeDrawer(); });

  /* ---------------------------------------------------------- keyboard */

  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); openSearch(); return; }
    if ($('watch').hidden) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' && (drawerOpen() || !$('speedPop').hidden)) e.stopPropagation();
    const map = {
      k: () => $('toggle').click(), ' ': () => $('toggle').click(), j: () => send('seek-10'), l: () => send('seek+10'),
      m: () => $('mute').click(), f: () => $('full').click(), '[': () => $('slower').click(), ']': () => $('faster').click(),
      n: () => S.type === 'tv' && $('nextEp').click(), p: () => S.type === 'tv' && $('prevEp').click(),
      c: () => $('ccBtn').click(),
      escape: () => { if (drawerOpen()) closeDrawer(); else if (!$('speedPop').hidden) closePop(); else if (!$('upnext').hidden) clearUpnext(); }
    };
    if (map[k]) { e.preventDefault(); map[k](); }
  });

  /* --------------------------------------------- Nebula profile bridge */

  // Nebula keeps a copy of these settings per profile, so a new loopback port
  // (if the preferred one is taken) does not lose them.
  function applyParentState(settings) {
    if (!settings || typeof settings !== 'object') return;
    let changed = false;
    for (const [key, value] of Object.entries(settings)) {
      if (typeof value !== 'string' || store.get(key, null) !== null) continue;
      try { localStorage.setItem(ns(key), value); changed = true; } catch { /* ignore */ }
    }
    if (changed) {
      renderLangs();
      renderCustomSub();
      $('rate').value = String(currentRate());
    }
  }

  /* -------------------------------------------------------------- boot */

  /** Follow Nebula's accent (mono / crimson / graphite). The player stays dark. */
  function applyAccent() {
    const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim() : null);
    let accent = hex(query.get('accent'));
    let ink = hex(query.get('ink'));
    if (!accent) return;
    const lum = (c) => { const n = parseInt(c.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
    if (lum(accent) < 0.18) { accent = '#f5f5f5'; ink = '#000000'; } // dark mono accent from the light theme
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--ink', ink || (lum(accent) > 0.6 ? '#000000' : '#ffffff'));
  }

  /** Nebula's Preferences win once after they change (pv = change time). */
  function applyNebulaPrefs() {
    const pv = Number(query.get('pv')) || 0;
    if (!pv || pv <= Number(store.get('vidsrc.pv', '0'))) return;
    if (query.get('ds_lang')) store.set(C.KEYS.dsLang, query.get('ds_lang'));
    if (query.get('autonext')) store.set(C.KEYS.autonext, query.get('autonext') === '0' ? '0' : '1');
    if (query.get('provider')) store.set(C.KEYS.provider, query.get('provider'));
    store.set('vidsrc.pv', String(pv));
  }

  async function boot() {
    if (query.get('embedded') === '1') document.body.classList.add('embedded');
    if (KIDS) {
      document.body.classList.add('kids');
      document.querySelector('#tabs [data-tab="upcoming"]')?.remove();
    }
    applyAccent();
    applyNebulaPrefs();
    try {
      Object.assign(config, await api('/config'));
    } catch { /* offline: keep defaults */ }
    if (!config.vidsrc.enabled) {
      $('provider').value = 'cinesrc';
      $('provider').querySelector('[value="vidsrc"]').disabled = true;
    } else {
      const chosen = store.get(C.KEYS.provider, query.get('provider') || 'cinesrc');
      $('provider').value = ['cinesrc', 'vidsrc', '2embed'].includes(chosen) ? chosen : 'cinesrc';
    }
    renderMirrors();
    syncProviderUi();
    renderLangs();
    renderCustomSub();
    setDeckEnabled(false);
    if (parent !== window) parent.postMessage({ type: 'online-read' }, '*');
    requestAnimationFrame(moveInk);
    window.addEventListener('resize', moveInk);

    const id = query.get('id');
    if (id && C.idKind(id)) {
      S.tab = query.get('type') === 'tv' ? 'tv' : 'movie';
      document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.tab));
      requestAnimationFrame(moveInk);
      await openTitle({
        type: query.get('type'),
        id,
        season: Number(query.get('season')) || null,
        episode: Number(query.get('episode')) || null
      });
    } else {
      loadCatalog(1);
    }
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
  smoothWheel(window, () => matchMedia('(prefers-reduced-motion: reduce)').matches);

  window.NebulaPlayer = { openOverview, showView, state: S, store, send, load, rebuild, openTitle, precheckSubtitle, toast, langsState };
  boot();
})();

/* Motion: images fade in once loaded instead of popping in (see player.css). */
(() => {
  const watch = (img) => {
    if (img.dataset.mSeen) return;
    img.dataset.mSeen = '1';
    if (img.complete && img.naturalWidth) return;
    img.classList.add('m-wait');
    const done = () => { img.classList.remove('m-wait'); if (img.naturalWidth) img.classList.add('m-shown'); };
    // Never leave a picture invisible if its load event is missed.
    setTimeout(() => img.classList.remove('m-wait'), 4000);
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  };
  const scan = (node) => (node.tagName === 'IMG' ? watch(node) : node.querySelectorAll?.('img').forEach(watch));
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) scan(n);
  }).observe(document.body, { childList: true, subtree: true });
  scan(document.body);
})();
