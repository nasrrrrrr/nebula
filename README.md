# Nebula

Nebula is a minimal Windows desktop app for watching films and series. It organizes local video, discovers titles through TMDB, plays public-domain films, and streams movies and shows online through VidSrc and 2Embed. Each profile keeps its own watchlist, collections and progress, and can be locked with a PIN.

## Features

- **Watch.** Nebula opens on a website-style watch screen: rotating hero, rows for trending, Coming soon and Continue watching, and a Search page with title search and AI Search. CineSrc plays every title and continues where you left off. Title pages show cast, release date, the franchise in order and More like this. See [VIDSRC.md](VIDSRC.md) for the API routes.
- **AI.** Recommendations and mood search use a local plot/genre/keyword matcher. Add a Claude API key in Settings → Preferences → AI to use Claude (`claude-opus-5-5`) instead.
- **Downloads.** Save public-domain films and watch them offline, with a pre-load queue, pause/resume and an optional delete-after-watching. Online VidSrc/2Embed streams can't be downloaded.
- **Because you watched.** Recommendation rows on Home built from what you play.
- **Preferences.** Download folder and parallel downloads, default online source and subtitle language, autoplay next, and which Home rows appear.
- **Library.** Index local folders, filter by title or format, play with subtitles, picture in picture, speed and frame capture.
- **Accounts.** Local profiles with avatars, kids mode, a 4-digit PIN lock, backup export/import and history reset (Commands → Account, or the avatar menu).
- **Tools.** Command palette (Ctrl+Shift+K), sleep timer, watch stats, keyboard shortcuts sheet (?), Surprise me.
- **Look.** Mono (black/white), Crimson (black/red) or Graphite (gray) on a dark or light theme, with Reduce motion.
- **Auto-update.** The installer updates itself in the background. The portable edition tells you when a new version is out.

## Run, test and build

```powershell
npm ci
npm start
```

```powershell
npm test
```

```powershell
npm run dist
```

`npm run dist` writes `Nebula-Setup-<version>.exe` (installer) and `Nebula-Portable-<version>.exe` to `dist/<version>/`. `npm run portable` builds only the portable exe. `npm run test:ui` and `npm run test:live` run the player UI and live API tests.

## Publish updates

1. Bump the version in `package.json` and add notes in `src/releases.js`. Nebula shows them after the update installs.
2. Pick a feed before building:
   - GitHub Releases: `$env:NEBULA_UPDATE_GITHUB = 'owner/repo'`. With `$env:GH_TOKEN` and `$env:NEBULA_PUBLISH = '1'`, the build uploads a draft release for you.
   - Any static HTTPS folder: `$env:NEBULA_UPDATE_URL = 'https://example.com/nebula/'`.
3. Optional: `$env:NEBULA_UPDATE_PUBLISHER = 'Your Name'` with Windows signing credentials makes updates require that code signature. Without it, updates are checked by HTTPS and the sha512 in `latest.yml`.
4. Run `npm run dist`, then upload `Nebula-Setup-<version>.exe`, its `.blockmap`, `Nebula-Portable-<version>.exe` and `latest.yml`.

Installed copies check at startup, every 4 hours, and when the window regains focus after an hour. They download in the background and install on restart or quit. Portable copies show a Download button. Builds without a feed never check.

[electron-builder auto-update documentation](https://www.electron.build/auto-update)

## Featured artwork

The bundled `assets/kestrel-bay.jpg` backdrop was made with the built-in image generator.
