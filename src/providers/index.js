'use strict';

/**
 * Provider registry. Every provider implements the same interface:
 *
 *   name, label, capabilities
 *   getMovieMeta(id)                     -> unified meta | null
 *   getTVMeta(id)                        -> unified meta | null
 *   getEpisodeMeta(id, season, episode)  -> unified meta | null
 *   isAvailable(id, season?, episode?)   -> boolean
 *   getEmbedUrl({ mediaType, id, season?, episode?, autoplay?, autonext?, startAt?,
 *                 dsLang?, subUrl?, subLabel?, subLang?, host? }) -> string
 *   getSubtitleParams({ dsLang?, subUrl?, subLabel?, subLang? })  -> object
 *
 * Add a third provider by writing a module with that interface and calling
 * register(module). Metadata is merged: descriptive fields come from 2Embed,
 * playback and availability fields from the playback provider.
 */

const twoEmbed = require('./twoembed');
const vidsrc = require('./vidsrc');
const cinesrc = require('./cinesrc');
const { vidsrcConfig } = require('./config');
const { isImdb } = require('./ids');

const registry = new Map();
const REQUIRED = ['name', 'getMovieMeta', 'getTVMeta', 'getEpisodeMeta', 'isAvailable', 'getEmbedUrl', 'getSubtitleParams'];

function register(provider) {
  for (const key of REQUIRED) {
    if (!provider || provider[key] === undefined) throw new Error(`Provider is missing ${key}`);
  }
  registry.set(provider.name, provider);
  return provider;
}

register(twoEmbed);
register(vidsrc);
register(cinesrc);

function enabled(name) {
  if (name === 'vidsrc') return vidsrcConfig().enabled;
  return registry.has(name);
}

function get(name) {
  const provider = registry.get(String(name || '').toLowerCase());
  return provider && enabled(provider.name) ? provider : null;
}

function list() {
  return [...registry.values()]
    .filter((p) => enabled(p.name))
    .map(({ name, label, capabilities }) => ({ name, label, capabilities }));
}

const DESCRIPTIVE = ['title', 'original_title', 'year', 'overview', 'tagline', 'status', 'release_date', 'runtime', 'genres',
  'rating', 'vote_count', 'poster', 'backdrops', 'trailer', 'cast', 'episode_title', 'air_date', 'still', 'show_title'];
const PLAYBACK = ['quality', 'embed_url', 'embed_url_tmdb', 'seasons', 'total_episodes', 'time_added'];

/** Merge descriptive metadata with playback metadata into one object. */
function merge(descriptive, playback, mediaType) {
  if (!descriptive && !playback) return null;
  const out = { type: playback?.type || descriptive?.type || mediaType };
  for (const key of DESCRIPTIVE) {
    const value = descriptive?.[key] ?? playback?.[key];
    if (value !== undefined && value !== null) out[key] = value;
  }
  out.title = descriptive?.title || playback?.title || playback?.show_title || null;
  out.imdb_id = descriptive?.imdb_id || playback?.imdb_id || null;
  out.tmdb_id = descriptive?.tmdb_id || playback?.tmdb_id || null;
  if (playback) {
    for (const key of PLAYBACK) if (playback[key] !== undefined && playback[key] !== null) out[key] = playback[key];
  }
  if (!out.seasons && descriptive?.seasons) out.seasons = descriptive.seasons;
  for (const key of ['season', 'episode']) {
    const value = playback?.[key] ?? descriptive?.[key];
    if (value !== undefined && value !== null) out[key] = value;
  }
  out.sources = [descriptive?.provider, playback?.provider].filter(Boolean);
  return out;
}

function metaCall(provider, mediaType, id, season, episode) {
  if (mediaType === 'movie') return provider.getMovieMeta(id);
  return season && episode ? provider.getEpisodeMeta(id, season, episode) : provider.getTVMeta(id);
}

const soft = (promise) => promise.catch(() => null);

/**
 * Unified lookup. Accepts IMDb or TMDB IDs and derives the other kind when
 * only one provider knows the title. Returns { meta, available, playable, descriptive }.
 */
async function lookup({ mediaType, id, season, episode, playback = 'vidsrc' }) {
  const player = get(playback);
  // Only providers with an availability API (VidSrc) are asked for their own metadata.
  const usesOwnInfo = Boolean(player && player !== twoEmbed && player.capabilities?.availability);
  const [first, second] = await Promise.all([
    soft(metaCall(twoEmbed, mediaType, id, season, episode)),
    usesOwnInfo ? metaCall(player, mediaType, id, season, episode) : Promise.resolve(null)
  ]);
  let desc = first;
  let play = second;
  if (!desc && play) {
    const other = isImdb(id) ? play.tmdb_id : play.imdb_id;
    if (other) desc = await soft(metaCall(twoEmbed, mediaType, other, season, episode));
  }
  if (usesOwnInfo && !play && desc) {
    const other = isImdb(id) ? desc.tmdb_id : desc.imdb_id;
    if (other && other !== id) play = await metaCall(player, mediaType, other, season, episode);
  }
  const available = usesOwnInfo ? Boolean(play) : Boolean(desc);
  return { meta: merge(desc, play, mediaType), available, playable: play, descriptive: desc };
}

module.exports = { register, get, list, merge, lookup, registry, twoEmbed, vidsrc, cinesrc };
