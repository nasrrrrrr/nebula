# Nebula

Nebula is a Windows desktop app for organizing and watching local video, discovering films and series through TMDB, and browsing public-domain films. Profiles keep their own watchlist, collections, and playback progress.

## Run and build

```powershell
npm ci
npm start
npm run dist
```

The Windows installer and portable executable are written to `dist/<version>/`. Use `npm run portable` for the portable executable alone.

## Publish a Windows update

1. Bump the version in the package and lockfile, and add an entry for it in `src/releases.js`. Nebula displays those notes after the first launch of the new version.
2. Set `NEBULA_UPDATE_URL` to your HTTPS release directory and `NEBULA_UPDATE_PUBLISHER` to the publisher name on your signing certificate. Configure Windows signing credentials for electron-builder and run `npm run dist`.
3. Upload the signed `Nebula-Setup-<version>.exe` and its `.blockmap` to the release directory, then upload `latest.yml` from the same build.

Install the feed-enabled Windows installer to enroll a device in updates. It checks at startup and every four hours when automatic updates are enabled. Downloads run in the background. Nebula prompts for a restart when the update is ready. The portable and local unsigned builds display release notes for their bundled versions.

[electron-builder v26 auto-update documentation](https://www.electron.build/v26/docs/features/auto-update/)

## Featured artwork

The bundled `assets/kestrel-bay.jpg` backdrop was made with the built-in image generator.

> Photorealistic widescreen movie backdrop for a desktop media library. At blue hour a single weathered lighthouse on the far right of a rugged headland lights a rough, misty bay. The left half is mostly dark open water and deep navy sky for readable UI overlay text. Cinematic teal and indigo, subtle warm lantern, natural rock and water textures, panoramic composition. No letters, people, logos or watermark.
