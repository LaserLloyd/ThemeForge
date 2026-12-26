/* kit.js: made-up content for kit.html. Each block is what an app would write. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id);
  const say = (text) => UI.toast(text);

  UI.frames($('frames'), {
    image: 'panels.svg', size: [900, 600], alt: 'A page with four panels', remember: 'kit-frames',
    frames: [{ key: 'one', polygon: [[20, 20], [420, 20], [420, 280], [20, 280]] }, { key: 'two', polygon: [[440, 20], [880, 20], [880, 200], [440, 280]] }, { key: 'three', polygon: [[20, 300], [300, 300], [300, 580], [20, 580]] }],
    suggestions: [[[320, 300], [880, 220], [880, 580], [320, 580]]]
  });

  const words = (item) => UI.node('p', { text: item.data.text });
  UI.board($('board'), {
    types: {
      note: { label: 'Note', icon: 'file-text', width: 220, height: 130, data: () => ({ text: 'Something to remember' }), render: words },
      task: { label: 'Task', icon: 'list', width: 220, height: 96, data: () => ({ text: 'Something to do' }), render: words }
    },
    items: [
      { id: 'n1', type: 'note', x: 16, y: 16, w: 240, h: 136, title: 'Shed', data: { text: 'Paint the door before the rain.' } },
      { id: 't1', type: 'task', x: 280, y: 16, w: 220, h: 96, title: 'Timber', data: { text: 'Order six boards.' } },
      { id: 'n2', type: 'note', x: 280, y: 136, w: 300, h: 130, title: 'Roof', data: { text: 'Ask for two prices.' } }
    ]
  });

  UI.picker($('picker'), {
    label: 'Characters', name: 'kit', value: 'mara', order: true, search: true, add: () => say('A new one'),
    items: [{ id: 'mara', name: 'Mara Lind', status: 'live', statusText: 'talking' }, { id: 'odo', name: 'Odo', emoji: '\u{1F98A}', badge: 2 }, { id: 'ines', name: 'Ines Park', status: 'idle', statusText: 'away' }, { id: 'tam', name: 'Tam', status: 'warning', statusText: 'needs a voice' }, { id: 'kei', name: 'Kei Mori' }],
    menu: (item) => [{ label: 'Edit', icon: 'pencil', run: () => say('Edit ' + item.name) }, '-', { label: 'Remove', icon: 'trash', danger: true, run: () => say('Remove ' + item.name) }]
  });

  let hidden = false;
  $('menu').addEventListener('click', () => UI.menu([
    { label: 'Rename', icon: 'pencil', keys: 'f2', run: () => say('Rename') },
    { label: 'Move to', icon: 'folder', items: ['Work', 'Home', 'Archive'].map((label) => ({ label, run: () => say('Moved to ' + label) })) },
    { label: 'Show hidden', checked: hidden, stay: true, run: (on) => { hidden = on; } },
    '-', { label: 'Delete', icon: 'trash', danger: true, run: () => say('Deleted') }
  ], { at: $('menu') }));
  $('pick').addEventListener('click', async () => {
    const model = await UI.pick({ label: 'Model', items: [{ id: 's9', label: 'Small 9', hint: '5.1 GB', group: 'On this computer' }, { id: 'l2', label: 'Large 2', hint: '41 GB', group: 'On this computer' }, { id: 'c1', label: 'Cloud 1', group: 'Elsewhere' }] });
    if (model) say(model.label);
  });
  UI.commands.standard();
  UI.commands.add({ id: 'theme', label: 'Next theme', group: 'View', keys: 'g t', run: () => { const all = window.UITheme.list().map((t) => t.slug); window.UITheme.set(all[(all.indexOf(window.UITheme.current()) + 1) % all.length]); } });
  UI.commands.add({ id: 'lock', label: 'Lock', group: 'App', icon: 'lock', keys: 'g l', run: cover });
  $('palette').addEventListener('click', () => UI.commands.open());
  $('keys').addEventListener('click', () => UI.commands.help());
  $('dialog').addEventListener('click', () => $('sized').showModal());

  const tray = UI.attachments($('tray'), {});
  UI.dropZone($('drop'), { maxSize: 20e6, paste: true, onFiles: tray.add });

  const jobs = UI.jobs($('jobs'), { onCancel: (id) => jobs.set(id, { state: 'cancelled' }), onRetry: (id) => jobs.set(id, { state: 'running', value: 0 }) });
  jobs.set('one', { label: 'Large 2', value: 0.42, detail: '17 of 41 GB' });
  jobs.set('two', { label: 'Small 10', state: 'failed', detail: 'The disk is full' });
  const log = UI.logView($('log'), { max: 2000 });
  log.add(['Started', 'Loaded Small 9 in 2.1 s', 'Warning: the disk is nearly full', 'Error: could not save the picture', 'Tried again: saved']);
  const link = UI.connection({ after: 0, connect: () => new Promise((ok) => window.setTimeout(() => ok(true), 2500)) });
  $('lose').addEventListener('click', link.lost);

  UI.wait.states.forEach((state, i) => UI.wait($('waits'), { state, after: 0, value: state === 'loading' ? .62 : null, position: 3 }).level(.3 + (i % 3) * .3));
  const cast = [UI.stage.rigs.person, UI.stage.rigs.frog].map((avatar, i) => UI.stage($('cast'), { avatar, seed: i + 5 }));
  /* A made-up voice, so the page needs no sound: syllables, and a breath now and then. */
  let talking = 0; const voice = () => { const s = performance.now() / 1000; return performance.now() < talking && Math.sin(s * 2.1) > -.75 ? .25 + .3 * Math.abs(Math.sin(s * 14)) + .2 * Math.sin(s * 5.3) : 0; };
  cast.forEach((c) => c.audio(voice));
  [['Talk', () => { talking = performance.now() + 7000; cast.forEach((c) => c.state('auto')); }], ...['listening', 'thinking', 'working', 'error', 'idle'].map((s) => [s[0].toUpperCase() + s.slice(1), () => cast.forEach((c) => c.state(s))]),
    ...['happy', 'sad', 'surprised', 'neutral'].map((m) => [m[0].toUpperCase() + m.slice(1), () => cast.forEach((c) => c.mood(m))]), ['Fall asleep', () => cast.forEach((c) => { c.state('auto'); c.idle('asleep'); })]]
    .forEach(([label, run]) => $('cues').append(UI.node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click: run } }, label)));
  UI.maker($('maker'), { onAccept: () => say('Your app gets the character here') });
  const chat = UI.chat($('chat'), {
    onRegenerate: (r) => answer(r.again()), onEdit: (q) => { chat.cut(q); answer(chat.add()); }, onAllow: (r, id, yes) => r.step({ id, state: yes ? 'done' : 'denied' })
  });
  const lines = 'The shelf needs **three** boards:\n\n| Board | Length |\n|---|---:|\n| Top | 80 cm |\n| Sides | 2 x 120 cm |\n\nTo work out the weight:\n\n```python\nweight = 0.8 * 0.3 * 0.018 * 700\nprint(round(weight, 1), "kg")\n```\n\n1. Cut the sides first.\n2. Drill, then sand.';
  function answer(r, at = 0) { if (!at) { r.wait('thinking'); window.setTimeout(() => answer(r, 1), 1600); return; } r.append(lines.slice(at - 1, at + 5)); if (at + 5 < lines.length) window.setTimeout(() => answer(r, at + 6), 40); else r.done({ model: 'Small 9', tokens: 96, seconds: 4.2, context: [1900, 8192] }); }
  chat.add({ role: 'user', text: 'What do I need for a shelf?' });
  chat.add({ versions: ['Three boards and eight screws.', { text: lines, thought: 'A shelf with two sides and a top.', thoughtFor: 3.4, steps: [{ id: 'a', label: 'Read shelf.txt', detail: 'width 80\nheight 120', state: 'done' }], sources: [{ title: 'Wood weights', url: 'https://example.com/wood' }] }], meta: null }).done({ model: 'Small 9', tokens: 96, seconds: 4.2, context: [1900, 8192] });
  $('ask').addEventListener('click', () => { chat.add({ role: 'user', text: 'And the tools?' }); const r = chat.add(); r.step({ id: 'b', label: 'Look in the workshop list', detail: { list: 'workshop' }, state: 'ask' }); answer(r); });

  UI.steps($('setup'), { jump: true, onFinish: () => say('Finished') });

  const verify = async (pin) => pin === '1234';
  function mount() { UI.lock({ mount: $('lock'), length: 4, title: 'My app', icon: 'lock', verify, onUnlock: () => { say('Unlocked'); mount(); } }); $('lock').querySelector('input').blur(); }
  function cover() { UI.lock({ length: 4, title: 'My app', icon: 'lock', verify }); }
  $('cover').addEventListener('click', cover);
  mount();
})();
