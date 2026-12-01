'use strict';

const releases = {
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
    'Add a Claude API key in Settings for smarter picks and mood search.'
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
