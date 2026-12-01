'use strict';

/**
 * AI features: "more like this", natural-language search and franchise lookup.
 * Claude is used when a key is set; the local vibe matcher otherwise (or when
 * Claude fails). Results use 2Embed's list item shape plus `media`, `match`
 * and, for Claude picks, `why`.
 */

const { twoEmbed } = require('../providers');
const { TtlCache } = require('../providers/cache');
const vibe = require('./vibe');
const claude = require('./claude');
const groq = require('./groq');

// The AI model in use: Claude when its key is set, otherwise Groq, otherwise none
// (the local plot / genre / keyword matcher answers instead).
const model = () => (claude.enabled() ? { name: 'claude', api: claude } : groq.enabled() ? { name: 'groq', api: groq } : null);

const cache = new TtlCache(300);
const TTL = 30 * 60 * 1000;
const soft = (p) => Promise.resolve(p).catch(() => null);
const idOf = (x) => String(x.imdb_id || x.tmdb_id || '');
const titleOf = (x) => x.title || x.name || '';

function uniq(items) {
  const seen = new Set();
  return items.filter((x) => {
    const id = idOf(x);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

const BLOCKED = /nigg|fag|retard|porn|xxx|hentai|erotic|sex tape|nude/i;
const usable = (x) => x && (x.imdb_id || x.tmdb_id) && x.poster && x.adult !== true && !BLOCKED.test(titleOf(x));
// Well-known enough to recommend: filters obscure and junk entries out of local picks.
const known = (x, min) => (Number(x.vote_count) || 0) >= min;
const withTitle = (x) => ({ ...x, title: titleOf(x), overview: x.plot || x.overview });

/** Find a Claude pick in 2Embed by title + year. */
async function resolvePick(pick) {
  // TMDB first (fast, when a TMDB key is set), then 2Embed's own search.
  const hit = await require('../server/discover').findTitle(pick.title, pick.year, pick.type === 'tv' ? 'tv' : 'movie').catch(() => null);
  if (hit) return { ...hit, media: pick.type, why: pick.why };
  const data = await soft(pick.type === 'tv' ? twoEmbed.searchTv(pick.title, 1) : twoEmbed.search(pick.title, 1));
  const results = (data?.results || []).filter(usable);
  const want = titleOf(pick).toLowerCase();
  const best = results.find((r) => titleOf(r).toLowerCase() === want && Math.abs((vibe.yearOf(r) || 0) - pick.year) <= 1) ||
    results.find((r) => Math.abs((vibe.yearOf(r) || 0) - pick.year) <= 1) ||
    results.find((r) => titleOf(r).toLowerCase() === want);
  return best ? { ...withTitle(best), media: pick.type, why: pick.why } : null;
}

async function resolveAll(picks) {
  // All lookups at once: AI answers arrive in a second or two, the lookups
  // are what the viewer waits on.
  const out = await Promise.all(picks.slice(0, 24).map(resolvePick));
  return uniq(out.filter(Boolean));
}

async function seedMeta(media, id) {
  const raw = media === 'tv' ? await twoEmbed.getTVMeta(id) : await twoEmbed.getMovieMeta(id);
  if (!raw) return null;
  return { ...raw, type: media };
}

async function keywordsFor(media, id) {
  const { twoEmbedConfig } = require('../providers/config');
  const { get } = require('../providers/http');
  try {
    const { body } = await get(`${twoEmbedConfig().apiBase}/${media === 'tv' ? 'tv' : 'movie'}?${id.startsWith('tt') ? 'imdb_id' : 'tmdb_id'}=${id}`, { notFound: [400, 404] });
    return Array.isArray(body?.keywords) ? body.keywords : [];
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------- franchise */

async function franchise(media, id) {
  if (media !== 'movie') return { source: 'none', results: [] };
  return cache.wrap(`franchise:${id}`, TTL, async () => {
    const seed = await seedMeta('movie', id);
    if (!seed) return { source: 'none', results: [] };
    if (model()) {
      try {
        const picks = await model().api.franchise(seed);
        const results = await resolveAll(picks.map((p) => ({ ...p, type: 'movie' })));
        if (results.length >= 2) return { source: model().name, key: null, results: sortByYear(results) };
      } catch { /* fall back */ }
    }
    for (const key of vibe.franchiseKeys(seed.title)) {
      const pages = await Promise.all([1, 2].map((p) => soft(twoEmbed.search(key, p))));
      const lower = key.toLowerCase();
      const hits = uniq(pages.flatMap((d) => d?.results || []))
        .filter((r) => usable(r) && titleOf(r).toLowerCase().includes(lower))
        .filter((r) => !(r.genres || []).includes('Documentary') && !/\b(making of|behind|best of|test reel|untitled|featurette)\b/i.test(titleOf(r)))
        .filter((r) => (Number(r.vote_count) || 0) >= 40 || idOf(r) === id || String(r.tmdb_id) === String(seed.tmdb_id));
      if (hits.length >= 2) return { source: 'local', key, results: sortByYear(hits) };
    }
    return { source: 'local', key: null, results: [] };
  });
}

function sortByYear(items) {
  return [...items].sort((a, b) => (vibe.yearOf(a) || 9999) - (vibe.yearOf(b) || 9999));
}

/* ------------------------------------------------------------- similar */

async function similar(media, id) {
  return cache.wrap(`similar:${media}:${id}`, TTL, async () => {
    const seed = await seedMeta(media, id);
    if (!seed) return { source: 'none', results: [] };
    const series = await soft(media === 'movie' ? franchise('movie', id) : null);
    const inSeries = new Set((series?.results || []).map(idOf));
    const same = (x) => idOf(x) === id || String(x.tmdb_id) === String(seed.tmdb_id) || x.imdb_id === seed.imdb_id || inSeries.has(idOf(x));

    if (model()) {
      try {
        const results = (await resolveAll(await model().api.similar(seed))).filter((x) => !same(x));
        if (results.length >= 6) return { source: model().name, results: results.slice(0, 18) };
      } catch { /* fall back */ }
    }

    seed.keywords = await keywordsFor(media, id);
    const pages = await Promise.all([
      ...[1, 2, 3].map((p) => soft(media === 'tv' ? twoEmbed.similarTv(id, p) : twoEmbed.similar(id, p))),
      ...['week', 'month'].map((w) => soft(media === 'tv' ? twoEmbed.trendingTv(w, 1) : twoEmbed.trending(w, 1))),
      ...[2, 3, 4, 5].flatMap((p) => ['week', 'month'].map((w) => soft(media === 'tv' ? twoEmbed.trendingTv(w, p) : twoEmbed.trending(w, p))))
    ]);
    // Keyword title searches widen the pool beyond 2Embed's loose similar list.
    const terms = (seed.keywords || []).filter((k) => !/s/.test(k) && k.length > 3).slice(0, 4);
    const extra = await Promise.all(terms.map((k) => soft(media === 'tv' ? twoEmbed.searchTv(k, 1) : twoEmbed.search(k, 1))));
    const pool = uniq([...pages, ...extra].flatMap((d) => d?.results || [])).filter((x) => usable(x) && known(x, 150)).map(withTitle);
    const results = vibe.rankByVibe(seed, pool, { exclude: same, limit: 18 }).map((x) => ({ ...x, media }));
    return { source: 'local', results };
  });
}

/* -------------------------------------------------------------- search */

async function search(text) {
  const q = String(text || '').trim().slice(0, 300);
  if (!q) return { source: 'none', request: null, results: [] };
  return cache.wrap(`search:${q.toLowerCase()}`, TTL, async () => {
    const request = vibe.parseRequest(q);
    if (model()) {
      try {
        const results = await resolveAll(await model().api.search(q));
        if (results.length >= 4) return { source: model().name, request, results };
      } catch { /* fall back */ }
    }
    const medias = request.media ? [request.media] : ['movie', 'tv'];
    const jobs = [];
    for (const media of medias) {
      for (const w of ['week', 'month']) {
        for (const p of [1, 2, 3]) jobs.push(soft(media === 'tv' ? twoEmbed.trendingTv(w, p) : twoEmbed.trending(w, p)).then((d) => (d?.results || []).map((x) => ({ ...x, media }))));
      }
      // Title words in the request ("space", "heist", "haunted") pull in matching titles too.
      for (const term of request.terms.slice(0, 3)) {
        jobs.push(soft(media === 'tv' ? twoEmbed.searchTv(term, 1) : twoEmbed.search(term, 1)).then((d) => (d?.results || []).map((x) => ({ ...x, media }))));
      }
    }
    const pool = uniq((await Promise.all(jobs)).flat()).filter((x) => usable(x) && known(x, 60)).map(withTitle);
    return { source: 'local', request, results: vibe.rankForRequest(request, pool, 24) };
  });
}

module.exports = {
  similar,
  search,
  franchise,
  claudeEnabled: claude.enabled,
  aiModel: () => model()?.name || null,
  setKeyProvider: claude.setKeyProvider,
  setGroqKeyProvider: groq.setKeyProvider
};
