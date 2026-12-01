'use strict';

/* Player UI test in a real Chromium window (offline).
 * Run: npm run test:ui
 * - API fetches are served from fixtures, embeds and images are blocked.
 * - https://subs.example.org serves a VTT with CORS; https://nocors.example.org fails like a CORS block. */

const { app, BrowserWindow, protocol } = require('electron');
const assert = require('node:assert/strict');
const { mockFetch } = require('./fixtures');

globalThis.fetch = mockFetch();
const { createServer, listen } = require('../src/server/server');

app.disableHardwareAcceleration();
app.setPath('userData', require('node:path').join(require('node:os').tmpdir(), `nebula-ui-test-${process.pid}`));

const VTT = 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello\n';

app.whenReady().then(async () => {
  let failed = false;
  protocol.handle('https', (request) => {
    const url = new URL(request.url);
    if (url.host === 'subs.example.org') return new Response(VTT, { headers: { 'content-type': 'text/vtt', 'access-control-allow-origin': '*' } });
    // Electron's protocol interception skips CORS checks, so a blocked host is simulated as a
    // network error. Browsers surface a CORS block to fetch() as exactly this TypeError.
    if (url.host === 'nocors.example.org') return Response.error();
    return new Response(null, { status: 204 });
  });

  const port = await listen(createServer(), 0);
  const base = `http://127.0.0.1:${port}/player.html`;
  const win = new BrowserWindow({ show: false, width: 1400, height: 900 });
  const js = (code) => win.webContents.executeJavaScript(`(async () => { ${code} })()`);
  const open = async (query) => {
    await win.loadURL(`${base}?${query}`);
    await js('await new Promise((r) => setTimeout(r, 900))');
  };
  const check = async (name, fn) => {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed = true;
      console.log(`not ok - ${name}\n  ${error.message}`);
    }
  };
  const src = () => js("return document.getElementById('screen').src");

  await open('type=movie&id=tt1300854&startAt=300');

  await check('startAt=300 reaches the embed and the resume prompt shows 5:00', async () => {
    assert.match(await src(), /startAt=300/);
    assert.equal(await js("return !document.getElementById('resume').hidden"), true);
    assert.equal(await js("return document.getElementById('resumeAt').textContent"), '5:00');
  });

  await check('controls stay disabled until the first PLAYER_EVENT', async () => {
    assert.equal(await js("return document.getElementById('toggle').disabled"), true);
    await js(`const f = document.getElementById('screen');
      window.dispatchEvent(new MessageEvent('message', { source: f.contentWindow, data: { type: 'PLAYER_EVENT', data: {
        player_info: { imdb: 'tt1300854', mediaType: 'movie' }, player_status: 'playing', player_progress: 125.4, player_duration: 7200 } } }));
      await new Promise((r) => setTimeout(r, 50));`);
    assert.equal(await js("return document.getElementById('toggle').disabled"), false);
    assert.equal(await js("return document.getElementById('now').textContent + ' / ' + document.getElementById('dur').textContent"), '2:05 / 2:00:00');
    assert.equal(await js("return localStorage.getItem('progress_tt1300854')"), '125');
  });

  await check('ds_lang priority list (en,fr,de) is built from the panel and capped at 3', async () => {
    await js(`const $ = (id) => document.getElementById(id);
      $('langAdd').value = 'fr'; $('langAddBtn').click(); $('langAdd').value = 'de'; $('langAddBtn').click();`);
    assert.equal(await js("return localStorage.getItem('vidsrc.sub.dsLang')"), 'en,fr,de');
    assert.equal(await js("return document.getElementById('langAddBtn').disabled"), true);
  });

  await check('http:// subtitle URLs are rejected with a clear message', async () => {
    await js(`document.getElementById('subUrl').value = 'http://example.com/en.vtt'; document.getElementById('subForm').requestSubmit();
      await new Promise((r) => setTimeout(r, 100));`);
    assert.match(await js("return [...document.querySelectorAll('.toast span')].map((s) => s.textContent).join('|')"), /https:\/\//);
  });

  await check('CORS failure warns and does not rebuild the iframe', async () => {
    const before = await src();
    await js(`document.querySelectorAll('.toast').forEach((t) => t.remove());
      document.getElementById('subUrl').value = 'https://nocors.example.org/en.vtt'; document.getElementById('subForm').requestSubmit();
      await new Promise((r) => setTimeout(r, 1500));`);
    const toasts = await js("return [...document.querySelectorAll('.toast span')].map((s) => s.textContent).join('|')");
    assert.match(toasts, /Access-Control-Allow-Origin/);
    assert.equal(await src(), before);
  });

  await check('custom subtitle passes the CORS pre-check and rebuilds with sub_* params, keeping position', async () => {
    await js(`const $ = (id) => document.getElementById(id);
      $('subUrl').value = 'https://subs.example.org/en.vtt'; $('subLabel').value = 'English'; $('subLang').value = 'en';
      $('subForm').requestSubmit(); await new Promise((r) => setTimeout(r, 1500));`);
    const url = new URL(await src());
    assert.equal(url.searchParams.get('sub_url'), 'https://subs.example.org/en.vtt');
    assert.equal(url.searchParams.get('sub_label'), 'English');
    assert.equal(url.searchParams.get('sub_lang'), 'en');
    assert.equal(url.searchParams.get('ds_lang'), 'en,fr,de');
    assert.equal(url.searchParams.get('startAt'), '125');
  });

  await check('subtitle settings persist across reloads (vidsrc.sub.* keys)', async () => {
    await open('type=movie&id=tt1300854');
    assert.deepEqual(await js(`return ['dsLang', 'url', 'label', 'lang'].map((k) => localStorage.getItem('vidsrc.sub.' + k))`),
      ['en,fr,de', 'https://subs.example.org/en.vtt', 'English', 'en']);
    assert.equal(await js("return document.getElementById('subUrl').value"), 'https://subs.example.org/en.vtt');
    assert.equal(await js("return document.querySelectorAll('#langList li[data-code]').length"), 3);
    assert.match(await src(), /ds_lang=en,fr,de/);
    assert.equal(await js("return document.getElementById('resumeAt').textContent"), '2:05');
  });

  await check('speed persists and steps with rate+/-', async () => {
    await js(`const f = document.getElementById('screen');
      window.dispatchEvent(new MessageEvent('message', { source: f.contentWindow, data: { type: 'PLAYER_EVENT', data: {
        player_info: { imdb: 'tt1300854', mediaType: 'movie' }, player_status: 'playing', player_progress: 130, player_duration: 7200 } } }));
      await new Promise((r) => setTimeout(r, 50)); document.getElementById('faster').click();`);
    assert.equal(await js("return localStorage.getItem('vidsrc.rate')"), '1.25');
  });

  await check('TV: completed shows Up next and rolls S1E10 into S2E1', async () => {
    await open('type=tv&id=1399&season=1&episode=10');
    await js(`const f = document.getElementById('screen');
      const fire = (status) => window.dispatchEvent(new MessageEvent('message', { source: f.contentWindow, data: { type: 'PLAYER_EVENT', data: {
        player_info: { tmdb: '1399', mediaType: 'tv', season: 1, episode: 10 }, player_status: status, player_progress: 3400, player_duration: 3400 } } }));
      fire('playing'); fire('completed'); await new Promise((r) => setTimeout(r, 100));`);
    assert.equal(await js("return !document.getElementById('upnext').hidden"), true);
    await js("document.getElementById('upnextNow').click(); await new Promise((r) => setTimeout(r, 900));");
    assert.equal(new URL(await src()).pathname, '/embed/tv/1399/2/1');
    assert.equal(new URL(await src()).searchParams.get('autonext'), '1');
  });

  await check('whole-show picker and 2Embed provider', async () => {
    await js("document.getElementById('wholeShow').click(); await new Promise((r) => setTimeout(r, 700));");
    assert.equal(new URL(await src()).pathname, '/embed/tv/1399');
    await js("const p = document.getElementById('provider'); p.value = '2embed'; p.dispatchEvent(new Event('change')); await new Promise((r) => setTimeout(r, 700));");
    assert.match(await src(), /^https:\/\/www\.2embed\.cc\/embedtv\//);
  });

  console.log(failed ? '\nUI tests FAILED' : '\nAll UI tests passed');
  app.exit(failed ? 1 : 0);
});
