# AGENTS.md — adding ThemeForge to an app

You are an AI coding agent and someone asked you to theme a web app, or to give it a theme
picker, dark mode or a consistent look. This file is everything you need: follow it top to
bottom. It takes about five minutes.

**Names.** Repository and product `LaserLloyd/ThemeForge`; its Python package is the `themeforge`
distribution (import name `forgeui`), which carries the same folder. Never `pip install forgeui`:
that name on PyPI is an unrelated project. What you copy into the app is one folder, `ui-theme/`.
The script defines `window.UITheme`. Every component class starts with `ui-` (the base layer also
keeps a few unprefixed helpers for older apps, listed in `docs/COMPONENTS.md`).
There is no npm package and no build step: plain CSS files and two small scripts. The rules
and the versioning policy are in `docs/THEME_SYSTEM.md`.

**What you get.** Thirteen colour themes (including a neutral default, Slate, and a high-contrast pair) and a picker; 314 design tokens (colours, type,
spacing, radii, shadows, motion); an element base layer (body text, links, focus ring,
scrollbars); text tiers and a markdown style; component classes (buttons, form fields,
switches, cards, badges, callouts, tabs, tables, dialogs, menus, toasts, an app shell, a settings page with search and a save bar);
themed `confirm()`/`alert()`/`prompt()`; 118 outline icons that follow the theme, with a map
from the emoji and Material Icons names apps use for them; adapters for NiceGUI/Quasar and Tailwind.
**What you do not get:** fonts (stacks fall back to system fonts; see
`docs/INTEGRATIONS.md` to load them), illustrations or a large icon library, or framework
components.

**Browsers:** current Chrome, Edge, Firefox and Safari (2024 or newer). The layer uses
`:has()`, `color-mix()` and the popover API; older browsers keep the colours, but some
component states and menus degrade. Newer features are progressive: CSS anchor positioning
(menus; `ui-components.js` places them where it is missing), `@starting-style` (enter and exit
motion; without it things appear at once) and `field-sizing` (growing text fields; the script
covers it).

## 1. Decide once

| Question | Default answer |
|---|---|
| Where does the folder go? | The app's static folder, served as-is: `static/ui-theme/` (Flask, FastAPI, Django), `public/ui-theme/` (Vite, Next.js, Create React App), `app/static/ui-theme/`, or next to `index.html` for a plain site. |
| Which themes? | The six default themes, `purple,midnight-gold,glacier,forest,paper,daylight` (the list section 3 uses). Where accessibility matters, also add the high-contrast pair `high-contrast,high-contrast-light` to `data-themes`, so people who need more contrast can find it. `slate` is the neutral choice for a tool with no brand. Add an opt-in theme (`night-red`, `electric-yellow`, `laserlloyd`, `laserlloyd-light`) only if the user asked for it. |
| Default theme? | `auto`: follow the visitor's OS light/dark setting until they pick (`data-default-dark="midnight-gold"`, `data-default-light="daylight"`). |
| Storage key? | `<appname>.theme`, e.g. `notes.theme`. |

## 2. Install

<!-- install:start -->
Run from the app's root folder (Python 3.9 or newer; change `static/ui-theme` to the folder
you chose):

```
python3 -c "import urllib.request as u,sys;sys.argv=['update.py','--dest','static/ui-theme'];exec(u.urlopen('https://raw.githubusercontent.com/LaserLloyd/ThemeForge/v2.4.1/ui-theme/update.py').read())"
```

On Windows use `python` (or `py`) instead of `python3`; the line is the same in PowerShell,
cmd and bash. It runs the installer from the tagged release v2.4.1, which fetches the latest
release from GitHub, checks every file against its checksum list and writes the folder. Later updates are
`python3 static/ui-theme/update.py`. Offline: download a release archive (`.tar.gz`) elsewhere,
then run `python3 update.py --source <archive> --dest static/ui-theme` with the `update.py` from
its `ui-theme/` folder. If you were handed `ThemeForge.zip` (the release zip), unzip it and copy its
`ui-theme/` folder into the app, or run
`python3 ThemeForge-<version>/ui-theme/update.py --source ThemeForge-<version>/ui-theme --dest static/ui-theme`.
<!-- install:end -->

Other ways (pip for Python apps; the rest when Python is not available):

- **pip (Python apps):** `pip install "themeforge @ git+https://github.com/LaserLloyd/ThemeForge@v2.4.1"`
  (from the release tag until the package is published on PyPI; the module it installs is `forgeui`), then
  `python -m forgeui init --dest static/ui-theme`,
  edit the `forgeui.json` it writes (themes, default, storage key), and `python -m forgeui vendor`.
  Commit the folder and the manifest; `python -m forgeui vendor --check` in CI keeps the copy honest.
  `forgeui.mount(app, "/static/ui-theme", folder="static/ui-theme")` and `forgeui.head_html_from_manifest()` serve the folder
  and write the head block for FastAPI and NiceGUI. Details: `docs/THEME_SYSTEM.md`.
- **git:** `git clone --depth 1 https://github.com/LaserLloyd/ThemeForge.git ut-tmp`, copy
  `ut-tmp/ui-theme` into the app, delete `ut-tmp`.
- **Node:** `npx degit LaserLloyd/ThemeForge/ui-theme#v2.4.1 static/ui-theme`.
- **No install (prototypes, single HTML files):** load the files from jsDelivr, pinned to a
  release: `https://cdn.jsdelivr.net/gh/LaserLloyd/ThemeForge@v2.4.1/ui-theme/ui-theme.js`
  (and the same path for each CSS file). Never pin `@main`; the CDN caches it for up to
  12 hours. A CDN page updates by changing the pinned version and has no `update.py`, so skip
  section 8 steps 5 and 6, the `update.py` line in section 9, and section 10.

## 3. Wire the page head

Every page's `<head>`, in this order (adjust the `/static/ui-theme/` prefix to where the
folder is served):

```html
<script src="/static/ui-theme/ui-theme.js"
        data-themes="purple,midnight-gold,glacier,forest,paper,daylight"
        data-default="auto"
        data-default-dark="midnight-gold"
        data-default-light="daylight"
        data-storage-key="myapp.theme"></script>
<link rel="stylesheet" href="/static/ui-theme/ui-theme-base.css">
<link rel="stylesheet" href="/static/ui-theme/ui-components.css">
<!-- the app's own stylesheets go here -->
<link rel="stylesheet" href="/static/ui-theme/ui-theme.css">
<script src="/static/ui-theme/ui-components.js" defer></script>
```

Three rules, each for a reason:

1. **`ui-theme.js` is a classic, blocking script, first in `<head>`.** Never `type="module"`,
   `defer` or `async`, and never inject it from JavaScript: it reads its settings from its
   own tag (`document.currentScript`, which is null for module scripts) and sets the theme
   before the first paint, so there is no flash of the wrong theme.
2. **The base and component layers load before the app's CSS,** so the app's own rules win
   at equal specificity.
3. **`ui-theme.css` loads after the app's CSS,** so an old variable in the app can never
   shadow a theme token.

**Or one stylesheet in cascade layers:** replace the three `<link>`s with
`<link rel="stylesheet" href="/static/ui-theme/ui-layered.css">` before the app's CSS. It puts the
base, component and token files in layers (`tf.base < tf.components < tf.themes`), so every app rule
outside a layer wins whatever its order or specificity. `ui-layered-nobase.css` leaves the base file out, for an app
with element styles of its own. Choose one way per page; the classic order
above is unchanged and stays the default.

`ui-components.js` (dialogs, toasts, menus' keyboard) is optional and may be deferred; an app script that
uses `UIComponents` must come after it (both `defer`, or both at the end of `<body>`).

Framework notes (details and full examples in `docs/INTEGRATIONS.md`):

- **Jinja / Django / Flask / FastAPI:** put the block in the base template; serve the folder
  with `Cache-Control: no-cache` so updates show up (or add `?v=<file hash>` to each URL).
- **Vite, Vue, Svelte, SvelteKit:** put the block in `index.html` / `app.html`, not in a
  component. Files under `public/` are served from `/`, so the prefix is `/ui-theme/`.
- **React with Next.js:** in the root layout, render the block inside `<head>` as plain
  `<script>` and `<link>` elements (they are server-rendered, so the script runs before first
  paint; silence the `no-sync-scripts` lint rule for that line), and add
  `suppressHydrationWarning` to `<html>`, because the runtime sets attributes there before
  React hydrates.
- **NiceGUI / Quasar:** also load `adapters/quasar.js` right after `ui-theme.js` and
  `adapters/quasar.css` right after `ui-theme.css` (`ui.add_head_html`). Remove any
  `ui.dark_mode()`: the adapter switches Quasar's dark mode with the theme.
- **Tailwind CSS v4:** `@import "./<path>/ui-theme/adapters/tailwind.css";` after
  `@import "tailwindcss";` gives `bg-surface-2`, `text-fg`, `text-fg-muted`, `bg-accent`,
  `text-on-accent`, `border-line`... Tailwind v3: `presets: [require('./<path>/ui-theme/adapters/tailwind-v3.preset.js')]`.
  Text colours are `fg-*` because `text-*` sizes belong to Tailwind.
- **Another library reads `data-theme` on `<html>`** (daisyUI, Pico): the runtime writes
  `data-theme="amoled|dark|light"` there; check that this does not fight it.

## 4. Add the theme picker

Put this wherever settings live (header, settings page). It fills itself and stays in sync,
across tabs too:

```html
<label class="ui-field" style="max-width: 220px">
  <span class="ui-label">Theme</span>
  <select class="ui-select" data-ui-theme-picker></select>
</label>
```

With `data-default="auto"` the picker's first entry is "Match system". From script:
`UITheme.set('glacier')`, `UITheme.reset()` (back to the default), `UITheme.current()`,
`UITheme.list()`, `UITheme.onChange(fn)`.

A `<select data-ui-theme-picker>` that React, Vue or Svelte renders later is found and filled
automatically; leave it uncontrolled (no `value`/`onChange` from the framework). For a
fully custom control, build it from `UITheme.list()` and call `UITheme.set(slug)` /
`UITheme.reset()`. TypeScript: `ui-theme/ui-theme.d.ts` declares `window.UITheme` and
`window.UIComponents`; add it to `tsconfig.json`'s `include`.

## 5. Build the UI from tokens and classes

Never write a colour value. Use a token: `color: var(--text-primary)`. The tokens you need
almost every time:

| Need | Token |
|---|---|
| page, nav, card, hover, active grounds | `--surface-0`, `--surface-1`, `--surface-2`, `--surface-3`, `--surface-4` |
| inset well, menus and popovers | `--surface-sunken`, `--surface-overlay` |
| text, in tiers | `--text-primary`, `--text-secondary` (labels, descriptions), `--text-tertiary` (hints, timestamps), `--text-disabled` (disabled controls only, 3:1 floor; other quiet text uses `--text-tertiary`) |
| links and accent-coloured text | `--text-link`, `--text-link-hover` |
| primary action fill | `--accent`, `--accent-hover`, label on it `--on-accent` |
| on / checked / selected / current | `--selected` (fill or indicator), `--on-selected` (on it) |
| lines | `--border`, `--border-subtle`, `--border-strong` (control edges), `--divider`, `--focus-ring` |
| status | `--success`, `--warning`, `--danger`, `--info` (dots, bars, fills); `--danger-text` etc. (text); `--danger-subtle` (tinted background); `--danger-border`; `--on-danger` (label on the solid fill) |
| surfaces by role (right on dark and light themes) | `--surface-raised` (card or popover above the page), `--surface-hover`, `--surface-input`, `--surface-sidebar`; quiet tints `--wash-1`...`--wash-3` |
| shape, space, type | `--radius-control` / `--radius-container` / `--radius-sheet` (each theme sets its own), `--radius-sm`/`-md`/`-lg`/`-pill`, `--space-1`...`--space-8` (4-64px), `--fs-xs`...`--fs-2xl` (rem), `--step--1`...`--step-3` (fluid, for content), `--fw-medium`/`-semibold`, `--font-sans`, `--font-mono` |
| sizes | `--control-h-sm`/`-md`/`-lg`, `--target-min` (smallest hit area), `--touch-target`, `--header-h`, `--pane-list-w`, `--pane-side-w` |
| depth, layers, motion | `--shadow-1`...`--shadow-4`, `--z-modal`, `--z-toast`, `--z-popover`, `--z-window`, `--z-screen`; `--dur-fast`/`-base`/`-slow`, `--ease-standard`, `--ease-spring-spatial` (all 0 under reduced motion) |
| charts | `--cat-1`...`--cat-12` (series), `--seq-1`...`--seq-5` (low to high), `--div-1`...`--div-5` (bad, neutral, good), `--chart-grid`, `--chart-axis` |

Page-level settings, as attributes on `<html>` (store them like the theme if the app offers them):
`data-density="compact|comfortable|spacious"` (control sizes; comfortable is the default, compact
is the 2.0 size, a touch screen gets larger targets unless compact), `data-motion="reduce"`,
`data-transparency="reduce"` and `data-reading="comfort"` (larger text, wider line and word
spacing). The system settings (`prefers-reduced-motion` and the rest) apply without them.
`data-dialogs="center"` on `<html>` keeps dialogs centred on a phone instead of bottom sheets.

Only elements with a `ui-` class are styled as components: a bare `<button>`, `<input>`,
`<select>` or `<table>` keeps the browser's default look, so give every control its class.
(The base layer only sets the page text, links, headings, code, focus ring and scrollbars.)
All states come from native attributes: `disabled`, `checked`, `aria-pressed`,
`aria-selected`, `aria-current`, `aria-invalid`, `aria-busy`. Markup for each component is in
`docs/COMPONENTS.md`; the common ones:

```html
<div class="ui-app">                                  <!-- app shell: header, side nav, main -->
  <header class="ui-app__header"><a class="ui-brand" href="/">Notes</a><span class="ui-spacer"></span>
    <select class="ui-select" data-ui-theme-picker style="width: auto"></select></header>
  <nav class="ui-app__nav ui-nav"><a class="ui-nav__item" href="/" aria-current="page">Inbox</a></nav>
  <main class="ui-app__main ui-stack">
    <h1 class="ui-title">Inbox</h1>
    <div class="ui-card">
      <label class="ui-field"><span class="ui-label">Title</span><input class="ui-input" name="title"></label>
      <label class="ui-check"><input type="checkbox" role="switch" class="ui-switch" checked> Pinned
        <span class="ui-switch-state" aria-hidden="true"></span></label>
      <div class="ui-row"><button class="ui-btn ui-btn--primary">Save</button><button class="ui-btn">Cancel</button></div>
    </div>
    <div class="ui-callout ui-callout--danger" role="alert"><strong class="ui-callout__title">Failed</strong> Try again.</div>
  </main>
</div>
```

Buttons `.ui-btn` + `--primary` `--ghost` `--outline` `--danger` `--cta` `--sm` `--lg`
`--icon` `--block`; fields `.ui-field` `.ui-label` `.ui-input` `.ui-select` `.ui-textarea`
`.ui-help` `.ui-error`; `.ui-check` with `.ui-checkbox` `.ui-radio` `.ui-switch`
`.ui-switch-state`; `.ui-card` (`__header` `__title` `__footer`) `.ui-well` `.ui-stat`;
`.ui-badge` (`--success` `--warning` `--danger` `--info` `--live` `--accent`...) `.ui-dot`
`.ui-count`; `.ui-callout` (`--info` `--success` `--warning` `--danger`); `.ui-tabs` +
`.ui-tab`; `.ui-segmented`; `.ui-table-wrap` + `.ui-table` (`--hover` `--compact`, `td.num`) and `.ui-table__sort` (+ `.ui-table__sort-icon`) for sortable headers;
`.ui-dialog`; `.ui-drawer` (side sheet); `.ui-menu` + `.ui-menu__item`; `[data-ui-tooltip]`
(`data-ui-tooltip-side="bottom"` near the top); `.ui-progress` `.ui-spinner` `.ui-skeleton`;
`.ui-breadcrumbs`; `.ui-pagination`; `.ui-avatar` (`--assistant` for a bot); `.ui-chip` (+ `__remove`); `.ui-details`
(accordion); `.ui-fieldset`; `.ui-codeblock` (a `<figure>` holding a
`<figcaption class="ui-codeblock__bar">` and a `<pre>`); `.ui-empty`; `.ui-item` (list row:
thread list, inbox); `.ui-search`; `.ui-banner`; `.ui-toolbar` (`data-ui-roving` for arrow keys);
`.ui-tabbar` (phone bottom navigation); `.ui-popover`; chat: `.ui-thread`, `.ui-bubble` (`--user`,
`--prose`, `data-run`), `.ui-message`, `.ui-notice`, `.ui-separator` (`--unread`), `.ui-jump`,
`.ui-reaction`, `.ui-typing-row`, `.ui-composer`, `.ui-attachment`; layout
`.ui-stack` `.ui-row` `.ui-grid` `.ui-container` `.ui-spacer` (set `--ui-gap` to change the
gap).

Text: use `.ui-text-secondary` / `.ui-text-tertiary` (or the tokens) for quieter text, and
put rendered markdown in an element with class `ui-markdown`.

Dialogs and toasts (with `ui-components.js` loaded), instead of the browser's unthemed ones:

```js
if (await UIComponents.confirm({ title: 'Delete note?', message: 'This cannot be undone.',
                                 confirmLabel: 'Delete', danger: true })) { /* delete */ }
UIComponents.toast('Saved', { kind: 'success' });   // info | success | warning | danger
UIComponents.toast('Deleted', { action: { label: 'Undo', onClick: restore } });   // stays until acted on or closed
const name = await UIComponents.prompt({ title: 'Rename', value: oldName });  // null if cancelled
```

Also in `ui-components.js`: `UIComponents.copy(button)` and the `.ui-copy` field (copy to clipboard,
with a fallback for plain `http://` pages), `UIComponents.validate(input, 'message')` (inline
error: `aria-invalid`, `aria-describedby`, announced; `null` clears it), `.ui-setting` rows with a
reset-to-default button, `.ui-progress-row` with a cancel slot, and `.ui-empty__actions`. Every word
it shows comes from a string table that follows `<html lang>` in eight languages; change words with
`UIComponents.setStrings`, or the language with `loadLocale('ja')`; see `docs/COMPONENTS.md`.

Icons: never an emoji in a button, tab, menu, nav item or status line. Use one of the 118 icons
in `icons.svg` (names, and the emoji and Material Icons names each replaces: `docs/ICONS.md`, or
`ui-theme/icons.json`). NiceGUI/Quasar: `icon=forgeui.quasar_icon('trash')` (it also takes the
Material name the app uses now, e.g. `'delete_forever'`).
They take the colour of their text and the theme's stroke weight:

```html
<button class="ui-btn"><svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#trash"/></svg>Delete</button>
<button class="ui-btn ui-btn--icon" aria-label="Settings"><svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#settings"/></svg></button>
```

From script: `UIComponents.icon('trash')` returns that `<svg>`; `UIComponents.iconFor('🗑️')` gives
`'trash'` (null when no icon means it), for turning an emoji someone configured into an icon.
Emoji people type stay emoji, in one of three styles: `UIComponents.emojify(el, 'icon')` swaps
the ones with an icon, `'text'` draws them in the text colour (`.ui-emoji`), `'color'` keeps
their colours (`.ui-emoji--color`, for reactions); `data-ui-emoji="text"` on an element does it on
load. On a CDN page use `UIComponents.icon()`: a hand-written `<use>` cannot reach a sprite on
another origin.

## 6. Rules

Do:

- Build every colour from a token or a `ui-` class; write layout CSS freely.
- Use a lower text tier for quieter text. Labels on an accent fill use `--on-accent`;
  accent-coloured text uses `--text-link`.
- Show on/selected/current states with the classes or with `--selected` + `--on-selected`;
  disabled with `disabled` (the classes then draw a dashed, unfilled control).
- Give every interactive element a visible `:focus-visible` style (the base layer already
  does; do not remove it).
- Serve the folder with `Cache-Control: no-cache` (or content-hash `?v=`).

Do not:

- Write colour literals (`#fff`, `rgb()`, `white`) in the app's CSS or inline styles.
- Redeclare a theme token (`--accent: ...`) in the app. Name app variables with an app prefix
  (`--notes-sidebar-w: 280px`); aliasing a token is fine (`--notes-brand: var(--accent)`).
- Make text quieter with `opacity` or `color-mix()`; it becomes unreadable in the dim themes.
- Name a theme slug or `[data-palette]` in component CSS. Purple is the absence of
  `data-palette` on `<html>`, not a value of it. (To show a theme inside a container, such as a
  preview card, put `data-palette="<slug>"` on the container; `purple` works there too.)
- Change a `--z-*` value, or edit anything inside `ui-theme/` (it is replaced on update).
- Use emoji as icons in app chrome; use `icons.svg` (an emoji in a message someone typed is
  fine). If no icon fits, ask for one to be added to ThemeForge rather than adding an icon set.
- Enable opt-in themes nobody asked for.

## 7. Charts, canvas and SVG

Canvas and chart libraries cannot read `var()`. Resolve the tokens to `rgb()` colours with
`UITheme.colors()` (or one with `UITheme.color()`) and redraw on change:

```js
function palette() { return UITheme.colors(['--cat-1', '--cat-2', '--cat-3', '--chart-grid', '--text-secondary']); }
chart.update(palette());
UITheme.onChange(() => chart.update(palette()));
```

Icons: use `icons.svg` (section 5). An inline SVG of the app's own: `fill="currentColor"` /
`stroke="currentColor"` so it takes the text tier of its container.

## 8. Verify

1. View the page source: `ui-theme.js` is the first script in `<head>`, the base and
   component layers come before the app's CSS, `ui-theme.css` after it.
2. In the browser console: `UITheme.current()` returns a slug, and
   `UITheme.list().map(t => t.slug)` lists the themes you enabled.
3. Switch through every theme in the picker, including a light one (`paper`, `daylight`):
   no white flash on reload, no unreadable text, no hard-coded colour that stays put.
4. Search the app's own files for colour literals (works in every shell; list the app's CSS
   and template folders at the end):
   ```
   python3 -c "import re,sys,pathlib;[print(p,l.strip()) for a in sys.argv[1:] for p in pathlib.Path(a).rglob('*') if p.is_file() and 'ui-theme' not in p.parts and p.suffix in ('.css','.html','.js','.jsx','.tsx','.vue','.svelte','.jinja','.j2') for l in p.read_text(errors='ignore').splitlines() if re.search(r'#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(',l)]" static templates
   ```
   It should print nothing, or only comments. (`tools/lint_colors.py` in this repository is the
   thorough version.)
5. **Icons (advisory, not a pass or fail).** If the `themeforge` package is installed (Python apps;
   import name `forgeui`), run `python -m forgeui icons <the app's template, script and Python folders>`,
   for example:
   ```
   python -m forgeui icons templates static src
   ```
   It lists candidates, one per line: `file:line: 🗑 -> trash`. Replace the ones in the UI (buttons,
   tabs, menus, status lines) with icons; leave comments, regexes and text processing alone, and mark
   an emoji kept on purpose with `forgeui: allow-icons`. It skips comments, docstrings and `test`/`tests`
   folders. `docs/ICONS.md` ("Moving an app over") explains the rest.
6. `python3 static/ui-theme/update.py --check` prints "up to date".

## 9. Keep the convention in the app

Add this line to the app's own `AGENTS.md` or `CLAUDE.md` (create one if missing), so the next
agent working on the app keeps using the theme:

```
UI styling uses ThemeForge 2.4.1 in static/ui-theme/ (read static/ui-theme/README.md before
writing CSS). Every page head carries the theme block from the base template: ui-theme.js first
and blocking, ui-theme-base.css + ui-components.css before the app's CSS, ui-theme.css after it.
Build from its tokens and ui-* classes, never write colour literals, never edit that folder;
icons come from static/ui-theme/icons.svg (<svg class="ui-icon"><use href=".../icons.svg#name"/>),
never emoji; update it with `python3 static/ui-theme/update.py`.
```

(Replace `static/ui-theme/` with the folder you used.)

## 10. Updating later

`python3 static/ui-theme/update.py` installs the latest release (`--check` only reports;
`--verify` checks the copy without the network; `--ref v2.4.1` pins a version). From 2.0 it stops before a major release unless you pass `--ref`
or `--source`, which is the deliberate yes. An app with a `forgeui.json` raises `"version"` there and, for a
major, renames its requirement to `themeforge` in the same edit (the old name with the new tag
fails), then runs `python -m forgeui vendor` instead. It replaces only the files it owns, leaves
the app's own files in the folder alone, and refuses to overwrite a file that was edited by hand
(move the edit into the app's CSS). Read `CHANGELOG.md` in this repository for what changed, then
repeat section 8. More in `docs/UPDATING.md`.

An app with a `forgeui.lock.json` is updated from a ThemeForge checkout with `python -m forgeui refresh <app>`, and
its `docs/UI.md` replaces the lines in section 9. Windows, a picture viewer and touch gestures are separate
parts: `ui-theme/parts/index.md` lists them. Replacing an app's own code with a part: `docs/ADOPTING.md`. A new app: `python -m forgeui new` and `docs/NEW_APP.md`.

**An app already on 1.x**, on its first 2.0 update:

1. `forgeui.json` apps: on pip, run `pip uninstall forgeui` first. Then install the `themeforge`
   line from section 2, set `"version"` to `"2.3"`, and run `python -m forgeui vendor`. Why the
   order matters, and the errors you may see: [`docs/UPDATING.md`](docs/UPDATING.md#moving-from-1x-to-20).
   `update.py` apps: `python3 static/ui-theme/update.py --ref v2.4.1`.
2. A service worker or offline cache list: add `icons.svg` and the `locales/` files to it.
3. Swap the UI emoji for icons (section 8, step 5): `<svg class="ui-icon"><use href=".../icons.svg#name"/></svg>`.
4. Where the app picks its language, set `<html lang>`: the words follow it. An app that keeps the
   language elsewhere calls `UIComponents.loadLocale(lang)`.

## 11. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Flash of the wrong theme on load | `ui-theme.js` is not first in `<head>`, or is `defer`/`async`/`module`. |
| `UITheme is not defined` | Wrong path, a module script, or code running before the tag. |
| `UIComponents is not defined` | Load `ui-components.js` before the script that uses it (both `defer`). |
| A control looks like a plain browser control | It has no `ui-` class (`ui-btn`, `ui-input`, ...). |
| Picker is empty | No `data-themes` on the script tag, or the `<select>` lacks `data-ui-theme-picker` (or call `UITheme.mountPicker(el)`). |
| A stored theme is ignored | Its slug is not in `data-themes`. |
| Old colours after an update | The folder is cached: serve it `no-cache` or version the URLs. |
| Hydration warning in Next.js | Add `suppressHydrationWarning` to `<html>`. |
| Tailwind `rounded-md` / `font-sans` changed | Expected: the theme defines `--radius-*` and `--font-*`, and its values win. |
| A library reacts to `data-theme` | The runtime sets `<html data-theme>`; see section 3. |
| `update.py` says "edited by hand" | Something changed a file in `ui-theme/`. Move the change into app CSS, then rerun with `--force`. |
| `update.py` says "newer than the latest published release" | The copy is ahead of the newest release: nothing to do. |
| `update.py` says "is a major release" | Expected from 2.0: read `CHANGELOG.md`, then rerun with `--ref v<new>`. |
| `does not match given name 'forgeui'` (uv), `does not start with 'forgeui'` (pip) | The requirement still says `forgeui` and the tag is 2.x. Rename it to `themeforge`; the tag is fine. See [Moving from 1.x to 2.0](docs/UPDATING.md#moving-from-1x-to-20). |

## 12. Reference

- `window.UITheme`: `current()`, `theme([slug])`, `list()`, `set(slug)`, `reset()`,
  `onChange(fn)` (returns an unsubscribe; `detail.print` is true for the swap around printing),
  `token(name)`, `tokens(names)` (raw values),
  `color(name)`, `colors(names)` (resolved `rgb()` colours for canvas),
  `mountPicker(selectOrContainer)`, `partner()`, `toggleFamily()`, `version`. The
  `ui-theme-change` event on `document` carries `{slug, theme, previous}`.
- `window.UIComponents` (icons): `icon(name, {label, size})`, `iconFor(emoji)`, `icons()`,
  `emojify(element, 'icon' | 'text' | 'color')`; `data-icons` on its script tag moves the sprite,
  `data-ui-emoji` on an element emojifies it on load.
- Script tag settings: `data-themes`, `data-default` (slug or `auto`), `data-default-dark`,
  `data-default-light`, `data-storage-key`, `data-families`, `data-print-theme` (`auto`:
  print a dark theme in a light one; a slug; or `none`), `data-legacy-key` + `data-legacy-map`
  (migrate an older setting once), `data-mirror-attr`, `data-fonts-href`.
- Also built in: printing switches to a light theme and hides navigation and toasts; when the
  system asks for more contrast (`prefers-contrast: more`) lines get stronger and the quietest
  text tier steps up; reduced motion stops loops and shortens animations.
- Docs: `docs/THEME_SYSTEM.md` (the index, contract rules, versioning, vendoring), `docs/TOKENS.md` (every token), `docs/COMPONENTS.md`, `docs/ICONS.md` (the icons and emoji styles), `docs/TEXT.md` (text tiers and
  markdown), `docs/THEMES.md` (the themes, and making your own), `docs/INTEGRATIONS.md`,
  `docs/UPDATING.md`.
