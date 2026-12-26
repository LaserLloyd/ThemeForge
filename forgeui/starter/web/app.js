/* This app's own script. The shared parts are in web/ui-theme/ and are never edited; what each one does
   is on its page in web/ui-theme/parts/. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id);
  const verify = UI.lock.server('/api/unlock');
  let items = [], session = {}, idle = null;

  /* ---- The server ---- */

  async function api(path, method, body) {
    const answer = await fetch(path, { method: method || 'GET', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (answer.status === 401) { locked(); throw new Error('locked'); }
    const data = await answer.json();
    if (!answer.ok) throw new Error(data.error || 'The app answered ' + answer.status);
    return data;
  }
  const link = UI.connection({ connect: begin });
  async function save(next, undo) {
    const before = items;
    items = next; draw();
    try { items = (await api('/api/items', 'PUT', { items })).items; if (undo) UI.toast(undo, { action: { label: 'Undo', onClick: () => save(before) } }); }
    catch (e) {
      if (e.message === 'locked') return;
      items = before; draw();
      if (e instanceof TypeError) link.lost();
      UI.toast('Not saved', { kind: 'danger' });
    }
  }

  /* ---- The lock: the server decides, this page only asks ---- */

  function locked() {
    if (idle) idle.stop();
    // Nothing of the person's stays on the page behind the pad.
    items = []; draw(); $('app').hidden = true;
    UI.lock({ title: document.title, icon: 'lock', length: session.length, remember: true, verify, onUnlock: start });
  }
  async function lock() {
    try { await api('/api/lock', 'POST', {}); } catch (e) { /* locked already, or no server: the pad comes either way */ }
    locked();
  }
  async function begin() {
    session = await api('/api/session');
    if (session.open) await start(); else locked();
    return true;
  }
  async function load() { items = (await api('/api/items')).items; draw(); }
  async function start() {
    try { await load(); } catch (e) { if (e.message !== 'locked') link.lost(); return; }
    $('app').hidden = false;
    $('no-pin').hidden = session.pin;
    if (idle) idle.stop();
    if (session.pin) idle = UI.autoLock({ minutes: 15, onLock: lock });
  }

  /* ---- The page ---- */

  function draw() {
    $('items').replaceChildren(...items.map((item) => {
      const box = UI.node('input', { class: 'ui-checkbox', type: 'checkbox', id: 'i-' + item.id, checked: item.done, on: { change: () => save(items.map((i) => (i.id === item.id ? Object.assign({}, i, { done: !i.done }) : i))) } });
      box.checked = item.done;
      const move = UI.node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-sort__handle', type: 'button', 'aria-label': 'Move ' + item.text }, UI.icon('grip-vertical'));
      const away = UI.node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': 'Remove ' + item.text, on: { click: () => remove(item) } }, UI.icon('trash'));
      return UI.node('li', { 'data-id': item.id, 'data-done': item.done ? '' : null }, move, box, UI.node('label', { for: 'i-' + item.id, text: item.text }), away);
    }));
    $('empty').hidden = items.length > 0;
  }
  const remove = (item) => save(items.filter((i) => i.id !== item.id), 'Removed');
  $('add').addEventListener('submit', (e) => {
    e.preventDefault();
    const field = e.target.elements.text, text = field.value.trim();
    if (!text) return;
    save(items.concat([{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, done: false }]));
    field.value = ''; field.focus();
  });
  const order = UI.sortable($('items'), { handle: '.ui-sort__handle' });
  $('items').addEventListener('ui-sort', () => { const ids = order.order(); save([...items].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))); });
  UI.contextMenu($('items'), (_e, el) => {
    const row = el.closest('[data-id]'), item = row && items.find((i) => i.id === row.dataset.id);
    return item && [{ label: 'Copy', icon: 'copy', run: () => UI.copy(item.text) }, '-', { label: 'Remove', icon: 'trash', danger: true, run: () => remove(item) }];
  });

  /* ---- Commands: Ctrl+K finds them, ? lists their keys ---- */

  const themes = () => window.UITheme.list().map((t) => ({ label: t.name || t.slug, checked: t.slug === window.UITheme.current(), run: () => window.UITheme.set(t.slug) }));
  const C = UI.commands;
  C.standard();
  C.add({ id: 'add', label: 'Add something to do', icon: 'plus', keys: 'a', when: () => !$('app').hidden, run: () => $('add').elements.text.focus() });
  C.add({ id: 'lock', label: 'Lock', icon: 'lock', keys: 'mod+shift+l', when: () => session.pin && !$('app').hidden, run: lock });
  $('more').append(UI.icon('ellipsis'));
  $('more').addEventListener('click', () => UI.menu([
    { label: 'Theme', icon: 'palette', items: themes() },
    { label: 'Commands', icon: 'search', keys: 'mod+k', run: () => C.open() },
    session.pin && '-', session.pin && { label: 'Lock', icon: 'lock', run: lock }
  ].filter(Boolean), { at: $('more') }));

  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js');
  begin().catch(() => link.lost());
})();
