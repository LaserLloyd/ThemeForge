/* specimen.js — the specimen board's theme tabs and readouts, driven by the
   real runtime (../ui-theme/ui-theme.js -> window.UITheme). Loaded at the end
   of <body>, so the elements it needs already exist. */
(function () {
  'use strict';

  var T = window.UITheme;
  var tablist = document.getElementById('theme-tablist');

  function buildTab(theme) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-btn ui-btn--sm';
    btn.setAttribute('role', 'tab');
    btn.dataset.slug = theme.slug;
    var dot = document.createElement('span');
    dot.className = 'spec-swatch';
    dot.setAttribute('aria-hidden', 'true');
    dot.style.background = theme.swatch;
    btn.appendChild(dot);
    btn.appendChild(document.createTextNode(theme.name));
    btn.addEventListener('click', function () { T.set(theme.slug); });
    btn.addEventListener('keydown', onKeydown);
    return btn;
  }

  // Arrow keys move between tabs (roving tabindex), as a tablist should.
  function onKeydown(e) {
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var i = tabs.indexOf(e.currentTarget);
    var next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1
      : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    var target = tabs[(next + tabs.length) % tabs.length];
    T.set(target.dataset.slug);
    target.focus();
  }

  function render() {
    var slug = T.current();
    var tabs = tablist.querySelectorAll('[role="tab"]');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].dataset.slug === slug;
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[i].tabIndex = on ? 0 : -1;
    }
    var theme = T.theme();
    document.getElementById('readout-palette').textContent =
      document.documentElement.getAttribute('data-palette') || '(none: Purple)';
    document.getElementById('readout-theme').textContent = document.documentElement.getAttribute('data-theme');
    document.getElementById('readout-set').textContent = theme.set + ' theme';
  }

  T.list().forEach(function (theme) { tablist.appendChild(buildTab(theme)); });
  render();
  T.onChange(render);

  // The list of parts: mark the one in view, and keep it under the header, whose height differs by theme.
  var header = document.querySelector('.spec-header');
  function measure() {
    document.documentElement.style.setProperty('--spec-header-h', header.offsetHeight + 'px');
  }
  measure();
  new ResizeObserver(measure).observe(header);
  var links = [].slice.call(document.querySelectorAll('.spec-nav .ui-nav__item'));
  function mark() {
    var line = Math.min(window.innerHeight * 0.4, 320), now = links[0];
    links.forEach(function (a) {
      if (document.getElementById(a.hash.slice(1)).getBoundingClientRect().top <= line) now = a;
    });
    links.forEach(function (a) {
      if (a === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  document.addEventListener('scroll', mark, { passive: true });
  mark();

  var indet = document.getElementById('spec-indet');
  if (indet) indet.indeterminate = true;

  document.getElementById('spec-confirm').addEventListener('click', function () {
    window.UIComponents.confirm({ title: 'Delete job?', message: 'This cannot be undone.',
                                  confirmLabel: 'Delete', danger: true })
      .then(function (ok) { window.UIComponents.toast(ok ? 'Deleted' : 'Kept', { kind: ok ? 'danger' : 'info' }); });
  });
  document.getElementById('spec-sheet-open').addEventListener('click', function () {
    document.getElementById('spec-sheet').showModal();
  });
  document.getElementById('spec-undo').addEventListener('click', function () {
    window.UIComponents.toast('Message deleted', { action: { label: 'Undo', onClick: function () {} } });
  });
  document.getElementById('spec-drawer-open').addEventListener('click', function () {
    document.getElementById('spec-drawer').showModal();
  });
  var days = document.getElementById('spec-days');
  document.getElementById('spec-validate').addEventListener('click', function () {
    window.UIComponents.validate(days, 'Enter a number from 1 to 365. Logs older than that are deleted.', { focus: true });
  });
  document.getElementById('spec-clear').addEventListener('click', function () {
    window.UIComponents.validate(days, null);
  });
  document.getElementById('spec-toast').addEventListener('click', function () {
    window.UIComponents.toast('Settings saved', { kind: 'success' });
  });

  // The words ui-components.js puts on the page, in one of the eight languages (locales/), and
  // <html lang> and <html dir> with them, so the CJK font stacks and right-to-left layout apply.
  document.getElementById('spec-lang').addEventListener('change', function (e) {
    document.documentElement.lang = e.target.value;
    document.documentElement.dir = e.target.value === 'ar' ? 'rtl' : 'ltr';
    window.UIComponents.loadLocale(e.target.value);
  });

  // The icon grid. ui-components.js is deferred, so it has run by DOMContentLoaded.
  document.addEventListener('DOMContentLoaded', function () {
    var grid = document.getElementById('spec-icons');
    window.UIComponents.icons().forEach(function (name) {
      var cell = document.createElement('div');
      var label = document.createElement('span');
      label.textContent = name;
      cell.appendChild(window.UIComponents.icon(name, { size: 'lg' }));
      cell.appendChild(label);
      grid.appendChild(cell);
    });
  });
})();
