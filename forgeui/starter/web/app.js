/* This app's own script. The shared parts are in web/ui-theme/ and are never edited; what each one does
   is on its page in web/ui-theme/parts/. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id);
  const JSON_BODY = { 'Content-Type': 'application/json' };
  let session = {}, idle = null;

  /* ---- The server ---- */

  async function api(path, method, body) {
    const answer = await fetch(path, { method: method || 'GET', headers: body === undefined ? {} : JSON_BODY, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await answer.json();
    if (answer.status === 401) { Object.assign(session, { pin: data.pin, length: data.length }); locked(); }
    if (!answer.ok) throw Object.assign(new Error(data.error || 'The app answered ' + answer.status), { status: answer.status });
    return data;
  }
  const link = UI.connection({ connect: begin });

  /* ---- The list: what the server has, and the changes on their way to it ----
     A change is a function from a list to a list. It is shown at once and sent after the ones before it. Where
     another tab or device was quicker, it is made again on the newest list, so that nobody's work is lost. */

  let kept = [], rev = 0, waiting = [], turn = Promise.resolve();
  const items = () => waiting.reduce((list, change) => change(list), kept);
  function save(change) {
    waiting.push(change); draw();
    turn = turn.then(() => send(change));
    return turn;                                    // true once the server has it
  }
  async function send(change) {
    let fault = null;
    for (let again = 0; waiting.includes(change); again++) {
      try {
        const now = await api('/api/items', 'PUT', { items: change(kept), rev });
        if (!waiting.includes(change)) return false;        // locked meanwhile
        kept = now.items; rev = now.rev;
        break;
      } catch (e) {
        if (e.status === 401) return false;
        fault = e.status === 409 && again < 5 ? await load().then(() => null, (other) => other) : e;
        if (fault) break;
      }
    }
    if (!waiting.includes(change)) return false;
    waiting = waiting.filter((c) => c !== change); draw();
    if (!fault) return true;
    if (!fault.status) link.lost();
    UI.toast('Not saved', { kind: 'danger' });
    return false;
  }
  async function load() { const now = await api('/api/items'); kept = now.items; rev = now.rev; draw(); }

  /* ---- The lock: the server decides, this page only asks ---- */

  // The answer to "lock" takes the session away. The next PIN waits for it, or it would take the new one.
  let leaving = Promise.resolve();
  const enter = UI.lock.server('/api/unlock');
  const verify = async (pin, more) => { await leaving; return enter(pin, more); };
  // A lock the server has not heard of is told to it before anything opens again, also after a reload.
  const owed = (set) => { try { if (set === undefined) return !!localStorage.getItem('lock-owed'); if (set) localStorage.setItem('lock-owed', '1'); else localStorage.removeItem('lock-owed'); } catch (e) { /* no storage */ } return !!set; };
  const leave = () => fetch('/api/lock', { method: 'POST', headers: JSON_BODY, body: '{}', signal: AbortSignal.timeout(5000) }).then((a) => { if (a.ok || a.status === 401) owed(false); });

  function locked() {
    if (idle) idle.stop();
    // Nothing of the person's stays on the page behind the pad.
    kept = []; waiting = []; draw(); $('app').hidden = true;
    UI.lock({ title: document.title, icon: 'lock', length: session.length, remember: true, verify, onUnlock: start });
  }
  function lock() {
    owed(true); locked();                           // the cover comes first, whatever the server does
    leaving = leave().catch(() => link.lost());
  }
  async function begin() {
    if (owed()) await leave();
    session = await api('/api/session');
    if (session.open) await start(); else locked();
    return true;
  }
  async function start() {
    try { await load(); } catch (e) { if (e.status !== 401) link.lost(); return; }
    $('app').hidden = false;
    $('no-pin').hidden = session.pin;
    if (idle) idle.stop();
    if (session.pin) idle = UI.autoLock({ minutes: 15, onLock: lock });
  }

  /* ---- The page ---- */

  let shown = '';
  function draw() {
    const list = items(), text = JSON.stringify(list), at = document.activeElement, row = at && at.closest && at.closest('#items > li');
    if (text === shown) return;          // a save that changed nothing on the page leaves the hand alone
    shown = text;
    const place = row && [...row.parentNode.children].indexOf(row), which = row && [...row.querySelectorAll('button, input')].indexOf(at);
    $('items').replaceChildren(...list.map((item) => {
      const box = UI.node('input', { class: 'ui-checkbox', type: 'checkbox', id: 'i-' + item.id, on: { change: () => save((all) => all.map((i) => (i.id === item.id ? Object.assign({}, i, { done: box.checked }) : i))) } });
      box.checked = item.done;
      const move = UI.node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-sort__handle', type: 'button', 'aria-label': 'Move ' + item.text }, UI.icon('grip-vertical'));
      const away = UI.node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': 'Remove ' + item.text, on: { click: () => remove(item) } }, UI.icon('trash'));
      return UI.node('li', { 'data-id': item.id, 'data-done': item.done ? '' : null }, move, box, UI.node('label', { for: 'i-' + item.id, text: item.text }), away);
    }));
    $('empty').hidden = list.length > 0;
    if (row) {                                      // the keyboard stays where it was, or on the row that took its place
      const rows = [...$('items').children], to = rows.find((r) => r.dataset.id === row.dataset.id) || rows[Math.min(place, rows.length - 1)];
      (to ? to.querySelectorAll('button, input')[Math.max(which, 0)] : $('add').elements.text).focus({ preventScroll: true });
    }
  }
  async function remove(item) {
    const place = items().findIndex((i) => i.id === item.id);
    if (!await save((all) => all.filter((i) => i.id !== item.id))) return;
    // Undo puts back this one thing, and leaves what happened since.
    UI.toast('Removed', { action: { label: 'Undo', onClick: () => save((all) => (all.some((i) => i.id === item.id) ? all : [...all.slice(0, place), item, ...all.slice(place)])) } });
  }
  $('add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const field = e.target.elements.text, text = field.value.trim();
    if (!text) return;
    const item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, done: false };
    field.value = ''; field.focus();
    // Not saved: the words come back, unless something else is being written by now.
    if (!await save((all) => all.concat([item])) && !field.value) field.value = text;
  });
  const order = UI.sortable($('items'), { handle: '.ui-sort__handle' });
  $('items').addEventListener('ui-sort', () => {
    const ids = order.order(), at = (i) => (ids.includes(i.id) ? ids.indexOf(i.id) : ids.length);
    save((all) => [...all].sort((a, b) => at(a) - at(b)));
  });
  UI.contextMenu($('items'), (_e, el) => {
    const row = el.closest('[data-id]'), item = row && items().find((i) => i.id === row.dataset.id);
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
