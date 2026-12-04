'use strict';

/* Player UI test in a real Chromium window (offline).
 * Run: npm run test:ui
 * API fetches are served from fixtures and the CineSrc embed is blocked, so
 * player events are simulated with the messages CineSrc posts. */

const { app, BrowserWindow, protocol } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { mockFetch } = require('./fixtures');

globalThis.fetch = mockFetch();
const { createServer, listen } = require('../src/server/server');

app.disableHardwareAcceleration();
app.setPath('userData', path.join(os.tmpdir(), `nebula-ui-test-${process.pid}`));

app.whenReady().then(async () => {
  let failed = false;
  protocol.handle('https', () => new Response(null, { status: 204 }));

  const port = await listen(createServer(), 0);
  const base = `http://127.0.0.1:${port}/player.html`;
  const win = new BrowserWindow({ show: false, width: 1400, height: 900 });
  const js = (code) => win.webContents.executeJavaScript(`(async () => { ${code} })()`);
  const sleep = (ms) => js(`await new Promise((r) => setTimeout(r, ${ms}))`);
  const open = async (query) => {
    await win.loadURL(`${base}?${query}`);
    await sleep(900);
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
  // Post a message as if it came from the CineSrc iframe.
  const cine = (type, data = {}) => js(`const f = document.getElementById('screen');
    window.dispatchEvent(new MessageEvent('message', { source: f.contentWindow, origin: 'https://cinesrc.st', data: { type: '${type}', ...${JSON.stringify(data)} } }));
    await new Promise((r) => setTimeout(r, 60));`);

  await open('type=movie&id=tt1300854&startAt=300');

  await check('CineSrc is the player and uses the TMDB ID', async () => {
    const url = new URL(await src());
    assert.equal(url.origin, 'https://cinesrc.st');
    assert.equal(url.pathname, '/embed/movie/68721');
  });

  await check('startAt=300 starts at 5:00 without the continue prompt', async () => {
    const url = new URL(await src());
    assert.equal(url.searchParams.get('t'), '300');
    assert.equal(url.searchParams.get('continueprompt'), 'false');
  });

  await check('cinesrc:timeupdate saves progress (progress_{imdb})', async () => {
    await cine('cinesrc:timeupdate', { currentTime: 125.4, duration: 7200 });
    assert.equal(await js("return localStorage.getItem('progress_tt1300854')"), '125');
    assert.equal(await js("return document.getElementById('statusPill').textContent"), 'playing');
  });

  await check('reopening asks first (full screen), then continues by itself after 3 seconds', async () => {
    await open('type=movie&id=tt1300854');
    assert.equal(await js("return !document.getElementById('resumeAsk').hidden"), true);
    assert.match(await js("return document.getElementById('resumeWhere').textContent"), /2:05/);
    await sleep(3600);
    assert.equal(await js("return document.getElementById('resumeAsk').hidden"), true);
    const url = new URL(await src());
    assert.equal(url.searchParams.get('t'), '125');
    assert.equal(url.searchParams.get('continueprompt'), 'false');
  });

  await check('Start over on the resume question plays from the beginning', async () => {
    await js("localStorage.setItem([...Object.keys(localStorage)].find((k) => k.endsWith('progress_tt1300854')) || 'progress_tt1300854', '125')");
    await open('type=movie&id=tt1300854');
    await js("document.getElementById('resumeRestart').click()");
    await sleep(500);
    const url = new URL(await src());
    assert.equal(url.searchParams.get('t'), null);
  });

  await check('TV: cinesrc:ended shows Up next and rolls S1E10 into S2E1', async () => {
    await open('type=tv&id=1399&season=1&episode=10');
    assert.equal(new URL(await src()).pathname, '/embed/tv/1399');
    assert.equal(new URL(await src()).searchParams.get('s'), '1');
    await cine('cinesrc:timeupdate', { currentTime: 3000, duration: 3400 });
    await cine('cinesrc:ended');
    assert.equal(await js("return !document.getElementById('upnext').hidden"), true);
    await js("document.getElementById('upnextNow').click()");
    await sleep(900);
    const url = new URL(await src());
    assert.equal(url.searchParams.get('s'), '2');
    assert.equal(url.searchParams.get('e'), '1');
  });

  await check('cinesrc:nextepisode inside the player updates the episode', async () => {
    await cine('cinesrc:nextepisode', { season: 2, episode: 2, internalNavigation: true });
    assert.match(await js("return document.getElementById('title').textContent"), /S2E2/);
    assert.equal(await js("return localStorage.getItem('last_1399')"), '{"season":2,"episode":2}');
  });

  await check('Search page: titles search and recent searches persist', async () => {
    await open('');
    await js("document.getElementById('searchBtn').click()");
    await sleep(300);
    assert.equal(await js("return document.body.dataset.view"), 'search');
    await js("document.getElementById('bigQ').value = 'iron'; document.getElementById('bigFind').requestSubmit()");
    await sleep(600);
    assert.ok(await js("return document.querySelectorAll('#searchGrid .card').length") > 0);
    assert.equal(await js("return localStorage.getItem('vidsrc.searches')"), '["iron"]');
    await open('');
    await js("document.getElementById('searchBtn').click()");
    await sleep(200);
    assert.equal(await js("return document.querySelectorAll('#recentChips [data-recent]').length"), 1);
  });

  await check('AI Search mode returns picks', async () => {
    await js("document.querySelector('[data-mode=\"ai\"]').click(); document.getElementById('bigQ').value = 'action hero in a metal suit'; document.getElementById('bigFind').requestSubmit()");
    await sleep(1500);
    assert.match(await js("return document.getElementById('searchLabel').textContent"), /Picks for/);
  });

  await check('Overview shows title, facts and a Play button', async () => {
    await js("NebulaPlayer.openOverview({ imdb_id: 'tt1300854', title: 'Iron Man 3', media: 'movie' })");
    await sleep(900);
    assert.equal(await js("return document.body.dataset.view"), 'overview');
    assert.equal(await js("return document.getElementById('ovTitle').textContent"), 'Iron Man 3');
    assert.match(await js("return document.getElementById('ovMeta').textContent"), /2013/);
    assert.match(await js("return document.getElementById('ovPlay').textContent"), /Continue from|Play/);
  });

  console.log(failed ? '\nUI tests FAILED' : '\nAll UI tests passed');
  app.exit(failed ? 1 : 0);
});
