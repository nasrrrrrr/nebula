'use strict';

const { build, Platform } = require('electron-builder');
const { version } = require('../package.json');
const releases = require('../src/releases');

async function main() {
  const portableOnly = process.argv[2] === 'portable';
  const feed = portableOnly ? '' : process.env.NEBULA_UPDATE_URL;
  const publisher = process.env.NEBULA_UPDATE_PUBLISHER?.trim();
  const config = { directories: { output: `dist/${version}` } };
  if (releases[version]?.length) config.releaseInfo = { releaseNotes: releases[version].join('\n') };

  if (feed) {
    const url = new URL(feed);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !publisher) {
      throw new Error('Provide an HTTPS update directory and NEBULA_UPDATE_PUBLISHER.');
    }
    config.publish = { provider: 'generic', url: url.href };
    config.forceCodeSigning = true;
    config.win = { signtoolOptions: { publisherName: [publisher] } };
  } else {
    config.publish = null;
  }

  await build({
    targets: Platform.WINDOWS.createTarget(portableOnly ? ['portable'] : ['nsis', 'portable']),
    publish: 'never',
    config
  });
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
