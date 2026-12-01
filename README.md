# Nebula

Nebula is a minimal desktop app for Windows, macOS and Linux for watching films and series. It organizes local video, discovers titles through TMDB, plays public-domain films, and streams movies and shows online through VidSrc and 2Embed. Each profile keeps its own watchlist, collections and progress, and can be locked with a PIN.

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
- **Auto-update.** Every time Nebula starts it checks GitHub Releases, downloads the new version in the background and installs it when you restart or quit.

## Download

Get the latest build from the Releases page:

- **Windows:** `Nebula.exe`. One file, no installer. Keep it anywhere and run it; it updates itself.
- **macOS:** `Nebula-<version>-mac-arm64.dmg` (Apple silicon) or `-mac-x64.dmg` (Intel). Drag Nebula to Applications. The app isn't notarized, so the first time, right-click it and choose Open. Nebula tells you when a new version is out.
- **Linux:** `Nebula-<version>-linux-x86_64.AppImage` (`chmod +x`, then run; updates itself) or the `.deb` (`sudo apt install ./Nebula-*.deb`).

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

`npm run dist` builds for the computer you're on, into `dist/<version>/`: `Nebula.exe` on Windows, `.dmg` files on a Mac, `.AppImage` and `.deb` on Linux. `npm run test:ui` and `npm run test:live` run the player UI and live API tests.

## Release an update

1. Bump `version` in `package.json` and add notes for it in `src/releases.js`.
2. Commit, then tag and push:

```powershell
git tag v2.5.1
```

```powershell
git push origin main --tags
```

GitHub Actions (`.github/workflows/release.yml`) builds Windows, macOS and Linux and publishes the release. Every copy of Nebula picks it up the next time it starts.

Builds use the GitHub repo in `package.json` (`repository`) as the update feed. Set `NEBULA_UPDATE_GITHUB=owner/repo` or `NEBULA_UPDATE_URL=https://...` to point a build elsewhere, or `NEBULA_UPDATE_GITHUB=none` to build without updates.

## Featured artwork

The bundled `assets/kestrel-bay.jpg` backdrop was made with the built-in image generator.
