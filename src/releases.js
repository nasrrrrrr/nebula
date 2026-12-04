'use strict';

const releases = {
  '2.9.1': [
    'Picking up a film? Nebula asks first, full screen: Continue starts by itself after a 3-second countdown, or choose Start over.',
    'While watching, nothing shows above the video any more, and one click reaches the player.',
    'Continue watching cards now show proper wide pictures.'
  ],
  '2.9.0': [
    "Watching: CineSrc's own Back button (on the left, with its controls), and nothing from Nebula covers the video or its buttons.",
    'Nebula remembers the CineSrc server you pick, so a film starts on your chosen server next time.',
    "The billboard shows each film's title logo, plays its trailer only once it is really playing, and moves on to the next film when it ends.",
    'Cleaner filter menus, with logos for the streaming services.',
    'More genres: psychological horror, psychological thriller, slasher, supernatural, zombies, found footage, time travel, superheroes, heists and more.',
    'No more round button on posters when you hover.',
    'About now shows who made Nebula, with links to Discord and GitHub.'
  ],
  '2.8.1': [
    'Start fresh (Settings → Data): delete every profile, list, history and setting on this PC and open Nebula like a new install. Downloaded films are kept.'
  ],
  '2.8.0': [
    'Movies and Series show every title in one long list, with dropdowns for genre, year, streaming service, rating and order. After one Load more, it keeps loading as you scroll.',
    'The billboard plays the trailer after two seconds, with a sound button.',
    'While watching, CineSrc is in charge of full screen, volume and quality. Nebula only adds Back, and Episodes for series.',
    'One My list: the sidebar opens the same list as the Watch screen, and titles from the old list move over.',
    'Continue watching only shows films you have watched at least 15% of, with clearer cards.',
    'AI search works out of the box.',
    'Kids profiles: a new logo and one calm colour scheme everywhere. The profile editor no longer flashes when you switch Kids on or off.'
  ],
  '2.7.2': [
    'Nebula checks for updates when it opens and every hour after that.',
    'Updates install by themselves: straight away when nothing is playing, or as soon as your film stops. Nebula reopens on the new version.',
    'Windows downloads are now just the one-click installer.',
    'Mac: a download for Intel Macs as well as Apple silicon.'
  ],
  '2.7.1': [
    'Nebula always opens on Watch: the old Home page no longer appears after switching profiles or going back.',
    'Anime is back as its own tab, with series and films.',
    'Kids mode has one calm palette, and only shows that are really for kids (no more adult cartoons or quiz shows).',
    'A series and a film with the same name no longer show up as two cards.',
    'Posters never stay invisible if a picture is slow to load.'
  ],
  '2.7.0': [
    'Kids profiles get their own Watch screen: brighter, rounder, with only family, animation and kids titles. Grown-up films do not show up, not even in search.',
    'Choose which part of a photo becomes your profile picture: drag and zoom in a round preview.',
    'My list is back: save films and series from the title page or the billboard.',
    'The same title never shows twice, in a row, a grid or across Home.',
    'Watching: the video fills the window exactly, CineSrc handles quality and subtitles, and the Back bar appears when you move the mouse.',
    'A Full screen / Window button while watching (or press F).',
    'Row arrows sit next to the row title, and posters no longer glow under the pointer.',
    'Because you watched only uses films you watched at least 80% of.',
    'TMDB is built in, so nothing needs setting up.',
    'Nebula no longer waits on the loading screen when it starts behind another window.'
  ],
  '2.6.0': [
    'A Netflix-style intro with sound when Nebula opens, and soft sounds as you move around (Settings → Playback → Sound and motion).',
    'Press Play and the film goes full screen. Press Esc to keep watching in the window, with the sidebar out of the way.',
    'A much longer Home: Only on Netflix, Disney+, Prime Video, Apple TV+, HBO and Max, Paramount+, plus genre rows like Horror nights and Sci-fi worlds.',
    'The billboard slides between films, with arrows, and every title has a Trailer button again.',
    'Series pages list every season and episode with pictures. Type a number, a name or s2e5 to jump straight there.',
    'Genres everywhere: pick Horror, Thriller, Comedy and more under Movies, Series and Search.',
    'AI search with your own free Groq key (Settings → AI), and it is much faster.',
    'History shows the films and episodes you watched, by day. Continue watching uses wide pictures.',
    'Settings are organised in tabs. Scrollbars are gone and rows scroll with arrows.',
    'Animations now run even when Windows animation effects are turned off. Use Reduce motion in Nebula to turn them off.',
    'Windows: a one-click Setup installer next to the single Nebula.exe.'
  ],
  '2.5.0': [
    'Nebula now updates itself from GitHub: it checks every time it starts and installs the new version when you restart.',
    'One Nebula.exe for Windows, plus a .dmg for macOS and an AppImage / .deb for Linux.',
    'A new look: sections in a sidebar, Home / Movies / Series at the top, and light from the film on screen glowing through the app.',
    'Smoother motion everywhere: page changes, cards, dialogs, menus and the watch screen.',
    'Fixed Nebula sometimes staying on the loading screen at startup.'
  ],
  '2.4.0': [
    'Nebula opens on Watch: a rotating hero, clean rows and one top bar for Library, Downloads, My list, History and Settings.',
    'CineSrc is the player. Films and episodes continue exactly where you left off.',
    'Search: find titles as you type, or describe a mood with AI Search. Recent searches are kept.',
    'Title pages show cast, release date, the whole franchise in order, and More like this picked by plot and mood.',
    'Coming soon lists films about to be released.',
    'Smarter picks and mood search.'
  ],
  '2.3.0': [
    'Downloads: save public-domain films and watch them offline, with a pre-load queue, pause and resume.',
    'Because you watched: recommendation rows on Home based on what you play.',
    'Preferences for downloads, online playback defaults and your Home rows.',
    'Free films moved out of the sidebar. Find them on Home or in Downloads.'
  ],
  '2.2.1': [
    'A cleaner watch screen: the video fills the window with one control bar.',
    'Subtitles, quality, episodes and settings open in a slide-out drawer.',
    'Smoother scrolling throughout.'
  ],
  '2.2.0': [
    'Watch online: a full player for movies and shows with VidSrc and 2Embed, trending, search and new episodes.',
    'Subtitle control: a default-language priority list and your own .vtt or .srt files.',
    'Resume where you stopped, Up next for series, speed, seek and mirror switching.',
    'A minimal look in Mono, Crimson or Graphite, with a launch animation and smoother motion.',
    'Accounts: lock a profile with a PIN, and back up or restore everything.',
    'New tools: sleep timer, frame capture, watch stats and a keyboard shortcuts sheet.',
    'Updates from GitHub Releases or any HTTPS folder, including for the portable edition.'
  ],
  '2.1.1': ['Browse recently added movies, search by title, and open the player directly from the sidebar.'],
  '2.1.0': ['Refined settings menus and playback speed selection.', 'An online player with subtitle preferences and resume.'],
  '2.0.1': ['A simpler layout with studio logos and a persistent Back button.', 'Improved search navigation, catalog key testing and folder playback.'],
  '2.0.0': [
    'A cinema-style Home with original featured artwork and quicker access to your library.',
    'Create personal collections and add films, series, or local videos from their detail pages.',
    'Filter your local library by title, path, or file format and switch between grid and list views.',
    'Customize the Home layout, sidebar, accent, motion, and default playback speed.',
    'Follow update downloads in a new banner and see release highlights after restarting.'
  ],
  '1.1.0': [
    'A redesigned home with featured titles and quicker access to your library.',
    'A searchable command palette, custom collections, playback history, and a watchlist shuffle.',
    'System theme, home layout and artwork controls, and smoother navigation.',
    'Background update downloads for signed Windows releases.'
  ]
};

if (typeof module !== 'undefined') module.exports = releases;
