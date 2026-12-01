'use strict';

/* Offline tests for the provider layer, routes and shared player helpers.
 * Run: npm test */

const test = require('node:test');
const assert = require('node:assert/strict');
const { mockFetch } = require('./fixtures');

const calls = [];
globalThis.fetch = mockFetch(calls);

const providers = require('../src/providers');
const { vidsrc, twoEmbed } = providers;
const { handle } = require('../src/server/routes');
const core = require('../src/online/core');
const { compareVersions, parseLatestYml, pickAsset } = require('../src/update-utils');

const get = async (path) => {
  const result = await handle(new URL(path, 'http://127.0.0.1'));
  return { status: result.status, body: result.body };
};
const fresh = () => {
  vidsrc.cache.clear();
  twoEmbed.cache.clear();
  calls.length = 0;
};

/* ------------------------------------------------------------- examples (F) */

test('movie tt1300854 -> /play/movie/tt1300854 returns embed + quality 1080p', async () => {
  fresh();
  const { status, body } = await get('/play/movie/tt1300854');
  assert.equal(status, 200);
  assert.equal(body.available, true);
  assert.equal(body.quality, '1080p');
  assert.equal(body.imdb_id, 'tt1300854');
  assert.equal(body.tmdb_id, '68721');
  assert.equal(body.title, 'Iron Man 3');
  assert.match(body.embed_url, /^https:\/\/vidsrc\.sh\/embed\/movie\/tt1300854\?/);
});

test('TV 1399 -> /play/tv/1399/1/1 and the whole-show picker with autonext=1', async () => {
  fresh();
  const ep = await get('/play/tv/1399/1/1');
  assert.equal(ep.body.available, true);
  assert.equal(ep.body.type, 'episode');
  assert.equal(ep.body.imdb_id, 'tt0944947');
  assert.equal(ep.body.episode_title, 'Winter Is Coming');
  assert.equal(new URL(ep.body.embed_url).pathname, '/embed/tv/1399/1/1');
  assert.deepEqual(ep.body.next, { season: 1, episode: 2 });

  const whole = await get('/play/tv/1399?autonext=1');
  const url = new URL(whole.body.embed_url);
  assert.equal(url.pathname, '/embed/tv/1399');
  assert.equal(url.searchParams.get('autonext'), '1');
  assert.equal(whole.body.seasons.length, 8);
  assert.equal(whole.body.total_episodes, 73);
});

test('IMDb ID for a show works as well (tt0944947)', async () => {
  fresh();
  const { body } = await get('/play/tv/tt0944947/8/6');
  assert.equal(body.available, true);
  assert.equal(body.next, null, 'series finale has no next episode');
  assert.deepEqual(body.previous, { season: 8, episode: 5 });
});

test('subtitle params propagate: ds_lang priority list, sub_url, sub_label, sub_lang', async () => {
  fresh();
  const list = await get('/play/movie/tt1300854?ds_lang=en,fr,de');
  assert.match(list.body.embed_url, /ds_lang=en,fr,de(&|$)/);

  const custom = await get('/play/movie/tt1300854?ds_lang=en&sub_url=https://example.com/subs/en.vtt&sub_label=English&sub_lang=en&startAt=300');
  const url = new URL(custom.body.embed_url);
  assert.equal(url.searchParams.get('sub_url'), 'https://example.com/subs/en.vtt');
  assert.equal(url.searchParams.get('sub_label'), 'English');
  assert.equal(url.searchParams.get('sub_lang'), 'en');
  assert.equal(url.searchParams.get('startAt'), '300');
});

test('not found tt99999999 -> available:false with HTTP 200', async () => {
  fresh();
  const availability = await get('/availability/movie/tt99999999');
  assert.equal(availability.status, 200);
  assert.deepEqual(availability.body, { available: false, quality: null });
  const play = await get('/play/movie/tt99999999');
  assert.equal(play.status, 200);
  assert.equal(play.body.available, false);
  assert.equal(play.body.embed_url, null);
});

test('resume: startAt=300 lands on the embed URL', async () => {
  fresh();
  const { body } = await get('/play/movie/tt1300854?startAt=300');
  assert.equal(new URL(body.embed_url).searchParams.get('startAt'), '300');
});

/* ------------------------------------------------------------ validation */

test('invalid input answers 400', async () => {
  assert.equal((await get('/play/movie/abc')).status, 400);
  assert.equal((await get('/play/movie/tt1300854?sub_url=http://example.com/a.vtt')).status, 400);
  assert.equal((await get('/play/movie/tt1300854?sub_url=https://localhost/a.vtt')).status, 400);
  assert.equal((await get('/play/movie/tt1300854?sub_url=https://192.168.1.4/a.vtt')).status, 400);
  assert.equal((await get('/play/movie/tt1300854?ds_lang=en,fr,de,it')).status, 400);
  assert.equal((await get('/play/tv/1399/0/1')).status, 400);
  assert.equal((await get('/play/movie/tt1300854?host=http://evil.example')).status, 400);
  assert.equal((await get('/nope')).status, 404);
  assert.equal((await get('/play/movie/tt1300854/1/1')).status, 404);
});

test('availability, latest and ids routes', async () => {
  fresh();
  const tv = await get('/availability/tv/1399');
  assert.equal(tv.body.available, true);
  assert.equal(tv.body.seasons[6].episodes, 7);
  const ep = await get('/availability/tv/1399/9/1');
  assert.equal(ep.body.available, false);
  const latest = await get('/latest/movies/page-1');
  assert.equal(latest.body.result.length, 1);
  assert.equal(latest.body.pages, 3120);
  const ids = await get('/ids/movie_imdb');
  assert.match(ids.body, /^tt1300854$/m);
  assert.equal((await get('/latest/films/page-1')).status, 404);
});

test('/info and /latest are cached (one upstream call for repeated requests)', async () => {
  fresh();
  await get('/availability/movie/tt1300854');
  await get('/availability/movie/tt1300854');
  await get('/latest/episodes/page-2');
  await get('/latest/episodes/page-2');
  assert.equal(calls.filter((u) => u.includes('/info/movie/tt1300854')).length, 1);
  assert.equal(calls.filter((u) => u.includes('/episodes/latest/page-2')).length, 1);
});

test('VIDSRC_ENABLED=false gates the VidSrc routes, catalog stays', async () => {
  process.env.VIDSRC_ENABLED = 'false';
  try {
    assert.equal((await get('/play/movie/tt1300854')).status, 404);
    assert.equal((await get('/latest/movies/page-1')).status, 404);
    assert.equal((await get('/catalog/trending/movie')).status, 200);
    assert.equal((await get('/config')).body.vidsrc.enabled, false);
  } finally {
    delete process.env.VIDSRC_ENABLED;
  }
});

test('2Embed provider: same interface, its own embed format', async () => {
  fresh();
  const { body } = await get('/play/tv/1399/2/3?provider=2embed');
  assert.equal(body.provider, '2embed');
  assert.equal(body.embed_url, 'https://www.2embed.cc/embedtv/tt0944947&s=2&e=3');
  assert.equal(twoEmbed.getEmbedUrl({ mediaType: 'movie', id: 'tt1300854' }), 'https://www.2embed.cc/embed/tt1300854');
  assert.deepEqual(twoEmbed.getSubtitleParams({ dsLang: 'en' }), {});
});

test('mirror / custom-domain host swaps the embed origin', async () => {
  fresh();
  const { body } = await get('/play/movie/tt1300854?host=https://watch.example.com');
  assert.equal(new URL(body.embed_url).origin, 'https://watch.example.com');
});

test('metadata merge: 2Embed descriptive + VidSrc playback fields', async () => {
  fresh();
  const { meta } = await providers.lookup({ mediaType: 'movie', id: '68721' });
  assert.equal(meta.overview, 'Tony Stark rebuilds.');
  assert.equal(meta.runtime, 130);
  assert.equal(meta.quality, '1080p');
  assert.equal(meta.time_added, '2021-03-18 23:43:39');
  assert.deepEqual(meta.sources, ['2embed', 'vidsrc']);
});

test('provider registry rejects incomplete providers and accepts a third one', () => {
  assert.throws(() => providers.register({ name: 'broken' }), /missing/);
  const stub = {
    name: 'stub', label: 'Stub', capabilities: {}, getMovieMeta: async () => null, getTVMeta: async () => null,
    getEpisodeMeta: async () => null, isAvailable: async () => false, getEmbedUrl: () => 'https://stub.example/embed', getSubtitleParams: () => ({})
  };
  providers.register(stub);
  assert.ok(providers.list().some((p) => p.name === 'stub'));
  providers.registry.delete('stub');
});

/* ------------------------------------------------------------ embed builder */

test('getEmbedUrl / getSubtitleParams', () => {
  const url = new URL(vidsrc.getEmbedUrl({ mediaType: 'tv', id: '1399', season: 1, episode: 2, autoplay: 1, autonext: 0, startAt: 12.34, dsLang: 'EN, fr', subUrl: 'https://cdn.example.com/x.srt', subLabel: 'Mine', subLang: 'en' }));
  assert.equal(url.pathname, '/embed/tv/1399/1/2');
  assert.equal(url.searchParams.get('autoplay'), '1');
  assert.equal(url.searchParams.get('autonext'), '0');
  assert.equal(url.searchParams.get('startAt'), '12.3');
  assert.equal(url.searchParams.get('ds_lang'), 'en,fr');
  assert.equal(url.searchParams.get('sub_label'), 'Mine');
  const film = new URL(vidsrc.getEmbedUrl({ mediaType: 'movie', id: 'tt1300854', autonext: 1 }));
  assert.equal(film.searchParams.has('autonext'), false, 'autonext is TV only');
  assert.deepEqual(vidsrc.getSubtitleParams({ dsLang: 'none' }), { ds_lang: 'none' });
  assert.deepEqual(vidsrc.getSubtitleParams({ subLabel: 'ignored without url' }), {});
  assert.throws(() => vidsrc.getSubtitleParams({ subUrl: 'ftp://x/y.vtt' }), /https/);
});

/* --------------------------------------------------------- player helpers */

test('core: language list, sub_url checks, clocks, episodes, rates', () => {
  assert.equal(core.normalizeLangs('EN,fr, de'), 'en,fr,de');
  assert.equal(core.normalizeLangs(['en', 'en', 'fr']), 'en,fr');
  assert.equal(core.normalizeLangs('en,fr,de,it'), null);
  assert.equal(core.normalizeLangs('none'), 'none');
  assert.equal(core.normalizeLangs('english'), null);

  assert.equal(core.validateSubUrl('https://example.com/subs/en.vtt').ok, true);
  assert.equal(core.validateSubUrl('http://example.com/subs/en.vtt').ok, false);
  assert.equal(core.validateSubUrl('https://localhost/en.vtt').ok, false);
  assert.equal(core.validateSubUrl('https://127.0.0.1/en.vtt').ok, false);
  assert.ok(core.validateSubUrl('https://example.com/subs').warning);

  assert.equal(core.clock(300), '5:00');
  assert.equal(core.clock(3725), '1:02:05');
  assert.equal(core.parseClock('5:00'), 300);
  assert.equal(core.parseClock('1:02:05'), 3725);
  assert.equal(core.parseClock('90'), 90);
  assert.equal(core.parseClock('abc'), null);

  const seasons = [{ season: 1, episodes: 10 }, { season: 2, episodes: 10 }];
  assert.deepEqual(core.nextEpisode(seasons, 1, 9), { season: 1, episode: 10 });
  assert.deepEqual(core.nextEpisode(seasons, 1, 10), { season: 2, episode: 1 });
  assert.equal(core.nextEpisode(seasons, 2, 10), null);
  assert.deepEqual(core.previousEpisode(seasons, 2, 1), { season: 1, episode: 10 });

  assert.equal(core.stepRate(1, 1), 1.25);
  assert.equal(core.stepRate(2, 1), 2);
  assert.equal(core.stepRate(0.5, -1), 0.5);
  assert.equal(core.progressKey('tt1300854'), 'progress_tt1300854');
  assert.equal(core.progressKey('tt0944947', 1, 2), 'progress_tt0944947_1_2');
  assert.equal(core.withHost('https://vidsrc.sh/embed/movie/1?a=1', 'https://my.example'), 'https://my.example/embed/movie/1?a=1');
  assert.equal(core.KEYS.dsLang, 'vidsrc.sub.dsLang');
});

test('update helpers: version compare and latest.yml', () => {
  assert.equal(compareVersions('2.2.0', '2.1.1'), 1);
  assert.equal(compareVersions('v2.2.0', '2.2.0'), 0);
  assert.equal(compareVersions('2.2.0-beta.1', '2.2.0'), -1);
  assert.equal(compareVersions('2.10.0', '2.9.9'), 1);
  const yml = parseLatestYml("version: 2.3.0\nfiles:\n  - url: Nebula-Setup-2.3.0.exe\npath: Nebula-Setup-2.3.0.exe\nreleaseDate: '2026-12-01T00:00:00.000Z'\n");
  assert.equal(yml.version, '2.3.0');
  assert.equal(yml.path, 'Nebula-Setup-2.3.0.exe');
});

test('update helpers: pick the right download per platform', () => {
  const asset = (name) => ({ name, browser_download_url: `https://github.com/o/r/releases/download/v3/${name}` });
  const assets = ['latest.yml', 'Nebula-Setup-3.0.0.exe', 'Nebula.exe', 'Nebula-3.0.0-mac-x64.dmg', 'Nebula-3.0.0-mac-arm64.dmg',
    'Nebula-3.0.0-linux-x86_64.AppImage', 'Nebula-3.0.0-linux-amd64.deb'].map(asset);
  assert.equal(pickAsset(assets, 'portable').name, 'Nebula.exe');
  assert.equal(pickAsset(assets, 'dmg', 'arm64').name, 'Nebula-3.0.0-mac-arm64.dmg');
  assert.equal(pickAsset(assets, 'dmg', 'x64').name, 'Nebula-3.0.0-mac-x64.dmg');
  assert.equal(pickAsset(assets, 'appimage', 'x64').name, 'Nebula-3.0.0-linux-x86_64.AppImage');
  assert.equal(pickAsset(assets, 'deb', 'x64').name, 'Nebula-3.0.0-linux-amd64.deb');
  assert.equal(pickAsset([asset('Nebula-Setup-3.0.0.exe')], 'portable'), null);
});

/* ------------------------------------------------------- CineSrc, AI, upcoming */

const vibe = require('../src/ai/vibe');

test('CineSrc: TMDB-only embed, auto-continue, accent colour, quality', async () => {
  fresh();
  const film = await get('/play/movie/tt1300854?provider=cinesrc&startAt=754&color=%23e5383b&quality=720');
  const url = new URL(film.body.embed_url);
  assert.equal(url.origin, 'https://cinesrc.st');
  assert.equal(url.pathname, '/embed/movie/68721', 'IMDb ID is converted to the TMDB ID');
  assert.equal(url.searchParams.get('t'), '754');
  assert.equal(url.searchParams.get('continueprompt'), 'false');
  assert.equal(url.searchParams.get('color'), '#e5383b');
  assert.equal(url.searchParams.get('quality'), '720');
  const ep = await get('/play/tv/tt0944947/2/3?provider=cinesrc&autonext=1');
  const epUrl = new URL(ep.body.embed_url);
  assert.equal(epUrl.pathname, '/embed/tv/1399');
  assert.equal(epUrl.searchParams.get('s'), '2');
  assert.equal(epUrl.searchParams.get('e'), '3');
  assert.equal(epUrl.searchParams.get('autonext'), 'true');
  const missing = await get('/play/movie/tt99999999?provider=cinesrc');
  assert.equal(missing.body.available, false);
});

test('Coming soon lists only unreleased titles', async () => {
  fresh();
  const { status, body } = await get('/catalog/upcoming/movie');
  assert.equal(status, 200);
  assert.deepEqual(body.results.map((x) => x.title), ['Future Film']);
});

test('franchise keys find the series name', () => {
  assert.equal(vibe.franchiseKeys('Rise of the Planet of the Apes')[0], 'Planet of the Apes');
  assert.equal(vibe.franchiseKeys('Harry Potter and the Goblet of Fire')[0], 'Harry Potter');
  assert.equal(vibe.franchiseKeys('John Wick: Chapter 2')[0], 'John Wick');
  assert.equal(vibe.franchiseKeys('Toy Story 3')[0], 'Toy Story');
});

test('vibe matcher ranks by plot and genre, and parses moods', () => {
  const seed = { overview: 'A chimpanzee leads an ape uprising after a virus experiment', genres: ['Science Fiction', 'Action'] };
  const ranked = vibe.rankByVibe(seed, [
    { title: 'Romcom', overview: 'Two strangers fall in love in Paris', genres: ['Romance', 'Comedy'], imdb_id: 'a' },
    { title: 'Ape War', overview: 'Apes rise against humans after a virus spreads', genres: ['Science Fiction', 'Action'], imdb_id: 'b' }
  ]);
  assert.equal(ranked[0].title, 'Ape War');
  const req = vibe.parseRequest('a scary 90s movie about a haunted house');
  assert.deepEqual(req.genres, ['Horror']);
  assert.equal(req.from, 1990);
  assert.equal(req.to, 1999);
  assert.equal(req.media, 'movie');
});

test('AI routes answer without a Claude key (local matcher)', async () => {
  fresh();
  const status = await get('/ai/status');
  assert.equal(status.body.claude, false);
  const search = await get('/ai/search?q=armor%20suit%20action');
  assert.equal(search.body.source, 'local');
  assert.ok(Array.isArray(search.body.results));
  assert.equal((await get('/ai/similar/movie/abc')).status, 400);
});
