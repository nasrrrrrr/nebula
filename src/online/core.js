/* Shared, dependency-free helpers for the online player and its server.
 * Loaded in the browser as window.PlayerCore and in Node via require(). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlayerCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RATE_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
  const LANGUAGES = [
    ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese'],
    ['nl', 'Dutch'], ['ar', 'Arabic'], ['tr', 'Turkish'], ['ru', 'Russian'], ['pl', 'Polish'], ['sv', 'Swedish'],
    ['no', 'Norwegian'], ['da', 'Danish'], ['fi', 'Finnish'], ['el', 'Greek'], ['he', 'Hebrew'], ['hi', 'Hindi'],
    ['ja', 'Japanese'], ['ko', 'Korean'], ['zh', 'Chinese'], ['th', 'Thai'], ['vi', 'Vietnamese'], ['id', 'Indonesian'],
    ['ms', 'Malay'], ['ro', 'Romanian'], ['hu', 'Hungarian'], ['cs', 'Czech'], ['uk', 'Ukrainian'], ['fa', 'Persian']
  ];

  /** localStorage keys. Subtitle keys follow the vidsrc.sub.* convention. */
  const KEYS = {
    dsLang: 'vidsrc.sub.dsLang',
    subUrl: 'vidsrc.sub.url',
    subLabel: 'vidsrc.sub.label',
    subLang: 'vidsrc.sub.lang',
    rate: 'vidsrc.rate',
    autoplay: 'vidsrc.autoplay',
    autonext: 'vidsrc.autonext',
    provider: 'vidsrc.provider',
    host: 'vidsrc.host',
    customHost: 'vidsrc.customHost',
    recent: 'vidsrc.recent'
  };

  function idKind(id) {
    const text = String(id == null ? '' : id).trim();
    if (/^tt\d{5,10}$/.test(text)) return 'imdb';
    if (/^[1-9]\d{0,9}$/.test(text)) return 'tmdb';
    return null;
  }

  /** Resume keys: progress_{id} for movies, progress_{id}_{s}_{e} for episodes. */
  function progressKey(id, season, episode) {
    return season && episode ? `progress_${id}_${season}_${episode}` : `progress_${id}`;
  }

  /** Returns 'none', a normalized list (max 3), '' for empty, or null when invalid. */
  function normalizeLangs(input) {
    const list = Array.isArray(input) ? input : String(input == null ? '' : input).split(',');
    const codes = [];
    for (const raw of list) {
      const code = String(raw).trim().toLowerCase();
      if (!code) continue;
      if (code === 'none') return 'none';
      if (!/^[a-z]{2,3}$/.test(code)) return null;
      if (!codes.includes(code)) codes.push(code);
    }
    if (codes.length > 3) return null;
    return codes.join(',');
  }

  /** Client-side sub_url rules: public https only. */
  function validateSubUrl(raw) {
    const text = String(raw == null ? '' : raw).trim();
    if (!text) return { ok: true, url: '' };
    let url;
    try { url = new URL(text); } catch { return { ok: false, error: 'That is not a valid URL.' }; }
    if (url.protocol !== 'https:') return { ok: false, error: 'Subtitle URLs must start with https://.' };
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '0.0.0.0' ||
        /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
      return { ok: false, error: 'Local and private addresses are not allowed. Host the file on a public HTTPS server.' };
    }
    if (url.username || url.password) return { ok: false, error: 'Remove credentials from the subtitle URL.' };
    if (!/\.(vtt|srt)$/i.test(url.pathname)) return { ok: true, url: url.href, warning: 'The URL does not end in .vtt or .srt. It will still be tried.' };
    return { ok: true, url: url.href };
  }

  function clock(seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
  }

  /** Accepts 300, "5:00", "1:02:03". Returns seconds or null. */
  function parseClock(input) {
    const text = String(input == null ? '' : input).trim();
    if (!text) return null;
    if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
    if (!/^\d+(:\d{1,2}){1,2}$/.test(text)) return null;
    return text.split(':').map(Number).reduce((acc, part) => acc * 60 + part, 0);
  }

  /** Next episode using seasons[] = [{ season, episodes, first_episode?, last_episode? }]. */
  function nextEpisode(seasons, season, episode) {
    const list = (Array.isArray(seasons) ? seasons : [])
      .filter((x) => Number(x.season) > 0)
      .sort((a, b) => a.season - b.season);
    const s = Number(season);
    const e = Number(episode);
    const current = list.find((x) => Number(x.season) === s);
    if (current) {
      const last = Number(current.last_episode || current.episodes || 0);
      if (e < last) return { season: s, episode: e + 1 };
    }
    const following = list.find((x) => Number(x.season) > s && Number(x.episodes || x.last_episode) > 0);
    if (following) return { season: Number(following.season), episode: Number(following.first_episode || 1) };
    return null;
  }

  function previousEpisode(seasons, season, episode) {
    const list = (Array.isArray(seasons) ? seasons : []).filter((x) => Number(x.season) > 0).sort((a, b) => a.season - b.season);
    const s = Number(season);
    const e = Number(episode);
    const current = list.find((x) => Number(x.season) === s);
    const first = Number(current?.first_episode || 1);
    if (e > first) return { season: s, episode: e - 1 };
    const before = list.filter((x) => Number(x.season) < s).pop();
    if (before) return { season: Number(before.season), episode: Number(before.last_episode || before.episodes || 1) };
    return null;
  }

  function stepRate(current, direction) {
    const steps = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
    const index = steps.findIndex((r) => r >= Number(current) - 1e-9);
    const at = index === -1 ? steps.length - 1 : index;
    return steps[Math.max(0, Math.min(steps.length - 1, at + (direction > 0 ? 1 : -1)))];
  }

  /** Swap the origin of an embed URL (mirror or custom domain). */
  function withHost(embedUrl, host) {
    if (!host) return embedUrl;
    try {
      const target = new URL(host);
      if (target.protocol !== 'https:') return embedUrl;
      const url = new URL(embedUrl);
      url.protocol = target.protocol;
      url.host = target.host;
      return url.href;
    } catch {
      return embedUrl;
    }
  }

  return { RATE_STEPS, LANGUAGES, KEYS, idKind, progressKey, normalizeLangs, validateSubUrl, clock, parseClock, nextEpisode, previousEpisode, stepRate, withHost };
});
