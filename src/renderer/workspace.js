'use strict';

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
let updateStatus = { phase: 'idle' };
let release = null;
let commandIndex = 0;
let visibleCommands = [];
let libraryQuery = '';
let libraryFormat = '';

function preferenceRow(label, description, key, options) {
  const entries = Object.entries(options);
  if (key === 'playbackSpeed') entries.sort((a,b) => Number(a[0])-Number(b[0]));
  const selected = String(state.prefs[key]);
  return `<div class="set-row">
    <div class="set-copy"><strong>${esc(label)}</strong><span>${esc(description)}</span></div>
    <select class="select" data-preference="${esc(key)}" aria-label="${esc(label)}">
      ${entries.map(([value, name]) => `<option value="${esc(value)}" ${selected === value ? 'selected' : ''}>${esc(name)}</option>`).join('')}
    </select>
  </div>`;
}

function libraryExtension(item) {
  return (/\.([^./\\]+)$/.exec(item.path)?.[1] || '').toUpperCase();
}

function libraryToolbox(items) {
  const formats = [...new Set(items.map(libraryExtension).filter(Boolean))].sort();
  if (!formats.includes(libraryFormat)) libraryFormat = '';
  return `<div class="library-tools">
    <label class="library-query">${icon('search', 16)}
      <input id="library-query" type="search" aria-label="Filter local videos" placeholder="Filter by title or path" value="${esc(libraryQuery)}" />
    </label>
    <select class="select" id="library-format" aria-label="File format">
      <option value="">All formats</option>
      ${formats.map((ext) => `<option ${ext === libraryFormat ? 'selected' : ''}>${esc(ext)}</option>`).join('')}
    </select>
    <span id="library-results-count" role="status"></span>
  </div>
  <div id="library-results" data-layout="${state.prefs.libraryLayout === 'list' ? 'list' : 'grid'}">
    ${gridHtml(items)}
    <p class="workspace-empty" hidden>No videos match these filters.</p>
  </div>`;
}

function bindLibraryResults() {
  const results = $('#library-results');
  if (!results) return;
  const query = $('#library-query');
  const format = $('#library-format');
  const tiles = [...results.querySelectorAll('.tile')];
  const status = $('#library-results-count');
  const empty = $('.workspace-empty', results);
  const filter = () => {
    libraryQuery = query.value;
    libraryFormat = format.value;
    const text = libraryQuery.trim().toLowerCase();
    let matches = 0;
    for (const tile of tiles) {
      tile.hidden = Boolean((libraryFormat && tile.dataset.format !== libraryFormat) ||
        (text && !tile.dataset.search.includes(text)));
      if (!tile.hidden) matches++;
    }
    status.textContent = `${matches} of ${tiles.length} videos`;
    empty.hidden = matches > 0;
  };
  query.addEventListener('input', filter);
  format.addEventListener('change', filter);
  filter();
}

function commandList() {
  return [
    { label: 'Open online player by IMDb or TMDB ID', icon:'play', act:'online-player' },
    { label: 'Open a video file', icon: 'play', act: 'pick-video' },
    { label: 'Add a library folder', icon: 'folder', act: 'add-folder' },
    ...(state.folders.length ? [{ label: 'Rescan library folders', icon: 'refresh', act: 'rescan' }] : []),
    { label: 'Create a collection', icon: 'layers', act: 'list-new' },
    ...NAV.flatMap(({ items }) => items.map(({ label, icon, view }) => ({ label, icon, view, act: 'view' }))),
    { label: 'Pick from my watchlist', icon: 'spark', act: 'shuffle-watchlist' },
    { label: 'Show what’s new', icon: 'spark', act: 'release-notes' },
    { label: 'Toggle light or dark theme', icon: 'sun', act: 'theme-toggle' }
  ];
}

function renderCommands() {
  const query = $('#command-search').value.trim().toLowerCase();
  visibleCommands = commandList().filter(({ label }) => label.toLowerCase().includes(query));
  commandIndex = 0;
  $('#command-results').innerHTML = visibleCommands.map((command, index) =>
    `<button type="button" class="command-result" data-act="run-command" data-index="${index}">
      ${icon(command.icon, 17)} <span>${esc(command.label)}</span>${icon('chevronRight', 13)}
    </button>`).join('') || '<p class="command-empty">No matching commands.</p>';
  highlightCommand();
}

function highlightCommand(scroll = false) {
  const buttons = [...document.querySelectorAll('.command-result')];
  buttons.forEach((button, index) => button.classList.toggle('selected', index === commandIndex));
  if (scroll) buttons[commandIndex]?.scrollIntoView({ block: 'nearest' });
}

function openCommands() {
  const dialog = $('#commands');
  if (dialog.open) return;
  $('#command-search').value = '';
  renderCommands();
  dialog.showModal();
  $('#command-search').focus();
}

function runCommand(index) {
  const command = visibleCommands[index];
  if (!command) return;
  $('#commands').close();
  handleAction({ dataset: command });
}

// Keys the online player may mirror into Nebula (per profile).
const ONLINE_KEY = /^(vidsrc\.(sub\.(dsLang|url|label|lang)|rate|autoplay|autonext|provider|host|customHost|recent|pv|quality)|progress_(tt)?\d+(_\d+_\d+)?|last_(tt)?\d+)$/;

function bindWorkspace() {
  window.addEventListener('message', event => {
    const frame = document.querySelector('#online iframe');
    if (!frame || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin) return;
    const prefix = 'online.' + state.activeProfileId + '.';
    if (event.data?.type === 'online-read') {
      const settings = {};
      for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) settings[key.slice(prefix.length)] = localStorage.getItem(key);
      frame.contentWindow.postMessage({type:'online-state',settings},event.origin);
    } else if (event.data?.type === 'online-save' && ONLINE_KEY.test(event.data.key)) {
      const value = String(event.data.value ?? '');
      if (value) localStorage.setItem(prefix + event.data.key, value.slice(0, 20000));
      else localStorage.removeItem(prefix + event.data.key);
    }
  });
  $('#command-search').addEventListener('input', renderCommands);
  document.addEventListener('change', (event) => {
    const key = event.target.dataset.preference;
    if (!key) return;
    state.prefs[key] = key === 'playbackSpeed' ? Number(event.target.value) : event.target.value;
    applyTheme(state.prefs.theme, state.prefs.accent);
    persist();
  });
  $('#commands').addEventListener('keydown', (event) => {
    if (!visibleCommands.length) return;
    if (event.key === 'Enter' && event.target.id === 'command-search') {
      event.preventDefault();
      runCommand(commandIndex);
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      $('#command-search').focus();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      commandIndex = (commandIndex + step + visibleCommands.length) % visibleCommands.length;
      highlightCommand(true);
    }
  });
  for (const dialog of document.querySelectorAll('.workspace-dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
  for (const media of [systemTheme, systemMotion]) {
    media.addEventListener('change', () => applyTheme(state.prefs.theme, state.prefs.accent));
  }

  let receivedUpdateEvent = false;
  api.updates.onChange((status) => {
    receivedUpdateEvent = true;
    setUpdateStatus(status);
  });
  api.updates.get().then((result) => {
    release = result;
    if (receivedUpdateEvent) renderReleaseBanner();
    else setUpdateStatus(result.status);
  }).catch(() => {
    if (!receivedUpdateEvent) setUpdateStatus({ phase: 'error' });
  });
}

function setUpdateStatus(status) {
  updateStatus = status;
  const toggle = document.querySelector('[data-key="autoUpdates"]');
  if (toggle) toggle.disabled = status.phase === 'unsupported';
  renderReleaseBanner();
  const settings = $('#update-settings');
  if (settings) settings.innerHTML = updateSettingsHtml();
}

function releaseSeen() {
  return !release || state.prefs.lastSeenRelease === release.version;
}

function renderReleaseBanner() {
  const banner = $('#release-banner');
  const { phase, version, percent } = updateStatus;
  const active = ['available', 'downloading', 'ready', 'installing'].includes(phase);
  const installed = !active && !releaseSeen();
  banner.hidden = !active && !installed;
  if (banner.hidden) {
    delete banner.dataset.state;
    return;
  }

  const title = installed ? `What’s new in Nebula ${release.version}` : `Nebula ${version}`;
  const message = installed ? (release.notes[0] || 'Your update is installed.') :
    { available: 'A new version is available to download', downloading: `Downloading update · ${percent}%`, ready: 'Update ready · installs on restart', installing: 'Restarting to install' }[phase];
  const key = installed ? `installed:${release.version}` : `${phase}:${version}`;
  if (banner.dataset.state === key) {
    if (phase === 'downloading') {
      $('.release-copy span', banner).textContent = message;
      $('progress', banner).value = percent;
    }
    return;
  }
  banner.dataset.state = key;
  banner.innerHTML = `
    <span class="release-icon">${icon('spark', 19)}</span>
    <div class="release-copy"><strong>${esc(title)}</strong><span>${esc(message)}</span></div>
    ${phase === 'downloading' ? `<progress max="100" value="${Number(percent) || 0}" aria-label="Update download progress"></progress>` : ''}
    ${installed ? '<button class="btn ghost" data-act="release-notes">Release notes</button>' : ''}
    ${phase === 'ready' ? '<button class="btn primary" data-act="install-update">Restart and update</button>' : ''}
    ${phase === 'available' ? '<button class="btn primary" data-act="download-update">Download</button>' : ''}
    ${installed ? `<button class="icon-btn" data-act="dismiss-release" aria-label="Dismiss update banner">${icon('close')}</button>` : ''}`;
}

function updateSettingsHtml() {
  const { phase } = updateStatus;
  const message = {
    idle: 'Ready to check for updates.', unsupported: {
      development: 'This development build has no update feed.',
      portable: 'Automatic updates are available in the Windows installer edition.',
      feed: 'This installer was built without an update feed.'
    }[updateStatus.reason],
    checking: 'Checking for updates…', current: 'You’re up to date.',
    downloading: `Downloading Nebula ${updateStatus.version} · ${updateStatus.percent}%`,
    ready: `Nebula ${updateStatus.version} is ready. It installs when you restart or quit.`, installing: 'Restarting to install…',
    available: `Nebula ${updateStatus.version} is available. Download the new portable build.`,
    error: `The update could not be completed${updateStatus.message ? ` (${updateStatus.message})` : ''}. Try checking again.`
  }[phase];
  const disabled = ['unsupported', 'checking', 'downloading', 'installing'].includes(phase);
  return `<div class="set-row">
    <div class="set-copy"><strong>Software update</strong><span role="status">${esc(message)}</span></div>
    ${phase === 'ready' ? '<button class="btn primary" data-act="install-update">Restart and update</button>' :
      phase === 'available' ? '<button class="btn primary" data-act="download-update">Download</button>' :
      `<button class="btn ghost" data-act="check-update" ${disabled ? 'disabled' : ''}>Check now</button>`}
  </div>`;
}

function dismissRelease() {
  if (!release) return;
  state.prefs.lastSeenRelease = release.version;
  persist();
  renderReleaseBanner();
}

function openReleaseNotes() {
  if (!release) return;
  const dialog = $('#release-notes');
  dialog.innerHTML = `
    <header class="dialog-head">
      <span class="release-icon">${icon('spark', 19)}</span>
      <h2 id="release-title">What’s new in Nebula ${esc(release.version)}</h2>
      <button class="icon-btn" data-act="close-release-notes" aria-label="Close release notes">${icon('close')}</button>
    </header>
    ${release.notes.length ? `<ul class="release-notes-list">${release.notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>` :
      '<p class="command-empty">No release notes are included with this version.</p>'}`;
  dialog.showModal();
  dismissRelease();
}

function historyItems() {
  return Object.entries(state.progress || {})
    .filter(([, entry]) => entry?.seconds > 0)
    .sort(([, first], [, second]) => (second.updatedAt || 0) - (first.updatedAt || 0))
    .map(([id]) => findItem(id))
    .filter((item) => item && kidSafe(item));
}

function playLocalFile(filePath) {
  if (!filePath) return;
  const name = filePath.split(/[\\/]/).pop();
  const id = `file:${filePath}`;
  const item = libraryItems().find((entry) => entry.id === id) || {
    id, source: 'local', media: 'local', title: prettyName(name), path: filePath,
    year: null, rating: null, poster: null, backdrop: null, overview: '', genres: [], cast: []
  };
  state.snapshots[id] = snapshot(item);
  persist();
  openPlayer(item, filePath);
}
