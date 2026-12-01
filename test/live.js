'use strict';

/* Live checks against the real 2Embed and VidSrc APIs (network required).
 * Run: npm run test:live */

const test = require('node:test');
const assert = require('node:assert/strict');
const { handle } = require('../src/server/routes');

const get = async (path) => (await handle(new URL(path, 'http://127.0.0.1'))).body;

test('live: Iron Man 3 plays from VidSrc in 1080p', async () => {
  const body = await get('/play/movie/tt1300854');
  assert.equal(body.available, true);
  assert.equal(body.quality, '1080p');
  assert.equal(body.title, 'Iron Man 3');
});

test('live: Game of Thrones by TMDB and IMDb ID', async () => {
  const ep = await get('/play/tv/1399/1/1');
  assert.equal(ep.available, true);
  assert.equal(ep.imdb_id, 'tt0944947');
  const whole = await get('/play/tv/tt0944947?autonext=1');
  assert.equal(new URL(whole.embed_url).searchParams.get('autonext'), '1');
  assert.ok(whole.seasons.length >= 8);
});

test('live: subtitle params reach the embed URL', async () => {
  const body = await get('/play/movie/tt1300854?ds_lang=en,fr,de&sub_url=https://example.com/subs/en.vtt&sub_label=English&sub_lang=en');
  assert.match(body.embed_url, /ds_lang=en,fr,de/);
  assert.equal(new URL(body.embed_url).searchParams.get('sub_url'), 'https://example.com/subs/en.vtt');
});

test('live: tt99999999 is not available', async () => {
  assert.equal((await get('/availability/movie/tt99999999')).available, false);
});

test('live: latest feeds and 2Embed catalog', async () => {
  assert.ok((await get('/latest/episodes/page-1')).result.length > 0);
  assert.ok((await get('/catalog/trending/movie?time_window=week')).results.length > 0);
  assert.ok((await get('/catalog/season/tt0944947/1')).episodes.length === 10);
});
