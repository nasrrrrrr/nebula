'use strict';

/* ============================================================== constants */

const api = window.nebula;
const DEMO = Array.isArray(window.CATALOG) ? window.CATALOG : [];

const ICONS = {
  home: '<path d="M4 10.6 12 4l8 6.6V19a1.4 1.4 0 0 1-1.4 1.4h-4.2v-5.6H9.6v5.6H5.4A1.4 1.4 0 0 1 4 19z"/>',
  tv: '<rect x="3" y="6.8" width="18" height="12.2" rx="2.2"/><path d="m8.4 3.2 3.6 3.4 3.6-3.4"/>',
  bookmark: '<path d="M6.4 4.6h11.2v15.8L12 16.4l-5.6 4z"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.4"/><path d="m19.5 19.5-3.3-3.3"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.1"/><circle cx="9" cy="17" r="2.1"/>',
  min: '<path d="M6 12h12"/>',
  max: '<rect x="6" y="6" width="12" height="12" rx="1.4"/>',
  restore: '<rect x="4.6" y="7.4" width="11" height="11" rx="1.4"/><path d="M8.4 7.4V5.4a1.4 1.4 0 0 1 1.4-1.4h7.8A1.4 1.4 0 0 1 19 5.4v7.8a1.4 1.4 0 0 1-1.4 1.4h-2"/>',
  close: '<path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"/>',
  play: '<path d="M8.4 5.6v12.8L18.8 12z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8.6 5.4h2.6v13.2H8.6zM12.8 5.4h2.6v13.2h-2.6z" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5.4v13.2M5.4 12h13.2"/>',
  check: '<path d="m5 12.5 4.6 4.6L19 7.4"/>',
  star: '<path d="m12 3.8 2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.6-.8z"/>',
  back: '<path d="M15 5.4 8.4 12l6.6 6.6"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 13.6V19a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19V8.6A1.6 1.6 0 0 1 5.6 7H11"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  folder: '<path d="M3.4 7.4A2.4 2.4 0 0 1 5.8 5h3.1l2 2.6h7.3a2.4 2.4 0 0 1 2.4 2.4v6.6a2.4 2.4 0 0 1-2.4 2.4H5.8a2.4 2.4 0 0 1-2.4-2.4z"/>',
  refresh: '<path d="M19.8 11.4a7.8 7.8 0 1 0-2.3 5.5"/><path d="M20.2 5v6.2h-6.2"/>',
  trash: '<path d="M4.6 7h14.8"/><path d="M9.6 7V4.8h4.8V7"/><path d="m6.8 7 .9 12.2h8.6L17.2 7"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 1.9"/>',
  film: '<rect x="3.4" y="4.4" width="17.2" height="15.2" rx="2.2"/><path d="M7.6 4.4v15.2M16.4 4.4v15.2M3.4 9.4h4.2M3.4 14.6h4.2M16.4 9.4h4.2M16.4 14.6h4.2"/>',
  key: '<circle cx="8.2" cy="15.8" r="3.4"/><path d="m10.7 13.3 8.1-8.1M15.6 8.4l2 2M17.9 6.1l2 2"/>',
  spark: '<path d="M12 4v3.2M12 16.8V20M4 12h3.2M16.8 12H20M6.4 6.4l2.2 2.2M15.4 15.4l2.2 2.2M17.6 6.4l-2.2 2.2M8.6 15.4l-2.2 2.2"/>',
  layers: '<path d="m12 4 8.4 4.4L12 12.8 3.6 8.4z"/><path d="m3.6 12.6 8.4 4.4 8.4-4.4"/>',
  monitor: '<rect x="3.4" y="4.6" width="17.2" height="12" rx="2"/><path d="M9 20h6M12 16.6V20"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  moon: '<path d="M19.2 14.4A7.6 7.6 0 0 1 9.6 4.8 7.9 7.9 0 1 0 19.2 14.4z"/>',
  volume: '<path d="M4.6 9.4h3l4-3.4v12l-4-3.4h-3z"/><path d="M15.2 9.4a3.6 3.6 0 0 1 0 5.2"/><path d="M17.6 7a7.2 7.2 0 0 1 0 10"/>',
  mute: '<path d="M4.6 9.4h3l4-3.4v12l-4-3.4h-3z"/><path d="m15.8 9.8 4.2 4.4M20 9.8l-4.2 4.4"/>',
  pip: '<rect x="3" y="5" width="18" height="14" rx="2.2"/><rect x="12.2" y="12" width="6.8" height="5" rx="1.1"/>',
  full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  exitfull: '<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>',
  cc: '<rect x="3" y="5.4" width="18" height="13.2" rx="2.4"/><path d="M10.6 10.2a2.4 2.4 0 1 0 0 3.6M16.6 10.2a2.4 2.4 0 1 0 0 3.6"/>',
  rewind: '<path d="M9.8 6.4 4.4 12l5.4 5.6z"/><path d="M19.6 6.4 14.2 12l5.4 5.6z"/>',
  forward: '<path d="M14.2 6.4 19.6 12l-5.4 5.6z"/><path d="M4.4 6.4 9.8 12l-5.4 5.6z"/>',
  chevron: '<path d="m6.6 9.4 5.4 5.2 5.4-5.2"/>',
  chevronRight: '<path d="m9.4 6.6 5.2 5.4-5.2 5.4"/>',
  grid: '<rect x="4" y="4" width="6.6" height="6.6" rx="1.4"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.4"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.4"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.4"/>',
  user: '<circle cx="12" cy="8.4" r="3.8"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>',
  image: '<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="2.2"/><circle cx="9" cy="9.6" r="1.6"/><path d="m4.4 17.4 5-4.6 4.2 4 3-2.8 3.2 3"/>',
  edit: '<path d="M4.6 19.4h4L19 9a2 2 0 0 0-2.8-2.8L5.8 16.6z"/><path d="m14.8 7.6 2.8 2.8"/>',
  info: '<circle cx="12" cy="12" r="8.2"/><path d="M12 11v5.2"/><circle cx="12" cy="7.9" r="0.6" fill="currentColor"/>',
  next: '<path d="M6 5.4 15 12 6 18.6z"/><path d="M18 5.4v13.2"/>'
};

const GENRES = {
  12: 'Adventure', 14: 'Fantasy', 16: 'Animation', 18: 'Drama', 27: 'Horror', 28: 'Action',
  35: 'Comedy', 36: 'History', 37: 'Western', 53: 'Thriller', 80: 'Crime', 99: 'Documentary',
  878: 'Science Fiction', 9648: 'Mystery', 10402: 'Music', 10749: 'Romance', 10751: 'Family',
  10752: 'War', 10770: 'TV Movie', 10759: 'Action & Adventure', 10762: 'Kids', 10763: 'News',
  10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics'
};

// Plain, premium palettes: mono (black/white), crimson (black/red), graphite (gray).
const ACCENTS = [
  { id: 'mono', color: '#f2f2f2', label: 'Mono' },
  { id: 'crimson', color: '#e5383b', label: 'Crimson' },
  { id: 'graphite', color: '#8e8e96', label: 'Graphite' }
];

const AVATARS = ['🪐', '🎬', '🚀', '🦊', '🐼', '🤖', '👾', '🌙', '🎧', '🦄', '🐙', '🍿', '🐯', '🎨'];
const PROFILE_COLORS = ['#f2f2f2', '#c9c9ce', '#8e8e96', '#55555c', '#2a2a2e', '#e5383b', '#9b2226', '#ffffff'];

const KID_BLOCKED_GENRES = new Set([
  'Horror', 'Thriller', 'Crime', 'War', 'War & Politics', 'Soap', 'TV Movie', 'Western'
]);

const POSTER_BASE = 'https://image.tmdb.org/t/p/w342';
const BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

const NAV = [
  {
    label: 'Browse',
    items: [
      { view: 'home', label: 'Home', icon: 'home' },
      { view: 'discover', label: 'Discover', icon: 'grid' },
      { view: 'movies', label: 'Movies', icon: 'film' },
      { view: 'series', label: 'Series', icon: 'tv' },
      { view: 'anime', label: 'Anime', icon: 'spark' }
    ]
  },
  {
    label: 'You',
    items: [
      { view: 'watchlist', label: 'Watchlist', icon: 'bookmark' },
      { view: 'lists', label: 'Collections', icon: 'layers' },
      { view: 'library', label: 'Library', icon: 'folder' },
      { view: 'downloads', label: 'Downloads', icon: 'download' },
      { view: 'history', label: 'History', icon: 'clock' }
    ]
  },
  {
    label: 'System',
    items: [{ view: 'settings', label: 'Settings', icon: 'sliders' }]
  }
];

/* ================================================================ helpers */

const $ = (selector, root = document) => root.querySelector(selector);

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function icon(name, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 16);
  });
}

function prettyName(fileName) {
  return String(fileName)
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/[._]+/g, ' ')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/\b(1080p|720p|2160p|4k|x264|x265|h264|h265|hevc|aac|web[- ]?dl|bluray|brrip|hdtv)\b/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim() || 'Untitled';
}

function formatSize(bytes) {
  if (!bytes || bytes < 0) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

function formatRuntime(minutes) {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m ? `${m}m` : ''}`.trim() : `${m}m`;
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/* ================================================================== state */

let state = null;
let info = null;
let saveTimer = null;
let searchTimer = null;
let loadingKey = null;
let lastView = null;

const ui = {
  view: 'home',
  query: '',
  genre: 'all',
  kind: 'all',
  sort: 'popular',
  detail: null,
  maximized: false,
  collection: null,
  service: null,
  searchKind: 'all',
  wizard: { open: false, step: 0, draft: null },
  editingProfile: null
};

const store = {
  status: 'idle',
  error: '',
  trending: [],
  movies: [],
  series: [],
  anime: [],
  topFilms: [],
  topSeries: [],
  sciFi: [],
  family: [],
  inCinemas: [],
  search: null,
  similarPool: [],
  details: new Map(),
  similar: new Map(),
  providers: [],
  providersStatus: 'idle',
  collection: null,
  collectionLoading: false
};

// TMDB serves 20 results per page and allows up to 500 pages. Every browse
// surface tracks where it is so scrolling can keep pulling the next page.
const TMDB_MAX_PAGE = 500;
const paging = {
  movies: { page: 0, pages: 1, total: 0, key: '' },
  series: { page: 0, pages: 1, total: 0, key: '' },
  anime: { page: 0, pages: 1, total: 0, key: '' },
  collection: { page: 0, pages: 1, total: 0, key: '' },
  service: { page: 0, pages: 1, total: 0, key: '' },
  search: { page: 0, pages: 1, total: 0, key: '' }
};
let pagingBusy = false;

const backStack = [];
const FREE = Array.isArray(window.FREE_FILMS) ? window.FREE_FILMS : [];

function persist(patch) {
  if (patch) state = { ...state, ...patch };
  syncActiveProfile();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api.saveState(state).catch(() => {}), 220);
}

async function persistNow({ required = false } = {}) {
  syncActiveProfile();
  clearTimeout(saveTimer);
  try {
    await api.saveState(state);
  } catch (error) {
    if (required) throw error;
  }
}

/* =============================================================== profiles */

function profileById(id) {
  return (state?.profiles || []).find((profile) => profile.id === id) || null;
}

function activeProfile() {
  // Polish and account scripts can ask before boot() has loaded state.
  if (!state) return null;
  return profileById(state.activeProfileId) || state.profiles?.[0] || null;
}

function profileInitial(profile) {
  const name = String(profile?.name || '?').trim();
  return name ? name[0].toUpperCase() : '?';
}

function avatarHtml(profile, extra = '') {
  if (!profile) return '';
  const style = `background:${esc(profile.color || '#8b8cf7')}`;
  if (profile.photo) {
    return `<span class="avatar ${extra} has-photo" style="${style}"><img src="${esc(profile.photo)}" alt="" /></span>`;
  }
  if (profile.avatar) {
    return `<span class="avatar ${extra}" style="${style}">${esc(profile.avatar)}</span>`;
  }
  return `<span class="avatar ${extra}" style="${style}">${esc(profileInitial(profile))}</span>`;
}

function newProfileId() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

function emptyProfileData() {
  return { watchlist: [], snapshots: {}, progress: {} };
}

// First run (or an upgrade from a single-user install) turns the top-level
// watchlist/progress into the first profile so nothing is lost.
function ensureProfiles() {
  if (!Array.isArray(state.profiles)) state.profiles = [];
  state.profiles = state.profiles.filter((profile) => profile && typeof profile.id === 'string');

  for (const profile of state.profiles) {
    if (!profile.data || typeof profile.data !== 'object') profile.data = emptyProfileData();
    if (!Array.isArray(profile.data.watchlist)) profile.data.watchlist = [];
    if (!profile.data.snapshots || typeof profile.data.snapshots !== 'object') profile.data.snapshots = {};
    if (!profile.data.progress || typeof profile.data.progress !== 'object') profile.data.progress = {};
  }

  if (!state.profiles.length) {
    const id = newProfileId();
    state.profiles = [{
      id,
      name: 'You',
      avatar: '🪐',
      photo: '',
      color: '#c9c9ce',
      kids: false,
      data: {
        watchlist: [...(state.watchlist || [])],
        snapshots: { ...(state.snapshots || {}) },
        progress: { ...(state.progress || {}) }
      }
    }];
    state.activeProfileId = id;
  }

  if (!state.profiles.some((profile) => profile.id === state.activeProfileId)) {
    state.activeProfileId = state.profiles[0].id;
  }

  const active = activeProfile();
  state.watchlist = [...(active?.data.watchlist || [])];
  state.snapshots = { ...(active?.data.snapshots || {}) };
  state.progress = { ...(active?.data.progress || {}) };
}

function syncActiveProfile() {
  const profile = activeProfile();
  if (!profile) return;
  profile.data = {
    ...profile.data,
    watchlist: [...(state.watchlist || [])],
    snapshots: { ...(state.snapshots || {}) },
    progress: { ...(state.progress || {}) }
  };
}

function kidMode() {
  return Boolean(activeProfile()?.kids);
}

// Kids profiles are filtered client-side as well as at request time: TMDB
// certifications are incomplete, so genre/flag blocks are the safety net.
function kidSafe(item) {
  if (!item || !kidMode()) return true;
  if (item.adult) return false;
  if (item.source === 'free') {
    return (item.genres || []).every((genre) => !KID_BLOCKED_GENRES.has(genre));
  }
  return (item.genres || []).every((genre) => !KID_BLOCKED_GENRES.has(genre));
}

function useKidsQuery(params) {
  return kidMode()
    ? { certification_country: 'US', 'certification.lte': 'PG', include_adult: false, ...params }
    : { include_adult: false, ...params };
}

function freeItems() {
  return FREE.map((film) => ({
    id: `free:${film.id}`,
    source: 'free',
    media: 'movie',
    title: film.title,
    year: film.year || null,
    rating: film.rating || null,
    poster: film.archiveId ? `https://archive.org/services/img/${film.archiveId}` : null,
    backdrop: null,
    overview: film.overview || '',
    genres: film.genres || [],
    runtime: film.runtime || null,
    cast: film.cast || [],
    tagline: film.tagline || '',
    streamUrl: `https://archive.org/download/${film.archiveId}/${encodeURIComponent(film.file)}`,
    archiveId: film.archiveId,
    license: film.license || 'Public domain',
    free: true
  })).filter(kidSafe);
}

async function switchProfile(id) {
  const target = profileById(id);
  if (!target) return;
  closeProfileMenu();
  closeProfiles();
  if (id === state.activeProfileId) {
    renderProfileChrome();
    return;
  }

  syncActiveProfile();
  state.activeProfileId = id;
  selectedListId = '';
  state.watchlist = [...(target.data?.watchlist || [])];
  state.snapshots = { ...(target.data?.snapshots || {}) };
  state.progress = { ...(target.data?.progress || {}) };
  persist();
  closeDetail();
  closeTrailer();
  ui.collection = null;
  ui.service = null;
  backStack.length = 0;
  toast(target.kids ? `Kids mode · ${target.name}` : `Watching as ${target.name}`);
  setView('home');
  backStack.length = 0;
  loadingKey = null;
  loadCatalog(true);
}

/* ============================================================== item views */

function hasKey() {
  return Boolean(String(state?.prefs?.tmdbKey || '').trim());
}

function demoItems() {
  return DEMO.map((raw) => ({
    id: `demo:${raw.id}`,
    source: 'demo',
    media: raw.type === 'series' ? 'tv' : 'movie',
    title: raw.title,
    year: raw.year || null,
    rating: raw.rating || null,
    poster: null,
    backdrop: raw.backdrop || null,
    overview: raw.synopsis || '',
    genres: raw.genres || [],
    runtime: raw.runtime || null,
    seasons: raw.seasons || null,
    episodes: raw.episodes || null,
    cast: raw.cast || [],
    trailer: null,
    tagline: raw.tagline || '',
    anime: (raw.genres || []).includes('Animation')
  }));
}

function libraryItems() {
  return (state.files || []).map((file) => ({
    id: `file:${file.path}`,
    source: 'local',
    media: 'local',
    title: prettyName(file.name),
    year: file.mtime ? new Date(file.mtime).getFullYear() : null,
    rating: null,
    poster: null,
    backdrop: null,
    overview: '',
    genres: [],
    runtime: null,
    cast: [],
    path: file.path,
    size: file.size
  }));
}

function fromTmdb(raw, media, extra) {
  const kind = media || raw.media_type;
  if (kind !== 'movie' && kind !== 'tv') return null;
  return {
    id: `tmdb:${kind}:${raw.id}`,
    source: 'tmdb',
    media: kind,
    tmdbId: raw.id,
    title: raw.title || raw.name || 'Untitled',
    year: (raw.release_date || raw.first_air_date || '').slice(0, 4) || null,
    rating: raw.vote_average ? Number(raw.vote_average.toFixed(1)) : null,
    poster: raw.poster_path ? POSTER_BASE + raw.poster_path : null,
    backdrop: raw.backdrop_path ? BACKDROP_BASE + raw.backdrop_path : null,
    overview: raw.overview || '',
    genres: Array.isArray(raw.genres)
      ? raw.genres.map((g) => g.name)
      : (raw.genre_ids || []).map((id) => GENRES[id]).filter(Boolean),
    runtime: raw.runtime || null,
    seasons: raw.number_of_seasons || null,
    episodes: raw.number_of_episodes || null,
    cast: [],
    trailer: null,
    popularity: raw.popularity || 0,
    adult: Boolean(raw.adult),
    tagline: raw.tagline || '',
    anime: Boolean(extra?.anime)
  };
}

function findItem(id) {
  if (!id) return null;
  const pools = [
    store.trending,
    store.movies,
    store.series,
    store.anime,
    store.topFilms,
    store.topSeries,
    store.search || [],
    store.similarPool,
    store.collection || []
  ];
  for (const pool of pools) {
    const hit = pool.find((item) => item.id === id);
    if (hit) return hit;
  }
  const free = freeItems().find((item) => item.id === id);
  if (free) return free;
  const local = libraryItems().find((item) => item.id === id);
  if (local) return local;
  const demo = demoItems().find((item) => item.id === id);
  if (demo) return demo;
  return state.snapshots?.[id] || null;
}

function snapshot(item) {
  const { id, source, media, tmdbId, title, year, rating, poster, backdrop, overview, streamUrl } = item;
  return {
    id, source, media, tmdbId, title, year, rating, poster, backdrop, overview,
    streamUrl: streamUrl || null,
    path: source === 'local' ? item.path : undefined,
    adult: Boolean(item.adult),
    free: Boolean(item.free),
    runtime: item.runtime || null,
    tagline: item.tagline || '',
    genres: item.genres || [],
    anime: Boolean(item.anime),
    cast: []
  };
}

function isSaved(id) {
  return (state.watchlist || []).includes(id);
}

function progressPct(id) {
  const entry = state.progress?.[id];
  if (!entry || !entry.duration) return 0;
  return Math.min(100, Math.max(0, Math.round((entry.seconds / entry.duration) * 100)));
}

function metaLine(item) {
  return [
    item.year,
    item.media === 'tv' ? 'Series' : item.media === 'local' ? 'Local' : 'Film',
    item.runtime ? formatRuntime(item.runtime) : item.seasons ? `${item.seasons} season${item.seasons === 1 ? '' : 's'}` : null
  ].filter(Boolean).join(' · ');
}

/* ------------------------------------------------------------- where to watch */

const PROVIDER_LOGO = 'https://image.tmdb.org/t/p/w92';

const PROVIDER_GROUPS = [
  { key: 'free', label: 'Free' },
  { key: 'ads', label: 'Free with ads' },
  { key: 'flatrate', label: 'Stream' },
  { key: 'rent', label: 'Rent' },
  { key: 'buy', label: 'Buy' }
];

function watchRegion() {
  const fromApp = String(info?.region || '').toUpperCase();
  if (/^[A-Z]{2}$/.test(fromApp)) return fromApp;
  const parts = String(navigator.language || 'en-US').split('-');
  const code = (parts[1] || '').toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : 'US';
}

function parseProviders(data) {
  const all = data?.['watch/providers']?.results;
  if (!all || typeof all !== 'object') return null;

  const region = watchRegion();
  const entry = all[region] || all.US;
  if (!entry) return null;

  const groups = PROVIDER_GROUPS.map((group) => ({
    ...group,
    items: (Array.isArray(entry[group.key]) ? entry[group.key] : [])
      .filter((provider) => provider && provider.provider_name)
      .map((provider) => ({
        name: provider.provider_name,
        logo: provider.logo_path ? PROVIDER_LOGO + provider.logo_path : null
      }))
  })).filter((group) => group.items.length);

  if (!groups.length) return null;
  return { region, link: entry.link || null, groups };
}

function bestProvider(providers) {
  for (const key of ['free', 'ads', 'flatrate']) {
    const group = providers.groups.find((entry) => entry.key === key);
    if (group && group.items.length) return { ...group.items[0], link: providers.link };
  }
  return null;
}

/* ================================================================ catalog */

const ANIME_QUERY = {
  with_genres: '16',
  with_origin_country: 'JP',
  sort_by: 'popularity.desc',
  'vote_count.gte': 25
};

function normalizeAnime(raw, media) {
  const item = fromTmdb(raw, media, { anime: true });
  return item && item.poster ? item : null;
}

function mapResults(result, media) {
  if (!result?.ok) return [];
  return (result.data.results || [])
    .map((raw) => fromTmdb(raw, media))
    .filter(Boolean)
    .filter(kidSafe);
}

/* ------------------------------------------------------------- paging */

function pageCount(data) {
  return Math.max(1, Math.min(TMDB_MAX_PAGE, Number(data?.total_pages) || 1));
}

function pageState(result, items) {
  return {
    page: result?.ok ? 1 : 0,
    pages: pageCount(result?.data),
    total: Number(result?.data?.total_results) || items.length,
    key: ''
  };
}

function resetPaging(kind, extra = {}) {
  paging[kind] = { page: 0, pages: 1, total: 0, key: '', ...extra };
}

function appendUnique(target, items) {
  const seen = new Set(target.map((item) => item.id));
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      target.push(item);
    }
  }
}

function hasMorePages(state) {
  return Boolean(state && state.page > 0 && state.page < state.pages);
}

function loadMoreHtml(kind, state, loaded) {
  if (!hasKey() || !state || state.page <= 0) return '';
  const count = state.total
    ? `${loaded.toLocaleString()} of ${state.total.toLocaleString()} titles`
    : `${loaded.toLocaleString()} titles`;
  if (!hasMorePages(state)) {
    return `<div class="load-more"><span class="load-more-end">End of shelf · ${count}</span></div>`;
  }
  return `<div class="load-more">
    <button class="btn ghost" data-act="load-more">${icon('plus', 14)} Load more</button>
    <span class="load-more-count">${count}</span>
  </div>`;
}

async function loadBrowsePage(view, page, mode = 'replace') {
  const kids = kidMode();
  let items = [];
  let pages = 0;
  let total = 0;

  if (view === 'movies') {
    const result = await api.tmdb(
      kids ? '/discover/movie' : '/movie/popular',
      kids ? useKidsQuery({ sort_by: 'popularity.desc', 'vote_count.gte': 60, page }) : { page }
    );
    if (!result.ok) return false;
    items = mapResults(result, 'movie');
    pages = pageCount(result.data);
    total = Number(result.data?.total_results) || items.length;
  } else if (view === 'series') {
    const result = await api.tmdb(
      kids ? '/discover/tv' : '/tv/popular',
      kids
        ? useKidsQuery({ certification_country: 'US', 'certification.lte': 'TV-PG', sort_by: 'popularity.desc', 'vote_count.gte': 40, page })
        : { page }
    );
    if (!result.ok) return false;
    items = mapResults(result, 'tv');
    pages = pageCount(result.data);
    total = Number(result.data?.total_results) || items.length;
  } else if (view === 'anime') {
    const [tv, film] = await Promise.all([
      api.tmdb('/discover/tv', { ...ANIME_QUERY, page }),
      api.tmdb('/discover/movie', { ...ANIME_QUERY, page })
    ]);
    if (!tv.ok && !film.ok) return false;
    const seen = new Set();
    items = [
      ...(tv.ok ? (tv.data.results || []).map((raw) => normalizeAnime(raw, 'tv')) : []),
      ...(film.ok ? (film.data.results || []).map((raw) => normalizeAnime(raw, 'movie')) : [])
    ].filter((item) => {
      if (!item || seen.has(item.id) || !kidSafe(item)) return false;
      seen.add(item.id);
      return true;
    });
    pages = Math.max(pageCount(tv.data), pageCount(film.data));
    total = (Number(tv.data?.total_results) || 0) + (Number(film.data?.total_results) || 0);
  } else {
    return false;
  }

  const target = view === 'movies' ? store.movies : view === 'series' ? store.series : store.anime;
  if (mode === 'replace') target.length = 0;
  appendUnique(target, items);
  paging[view] = { page, pages, total, key: '' };
  return true;
}

async function loadSearchPage(page, text, mode = 'replace') {
  const result = await api.tmdb('/search/multi', { query: text, include_adult: false, page });
  if (!result.ok || ui.query.trim() !== text) return false;

  const remote = (result.data.results || [])
    .map((raw) => fromTmdb(raw))
    .filter(Boolean)
    .filter(kidSafe);
  const localMatches = page === 1 ? matchLocalSearch(text) : [];

  if (mode === 'replace' || !Array.isArray(store.search)) store.search = [];
  appendUnique(store.search, [...localMatches, ...remote]);
  const offlineCount = store.search.filter((item) => item.source !== 'tmdb').length;
  const remoteCount = Number(result.data?.total_results) || 0;
  paging.search = {
    page,
    pages: pageCount(result.data),
    total: Math.max(store.search.length, remoteCount + offlineCount),
    key: text
  };
  return true;
}

async function loadCollectionPage(page, mode = 'replace') {
  const collection = ui.collection;
  if (!collection) return false;
  const token = `${collection.id}|${collection.media}`;

  const params = {
    sort_by: 'popularity.desc',
    'vote_count.gte': 40,
    ...collection.params,
    page
  };
  if (collection.media === 'tv' && params.sort_by === 'primary_release_date.desc') {
    params.sort_by = 'first_air_date.desc';
  } else if (collection.media === 'movie' && params.sort_by === 'first_air_date.desc') {
    params.sort_by = 'primary_release_date.desc';
  }
  if (kidMode() && collection.media === 'tv') params['certification.lte'] = 'TV-PG';

  const result = await api.tmdb(`/discover/${collection.media}`, useKidsQuery(params));
  if (!result.ok) return false;
  if (!ui.collection || `${ui.collection.id}|${ui.collection.media}` !== token) return false;

  const items = mapResults(result, collection.media);
  if (mode === 'replace' || !Array.isArray(store.collection)) store.collection = [];
  appendUnique(store.collection, items);
  paging.collection = {
    page,
    pages: pageCount(result.data),
    total: Number(result.data?.total_results) || store.collection.length,
    key: token
  };
  return true;
}

async function loadServicePage(page, mode = 'replace') {
  const provider = ui.service;
  if (!provider) return false;
  const token = String(provider.provider_id);

  const result = await api.tmdb('/discover/movie', useKidsQuery({
    with_watch_providers: token,
    watch_region: watchRegion(),
    sort_by: 'popularity.desc',
    'vote_count.gte': 20,
    page
  }));
  if (!result.ok) return false;
  if (!ui.service || String(ui.service.provider_id) !== token) return false;

  const items = mapResults(result, 'movie');
  if (mode === 'replace' || !Array.isArray(store.collection)) store.collection = [];
  appendUnique(store.collection, items);
  paging.service = {
    page,
    pages: pageCount(result.data),
    total: Number(result.data?.total_results) || store.collection.length,
    key: token
  };
  return true;
}

async function loadMore() {
  if (pagingBusy || !hasKey()) return;

  let kind = null;
  if (ui.query.trim()) kind = 'search';
  else if (['movies', 'series', 'anime'].includes(ui.view)) kind = ui.view;
  else if (ui.view === 'collection') kind = 'collection';
  else if (ui.view === 'service') kind = 'service';
  if (!kind) return;

  const current = paging[kind];
  if (!hasMorePages(current)) return;
  const next = current.page + 1;
  const query = ui.query.trim();

  pagingBusy = true;
  const ok =
    kind === 'search' ? await loadSearchPage(next, query, 'append')
      : kind === 'collection' ? await loadCollectionPage(next, 'append')
        : kind === 'service' ? await loadServicePage(next, 'append')
          : await loadBrowsePage(kind, next, 'append');
  pagingBusy = false;

  if (!ok) toast('Could not load more titles', 'bad');
  render();
}

async function loadCatalog(force = false) {
  const key = String(state.prefs.tmdbKey || '').trim();
  if (!key) {
    store.status = 'demo';
    store.trending = [];
    store.movies = [];
    store.series = [];
    store.anime = [];
    store.topFilms = [];
    store.topSeries = [];
    store.sciFi = [];
    store.family = [];
    store.inCinemas = [];
    store.providers = [];
    store.providersStatus = 'off';
    for (const kind of Object.keys(paging)) resetPaging(kind);
    loadingKey = null;
    render();
    return;
  }

  if (!force && loadingKey === key && store.trending.length) return;
  loadingKey = key;
  store.status = 'loading';
  resetPaging('search');
  resetPaging('collection');
  resetPaging('service');
  render();

  const kids = kidMode();
  const movieRoute = kids ? '/discover/movie' : '/movie/popular';
  const movieParams = kids ? useKidsQuery({ sort_by: 'popularity.desc', 'vote_count.gte': 60 }) : undefined;
  const tvRoute = kids ? '/discover/tv' : '/tv/popular';
  const tvParams = kids
    ? { certification_country: 'US', 'certification.lte': 'TV-PG', sort_by: 'popularity.desc', 'vote_count.gte': 40, include_adult: false }
    : undefined;
  const topFilmRoute = kids ? '/discover/movie' : '/movie/top_rated';
  const topFilmParams = kids
    ? useKidsQuery({ sort_by: 'vote_average.desc', 'vote_count.gte': 600 })
    : undefined;

  const [trending, movies, series, animeTv, animeFilm, topFilms, topSeries, sciFi, family, cinemas] = await Promise.all([
    api.tmdb('/trending/all/week'),
    api.tmdb(movieRoute, movieParams),
    api.tmdb(tvRoute, tvParams),
    api.tmdb('/discover/tv', ANIME_QUERY),
    api.tmdb('/discover/movie', ANIME_QUERY),
    api.tmdb(topFilmRoute, topFilmParams),
    api.tmdb('/tv/top_rated'),
    api.tmdb('/discover/movie', useKidsQuery({ with_genres: '878', sort_by: 'popularity.desc', 'vote_count.gte': 200 })),
    api.tmdb('/discover/movie', useKidsQuery({ with_genres: '10751|16', sort_by: 'popularity.desc', 'vote_count.gte': 150 })),
    api.tmdb('/movie/now_playing')
  ]);

  if (!trending.ok || !movies.ok || !series.ok) {
    store.status = 'error';
    store.error = (trending.error || movies.error || series.error || 'unknown').toString();
    render();
    return;
  }

  store.trending = mapResults(trending).slice(0, 20);
  store.movies = mapResults(movies, 'movie');
  store.series = mapResults(series, 'tv');
  paging.movies = pageState(movies, store.movies);
  paging.series = pageState(series, store.series);

  const animeSeen = new Set();
  store.anime = [
    ...(animeTv.ok ? (animeTv.data.results || []).map((raw) => normalizeAnime(raw, 'tv')) : []),
    ...(animeFilm.ok ? (animeFilm.data.results || []).map((raw) => normalizeAnime(raw, 'movie')) : [])
  ]
    .filter((item) => {
      if (!item || animeSeen.has(item.id) || !kidSafe(item)) return false;
      animeSeen.add(item.id);
      return true;
    })
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 60);
  paging.anime = {
    page: 1,
    pages: Math.max(pageCount(animeTv.data), pageCount(animeFilm.data)),
    total: (Number(animeTv.data?.total_results) || 0) + (Number(animeFilm.data?.total_results) || 0),
    key: ''
  };

  store.topFilms = mapResults(topFilms, 'movie').slice(0, 20);
  store.topSeries = mapResults(topSeries, 'tv').slice(0, 20);
  store.sciFi = mapResults(sciFi, 'movie').slice(0, 20);
  store.family = mapResults(family, 'movie').slice(0, 20);
  store.inCinemas = mapResults(cinemas, 'movie').slice(0, 20);

  store.status = 'ready';
  render();
  loadProviders();
}

async function runSearch(query) {
  const text = query.trim();
  if (!text) return;

  if (!hasKey() || text.length < 2) {
    store.search = matchLocalSearch(text);
    resetPaging('search', { key: text });
    store.status = 'ready';
    render();
    return;
  }

  store.status = 'searching';
  store.search = [];
  resetPaging('search', { key: text });
  render();

  const ok = await loadSearchPage(1, text, 'replace');
  if (ui.query.trim() !== text) return;

  if (!ok) {
    store.search = matchLocalSearch(text);
    store.status = 'ready';
    toast('Online search is unavailable', 'bad');
    render();
    return;
  }

  store.status = 'ready';
  render();
}

/* ------------------------------------------------------- streaming services */

const PROVIDER_SHORT = {
  'Amazon Prime Video': 'Prime Video',
  'Amazon Video': 'Prime Video',
  'Disney Plus': 'Disney+',
  'Apple TV Plus': 'Apple TV+',
  'HBO Max': 'Max',
  'Paramount Plus': 'Paramount+',
  'Peacock Premium': 'Peacock',
  'Hulu': 'Hulu'
};

function providerShortName(name) {
  return PROVIDER_SHORT[name] || name;
}

function providerLogo(provider, size = 'w92') {
  if (!provider?.logo_path) return '';
  return `https://image.tmdb.org/t/p/${size}${provider.logo_path}`;
}

async function loadProviders(force = false) {
  if (!hasKey()) {
    store.providersStatus = 'off';
    return;
  }
  if (!force && store.providersStatus === 'ready') return;

  store.providersStatus = 'loading';
  const result = await api.tmdb('/watch/providers/movie', { watch_region: watchRegion() });
  if (!result.ok) {
    store.providersStatus = 'error';
    return;
  }

  const seen = new Set();
  store.providers = (result.data.results || [])
    .filter((provider) => provider && provider.provider_name && provider.logo_path)
    .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
    .filter((provider) => {
      if (seen.has(provider.provider_id)) return false;
      seen.add(provider.provider_id);
      return true;
    })
    .slice(0, 16);
  store.providersStatus = 'ready';

  if (ui.view === 'home' || ui.view === 'discover' || ui.view === 'service') render();
}

/* -------------------------------------------------------------- collections */

const STUDIO_COLLECTIONS = [
  { id: 'marvel', title: 'Marvel', sub: 'Heroes, teams and multiverses', color: '#e8382f', params: { with_companies: '420|7505' } },
  { id: 'dc', title: 'DC', sub: 'Gotham, Krypton and beyond', color: '#2a6fd6', params: { with_companies: '429|9993|128064' } },
  { id: 'pixar', title: 'Pixar', sub: 'Computer-animated originals', color: '#4f9bd9', params: { with_companies: '3' } },
  { id: 'ghibli', title: 'Studio Ghibli', sub: 'Hand-drawn wonder', color: '#2f9e6b', params: { with_companies: '10342' } },
  { id: 'a24', title: 'A24', sub: 'Bold, strange and new', color: '#b9b2a5', params: { with_companies: '41077' } },
  { id: 'lucasfilm', title: 'Lucasfilm', sub: 'A galaxy far, far away', color: '#7d8a99', params: { with_companies: '1' } },
  { id: 'dreamworks', title: 'DreamWorks', sub: 'Big animation, bigger laughs', color: '#3b82c4', params: { with_companies: '521' } },
  { id: 'warner', title: 'Warner Bros.', sub: 'A century of pictures', color: '#2f6db3', params: { with_companies: '174' } }
];

const GENRE_COLLECTIONS = [
  { id: 'sci-fi', title: 'Science fiction', params: { with_genres: '878' } },
  { id: 'action', title: 'Action', params: { with_genres: '28' } },
  { id: 'comedy', title: 'Comedy', params: { with_genres: '35' } },
  { id: 'drama', title: 'Drama', params: { with_genres: '18' } },
  { id: 'thriller', title: 'Thriller', params: { with_genres: '53' } },
  { id: 'horror', title: 'Horror', params: { with_genres: '27' } },
  { id: 'romance', title: 'Romance', params: { with_genres: '10749' } },
  { id: 'animation', title: 'Animation', params: { with_genres: '16' } },
  { id: 'documentary', title: 'Documentary', params: { with_genres: '99' } },
  { id: 'family', title: 'Family', params: { with_genres: '10751' } },
  { id: 'mystery', title: 'Mystery', params: { with_genres: '9648' } },
  { id: 'fantasy', title: 'Fantasy', params: { with_genres: '14' } }
];

const MOOD_COLLECTIONS = [
  { id: 'mind-bending', title: 'Mind-bending sci-fi', sub: 'Puzzles, paradoxes and space', params: { with_genres: '878|9648', sort_by: 'vote_average.desc', 'vote_count.gte': 700 } },
  { id: 'cosy', title: 'Cosy animation', sub: 'Comfort watches for a slow night', params: { with_genres: '16|10751', sort_by: 'vote_average.desc', 'vote_count.gte': 400 } },
  { id: 'edge', title: 'Edge of your seat', sub: 'Thrillers that do not let go', params: { with_genres: '53', sort_by: 'vote_average.desc', 'vote_count.gte': 700 } },
  { id: 'date-night', title: 'Date night', sub: 'Romance with a pulse', params: { with_genres: '10749', sort_by: 'popularity.desc', 'vote_count.gte': 250 } },
  { id: 'true-stories', title: 'True stories', sub: 'Documentaries worth your evening', params: { with_genres: '99', sort_by: 'vote_average.desc', 'vote_count.gte': 80 } },
  { id: 'heists', title: 'Heists & cons', sub: 'Everyone is in it for the score', params: { with_genres: '80|53', sort_by: 'popularity.desc', 'vote_count.gte': 300 } }
];

function collectionBySlug(slug) {
  return [...STUDIO_COLLECTIONS, ...GENRE_COLLECTIONS, ...MOOD_COLLECTIONS]
    .find((collection) => collection.id === slug) || null;
}

async function openCollection(collection, options = {}) {
  if (!collection) return;
  if (!options.replace) pushHistory();
  ui.collection = { media: 'movie', sort_by: 'popularity.desc', ...collection };
  ui.view = 'collection';
  ui.query = '';
  ui.genre = 'all';
  ui.kind = 'all';
  store.collection = null;
  store.collectionLoading = true;
  resetPaging('collection', { key: `${collection.id}|${ui.collection.media}` });
  $('#search').value = '';
  render();

  await loadCollectionPage(1, 'replace');
  store.collectionLoading = false;
  if (ui.view === 'collection') render();
}

async function openService(provider, options = {}) {
  if (!provider) return;
  if (!options.replace) pushHistory();
  ui.service = provider;
  ui.view = 'service';
  ui.query = '';
  ui.genre = 'all';
  ui.kind = 'all';
  store.collection = null;
  store.collectionLoading = true;
  resetPaging('service', { key: String(provider.provider_id) });
  $('#search').value = '';
  render();

  await loadServicePage(1, 'replace');
  store.collectionLoading = false;
  if (ui.view === 'service') render();
}

function allLocalItems() {
  const seen = new Set();
  return [...libraryItems(), ...demoItems(), ...freeItems(), ...Object.values(state.snapshots || {})].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return kidSafe(item);
  });
}

function matchLocalSearch(text) {
  const query = text.toLowerCase();
  return allLocalItems().filter((item) =>
    `${item.title} ${(item.genres || []).join(' ')} ${item.year || ''} ${item.path || ''}`.toLowerCase().includes(query));
}

function poolForView() {
  if (ui.view === 'movies') return (hasKey() ? store.movies : demoItems().filter((i) => i.media === 'movie' && !i.anime)).filter(kidSafe);
  if (ui.view === 'series') return (hasKey() ? store.series : demoItems().filter((i) => i.media === 'tv' && !i.anime)).filter(kidSafe);
  if (ui.view === 'anime') return (hasKey() ? store.anime : demoItems().filter((i) => i.anime)).filter(kidSafe);
  if (ui.view === 'library') return libraryItems();
  if (ui.view === 'history') return historyItems();
  if (ui.view === 'watchlist') {
    return (state.watchlist || []).map((id) => findItem(id)).filter(Boolean).filter(kidSafe);
  }
  if (ui.view === 'free') return freeItems();
  return allLocalItems();
}

/* ================================================================ layout */

function navItemHtml(item) {
  const inDiscover = item.view === 'discover' && (ui.view === 'collection' || ui.view === 'service');
  const active = (ui.view === item.view || inDiscover) && !ui.query.trim();
  const count = item.view === 'watchlist' ? (state.watchlist || []).length : 0;
  return `<button class="nav-item ${active ? 'active' : ''}" data-act="view" data-view="${item.view}"
      title="${esc(item.label)}" aria-label="${esc(item.label)}" ${active ? 'aria-current="page"' : ''}>
      ${icon(item.icon, 18)}
      <span class="nav-text">${esc(item.label)}</span>
      ${count ? `<span class="nav-count">${count > 99 ? '99+' : count}</span>` : ''}
    </button>`;
}

function renderNav() {
  $('#nav').innerHTML = NAV.slice(0, 2)
    .map((group) => `<p class="nav-label">${group.label}</p>${group.items.map(navItemHtml).join('')}`)
    .join('');

  $('#nav-foot').innerHTML = `<p class="nav-label">${NAV[2].label}</p>${NAV[2].items.map(navItemHtml).join('')}`;

  const status = $('#side-status');
  if (status) {
    const connected = hasKey() && store.status === 'ready';
    const label = connected ? 'TMDB connected' : hasKey() ? 'Catalog offline' : 'Demo catalog';
    const sub = connected ? 'Live posters & ratings' : hasKey() ? 'Check your key' : 'Add a key in Settings';
    status.className = `side-status ${connected ? 'ok' : ''}`;
    status.innerHTML = `<span class="dot-live"></span><span><b>${label}</b>${sub}</span>`;
  }

  const toggle = $('#theme-toggle');
  if (toggle) {
    const dark = document.body.dataset.theme !== 'light';
    toggle.innerHTML = icon(dark ? 'sun' : 'moon', 16);
    toggle.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
  }
}

function renderProfileChrome() {
  const button = $('#profile-btn');
  const profile = activeProfile();
  if (!button || !profile) return;
  button.innerHTML = avatarHtml(profile, 'avatar-sm');
  button.title = profile.kids
    ? `${profile.name} · kids profile — switch profile`
    : `${profile.name} — switch profile`;
  button.classList.toggle('is-kids', Boolean(profile.kids));
}


function posterHtml(item) {
  if (item.poster) {
    return `<img src="${esc(item.poster)}" alt="" loading="lazy" draggable="false" />`;
  }
  return `<div class="poster-fallback">
      <span>${esc(item.media === 'tv' ? 'Series' : item.media === 'local' ? 'Local' : 'Film')}</span>
      <span>${esc(item.title)}</span>
    </div>`;
}

function tileHtml(item, index = 0) {
  const saved = isSaved(item.id);
  const pct = progressPct(item.id);
  const local = item.source === 'local' && item.path;
  const sub = (local ? [libraryExtension(item), item.size ? formatSize(item.size) : ''] : [item.year, item.media === 'tv' ? 'Series' : null])
    .filter(Boolean).join(' · ');

  return `
    <article class="tile" data-act="open" data-id="${esc(item.id)}" tabindex="0" role="button"
      style="--i:${Math.min(index, 12)}" aria-label="${esc(item.title)}"
      ${local ? `data-format="${esc(libraryExtension(item))}" data-search="${esc(`${item.title} ${item.path}`.toLowerCase())}"` : ''}>
      <div class="poster">
        ${posterHtml(item)}
        <div class="poster-play"><span>${icon('play', 17)}</span></div>
        ${pct ? `<div class="tile-bar"><i style="width:${pct}%"></i></div>` : ''}
        <button class="tile-save ${saved ? 'on' : ''}" data-act="save" data-id="${esc(item.id)}"
          title="${saved ? 'Remove from watchlist' : 'Add to watchlist'}">${icon(saved ? 'check' : 'plus', 13)}</button>
      </div>
      <div class="tile-meta">
        <span class="tile-title">${esc(item.title)}</span>
        <span class="tile-sub">${esc(sub)}</span>
      </div>
    </article>`;
}

let railSeq = 0;

function railHtml(items, compact = false, id = '') {
  if (!items.length) return '';
  const key = id || `rail-${++railSeq}`;
  return `<div class="rail-wrap" data-wrap="${esc(key)}">
    <div class="rail ${compact ? 'compact' : ''}" data-rail="${esc(key)}">
      ${items.map((item, index) => tileHtml(item, index)).join('')}
    </div>
    <button class="rail-btn prev" data-act="rail" data-rail="${esc(key)}" data-dir="-1"
      aria-label="Scroll left" tabindex="-1">${icon('chevron', 15)}</button>
    <button class="rail-btn next" data-act="rail" data-rail="${esc(key)}" data-dir="1"
      aria-label="Scroll right" tabindex="-1">${icon('chevronRight', 15)}</button>
  </div>`;
}

function railSection(title, items, options = {}) {
  if (!items.length) return '';
  return `<section class="section">
    <div class="section-head">
      <div class="section-heading">
        <h2 class="section-title">${esc(title)}</h2>
        ${options.sub ? `<span class="section-sub">${esc(options.sub)}</span>` : ''}
      </div>
      ${options.seeAll ? `<button class="btn text" data-act="view" data-view="${esc(options.seeAll)}">See all</button>`
        : options.collection ? `<button class="btn text" data-act="collection" data-collection="${esc(options.collection)}">See all</button>` : ''}
    </div>
    ${railHtml(items, Boolean(options.compact), options.id)}
  </section>`;
}

function gridHtml(items, empty) {
  if (!items.length) return empty || '';
  return `<div class="grid">${items.map((item, i) => tileHtml(item, i)).join('')}</div>`;
}

function heroHtml(item) {
  if (!item) return '';
  return `
    <section class="hero ${item.backdrop && state.prefs.showArtwork !== false ? 'has-art' : ''}">
      ${item.backdrop && state.prefs.showArtwork !== false ? `<div class="hero-image" style="background-image:url('${esc(item.backdrop)}')"></div>` : '<div class="hero-orbit" aria-hidden="true"></div>'}
      <div class="hero-inner">
        <div class="hero-eyebrow">
          ${icon('spark', 13)} ${esc(item.anime ? 'Anime spotlight' : item.media === 'tv' ? 'Featured series' : 'Featured film')}
        </div>
        <h1 class="hero-title">${esc(item.title)}</h1>
        <div class="hero-meta">
          ${item.rating ? `<span class="rating">${icon('star', 12)} ${item.rating.toFixed(1)}</span><span class="dot"></span>` : ''}
          <span>${esc(metaLine(item))}</span>
          ${item.genres.slice(0, 2).map((genre) => `<span class="dot"></span><span>${esc(genre)}</span>`).join('')}
        </div>
        <p class="hero-overview">${esc(item.overview || 'No overview available yet.')}</p>
        <div class="hero-actions">
          <button class="btn primary" data-act="open" data-id="${esc(item.id)}">${icon('info', 15)} View details</button>
          <button class="btn ghost" data-act="save" data-id="${esc(item.id)}">
            ${icon(isSaved(item.id) ? 'check' : 'plus', 14)} ${isSaved(item.id) ? 'Saved' : 'Watchlist'}
          </button>
        </div>
      </div>
    </section>`;
}

function keyBanner() {
  if (hasKey() && store.status !== 'error') return '';
  if (store.status === 'error') {
    return `<div class="banner">
      <strong>Couldn't reach TMDB.</strong>
      <span>${esc(store.error || 'Check your API key or connection.')}</span>
      <button class="btn text" data-act="view" data-view="settings">Settings</button>
    </div>`;
  }
  return `<div class="banner">
    <strong>Add a TMDB key</strong>
    <span>to browse real films, series and anime with posters, ratings and cast.</span>
    <button class="btn text" data-act="view" data-view="settings">Connect</button>
  </div>`;
}

function skeletonHome() {
  return `<div class="page">
    <div class="sk sk-hero"></div>
    ${[0, 1, 2].map(() => `<div class="sk-head sk"></div>
      <div class="sk-rail">${[0, 1, 2, 3, 4, 5, 6, 7].map(() => '<div class="sk sk-tile"></div>').join('')}</div>`).join('')}
  </div>`;
}

function continueList() {
  return Object.entries(state.progress || {})
    .filter(([, entry]) => entry.duration > 0 && entry.seconds > 10 && entry.seconds / entry.duration < 0.97)
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
    .map(([id]) => findItem(id))
    .filter(Boolean)
    .slice(0, 10);
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Late night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function servicesHtml() {
  if (!hasKey()) {
    return `<div class="services-empty">
      <span>Connect a TMDB key to see which services carry each title in ${esc(watchRegion())}.</span>
      <button class="btn text" data-act="view" data-view="settings">Add key</button>
    </div>`;
  }
  if (store.providersStatus === 'loading' && !store.providers.length) {
    return `<div class="services">${[0, 1, 2, 3, 4, 5, 6, 7].map(() => '<div class="sk sk-service"></div>').join('')}</div>`;
  }
  if (!store.providers.length) {
    return `<div class="services-empty"><span>No streaming data for ${esc(watchRegion())} yet.</span></div>`;
  }
  return `<div class="services">${store.providers.map((provider) => `
    <button class="service-card" data-act="service" data-provider="${provider.provider_id}"
      title="Everything on ${esc(provider.provider_name)}">
      <span class="service-logo"><img src="${esc(providerLogo(provider))}" alt="" loading="lazy" /></span>
      <span class="service-name">${esc(providerShortName(provider.provider_name))}</span>
    </button>`).join('')}</div>`;
}

function brandsHtml(list, compact = false) {
  return `<div class="brands ${compact ? 'compact' : ''}">${list.map((brand) => `
    <button class="brand" style="--brand:${esc(brand.color)}" data-act="collection" data-collection="${esc(brand.id)}">
      <img class="studio-logo" src="../../assets/studios/${esc(brand.id)}.png" alt="" />
      <span class="brand-copy"><strong>${esc(brand.title)}</strong><small>${esc(brand.sub)}</small></span>
      ${icon('chevronRight', 14)}
    </button>`).join('')}</div>`;
}

function viewHome() {
  if (store.status === 'loading') return skeletonHome();

  const ready = hasKey() && store.status === 'ready';
  const anime = (ready ? store.anime : demoItems().filter((i) => i.anime)).filter(kidSafe);
  const movies = (ready ? store.movies : demoItems().filter((i) => i.media === 'movie' && !i.anime)).filter(kidSafe);
  const series = (ready ? store.series : demoItems().filter((i) => i.media === 'tv' && !i.anime)).filter(kidSafe);
  const items = (ready ? store.trending : demoItems()).filter(kidSafe);
  const featured = items.find((item) => item.backdrop) || items[0];
  const watching = continueList().filter(kidSafe);
  const profile = activeProfile();
  const libraryFirst = state.prefs.homeLayout === 'library';
  const resume = railSection('Continue watching', watching, { seeAll: 'history', id: 'continue' });
  const shortcuts = `<div class="home-shortcuts">
    <button data-act="view" data-view="library">${icon('folder', 21)} <span><strong>My library</strong><small>${state.files.length} indexed videos</small></span>${icon('chevronRight', 15)}</button>
    <button data-act="view" data-view="lists">${icon('layers', 21)} <span><strong>My collections</strong><small>${personalLists().length} custom collections</small></span>${icon('chevronRight', 15)}</button>
    <button data-act="shuffle-watchlist">${icon('spark', 21)} <span><strong>Surprise me</strong><small>Pick from the watchlist</small></span>${icon('chevronRight', 15)}</button>
  </div>`;

  return `
    <div class="page home">
      <div class="home-greet">
        <div>
          <p class="home-kicker">${esc(greeting())}${profile ? `, ${esc(profile.name)}` : ''}</p>
          <h2 class="home-title">${profile?.kids ? 'Family night' : 'Home'}</h2>
        </div>
        <div class="home-tools">
          <button class="btn ghost" data-act="pick-video">${icon('play', 14)} Open video</button>
        </div>
      </div>
      ${libraryFirst ? shortcuts + resume + heroHtml(featured) : heroHtml(featured) + shortcuts + resume}
      ${railSection('Free to watch', freeItems(), { sub: 'Public domain · plays right here', seeAll: 'free', id: 'free' })}
      ${keyBanner()}
      ${railSection(ready ? 'Trending this week' : 'In the demo catalog', items, { sub: `${items.length} titles`, id: 'trending' })}
      ${ready && store.providers.length ? `<section class="section">
        <div class="section-head">
          <div class="section-heading">
            <h2 class="section-title">Streaming services</h2>
            <span class="section-sub">What each service carries in ${esc(watchRegion())}</span>
          </div>
          <button class="btn text" data-act="view" data-view="discover">All services</button>
        </div>
        ${servicesHtml()}
      </section>` : ''}
      ${ready ? railSection('In cinemas', store.inCinemas, { sub: 'Now playing', id: 'cinemas' }) : ''}
      ${railSection('Popular films', movies, { seeAll: 'movies', id: 'films' })}
      ${ready ? railSection('Science fiction picks', store.sciFi, { sub: 'For the sci-fi crowd', collection: 'sci-fi', id: 'scifi' }) : ''}
      ${railSection('Anime spotlight', anime, { seeAll: 'anime', id: 'anime' })}
      ${railSection('Popular series', series, { seeAll: 'series', id: 'series' })}
      ${ready ? railSection('Family night', store.family, { sub: 'Animation and family films', collection: 'family', id: 'family' }) : ''}
      <section class="section">
        <div class="section-head">
          <div class="section-heading">
            <h2 class="section-title">Studios & brands</h2>
            <span class="section-sub">Jump straight into a catalogue</span>
          </div>
          <button class="btn text" data-act="view" data-view="discover">All collections</button>
        </div>
        ${brandsHtml(STUDIO_COLLECTIONS.slice(0, 6))}
      </section>
      ${ready ? railSection('Top rated films', store.topFilms, { sub: 'Voted by the community', id: 'topfilms' }) : ''}
      ${ready ? railSection('Top rated series', store.topSeries, { sub: 'Acclaimed television', id: 'topseries' }) : ''}
    </div>`;
}

function emptyState(kind) {
  if (kind === 'history') return `<div class="empty">
    <strong>No playback history yet</strong>
    <p>Videos you play in Nebula will appear here.</p>
    <button class="btn ghost" data-act="pick-video">Open video</button>
  </div>`;
  if (kind === 'library') {
    return `<div class="empty">
      <div class="empty-icon">${icon('folder', 18)}</div>
      <strong>Your library is empty</strong>
      <p>Add folders of video files. Nebula indexes the paths, then plays them directly — nothing is copied or uploaded.</p>
      <div class="empty-actions">
        <button class="btn primary" data-act="add-folder">${icon('plus', 14)} Add folder</button>
      </div>
    </div>`;
  }
  if (kind === 'watchlist') {
    return `<div class="empty">
      <div class="empty-icon">${icon('check', 18)}</div>
      <strong>Nothing saved yet</strong>
      <p>Titles you save appear here, with progress remembered across sessions.</p>
      <div class="empty-actions">
        <button class="btn ghost" data-act="view" data-view="home">Browse</button>
      </div>
    </div>`;
  }
  if (kind === 'anime') {
    return `<div class="empty">
      <div class="empty-icon">${icon('spark', 18)}</div>
      <strong>No anime to show</strong>
      <p>Anime comes from TMDB's Japanese animation catalog. Add a key in Settings to fill this page.</p>
      <div class="empty-actions">
        <button class="btn ghost" data-act="view" data-view="settings">Open settings</button>
      </div>
    </div>`;
  }
  return `<div class="empty">
    <strong>No results</strong>
    <p>Try another title, or clear the search.</p>
  </div>`;
}

function viewBrowse() {
  const copy = {
    movies: { title: 'Movies', sub: 'Popular films' },
    series: { title: 'Series', sub: 'Popular shows' },
    anime: { title: 'Anime', sub: 'Japanese animation, films and series' },
    library: { title: 'Library', sub: 'Videos on this computer' },
    history: { title: 'Playback history', sub: 'Recently played on this profile' },
    watchlist: { title: 'Watchlist', sub: 'Saved for later' }
  }[ui.view];

  const base = poolForView();
  let items = base;

  if (ui.view === 'anime' && ui.kind !== 'all') {
    items = items.filter((item) => item.media === ui.kind);
  }

  if (ui.genre !== 'all') {
    items = items.filter((item) => item.genres.includes(ui.genre));
  }

  if (ui.sort === 'title') items = [...items].sort((a, b) => a.title.localeCompare(b.title));
  else if (ui.sort === 'rating') items = [...items].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else if (ui.sort === 'year') items = [...items].sort((a, b) => String(b.year || '').localeCompare(String(a.year || '')));
  else if (ui.sort === 'size') items = [...items].sort((a, b) => (b.size || 0) - (a.size || 0));

  const genres = [...new Set(base.flatMap((item) => item.genres))].sort();
  const isLibrary = ui.view === 'library';
  const isAnime = ui.view === 'anime';
  const paged = ['movies', 'series', 'anime'].includes(ui.view) ? paging[ui.view] : null;
  const total = paged && paged.total > base.length ? ` of ${paged.total.toLocaleString()}` : '';

  const filterChips = isAnime
    ? `<div class="chips">
        ${[
          { id: 'all', label: 'All' },
          { id: 'tv', label: 'Series' },
          { id: 'movie', label: 'Films' }
        ].map((kind) => `<button class="chip ${ui.kind === kind.id ? 'active' : ''}"
          data-act="kind" data-kind="${kind.id}">${kind.label}</button>`).join('')}
      </div>`
    : genres.length > 1
      ? `<div class="chips">
        <button class="chip ${ui.genre === 'all' ? 'active' : ''}" data-act="genre" data-genre="all">All</button>
        ${genres.map((genre) => `<button class="chip ${ui.genre === genre ? 'active' : ''}"
          data-act="genre" data-genre="${esc(genre)}">${esc(genre)}</button>`).join('')}
      </div>`
      : '';

  return `
    <div class="page">
      <div class="page-head">
        
        <div class="page-heading">
          <h1 class="page-title">${esc(copy.title)}</h1>
          <p class="page-sub">${esc(copy.sub)} · ${items.length}${total}</p>
        </div>
        <div class="page-tools">
          ${ui.view === 'watchlist' && base.length ? '<button class="btn ghost" data-act="shuffle-watchlist">Surprise me</button>' : ''}
          ${isLibrary ? `
            <button class="btn primary" data-act="pick-video">${icon('play', 14)} Open video</button>
            <button class="btn ghost" data-act="add-folder">${icon('plus', 14)} Add folder</button>
            <button class="btn ghost" data-act="rescan" ${state.folders.length ? '' : 'disabled'}>${icon('refresh', 14)} Rescan</button>` : ''}
          ${items.length ? `<select class="select" data-act="sort" aria-label="Sort">
            <option value="popular" ${ui.sort === 'popular' ? 'selected' : ''}>Default</option>
            <option value="rating" ${ui.sort === 'rating' ? 'selected' : ''}>Rating</option>
            <option value="year" ${ui.sort === 'year' ? 'selected' : ''}>Newest</option>
            <option value="title" ${ui.sort === 'title' ? 'selected' : ''}>A–Z</option>
            ${isLibrary ? `<option value="size" ${ui.sort === 'size' ? 'selected' : ''}>Largest files</option>` : ''}
          </select>` : ''}
        </div>
      </div>
      ${filterChips}
      ${isLibrary && items.length ? libraryToolbox(items) : gridHtml(items, emptyState(ui.view))}
      ${paged ? loadMoreHtml(ui.view, paged, base.length) : ''}
    </div>`;
}

function viewSearch() {
  const all = store.search || [];
  const busy = store.status === 'searching';
  const kinds = [
    { id: 'all', label: 'All' },
    { id: 'movie', label: 'Films' },
    { id: 'tv', label: 'Series' },
    { id: 'anime', label: 'Anime' },
    { id: 'local', label: 'Local videos' }
  ];
  const items = ui.searchKind === 'all'
    ? all
    : all.filter((item) => (ui.searchKind === 'anime' ? item.anime : item.media === ui.searchKind));

  return `
    <div class="page">
      <div class="page-head">
        <div class="page-heading">
          <h1 class="page-title">“${esc(ui.query.trim())}”</h1>
          <p class="page-sub">${busy ? 'Searching…' : `${items.length} result${items.length === 1 ? '' : 's'}${paging.search.total > all.length ? ` of ${paging.search.total.toLocaleString()}` : ''}`}</p>
        </div>
      </div>
      ${all.length ? `<div class="chips">${kinds.map((kind) => `<button class="chip ${ui.searchKind === kind.id ? 'active' : ''}"
        data-act="search-kind" data-kind="${kind.id}">${kind.label}</button>`).join('')}</div>` : ''}
      ${busy ? `<div class="empty"><strong>Searching…</strong></div>` : gridHtml(items, emptyState('search'))}
      ${busy ? '' : loadMoreHtml('search', paging.search, all.length)}
    </div>`;
}

function skeletonGrid(count = 12) {
  return `<div class="grid">${Array.from({ length: count }, () => '<div class="sk sk-tile"></div>').join('')}</div>`;
}

function viewFree() {
  const items = freeItems();
  return `
    <div class="page">
      <div class="page-head">
        
        <div class="page-heading">
          <h1 class="page-title">Free films</h1>
          <p class="page-sub">Public domain features · ${items.length}</p>
        </div>
        <div class="page-tools"><span class="free-badge">${icon('check', 12)} No account · no ads</span></div>
      </div>
      <p class="page-note">Every title here is in the public domain and streams from the Internet Archive straight into Nebula's player. Nothing is pirated, and nothing needs a subscription.</p>
      ${gridHtml(items, emptyState('search'))}
    </div>`;
}

function viewDiscover() {
  const genres = GENRE_COLLECTIONS.filter((genre) => !(kidMode() && ['horror', 'thriller'].includes(genre.id)));
  const moods = MOOD_COLLECTIONS.filter((mood) => !(kidMode() && ['edge', 'heists'].includes(mood.id)));
  const genreOptions = Object.entries(GENRES)
    .filter(([id]) => !['10763', '10764', '10767', '10768'].includes(id))
    .sort((a, b) => a[1].localeCompare(b[1]));

  return `
    <div class="page">
      <div class="page-head">
        
        <div class="page-heading">
          <h1 class="page-title">Discover</h1>
          <p class="page-sub">Studios, services, genres and moods</p>
        </div>
      </div>

      <section class="section">
        <div class="section-head">
          <div class="section-heading">
            <h2 class="section-title">Streaming services</h2>
            <span class="section-sub">Tap a logo to see everything it carries in ${esc(watchRegion())}</span>
          </div>
          ${store.providers.length ? `<button class="btn text" data-act="refresh-providers">Refresh</button>` : ''}
        </div>
        ${servicesHtml()}
      </section>

      <section class="section">
        <div class="section-head">
          <div class="section-heading">
            <h2 class="section-title">Studios & brands</h2>
            <span class="section-sub">Marvel, DC, Pixar, Ghibli, A24 and more</span>
          </div>
        </div>
        ${brandsHtml(STUDIO_COLLECTIONS)}
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Genres</h2></div>
        <div class="chips wide">
          ${genres.map((genre) => `<button class="chip" data-act="collection" data-collection="${esc(genre.id)}">${esc(genre.title)}</button>`).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <div class="section-heading">
            <h2 class="section-title">Moods</h2>
            <span class="section-sub">For when you know the feeling, not the title</span>
          </div>
        </div>
        <div class="moods">
          ${moods.map((mood) => `<button class="mood" data-act="collection" data-collection="${esc(mood.id)}">
            <strong>${esc(mood.title)}</strong>
            <span>${esc(mood.sub)}</span>
            ${icon('chevronRight', 16)}
          </button>`).join('')}
        </div>
      </section>

      <section class="set-section builder">
        <h2>Build your own list</h2>
        <p class="set-sub">Pick a type, a genre and a sort — Nebula builds the shelf.</p>
        <div class="builder-row">
          <select id="build-media" class="select" aria-label="Type">
            <option value="movie">Films</option>
            <option value="tv">Series</option>
          </select>
          <select id="build-genre" class="select" aria-label="Genre">
            ${genreOptions.map(([id, label]) => `<option value="${id}" ${id === '878' ? 'selected' : ''}>${esc(label)}</option>`).join('')}
          </select>
          <select id="build-sort" class="select" aria-label="Sort">
            <option value="popularity.desc">Most popular</option>
            <option value="vote_average.desc">Highest rated</option>
            <option value="primary_release_date.desc">Newest</option>
          </select>
          <button class="btn primary" data-act="builder">${icon('spark', 14)} Show me</button>
        </div>
      </section>
    </div>`;
}

function viewCollection() {
  const collection = ui.collection;
  if (!collection) return viewDiscover();
  const items = store.collection || [];
  const brand = STUDIO_COLLECTIONS.find((entry) => entry.id === collection.id);

  return `
    <div class="page">
      <div class="page-head">
        
        <div class="page-heading">
          <h1 class="page-title">${brand ? `<span class="brand-pip" style="--brand:${esc(brand.color)}"></span>` : ''}${esc(collection.title)}</h1>
          <p class="page-sub">${esc(collection.sub || 'Hand-picked for you')}${store.collectionLoading ? '' : ` · ${items.length}`}</p>
        </div>
      </div>
      <div class="chips">
        <button class="chip ${collection.media !== 'tv' ? 'active' : ''}"
          data-act="collection-media" data-media="movie">Films</button>
        <button class="chip ${collection.media === 'tv' ? 'active' : ''}"
          data-act="collection-media" data-media="tv">Series</button>
      </div>
      ${store.collectionLoading ? skeletonGrid() : gridHtml(items, emptyState('search'))}
      ${store.collectionLoading ? '' : loadMoreHtml('collection', paging.collection, items.length)}
    </div>`;
}

function viewService() {
  const service = ui.service;
  if (!service) return viewDiscover();
  const items = store.collection || [];
  return `
    <div class="page">
      <div class="page-head">
        
        <div class="service-head">
          ${service.logo_path ? `<span class="service-logo lg"><img src="${esc(providerLogo(service, 'w154'))}" alt="" /></span>` : ''}
          <div class="page-heading">
            <h1 class="page-title">${esc(providerShortName(service.provider_name))}</h1>
            <p class="page-sub">Popular on this service in ${esc(watchRegion())}</p>
          </div>
        </div>
      </div>
      ${store.collectionLoading ? skeletonGrid() : gridHtml(items, emptyState('search'))}
      ${store.collectionLoading ? '' : loadMoreHtml('service', paging.service, items.length)}
      <p class="page-note">Nebula shows what each service carries. Playback happens on the service — use “Where to watch” on any title to open it.</p>
    </div>`;
}

function viewSettings() {
  const folders = state.folders || [];
  const prefs = state.prefs || {};
  const profiles = state.profiles || [];
  const customAccent = /^#[0-9a-f]{6}$/i.test(prefs.accent || '') ? prefs.accent : '#8b8cf7';

  return `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">Settings</h1>
        </div>
      </div>

      <div class="settings">
        <section class="set-section">
          <h2>Profiles</h2>
          <p class="set-sub">Every profile keeps its own watchlist and progress. Kids profiles hide mature genres and only receive family-friendly results.</p>
          <div class="profile-list">
            ${profiles.map((profile) => `<div class="profile-row ${profile.id === state.activeProfileId ? 'active' : ''}">
              ${avatarHtml(profile, 'avatar-md')}
              <div class="profile-copy">
                <strong>${esc(profile.name)} ${profile.kids ? '<span class="kids-tag">Kids</span>' : ''}</strong>
                <span>${profile.kids ? 'Family-safe catalog' : 'Full catalog'} · ${(profile.data?.watchlist || []).length} saved</span>
              </div>
              ${profile.id === state.activeProfileId
                ? '<span class="profile-current">Current</span>'
                : `<button class="btn ghost" data-act="switch-profile" data-profile="${esc(profile.id)}">Switch</button>`}
              <button class="icon-btn" data-act="edit-profile" data-profile="${esc(profile.id)}" title="Edit profile">${icon('edit', 15)}</button>
            </div>`).join('')}
          </div>
          <button class="btn ghost" data-act="add-profile">${icon('plus', 14)} Add profile</button>
        </section>

        <section class="set-section">
          <h2>Appearance</h2>
          ${preferenceRow('Home layout', 'Choose what appears first on Home.', 'homeLayout', { cinema: 'Featured title', library: 'Library shortcuts' })}
          ${preferenceRow('Sidebar', 'Show labels or make more room for the catalog.', 'sidebar', { full: 'Full', slim: 'Icons only' })}
          ${preferenceRow('Library layout', 'Choose how local videos are displayed.', 'libraryLayout', { grid: 'Grid', list: 'List' })}
          <div class="set-row">
            <div class="set-copy"><strong>Theme</strong><span>Match Windows or choose your own theme.</span></div>
            <div class="set-control">
              <div class="seg">
                <button class="${prefs.theme === 'system' ? 'on' : ''}" data-act="theme" data-theme="system">System</button>
                <button class="${!['light', 'system'].includes(prefs.theme) ? 'on' : ''}" data-act="theme" data-theme="dark">Dark</button>
                <button class="${prefs.theme === 'light' ? 'on' : ''}" data-act="theme" data-theme="light">Light</button>
              </div>
            </div>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Accent</strong><span>Used for progress, selection and the player.</span></div>
            <div class="set-control">
              <div class="swatches">
                ${ACCENTS.map((accent) => `<button class="swatch ${prefs.accent === accent.id ? 'on' : ''}"
                  style="background:${accent.color}" data-act="accent" data-accent="${accent.id}"
                  title="${accent.label}" aria-label="${accent.label}"></button>`).join('')}
                <label class="swatch custom ${/^#[0-9a-f]{6}$/i.test(prefs.accent || '') ? 'on' : ''}" title="Custom colour">
                  <input type="color" id="accent-color" value="${esc(customAccent)}" aria-label="Custom accent colour" />
                </label>
              </div>
            </div>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Card density</strong><span>Compact fits more titles on screen.</span></div>
            <div class="set-control">
              <div class="seg">
                <button class="${prefs.density !== 'compact' ? 'on' : ''}" data-act="density" data-density="cozy">Cozy</button>
                <button class="${prefs.density === 'compact' ? 'on' : ''}" data-act="density" data-density="compact">Compact</button>
              </div>
            </div>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Featured artwork</strong><span>Show movie and series backdrops on Home.</span></div>
            <button class="switch ${prefs.showArtwork !== false ? 'on' : ''}" data-act="toggle" data-key="showArtwork"
              role="switch" aria-label="Featured artwork" aria-checked="${prefs.showArtwork !== false}"></button>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Reduce motion</strong><span>Stops tiles, rails and overlays from animating.</span></div>
            <button class="switch ${prefs.reduceMotion ? 'on' : ''}" data-act="reduce-motion"
              role="switch" aria-checked="${Boolean(prefs.reduceMotion)}"></button>
          </div>
        </section>

        <section class="set-section">
          <h2>Catalog</h2>
          <div class="set-row" style="align-items:flex-start">
            <div class="set-copy">
              <strong>TMDB API key</strong>
              <span>Free from themoviedb.org. Films, series, anime, posters and cast load through it; your key stays on this computer.</span>
            </div>
          </div>
          <div class="field" style="margin-top:10px">
            <input id="key-input" type="password" spellcheck="false" placeholder="Paste your v3 API key"
              value="${esc(prefs.tmdbKey || '')}" />
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button class="btn ghost" data-act="save-key">Save key</button>
            <button class="btn ghost" data-act="test-key">Test</button>
            <button class="btn text" data-act="open-tmdb">Get a key</button>
            <span class="hint" id="key-status"></span>
          </div>
          <p class="hint" style="margin-top:14px">
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </section>

        <section class="set-section">
          <h2>Library</h2>
          ${folders.length
            ? folders.map((folder) => `<div class="folder-row">
                ${icon('folder', 15)}
                <span title="${esc(folder)}">${esc(folder)}</span>
                <button class="btn text" data-act="remove-folder" data-folder="${esc(folder)}">${icon('close', 13)}</button>
              </div>`).join('')
            : `<div class="folder-row"><span>No folders added.</span></div>`}
          <div class="set-row">
            <div class="set-copy"><strong>${state.files.length} videos indexed</strong><span>Paths only — files are never moved.</span></div>
            <div class="set-control">
              <button class="btn ghost" data-act="add-folder">${icon('plus', 14)} Add</button>
              <button class="btn ghost" data-act="rescan" ${folders.length ? '' : 'disabled'}>${icon('refresh', 14)} Rescan</button>
            </div>
          </div>
        </section>

        <section class="set-section">
          <h2>Playback</h2>
          ${preferenceRow('Default playback speed', 'Applied when you open a video.', 'playbackSpeed', Object.fromEntries(RATES.map((rate) => [rate, `${rate}×`])))}
          <div class="set-row">
            <div class="set-copy"><strong>Autoplay next</strong><span>Continue with the next file in the folder.</span></div>
            <button class="switch ${prefs.autoplay ? 'on' : ''}" data-act="toggle" data-key="autoplay"
              role="switch" aria-checked="${Boolean(prefs.autoplay)}"></button>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Auto-load subtitles</strong><span>Picks up a matching .srt or .vtt file next to the video.</span></div>
            <button class="switch ${prefs.subtitles ? 'on' : ''}" data-act="toggle" data-key="subtitles"
              role="switch" aria-checked="${Boolean(prefs.subtitles)}"></button>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Start maximized</strong><span>Applies on the next launch.</span></div>
            <button class="switch ${prefs.startMaximized ? 'on' : ''}" data-act="toggle" data-key="startMaximized"
              role="switch" aria-checked="${Boolean(prefs.startMaximized)}"></button>
          </div>
        </section>

        <section class="set-section">
          <h2>Data</h2>
          <div class="set-row">
            <div class="set-copy"><strong>Watch history</strong><span>${Object.keys(state.progress || {}).length} titles in progress</span></div>
            <button class="btn ghost" data-act="clear-progress">Clear</button>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Watchlist</strong><span>${(state.watchlist || []).length} saved titles</span></div>
            <button class="btn ghost" data-act="clear-watchlist">Empty</button>
          </div>
          <div class="set-row">
            <div class="set-copy"><strong>Setup</strong><span>Re-run the first-run walkthrough.</span></div>
            <button class="btn ghost" data-act="rerun-wizard">Open</button>
          </div>
        </section>

        <section class="set-section">
          <h2>Updates &amp; About</h2>
          <div id="update-settings">${updateSettingsHtml()}</div>
          <div class="set-row">
            <div class="set-copy"><strong>Automatic updates</strong><span>Check and download in the background. Restart when ready.</span></div>
            <button class="switch ${prefs.autoUpdates !== false ? 'on' : ''}" data-act="toggle" data-key="autoUpdates"
              ${updateStatus.phase === 'unsupported' ? 'disabled' : ''} role="switch" aria-label="Automatic updates" aria-checked="${prefs.autoUpdates !== false}"></button>
          </div>
          <button class="btn ghost" data-act="release-notes">What’s new</button>
          <div class="kv"><span>Version</span><span>${esc(info?.version || '1.0.0')}</span></div>
          <div class="kv"><span>Electron</span><span>${esc(info?.electron || '—')}</span></div>
          <div class="kv"><span>Chromium</span><span>${esc(info?.chrome || '—')}</span></div>
          <div class="kv"><span>Settings file</span><span title="${esc(info?.userData || '')}">${esc(info?.userData || '—')}</span></div>
        </section>
      </div>
    </div>`;
}

function render() {
  $('#global-back').disabled = !(backStack.length || ui.query || (ui.view === 'lists' && selectedListId));
  renderNav();
  renderProfileChrome();

  const view = $('#view');
  const scroll = view.scrollTop;
  const railPositions = new Map([...view.querySelectorAll('.rail')].map((rail) => [rail.dataset.rail, rail.scrollLeft]));
  let html = '';

  railSeq = 0;
  if (ui.query.trim()) html = viewSearch();
  else if (ui.view === 'settings') html = viewSettings();
  else if (ui.view === 'home') html = viewHome();
  else if (ui.view === 'discover') html = viewDiscover();
  else if (ui.view === 'collection') html = viewCollection();
  else if (ui.view === 'service') html = viewService();
  else if (ui.view === 'free') html = viewFree();
  else if (ui.view === 'downloads') html = viewDownloads();
  else if (ui.view === 'lists') html = viewPersonalCollections();
  else html = viewBrowse();

  view.innerHTML = html;
  hydrateIcons(view);
  if (ui.view === 'library') bindLibraryResults();

  const renderKey = `${ui.view}|${ui.collection?.id || ''}|${ui.service?.provider_id || ''}|${ui.view === 'lists' ? selectedListId : ''}|${ui.query.trim()}`;
  const page = view.querySelector('.page');
  if (lastView !== renderKey) page?.classList.add('view-enter');
  else for (const rail of view.querySelectorAll('.rail')) {
    rail.scrollTo({ left: railPositions.get(rail.dataset.rail) || 0, behavior: 'instant' });
  }
  view.scrollTo({ top: lastView === renderKey ? scroll : 0, behavior: 'instant' });
  lastView = renderKey;
  syncRailArrows(view);
}

function syncRailArrows(root = $('#view')) {
  if (!root) return;
  root.querySelectorAll('.rail-wrap').forEach((wrap) => {
    const rail = wrap.querySelector('.rail');
    if (!rail) return;
    const max = rail.scrollWidth - rail.clientWidth;
    const scrollable = max > 6;
    wrap.classList.toggle('scrollable', scrollable);
    wrap.classList.toggle('at-start', rail.scrollLeft <= 2);
    wrap.classList.toggle('at-end', rail.scrollLeft >= max - 2);
  });
}

/* ================================================================ detail */

const detailKey = (item) => `${item.media}:${item.tmdbId}`;

function detailFromStore(item) {
  if (item.source !== 'tmdb') return null;
  return store.details.get(detailKey(item)) || null;
}

function mergedItem(item) {
  const data = detailFromStore(item);
  if (!data) return item;

  const videos = (data.videos?.results || []).filter((video) => video.site === 'YouTube');
  const trailer =
    videos.find((video) => video.type === 'Trailer') ||
    videos.find((video) => video.type === 'Teaser') ||
    videos[0] ||
    null;

  return {
    ...item,
    title: data.title || data.name || item.title,
    overview: data.overview || item.overview,
    poster: data.poster_path ? POSTER_BASE + data.poster_path : item.poster,
    backdrop: data.backdrop_path ? BACKDROP_BASE + data.backdrop_path : item.backdrop,
    year: (data.release_date || data.first_air_date || '').slice(0, 4) || item.year,
    rating: data.vote_average ? Number(data.vote_average.toFixed(1)) : item.rating,
    genres: (data.genres || []).map((genre) => genre.name),
    runtime: data.runtime || null,
    seasons: data.number_of_seasons || item.seasons,
    episodes: data.number_of_episodes || item.episodes,
    cast: (data.credits?.cast || []).slice(0, 8).map((person) => person.name),
    trailer: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    trailerKey: trailer?.key || null,
    trailerName: trailer?.name || null,
    providers: parseProviders(data),
    tagline: data.tagline || item.tagline || ''
  };
}

function similarHtml(item) {
  if (item.source !== 'tmdb') return '';
  const items = store.similar.get(detailKey(item)) || [];
  if (!items.length) return '';
  return `<div class="detail-more">
      <p class="section-title">More like this</p>
      ${railHtml(items, true)}
    </div>`;
}

function providersHtml(item) {
  if (item.source !== 'tmdb') return '';
  const providers = item.providers;
  const searchUrl = `https://www.justwatch.com/search?q=${encodeURIComponent(item.title)}`;

  if (!providers) {
    if (!detailFromStore(item) && hasKey()) {
      return `<div class="detail-section">
          <p class="detail-label">Where to watch</p>
          <p class="provider-empty">Checking streaming options…</p>
        </div>`;
    }
    return `<div class="detail-section">
        <p class="detail-label">Where to watch</p>
        <p class="provider-empty">No streaming listing for ${esc(watchRegion())} yet.
          <button class="btn text" data-act="open-url" data-url="${esc(searchUrl)}">Search JustWatch</button>
        </p>
      </div>`;
  }

  return `<div class="detail-section">
      <div class="provider-head">
        <p class="detail-label">Where to watch · ${esc(providers.region)}</p>
        ${providers.link ? `<button class="btn text" data-act="open-url" data-url="${esc(providers.link)}">
          All options ${icon('external', 12)}</button>` : ''}
      </div>
      <div class="provider-groups">
        ${providers.groups.map((group) => `<div class="provider-group">
          <span class="provider-kind">${esc(group.label)}</span>
          <div class="provider-list">
            ${group.items.map((provider) => `<button class="provider" data-act="open-url"
              data-url="${esc(providers.link || searchUrl)}" title="Watch on ${esc(provider.name)}">
              ${provider.logo ? `<img src="${esc(provider.logo)}" alt="" loading="lazy" />` : ''}
              <span>${esc(provider.name)}</span>
            </button>`).join('')}
          </div>
        </div>`).join('')}
      </div>
    </div>`;
}

function detailHtml(rawItem) {
  const item = mergedItem(rawItem);
  const cast = item.cast || [];
  const genres = item.genres || [];
  const saved = isSaved(item.id);
  const progress = state.progress?.[item.id];
  const isFree = item.source === 'free';
  const localMatch = isFree ? null : libraryItems().find(
    (entry) => entry.title.toLowerCase().slice(0, 12) === item.title.toLowerCase().slice(0, 12)
  );
  const localTarget = item.media === 'local' ? item : localMatch;
  const provider = item.providers ? bestProvider(item.providers) : null;
  const watchLink = provider ? provider.link : null;

  return `
    <button class="detail-close" data-act="close-detail">${icon('back', 15)} Back</button>
    <div class="detail-hero" ${item.backdrop ? `style="background-image:url('${esc(item.backdrop)}')"` : ''}></div>
    <div class="detail-inner">
      <div class="detail-poster">${posterHtml(item)}</div>
      <div>
        <h1 class="detail-title">${esc(item.title)}</h1>
        ${item.tagline ? `<p class="detail-tagline">${esc(item.tagline)}</p>` : ''}
        <div class="detail-meta">
          ${item.rating ? `<span class="rating">${icon('star', 12)} ${item.rating.toFixed(1)}</span><span class="dot"></span>` : ''}
          <span>${esc(metaLine(item))}</span>
          ${isFree ? `<span class="pill free-pill">Free · public domain</span>` : ''}
          ${genres.slice(0, 3).map((genre) => `<span class="pill">${esc(genre)}</span>`).join('')}
        </div>

        <div class="detail-actions">
          ${item.tmdbId ? `<button class="btn primary watch-now" data-act="online-player" data-id="${esc(item.tmdbId)}" data-type="${item.media === 'tv' ? 'tv' : 'movie'}">${icon('play', 15)} Watch now</button>` : ''}
          ${isFree && item.streamUrl
            ? `<button class="btn primary" data-act="play-free" data-id="${esc(item.id)}">
                 ${icon('play', 14)} ${progress ? 'Resume film' : 'Watch free'}</button>
               ${downloadButtonHtml(item)}`
            : localTarget
              ? `<button class="btn primary" data-act="play-path" data-path="${esc(localTarget.path)}" data-id="${esc(item.id)}">
                   ${icon('play', 14)} ${progress ? 'Resume' : 'Play file'}</button>`
              : item.tmdbId
                ? ''
                : `<button class="btn primary" data-act="pick-play" data-id="${esc(item.id)}">
                     ${icon('play', 14)} Play a file…</button>`}
          <button class="btn ghost" data-act="save" data-id="${esc(item.id)}">
            ${icon(saved ? 'check' : 'plus', 14)} ${saved ? 'Saved' : 'Watchlist'}
          </button>
          <button class="btn ghost" data-act="list-title" data-id="${esc(item.id)}">${icon('layers', 14)} Collections</button>
          ${item.trailerKey ? `<button class="btn ghost" data-act="trailer" data-key="${esc(item.trailerKey)}"
            data-name="${esc(item.trailerName || item.title)}" data-fallback="${esc(item.trailer)}">
            ${icon('play', 14)} Trailer</button>` : ''}
        </div>

        ${isFree ? `<div class="detail-section">
          <div class="free-callout">
            ${icon('play', 16)}
            <div><strong>Streaming free and legally</strong>
              <span>This film is in the public domain and plays from the Internet Archive. No account, no ads.</span></div>
            ${item.archiveId ? `<button class="btn text" data-act="open-url"
              data-url="https://archive.org/details/${esc(item.archiveId)}">Source ${icon('external', 12)}</button>` : ''}
          </div>
        </div>` : ''}

        <div class="detail-franchise" data-franchise="${item.media === 'movie' && item.tmdbId ? esc(item.tmdbId) : ''}"></div>

        ${progress ? `
          <div class="detail-section">
            <p class="detail-label">Progress</p>
            <div class="progress-row">
              <div class="progress-track"><i style="width:${progressPct(item.id)}%"></i></div>
              <span class="progress-text">${formatClock(progress.seconds)} / ${formatClock(progress.duration)}</span>
              <button class="btn text" data-act="clear-progress-one" data-id="${esc(item.id)}">Reset</button>
            </div>
          </div>` : ''}

        <div class="detail-section">
          <p class="detail-label">Overview</p>
          <p class="prose">${esc(item.overview || 'No overview available.')}</p>
        </div>

        ${cast.length ? `
          <div class="detail-section">
            <p class="detail-label">Cast</p>
            <div class="cast-row">${cast.map((person) => `<span class="cast">${esc(person)}</span>`).join('')}</div>
          </div>` : ''}

        ${similarHtml(item)}

        ${item.media === 'local' ? `
          <div class="detail-section">
            <button class="btn ghost" data-act="show-file" data-path="${esc(item.path)}">${icon('folder', 14)} Show in folder</button>
            <button class="btn danger" style="margin-left:8px" data-act="remove-file" data-path="${esc(item.path)}">
              ${icon('trash', 14)} Remove
            </button>
          </div>` : ''}
      </div>
    </div>`;
}

function refreshDetail(rawItem) {
  const el = $('#detail');
  if (el.hidden || !rawItem) return;
  const scroll = el.scrollTop;
  el.innerHTML = detailHtml(rawItem);
  hydrateIcons(el);
  el.scrollTop = scroll;
}

const detailHistory = [];

function openDetail(id) {
  const item = findItem(id);
  if (!item) return;
  if (ui.detail && ui.detail !== id) detailHistory.push(ui.detail);
  ui.detail = id;
  const el = $('#detail');
  el.hidden = false;
  el.innerHTML = detailHtml(item);
  hydrateIcons(el);
  el.scrollTop = 0;
  loadDetail(item);
  loadSimilar(item);
}

async function loadDetail(item) {
  if (item.source !== 'tmdb' || !hasKey()) return;
  const cacheKey = detailKey(item);
  if (store.details.has(cacheKey)) return;

  const result = await api.tmdb(`/${item.media}/${item.tmdbId}`, {
    append_to_response: 'credits,videos,watch/providers'
  });
  if (!result.ok) return;
  store.details.set(cacheKey, result.data);
  if (ui.detail === item.id) refreshDetail(item);
}

async function loadSimilar(item) {
  if (item.source !== 'tmdb' || !hasKey()) return;
  const cacheKey = detailKey(item);
  if (store.similar.has(cacheKey)) return;

  const result = await api.tmdb(`/${item.media}/${item.tmdbId}/recommendations`);
  if (!result.ok) return;

  let items = (result.data.results || [])
    .map((raw) => fromTmdb(raw, item.media))
    .filter((entry) => entry && entry.id !== item.id && entry.poster)
    .slice(0, 12);

  if (!items.length) {
    const fallback = await api.tmdb(`/${item.media}/${item.tmdbId}/similar`);
    if (fallback.ok) {
      items = (fallback.data.results || [])
        .map((raw) => fromTmdb(raw, item.media))
        .filter((entry) => entry && entry.id !== item.id && entry.poster)
        .slice(0, 12);
    }
  }

  if (!items.length) return;

  store.similar.set(cacheKey, items);
  const seen = new Set(store.similarPool.map((entry) => entry.id));
  store.similarPool = [...store.similarPool, ...items.filter((entry) => !seen.has(entry.id))];

  if (ui.detail === item.id) refreshDetail(item);
}

function backFromDetail() {
  const previous = detailHistory.pop();
  if (!previous) return closeDetail();
  ui.detail = null;
  openDetail(previous);
}

function closeDetail() {
  detailHistory.length = 0;
  ui.detail = null;
  const el = $('#detail');
  el.hidden = true;
  // Keep the page while it fades out (motion.css), then empty it.
  clearTimeout(closeDetail.timer);
  closeDetail.timer = setTimeout(() => {
    if (el.hidden) el.innerHTML = '';
  }, 450);
}

/* =============================================================== trailers */

async function openTrailer(key, title, fallback) {
  const youtube = fallback || (key ? `https://www.youtube.com/watch?v=${key}` : '');
  if (!key) {
    if (youtube) api.openExternal(youtube);
    return;
  }

  const el = $('#trailer');
  el.hidden = false;
  el.innerHTML = `
    <div class="tr-card" role="dialog" aria-modal="true" aria-label="${esc(title)} trailer">
      <div class="tr-head">
        <div class="tr-copy">
          <span class="tr-kicker">Official trailer</span>
          <strong>${esc(title)}</strong>
        </div>
        <div class="tr-actions">
          <button class="btn ghost" data-act="open-url" data-url="${esc(youtube)}"
            title="Open on YouTube">${icon('external', 14)} YouTube</button>
          <button class="icon-btn" data-act="close-trailer" title="Close trailer">${icon('close', 18)}</button>
        </div>
      </div>
      <div class="tr-stage"><div class="tr-loading"></div></div>
    </div>`;
  hydrateIcons(el);

  let embed = { ok: false };
  try {
    embed = await api.trailerEmbed(key);
  } catch {
    /* fall back to YouTube */
  }
  if (el.hidden) return;

  const stage = el.querySelector('.tr-stage');
  if (!stage) return;

  stage.innerHTML = embed.ok
    ? `<iframe src="${esc(embed.url)}" title="${esc(title)} trailer" referrerpolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
    : `<div class="tr-fallback">
        <p>This trailer can't play here.</p>
        <button class="btn ghost" data-act="open-url" data-url="${esc(youtube)}">
          ${icon('external', 14)} Open on YouTube</button>
      </div>`;
  hydrateIcons(stage);
}

function closeTrailer() {
  const el = $('#trailer');
  el.hidden = true;
  el.innerHTML = '';
}

/* =============================================================== profiles UI */

function openProfileMenu() {
  const menu = $('#pmenu');
  if (!menu) return;
  if (!menu.hidden) {
    closeProfileMenu();
    return;
  }
  const profiles = state.profiles || [];
  menu.hidden = false;
  menu.innerHTML = `
    <div class="pmenu-head">
      <span>Switch profile</span>
      <button class="icon-btn" data-act="close-pmenu" title="Close">${icon('close', 14)}</button>
    </div>
    <div class="pmenu-list">
      ${profiles.map((profile) => `<button class="pmenu-item ${profile.id === state.activeProfileId ? 'active' : ''}"
        data-act="switch-profile" data-profile="${esc(profile.id)}">
        ${avatarHtml(profile, 'avatar-sm')}
        <span class="pmenu-copy">
          <strong>${esc(profile.name)} ${profile.kids ? '<span class="kids-tag">Kids</span>' : ''}</strong>
          <span>${(profile.data?.watchlist || []).length} saved</span>
        </span>
        ${profile.id === state.activeProfileId ? icon('check', 14) : ''}
      </button>`).join('')}
    </div>
    <div class="pmenu-foot">
      <button data-act="add-profile">${icon('plus', 14)} New profile</button>
      <button data-act="manage-profiles">${icon('sliders', 14)} Manage</button>
    </div>`;
  hydrateIcons(menu);
}

function closeProfileMenu() {
  const menu = $('#pmenu');
  if (!menu) return;
  menu.hidden = true;
  menu.innerHTML = '';
}

function openProfilesPicker() {
  const el = $('#profiles');
  el.hidden = false;
  el.innerHTML = `
    <div class="profiles-card">
      <div class="profiles-head">
        <img src="../../assets/icon.png" alt="" />
        <div>
          <h2>Who's watching?</h2>
          <p>Each profile has its own list, history and look for kids.</p>
        </div>
      </div>
      <div class="profile-grid">
        ${(state.profiles || []).map((profile) => `<button class="profile-card ${profile.kids ? 'kids' : ''}"
          data-act="switch-profile" data-profile="${esc(profile.id)}">
          ${avatarHtml(profile, 'avatar-lg')}
          <strong>${esc(profile.name)}</strong>
          <span>${profile.kids ? 'Kids' : 'Standard'}</span>
        </button>`).join('')}
        <button class="profile-card add" data-act="add-profile">
          <span class="avatar avatar-lg add-avatar">${icon('plus', 22)}</span>
          <strong>Add profile</strong>
          <span>Separate list</span>
        </button>
      </div>
      <div class="profiles-foot">
        <button class="btn text" data-act="close-profiles">Continue as ${esc(activeProfile()?.name || 'You')}</button>
      </div>
    </div>`;
  hydrateIcons(el);
}

function closeProfiles() {
  const el = $('#profiles');
  if (!el || el.hidden) return;
  el.hidden = true;
  el.innerHTML = '';
}

function openProfileEditor(id) {
  const existing = id ? profileById(id) : null;
  ui.editingProfile = existing
    ? { id: existing.id, name: existing.name, avatar: existing.avatar || '🪐', photo: existing.photo || '', color: existing.color || '#8b8cf7', kids: Boolean(existing.kids), isNew: false }
    : { id: newProfileId(), name: 'New profile', avatar: '🎬', photo: '', color: PROFILE_COLORS[1], kids: false, isNew: true };
  closeProfileMenu();
  renderProfileEditor();
}

function closeProfileEditor() {
  ui.editingProfile = null;
  const el = $('#pedit');
  if (!el) return;
  el.hidden = true;
  el.innerHTML = '';
}

function renderProfileEditor() {
  const draft = ui.editingProfile;
  const el = $('#pedit');
  if (!draft || !el) return;
  const canDelete = !draft.isNew && (state.profiles || []).length > 1;

  el.hidden = false;
  el.innerHTML = `
    <div class="pedit-card" role="dialog" aria-modal="true" aria-label="Profile editor">
      <div class="pedit-head">
        <div>
          <p class="detail-label">${draft.isNew ? 'New profile' : 'Edit profile'}</p>
          <h2>${draft.isNew ? 'Who is this?' : 'Make it theirs'}</h2>
        </div>
        <button class="icon-btn" data-act="close-pedit" title="Close">${icon('close', 18)}</button>
      </div>

      <div class="pedit-preview">
        ${avatarHtml({ ...draft, name: draft.name || '?' }, 'avatar-xl')}
        <div class="field">
          <label for="pedit-name">Name</label>
          <input id="pedit-name" maxlength="28" spellcheck="false" value="${esc(draft.name)}" placeholder="Profile name" />
        </div>
      </div>

      <div class="pedit-block">
        <p class="detail-label">Avatar</p>
        <div class="avatar-grid">
          ${AVATARS.map((emoji) => `<button class="avatar-pick ${!draft.photo && draft.avatar === emoji ? 'on' : ''}"
            data-act="pedit-avatar" data-avatar="${emoji}" aria-label="${emoji}">${emoji}</button>`).join('')}
        </div>
        <div class="pedit-inline">
          <button class="btn ghost" data-act="pedit-photo">${icon('image', 14)} Upload photo</button>
          ${draft.photo ? `<button class="btn text" data-act="pedit-photo-clear">Remove photo</button>` : ''}
        </div>
        <input type="file" id="pedit-file" accept="image/*" hidden />
      </div>

      <div class="pedit-block">
        <p class="detail-label">Colour</p>
        <div class="swatches">
          ${PROFILE_COLORS.map((color) => `<button class="swatch ${draft.color === color ? 'on' : ''}"
            style="background:${color}" data-act="pedit-color" data-color="${color}"
            aria-label="Profile colour"></button>`).join('')}
        </div>
      </div>

      <div class="set-row">
        <div class="set-copy"><strong>Kids profile</strong>
          <span>Hides horror, thriller, crime and war titles and filters every result for the family.</span></div>
        <button class="switch ${draft.kids ? 'on' : ''}" data-act="pedit-kids" role="switch" aria-checked="${draft.kids}"></button>
      </div>

      <div class="pedit-foot">
        ${canDelete ? `<button class="btn danger" data-act="delete-profile" data-profile="${esc(draft.id)}">Delete</button>` : ''}
        <div class="spacer"></div>
        <button class="btn text" data-act="close-pedit">Cancel</button>
        <button class="btn primary" data-act="save-profile">Save profile</button>
      </div>
    </div>`;
  hydrateIcons(el);
}

function saveProfile() {
  const draft = ui.editingProfile;
  if (!draft) return;
  const input = $('#pedit-name');
  const name = (input?.value || '').trim().slice(0, 28) || 'Profile';
  const existing = profileById(draft.id);

  if (existing) {
    state.profiles = state.profiles.map((profile) => (profile.id === draft.id
      ? { ...profile, name, avatar: draft.avatar, photo: draft.photo, color: draft.color, kids: Boolean(draft.kids) }
      : profile));
  } else {
    state.profiles = [...(state.profiles || []), {
      id: draft.id,
      name,
      avatar: draft.avatar,
      photo: draft.photo,
      color: draft.color,
      kids: Boolean(draft.kids),
      data: emptyProfileData()
    }];
  }

  persist();
  closeProfileEditor();
  renderProfileChrome();
  render();
  if (!$('#profiles').hidden) openProfilesPicker();

  if (existing && draft.id === state.activeProfileId && Boolean(existing.kids) !== Boolean(draft.kids)) {
    loadingKey = null;
    loadCatalog(true);
  }
  toast(existing ? 'Profile updated' : 'Profile added');
}

function deleteProfile(id) {
  const profile = profileById(id);
  if (!profile || (state.profiles || []).length <= 1) {
    toast('Keep at least one profile', 'bad');
    return;
  }

  const wasActive = id === state.activeProfileId;
  state.profiles = state.profiles.filter((entry) => entry.id !== id);

  if (wasActive) {
    const fallback = state.profiles[0];
    state.activeProfileId = fallback.id;
    selectedListId = '';
    state.watchlist = [...(fallback.data?.watchlist || [])];
    state.snapshots = { ...(fallback.data?.snapshots || {}) };
    state.progress = { ...(fallback.data?.progress || {}) };
    backStack.length = 0;
  }

  persist();
  closeProfileEditor();
  renderProfileChrome();
  render();
  if (wasActive) {
    loadingKey = null;
    loadCatalog(true);
  }
  toast('Profile deleted');
}

function pickProfilePhoto() {
  const input = $('#pedit-file');
  if (input) input.click();
}

async function handleProfilePhoto(file) {
  if (!file || !/^image\//.test(file.type) || !ui.editingProfile) return;

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  }).catch(() => null);
  if (!dataUrl) return;

  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  }).catch(() => null);
  if (!image) return;

  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = 176;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 176, 176);

  ui.editingProfile.photo = canvas.toDataURL('image/jpeg', 0.82);
  renderProfileEditor();
}

/* ================================================================ toasts */

function toast(message, kind = '') {
  const host = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(4px)';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

/* ================================================================ player */

const player = {
  el: null,
  video: null,
  item: null,
  filePath: null,
  hideTimer: 0,
  toastTimer: 0,
  subtitleUrl: null,
  hasSubs: false,
  dragging: false,
  lastSave: 0
};

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

function playerHtml(item, filePath, remote = false) {
  const name = remote ? (item.title || 'Stream') : filePath.split(/[\\/]/).pop();
  const ext = remote ? '' : (name.split('.').pop() || '').toUpperCase();
  const subline = remote
    ? [item.year, item.license || 'Free stream', item.runtime ? formatRuntime(item.runtime) : null].filter(Boolean).join(' · ')
    : [name, ext, item.size ? formatSize(item.size) : null].filter(Boolean).join(' · ');
  return `
    <video playsinline autoplay preload="metadata"></video>
    <div class="pl-scrim top"></div>
    <div class="pl-scrim bottom"></div>

    <header class="pl-top">
      <button class="pl-btn" data-act="close-player" title="Close player">${icon('back', 19)}</button>
      <div class="pl-heading">
        <strong>${esc(item.title)}</strong>
        <span>${esc(subline)}</span>
      </div>
      <div class="pl-top-actions">
        ${remote ? '' : `<button class="pl-btn" data-act="show-file" data-path="${esc(filePath)}" title="Show in folder">${icon('folder', 17)}</button>`}
        <button class="pl-btn" data-act="pl-pip" title="Picture in picture">${icon('pip', 17)}</button>
        <button class="pl-btn" data-act="close-player" title="Close">${icon('close', 17)}</button>
      </div>
    </header>

    <div class="pl-spin"></div>
    <button class="pl-bigplay" data-act="pl-toggle" title="Play">${icon('play', 28)}</button>
    <div class="pl-error" hidden></div>

    <footer class="pl-bottom">
      <div class="pl-seek" role="slider" aria-label="Seek" tabindex="-1">
        <div class="pl-track">
          <div class="pl-buffer"></div>
          <div class="pl-played"></div>
          <div class="pl-knob"></div>
        </div>
        <span class="pl-tip">0:00</span>
      </div>

      <div class="pl-row">
        <button class="pl-btn" id="pl-toggle" data-act="pl-toggle" title="Play/Pause">${icon('play', 20)}</button>
        <button class="pl-btn" data-act="pl-back" title="Back 10 seconds">${icon('rewind', 18)}</button>
        <button class="pl-btn" data-act="pl-forward" title="Forward 10 seconds">${icon('forward', 18)}</button>

        <div class="pl-vol">
          <button class="pl-btn" data-act="pl-mute" title="Mute">${icon('volume', 18)}</button>
          <input type="range" min="0" max="1" step="0.01" value="1" aria-label="Volume" />
        </div>

        <span class="pl-time"><b id="pl-cur">0:00</b> / <span id="pl-dur">0:00</span></span>
        <div class="pl-spacer"></div>

        <button class="pl-btn" data-act="pl-cc" title="Subtitles" hidden>${icon('cc', 19)}</button>
        <div class="pl-menu-wrap">
          <button class="pl-rate" data-act="pl-speed-menu" title="Playback speed">1×</button>
          <div class="pl-menu" hidden>
            <p>Speed</p>
            ${RATES.map((rate) => `<button data-act="pl-rate" data-rate="${rate}" class="${rate === 1 ? 'on' : ''}">
              <span>${rate === 1 ? 'Normal' : `${rate}×`}</span>${rate === 1 ? icon('check', 13) : ''}
            </button>`).join('')}
          </div>
        </div>
        <button class="pl-btn" data-act="pl-full" title="Fullscreen (F)">${icon('full', 18)}</button>
      </div>
    </footer>

    <div class="pl-toast"></div>`;
}

function plPoke() {
  const el = player.el;
  if (!el) return;
  el.classList.remove('idle');
  clearTimeout(player.hideTimer);
  player.hideTimer = window.setTimeout(() => {
    if (player.video && !player.video.paused) el.classList.add('idle');
  }, 2600);
}

function plToast(message) {
  const el = player.el?.querySelector('.pl-toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('on');
  clearTimeout(player.toastTimer);
  player.toastTimer = window.setTimeout(() => el.classList.remove('on'), 1700);
}

function plSetTime(current, duration) {
  const el = player.el;
  if (!el) return;
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const ratio = safeDuration ? clamp(current / safeDuration, 0, 1) : 0;
  const played = el.querySelector('.pl-played');
  const knob = el.querySelector('.pl-knob');
  if (played) played.style.width = `${ratio * 100}%`;
  if (knob) knob.style.left = `${ratio * 100}%`;
  const cur = el.querySelector('#pl-cur');
  const dur = el.querySelector('#pl-dur');
  if (cur) cur.textContent = formatClock(current);
  if (dur) dur.textContent = formatClock(safeDuration);
}

function plSyncState() {
  const el = player.el;
  const video = player.video;
  if (!el || !video) return;

  const paused = video.paused;
  el.classList.toggle('paused', paused);
  el.classList.remove('buffering');

  const button = el.querySelector('#pl-toggle');
  if (button) {
    button.innerHTML = icon(paused ? 'play' : 'pause', 20);
    button.title = paused ? 'Play (Space)' : 'Pause (Space)';
  }

  const big = el.querySelector('.pl-bigplay');
  if (big) big.innerHTML = icon('play', 28);

  if (!paused) plPoke();
}

function plUpdateVolume() {
  const el = player.el;
  const video = player.video;
  if (!el || !video) return;
  const slider = el.querySelector('.pl-vol input');
  if (slider) slider.value = String(video.muted ? 0 : video.volume);
  const button = el.querySelector('[data-act="pl-mute"]');
  if (button) {
    button.innerHTML = icon(video.muted || video.volume === 0 ? 'mute' : 'volume', 18);
    button.title = video.muted ? 'Unmute (M)' : 'Mute (M)';
  }
}

function plToggleSubs(force) {
  const el = player.el;
  const video = player.video;
  if (!el || !video || !player.hasSubs) return;
  const track = video.textTracks[0];
  if (!track) return;
  const turnOn = force === undefined ? track.mode !== 'showing' : Boolean(force);
  track.mode = turnOn ? 'showing' : 'hidden';
  const button = el.querySelector('[data-act="pl-cc"]');
  if (button) button.classList.toggle('on', turnOn);
}

function plToggleFullscreen() {
  const el = player.el;
  if (!el) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else el.requestFullscreen?.().catch(() => {});
}

async function plLoadSubtitle(filePath) {
  if (!state.prefs?.subtitles) return;
  let found;
  try {
    found = await api.findSubtitles(filePath);
  } catch {
    return;
  }
  if (!found?.ok || !player.inUse(filePath)) return;

  const url = URL.createObjectURL(new Blob([found.vtt], { type: 'text/vtt' }));
  player.subtitleUrl = url;
  const track = document.createElement('track');
  track.kind = 'subtitles';
  track.label = found.name.replace(/\.[^.]+$/, '');
  track.srclang = 'en';
  track.src = url;
  player.video.appendChild(track);

  const wire = () => {
    const textTrack = player.video.textTracks[0];
    if (!textTrack) return;
    textTrack.mode = 'showing';
    player.hasSubs = true;
    const button = player.el?.querySelector('[data-act="pl-cc"]');
    if (button) {
      button.hidden = false;
      button.classList.add('on');
    }
    plToast('Subtitles loaded');
  };

  track.addEventListener('load', wire);
  setTimeout(wire, 300);
}

function plSetupDuration() {
  const video = player.video;
  if (!video) return;
  plSetTime(video.currentTime, video.duration);

  const entry = state.progress?.[player.item.id];
  if (entry && entry.seconds > 10 && entry.seconds < (video.duration || 0) - 15) {
    video.currentTime = entry.seconds;
    plToast(`Resumed at ${formatClock(entry.seconds)}`);
  }

  video.play().catch(() => {});
}

function teardownPlayer() {
  const video = player.video;
  if (video) {
    try {
      saveProgress(player.item?.id, video.currentTime, video.duration);
    } catch {
      /* ignore */
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  if (player.subtitleUrl) {
    URL.revokeObjectURL(player.subtitleUrl);
    player.subtitleUrl = null;
  }
  clearTimeout(player.hideTimer);
  clearTimeout(player.toastTimer);
  player.el = null;
  player.video = null;
  player.item = null;
  player.filePath = null;
  player.remote = false;
  player.hasSubs = false;
  player.dragging = false;
}

player.inUse = (filePath) => Boolean(player.filePath) && player.filePath === filePath;

function openPlayer(item, filePath, options = {}) {
  if (!item || !filePath) return;
  if (player.video) teardownPlayer();
  const remote = Boolean(options.remote) || /^https?:\/\//i.test(filePath);

  const el = $('#player');
  el.hidden = false;
  el.innerHTML = playerHtml(item, filePath, remote);
  hydrateIcons(el);

  const video = el.querySelector('video');
  player.el = el;
  player.video = video;
  player.item = item;
  player.filePath = filePath;
  player.remote = remote;
  player.hasSubs = false;

  const volume = typeof state.prefs.volume === 'number' ? state.prefs.volume : 0.9;
  video.volume = clamp(volume, 0, 1);
  const speed = Number(state.prefs.playbackSpeed);
  video.defaultPlaybackRate = RATES.includes(speed) ? speed : 1;
  video.muted = false;

  const seek = el.querySelector('.pl-seek');
  const tip = el.querySelector('.pl-tip');

  const pointerRatio = (event) => {
    const rect = seek.getBoundingClientRect();
    return clamp((event.clientX - rect.left) / rect.width, 0, 1);
  };

  const seekTo = (event) => {
    if (!Number.isFinite(video.duration) || !video.duration) return;
    video.currentTime = pointerRatio(event) * video.duration;
    plSetTime(video.currentTime, video.duration);
  };

  seek.addEventListener('pointerdown', (event) => {
    if (!Number.isFinite(video.duration) || !video.duration) return;
    event.preventDefault();
    player.dragging = true;
    seek.classList.add('dragging');
    seek.setPointerCapture(event.pointerId);
    seekTo(event);
    plPoke();
  });

  seek.addEventListener('pointermove', (event) => {
    if (!Number.isFinite(video.duration) || !video.duration) return;
    const ratio = pointerRatio(event);
    tip.style.left = `${ratio * 100}%`;
    tip.textContent = formatClock(ratio * video.duration);
    if (player.dragging) seekTo(event);
  });

  const endDrag = (event) => {
    if (!player.dragging) return;
    player.dragging = false;
    seek.classList.remove('dragging');
    try {
      seek.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
    plPoke();
  };

  seek.addEventListener('pointerup', endDrag);
  seek.addEventListener('pointercancel', endDrag);

  const volumeSlider = el.querySelector('.pl-vol input');
  volumeSlider.addEventListener('input', () => {
    video.volume = clamp(Number(volumeSlider.value), 0, 1);
    video.muted = video.volume === 0;
  });

  el.addEventListener('pointermove', plPoke);
  el.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.pl-menu-wrap')) {
      const menu = el.querySelector('.pl-menu');
      if (menu) menu.hidden = true;
    }
  });

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-act]') || event.target.closest('.pl-seek')) return;
    if (!event.target.closest('.pl-bottom') && !event.target.closest('.pl-top')) {
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    }
  });

  el.addEventListener('dblclick', (event) => {
    if (event.target.closest('[data-act]') || event.target.closest('.pl-bottom') || event.target.closest('.pl-top')) return;
    plToggleFullscreen();
  });

  video.addEventListener('loadedmetadata', plSetupDuration);
  video.addEventListener('timeupdate', () => {
    plSetTime(video.currentTime, video.duration);
    if (Date.now() - player.lastSave < 4000) return;
    player.lastSave = Date.now();
    saveProgress(item.id, video.currentTime, video.duration);
  });
  video.addEventListener('progress', () => {
    if (!video.buffered.length || !video.duration) return;
    const end = video.buffered.end(video.buffered.length - 1);
    const buffer = el.querySelector('.pl-buffer');
    if (buffer) buffer.style.width = `${clamp((end / video.duration) * 100, 0, 100)}%`;
  });
  video.addEventListener('play', plSyncState);
  video.addEventListener('pause', plSyncState);
  video.addEventListener('waiting', () => el.classList.add('buffering'));
  video.addEventListener('playing', () => el.classList.remove('buffering'));
  video.addEventListener('canplay', () => el.classList.remove('buffering'));
  video.addEventListener('ratechange', () => {
    const label = el.querySelector('.pl-rate');
    if (label) label.textContent = `${video.playbackRate}×`;
    el.querySelectorAll('[data-act="pl-rate"]').forEach((button) => {
      button.classList.toggle('on', Number(button.dataset.rate) === video.playbackRate);
    });
  });
  video.addEventListener('volumechange', () => {
    plUpdateVolume();
    state.prefs = { ...state.prefs, volume: video.volume };
    persist();
  });
  video.addEventListener('ended', () => {
    saveProgress(item.id, video.duration, video.duration);
    if (state.prefs.autoplay) playNext(filePath);
  });
  video.addEventListener('error', () => {
    const box = el.querySelector('.pl-error');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = remote
      ? `<div><strong>This stream could not be reached</strong>
          Check your connection, or open the title's source page for another copy.</div>`
      : `<div><strong>This file can't be played</strong>
          Chromium may not support its codec. Try an MP4/H.264 or WebM version.</div>`;
  });

  video.src = remote ? filePath : api.mediaUrl(filePath);
  video.playbackRate = video.defaultPlaybackRate;
  plSyncState();
  plUpdateVolume();
  if (!remote) plLoadSubtitle(filePath);
  plPoke();
}

function saveProgress(id, seconds, duration) {
  if (!id || !Number.isFinite(duration) || duration <= 0) return;
  state.progress = {
    ...(state.progress || {}),
    [id]: { seconds: Math.min(Math.max(seconds, 0), duration), duration, updatedAt: Date.now() }
  };
  if (player.item?.id === id && !state.snapshots[id]) state.snapshots[id] = snapshot(player.item);
  persist();
}

function playNext(currentPath) {
  const directory = (value) => value.slice(0, Math.max(value.lastIndexOf('/'), value.lastIndexOf(String.fromCharCode(92))) + 1).toLowerCase();
  const files = (state.files || []).filter((file) => directory(file.path) === directory(currentPath)).sort((a, b) => a.name.localeCompare(b.name));
  const index = files.findIndex((file) => file.path === currentPath);
  if (index === -1 || index + 1 >= files.length) return;
  const next = files[index + 1];
  const item = libraryItems().find((entry) => entry.path === next.path);
  if (item) openPlayer(item, next.path);
}

function closePlayer() {
  teardownPlayer();
  const el = $('#player');
  el.hidden = true;
  el.innerHTML = '';
  render();
  if (ui.detail) openDetail(ui.detail);
}

/* ================================================================ wizard */

const WIZARD_STEPS = 4;

function openWizard() {
  ui.wizard = {
    open: true,
    step: 0,
    draft: {
      theme: state.prefs.theme || 'dark',
      accent: state.prefs.accent || 'mono',
      tmdbKey: state.prefs.tmdbKey || '',
      folders: [...(state.folders || [])],
      files: (state.files || []).length
    }
  };
  $('#wizard').hidden = false;
  renderWizard();
}

function closeWizard() {
  ui.wizard.open = false;
  $('#wizard').hidden = true;
  $('#wizard').innerHTML = '';
  applyTheme(state.prefs.theme, state.prefs.accent);
}

function wizardStep() {
  const draft = ui.wizard.draft;

  if (ui.wizard.step === 0) {
    return `
      <p class="wiz-step">Step 1 of ${WIZARD_STEPS}</p>
      <h2>Welcome to Nebula.</h2>
      <p>A quiet media desk. Real film, series and anime metadata, a watchlist that remembers where you stopped, and your own video files — all in one place.</p>
      <div class="wiz-list">
        <div class="wiz-item">${icon('spark', 15)} Poster-grade catalog with official trailers</div>
        <div class="wiz-item">${icon('play', 15)} Streaming links for your region</div>
        <div class="wiz-item">${icon('check', 15)} Watchlist and resume across sessions</div>
        <div class="wiz-item">${icon('folder', 15)} Local library playback, no uploads</div>
      </div>`;
  }

  if (ui.wizard.step === 1) {
    return `
      <p class="wiz-step">Step 2 of ${WIZARD_STEPS}</p>
      <h2>Choose a look.</h2>
      <p>Both themes are first-class. You can switch any time from Settings.</p>
      <div class="choices">
        <button class="choice ${draft.theme !== 'light' ? 'active' : ''}" data-act="wiz-theme" data-theme="dark">
          <div class="choice-swatch dark"></div>
          <div class="choice-title">Dark</div>
        </button>
        <button class="choice ${draft.theme === 'light' ? 'active' : ''}" data-act="wiz-theme" data-theme="light">
          <div class="choice-swatch light"></div>
          <div class="choice-title">Light</div>
        </button>
      </div>
      <div class="set-row" style="border:0;padding:6px 0 0">
        <div class="set-copy"><strong>Accent</strong></div>
        <div class="set-control">
          <div class="swatches">
            ${ACCENTS.map((accent) => `<button class="swatch ${draft.accent === accent.id ? 'on' : ''}"
              style="background:${accent.color}" data-act="wiz-accent" data-accent="${accent.id}"
              title="${accent.label}" aria-label="${accent.label}"></button>`).join('')}
          </div>
        </div>
      </div>`;
  }

  if (ui.wizard.step === 2) {
    return `
      <p class="wiz-step">Step 3 of ${WIZARD_STEPS}</p>
      <h2>Add a catalog.</h2>
      <p>Nebula uses TMDB for titles, posters, ratings, cast and anime. A free API key takes about a minute to create — skip this and you'll still get the offline demo catalog.</p>
      <div class="field">
        <label for="wiz-key">TMDB API key (v3)</label>
        <input id="wiz-key" type="password" spellcheck="false" placeholder="Paste your key" value="${esc(draft.tmdbKey)}" />
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn ghost" data-act="wiz-verify">${icon('key', 14)} Verify</button>
        <button class="btn text" data-act="open-tmdb">Get a key</button>
        <span class="hint" id="wiz-key-status"></span>
      </div>
      <p class="hint" style="margin-top:14px">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>`;
  }

  return `
    <p class="wiz-step">Step 4 of ${WIZARD_STEPS}</p>
    <h2>Bring your own films.</h2>
    <p>Optional. Point Nebula at folders of video files and they join your library. Files stay exactly where they are.</p>
    <div style="display:flex;gap:8px;align-items:center">
      <button class="btn ghost" data-act="wiz-add-folder">${icon('plus', 14)} Add folders</button>
      <span class="hint">${draft.files} video${draft.files === 1 ? '' : 's'} · ${draft.folders.length} folder${draft.folders.length === 1 ? '' : 's'}</span>
    </div>
    ${draft.folders.length ? `<div class="wiz-list" style="margin-top:14px">
      ${draft.folders.map((folder) => `<div class="wiz-item">
        ${icon('folder', 14)}
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(folder)}</span>
        <button class="btn text" data-act="wiz-remove-folder" data-folder="${esc(folder)}">${icon('close', 12)}</button>
      </div>`).join('')}
    </div>` : ''}`;
}

function renderWizard() {
  const { step, draft } = ui.wizard;
  const last = step === WIZARD_STEPS - 1;

  $('#wizard').innerHTML = `
    <div class="wiz-card">
      <div class="wiz-progress"><i style="width:${((step + 1) / WIZARD_STEPS) * 100}%"></i></div>
      <div class="wiz-body">
        <img class="wiz-mark" src="../../assets/icon.png" alt="" />
        ${wizardStep()}
      </div>
      <div class="wiz-foot">
        <div class="wiz-dots">
          ${Array.from({ length: WIZARD_STEPS }, (_, index) => `<i class="${index <= step ? 'on' : ''}"></i>`).join('')}
        </div>
        <div class="spacer"></div>
        ${step === 0
          ? `<button class="btn text" data-act="wiz-skip">Skip</button>`
          : `<button class="btn text" data-act="wiz-back">Back</button>`}
        <button class="btn primary" data-act="${last ? 'wiz-finish' : 'wiz-next'}">${last ? 'Start' : 'Continue'}</button>
      </div>
    </div>`;

  hydrateIcons($('#wizard'));
  applyTheme(draft.theme, draft.accent);
}

async function verifyKey(key) {
  if (!key) return { ok: false, message: 'Enter a key first.' };
  const result = await api.verifyKey(key);
  if (result.ok) {
    return { ok: true, message: 'Connected.' };
  }
  return { ok: false, message: result.status === 401 ? 'Key rejected.' : 'Could not verify.' };
}

function finishWizard() {
  const draft = ui.wizard.draft;
  state = {
    ...state,
    wizardDone: true,
    prefs: { ...state.prefs, theme: draft.theme, accent: draft.accent, tmdbKey: draft.tmdbKey }
  };
  applyTheme(draft.theme, draft.accent);
  persistNow().then(() => {
    closeWizard();
    loadingKey = null;
    loadCatalog(true);
  });
  toast('Nebula is ready');
}

/* ================================================================ actions */

function accentInk(hex) {
  const raw = String(hex).replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(raw)) return '#0b0b12';
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62 ? '#0b0b12' : '#ffffff';
}

function applyTheme(theme, accent) {
  const body = document.body;
  body.dataset.theme = theme === 'light' || (theme === 'system' && !systemTheme.matches) ? 'light' : 'dark';

  const raw = String(accent || 'mono');
  const custom = /^#[0-9a-f]{6}$/i.test(raw);
  // Older colour accents (nebula, teal…) map to the new mono default.
  const value = custom || ACCENTS.some((a) => a.id === raw) ? raw : 'mono';
  body.dataset.accent = custom ? 'custom' : value;
  if (custom) {
    body.style.setProperty('--accent', value);
    body.style.setProperty('--accent-ink', accentInk(value));
  } else {
    body.style.removeProperty('--accent');
    body.style.removeProperty('--accent-ink');
  }

  body.dataset.density = state?.prefs?.density === 'compact' ? 'compact' : 'cozy';
  body.dataset.sidebar = state.prefs.sidebar;
  body.classList.toggle('reduce-motion', Boolean(state?.prefs?.reduceMotion) || systemMotion.matches);

  const toggle = $('#theme-toggle');
  if (toggle) {
    const dark = body.dataset.theme !== 'light';
    toggle.innerHTML = icon(dark ? 'sun' : 'moon', 16);
    toggle.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
  }
}

function pushHistory() {
  backStack.push({ view: ui.view, collection: ui.collection, service: ui.service, query: ui.query, genre: ui.genre, kind: ui.kind, sort: ui.sort, searchKind: ui.searchKind, selectedListId, scroll: $('#view').scrollTop });
  if (backStack.length > 40) backStack.shift();
}

function setView(view) {
  if (view !== ui.view || ui.query) pushHistory();
  ui.view = view;
  if (view === 'lists') selectedListId = '';
  ui.query = '';
  ui.genre = 'all';
  ui.kind = 'all';
  ui.sort = 'popular';
  ui.searchKind = 'all';
  ui.collection = null;
  ui.service = null;
  $('#search').value = '';
  render();
}

function goBack() {
  if (ui.detail) return backFromDetail();
  if (ui.query) {
    clearTimeout(searchTimer);
    ui.query = '';
    $('#search').value = '';
    return render();
  }
  if (ui.view === 'lists' && selectedListId) {
    selectedListId = '';
    return render();
  }
  const previous = backStack.pop();
  if (!previous) {
    if (ui.detail) backFromDetail();
    return;
  }

  if (previous.view === 'collection' && previous.collection) {
    openCollection(previous.collection, { replace: true });
    return;
  }
  if (previous.view === 'service' && previous.service) {
    openService(previous.service, { replace: true });
    return;
  }

  Object.assign(ui, { view: previous.view, collection: null, service: null, query: previous.query, genre: previous.genre, kind: previous.kind, sort: previous.sort, searchKind: previous.searchKind });
  selectedListId = previous.selectedListId;
  $('#search').value = ui.query;
  render();
  $('#view').scrollTo({ top: previous.scroll, behavior: 'instant' });
  if (ui.query) runSearch(ui.query);
}

function toggleSave(id) {
  const item = findItem(id);
  const saved = isSaved(id);

  if (saved) {
    state.watchlist = state.watchlist.filter((entry) => entry !== id);
    if (!state.progress[id] && !personalLists().some(({ items }) => items.includes(id))) delete state.snapshots[id];
  } else {
    state.watchlist = [...(state.watchlist || []), id];
    if (item) state.snapshots = { ...(state.snapshots || {}), [id]: snapshot(item) };
  }

  persist();
  render();
  if (ui.detail) refreshDetail(findItem(ui.detail));
  toast(saved ? 'Removed from watchlist' : 'Saved to watchlist');
}

async function addFolder() {
  const result = await api.addFolder();
  if (!result || !result.folders.length) return;
  const before = state.files.length;
  state.folders = result.folders;
  state.files = result.files;
  persist();
  const added = state.files.length - before;
  toast(added ? `${added} video${added === 1 ? '' : 's'} added` : 'Folder added');
  render();
}

async function rescan() {
  const result = await api.scanLibrary(state.folders);
  state.folders = result.folders;
  state.files = result.files;
  persist();
  toast(`${result.files.length} video${result.files.length === 1 ? '' : 's'} indexed`);
  render();
}

function handleAction(el) {
  const act = el.dataset.act;
  if (act.startsWith('list-')) return handleListAction(el);

  switch (act) {
    case 'online-player':
      api.onlineUrl().then((base) => {
        if (!base) return toast('Online playback is disabled');
        const url = new URL(base);
        url.searchParams.set('profile',state.activeProfileId);
        url.searchParams.set('id',el.dataset.id || '');
        url.searchParams.set('type',el.dataset.type || 'movie');
        const overlay = $('#trailer');
        overlay.innerHTML = '<div class="online-shell"><button class="btn ghost" data-act="close-trailer">Back</button><iframe title="Online player" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe></div>';
        overlay.querySelector('iframe').src = url.href;
        overlay.hidden = false;
      }).catch(() => toast('Could not open online player','bad'));
      break;
    case 'commands':
      openCommands();
      break;
    case 'close-commands':
      $('#commands').close();
      break;
    case 'run-command':
      runCommand(Number(el.dataset.index));
      break;
    case 'release-notes':
      openReleaseNotes();
      break;
    case 'close-release-notes':
      $('#release-notes').close();
      break;
    case 'dismiss-release':
      dismissRelease();
      break;
    case 'check-update':
      api.updates.check().catch(() => setUpdateStatus({ phase: 'error' }));
      break;
    case 'install-update':
      if (player.video) closePlayer();
      persistNow({ required: true }).then(() => api.updates.install())
        .catch(() => toast('Could not save your settings before restarting', 'bad'));
      break;
    case 'pick-video':
      api.pickVideo().then(playLocalFile).catch(() => toast('Could not open the video picker', 'bad'));
      break;
    case 'shuffle-watchlist': {
      const saved = state.watchlist.map(findItem).filter((item) => item && kidSafe(item));
      if (!saved.length) toast('Save a title to your watchlist first');
      else openDetail(saved[Math.floor(Math.random() * saved.length)].id);
      break;
    }
    case 'view':
      setView(el.dataset.view);
      break;
    case 'back':
      goBack();
      break;
    case 'load-more':
      loadMore();
      break;
    case 'rail': {
      const wrap = el.closest('.rail-wrap');
      const rail = wrap?.querySelector('.rail');
      if (rail) {
        const dir = Number(el.dataset.dir) || 1;
        rail.scrollBy({
          left: dir * Math.max(300, rail.clientWidth * 0.84),
          behavior: document.body.classList.contains('reduce-motion') ? 'auto' : 'smooth'
        });
      }
      break;
    }
    case 'collection': {
      const collection = collectionBySlug(el.dataset.collection);
      if (collection) openCollection(collection);
      break;
    }
    case 'service': {
      const provider = store.providers.find((entry) => String(entry.provider_id) === String(el.dataset.provider));
      if (provider) openService(provider);
      break;
    }
    case 'collection-media':
      if (ui.collection) {
        openCollection({ ...ui.collection, media: el.dataset.media === 'tv' ? 'tv' : 'movie' }, { replace: true });
      }
      break;
    case 'builder': {
      const media = $('#build-media')?.value === 'tv' ? 'tv' : 'movie';
      const genreId = $('#build-genre')?.value || '878';
      const sort = $('#build-sort')?.value || 'popularity.desc';
      const label = GENRES[Number(genreId)] || 'Picks';
      const params = { with_genres: genreId };
      if (sort === 'vote_average.desc') {
        params.sort_by = 'vote_average.desc';
        params['vote_count.gte'] = 250;
      } else if (sort === 'primary_release_date.desc') {
        params.sort_by = media === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc';
        params['vote_count.gte'] = 5;
      } else {
        params.sort_by = 'popularity.desc';
      }
      openCollection({
        id: `custom-${media}-${genreId}`,
        title: `${label} ${media === 'tv' ? 'series' : 'films'}`,
        sub: 'Built by you',
        media,
        params
      });
      break;
    }
    case 'refresh-providers':
      store.providersStatus = 'idle';
      loadProviders(true).then(() => render());
      break;
    case 'search-kind':
      ui.searchKind = el.dataset.kind;
      render();
      break;
    case 'open':
      openDetail(el.dataset.id);
      break;
    case 'play-free': {
      const item = findItem(el.dataset.id);
      if (item?.streamUrl) openPlayer(item, item.streamUrl, { remote: true });
      break;
    }

    /* profiles */
    case 'profile-menu':
      openProfileMenu();
      break;
    case 'close-pmenu':
      closeProfileMenu();
      break;
    case 'switch-profile':
      switchProfile(el.dataset.profile);
      break;
    case 'add-profile':
      openProfileEditor(null);
      break;
    case 'edit-profile':
      openProfileEditor(el.dataset.profile);
      break;
    case 'manage-profiles':
      closeProfileMenu();
      setView('settings');
      break;
    case 'close-profiles':
      closeProfiles();
      break;
    case 'close-pedit':
      closeProfileEditor();
      break;
    case 'save-profile':
      saveProfile();
      break;
    case 'delete-profile':
      deleteProfile(el.dataset.profile);
      break;
    case 'pedit-avatar':
      if (ui.editingProfile) {
        ui.editingProfile.avatar = el.dataset.avatar;
        ui.editingProfile.photo = '';
        renderProfileEditor();
      }
      break;
    case 'pedit-color':
      if (ui.editingProfile) {
        ui.editingProfile.color = el.dataset.color;
        renderProfileEditor();
      }
      break;
    case 'pedit-kids':
      if (ui.editingProfile) {
        ui.editingProfile.kids = !ui.editingProfile.kids;
        renderProfileEditor();
      }
      break;
    case 'pedit-photo':
      pickProfilePhoto();
      break;
    case 'pedit-photo-clear':
      if (ui.editingProfile) {
        ui.editingProfile.photo = '';
        renderProfileEditor();
      }
      break;
    case 'close-detail':
      backFromDetail();
      break;
    case 'save':
      toggleSave(el.dataset.id);
      break;
    case 'genre':
      ui.genre = el.dataset.genre;
      render();
      break;
    case 'density':
      state.prefs = { ...state.prefs, density: el.dataset.density };
      applyTheme(state.prefs.theme, state.prefs.accent);
      persist();
      render();
      break;
    case 'reduce-motion':
      state.prefs = { ...state.prefs, reduceMotion: !state.prefs.reduceMotion };
      applyTheme(state.prefs.theme, state.prefs.accent);
      persist();
      render();
      toast('The Watch screen follows this after Nebula restarts');
      break;
    case 'kind':
      ui.kind = el.dataset.kind;
      render();
      break;
    case 'theme':
      state.prefs = { ...state.prefs, theme: el.dataset.theme };
      applyTheme(state.prefs.theme, state.prefs.accent);
      persist();
      render();
      break;
    case 'theme-toggle': {
      const next = document.body.dataset.theme === 'light' ? 'dark' : 'light';
      state.prefs = { ...state.prefs, theme: next };
      applyTheme(next, state.prefs.accent);
      persist();
      render();
      break;
    }
    case 'accent':
      state.prefs = { ...state.prefs, accent: el.dataset.accent };
      applyTheme(state.prefs.theme, state.prefs.accent);
      persist();
      render();
      break;
    case 'toggle':
      state.prefs = { ...state.prefs, [el.dataset.key]: !state.prefs[el.dataset.key] };
      persist();
      render();
      break;
    case 'save-key': {
      const input = $('#key-input');
      const key = input ? input.value.trim() : '';
      state.prefs = { ...state.prefs, tmdbKey: key };
      persistNow().then(() => {
        loadingKey = null;
        loadCatalog(true);
      });
      toast(key ? 'Key saved' : 'Key cleared');
      break;
    }
    case 'test-key': {
      const input = $('#key-input');
      const statusEl = $('#key-status');
      const result = verifyKey(input ? input.value.trim() : '');
      if (statusEl) statusEl.textContent = 'Checking…';
      result.then((outcome) => {
        if (statusEl) {
          statusEl.textContent = outcome.message;
          statusEl.className = `hint ${outcome.ok ? 'ok' : 'bad'}`;
        }
      });
      break;
    }
    case 'open-tmdb':
      api.openExternal('https://www.themoviedb.org/settings/api');
      break;
    case 'play-path': {
      const item = findItem(el.dataset.id);
      if (item) openPlayer(item, el.dataset.path);
      break;
    }
    case 'pick-play': {
      const item = findItem(el.dataset.id);
      api.pickVideo().then((filePath) => {
        if (filePath && item) openPlayer(item, filePath);
      });
      break;
    }
    case 'trailer':
      openTrailer(el.dataset.key, el.dataset.name || 'Trailer', el.dataset.fallback);
      break;
    case 'close-trailer':
      closeTrailer();
      break;
    case 'open-url':
      if (el.dataset.url) api.openExternal(el.dataset.url);
      break;
    case 'where':
      api.openExternal(`https://www.justwatch.com/us/search?q=${encodeURIComponent(el.dataset.title)}`);
      break;
    case 'show-file':
      api.showInFolder(el.dataset.path);
      break;
    case 'remove-file':
      state.files = state.files.filter((file) => file.path !== el.dataset.path);
      persist();
      closeDetail();
      render();
      toast('Removed from library');
      break;
    case 'add-folder':
      addFolder();
      break;
    case 'rescan':
      rescan();
      break;
    case 'remove-folder':
      state.folders = state.folders.filter((folder) => folder !== el.dataset.folder);
      state.files = state.files.filter(
        (file) => !file.path.toLowerCase().startsWith(el.dataset.folder.toLowerCase().replace(/[\\/]+$/, '') + String.fromCharCode(92))
      );
      persist();
      render();
      break;
    case 'clear-progress':
      state.progress = {};
      persist();
      render();
      toast('History cleared');
      break;
    case 'clear-progress-one':
      delete state.progress[el.dataset.id];
      persist();
      render();
      if (ui.detail) refreshDetail(findItem(ui.detail));
      break;
    case 'clear-watchlist':
      for (const id of state.watchlist) {
        if (!state.progress[id] && !personalLists().some(({ items }) => items.includes(id))) delete state.snapshots[id];
      }
      state.watchlist = [];
      persist();
      render();
      toast('Watchlist emptied');
      break;
    case 'rerun-wizard':
      openWizard();
      break;
    case 'win-min':
      api.window.minimize();
      break;
    case 'win-max':
      api.window.toggleMaximize();
      break;
    case 'win-close':
      persistNow({ required: true }).then(() => api.window.close()).catch(() => toast('Could not save your settings', 'bad'));
      break;
    case 'close-player':
      closePlayer();
      break;

    /* player */
    case 'pl-toggle':
      if (!player.video) break;
      if (player.video.paused) player.video.play().catch(() => {});
      else player.video.pause();
      plPoke();
      break;
    case 'pl-back':
      if (player.video) player.video.currentTime = Math.max(0, player.video.currentTime - 10);
      plPoke();
      break;
    case 'pl-forward':
      if (player.video) {
        player.video.currentTime = Math.min(player.video.duration || 0, player.video.currentTime + 10);
      }
      plPoke();
      break;
    case 'pl-mute':
      if (player.video) player.video.muted = !player.video.muted;
      break;
    case 'pl-full':
      plToggleFullscreen();
      break;
    case 'pl-pip':
      player.video?.requestPictureInPicture?.().catch(() => toast('Picture in picture unavailable', 'bad'));
      break;
    case 'pl-cc':
      plToggleSubs();
      break;
    case 'pl-speed-menu': {
      const menu = player.el?.querySelector('.pl-menu');
      if (menu) menu.hidden = !menu.hidden;
      break;
    }
    case 'pl-rate':
      if (player.video) player.video.playbackRate = Number(el.dataset.rate) || 1;
      if (player.el) player.el.querySelector('.pl-menu').hidden = true;
      plPoke();
      break;

    /* wizard */
    case 'wiz-next':
      ui.wizard.step = Math.min(WIZARD_STEPS - 1, ui.wizard.step + 1);
      renderWizard();
      break;
    case 'wiz-back':
      ui.wizard.step = Math.max(0, ui.wizard.step - 1);
      renderWizard();
      break;
    case 'wiz-skip':
      finishWizard();
      break;
    case 'wiz-finish': {
      const input = $('#wiz-key');
      if (input) ui.wizard.draft.tmdbKey = input.value.trim();
      finishWizard();
      break;
    }
    case 'wiz-theme':
      ui.wizard.draft.theme = el.dataset.theme;
      renderWizard();
      break;
    case 'wiz-accent':
      ui.wizard.draft.accent = el.dataset.accent;
      renderWizard();
      break;
    case 'wiz-verify': {
      const input = $('#wiz-key');
      const statusEl = $('#wiz-key-status');
      const key = input ? input.value.trim() : '';
      ui.wizard.draft.tmdbKey = key;
      if (statusEl) {
        statusEl.textContent = 'Checking…';
        statusEl.className = 'hint';
      }
      verifyKey(key).then((outcome) => {
        if (statusEl) {
          statusEl.textContent = outcome.message;
          statusEl.className = `hint ${outcome.ok ? 'ok' : 'bad'}`;
        }
        if (!outcome.ok) ui.wizard.draft.tmdbKey = '';
      });
      break;
    }
    case 'wiz-add-folder':
      api.addFolder().then((result) => {
        if (!result || !result.folders.length) return;
        ui.wizard.draft.folders = result.folders;
        ui.wizard.draft.files = result.files.length;
        state.folders = result.folders;
        state.files = result.files;
        persist();
        renderWizard();
      });
      break;
    case 'wiz-remove-folder':
      ui.wizard.draft.folders = ui.wizard.draft.folders.filter((folder) => folder !== el.dataset.folder);
      renderWizard();
      break;
    default:
      break;
  }
}

/* ================================================================ events */

function bindEvents() {
  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-act]');
    if (!target || target.disabled) return;
    if (target.dataset.act === 'sort') return;
    event.preventDefault();
    handleAction(target);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const active = document.activeElement;
    if (active?.classList?.contains('tile') && active.dataset.id) {
      event.preventDefault();
      openDetail(active.dataset.id);
    }
  });

  document.addEventListener('change', (event) => {
    const select = event.target.closest('[data-act="sort"]');
    if (!select) return;
    ui.sort = select.value;
    render();
  });

  const trailer = $('#trailer');
  trailer.addEventListener('click', (event) => {
    if (event.target === trailer) closeTrailer();
  });

  const viewEl = $('#view');
  viewEl.addEventListener('scroll', () => {
    syncRailArrows(viewEl);
    if (pagingBusy || !viewEl.querySelector('[data-act="load-more"]')) return;
    if (viewEl.scrollTop + viewEl.clientHeight >= viewEl.scrollHeight - 480) loadMore();
  }, { capture: true, passive: true });

  document.addEventListener('input', (event) => {
    if (event.target.id !== 'accent-color') return;
    const value = event.target.value;
    state.prefs = { ...state.prefs, accent: value };
    applyTheme(state.prefs.theme, value);
    event.target.closest('.swatch')?.classList.add('on');
    persist();
  });

  document.addEventListener('change', (event) => {
    if (event.target.id === 'pedit-file') {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) handleProfilePhoto(file);
    }
  });

  document.addEventListener('pointerdown', (event) => {
    const menu = $('#pmenu');
    if (!menu || menu.hidden) return;
    if (event.target.closest('#pmenu') || event.target.closest('#profile-btn')) return;
    closeProfileMenu();
  });

  $('#profiles').addEventListener('click', (event) => {
    if (event.target.id === 'profiles') closeProfiles();
  });

  $('#pedit').addEventListener('click', (event) => {
    if (event.target.id === 'pedit') closeProfileEditor();
  });

  const search = $('#search');
  search.addEventListener('input', () => {
    ui.query = search.value;
    clearTimeout(searchTimer);
    if (!ui.query.trim()) {
      store.search = null;
      render();
      return;
    }
    searchTimer = setTimeout(() => runSearch(ui.query), 320);
    render();
  });

  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    search.value = '';
    ui.query = '';
    store.search = null;
    render();
    search.blur();
  });

  api.window.onMaximizedChange((isMax) => {
    ui.maximized = isMax;
    const button = document.querySelector('[data-act="win-max"]');
    if (button) button.innerHTML = icon(isMax ? 'restore' : 'max', 13);
  });

  document.addEventListener('fullscreenchange', () => {
    const button = player.el?.querySelector('[data-act="pl-full"]');
    if (button) {
      button.innerHTML = icon(document.fullscreenElement ? 'exitfull' : 'full', 18);
      button.title = document.fullscreenElement ? 'Exit fullscreen (F)' : 'Fullscreen (F)';
    }
  });

  let depth = 0;
  window.addEventListener('dragenter', (event) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    depth += 1;
    $('#drop').hidden = false;
  });
  window.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (!depth) $('#drop').hidden = true;
  });
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => {
    event.preventDefault();
    depth = 0;
    $('#drop').hidden = true;

    const files = [...(event.dataTransfer?.files || [])];
    const paths = files.map((file) => api.pathForFile(file)).filter(Boolean);
    if (!paths.length) return;

    const first = paths[0];
    const name = first.split(/[\\/]/).pop();
    if (!(state.files || []).some((file) => file.path === first)) {
      state.files = [...(state.files || []), { path: first, name, size: 0, mtime: Date.now() }];
      persist();
      render();
    }

    openPlayer(
      {
        id: `file:${first}`,
        source: 'local',
        media: 'local',
        title: prettyName(name),
        path: first,
        year: null,
        rating: null,
        poster: null,
        backdrop: null,
        overview: '',
        genres: [],
        cast: []
      },
      first
    );
  });
}

function bindKeys() {
  document.addEventListener('keydown', (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    const video = player.video;

    if (document.querySelector('.workspace-dialog[open]')) return;

    if (!$('#trailer').hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeTrailer();
      }
      return;
    }

    if (event.altKey && event.key === 'ArrowLeft' && !ui.wizard.open) {
      event.preventDefault();
      if (video) closePlayer();
      else goBack();
      return;
    }
    if (video) {
      const key = event.key.toLowerCase();
      if (event.key === 'Escape') {
        const menu = player.el?.querySelector('.pl-menu');
        if (menu && !menu.hidden) {
          menu.hidden = true;
          return;
        }
        event.preventDefault();
        closePlayer();
      } else if (event.key === ' ') {
        event.preventDefault();
        if (video.paused) video.play().catch(() => {});
        else video.pause();
      } else if (event.key === 'ArrowLeft' || key === 'j') {
        event.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - (event.shiftKey ? 30 : 5));
      } else if (event.key === 'ArrowRight' || key === 'l') {
        event.preventDefault();
        video.currentTime = Math.min(video.duration || 0, video.currentTime + (event.shiftKey ? 30 : 5));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        video.volume = Math.min(1, video.volume + 0.05);
        video.muted = false;
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        video.volume = Math.max(0, video.volume - 0.05);
      } else if (key === 'f') {
        event.preventDefault();
        plToggleFullscreen();
      } else if (key === 'm') {
        event.preventDefault();
        video.muted = !video.muted;
      } else if (key === 'c') {
        event.preventDefault();
        plToggleSubs();
      } else if (key === 'p') {
        event.preventDefault();
        video.requestPictureInPicture?.().catch(() => {});
      }
      plPoke();
      return;
    }

    if (ui.wizard.open) {
      if (event.key === 'Escape') closeWizard();
      if (event.key === 'Enter' && !/^(BUTTON|INPUT)$/.test(document.activeElement?.tagName || '')) {
        const input = $('#wiz-key');
        if (input) ui.wizard.draft.tmdbKey = input.value.trim();
        if (ui.wizard.step === WIZARD_STEPS - 1) finishWizard();
        else {
          ui.wizard.step += 1;
          renderWizard();
        }
      }
      return;
    }

    if (event.altKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      if (ui.detail) backFromDetail();
      else goBack();
      return;
    }

    if (event.key === 'Backspace' && !typing) {
      event.preventDefault();
      if (ui.detail) backFromDetail();
      else goBack();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (event.shiftKey) {
        openCommands();
        return;
      }
      const search = $('#search');
      search.focus();
      search.select();
      return;
    }

    if (event.key === '/' && !typing) {
      event.preventDefault();
      $('#search').focus();
      return;
    }

    if (event.key === 'Escape') {
      if (!$('#pmenu').hidden) closeProfileMenu();
      else if (!$('#pedit').hidden) closeProfileEditor();
      else if (!$('#profiles').hidden) closeProfiles();
      else if (ui.detail) backFromDetail();
      else if (ui.query) {
        const search = $('#search');
        search.value = '';
        ui.query = '';
        store.search = null;
        render();
      } else if (backStack.length) goBack();
    }
  });
}

/* =================================================================== boot */

async function boot() {
  hydrateIcons();

  state = await api.getState();
  ensureProfiles();
  persist();
  applyTheme(state.prefs.theme, state.prefs.accent);
  render();

  try {
    info = await api.info();
  } catch {
    /* cosmetic */
  }

  bindEvents();
  bindKeys();
  bindWorkspace();
  loadCatalog();

  if (!state.wizardDone) openWizard();
  else if ((state.profiles || []).length > 1) openProfilesPicker();
}

boot().catch((error) => {
  console.error('Nebula failed to start', error);
  document.body.innerHTML = `<div style="padding:40px;font-family:system-ui;color:#eee">
    <h1>Nebula failed to start</h1>
    <pre style="white-space:pre-wrap">${esc(error?.message || error)}</pre>
  </div>`;
});
