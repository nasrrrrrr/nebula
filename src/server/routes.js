'use strict';

/**
 * Online playback routes. Framework-free: handle(url) resolves to
 * { status, body, type?, cache? }.
 *
 * Status convention (all routes): a title that is not available is NOT an
 * error. It answers HTTP 200 with { available: false }. 400 = invalid input,
 * 404 = unknown route (or VidSrc disabled), 502 = provider unreachable.
 */

const providers = require('../providers');
const { vidsrcConfig } = require('../providers/config');
const { parseId, positiveInt } = require('../providers/ids');
const { nextEpisode, previousEpisode } = require('../online/core');
const ai = require('../ai');
const discover = require('./discover');

const json = (body, status = 200, extra = {}) => ({ status, body, type: 'application/json', ...extra });
const fail = (status, error) => json({ error }, status);

function playOptions(params, mediaType) {
  const cfg = vidsrcConfig();
  const pick = (key, fallback) => (params.has(key) ? params.get(key) : fallback);
  return {
    autoplay: pick('autoplay', cfg.defaultAutoplay),
    autonext: mediaType === 'tv' ? pick('autonext', cfg.defaultAutonext) : undefined,
    startAt: params.get('startAt') || undefined,
    dsLang: pick('ds_lang', cfg.defaultDsLang),
    subUrl: params.get('sub_url') || undefined,
    subLabel: params.get('sub_label') || undefined,
    subLang: params.get('sub_lang') || undefined,
    color: params.get('color') || undefined,
    quality: params.get('quality') || undefined,
    autoskip: params.get('autoskip') === '1' || undefined,
    lastserver: params.get('lastserver') || undefined
  };
}

function hostOption(params) {
  const host = params.get('host');
  if (!host) return undefined;
  // Configured mirrors or any https origin (a custom domain pointed at VidSrc).
  try {
    const url = new URL(host);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
    return url.origin;
  } catch {
    throw Object.assign(new Error('host must be an https:// origin'), { status: 400 });
  }
}

function summary(meta) {
  if (!meta) return {};
  const pick = ['title', 'year', 'overview', 'tagline', 'genres', 'rating', 'runtime', 'poster', 'trailer', 'release_date',
    'episode_title', 'air_date', 'still', 'time_added', 'total_episodes'];
  const out = {};
  for (const key of pick) if (meta[key] !== undefined && meta[key] !== null) out[key] = meta[key];
  if (meta.backdrops?.length) out.backdrop = meta.backdrops[0];
  if (meta.seasons) out.seasons = meta.seasons;
  return out;
}

async function play(params, mediaType, id, season, episode) {
  const providerName = (params.get('provider') || 'vidsrc').toLowerCase();
  const provider = providers.get(providerName);
  if (!provider) return fail(400, `Unknown or disabled provider: ${providerName}`);
  const options = playOptions(params, mediaType);
  const host = hostOption(params);
  // Validate subtitle input before any network call.
  if (provider.name === 'vidsrc') provider.getSubtitleParams(options);

  const { meta, available } = await providers.lookup({ mediaType, id, season, episode, playback: provider.name });
  const imdb = meta?.imdb_id || (id.startsWith('tt') ? id : null);
  const tmdb = meta?.tmdb_id || (id.startsWith('tt') ? null : id);
  // 2Embed prefers IMDb IDs, CineSrc only takes TMDB IDs, VidSrc takes either.
  const idFor = (name) => (name === '2embed' ? imdb || tmdb || id : name === 'cinesrc' ? tmdb : id);
  const embedId = idFor(provider.name);
  const embed = available && embedId
    ? provider.getEmbedUrl({ mediaType, id: embedId, season, episode, host, ...options })
    : null;
  const alternatives = {};
  for (const other of providers.list()) {
    if (other.name === provider.name) continue;
    const impl = providers.get(other.name);
    if (!idFor(other.name)) continue;
    try {
      alternatives[other.name] = impl.getEmbedUrl({
        mediaType, id: idFor(other.name), season, episode, ...options
      });
    } catch { /* skip */ }
  }
  const seasons = meta?.seasons;
  return json({
    available: Boolean(available && embed),
    provider: provider.name,
    type: season ? 'episode' : mediaType,
    embed_url: embed,
    quality: meta?.quality ?? null,
    imdb_id: imdb,
    tmdb_id: tmdb,
    ...summary(meta),
    title: meta?.title || null,
    season: season || null,
    episode: episode || null,
    next: season && episode && seasons ? nextEpisode(seasons, season, episode) : null,
    previous: season && episode && seasons ? previousEpisode(seasons, season, episode) : null,
    alternatives,
    ...(available ? {} : { message: 'This title is not available from this provider.' })
  });
}

async function availability(mediaType, id, season, episode) {
  const vs = providers.vidsrc;
  let meta;
  if (mediaType === 'movie') meta = await vs.getMovieMeta(id);
  else if (season && episode) meta = await vs.getEpisodeMeta(id, season, episode);
  else meta = await vs.getTVMeta(id);
  if (!meta) return json({ available: false, quality: null });
  const body = { available: true, quality: meta.quality, imdb_id: meta.imdb_id, tmdb_id: meta.tmdb_id, title: meta.title };
  if (meta.seasons) {
    body.seasons = meta.seasons;
    body.total_episodes = meta.total_episodes;
  }
  if (season && episode) Object.assign(body, { season, episode });
  return json(body);
}

/* ------------------------------------------------------------- catalog (2Embed) */

const MEDIA = { movie: 'movie', movies: 'movie', tv: 'tv', shows: 'tv' };

async function catalog(parts, params) {
  const te = providers.twoEmbed;
  const page = positiveInt(params.get('page') || 1, 1000) || 1;
  // /catalog/season/{id}/{n} is shorthand for /catalog/season/tv/{id}/{n}.
  if (parts[0] === 'season' && parts.length === 3) parts = ['season', 'tv', parts[1], parts[2]];
  const [kind, rawMedia, rawId, rawSeason] = parts;
  const media = MEDIA[rawMedia];
  if (!media) return null;
  if (kind === 'trending') {
    const windowParam = ['day', 'week', 'month'].includes(params.get('time_window')) ? params.get('time_window') : 'week';
    return json(await (media === 'movie' ? te.trending(windowParam, page) : te.trendingTv(windowParam, page)) || { results: [] });
  }
  if (kind === 'upcoming') {
    // Titles not out yet, soonest first, gathered from 2Embed's trending lists.
    const today = new Date().toISOString().slice(0, 10);
    const lists = await Promise.all(['day', 'week', 'month'].flatMap((w) => [1, 2, 3, 4, 5].map((p) =>
      (media === 'movie' ? te.trending(w, p) : te.trendingTv(w, p)).catch(() => null))));
    const seen = new Set();
    const results = lists.flatMap((d) => d?.results || [])
      .filter((x) => x && x.poster && (x.status === 'upcoming' || String(x.release_date || x.first_air_date || '') > today))
      .filter((x) => { const id = x.imdb_id || x.tmdb_id; if (!id || seen.has(id)) return false; seen.add(id); return true; })
      .sort((a, b) => String(a.release_date || a.first_air_date || '9999').localeCompare(String(b.release_date || b.first_air_date || '9999')));
    return json({ results, total_pages: 1 });
  }
  if (kind === 'search') {
    const q = String(params.get('q') || '').trim().slice(0, 160);
    if (!q) return fail(400, 'q is required');
    return json(await (media === 'movie' ? te.search(q, page) : te.searchTv(q, page)) || { results: [] });
  }
  const parsed = parseId(rawId);
  if (!parsed) return fail(400, 'Use an IMDb (tt…) or TMDB (numeric) ID');
  if (kind === 'similar') return json(await (media === 'movie' ? te.similar(parsed.id, page) : te.similarTv(parsed.id, page)) || { results: [] });
  if (kind === 'meta') {
    const { meta, available } = await providers.lookup({ mediaType: media, id: parsed.id });
    return json(meta ? { ...meta, available } : { available: false });
  }
  if (kind === 'season' && media === 'tv') {
    const n = positiveInt(rawSeason, 200);
    if (!n) return fail(400, 'season must be a positive integer');
    return json(await te.season(parsed.id, n) || { episodes: [] });
  }
  return null;
}

/* --------------------------------------------------------------------- router */

async function route(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const params = url.searchParams;
  const cfg = vidsrcConfig();

  if (path === '/config') {
    return json({
      vidsrc: {
        enabled: cfg.enabled,
        host: cfg.host,
        mirrors: cfg.mirrors,
        defaults: { autoplay: cfg.defaultAutoplay, autonext: cfg.defaultAutonext, ds_lang: cfg.defaultDsLang }
      },
      providers: providers.list()
    });
  }

  // Kept for compatibility with the 2.1 player.
  if (path === '/search/movies') {
    const q = String(params.get('q') || '').trim().slice(0, 160);
    const page = positiveInt(params.get('page') || 1, 1000);
    if (!q || !page) return fail(400, 'q is required');
    return json(await providers.twoEmbed.search(q, page) || { results: [] });
  }

  if (path.startsWith('/catalog/')) return catalog(path.split('/').slice(2), params);

  // TMDB discover: genre shelves, streaming originals, top rated (needs the TMDB key).
  if (path.startsWith('/discover/')) {
    const body = await discover.route(path, params);
    return body ? json(body) : null;
  }

  // AI: "more like this", natural-language search, franchise lookup.
  if (path === '/ai/status') return json({ model: ai.aiModel() });
  if (path === '/ai/search') {
    const q = String(params.get('q') || '').trim();
    if (!q) return fail(400, 'q is required');
    return json(await ai.search(q));
  }
  const aiRoute = /^\/ai\/(similar|franchise)\/(movie|tv)\/([^/]+)$/.exec(path);
  if (aiRoute) {
    const parsed = parseId(aiRoute[3]);
    if (!parsed) return fail(400, 'Use an IMDb (tt…) or TMDB (numeric) ID');
    return json(await (aiRoute[1] === 'similar' ? ai.similar(aiRoute[2], parsed.id) : ai.franchise(aiRoute[2], parsed.id)));
  }

  const vidsrcRoute = /^\/(play|availability|latest|ids)(\/|$)/.test(path);
  if (vidsrcRoute && !cfg.enabled) return fail(404, 'VidSrc is disabled (VIDSRC_ENABLED=false)');

  const latest = /^\/latest\/(movies|tvshows|episodes)\/page-([1-9]\d{0,4})$/.exec(path);
  if (latest) return json(await providers.vidsrc.latest(latest[1], Number(latest[2])), 200, { cache: cfg.cacheTtlMs });

  const ids = /^\/ids\/(movie_imdb|movie_tmdb|tv_imdb|tv_tmdb|eps_imdb|eps_tmdb)(?:\.txt)?$/.exec(path);
  if (ids) return { status: 200, body: await providers.vidsrc.ids(ids[1]), type: 'text/plain; charset=utf-8', cache: cfg.idsCacheTtlMs };

  const media = /^\/(play|availability)\/(movie|tv)\/([^/]+)(?:\/([^/]+)\/([^/]+))?$/.exec(path);
  if (!media) return null;
  const [, action, mediaType, rawId, rawSeason, rawEpisode] = media;
  const parsed = parseId(rawId);
  if (!parsed) return fail(400, 'Use an IMDb (tt…) or TMDB (numeric) ID');
  if (mediaType === 'movie' && rawSeason) return null;
  let season = null;
  let episode = null;
  if (rawSeason) {
    season = positiveInt(rawSeason, 200);
    episode = positiveInt(rawEpisode, 5000);
    if (!season || !episode) return fail(400, 'season and episode must be positive integers');
  }
  return action === 'play'
    ? play(params, mediaType, parsed.id, season, episode)
    : availability(mediaType, parsed.id, season, episode);
}

async function handle(url) {
  try {
    const result = await route(url);
    return result || fail(404, 'Unknown route');
  } catch (error) {
    if (error?.status === 400) return fail(400, error.message);
    return fail(502, error?.message || 'Provider unavailable');
  }
}

module.exports = { handle, route };
