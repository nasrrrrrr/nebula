'use strict';

/**
 * Build Nebula.
 *
 *   npm run dist            this computer's platform
 *   npm run dist:win        Windows: Nebula-Setup-<version>.exe
 *   npm run dist:mac        macOS: .dmg for Intel and Apple silicon (build on a Mac)
 *   npm run dist:linux      Linux: .AppImage and .deb (build on Linux)
 *
 * GitHub Actions (.github/workflows/release.yml) builds all three when you
 * push a version tag, and publishes them as a GitHub release.
 *
 * Update feed: the GitHub repo in package.json "repository" is used by
 * default. Override with one of:
 *   NEBULA_UPDATE_GITHUB=owner/repo     GitHub Releases
 *   NEBULA_UPDATE_URL=https://host/dir  any static HTTPS directory
 *   NEBULA_UPDATE_GITHUB=none           no updates
 */

const fs = require('node:fs');
const path = require('node:path');
const { build, Platform, Arch } = require('electron-builder');
const pkg = require('../package.json');
const releases = require('../src/releases');

const { version } = pkg;
const FEED_FILE = path.join(__dirname, '..', 'src', 'update-feed.json');
// NEBULA_TMDB_KEY (a GitHub secret in CI) is baked into the build, never the source.
const CONFIG_FILE = path.join(__dirname, '..', 'src', 'build-config.json');

function repoFromPackage() {
  const url = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url || '';
  return /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(url)?.[1] || '';
}

function feedConfig() {
  const github = (process.env.NEBULA_UPDATE_GITHUB ?? repoFromPackage()).trim();
  const generic = process.env.NEBULA_UPDATE_URL?.trim();
  if (generic) {
    const url = new URL(generic);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error('NEBULA_UPDATE_URL must be a plain https:// directory');
    }
    return { publish: { provider: 'generic', url: url.href }, feed: { provider: 'generic', url: url.href } };
  }
  if (github && github !== 'none') {
    if (!/^[\w.-]+\/[\w.-]+$/.test(github)) throw new Error('NEBULA_UPDATE_GITHUB must look like owner/repo');
    const [owner, repo] = github.split('/');
    return { publish: { provider: 'github', owner, repo, releaseType: 'release' }, feed: { provider: 'github', repo: github } };
  }
  return null;
}

const PLATFORMS = {
  win: () => Platform.WINDOWS.createTarget(['nsis']),
  // Both chips: Intel (x64) and Apple silicon (arm64).
  mac: () => Platform.MAC.createTarget(['dmg'], Arch.x64, Arch.arm64),
  linux: () => Platform.LINUX.createTarget(['AppImage', 'deb'])
};

function pickPlatform(arg) {
  if (PLATFORMS[arg]) return arg;
  if (arg) throw new Error(`Unknown platform "${arg}". Use win, mac or linux.`);
  return { win32: 'win', darwin: 'mac', linux: 'linux' }[process.platform] || 'linux';
}

async function main() {
  const platform = pickPlatform(process.argv[2]);
  const feed = feedConfig();
  const config = { directories: { output: `dist/${version}` } };
  if (releases[version]?.length) config.releaseInfo = { releaseNotes: releases[version].join('\n') };

  if (feed) {
    config.publish = feed.publish;
    fs.writeFileSync(FEED_FILE, JSON.stringify(feed.feed, null, 2));
    console.log(`Update feed: ${feed.feed.repo ? `github.com/${feed.feed.repo}` : feed.feed.url}`);
  } else {
    config.publish = null;
    fs.rmSync(FEED_FILE, { force: true });
    console.warn('! No update feed: this build will not check for updates.');
  }

  // Keys come from GitHub secrets in CI and only ever live inside the build.
  const tmdbKey = process.env.NEBULA_TMDB_KEY?.trim();
  const groqKey = process.env.NEBULA_GROQ_KEY?.trim();
  if (tmdbKey || groqKey) fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...(tmdbKey ? { tmdbKey } : {}), ...(groqKey ? { groqKey } : {}) }));
  if (!tmdbKey) console.warn('! No NEBULA_TMDB_KEY: users add their own TMDB key in Settings.');
  if (!groqKey) console.warn('! No NEBULA_GROQ_KEY: AI search uses the local matcher unless a key is set in Settings.');

  try {
    await build({ targets: PLATFORMS[platform](), publish: 'never', config });
  } finally {
    fs.rmSync(FEED_FILE, { force: true });
    fs.rmSync(CONFIG_FILE, { force: true });
  }

  console.log(`\nBuilt Nebula ${version} for ${platform} in ${path.join('dist', version)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
