'use strict';

/**
 * Self-update for the single portable Nebula .exe.
 *
 * Windows lets a running .exe be renamed but not overwritten, so an update:
 *   1. downloads the new portable exe next to the current one (Nebula.exe.new),
 *   2. checks its size and SHA-256 against the GitHub release asset,
 *   3. on restart or quit renames Nebula.exe -> Nebula.exe.old and
 *      Nebula.exe.new -> Nebula.exe, then starts the new copy.
 * The next launch deletes the .old file.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const exePath = () => process.env.PORTABLE_EXECUTABLE_FILE || '';
const stagedPath = () => `${exePath()}.new`;
const oldPath = () => `${exePath()}.old`;

/** Remove leftovers from the previous swap (the old exe is no longer running). */
function cleanupPrevious() {
  if (!exePath()) return;
  for (const file of [oldPath()]) {
    try { fs.rmSync(file, { force: true }); } catch { /* still locked: next launch */ }
  }
}

/** Download `asset` (a GitHub release asset) to Nebula.exe.new, reporting 0-100. */
async function download(asset, userAgent, onProgress) {
  const target = stagedPath();
  const partial = `${target}.part`;
  const response = await fetch(asset.browser_download_url, {
    headers: { 'user-agent': userAgent, accept: 'application/octet-stream' },
    redirect: 'follow',
    signal: AbortSignal.timeout(30 * 60 * 1000)
  });
  if (!response.ok || !response.body) throw new Error(`Download answered ${response.status}`);
  const total = Number(asset.size) || Number(response.headers.get('content-length')) || 0;
  const hash = crypto.createHash('sha256');
  const out = fs.createWriteStream(partial);
  let received = 0;
  let lastPercent = -1;
  try {
    for await (const chunk of response.body) {
      hash.update(chunk);
      received += chunk.length;
      if (!out.write(chunk)) await new Promise((resolve) => out.once('drain', resolve));
      const percent = total ? Math.floor((received / total) * 100) : 0;
      if (percent !== lastPercent) onProgress(lastPercent = percent);
    }
    await new Promise((resolve, reject) => out.end((error) => (error ? reject(error) : resolve())));
  } catch (error) {
    out.destroy();
    fs.rmSync(partial, { force: true });
    throw error;
  }
  if (total && received !== total) {
    fs.rmSync(partial, { force: true });
    throw new Error('Download was incomplete');
  }
  // GitHub publishes a sha256 digest for every release asset.
  const expected = /^sha256:([a-f0-9]{64})$/i.exec(asset.digest || '')?.[1];
  if (expected && hash.digest('hex') !== expected.toLowerCase()) {
    fs.rmSync(partial, { force: true });
    throw new Error('Downloaded file failed its checksum');
  }
  fs.renameSync(partial, target);
  return target;
}

/** True when a verified update is waiting next to the exe. */
function hasStaged() {
  return Boolean(exePath()) && fs.existsSync(stagedPath());
}

/** Swap the staged exe in. With relaunch, start it once this process exits. */
function applyStaged({ relaunch }) {
  if (!hasStaged()) return false;
  const exe = exePath();
  try {
    fs.rmSync(oldPath(), { force: true });
    fs.renameSync(exe, oldPath());
    try {
      fs.renameSync(stagedPath(), exe);
    } catch (error) {
      fs.renameSync(oldPath(), exe); // put the working copy back
      throw error;
    }
  } catch (error) {
    console.error('Nebula update swap failed', error);
    return false;
  }
  if (relaunch) {
    // Start the new copy two seconds later, once this one has released the
    // single-instance lock.
    spawn('cmd.exe', ['/d', '/s', '/c', `"ping -n 3 127.0.0.1 >nul & start "" "${exe}""`], {
      detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true, cwd: path.dirname(exe)
    }).unref();
  }
  return true;
}

module.exports = { cleanupPrevious, download, hasStaged, applyStaged, exePath };
