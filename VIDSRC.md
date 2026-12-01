# Online playback: CineSrc, VidSrc + 2Embed

> **Since 2.4 the app plays everything through CineSrc** (`https://cinesrc.st/embed/{movie|tv}/{tmdb_id}`, TV adds `?s=&e=`). The player sends `t` + `continueprompt=false` to continue where you left off, `color` for the accent, `quality`, `autonext` and `autoplay`, listens for `cinesrc:*` events (timeupdate, play, pause, seeked, ended, nextepisode, error) and controls playback with `cinesrc:command` (play, pause, seek, setMuted, setPlaybackRate). IMDb IDs are converted to TMDB IDs through 2Embed. `/play/...?provider=cinesrc` returns the CineSrc embed. The VidSrc and 2Embed routes below remain available to API callers.
>
> Extra routes: `/catalog/upcoming/{movie|tv}` (Coming soon), `/ai/search?q=`, `/ai/similar/{movie|tv}/{id}`, `/ai/franchise/movie/{id}`, `/ai/status`.

Nebula plays movies and shows through embeddable players. **2Embed** (`api.2embed.cc`) supplies descriptive metadata and its own player. **VidSrc** (`vidsrc.sh`) supplies playback, availability, quality, subtitles, remote controls and player events. Neither needs an API key or an account.

VidSrc is additive and gated by `VIDSRC_ENABLED`. The existing 2Embed endpoints and response shapes are consumed unchanged.

## Where things live

| Piece | File |
| --- | --- |
| Provider interface + registry, metadata merge | `src/providers/index.js` |
| VidSrc provider | `src/providers/vidsrc.js` |
| 2Embed provider | `src/providers/twoembed.js` |
| Config, TTL cache, HTTP, ID/subtitle validation | `src/providers/config.js`, `cache.js`, `http.js`, `ids.js` |
| Routes | `src/server/routes.js` |
| Loopback server (used by Electron and `npm run serve`) | `src/server/server.js` |
| Player UI | `src/online/player.html`, `player.js`, `player.css` |
| Helpers shared by player and server | `src/online/core.js` |
| Tests | `test/online.test.js`, `test/player-ui.js`, `test/live.js` |

In the app: **Watch online** in the sidebar, **Watch now** on a title's page, or **Commands → Watch online**. For browser testing outside Electron, run `npm run serve` and open `http://127.0.0.1:47614/player.html`.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `VIDSRC_ENABLED` | `true` | `false` removes `/play`, `/availability`, `/latest`, `/ids` (they answer 404) and hides VidSrc in the player. The 2Embed catalog keeps working. |
| `VIDSRC_HOST` | `https://vidsrc.sh` | Provider origin. Must be `https://`. |
| `VIDSRC_MIRRORS` | none | Extra comma-separated `https://` origins offered in the player's mirror list. |
| `VIDSRC_DEFAULT_AUTOPLAY` | `0` | Default `autoplay`. |
| `VIDSRC_DEFAULT_AUTONEXT` | `1` | Default `autonext` for TV. |
| `VIDSRC_DEFAULT_DS_LANG` | `en` | Default subtitle priority list. |
| `VIDSRC_CACHE_TTL_MS` | `300000` | Cache for `/info` and `/latest` (5 min). |
| `VIDSRC_IDS_CACHE_TTL_MS` | `3600000` | Cache for `/ids/*`. Values under 1 h are raised to 1 h. |
| `NEBULA_PORT` | `47613` | Preferred loopback port. A fixed port keeps the player's origin, and so its `localStorage`, stable between launches. Falls back to any free port. |

Set the variables before launching Nebula (for example in a shortcut or `$env:VIDSRC_HOST = 'https://…'` in PowerShell).

## Provider interface

Every provider exports the same functions, so a third provider is a new module plus `register(module)`:

```js
getMovieMeta(id)                     // unified meta | null
getTVMeta(id)
getEpisodeMeta(id, season, episode)
isAvailable(id, season?, episode?)   // boolean
getEmbedUrl({ mediaType, id, season?, episode?, autoplay?, autonext?, startAt?,
              dsLang?, subUrl?, subLabel?, subLang?, host? })  // string
getSubtitleParams({ dsLang?, subUrl?, subLabel?, subLang? })   // object for the query string
```

**IDs.** Every route accepts IMDb (`tt…`) or TMDB (numeric) IDs. `startsWith('tt')` decides which. When one provider only knows the other kind, the lookup derives it from the first answer (2Embed returns `tmdb_id`, VidSrc returns `imdb_id`) and retries.

**Merge.** Descriptive fields (title, overview, genres, runtime, rating, posters, backdrops, cast, episode titles) come from 2Embed. VidSrc adds `quality`, `embed_url`, `embed_url_tmdb`, `seasons[]`, `total_episodes` and `time_added`. If 2Embed has no title but VidSrc answers 200, VidSrc's title is used.

## Status convention

One rule for every route: **a title that is not available is not an error.**

| Case | HTTP | Body |
| --- | --- | --- |
| Available | 200 | `{ available: true, … }` |
| Not available (VidSrc 404) | 200 | `{ available: false, … }`, with `embed_url: null` on `/play` |
| Invalid ID, season, `ds_lang`, `sub_url` or `host` | 400 | `{ error }` |
| Unknown route, or VidSrc disabled | 404 | `{ error }` |
| Provider unreachable or timed out | 502 | `{ error }` |

## Endpoints

### `GET /play/movie/{id}`
### `GET /play/tv/{id}/{season}/{episode}`
### `GET /play/tv/{id}` (whole show: VidSrc's own episode picker and resume)

| Query | Notes |
| --- | --- |
| `provider` | `vidsrc` (default) or `2embed`. |
| `autoplay` | `0` or `1`. Direct autoplay without a play button works on custom domains only. Official domains show a play button first, and unmuted autoplay can fall back to muted. |
| `autonext` | `0` or `1`. TV only. Plays the next episode with an "Up next" countdown. |
| `startAt` | Seconds, for example `300` = 5:00. |
| `ds_lang` | Up to 3 ISO 639-1 or 639-2 codes in priority order (`en,fr,de`). The first language with a subtitle wins. `none` matches no track, so subtitles start off. |
| `sub_url` | Public `https://` URL of a `.vtt` or `.srt` file. `http://`, localhost and private addresses are rejected. |
| `sub_label` | Track name. Default "Custom subtitle". |
| `sub_lang` | Track language code. |
| `host` | Optional `https://` origin to embed from (mirror or custom domain). |

```json
{
  "available": true, "provider": "vidsrc", "type": "movie",
  "embed_url": "https://vidsrc.sh/embed/movie/tt1300854?autoplay=0&ds_lang=en",
  "quality": "1080p", "imdb_id": "tt1300854", "tmdb_id": "68721", "title": "Iron Man 3",
  "year": 2013, "overview": "…", "genres": ["Action"], "rating": 6.9, "runtime": 130,
  "poster": "…", "backdrop": "…", "season": null, "episode": null,
  "next": null, "previous": null,
  "alternatives": { "2embed": "https://www.2embed.cc/embed/tt1300854" }
}
```

TV episodes add `episode_title`, `still`, `air_date`, `seasons[]`, `total_episodes`, and `next` / `previous` (`{ season, episode }`, rolling across seasons using `seasons[]`).

### `GET /availability/movie/{id}`
### `GET /availability/tv/{id}[/{season}/{episode}]`

`{ available, quality, imdb_id, tmdb_id, title, seasons?, total_episodes? }`. Seasons look like `{ season, episodes, first_episode, last_episode, quality }`. Quality is one of `1080p`, `720p`, `DVD` (movies, SD), `SD` (episodes) or `CAM`.

### `GET /latest/{movies|tvshows|episodes}/page-{N}`

Passthrough of VidSrc's feed: `{ result: [ … ], pages }`, 50 per page, newest first. Items carry `imdb_id`, `tmdb_id` (may be null), `title` or `show_title`, `season`, `episode`, `embed_url`, `embed_url_tmdb`, `quality` and `time_added`.

### `GET /ids/{movie_imdb|movie_tmdb|tv_imdb|tv_tmdb|eps_imdb|eps_tmdb}`

Plain text, one ID per line (`tt1234567`, `385687`, `314541_1x3`, `tt0944947_1x1`). Cached for at least 1 hour.

### Catalog (2Embed passthrough, shapes unchanged)

`/catalog/trending/{movie|tv}?time_window=day|week|month&page=N`, `/catalog/search/{movie|tv}?q=…&page=N`, `/catalog/similar/{movie|tv}/{id}?page=N`, `/catalog/season/{id}/{n}`, `/catalog/meta/{movie|tv}/{id}` (merged metadata), and `/config` (VidSrc settings and the provider list). `/search/movies` from 2.1 still works.

### Caching

An in-memory TTL cache sits in front of every upstream call. Concurrent requests for the same URL share one fetch. `/info` and `/latest` follow `VIDSRC_CACHE_TTL_MS` (5 min, matching VidSrc's own cache). `/ids/*` follows `VIDSRC_IDS_CACHE_TTL_MS` (1 h or more). 2Embed answers are cached for 10 minutes.

## Player UI

### Subtitles

- **Default language.** An ordered list of up to 3 languages, with up/down/remove buttons and a picker to add more. It becomes `ds_lang` on the next rebuild. Turn on **None** to start with subtitles off. Removing every language leaves the choice to the player.
- **Custom subtitle.** URL, label and language, then **Load subtitle**. The URL must be `https://` on a public host. Before rebuilding, your browser fetches the file to check it. If that fails (usually because the host does not send `Access-Control-Allow-Origin`), you get a warning and the video is left alone. **Load anyway** overrides it. *Your subtitle file is fetched by your browser only. Nebula's servers never download it.*
- **Built-in subtitles** are automatic. VidSrc lists every track it has, from several providers and from the video itself, and prefers the tracks extracted from the video. Pick one from the CC menu inside the player.
- **Persistence.** `localStorage` keys `vidsrc.sub.dsLang`, `vidsrc.sub.url`, `vidsrc.sub.label` and `vidsrc.sub.lang`, re-applied on reload. In Nebula each profile gets its own copy: keys are prefixed `p.{profileId}.`, and Nebula mirrors them so nothing is lost if the port changes.

Changing subtitles, autoplay, autonext, provider or mirror rebuilds the iframe at the current position (`startAt` from the last `player_progress`, or the saved value).

### Controls (parent → iframe)

The watch screen shows one control bar: the provider's own, inside the video (play, seek, CC tracks, speed, fullscreen). Nebula adds no second bar. The title row above the video holds four small buttons: quality (opens Quality and source), **CC** (subtitle language and custom file), **Episodes** (TV) and **Settings**. Each opens a slide-out drawer.

Keyboard shortcuts drive the provider's player remotely with `postMessage({ player: true, action, value? }, embedOrigin)`:

| Control | Action |
| --- | --- |
| Play / pause (K, Space) | `play`, `pause` |
| Mute (M) | `mute`, `unmute` |
| Back / forward 10 s (J / L) | `seek-10`, `seek+10` |
| Restart | `seek0` |
| Settings → Jump to time (`90`, `5:00`, `1:02:03`), and Resume | `seek{N}` |
| `[` / `]` | `rate` with `value` 0.25–4. Steps follow 0.5 → 0.75 → 1 → 1.25 → 1.5 → 1.75 → 2 |

Remote commands are sent only after the first `PLAYER_EVENT`. VidSrc only accepts commands after the viewer presses play, or after direct autoplay on a custom domain. Browsers can also block programmatic `play` before any interaction. Commands are fire-and-forget, and the bar shows state from events. Your speed is saved (`vidsrc.rate`) and re-applied when the player loads. The VidSrc player also remembers its own speed (gear → Speed, `<` / `>`).

### Events (iframe → parent)

```json
{ "type": "PLAYER_EVENT", "data": {
  "player_info": { "imdb": "tt1300854", "tmdb": null, "mediaType": "movie", "season": null, "episode": null },
  "player_status": "playing", "player_progress": 125.4, "player_duration": 7200 } }
```

`playing` fires on start, on resume and about every 5 seconds. Nebula uses them for resume, Up next and progress saving. Messages are only accepted from the player iframe's own window.

### Resume

Progress is saved on `playing`, `paused` and `seeked` as `progress_{imdb||tmdb}` for movies and `progress_{id}_{season}_{episode}` for episodes. When a title opens with saved progress, a **Resume from mm:ss?** bar appears. **Resume** sends `seek{N}` if the player is ready, or rebuilds with `?startAt=`. **Start over** clears it. Opening the player with `?startAt=300` starts at 5:00 and shows the same bar. Progress within 30 s of the end counts as finished and is cleared.

### TV extras

- **Episodes** tab: season picker, episode list with stills, previous and next. Episodes VidSrc does not have yet are disabled.
- **Auto-play next episode** toggles `autonext`. When an episode reports `completed`, Nebula also shows a 10-second **Up next** countdown that loads the next episode, rolling into the next season through `seasons[]`. If VidSrc moves to the next episode on its own, the countdown cancels and the UI follows the new episode.
- **Use the provider's episode picker** switches to the whole-show URL (`/embed/tv/{id}`). Events from that player keep the selected episode in sync.

### Providers, mirrors and custom domains

The **Source** tab picks the provider (VidSrc, or 2Embed, which uses its own on-screen controls) and the VidSrc host. Official domains are interchangeable: add them with `VIDSRC_MIRRORS`. If a host fails or takes longer than 20 seconds, the player offers **Next mirror** and **Use 2Embed**. A 404 offers **Try 2Embed**.

**Custom domain** (optional upgrade): add a DNS record `CNAME @ → vidsrc-ip.com` in Cloudflare with the proxy on, and set SSL/TLS to **Flexible** (not Full or Full (strict)). Then choose *Custom domain…* and enter `https://your.domain`. Benefits: 50% fewer ads, no VidSrc logo, your own URL, and true direct autoplay (`autoplay=1` opens straight into the player). The CNAME target can change, so check VidSrc's announcements.

## Tests

```powershell
npm test            # offline: provider, routes, caching, validation, helpers (fixtures)
npm run test:ui     # offline: real Chromium window driving the player
npm run test:live   # live: real 2Embed and VidSrc APIs
```

They cover every example from the spec: `tt1300854` → 1080p embed, `1399` / `tt0944947` episodes and the whole-show URL with `autonext=1`, `ds_lang=en,fr,de` and `sub_url` / `sub_label` / `sub_lang` propagation and persistence, `tt99999999` → `available:false`, `startAt=300` plus the resume prompt, and the CORS warning.
