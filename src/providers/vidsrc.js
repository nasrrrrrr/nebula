'use strict';

/**
 * VidSrc provider (vidsrc.sh). No API key, no sign-up.
 *   Embeds   /embed/movie/{id}, /embed/tv/{id}[/{s}/{e}]         HTML, use in an iframe
 *   Info     /info/movie/{id}.json, /info/tv/{id}[/{s}/{e}].json  200 available, 404 not
 *   Latest   /{movies|tvshows|episodes}/latest/page-{N}.json
 *   ID lists /ids/{movie_imdb|movie_tmdb|tv_imdb|tv_tmdb|eps_imdb|eps_tmdb}.txt
 */

const { get } = require('./http');
const { TtlCache } = require('./cache');
const { vidsrcConfig, httpsOrigin } = require('./config');
const { parseLangs, checkSubUrl } = require('./ids');

const cache = new TtlCache(800);
const name = 'vidsrc';
const label = 'VidSrc';
const LATEST = new Set(['movies', 'tvshows', 'episodes']);
const ID_LISTS = new Set(['movie_imdb', 'movie_tmdb', 'tv_imdb', 'tv_tmdb', 'eps_imdb', 'eps_tmdb']);

function origin(host) {
  const cfg = vidsrcConfig();
  if (!host) return cfg.host;
  return httpsOrigin(host) || cfg.host;
}

async function info(path) {
  const cfg = vidsrcConfig();
  const url = `${cfg.host}/info/${path}.json`;
  return cache.wrap(url, cfg.cacheTtlMs, async () => {
    const { status, body } = await get(url);
    if (status === 404 || !body || Number(body.status_code) === 404) return null;
    return body;
  });
}

const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

function unify(raw) {
  if (!raw) return null;
  return {
    provider: name,
    type: raw.type || 'movie',
    imdb_id: raw.imdb_id || null,
    tmdb_id: raw.tmdb_id ? String(raw.tmdb_id) : null,
    title: raw.title || raw.show_title || null,
    show_title: raw.show_title,
    year: num(raw.year),
    rating: num(raw.imdb_rating),
    poster: raw.poster || null,
    quality: raw.quality || null,
    embed_url: raw.embed_url || null,
    embed_url_tmdb: raw.embed_url_tmdb || null,
    time_added: raw.time_added || null,
    seasons: Array.isArray(raw.seasons) ? raw.seasons.map((s) => ({
      season: num(s.season),
      episodes: num(s.episodes),
      first_episode: num(s.first_episode),
      last_episode: num(s.last_episode),
      quality: s.quality || null
    })) : undefined,
    total_episodes: raw.total_episodes === undefined ? undefined : num(raw.total_episodes),
    season: raw.season === undefined ? undefined : num(raw.season),
    episode: raw.episode === undefined ? undefined : num(raw.episode),
    available: true
  };
}

const getMovieMeta = async (id) => unify(await info(`movie/${encodeURIComponent(id)}`));
const getTVMeta = async (id) => unify(await info(`tv/${encodeURIComponent(id)}`));
const getEpisodeMeta = async (id, s, e) => unify(await info(`tv/${encodeURIComponent(id)}/${Number(s)}/${Number(e)}`));

async function isAvailable(id, season, episode) {
  if (season && episode) return Boolean(await getEpisodeMeta(id, season, episode));
  if (season) {
    const show = await getTVMeta(id);
    return Boolean(show?.seasons?.some((x) => x.season === Number(season)));
  }
  return Boolean((await getMovieMeta(id)) || (await getTVMeta(id)));
}

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

/** Keeps only valid subtitle settings. Throws (status 400) on invalid input. */
function getSubtitleParams({ dsLang, subUrl, subLabel, subLang } = {}) {
  const out = {};
  const langs = parseLangs(dsLang);
  if (langs === undefined) throw badRequest('ds_lang accepts up to 3 comma-separated ISO 639 codes, or none');
  // 'none' matches no track, so the player starts with subtitles off.
  if (langs) out.ds_lang = langs;
  const sub = checkSubUrl(subUrl);
  if (!sub.ok) throw badRequest(sub.error);
  if (sub.url) {
    out.sub_url = sub.url;
    if (subLabel) out.sub_label = String(subLabel).slice(0, 60);
    const lang = parseLangs(subLang);
    if (lang && lang !== 'none' && !lang.includes(',')) out.sub_lang = lang;
  }
  return out;
}

/**
 * Builds a VidSrc embed URL. `host` swaps the origin for a mirror or custom
 * domain (any https origin). Season without episode yields the whole-show picker.
 */
function getEmbedUrl({ mediaType, id, season, episode, autoplay, autonext, startAt, dsLang, subUrl, subLabel, subLang, host } = {}) {
  const parts = mediaType === 'movie'
    ? ['movie', id]
    : ['tv', id, ...(season && episode ? [Number(season), Number(episode)] : [])];
  const url = new URL(`/embed/${parts.map((p) => encodeURIComponent(p)).join('/')}`, origin(host));
  const given = (v) => v !== undefined && v !== null && v !== '';
  if (given(autoplay)) url.searchParams.set('autoplay', Number(autoplay) ? '1' : '0');
  if (mediaType !== 'movie' && given(autonext)) url.searchParams.set('autonext', Number(autonext) ? '1' : '0');
  const start = Number(startAt);
  if (Number.isFinite(start) && start > 0) url.searchParams.set('startAt', String(Math.round(start * 10) / 10));
  for (const [key, value] of Object.entries(getSubtitleParams({ dsLang, subUrl, subLabel, subLang }))) {
    url.searchParams.set(key, value);
  }
  // Keep the ds_lang priority list readable (en,fr,de rather than en%2Cfr%2Cde).
  return url.href.replace(/([?&]ds_lang=)([^&]*)/, (_m, key, value) => key + value.replace(/%2C/gi, ','));
}

async function latest(kind, page = 1) {
  if (!LATEST.has(kind)) return null;
  const cfg = vidsrcConfig();
  const url = `${cfg.host}/${kind}/latest/page-${Number(page)}.json`;
  return cache.wrap(url, cfg.cacheTtlMs, async () => {
    const { status, body } = await get(url);
    return status === 404 ? { result: [], pages: 0 } : body;
  });
}

async function ids(list) {
  if (!ID_LISTS.has(list)) return null;
  const cfg = vidsrcConfig();
  const url = `${cfg.host}/ids/${list}.txt`;
  return cache.wrap(url, cfg.idsCacheTtlMs, async () => {
    const { status, body } = await get(url, { as: 'text', timeoutMs: 30000 });
    return status === 404 ? '' : body;
  });
}

module.exports = {
  name,
  label,
  capabilities: { metadata: true, embed: true, availability: true, subtitles: true, controls: true, events: true },
  getMovieMeta,
  getTVMeta,
  getEpisodeMeta,
  isAvailable,
  getEmbedUrl,
  getSubtitleParams,
  latest,
  ids,
  LATEST,
  ID_LISTS,
  cache
};
