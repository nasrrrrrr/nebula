'use strict';

/**
 * Local "vibe" matching. No network, no account.
 * Scores titles by how alike their plots, keywords and genres are
 * (TF-IDF cosine similarity + genre overlap), and parses free-text requests
 * like "a cozy 90s mystery" into genres, moods and decades.
 */

const STOP = new Set(('a an the and or but of to in on at for with from by as is are was were be been being this that these those it its ' +
  'his her their they them he she we you your our who whom which what when where why how after before into out over under up down ' +
  'about than then there here also just only very more most some any all can will would could should has have had do does did ' +
  'not no nor so too own same other such one two new must while during through until against between both each few film movie ' +
  'story life man woman young old finds find discovers becomes must begins takes years year world time way back get gets set').split(/\s+/));

function stem(word) {
  return word.replace(/(ingly|edly|ness|ment|ing|ies|ied|ed|es|s)$/, '') || word;
}

function tokens(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/)
    .map((w) => w.replace(/^'+|'+$/g, '')).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
}

/** Text that describes a title's vibe. Genres and keywords count double. */
function profileText(item) {
  const genres = (item.genres || []).join(' ');
  const keywords = (item.keywords || []).join(' ');
  return [item.overview || item.plot || '', genres, genres, keywords, keywords, item.tagline || ''].join(' ');
}

function vectorize(docs) {
  const df = new Map();
  const tfs = docs.map((doc) => {
    const tf = new Map();
    for (const t of tokens(doc)) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    return tf;
  });
  const n = docs.length;
  return tfs.map((tf) => {
    const v = new Map();
    let norm = 0;
    for (const [t, count] of tf) {
      const w = (1 + Math.log(count)) * Math.log(1 + n / (df.get(t) || 1));
      v.set(t, w);
      norm += w * w;
    }
    return { v, norm: Math.sqrt(norm) || 1 };
  });
}

function cosine(a, b) {
  let dot = 0;
  const [small, big] = a.v.size < b.v.size ? [a, b] : [b, a];
  for (const [t, w] of small.v) {
    const o = big.v.get(t);
    if (o) dot += w * o;
  }
  return dot / (a.norm * b.norm);
}

const normGenre = (g) => String(g).toLowerCase().replace('sci-fi & fantasy', 'science fiction').replace('action & adventure', 'action')
  .replace('war & politics', 'war');

function genreOverlap(a, b) {
  const x = new Set((a || []).map(normGenre));
  const y = new Set((b || []).map(normGenre));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const g of x) if (y.has(g)) shared++;
  return shared / new Set([...x, ...y]).size;
}

/** Rank candidates by vibe similarity to a seed title. */
function rankByVibe(seed, candidates, { exclude = () => false, limit = 18 } = {}) {
  const pool = candidates.filter((c) => c && !exclude(c));
  if (!pool.length) return [];
  const vectors = vectorize([profileText(seed), ...pool.map(profileText)]);
  return pool.map((c, i) => {
    const text = cosine(vectors[0], vectors[i + 1]);
    const genre = genreOverlap(seed.genres, c.genres);
    const quality = Math.min(1, (Number(c.vote_average) || 0) / 10) * Math.min(1, (Number(c.vote_count) || 0) / 400);
    return { item: c, score: 0.45 * text + 0.4 * genre + 0.15 * quality };
  }).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => ({ ...x.item, match: Math.round(x.score * 100) }));
}

/* ---------------------------------------------------------- free-text search */

const MOODS = [
  [/scar|horror|creep|haunt|terrif|spooky|ghost|slasher/, ['Horror'], 'fear dread haunted terror night'],
  [/funny|comed|laugh|hilarious|light ?hearted|goofy/, ['Comedy'], 'funny friends chaos'],
  [/romant|love|date night|rom-?com|relationship/, ['Romance'], 'love relationship romance'],
  [/space|alien|sci-?fi|future|robot|cyber|time travel|dystop/, ['Science Fiction'], 'space future alien technology'],
  [/action|explos|fight|chase|heist|assassin|martial/, ['Action'], 'mission fight chase'],
  [/thrill|suspense|tense|edge of|twist/, ['Thriller'], 'suspense twist danger'],
  [/myster|detective|whodunit|murder|crime|noir/, ['Mystery', 'Crime'], 'murder detective investigation'],
  [/cartoon|animat|anime|pixar/, ['Animation'], 'animated'],
  [/family|kids|children/, ['Family'], 'family kids'],
  [/fantasy|magic|dragon|wizard|myth/, ['Fantasy'], 'magic kingdom quest'],
  [/war|soldier|battle|military/, ['War'], 'war soldier battle'],
  [/true story|biograph|real events|documentar/, ['Documentary', 'History'], 'true story real'],
  [/sad|cry|emotional|tearjerk|drama|moving/, ['Drama'], 'emotional loss'],
  [/music|musical|band|singer/, ['Music'], 'music band'],
  [/western|cowboy/, ['Western'], 'cowboy frontier'],
  [/cozy|feel ?good|wholesome|heartwarming|comfort/, ['Comedy', 'Family', 'Romance'], 'friendship warm heart'],
  [/mind ?bend|trippy|psycholog|surreal/, ['Science Fiction', 'Thriller'], 'mind reality memory dream'],
  [/zombie|apocalyp|outbreak|virus/, ['Horror', 'Science Fiction'], 'zombie outbreak survival']
];

function parseRequest(text) {
  const q = String(text || '').toLowerCase();
  const genres = new Set();
  let expansion = '';
  for (const [re, gs, words] of MOODS) {
    if (re.test(q)) {
      gs.forEach((g) => genres.add(g));
      expansion += ` ${words}`;
    }
  }
  let from = null;
  let to = null;
  const decade = /\b(19|20)?(\d)0'?s\b/.exec(q);
  if (decade) {
    const century = decade[1] ? Number(decade[1]) * 100 : Number(decade[2]) >= 3 ? 1900 : 2000;
    from = century + Number(decade[2]) * 10;
    to = from + 9;
  }
  const year = /\b(19[2-9]\d|20[0-4]\d)\b/.exec(q);
  if (year && !decade) { from = Number(year[1]) - 1; to = Number(year[1]) + 1; }
  if (/\b(new|recent|latest|this year)\b/.test(q)) { from = new Date().getFullYear() - 2; to = 3000; }
  if (/\b(old|classic|vintage)\b/.test(q)) { from = 1920; to = 1985; }
  const media = /\b(series|show|tv|season|episodes?)\b/.test(q) ? 'tv' : /\b(movie|film)s?\b/.test(q) ? 'movie' : null;
  return { text: q, genres: [...genres], expansion, from, to, media, terms: tokens(q) };
}

const yearOf = (x) => Number(x.year || x.first_air_year || String(x.release_date || x.first_air_date || '').slice(0, 4)) || null;

function rankForRequest(request, candidates, limit = 24) {
  const req = typeof request === 'string' ? parseRequest(request) : request;
  const pool = candidates.filter((c) => {
    const y = yearOf(c);
    if (req.from && (!y || y < req.from || y > req.to)) return false;
    return true;
  });
  if (!pool.length) return [];
  const query = `${req.text} ${req.expansion} ${req.genres.join(' ')} ${req.genres.join(' ')}`;
  const vectors = vectorize([query, ...pool.map(profileText)]);
  return pool.map((c, i) => {
    const text = cosine(vectors[0], vectors[i + 1]);
    const genre = req.genres.length ? genreOverlap(req.genres, c.genres) : 0;
    const title = req.terms.some((t) => tokens(c.title || c.name).includes(t)) ? 0.15 : 0;
    const quality = Math.min(1, (Number(c.vote_average) || 0) / 10) * Math.min(1, (Number(c.vote_count) || 0) / 300);
    return { item: c, score: 0.45 * text + 0.35 * genre + title + 0.12 * quality };
  }).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => ({ ...x.item, match: Math.round(x.score * 100) }));
}

/* -------------------------------------------------------------- franchises */

const LEAD = /^(the )?(rise|dawn|war for|kingdom|return|revenge|escape from|beneath|conquest|battle for|fall|attack|curse|son|bride|birth|legend|tales|journey to|beyond|secret|shadow|legacy|resurrection|reign|age|day|night|path|quest|heir|ghost|wrath|clash|empire|lord)s? (of|for|from|to) (the )?/i;

/** Possible franchise names for a title, most specific first. */
function franchiseKeys(title) {
  const t = String(title || '').trim();
  const keys = [];
  const add = (k) => {
    const clean = k.replace(/\s+/g, ' ').trim();
    if (clean.split(' ').length >= 1 && clean.length >= 4 && !keys.includes(clean)) keys.push(clean);
  };
  let base = t.split(/\s*[:–—]\s*|\s+-\s+/)[0];
  base = base.replace(/\s+(part\s+)?([ivx]+|\d+)$/i, '').replace(/\s+chapter\s+\w+$/i, '');
  const lead = LEAD.exec(base);
  if (lead) add(base.slice(lead[0].length).replace(/^the /i, ''));
  const and = / and the /i.exec(base);
  if (and) add(base.slice(0, and.index));
  add(base);
  const words = base.split(' ');
  if (words.length >= 3) add(words.slice(0, -1).join(' ')); // The Dark Knight Rises -> The Dark Knight
  return keys.filter((k) => k.toLowerCase() !== t.toLowerCase() || keys.length === 1);
}

module.exports = { tokens, rankByVibe, parseRequest, rankForRequest, franchiseKeys, genreOverlap, yearOf };
