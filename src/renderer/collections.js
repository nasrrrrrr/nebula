'use strict';

let selectedListId = '';

function personalLists() {
  const profile = activeProfile();
  return profile ? (profile.data.lists ||= []) : [];
}

function listItems(list) {
  return list.items.map(findItem).filter((item) => item && kidSafe(item));
}

function viewPersonalCollections() {
  const lists = personalLists();
  const selected = lists.find(({ id }) => id === selectedListId);
  const items = selected ? listItems(selected) : [];
  return `<div class="page">
    <div class="page-head">
      ${selected ? '<button class="page-back" data-act="list-back">← Collections</button>' : ''}
      <div class="page-heading">
        <h1 class="page-title">${esc(selected?.name || 'Collections')}</h1>
        <p class="page-sub">${selected ? `${items.length} titles` : 'Curate your own lists of films, series and local videos.'}</p>
      </div>
      <div class="page-tools">
        ${selected ? `<button class="btn ghost" data-act="list-rename" data-list="${esc(selected.id)}">${icon('edit', 14)} Edit collection</button>` :
          `<button class="btn primary" data-act="list-new">${icon('plus', 15)} New collection</button>`}
      </div>
    </div>
    ${selected ? gridHtml(items, '<p class="workspace-empty">Open any title and choose Collections to add it here.</p>') :
      lists.length ? `<div class="collection-grid">${lists.map((list) => {
        const titles = listItems(list);
        const preview = titles.find((item) => item.poster || item.backdrop);
        return `<button class="collection-card" data-act="list-open" data-list="${esc(list.id)}">
          ${preview ? `<img src="${esc(preview.backdrop || preview.poster)}" alt="" loading="lazy" />` : ''}
          <span class="collection-symbol">${icon('layers', 22)}</span>
          <strong>${esc(list.name)}</strong><small>${titles.length} titles</small>
        </button>`;
      }).join('')}</div>` : '<p class="workspace-empty">Create a collection for your next movie night, a favorite genre or anything you want to keep together.</p>'}
  </div>`;
}

function openListEditor({ listId = '', itemId = '' } = {}) {
  const dialog = $('#collection-editor');
  const lists = personalLists();
  const list = lists.find(({ id }) => id === listId);
  const item = itemId ? findItem(itemId) : null;
  if ((listId && !list) || (itemId && (!item || !kidSafe(item)))) return;

  dialog.innerHTML = `
    <header class="dialog-head">
      <span class="release-icon">${icon('layers', 19)}</span>
      <h2 id="collection-editor-title">${item ? `Collections for ${esc(item.title)}` : list ? 'Edit collection' : 'New collection'}</h2>
      <button class="icon-btn" data-act="list-close" aria-label="Close">${icon('close')}</button>
    </header>
    <div class="list-dialog-body">
      ${item ? lists.map(({ id, name, items }) => {
        const included = items.includes(item.id);
        return `<button class="list-membership" data-act="list-toggle" data-list="${esc(id)}" data-id="${esc(item.id)}"
          aria-pressed="${included}">${icon(included ? 'check' : 'plus', 16)} <span>${esc(name)}</span></button>`;
      }).join('') : ''}
      <form class="list-form">
        <label for="collection-name">${item ? 'Create a collection for this title' : 'Collection name'}</label>
        <div><input id="collection-name" maxlength="40" required value="${esc(list?.name || '')}" />
        <button class="btn primary" type="submit">${list ? 'Save' : 'Create'}</button></div>
      </form>
      ${list ? '<button class="btn danger" data-act="list-remove-prompt">Delete collection…</button>' : ''}
    </div>`;
  dialog.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#collection-name');
    const name = input.value.trim();
    if (!name) return input.focus();
    if (list) list.name = name;
    else {
      const newList = { id: crypto.randomUUID(), name, items: item ? [item.id] : [] };
      lists.push(newList);
      if (item) state.snapshots[item.id] = snapshot(item);
      else selectedListId = newList.id;
    }
    persist();
    render();
    dialog.close();
    toast(list ? 'Collection renamed' : 'Collection created');
  });
  if (!dialog.open) dialog.showModal();
  if (!item) $('#collection-name').focus();
}

function handleListAction(el) {
  const { act, list: listId, id } = el.dataset;
  const dialog = $('#collection-editor');
  if (act === 'list-close') return dialog.close();
  if (act === 'list-new') return openListEditor();
  if (act === 'list-rename') return openListEditor({ listId });
  if (act === 'list-title') return openListEditor({ itemId: id });
  if (act === 'list-remove-prompt') {
    el.textContent = 'Confirm delete collection';
    el.dataset.act = 'list-remove';
    return;
  }
  if (act === 'list-remove') {
    const lists = personalLists();
    const index = lists.findIndex(({ id: savedId }) => savedId === selectedListId);
    if (index >= 0) lists.splice(index, 1);
    dialog.close();
    selectedListId = '';
    persist();
  }
  if (act === 'list-toggle') {
    const list = personalLists().find(({ id: savedId }) => savedId === listId);
    const item = findItem(id);
    if (!list || !item || !kidSafe(item)) return;
    const included = !list.items.includes(id);
    list.items = included ? [...list.items, id] : list.items.filter((savedId) => savedId !== id);
    if (included) state.snapshots[id] = snapshot(item);
    el.setAttribute('aria-pressed', String(included));
    el.querySelector('svg').outerHTML = icon(included ? 'check' : 'plus', 16);
    persist();
  }
  if (act === 'list-open' || act === 'list-back') {
    selectedListId = act === 'list-open' ? listId : '';
    $('#view').scrollTop = 0;
  }
  render();
}
