'use strict';

/**
 * TMDB discover for the Watch screen: genre shelves ("Horror", "Comedy"),
 * streaming originals ("Only on Netflix") and top rated lists. Uses the TMDB
 * key from Settings; without one, every list is empty and the player simply
 * shows fewer rows.
 *
 *   GET /discover/status                       { enabled }
 *   GET /discover/{movie|tv}?genre=horror      genre shelf
 *   GET /discover/{movie|tv}?service=netflix   streaming originals / catalogue
 *   GET /discover/{movie|tv}?sort=top          top rated
 *   GET /discover/genres                       genre chips for search
 */

const IMG = 'https://image.tmdb.org/t/p/original';

// slug -> [label, movie genre id, tv genre id]
const GENRES = {
  action: ['Action', 28, 10759],
  adventure: ['Adventure', 12, 10759],
  animation: ['Animation', 16, 16],
  comedy: ['Comedy', 35, 35],
  crime: ['Crime', 80, 80],
  documentary: ['Documentary', 99, 99],
  drama: ['Drama', 18, 18],
  family: ['Family', 10751, 10751],
  fantasy: ['Fantasy', 14, 10765],
  horror: ['Horror', 27, null],
  mystery: ['Mystery', 9648, 9648],
  romance: ['Romance', 10749, null],
  scifi: ['Sci-fi', 878, 10765],
  thriller: ['Thriller', 53, null],
  war: ['War', 10752, 10768],
  western: ['Western', 37, 37],
  history: ['History', 36, null],
  music: ['Music', 10402, null]
};

// Sub-genres TMDB has no genre for, found by keyword (looked up by name once).
// slug -> [label, keyword name, movie genre to combine with (optional)]
const MOODS = {
  'psychological-horror': ['Psychological horror', 'psychological horror', 27],
  'psychological-thriller': ['Psychological thriller', 'psychological thriller', 53],
  slasher: ['Slasher', 'slasher', 27],
  supernatural: ['Supernatural', 'supernatural', null],
  zombies: ['Zombies', 'zombie', null],
  'found-footage': ['Found footage', 'found footage', null],
  haunted: ['Haunted house', 'haunted house', null],
  'serial-killer': ['Serial killer', 'serial killer', null],
  'time-travel': ['Time travel', 'time travel', null],
  space: ['Space', 'space', null],
  superhero: ['Superheroes', 'superhero', null],
  heist: ['Heist', 'heist', null],
  spy: ['Spies', 'spy', null],
  survival: ['Survival', 'survival', null],
  dystopia: ['Dystopia', 'dystopia', null],
  cyberpunk: ['Cyberpunk', 'cyberpunk', null],
  'coming-of-age': ['Coming of age', 'coming of age', null],
  'true-story': ['Based on a true story', 'based on true story', null],
  'martial-arts': ['Martial arts', 'martial arts', null],
  disaster: ['Disaster', 'disaster', null],
  christmas: ['Christmas', 'christmas', null]
};
const keywordIds = new Map();
async function keywordId(name) {
  if (keywordIds.has(name)) return keywordIds.get(name);
  const result = await tmdb('/search/keyword', { query: name });
  const list = result.ok ? result.data.results || [] : [];
  const hit = list.find((k) => k.name.toLowerCase() === name) || list[0];
  if (result.ok) keywordIds.set(name, hit?.id || null);
  return hit?.id || null;
}

const GENRE_NAMES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama',
  10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance',
  878: 'Science Fiction', 53: 'Thriller', 10752: 'War', 37: 'Western', 10759: 'Action & Adventure', 10762: 'Kids',
  10763: 'News', 10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics', 10770: 'TV Movie'
};

// slug -> [label, TV network id (originals), movie watch-provider id]
const SERVICES = {
  netflix: ['Netflix', 213, 8],
  disney: ['Disney+', 2739, 337],
  prime: ['Prime Video', 1024, 119],
  apple: ['Apple TV+', 2552, 350],
  max: ['Max', 49, 1899],
  paramount: ['Paramount+', 4330, 531]
};

let tmdb = null;
let region = 'US';

/** fn(route, params) -> { ok, data } (main.js tmdbRequest); country = 'NL', 'US'… */
function configure(fn, country) {
  tmdb = fn;
  if (/^[A-Z]{2}$/.test(country || '')) region = country;
}

function normalize(raw, media) {
  if (!raw || !raw.poster_path) return null;
  const date = raw.release_date || raw.first_air_date || '';
  return {
    media,
    type: media,
    tmdb_id: String(raw.id),
    imdb_id: null,
    title: raw.title || raw.name || '',
    name: media === 'tv' ? raw.name : undefined,
    year: date.slice(0, 4),
    release_date: date || null,
    overview: raw.overview || '',
    poster: IMG + raw.poster_path,
    backdrops: raw.backdrop_path ? [IMG + raw.backdrop_path] : [],
    vote_average: raw.vote_average || 0,
    vote_count: raw.vote_count || 0,
    genres: (raw.genre_ids || []).map((id) => GENRE_NAMES[id]).filter(Boolean)
  };
}

const cache = new Map();
const TTL = 30 * 60 * 1000;

async function list(media, params) {
  if (!tmdb) return { enabled: false, results: [] };
  const key = `${media}:${JSON.stringify(params)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const result = await tmdb(`/discover/${media}`, { include_adult: 'false', ...params });
  if (!result.ok) return { enabled: result.error !== 'missing-key', error: result.error, results: [] };
  const value = {
    enabled: true,
    total_pages: Math.min(result.data.total_pages || 1, 50),
    results: (result.data.results || []).map((x) => normalize(x, media)).filter(Boolean)
  };
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function discover(media, query) {
  const page = Math.min(50, Math.max(1, Number(query.get('page')) || 1));
  const params = { page, sort_by: 'popularity.desc', 'vote_count.gte': 40 };
  const mood = MOODS[query.get('genre')];
  if (mood) {
    const id = await keywordId(mood[1]);
    if (!id) return { enabled: true, results: [] };
    params.with_keywords = String(id);
    if (mood[2] && media === 'movie') params.with_genres = String(mood[2]);
    params['vote_count.gte'] = 25;
  }
  const genre = GENRES[query.get('genre')];
  if (query.get('genre') && !mood) {
    const id = genre?.[media === 'tv' ? 2 : 1];
    if (!id) return { enabled: true, results: [] };
    params.with_genres = id;
  }
  if (query.get('anime') === '1') {
    params.with_genres = params.with_genres ? `${params.with_genres},16` : '16';
    params.with_original_language = 'ja';
    params['vote_count.gte'] = 60;
  }
  if (query.get('kids') === '1') {
    // Kids: animation, family or kids titles, rated for children, none of the grown-up genres.
    // Series: TMDB's Kids genre only (plain "Animation" lets in shows like
    // American Dad). Films: animation or family, rated PG or lower.
    const base = media === 'tv' ? '10762' : '16|10751';
    params.with_genres = params.with_genres ? `${params.with_genres},${base}` : base;
    params.without_genres = media === 'tv' ? '80,10768,9648,10763,10764,10766,10767' : '27,53,80,10752';
    if (media === 'movie') {
      params.certification_country = 'US';
      params['certification.lte'] = 'PG';
    }
  }
  const service = SERVICES[query.get('service')];
  if (query.get('service')) {
    if (!service) return { enabled: true, results: [] };
    if (media === 'tv') params.with_networks = service[1];
    else {
      params.with_watch_providers = service[2];
      params.watch_region = region;
      params.with_watch_monetization_types = 'flatrate';
    }
  }
  // Year range: a decade ("2010" = 2010-2019) or "old" (before 1970).
  const decade = query.get('decade');
  if (decade) {
    const from = decade === 'old' ? '1900-01-01' : `${Number(decade)}-01-01`;
    const to = decade === 'old' ? '1969-12-31' : `${Number(decade) + 9}-12-31`;
    if (decade === 'old' || /^(19|20)\d0$/.test(decade)) {
      params[media === 'tv' ? 'first_air_date.gte' : 'primary_release_date.gte'] = from;
      params[media === 'tv' ? 'first_air_date.lte' : 'primary_release_date.lte'] = to;
    }
  }
  const min = Number(query.get('min'));
  if (min >= 1 && min <= 9) {
    params['vote_average.gte'] = min;
    params['vote_count.gte'] = Math.max(params['vote_count.gte'] || 0, 150);
  }
  if (query.get('sort') === 'az') params.sort_by = media === 'tv' ? 'name.asc' : 'title.asc';
  if (query.get('sort') === 'top') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = media === 'tv' ? 800 : 2500;
  }
  if (query.get('sort') === 'new') {
    params.sort_by = media === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc';
    params[media === 'tv' ? 'first_air_date.lte' : 'primary_release_date.lte'] = new Date().toISOString().slice(0, 10);
    params['vote_count.gte'] = 80;
  }
  return list(media, params);
}

/** One title by name and year (TMDB search). Resolves to a normalized item or null. */
async function findTitle(title, year, media) {
  if (!tmdb || !title) return null;
  const params = { query: title, include_adult: 'false' };
  if (year) params[media === 'tv' ? 'first_air_date_year' : 'year'] = year;
  let result = await tmdb(`/search/${media}`, params);
  if (result.ok && !(result.data.results || []).length && year) result = await tmdb(`/search/${media}`, { query: title, include_adult: 'false' });
  if (!result.ok) return null;
  const want = String(title).toLowerCase();
  const list = (result.data.results || []).filter((x) => x.poster_path);
  const pick = list.find((x) => String(x.title || x.name || '').toLowerCase() === want) || list[0];
  return normalize(pick, media);
}

async function route(path, query) {
  if (path === '/discover/status') {
    const probe = tmdb ? await tmdb('/configuration', {}) : { ok: false };
    return { enabled: Boolean(probe.ok), region };
  }
  if (path === '/discover/genres') {
    return {
      genres: Object.entries(GENRES).map(([slug, [label, movie, tv]]) => ({ slug, label, movie: Boolean(movie), tv: Boolean(tv) })),
      moods: Object.entries(MOODS).map(([slug, [label]]) => ({ slug, label, movie: true, tv: true }))
    };
  }
  // Streaming service logos for the Service filter.
  if (path === '/discover/services') {
    const hit = cache.get('services');
    if (hit && Date.now() - hit.at < TTL * 12) return hit.value;
    const result = tmdb ? await tmdb('/watch/providers/movie', { watch_region: region }) : { ok: false };
    const byId = new Map((result.ok ? result.data.results || [] : []).map((p) => [p.provider_id, p.logo_path]));
    const value = { services: Object.entries(SERVICES).map(([slug, [label, , providerId]]) => ({ slug, label, logo: byId.get(providerId) ? `https://image.tmdb.org/t/p/w92${byId.get(providerId)}` : null })) };
    if (result.ok) cache.set('services', { at: Date.now(), value });
    return value;
  }
  // A title's own logo (the artwork with its name), for the billboard.
  const logo = /^\/discover\/logo\/(movie|tv)\/(\d+)$/.exec(path);
  if (logo) {
    const key = `logo:${logo[1]}:${logo[2]}`;
    const hit = cache.get(key);
    if (hit) return hit.value;
    const result = tmdb ? await tmdb(`/${logo[1]}/${logo[2]}/images`, { include_image_language: 'en,null' }) : { ok: false };
    const list = result.ok ? result.data.logos || [] : [];
    const pick = list.find((l) => l.iso_639_1 === 'en') || list[0];
    const value = { logo: pick ? `https://image.tmdb.org/t/p/w500${pick.file_path}` : null };
    if (result.ok) cache.set(key, { at: Date.now(), value });
    return value;
  }
  const found = /^\/discover\/search\/(movie|tv)$/.exec(path);
  if (found) {
    // Title search with genres attached (the kids search filters on them).
    const q = String(query.get('q') || '').trim().slice(0, 120);
    if (!q || !tmdb) return { enabled: Boolean(tmdb), results: [] };
    const result = await tmdb(`/search/${found[1]}`, { query: q, include_adult: 'false' });
    return { enabled: result.ok, results: result.ok ? (result.data.results || []).map((x) => normalize(x, found[1])).filter(Boolean) : [] };
  }
  const match = /^\/discover\/(movie|tv)$/.exec(path);
  if (!match) return null;
  return discover(match[1], query);
}

module.exports = { configure, route, normalize, findTitle, GENRES, SERVICES };
