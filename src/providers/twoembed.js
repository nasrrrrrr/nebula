'use strict';

/**
 * 2Embed provider. Supplies descriptive metadata (api.2embed.cc) and its own
 * embed player (www.2embed.cc). Endpoints and response shapes are consumed
 * exactly as 2Embed publishes them; nothing here changes them.
 */

const { get } = require('./http');
const { TtlCache } = require('./cache');
const { twoEmbedConfig } = require('./config');
const { isImdb } = require('./ids');

const cache = new TtlCache(600);
const name = '2embed';
const label = '2Embed';

const idParam = (id) => (isImdb(id) ? { imdb_id: id } : { tmdb_id: String(id) });

async function api(path, params) {
  const { apiBase, cacheTtlMs } = twoEmbedConfig();
  const url = `${apiBase}/${path}?${new URLSearchParams(params)}`;
  return cache.wrap(url, cacheTtlMs, async () => {
    const { status, body } = await get(url, { notFound: [400, 404] });
    if (status === 404 || !body || body.error) return null;
    return body;
  });
}

/* ------------------------------------------------------ raw 2Embed passthrough */

const trending = (timeWindow = 'week', page = 1) => api('trending', { time_window: timeWindow, page });
const trendingTv = (timeWindow = 'week', page = 1) => api('trendingtv', { time_window: timeWindow, page });
const search = (q, page = 1) => api('search', { q, page });
const searchTv = (q, page = 1) => api('searchtv', { q, page });
const similar = (id, page = 1) => api('similar', { ...idParam(id), page });
const similarTv = (id, page = 1) => api('similartv', { ...idParam(id), page });
const season = (id, number) => api('season', { ...idParam(id), season: number });

/* ------------------------------------------------------------ unified schema */

const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const year = (raw) => num(raw.year || raw.first_air_year || String(raw.release_date || raw.first_air_date || '').slice(0, 4));

function unify(raw, type) {
  if (!raw) return null;
  return {
    provider: name,
    type,
    imdb_id: raw.imdb_id || null,
    tmdb_id: raw.tmdb_id ? String(raw.tmdb_id) : null,
    title: raw.title || raw.name || null,
    original_title: raw.original_title || raw.original_name || null,
    year: year(raw),
    overview: raw.overview || raw.plot || null,
    tagline: raw.tagline || null,
    status: raw.status || null,
    release_date: raw.release_date || raw.first_air_date || null,
    runtime: num(raw.runtime),
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    rating: num(raw.vote_average),
    vote_count: num(raw.vote_count),
    poster: raw.poster || null,
    backdrops: Array.isArray(raw.backdrops) ? raw.backdrops : [],
    trailer: raw.trailer || null,
    cast: Array.isArray(raw.cast) ? raw.cast.slice(0, 20).map(({ name: n, character, profile }) => ({ name: n, character, profile })) : [],
    seasons: Array.isArray(raw.seasons)
      ? raw.seasons.filter((s) => s.season_number > 0).map((s) => ({
        season: s.season_number, episodes: num(s.episode_count), name: s.name || null, poster: s.poster || null, air_date: s.air_date || null
      }))
      : undefined
  };
}

async function getMovieMeta(id) {
  return unify(await api('movie', idParam(id)), 'movie');
}

async function getTVMeta(id) {
  return unify(await api('tv', idParam(id)), 'tv');
}

async function getEpisodeMeta(id, seasonNumber, episodeNumber) {
  const [show, detail] = await Promise.all([getTVMeta(id), season(id, seasonNumber)]);
  if (!show) return null;
  const ep = detail?.episodes?.find((e) => Number(e.episode_number) === Number(episodeNumber));
  if (detail && !ep) return null;
  return {
    ...show,
    type: 'episode',
    show_title: show.title,
    season: Number(seasonNumber),
    episode: Number(episodeNumber),
    episode_title: ep?.name || null,
    overview: ep?.overview || show.overview,
    air_date: ep?.air_date || null,
    still: ep?.still || null
  };
}

async function isAvailable(id, seasonNumber, episodeNumber) {
  const meta = seasonNumber ? await getEpisodeMeta(id, seasonNumber, episodeNumber || 1) : (await getMovieMeta(id)) || (await getTVMeta(id));
  return Boolean(meta);
}

/** 2Embed's own format: /embed/{id} and /embedtv/{id}&s={s}&e={e}. */
function getEmbedUrl({ mediaType, id, season: s, episode: e } = {}) {
  const { embedBase } = twoEmbedConfig();
  if (mediaType === 'movie') return `${embedBase}/embed/${encodeURIComponent(id)}`;
  return `${embedBase}/embedtv/${encodeURIComponent(id)}&s=${Number(s) || 1}&e=${Number(e) || 1}`;
}

/** 2Embed exposes no subtitle parameters; subtitles are chosen inside its player. */
function getSubtitleParams() {
  return {};
}

module.exports = {
  name,
  label,
  capabilities: { metadata: true, embed: true, availability: false, subtitles: false, controls: false, events: false },
  getMovieMeta,
  getTVMeta,
  getEpisodeMeta,
  isAvailable,
  getEmbedUrl,
  getSubtitleParams,
  trending,
  trendingTv,
  search,
  searchTv,
  similar,
  similarTv,
  season,
  cache
};
