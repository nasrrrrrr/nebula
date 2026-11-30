'use strict';

/**
 * Windows build.
 *
 *   npm run dist                 installer + portable
 *   npm run portable             portable only
 *
 * Update feed (pick one; both installer and portable builds get it):
 *   NEBULA_UPDATE_GITHUB=owner/repo     GitHub Releases
 *   NEBULA_UPDATE_URL=https://host/dir  any static HTTPS directory
 *
 * Optional:
 *   NEBULA_UPDATE_PUBLISHER="Name"  require updates signed by this publisher
 *                                    (needs Windows signing credentials)
 *   NEBULA_PUBLISH=1 + GH_TOKEN      upload the release to GitHub as a draft
 */

const fs = require('node:fs');
const path = require('node:path');
const { build, Platform } = require('electron-builder');
const { version } = require('../package.json');
const releases = require('../src/releases');

const FEED_FILE = path.join(__dirname, '..', 'src', 'update-feed.json');

function feedConfig() {
  const github = process.env.NEBULA_UPDATE_GITHUB?.trim();
  const generic = process.env.NEBULA_UPDATE_URL?.trim();
  if (github) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(github)) throw new Error('NEBULA_UPDATE_GITHUB must look like owner/repo');
    const [owner, repo] = github.split('/');
    return { publish: { provider: 'github', owner, repo, releaseType: 'release' }, feed: { provider: 'github', repo: github } };
  }
  if (generic) {
    const url = new URL(generic);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error('NEBULA_UPDATE_URL must be a plain https:// directory');
    }
    return { publish: { provider: 'generic', url: url.href }, feed: { provider: 'generic', url: url.href } };
  }
  return null;
}

async function main() {
  const portableOnly = process.argv[2] === 'portable';
  const publisher = process.env.NEBULA_UPDATE_PUBLISHER?.trim();
  const feed = feedConfig();
  const config = { directories: { output: `dist/${version}` } };
  if (releases[version]?.length) config.releaseInfo = { releaseNotes: releases[version].join('\n') };

  if (feed) {
    config.publish = feed.publish;
    fs.writeFileSync(FEED_FILE, JSON.stringify(feed.feed, null, 2));
    if (publisher) {
      config.forceCodeSigning = true;
      config.win = { signtoolOptions: { publisherName: [publisher] } };
    } else {
      console.warn('! No NEBULA_UPDATE_PUBLISHER: updates are verified by HTTPS and sha512 only, not by a code signature.');
    }
  } else {
    config.publish = null;
    fs.rmSync(FEED_FILE, { force: true });
    console.warn('! No update feed: this build will not check for updates.');
  }

  try {
    await build({
      targets: Platform.WINDOWS.createTarget(portableOnly ? ['portable'] : ['nsis', 'portable']),
      publish: process.env.NEBULA_PUBLISH === '1' ? 'always' : 'never',
      config
    });
  } finally {
    fs.rmSync(FEED_FILE, { force: true });
  }

  const out = path.join('dist', version);
  console.log(`\nBuilt Nebula ${version} in ${out}`);
  if (feed?.feed.provider === 'generic') {
    console.log(`Upload to ${feed.feed.url}: Nebula-Setup-${version}.exe, its .blockmap, Nebula-Portable-${version}.exe and latest.yml`);
  } else if (feed && process.env.NEBULA_PUBLISH !== '1') {
    console.log('Create a GitHub release tagged v' + version + ' and attach the Setup .exe, .blockmap, Portable .exe and latest.yml');
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
