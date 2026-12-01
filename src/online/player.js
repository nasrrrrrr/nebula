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
    tab: 'movie',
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

  function cardHtml(item, i) {
    const poster = img(item.poster);
    const year = item.year || item.first_air_year || String(item.release_date || item.first_air_date || '').slice(0, 4);
    const title = item.title || item.name || item.show_title || 'Untitled';
    const sub = item.season ? `S${item.season} · E${item.episode}` : year;
    const pct = item.progress && item.duration ? Math.min(100, (item.progress / item.duration) * 100) : 0;
    return `<button class="card" type="button" data-i="${i}" style="--i:${i % 20}">
      <div class="art">${poster ? `<img loading="lazy" decoding="async" src="${esc(poster)}" alt="">` : `<span class="ph">${esc(title.slice(0, 1))}</span>`}
        ${item.quality ? `<span class="q">${esc(item.quality)}</span>` : ''}
        ${item.vote_average ? `<span class="score">★ ${Number(item.vote_average).toFixed(1)}</span>` : ''}
        <span class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        ${pct ? `<span class="bar"><i style="width:${pct}%"></i></span>` : ''}
      </div>
      <strong>${esc(title)}</strong><small>${esc(sub || '')}</small>
    </button>`;
  }

  function setTab(tab) {
    S.tab = tab;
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

  async function loadCatalog(page, append = false) {
    const serial = ++S.catalogSerial;
    const tab = S.tab;
    $('windowChips').hidden = Boolean(S.q) || !['movie', 'tv'].includes(tab);
    $('more').hidden = true;
    if (!append) {
      $('cards').innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="card skel" style="--i:${i}"><div class="art"></div><strong></strong><small></small></div>`).join('');
    }
    $('catalogStatus').textContent = '';
    try {
      let items = [];
      let pages = 1;
      if (tab === 'continue') {
        items = store.json(C.KEYS.recent, []);
        $('shelfTitle').textContent = 'Continue watching';
      } else if (S.q) {
        const media = tab === 'tv' ? 'tv' : 'movie';
        const data = await api(`/catalog/search/${media}?${new URLSearchParams({ q: S.q, page })}`);
        items = data.results || [];
        pages = data.total_pages || 1;
        $('shelfTitle').textContent = `Results for “${S.q}”`;
      } else if (tab === 'episodes') {
        const data = await api(`/latest/episodes/page-${page}`);
        items = (data.result || []).map((x) => ({ ...x, title: x.show_title, media: 'tv' }));
        pages = data.pages || 1;
        $('shelfTitle').textContent = 'Newly added episodes';
      } else {
        const data = await api(`/catalog/trending/${tab}?${new URLSearchParams({ time_window: S.window, page })}`);
        items = data.results || [];
        pages = data.total_pages || 1;
        $('shelfTitle').textContent = tab === 'tv' ? 'Trending shows' : 'Trending movies';
      }
      if (serial !== S.catalogSerial) return;
      items = items.filter((x) => x && (x.imdb_id || x.tmdb_id) && x.adult !== true)
        .map((x) => ({ ...x, media: x.media || (tab === 'continue' ? x.type : tab === 'episodes' ? 'tv' : tab) }));
      S.page = page;
      S.pages = Number(pages) || 1;
      const start = append ? S.items.length : 0;
      S.items = append ? S.items.concat(items) : items;
      const html = items.map((x, i) => cardHtml(x, start + i)).join('');
      if (append) $('cards').insertAdjacentHTML('beforeend', html);
      else $('cards').innerHTML = html;
      $('more').hidden = tab === 'continue' || page >= S.pages;
      if (!S.items.length) {
        $('catalogStatus').textContent = tab === 'continue' ? 'Nothing in progress yet. Titles you start appear here.' : 'No titles found.';
      }
      if (!append && !S.q && (tab === 'movie' || tab === 'tv')) setHero(items.slice(0, 6));
      else if (!append) $('hero').hidden = true;
    } catch (error) {
      if (serial !== S.catalogSerial) return;
      if (!append) $('cards').innerHTML = '';
      $('catalogStatus').textContent = 'The catalog could not load.';
      toast(error.status === 404 ? 'VidSrc is disabled on this server.' : 'Could not reach the catalog. Check your connection.', 'bad', [{ label: 'Retry', run: () => loadCatalog(page, append) }]);
    }
  }

  function setHero(items) {
    S.heroItems = items.filter((x) => x.backdrops?.length || x.poster);
    clearInterval(S.heroTimer);
    if (!S.heroItems.length) { $('hero').hidden = true; return; }
    $('hero').hidden = false;
    $('heroDots').innerHTML = S.heroItems.map((_, i) => `<button type="button" data-dot="${i}" aria-label="Slide ${i + 1}"></button>`).join('');
    showHero(0);
    S.heroTimer = setInterval(() => showHero(S.heroIndex + 1), 9000);
  }

  function showHero(i) {
    const list = S.heroItems;
    if (!list.length) return;
    S.heroIndex = (i + list.length) % list.length;
    const item = list[S.heroIndex];
    const art = img(item.backdrops?.[0] || item.poster, 'w1280');
    const layer = document.createElement('div');
    layer.className = 'layer';
    layer.style.backgroundImage = `url("${art.replace(/"/g, '')}")`;
    $('heroArt').append(layer);
    requestAnimationFrame(() => layer.classList.add('in'));
    setTimeout(() => { while ($('heroArt').children.length > 2) $('heroArt').firstElementChild.remove(); }, 1400);
    const copy = $('hero').querySelector('.hero-copy');
    copy.classList.remove('swap');
    void copy.offsetWidth;
    copy.classList.add('swap');
    $('heroEyebrow').textContent = `${S.tab === 'tv' ? 'Trending show' : 'Trending movie'} · #${S.heroIndex + 1}`;
    $('heroTitle').textContent = item.title || item.name;
    $('heroMeta').textContent = [item.year || item.first_air_year, (item.genres || []).slice(0, 3).join(' · '), item.vote_average ? `★ ${Number(item.vote_average).toFixed(1)}` : ''].filter(Boolean).join('  ·  ');
    $('heroPlot').textContent = item.plot || item.overview || '';
    $('heroDots').querySelectorAll('button').forEach((b, n) => b.classList.toggle('active', n === S.heroIndex));
  }

  $('heroDots').onclick = (e) => {
    const dot = e.target.closest('[data-dot]');
    if (!dot) return;
    clearInterval(S.heroTimer);
    showHero(Number(dot.dataset.dot));
  };
  $('heroNext').onclick = () => { clearInterval(S.heroTimer); showHero(S.heroIndex + 1); };
  $('heroPlay').onclick = () => openItem(S.heroItems[S.heroIndex]);

  $('cards').addEventListener('click', (event) => {
    const card = event.target.closest('.card[data-i]');
    if (card) openItem(S.items[Number(card.dataset.i)]);
  });
  $('cards').addEventListener('pointermove', (event) => {
    const card = event.target.closest('.card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${((event.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty('--my', `${((event.clientY - r.top) / r.height) * 100}%`);
  });
  $('more').onclick = () => loadCatalog(S.page + 1, true);
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { showView('browse'); setTab(b.dataset.tab); } };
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
    const kind = C.idKind(text);
    if (kind) {
      openTitle({ type: S.tab === 'tv' ? 'tv' : 'movie', id: text });
      return;
    }
    S.q = text;
    if (S.tab === 'episodes' || S.tab === 'continue') {
      S.tab = 'movie';
      document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'movie'));
      moveInk();
    }
    showView('browse');
    loadCatalog(1);
  };
  $('home').onclick = () => { showView('browse'); if (!S.items.length) loadCatalog(1); };
  $('back').onclick = () => { stopPlayer(); showView('browse'); if (!S.items.length) loadCatalog(1); };

  function openItem(item) {
    if (!item) return;
    const media = item.media === 'tv' || item.type === 'tv' || item.type === 'episode' || item.name || item.show_title ? 'tv' : 'movie';
    openTitle({
      type: media,
      id: item.imdb_id || String(item.tmdb_id || item.id),
      season: item.season ? Number(item.season) : null,
      episode: item.episode ? Number(item.episode) : null
    });
  }

  function showView(name) {
    const apply = () => {
      $('browse').hidden = name !== 'browse';
      $('watch').hidden = name !== 'watch';
      document.body.classList.toggle('watching', name === 'watch');
      window.scrollTo({ top: 0 });
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply);
    else apply();
  }

  /* ======================================================== watch / embed */

  const provider = () => (config.vidsrc.enabled ? $('provider').value : '2embed');
  const isVidsrc = () => provider() === 'vidsrc';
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

  async function openTitle({ type, id, season = null, episode = null }) {
    if (!C.idKind(id)) return toast('Use an IMDb ID (tt…) or a numeric TMDB ID.', 'bad');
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
      if (isVidsrc()) actions.push({ label: 'Use 2Embed', run: () => switchProvider('2embed') });
      veil(error.status === 400 ? error.message : 'The provider could not be reached. It may be down or blocked on your network.', actions, true);
      toast(error.status === 400 ? error.message : 'Provider unreachable. Try another mirror or 2Embed.', 'bad');
      return;
    }
    if (serial !== S.serial) return;
    S.info = { ...(S.info || {}), ...data };
    if (fresh) {
      const resumeAt = initial || Number(store.get(currentKey(), '0')) || 0;
      if (resumeAt > 15) showResume(resumeAt);
    }
    renderAbout();
    if (S.type === 'tv') renderEpisodes();
    if (!data.available || !data.embed_url) {
      const actions = [];
      if (isVidsrc() && data.alternatives?.['2embed']) actions.push({ label: 'Try 2Embed', run: () => switchProvider('2embed') });
      veil(`${data.title || 'This title'} is not available from ${isVidsrc() ? 'VidSrc' : '2Embed'}${S.season ? ` (S${S.season}E${S.episode})` : ''}.`, actions, true);
      setDeckEnabled(false, 'Nothing to control yet.');
      return;
    }
    // Saved progress key may change once the IMDb ID is known.
    S.progress = start;
    S.duration = 0;
    S.ready = false;
    paintProgress();
    paintStatus('loading');
    setDeckEnabled(false, isVidsrc()
      ? 'Press play in the video to unlock these controls.'
      : '2Embed uses its own on-screen controls. Switch source to VidSrc for these controls.');
    S.origin = new URL(data.embed_url).origin;
    const frame = $('screen');
    frame.src = data.embed_url;
    clearTimeout(S.loadTimer);
    S.loadTimer = setTimeout(() => {
      if (serial !== S.serial) return;
      veil('The player is taking a long time. The host may be slow or blocked.', [
        { label: 'Keep waiting', run: () => unveil() },
        ...(isVidsrc() && config.vidsrc.mirrors.length > 1 ? [{ label: 'Next mirror', run: nextMirror }] : []),
        ...(isVidsrc() ? [{ label: 'Use 2Embed', run: () => switchProvider('2embed') }] : [])
      ], true);
    }, 20000);
    frame.onload = () => {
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
    const quality = isVidsrc() ? i.quality || 'Auto' : 'Auto';
    $('qualityBtn').textContent = quality;
    $('qualityNow').textContent = quality;
    const art = i.backdrop || i.still || i.poster;
    if (art) $('backdrop').style.backgroundImage = `url("${img(art, 'w1280').replace(/"/g, '')}")`;
    document.title = `${heading} · Nebula`;
  }

  function remember() {
    const i = S.info || {};
    const list = store.json(C.KEYS.recent, []).filter((x) => !(x.id === S.id && x.type === S.type));
    list.unshift({
      id: S.id, type: S.type, media: S.type, imdb_id: i.imdb_id, tmdb_id: i.tmdb_id, title: i.title, poster: i.poster,
      season: S.type === 'tv' && !S.whole ? S.season : null, episode: S.type === 'tv' && !S.whole ? S.episode : null,
      progress: Math.round(S.progress), duration: Math.round(S.duration), at: Date.now()
    });
    store.set(C.KEYS.recent, JSON.stringify(list.slice(0, 40)));
  }

  /* -------------------------------------------------------------- resume */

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
    if (!S.origin || !frame.contentWindow || !isVidsrc()) return false;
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
    if (!S.ready && isVidsrc()) toast('Speed applies once the video is playing.', 'warn');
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
  window.addEventListener('message', (event) => {
    if (event.source === parent && event.data?.type === 'online-state') return applyParentState(event.data.settings);
    // Nebula tools (sleep timer) can pause playback through the wrapper.
    if (event.source === parent && event.data?.type === 'online-control' && ['pause', 'play', 'mute', 'unmute'].includes(event.data.action)) return send(event.data.action);
    if (event.source !== $('screen').contentWindow) return;
    const msg = event.data;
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
    if (e.key === '/') { e.preventDefault(); $('q').focus(); return; }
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
    applyAccent();
    applyNebulaPrefs();
    try {
      Object.assign(config, await api('/config'));
    } catch { /* offline: keep defaults */ }
    if (!config.vidsrc.enabled) {
      $('provider').value = '2embed';
      $('provider').querySelector('[value="vidsrc"]').disabled = true;
    } else {
      $('provider').value = store.get(C.KEYS.provider, query.get('provider') || 'vidsrc') === '2embed' ? '2embed' : 'vidsrc';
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

  window.NebulaPlayer = { state: S, store, send, load, rebuild, openTitle, precheckSubtitle, toast, langsState };
  boot();
})();
