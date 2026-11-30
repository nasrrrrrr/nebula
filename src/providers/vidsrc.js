'use strict';
const enabled = /^(true|1)$/i.test(process.env.VIDSRC_ENABLED || 'true');
const host = new URL(process.env.VIDSRC_HOST || 'https://vidsrc.sh');
if (host.protocol !== 'https:' || host.username || host.password) throw Error('VidSrc requires an HTTPS host');
const cache = new Map();
async function json(url) {
  const cached = cache.get(url);
  if (cached?.expires > Date.now()) return cached.value;
  const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!response.ok && response.status !== 404) throw Error('Provider unavailable');
  const value = response.ok ? await response.json() : null;
  if (cache.size >= 500) cache.delete(cache.keys().next().value);
  cache.set(url, { value, expires: Date.now() + (Number(process.env.VIDSRC_CACHE_TTL_MS) || 300000) });
  return value;
}
async function route(url) {
  if (!enabled) return null;
  if (url.pathname === '/search/movies') {
    const query = (url.searchParams.get('q') || '').trim().slice(0,160);
    const page = Number(url.searchParams.get('page') || 1);
    if (!query || !Number.isSafeInteger(page) || page < 1) return null;
    return json('https://api.2embed.cc/search?' + new URLSearchParams({q:query,page}));
  }
  const latest = /^\/latest\/(movies|tvshows|episodes)\/page-([1-9]\d*)$/.exec(url.pathname);
  if (latest) return json(host.origin + '/' + latest[1] + '/latest/page-' + latest[2] + '.json');
  const m = /^\/(availability|play)\/(movie|tv)\/((?:tt)?\d+)(?:\/([1-9]\d*)\/([1-9]\d*))?$/.exec(url.pathname);
  if (!m || (m[2] === 'movie' && m[4])) return null;
  const path = [m[2],m[3],m[4],m[5]].filter(Boolean).join('/');
  const info = await json(host.origin + '/info/' + path + '.json');
  if (!info || info.status_code === 404) return {available:false};
  if (m[1] === 'availability') return {available:true,quality:info.quality,seasons:info.seasons};
  const embed = new URL('/embed/'+path,host);
  for (const key of ['autoplay','autonext','startAt','ds_lang','sub_url','sub_label','sub_lang']) {
    const value = url.searchParams.get(key);
    if (value) embed.searchParams.set(key,value);
  }
  const meta = info.imdb_id ? await json('https://api.2embed.cc/'+m[2]+'?imdb_id='+encodeURIComponent(info.imdb_id)).catch(()=>null) : null;
  return {...meta,...info,title:meta?.title || info.title || info.show_title,available:true,embed_url:embed.href};
}
module.exports = { enabled, route, host:host.origin };

