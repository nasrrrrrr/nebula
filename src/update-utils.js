'use strict';

// Pure helpers shared by the updater and its tests (no Electron imports).

/** Compare dotted versions; prerelease tags sort before the release. */
function compareVersions(a, b) {
  const parse = (v) => {
    const [core, pre = ''] = String(v).replace(/^v/, '').split('-');
    return { parts: core.split('.').map((n) => Number(n) || 0), pre };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.parts[i] || 0) - (y.parts[i] || 0);
    if (d) return Math.sign(d);
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre < y.pre ? -1 : 1;
}

/** Minimal reader for electron-builder's latest.yml (version / path / releaseDate). */
function parseLatestYml(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^([A-Za-z]+):\s*['"]?([^'"]*)['"]?\s*$/.exec(line);
    if (m) out[m[1]] = m[2];
  }
  return out.version ? out : null;
}

/**
 * Pick the release download for this kind of build:
 *   portable  Windows single exe     dmg  macOS disk image (matching arch)
 *   appimage  Linux AppImage         deb  Linux .deb package
 */
function pickAsset(assets, kind, arch = 'x64') {
  const list = (assets || []).filter((a) => a && a.name && a.browser_download_url);
  const archOf = (name) => (/arm64|aarch64/i.test(name) ? 'arm64' : 'x64');
  const byArch = (items) => items.find((a) => archOf(a.name) === arch) || items[0] || null;
  if (kind === 'portable') return list.find((a) => /\.exe$/i.test(a.name) && !/setup/i.test(a.name)) || null;
  if (kind === 'dmg') return byArch(list.filter((a) => /\.dmg$/i.test(a.name)));
  if (kind === 'appimage') return byArch(list.filter((a) => /\.appimage$/i.test(a.name)));
  if (kind === 'deb') return byArch(list.filter((a) => /\.deb$/i.test(a.name)));
  return null;
}

module.exports = { compareVersions, parseLatestYml, pickAsset };
