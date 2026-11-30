'use strict';

const IMDB = /^tt\d{5,10}$/;
const TMDB = /^[1-9]\d{0,9}$/;

/** Accepts IMDb (tt…) or TMDB (numeric) IDs. */
function parseId(raw) {
  const id = String(raw ?? '').trim();
  if (id.startsWith('tt')) return IMDB.test(id) ? { id, kind: 'imdb' } : null;
  return TMDB.test(id) ? { id, kind: 'tmdb' } : null;
}

const isImdb = (id) => String(id).startsWith('tt');

function positiveInt(raw, max = 9999) {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 && n <= max ? n : null;
}

/** Up to three ISO 639-1/639-2 codes, comma separated, or "none". */
function parseLangs(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim().toLowerCase();
  if (!text) return null;
  if (text === 'none') return 'none';
  const codes = [...new Set(text.split(',').map((x) => x.trim()).filter(Boolean))];
  if (codes.length > 3 || !codes.every((c) => /^[a-z]{2,3}$/.test(c))) return undefined;
  return codes.join(',');
}

/** Custom subtitles must be public https URLs. Returns { ok, url | error }. */
function checkSubUrl(raw) {
  if (!raw) return { ok: true, url: null };
  let url;
  try {
    url = new URL(String(raw));
  } catch {
    return { ok: false, error: 'sub_url is not a valid URL' };
  }
  if (url.protocol !== 'https:') return { ok: false, error: 'sub_url must use https://' };
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host === '::1' || /^127\./.test(host) ||
      /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === '0.0.0.0') {
    return { ok: false, error: 'sub_url must be a public host, not localhost or a private address' };
  }
  if (url.username || url.password) return { ok: false, error: 'sub_url must not contain credentials' };
  return { ok: true, url: url.href };
}

module.exports = { parseId, isImdb, positiveInt, parseLangs, checkSubUrl };
