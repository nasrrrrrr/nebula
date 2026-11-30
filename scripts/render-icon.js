'use strict';

/**
 * Rasterises assets/logo.svg into the PNG app icons using Electron itself,
 * so the artwork stays vector-crisp without extra image tooling.
 *
 *   npx electron scripts/render-icon.js
 */

const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const root = path.join(__dirname, '..');
  const svg = fs.readFileSync(path.join(root, 'assets', 'logo.svg'), 'utf8');

  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    useContentSize: true,
    show: false,
    frame: false,
    transparent: true,
    webPreferences: { offscreen: true }
  });

  const html = `<!doctype html><html><head><style>
    html,body{margin:0;padding:0;background:transparent;overflow:hidden}
    svg{display:block;width:1024px;height:1024px}
  </style></head><body>${svg}</body></html>`;

  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((resolve) => setTimeout(resolve, 500));

  let image = await win.webContents.capturePage();
  const size = image.getSize();
  if (size.width !== 1024 || size.height !== 1024) {
    image = image.resize({ width: 1024, height: 1024, quality: 'best' });
  }

  fs.mkdirSync(path.join(root, 'build'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build', 'icon.png'), image.toPNG());
  fs.writeFileSync(
    path.join(root, 'assets', 'icon.png'),
    image.resize({ width: 512, height: 512, quality: 'best' }).toPNG()
  );

  console.log('ICON_OK', image.getSize().width, image.getSize().height);
  app.quit();
});
