'use strict';

// Standalone online-player server for browser testing outside Electron.
//   npm run serve            -> http://127.0.0.1:47614/player.html
//   PORT=5000 npm run serve
const { createServer, listen } = require('../src/server/server');

listen(createServer(), Number(process.env.PORT) || 47614).then((port) => {
  console.log(`Nebula online player: http://127.0.0.1:${port}/player.html`);
});
