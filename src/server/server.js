'use strict';

/**
 * Loopback HTTP server for the online player. Used by the Electron main
 * process and by `npm run serve` (scripts/serve.js) for browser testing.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handle } = require('./routes');

const ONLINE_DIR = path.join(__dirname, '..', 'online');
const ASSET_DIR = path.join(__dirname, '..', '..', 'assets');
const STATIC = {
  '/player.html': [ONLINE_DIR, 'player.html', 'text/html; charset=utf-8'],
  '/player.css': [ONLINE_DIR, 'player.css', 'text/css; charset=utf-8'],
  '/revamp.css': [ONLINE_DIR, 'revamp.css', 'text/css; charset=utf-8'],
  '/features.css': [ONLINE_DIR, 'features.css', 'text/css; charset=utf-8'],
  '/player.js': [ONLINE_DIR, 'player.js', 'text/javascript; charset=utf-8'],
  '/core.js': [ONLINE_DIR, 'core.js', 'text/javascript; charset=utf-8'],
  '/logo.svg': [ASSET_DIR, 'logo.svg', 'image/svg+xml']
};
const API = /^\/(play|availability|latest|ids|catalog|search|config|ai|discover)(\/|$)/;

// The player frames https embeds (VidSrc mirrors, custom domains, 2Embed) and
// pre-checks custom subtitle URLs from the browser, so frame/connect allow https:.
const PLAYER_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data:",
  "connect-src 'self' https:",
  "frame-src https:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');

function send(response, status, headers, body) {
  response.writeHead(status, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...headers });
  response.end(body);
}

function createServer({ before } = {}) {
  return http.createServer((request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      send(response, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain' }, 'Method not allowed');
      return;
    }
    const url = new URL(request.url, 'http://127.0.0.1');
    if (before && before(url, request, response)) return;

    if (url.pathname === '/' ) {
      send(response, 302, { Location: '/player.html' + url.search }, '');
      return;
    }

    const file = STATIC[url.pathname];
    if (file) {
      fs.readFile(path.join(file[0], file[1]), (error, data) => {
        if (error) return send(response, 404, { 'Content-Type': 'text/plain' }, 'Not found');
        const headers = { 'Content-Type': file[2], 'Cache-Control': 'no-cache' };
        if (file[1] === 'player.html') headers['Content-Security-Policy'] = PLAYER_CSP;
        send(response, 200, headers, request.method === 'HEAD' ? undefined : data);
      });
      return;
    }

    if (API.test(url.pathname)) {
      handle(url).then((result) => {
        const body = typeof result.body === 'string' ? result.body : JSON.stringify(result.body);
        const headers = { 'Content-Type': result.type || 'application/json', 'Cache-Control': result.cache ? `private, max-age=${Math.round(result.cache / 1000)}` : 'no-store' };
        send(response, result.status, headers, request.method === 'HEAD' ? undefined : body);
      });
      return;
    }

    send(response, 404, { 'Content-Type': 'text/plain' }, 'Not found');
  });
}

/** Listen on a preferred port for a stable origin (so localStorage persists), else any free port. */
function listen(server, preferred = 0) {
  return new Promise((resolve, reject) => {
    const attempt = (port) => {
      const onError = (error) => {
        server.off('listening', onListening);
        if (port && error.code === 'EADDRINUSE') attempt(0);
        else reject(error);
      };
      const onListening = () => {
        server.off('error', onError);
        resolve(server.address().port);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    };
    attempt(preferred);
  });
}

module.exports = { createServer, listen, PLAYER_CSP };
