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

  UI.steps($('setup'), { onFinish: () => say('Finished') });

  const verify = async (pin) => pin === '1234';
  function mount() { UI.lock({ mount: $('lock'), length: 4, title: 'My app', icon: 'lock', verify, onUnlock: () => { say('Unlocked'); mount(); } }); $('lock').querySelector('input').blur(); }
  function cover() { UI.lock({ length: 4, title: 'My app', icon: 'lock', verify }); }
  $('cover').addEventListener('click', cover);
  mount();
})();
