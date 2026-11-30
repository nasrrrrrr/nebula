# Online playback

Open **Commands ? Open online player by IMDb or TMDB ID**, or select **Online player** on a TMDB title. Enter a movie or TV ID, then press play inside the video. TV season and episode fields are optional as a pair. The whole-show embed provides its own episode picker.

The app starts a loopback HTTP server on demand. Set VIDSRC_ENABLED=false to disable its provider routes. VIDSRC_HOST selects an HTTPS provider origin before launch. The default is https://vidsrc.sh. VIDSRC_DEFAULT_DS_LANG, VIDSRC_DEFAULT_AUTOPLAY and VIDSRC_DEFAULT_AUTONEXT default to en, 0 and 1.

- GET /play/movie/{id}, /play/tv/{id} and /play/tv/{id}/{season}/{episode} return an embed URL, identifiers, descriptive metadata and quality. VidSrc supplies availability. The app looks up descriptive metadata by IMDb ID on 2Embed.
- GET /availability/ followed by the same media path returns availability, quality and any seasons returned by VidSrc. A missing title returns HTTP 200 with available set to false. An upstream failure returns 502.
- GET /latest/{movies|tvshows|episodes}/page-{N} returns the provider feed. VIDSRC_CACHE_TTL_MS controls response caching and defaults to 300000.
- The play routes forward autoplay, autonext, startAt, ds_lang, sub_url, sub_label and sub_lang. The player accepts up to three comma-separated language codes. Its optional custom subtitle loader checks HTTPS and cross-origin accessibility.
- VidSrc controls activate after the first playback event. Use the embedded controls with 2Embed. The app stores progress and subtitle preferences per Nebula profile on this computer. Resume and start-over are available when reopening a VidSrc title.

The provider controls subtitle availability, autoplay permission and availability for each episode. Host selection is configured at launch. No DNS changes are required.

