/* settings.js: what an app adds to the sample settings screen. ui-components.js already runs
   the sections, the search, the reset buttons and the Back button. */
(function () {
  'use strict';

  function byId(id) { return document.getElementById(id); }

  document.addEventListener('DOMContentLoaded', function () {
    var U = window.UIComponents, T = window.UITheme;

    // 1. Choices that save as you make them: say so beside the control.
    document.querySelectorAll('.ui-setting').forEach(function (row) {
      if (row.closest('#connection-form')) return;
      row.addEventListener('change', function () {
        U.settingState(row, 'saving');
        setTimeout(function () { U.settingState(row, 'saved'); }, 250);  // your request goes here
      });
    });

    // 2. Fields that save together: the bar appears with the first change.
    var url = byId('c-url'), port = byId('c-port');
    U.saveBar(byId('connection-bar'), {
      watch: byId('connection-form'),
      onSave: function () {
        var badUrl = /^https:\/\/\S+$/.test(url.value) ? null : 'Start the address with https://, for example https://notes.example.net.';
        var badPort = +port.value >= 1 && +port.value <= 65535 ? null : 'Enter a port from 1 to 65535.';
        U.validate(port, badPort, { focus: !!badPort });
        U.validate(url, badUrl, { focus: !!badUrl });
        if (badPort) port.closest('details').open = true;
        if (badUrl || badPort) return false;
        return new Promise(function (resolve) { setTimeout(resolve, 500); });  // your request goes here
      }
    });

    // 3. Theme cards: a radio group with arrow keys.
    var box = byId('set-themes');
    T.list().forEach(function (theme) {
      var card = document.createElement('button');
      var art = document.createElement('span');
      var name = document.createElement('span');
      card.type = 'button';
      card.className = 'set-theme';
      card.setAttribute('role', 'radio');
      card.dataset.slug = theme.slug;
      art.className = 'set-theme__art';
      art.setAttribute('data-palette', theme.slug);
      art.setAttribute('data-theme', theme.colorScheme);
      name.className = 'set-theme__name';
      name.append(theme.name, U.icon('check'));
      card.append(art, name);
      card.addEventListener('click', function () { T.set(theme.slug); });
      box.append(card);
    });
    function mark() {
      Array.from(box.children).forEach(function (c) {
        var on = c.dataset.slug === T.current();
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
      });
    }
    box.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      var cards = Array.from(box.children);
      var next = cards[(cards.indexOf(document.activeElement) + step + cards.length) % cards.length];
      T.set(next.dataset.slug);
      next.focus();
    });
    mark();
    T.onChange(mark);

    byId('s-wipe').addEventListener('click', function () {
      U.confirm({ title: 'Delete the local copy?', message: 'Two notes have not synced yet. They will be lost.', confirmLabel: 'Delete local copy', danger: true })
        .then(function (ok) { if (ok) U.toast('Local copy deleted', { kind: 'success' }); });
    });
  });
})();
