'use strict';

/**
 * Provider configuration, read from the environment each time it is requested
 * so tests and the standalone dev server can change it without reloading.
 *
 *   VIDSRC_ENABLED            true | false              (default true)
 *   VIDSRC_HOST               https origin               (default https://vidsrc.sh)
 *   VIDSRC_MIRRORS            comma list of https origins offered in the player
 *   VIDSRC_DEFAULT_AUTOPLAY   0 | 1                      (default 0)
 *   VIDSRC_DEFAULT_AUTONEXT   0 | 1                      (default 1)
 *   VIDSRC_DEFAULT_DS_LANG    language priority list     (default en)
 *   VIDSRC_CACHE_TTL_MS       /info and /latest cache    (default 300000)
 *   VIDSRC_IDS_CACHE_TTL_MS   /ids/* cache, min 1 h      (default 3600000)
 */

const HOUR = 3600000;

function flag(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return /^(1|true|yes|on)$/i.test(String(value).trim());
}

function bit(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return flag(value, false) ? 1 : 0;
}

function httpsOrigin(value) {
  try {
    const url = new URL(String(value).trim());
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function positive(value, fallback, min = 0) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.max(min, n) : fallback;
}

function vidsrcConfig(env = process.env) {
  const rawHost = env.VIDSRC_HOST || 'https://vidsrc.sh';
  const host = httpsOrigin(rawHost);
  if (!host) throw new Error('VIDSRC_HOST must be an https:// origin without credentials');
  const mirrors = [...new Set([host, ...String(env.VIDSRC_MIRRORS || '')
    .split(',').map(httpsOrigin).filter(Boolean)])];
  return {
    enabled: flag(env.VIDSRC_ENABLED, true),
    host,
    mirrors,
    defaultAutoplay: bit(env.VIDSRC_DEFAULT_AUTOPLAY, 0),
    defaultAutonext: bit(env.VIDSRC_DEFAULT_AUTONEXT, 1),
    defaultDsLang: String(env.VIDSRC_DEFAULT_DS_LANG || 'en'),
    cacheTtlMs: positive(env.VIDSRC_CACHE_TTL_MS, 300000),
    idsCacheTtlMs: positive(env.VIDSRC_IDS_CACHE_TTL_MS, HOUR, HOUR)
  };
}

function twoEmbedConfig(env = process.env) {
  return {
    apiBase: httpsOrigin(env.TWOEMBED_API || 'https://api.2embed.cc') || 'https://api.2embed.cc',
    embedBase: httpsOrigin(env.TWOEMBED_EMBED || 'https://www.2embed.cc') || 'https://www.2embed.cc',
    cacheTtlMs: positive(env.TWOEMBED_CACHE_TTL_MS, 600000)
  };
}

module.exports = { vidsrcConfig, twoEmbedConfig, httpsOrigin, flag };
