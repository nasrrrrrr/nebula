'use strict';
const assert = require('node:assert/strict');
const provider = require('../src/providers/vidsrc');
const lookup = path => provider.route(new URL(path,'http://localhost'));
(async () => {
  const film = await lookup('/play/movie/tt1300854?startAt=300&ds_lang=en,fr,de&sub_url=https://example.com/subs/en.vtt&sub_label=English');
  assert.equal(film.available,true);
  const url = new URL(film.embed_url);
  assert.equal(url.searchParams.get('startAt'),'300');
  assert.equal(url.searchParams.get('ds_lang'),'en,fr,de');
  assert.equal(url.searchParams.get('sub_label'),'English');
  assert.equal(url.searchParams.get('sub_url'),'https://example.com/subs/en.vtt');
  for(const path of ['/availability/tv/1399/1/1','/play/tv/tt0944947?autonext=1'])assert.equal((await lookup(path)).available,true);
  assert.equal((await lookup('/availability/movie/tt99999999')).available,false);
  console.log('Live provider checks passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

