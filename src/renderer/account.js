'use strict';

/* Account: profile card, PIN lock per profile, backup export / import and
 * history reset. Everything stays on this computer. Loaded after polish.js. */

const account = { pinMode: null, pinTarget: null, pinFirst: '', pinEntry: '' };

async function pinHash(profileId, pin) {
  const bytes = new TextEncoder().encode(`nebula:${profileId}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function accountDialog() {
  const profile = activeProfile();
  if (!profile) return;
  const locked = Boolean(profile.pinHash);
  const watched = Object.keys(state.progress || {}).length;
  polishDialog('account-dialog', 'Account', `
    <div class="account-card">
      ${avatarHtml(profile, 'avatar-lg')}
      <div><h3>${esc(profile.name)}</h3><p>${profile.kids ? 'Kids profile' : 'Standard profile'} · ${(state.profiles || []).length} on this computer</p></div>
      <div class="account-actions">
        <button class="btn ghost" data-act="account-edit">Edit</button>
        <button class="btn ghost" data-act="account-switch">Switch</button>
      </div>
    </div>
    <div class="account-grid">
      <div class="account-tile"><strong>Profile lock</strong>
        <span>${locked ? 'A 4-digit PIN protects this profile.' : 'Require a 4-digit PIN to open this profile.'}</span>
        <div class="row-actions">
          <button class="btn ${locked ? 'ghost' : 'primary'}" data-act="pin-set">${locked ? 'Change PIN' : 'Set PIN'}</button>
          ${locked ? '<button class="btn ghost" data-act="pin-remove">Remove</button><button class="btn ghost" data-act="pin-lock">Lock now</button>' : ''}
        </div></div>
      <div class="account-tile"><strong>Backup</strong>
        <span>Save profiles, lists, progress and settings to a file, or restore one.</span>
        <div class="row-actions">
          <button class="btn ghost" data-act="backup-export">Export</button>
          <button class="btn ghost" data-act="backup-import">Import</button>
        </div></div>
      <div class="account-tile"><strong>Watch history</strong>
        <span>${watched} title${watched === 1 ? '' : 's'} with saved progress on this profile.</span>
        <button class="btn ghost" data-act="history-clear" ${watched ? '' : 'disabled'}>Clear history</button></div>
      <div class="account-tile"><strong>Stats</strong>
        <span>Time watched, titles started and more.</span>
        <button class="btn ghost" data-act="watch-stats">Open stats</button></div>
    </div>
    <p class="polish-copy">Accounts are local to this computer. Nothing is uploaded.</p>`);
}

/* ------------------------------------------------------------------ PIN */

function openPin(mode, target = activeProfile()) {
  account.pinMode = mode; // 'set' | 'confirm' | 'unlock' | 'remove'
  account.pinTarget = target;
  account.pinEntry = '';
  const titles = { set: 'Choose a 4-digit PIN', confirm: 'Enter the PIN again', unlock: `Enter PIN for ${target.name}`, remove: 'Enter your PIN to remove it' };
  const dialog = polishDialog('pin-dialog', titles[mode], `
    <div class="pin-pad">
      ${avatarHtml(target, 'avatar-lg')}
      <div class="pin-dots">${'<i></i>'.repeat(4)}</div>
      <div class="pin-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="pin-key" data-key="${n}">${n}</button>`).join('')}
        <button data-act="pin-key" data-key="back" aria-label="Delete">⌫</button><button data-act="pin-key" data-key="0">0</button>
        <button data-act="pin-cancel" aria-label="Cancel">✕</button></div>
      ${mode === 'unlock' && (state.profiles || []).length > 1 ? '<button class="btn text" data-act="pin-other">Use another profile</button>' : ''}
    </div>`);
  dialog.dataset.locked = mode === 'unlock' && target.id === state.activeProfileId ? 'true' : '';
  dialog.oncancel = (event) => {
    if (dialog.dataset.locked) event.preventDefault();
  };
  paintPin();
}

function paintPin() {
  document.querySelectorAll('#pin-dialog .pin-dots i').forEach((dot, i) => dot.classList.toggle('on', i < account.pinEntry.length));
}

function pinFail(message) {
  const dots = document.querySelector('#pin-dialog .pin-dots');
  dots?.classList.remove('shake');
  void dots?.offsetWidth;
  dots?.classList.add('shake');
  account.pinEntry = '';
  setTimeout(paintPin, 200);
  if (message) toast(message, 'bad');
}

async function pinKey(key) {
  if (key === 'back') account.pinEntry = account.pinEntry.slice(0, -1);
  else if (/^\d$/.test(key) && account.pinEntry.length < 4) account.pinEntry += key;
  paintPin();
  if (account.pinEntry.length < 4) return;
  const pin = account.pinEntry;
  const target = account.pinTarget;
  const dialog = document.getElementById('pin-dialog');
  if (account.pinMode === 'set') {
    account.pinFirst = pin;
    return openPin('confirm', target);
  }
  if (account.pinMode === 'confirm') {
    if (pin !== account.pinFirst) return pinFail('The PINs did not match. Try again.');
    target.pinHash = await pinHash(target.id, pin);
    account.pinFirst = '';
    persist();
    dialog.dataset.locked = '';
    dialog.close();
    toast('Profile lock on');
    return;
  }
  const ok = (await pinHash(target.id, pin)) === target.pinHash;
  if (!ok) return pinFail('Wrong PIN');
  dialog.dataset.locked = '';
  dialog.close();
  if (account.pinMode === 'remove') {
    target.pinHash = '';
    persist();
    toast('Profile lock removed');
  } else if (target.id !== state.activeProfileId) {
    baseSwitchProfile(target.id);
  } else {
    document.body.classList.remove('locked');
  }
}

function lockNow() {
  const profile = activeProfile();
  if (!profile?.pinHash) return;
  document.getElementById('account-dialog')?.close();
  document.body.classList.add('locked');
  player.video?.pause();
  closeOnline();
  openPin('unlock', profile);
}

/* Profiles with a PIN ask for it before switching to them. */
const baseSwitchProfile = switchProfile;
switchProfile = function switchProfileWithPin(id) {
  const target = profileById(id);
  if (target?.pinHash && id !== state.activeProfileId) {
    closeProfileMenu();
    closeProfiles();
    return openPin('unlock', target);
  }
  return baseSwitchProfile(id);
};

/* ---------------------------------------------------------------- backup */

function exportBackup() {
  syncActiveProfile();
  const data = { app: 'nebula', version: info?.version || null, exportedAt: new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `nebula-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  toast('Backup saved. It includes your TMDB key, so keep it private.');
}

function importBackup() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('too large');
      const parsed = JSON.parse(await file.text());
      const next = parsed?.app === 'nebula' ? parsed.state : parsed;
      if (!next || typeof next !== 'object' || !Array.isArray(next.profiles) || !next.prefs) throw new Error('shape');
      if (!confirm(`Replace everything on this computer with the backup (${next.profiles.length} profile${next.profiles.length === 1 ? '' : 's'})?`)) return;
      await api.saveState(next);
      location.reload();
    } catch {
      toast('That file is not a Nebula backup', 'bad');
    }
  };
  input.click();
}

function clearHistory() {
  if (!confirm(`Clear saved progress for ${activeProfile()?.name || 'this profile'}?`)) return;
  state.progress = {};
  syncActiveProfile();
  persist();
  render();
  document.getElementById('account-dialog')?.close();
  toast('Watch history cleared');
}

/* ------------------------------------------------------------ wiring */

const handleActionBeforeAccount = handleAction;
handleAction = function handleActionWithAccount(el) {
  const d = el.dataset || {};
  switch (d.act) {
    case 'account':
      closeProfileMenu();
      return accountDialog();
    case 'account-edit':
      document.getElementById('account-dialog')?.close();
      return openProfileEditor(state.activeProfileId);
    case 'account-switch':
      document.getElementById('account-dialog')?.close();
      return openProfilesPicker();
    case 'pin-set':
      document.getElementById('account-dialog')?.close();
      return openPin('set');
    case 'pin-remove':
      document.getElementById('account-dialog')?.close();
      return openPin('remove');
    case 'pin-lock':
      return lockNow();
    case 'pin-key':
      return pinKey(d.key);
    case 'pin-cancel': {
      const dialog = document.getElementById('pin-dialog');
      if (dialog?.dataset.locked) return pinFail();
      return dialog?.close();
    }
    case 'pin-other':
      document.getElementById('pin-dialog').dataset.locked = '';
      document.getElementById('pin-dialog').close();
      return openProfilesPicker();
    case 'backup-export':
      return exportBackup();
    case 'backup-import':
      return importBackup();
    case 'history-clear':
      return clearHistory();
    default:
      return handleActionBeforeAccount(el);
  }
};

const commandListBeforeAccount = commandList;
commandList = function commandListWithAccount() {
  const extra = [{ label: 'Account', icon: 'user', act: 'account' }];
  if (activeProfile()?.pinHash) extra.push({ label: 'Lock profile', icon: 'key', act: 'pin-lock' });
  return [...extra, ...commandListBeforeAccount()];
};

const openProfileMenuBeforeAccount = openProfileMenu;
openProfileMenu = function openProfileMenuWithAccount() {
  openProfileMenuBeforeAccount();
  const foot = document.querySelector('#pmenu .pmenu-foot');
  if (foot && !foot.querySelector('[data-act="account"]')) {
    foot.insertAdjacentHTML('afterbegin', `<button data-act="account">${icon('user', 14)} Account</button>`);
  }
};

document.addEventListener('keydown', (event) => {
  const dialog = document.getElementById('pin-dialog');
  if (!dialog?.open) return;
  if (/^\d$/.test(event.key)) pinKey(event.key);
  else if (event.key === 'Backspace') pinKey('back');
  else return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

// A locked active profile asks for its PIN at launch.
(function lockAtLaunch() {
  const started = Date.now();
  const check = () => {
    if (!state?.profiles) {
      if (Date.now() - started < 8000) setTimeout(check, 80);
      return;
    }
    const profile = activeProfile();
    if (profile?.pinHash && !ui.wizard?.open) {
      closeProfiles();
      document.body.classList.add('locked');
      openPin('unlock', profile);
    }
  };
  check();
})();
