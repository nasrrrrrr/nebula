'use strict';

/**
 * CineSrc provider (cinesrc.st), the main playback source.
 *   Movie  https://cinesrc.st/embed/movie/{tmdb_id}
 *   TV     https://cinesrc.st/embed/tv/{tmdb_id}?s={season}&e={episode}
 * Content is identified by TMDB IDs only. There is no availability API, so
 * a title is treated as playable when 2Embed knows its TMDB ID.
 * Events arrive as postMessage { type: 'cinesrc:*' }; commands go out as
 * { type: 'cinesrc:command', command, args }.
 */

const { httpsOrigin } = require('./config');

const name = 'cinesrc';
const label = 'CineSrc';

function host() {
  return httpsOrigin(process.env.CINESRC_HOST || 'https://cinesrc.st') || 'https://cinesrc.st';
}

const none = async () => null;

function getEmbedUrl({ mediaType, id, season, episode, startAt, autonext, autoplay, color, quality, seek, autoskip, lastserver } = {}) {
  if (!/^\d+$/.test(String(id))) throw Object.assign(new Error('CineSrc needs a TMDB ID'), { status: 400 });
  const url = new URL(`/embed/${mediaType === 'movie' ? 'movie' : 'tv'}/${id}`, host());
  if (mediaType !== 'movie') {
    url.searchParams.set('s', String(Number(season) || 1));
    url.searchParams.set('e', String(Number(episode) || 1));
  }
  const start = Number(startAt);
  if (Number.isFinite(start) && start > 0) {
    url.searchParams.set('t', String(Math.floor(start)));
    // Continue straight from where the viewer left off, without a prompt.
    url.searchParams.set('continueprompt', 'false');
  }
  if (autoplay !== undefined && autoplay !== null && autoplay !== '') url.searchParams.set('autoplay', Number(autoplay) ? 'true' : 'false');
  if (mediaType !== 'movie' && autonext !== undefined && autonext !== null && autonext !== '') {
    url.searchParams.set('autonext', Number(autonext) ? 'true' : 'false');
  }
  if (/^#?[0-9a-f]{6}$/i.test(String(color || ''))) url.searchParams.set('color', `#${String(color).replace('#', '')}`);
  if (/^(2160|1440|1080|720|480|360)$/.test(String(quality || ''))) url.searchParams.set('quality', String(quality));
  if (Number(seek) >= 1 && Number(seek) <= 99) url.searchParams.set('seek', String(Math.round(seek)));
  if (autoskip) url.searchParams.set('autoskip', 'true');
  // Start on the server the viewer picked last time (e.g. to avoid a 3D copy).
  url.searchParams.set('prioritize', 'true');
  if (/^[\w.-]{1,40}$/.test(String(lastserver || ''))) url.searchParams.set('lastserver', String(lastserver));
  // CineSrc's own Back button (left, with its controls); it tells Nebula when pressed.
  url.searchParams.set('back', 'close');
  return url.href;
}

/** CineSrc picks subtitles inside its own player. */
function getSubtitleParams() {
  return {};
}

module.exports = {
  name,
  label,
  capabilities: { metadata: false, embed: true, availability: false, subtitles: false, controls: true, events: true, tmdbOnly: true },
  getMovieMeta: none,
  getTVMeta: none,
  getEpisodeMeta: none,
  isAvailable: async () => true,
  getEmbedUrl,
  getSubtitleParams,
  host
};
