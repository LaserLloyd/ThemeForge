# Components

`ui-theme/ui-components.css` styles the controls most apps need, using tokens only, so every
class follows the active theme. Load it after `ui-theme-base.css` and before the app's CSS.
The [specimen](../specimen/index.html) shows every one of them in every theme.

Conventions:

- Names: `.ui-<block>`, `.ui-<block>--<variant>`, `.ui-<block>__<part>`.
- State comes from native attributes, never from extra classes: `disabled`, `checked`,
  `aria-pressed`, `aria-selected`, `aria-current`, `aria-invalid`, `aria-busy`, `[open]`.
- Most selectors are one class, so an app rule of the same specificity (loaded later) wins.
- Logical properties throughout: everything works right-to-left.
- **States in every theme:** on, checked, pressed and current are filled or marked with
  `--selected`; off is an outline; disabled is dashed, unfilled and in the disabled tier, even
  when on.

## Layout

```html
<div class="ui-stack">…</div>                 <!-- column, gap --space-3 -->
<div class="ui-row">…</div>                   <!-- wrapping row, centred, gap --space-2 -->
<div class="ui-grid" style="--ui-grid-min: 200px">…</div>   <!-- auto-fill columns -->
<div class="ui-container">…</div>             <!-- centred, max width --content-max -->
<span class="ui-spacer"></span>               <!-- pushes the rest of a row to the end -->
```

Set `--ui-gap` on any of them to change the gap.

## App shell and navigation

```html
<div class="ui-app">
  <header class="ui-app__header">
    <a class="ui-brand" href="/">Notes</a>
    <span class="ui-spacer"></span>
    <select class="ui-select" data-ui-theme-picker aria-label="Theme" style="width: auto"></select>
  </header>
  <nav class="ui-app__nav ui-nav" aria-label="Main">
    <span class="ui-nav__label">Library</span>
    <a class="ui-nav__item" href="/" aria-current="page">Inbox</a>
    <a class="ui-nav__item" href="/archive">Archive</a>
  </nav>
  <main class="ui-app__main">…</main>
</div>
```

Leave out the nav for a single column. Below 760px the nav hides; set `data-nav-open` on
`.ui-app` (from a menu button) to show it above the content. `--ui-nav-w` sets its width. The
sticky header's height becomes the page's `scroll-padding-top`, so a control that takes focus is
never scrolled under it.

On a phone, the main navigation can be a tab bar at the bottom, clear of the home indicator:

```html
<nav class="ui-tabbar" aria-label="Main">
  <a class="ui-tabbar__item" href="/chats" aria-current="page">
    <svg class="ui-icon" aria-hidden="true"><use href="…/icons.svg#messages-square"/></svg>
    <span class="ui-tabbar__label">Chats</span>
    <span class="ui-count ui-count--accent">3</span>
  </a> …
</nav>
```

Set `--scroll-pad-bottom` on the page to its height so focus never lands under it either.

A list row (thread list, inbox, search results); `data-unread` sets the title bold and draws a dot,
`aria-current` marks the open one:

```html
<a class="ui-item" href="/t/12" aria-current="page" data-unread>
  <span class="ui-avatar" aria-hidden="true">SK</span>
  <span class="ui-item__body">
    <span class="ui-item__head"><span class="ui-item__title">Sam</span><span class="ui-item__meta">09:41</span></span>
    <span class="ui-item__preview">See you at six</span>
  </span>
  <span class="ui-item__trail"><span class="ui-count ui-count--accent">2</span></span>
</a>
```

A banner for something about the whole app (offline, an update is ready), and a toolbar that is one
tab stop with arrow keys inside (`data-ui-roving` also works on a `role="tablist"`):

```html
<div class="ui-banner ui-banner--warning" role="status">
  <svg class="ui-icon" aria-hidden="true"><use href="…/icons.svg#cloud-off"/></svg>
  <span class="ui-banner__text">Offline. Messages will send when you reconnect.</span>
  <button class="ui-btn ui-btn--sm ui-btn--ghost" type="button">Retry</button>
</div>

<div class="ui-toolbar" role="toolbar" aria-label="Format" data-ui-roving>
  <button class="ui-btn ui-btn--ghost ui-btn--icon" aria-label="Bold">…</button>
  <span class="ui-toolbar__sep"></span>
  <button class="ui-btn ui-btn--ghost ui-btn--icon" aria-label="Link">…</button>
</div>
```

Page settings, on `<html>` (or any element, for the part inside it): `data-density="compact"`,
`"comfortable"` (the default) or `"spacious"`; `data-motion="reduce"`; `data-transparency="reduce"`;
`data-reading="comfort"`; on `<html>` only, `data-dialogs="center"` (no bottom sheets on a phone).
`class="ui-focus-all"` on `<html>` gives every focusable element on the
page, the app's own included, the theme's focus ring.

## Type

`.ui-title` (page title), `.ui-heading` (section), `.ui-subheading`, `.ui-lead` (intro
paragraph), `.ui-kicker` (uppercase overline), `.ui-small`, `.ui-mono`, `.ui-num` (tabular
figures), `.ui-kbd` (a key), `.ui-code` (inline code), `.ui-divider` (`<hr>`). Text tiers:
`.ui-text-primary`, `-secondary`, `-tertiary`, `-disabled`, `-link`. Markdown: `.ui-markdown`
([TEXT.md](TEXT.md)).

## Buttons

```html
<button class="ui-btn ui-btn--primary">Save</button>
<button class="ui-btn">Cancel</button>                    <!-- secondary is the default -->
<button class="ui-btn ui-btn--ghost">More</button>
<button class="ui-btn ui-btn--outline">Export</button>
<button class="ui-btn ui-btn--danger">Delete</button>
<button class="ui-btn ui-btn--cta ui-btn--lg">Get started</button>
<button class="ui-btn ui-btn--icon" aria-label="Settings" data-ui-tooltip="Settings">
  <svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#settings"/></svg></button>
<button class="ui-btn"><svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#trash"/></svg>Delete</button>
<button class="ui-btn" aria-pressed="true">Bold</button> <!-- a toggle button that is on -->
<button class="ui-btn ui-btn--primary" aria-busy="true">Saving</button>
<button class="ui-btn ui-btn--primary" disabled>Save</button>
<div class="ui-btn-group"><button class="ui-btn">Day</button><button class="ui-btn">Week</button></div>
```

Sizes `--sm`, `--lg`; `--block` for full width. Works on `<a>` too. `ui-btn--ghost ui-btn--danger`
together is a quiet destructive action, for a Delete in every row of a list.

## Icons and emoji

```html
<svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#bell"/></svg>
<svg class="ui-icon ui-icon--sm ui-icon--danger" role="img" aria-label="Failed"><use href="/static/ui-theme/icons.svg#circle-x"/></svg>
<p data-ui-emoji="text">Typed emoji in the text colour 👍</p>     <!-- ui-components.js -->
<span class="ui-emoji--color">🎉</span>                             <!-- keeps its colours -->
```

118 outline icons in `icons.svg`, drawn in `currentColor` with the theme's `--icon-stroke`.
Icons that point along the line of text (arrows, chevrons, send, reply) mirror on a right-to-left
page; `.ui-icon--no-mirror` keeps one as drawn. For CSS that cannot hold an `<svg>` (a
pseudo-element), `ui-icon-masks.css` (optional) defines every icon as `--ui-mask-<name>`:
`background: currentColor; mask: var(--ui-mask-send) center / contain no-repeat`.
`.ui-icon` is 1.25em; `--sm` 16px, `--md` 20px, `--lg` 24px; colour `--muted`, `--accent`,
`--success`, `--warning`, `--danger`, `--info`. Script: `UIComponents.icon(name, {label, size})`,
`iconFor(emoji)`, `icons()`, `emojify(element, 'icon' | 'text' | 'color')`. The names, the emoji
each replaces and the three emoji styles are in [ICONS.md](ICONS.md).

## Form fields

```html
<label class="ui-field">
  <span class="ui-label">Email</span>
  <input class="ui-input" type="email" name="email" aria-describedby="email-help">
  <span class="ui-help" id="email-help">We never share it.</span>
</label>

<label class="ui-field">
  <span class="ui-label">Passes</span>
  <input class="ui-input" value="0" aria-invalid="true" aria-describedby="passes-err">
  <span class="ui-error" id="passes-err">Must be at least 1.</span>
</label>

<select class="ui-select">…</select>
<textarea class="ui-textarea"></textarea>
<div class="ui-input-group"><input class="ui-input"><button class="ui-btn">Go</button></div>
```

`.ui-input--sm` for a compact field. Disabled fields are dashed. On a touch screen field text is
at least 16px, so phones do not zoom into the field. `.ui-textarea--auto` grows with its text
(one line at rest, up to `--ui-rows` lines).

A search field with a leading icon and a clear button (the button shows while there is text;
`ui-components.js` empties the field, fires `input` and names the button):

```html
<div class="ui-search">
  <svg class="ui-icon" aria-hidden="true"><use href="…/icons.svg#search"/></svg>
  <input class="ui-input" type="search" placeholder="Search" aria-label="Search messages">
  <button class="ui-search__clear" type="button"></button>
</div>
```

Inline validation: `UIComponents.validate(input, 'Enter a number from 1 to 365.')` sets
`aria-invalid="true"`, adds a `.ui-error` after the control, points `aria-describedby` at it
(keeping the help text's id) and announces the message politely; `validate(input, null)`
clears all of that. Pass the `.ui-field` instead of the control if it is handier, and
`{ focus: true }` to move focus to the first bad field on submit, or `{ announce: false }` when
validating on every keystroke. Write errors that say what happened, why, and what to do.

## Settings rows

A label and description on one side, the control on the other, a "reset to default" button, a
Basic/Advanced marker and a "set by environment" badge. The row wraps, so the control drops
under the text when there is no room.

```html
<div class="ui-settings">
  <div class="ui-setting" data-default="8080">
    <div class="ui-setting__text">
      <div class="ui-setting__label">
        <label for="port">Port</label>
        <span class="ui-badge ui-setting__level"></span>
        <span class="ui-badge ui-badge--info ui-setting__env"></span>
      </div>
      <p class="ui-setting__desc" id="port-desc">Where the server listens.</p>
    </div>
    <div class="ui-setting__control">
      <input class="ui-input" id="port" value="8081" aria-describedby="port-desc">
      <button class="ui-btn ui-btn--ghost ui-btn--sm ui-setting__reset" type="button" hidden></button>
    </div>
  </div>
  <div class="ui-setting" data-level="advanced" data-source="env" data-default="info">...</div>
</div>
```

State is on the row: `data-default` (what reset restores), `data-level="advanced"` shows the
Advanced marker, `data-source="env"` shows "Set by environment" and locks the control,
`data-modified` (set for you) means "differs from the default". `data-level-filter="basic"`
on `.ui-settings` hides the advanced rows. With `ui-components.js` loaded, rows are wired
automatically: the reset button appears only while the value differs, restores the default
and fires `input` and `change`; empty badges and the button get their words from the string
table, and each reset button is named for its setting ("Reset Port to default"). For a value you
compute, call `UIComponents.setting(row, { default: '8080', onReset(control, row) { ... } })`.
Keep Basic settings free of jargon: say what the setting does, not how it works.

## Settings page

A whole settings screen: sections in a side list, a search over every setting, one section at a
time. Under 720px of its own width (a container query, so a dialog counts too) it shows the list
first, then the section with a Back button. The [sample settings page](../specimen/settings.html)
is a complete one to copy from.

```html
<div class="ui-settings-page">
  <div class="ui-settings-page__side">
    <h1 class="ui-settings-page__title">Settings</h1>
    <div class="ui-search">
      <input class="ui-input" type="search" placeholder="Search settings" aria-label="Search settings">
      <button class="ui-search__clear" type="button"></button>
    </div>
    <nav class="ui-nav" aria-label="Settings sections">
      <a class="ui-nav__item" href="#general" aria-current="page">
        <span class="ui-settings-page__name">General<span class="ui-settings-page__hint">Language, start page</span></span>
      </a>
      <a class="ui-nav__item" href="#storage">...</a>
    </nav>
  </div>
  <div class="ui-settings-page__main">
    <section class="ui-settings-pane" id="general" aria-labelledby="general-title">
      <header class="ui-settings-pane__head">
        <button class="ui-btn ui-btn--ghost ui-btn--icon ui-settings-pane__back" type="button">...</button>
        <h2 class="ui-settings-pane__title" id="general-title">General</h2>
        <p class="ui-settings-pane__desc">What you see first.</p>
      </header>
      <div class="ui-settings-group">
        <h3 class="ui-settings-group__title">Basics</h3>
        <div class="ui-settings"> <!-- .ui-setting rows --> </div>
      </div>
      <details class="ui-settings-more">
        <summary>Advanced <span class="ui-settings-more__names">Port, log detail</span></summary>
        <div class="ui-settings"> ... </div>
      </details>
    </section>
  </div>
</div>
```

`UIComponents.init()` runs every one on the page. What it does:

- **Sections** are the `.ui-settings-pane[id]` elements; a `.ui-nav__item` opens the one its `href`
  (or `data-pane`) names. The section is kept in the address, and a link to one setting
  (`#port`) opens its section, and the drop-down around it, and puts the focus there. Set `data-hash="off"` when the app
  uses the address for something else.
- **Search** looks in each row's label, description, choices, group and section names, and in
  `data-keywords` (put the words people type there: "dark mode", "sound"). Mark anything that is
  not a `.ui-setting` row with `data-ui-search-item`. Matches from every section show together,
  drop-downs open for them and close again after, and Esc ends the search.
- From script: `const page = UIComponents.settingsPage(root, { hash, onShow(id, pane) {} })` returns
  `{ show(id), search(text), current(), destroy() }`.
- Without the script every section shows, one under the other.

Name what a drop-down hides in `.ui-settings-more__names`, so nobody opens it to find out. In a settings
page a switch row has no reset button: the switch is its own undo.

**Saying that a choice was saved.** Save a switch or a menu as it changes, and say so in the row:

```js
UIComponents.settingState(row, 'saving');
UIComponents.settingState(row, 'saved');   // goes away by itself
UIComponents.settingState(row, 'error', 'Not saved: the server did not answer. Try again.');
```

An error stays, marks the control invalid and is read out.

**Fields that save together** (an address and its key, anything typed) get a save bar. It appears
when a value differs from the saved one, counts the changes, and stays in view:

```html
<form id="connection">
  ...
  <div class="ui-savebar" hidden>
    <span class="ui-savebar__text"></span>
    <button class="ui-btn" type="button" data-ui-discard></button>
    <button class="ui-btn ui-btn--primary" type="button" data-ui-save></button>
  </div>
</form>
```

```js
UIComponents.saveBar(bar, {
  watch: form,
  async onSave(changed) {
    if (!valid(form)) return false;       // you showed what is wrong (UIComponents.validate)
    await send(form);                     // a rejection keeps the changes and shows its message
  },
});
```

`saveBar()` returns `{ update(), save(), discard(), reset(), dirty(), destroy() }`.

- Call `reset()` after filling the fields from script: what they hold then counts as saved.
- Enter in the form saves, unless your own `submit` handler prevents the default first.
- `onDiscard(changed)` runs after Discard has put the saved values back.
- The bar waits until `onSave` answers, so reject when your request takes too long. A request
  that got no answer or ran out of time (`TypeError`, `TimeoutError`, `AbortError`) is said in
  plain words.
- On a settings page the list marks the section with unsaved changes, and a search never hides
  the bar.
- Leaving the page with unsaved changes asks first (`guard: false` turns that off).

## Copy to clipboard

```html
<div class="ui-copy">
  <input class="ui-input ui-copy__value" readonly value="http://192.0.2.10:8080/v1" aria-label="Server URL">
  <button class="ui-btn ui-copy__button" type="button"></button>
</div>
```

The value may be a readonly input (also a password field) or any element
(`<code class="ui-copy__value">`). With `ui-components.js` loaded the button copies on click, says
"Copied" for a moment (`data-copied="true"`, or `"failed"` when the browser refused) and
announces it. It uses the clipboard API where the page is a secure context and falls back to a
hidden textarea and `execCommand('copy')` on plain `http://` addresses, where the API does not
exist (inside an open modal `<dialog>` the textarea and the announcement are placed in the dialog,
since the page behind it is inert). `.ui-codeblock__button` works the same way (see Code block). From script:
`await UIComponents.copy(element | string)` resolves `true` on success. A button with
`data-ui-copy="#other"` copies that element; `data-ui-copy="off"` opts a button out.

## Checkbox, radio, switch

```html
<label class="ui-check"><input type="checkbox" class="ui-checkbox"> Remember me</label>
<label class="ui-check"><input type="radio" name="size" class="ui-radio" checked> Small</label>
<label class="ui-check">
  <input type="checkbox" role="switch" class="ui-switch" checked> Notifications
  <span class="ui-switch-state" aria-hidden="true"></span>
</label>
```

The tick and dot are drawn from tokens, never the browser's white. A switch shows its state
without needing colour: a mark in the knob (a cross when off, a tick when on), the track (hollow
when off, filled with `--selected` when on) and the knob's side. `.ui-switch-state` prints "On" or "Off"; set
`data-on` / `data-off` on it for other words (it is `aria-hidden`: the switch announces its
own state). An indeterminate checkbox (`el.indeterminate = true`) shows a dash. Under
Windows high contrast the native controls come back.

The switch is 44 by 24 and the checkbox 20px; the `.ui-check` label around them is the hit area,
at least `--target-min` tall. A settings row whose control is a switch keeps the switch at the end
of the row, level with the label.

### Plain controls you cannot give a class

`class="ui-native"` on `<html>` or on one panel draws every plain checkbox, radio and `role="switch"`
checkbox inside it like the classes above, gives scrollbars the theme's colours, and makes
`[hidden]` win over the app's own `display` rules. Use it for markup you do not write: a form
library, rendered markdown, an add-on's settings. A control that has a `ui-` class keeps it.

`.ui-range` is a native range input coloured with `--slider-color`.

## Segmented control and tabs

```html
<div class="ui-segmented" role="group" aria-label="Range">
  <button aria-pressed="true">Day</button>
  <button aria-pressed="false">Week</button>
</div>

<div class="ui-tabs" role="tablist">
  <button class="ui-tab" role="tab" aria-selected="true">Overview</button>
  <button class="ui-tab" role="tab" aria-selected="false">Jobs <span class="ui-count">3</span></button>
</div>
```

Link tabs use `<a class="ui-tab" aria-current="page">`. Add `data-ui-roving` to the tablist (or a
segmented group) and `ui-components.js` makes it one tab stop with arrow keys, Home and End between
the tabs (reversed on a right-to-left page). Arrows move focus; Enter or Space selects, and
switching the panel stays the app's job.

## Cards, wells and stats

```html
<section class="ui-card">
  <header class="ui-card__header"><h2 class="ui-card__title">Storage</h2></header>
  <div class="ui-well">Logs, previews, secondary content</div>
  <div class="ui-stat"><span class="ui-stat__label">Used</span><span class="ui-stat__value">42 GB</span></div>
  <footer class="ui-card__footer"><button class="ui-btn">Manage</button></footer>
</section>
```

`--raised` adds a shadow, `--interactive` a hover; `aria-selected="true"` or `aria-current`
outlines a selected card in `--selected`.

## Badges, counts, dots

```html
<span class="ui-badge">neutral</span>
<span class="ui-badge ui-badge--success"><span class="ui-dot ui-dot--success"></span>done</span>
<span class="ui-badge ui-badge--live"><span class="ui-dot ui-dot--live"></span>live</span>
<span class="ui-count">3</span>
```

Badge variants: `--accent`, `--success`, `--warning`, `--danger`, `--info`, `--live`, `--idle`,
`--offline`. Counts are neutral; `.ui-count--accent` for new items, `.ui-count--danger` for
something that needs attention. Dots: `--success`, `--warning`, `--danger`, `--info`, `--idle`,
`--live` (pulses); plain is offline grey. Dots use the status text colours, which stay visible
on every surface.

## Callouts

```html
<div class="ui-callout ui-callout--warning" role="status">
  <strong class="ui-callout__title">Heads up</strong> The disk is 90% full.
</div>
```

Variants `--info`, `--success`, `--warning`, `--danger` (use `role="alert"` for errors).

## Tables and lists

```html
<div class="ui-table-wrap" tabindex="0" role="region" aria-label="Jobs">
  <table class="ui-table ui-table--hover">
    <thead><tr><th>Job</th><th class="num">Minutes</th></tr></thead>
    <tbody><tr aria-selected="true"><td>render</td><td class="num">12.4</td></tr></tbody>
  </table>
</div>
<ul class="ui-list"><li>…</li></ul>
```

A table wider than its `.ui-table-wrap` scrolls sideways. `ui-components.js` makes the wrap a Tab stop,
named by the table's `<caption>`, for as long as it overflows, so the arrow keys scroll it; a
`tabindex` and name of your own, as above, are left alone. Code blocks get the same.

`--compact` tightens rows. `aria-selected="true"` marks a selected row.

Sortable headers: the app sorts its own rows and updates `aria-sort` on the `th` and the icon's
`#name` when the sort changes. `ascending` takes `arrow-up`, `descending` takes `arrow-down`, and
`none` takes `arrow-up-down`.

```html
<th aria-sort="ascending">
  <button class="ui-table__sort" type="button">Minutes
    <svg class="ui-icon ui-table__sort-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#arrow-up"/></svg>
  </button>
</th>
<th aria-sort="none"><button class="ui-table__sort" type="button">Job
  <svg class="ui-icon ui-table__sort-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#arrow-up-down"/></svg></button></th>
```

## Dialog

```html
<dialog class="ui-dialog" id="confirm-delete" aria-labelledby="cd-title">
  <form method="dialog">
    <h2 class="ui-dialog__title" id="cd-title">Delete job?</h2>
    <div class="ui-dialog__body">This cannot be undone.</div>
    <div class="ui-dialog__actions">
      <button class="ui-btn" value="cancel">Cancel</button>
      <button class="ui-btn ui-btn--danger" value="ok">Delete</button>
    </div>
  </form>
</dialog>
<script>
  const d = document.getElementById('confirm-delete');
  d.showModal();
  d.addEventListener('close', () => { if (d.returnValue === 'ok') { /* delete */ } });
</script>
```

Below 600px wide a dialog is a bottom sheet: full width, on the bottom edge, its buttons
sharing the row. `.ui-dialog--center` keeps it centred everywhere; `.ui-dialog--sheet` makes it a
sheet everywhere; `<html data-dialogs="center">` keeps every dialog centred, the helpers' too. An
app's own `.ui-dialog` rule loaded after the bundle wins over the sheet layout. Optional parts: a header with a close button, and a drag handle that closes the
sheet when pulled down (a pointer gesture; the handle is also a button, and Esc and the close
button stay):

```html
<dialog class="ui-dialog ui-dialog--sheet" aria-labelledby="att-title" closedby="any">
  <button class="ui-dialog__handle" type="button"></button>
  <div class="ui-dialog__header">
    <h2 class="ui-dialog__title" id="att-title">Attach</h2>
    <button class="ui-dialog__close" type="button"></button>
  </div>
  <div class="ui-dialog__body">…</div>
</dialog>
```

The handle and close button take their name ("Close") from the string table. `closedby="any"`
lets a tap outside close it, where the browser supports that. Dialogs fade and slide in and out
(`@starting-style`); under reduced motion they change at once.

`.ui-dialog--wide` for forms. (Browsers before Chrome 122, Safari 17.4 and Firefox 120 do not
pass tokens to `::backdrop`, so the scrim behind the dialog is transparent there.) Or use
`ui-components.js` and skip the markup:

```js
await UIComponents.confirm({ title: 'Delete job?', message: 'This cannot be undone.',
                             confirmLabel: 'Delete', danger: true });   // true or false
await UIComponents.alert('Saved.');
await UIComponents.prompt({ title: 'Rename', value: 'draft', placeholder: 'Name' });  // string or null
UIComponents.toast('Settings saved', { kind: 'success', timeout: 4000 });  // 0 keeps it
```

`dismissable: true` lets a press outside the box answer as Cancel (off by default). Without a
`title` or `label`, a confirm or alert is named by its message.

All text is set as text, never HTML, so user input is safe to show.

### Words and languages

Every word `ui-components.js` puts on the page (Cancel, OK, Copy, Copied, Reset to default, ...)
comes from a string table. `ui-theme/locales/en.json` lists the keys and the English defaults.
Seven more ship beside it, one per language (`ar`, `de`, `es`, `fr`, `ja`, `pt`, `zh`), each with
every key. `pt` is European Portuguese and `zh` is Simplified Chinese, so a `pt-BR` or `zh-TW`
page falls back to them. An app that needs Traditional Chinese can ship `locales/zh-tw.json` as an
`extra_files` overlay in `forgeui.json`, since `loadLocale('zh-TW')` looks for `zh-tw.json` before `zh.json`.

The words follow `<html lang>` by themselves: a page in one of the seven gets its file, also when
`lang` changes later. An English page, or one in a language that is not here (Traditional Chinese, `zh-TW`, too), asks for
nothing; nor does a script that was bundled or inlined and so cannot tell where `locales/` is.
To choose yourself (words for the
theme picker too: `theme`, `matchSystem`, `themesCore`, `themesOptIn`):

```js
UIComponents.setStrings({ cancel: 'Annuler', ok: 'OK' });   // merge your own words
await UIComponents.loadLocale('ja');                         // fetch locales/ja.json (true if applied)
```

After `loadLocale()` the page's `lang` is no longer followed; words set with `setStrings()` are kept
when the language follows `lang`, and replaced by a later `loadLocale()`. It changes the words only. It does not set `lang` or `dir`, so an Arabic page sets
`<html lang="ar" dir="rtl">` itself; the `:lang(ar)` rules and the right-to-left layout need both.

```html
<script src="/static/ui-theme/ui-components.js" data-locale="auto" defer></script>  <!-- follows <html lang>, languages you added included -->
<script src="/static/ui-theme/ui-components.js" data-locale="ja" defer></script>    <!-- always this one -->
<script src="/static/ui-theme/ui-components.js" data-locale="off" defer></script>   <!-- English, no request -->
<html lang="fr" data-ui-str-cancel="Annuler">   <!-- or on any element: its subtree uses these words -->
```

The word for a key is the first of: a `data-ui-str-<key>` attribute (kebab-case:
`data-ui-str-copy-failed`) on the element or an ancestor, then `setStrings()` or `loadLocale()`,
then English. `{name}` style placeholders are filled from the call (`resetNamed`: "Reset {name}
to default"). Options passed to a call (`confirmLabel`, `cancelLabel`, `label`) still win.
Locale files are flat JSON objects of strings; keys starting with `$` are metadata. Add a
language by loading any URL: `loadLocale('nl', '/my/nl.json')`. Dates and numbers:
`UIComponents.formatNumber(1234.5)` and `UIComponents.formatDate(date)` use `Intl` in the page's
language (`UIComponents.locale()`).

The layout is right-to-left safe (logical properties throughout) and is tested with long
pseudo-translated words at 320px wide, so words two to three times as long as English fit without
overflowing; give your own text the same room.

## Menu, tooltip, toast

```html
<button class="ui-btn" popovertarget="row-menu">Actions</button>
<div class="ui-menu" id="row-menu" popover>
  <button class="ui-menu__item">Rename</button>
  <button class="ui-menu__item" role="menuitemcheckbox" aria-checked="true">Pinned</button>
  <hr class="ui-menu__separator">
  <button class="ui-menu__item ui-menu__item--danger">Delete</button>
</div>

<button class="ui-btn ui-btn--icon" aria-label="Copy link" data-ui-tooltip="Copy link">⧉</button>
<button class="ui-btn ui-btn--icon" aria-label="Help" data-ui-tooltip="Help" data-ui-tooltip-side="bottom">?</button>

<div class="ui-toasts" role="region" aria-label="Notifications">
  <div class="ui-toast ui-toast--success">Saved</div>
</div>
```

The menu uses the browser's popover API for opening and closing. Opened from its button
(`popovertarget`, `commandfor` or `showPopover({ source })`), it opens below the button, lined up
with the button's start edge, and flips above or to the other side when there is no room (CSS
anchor positioning; `ui-components.js` places it where the browser lacks that). A menu the app
places itself, with its own rule or inline `top`/`left` (a context menu at the pointer), stays
where the app puts it. With
`ui-components.js` loaded it also takes the keyboard: focus moves to the first item (or the checked
one), the arrow keys, Home, End and a typed letter move between items, Tab and choosing an item
close it, Esc closes it and focus goes back to the button. `data-ui-keep-open` on an item keeps the
menu open when it is chosen (a checkbox item). Use `role="menu"` and `role="menuitem"` only for an
application-style menu of commands; a short list of buttons needs no roles. `.ui-popover` is the same
surface for other content (a small form, a picker): it is placed the same way and leaves focus alone.

Tooltips show on hover after a short pause and at once on keyboard focus; the accessible name
comes from `aria-label`. Esc hides one until the pointer leaves or focus moves (WCAG 1.4.13).
`data-ui-tooltip-align="start"` or `"end"` lines it up with an edge near the side of the page.

Toasts come from `UIComponents.toast()`; the markup above is what it builds, plus an icon for the
kind, an optional action and a close button:

```js
UIComponents.toast('Settings saved', { kind: 'success' });            // 4 s
UIComponents.toast('Message deleted', { action: { label: 'Undo', onClick: restore } });   // until acted on or closed
UIComponents.toast('Upload failed', { kind: 'danger', timeout: 0 });  // stays until closed
UIComponents.toastLog();      // [{ message, kind, time }, ...] the last 50, for a "recent notices" view
document.addEventListener('ui-toast', (e) => console.log(e.detail));
```

The region is a manual popover, so toasts show above an open modal dialog; while a bottom sheet
is open they move to the top edge so the sheet's buttons stay free. A toast waits while the
pointer is on it or focus is in it; one with an action stays until it is acted on or closed, so a
keyboard or switch user can reach the button. The words are spoken through a live region that is
on the page from the start (the region itself is a "Notifications" landmark, not a live region).
Below 600px wide they span the screen above the home indicator.

## Progress, spinner, skeleton

```html
<progress class="ui-progress" value="42" max="100" aria-label="Upload"></progress>
<span class="ui-spinner" role="status" aria-label="Loading"></span>
<span class="ui-skeleton" style="width: 60%"></span>
```

Animations stop under reduced motion.

### Progress with cancel

```html
<div class="ui-progress-row" aria-busy="true">
  <div class="ui-progress-row__body">
    <div class="ui-progress-row__head">
      <span class="ui-progress-row__label" id="job-1">Generating images</span>
      <span class="ui-progress-row__value">42%</span>
    </div>
    <progress class="ui-progress" value="42" max="100" aria-labelledby="job-1"></progress>
    <p class="ui-progress-row__detail">Step 13 of 30, about 2 minutes left</p>
  </div>
  <button class="ui-btn ui-btn--ghost ui-btn--sm ui-progress-row__cancel" type="button">Cancel</button>
</div>
```

The cancel button has a slot of its own, after the body (before it in right-to-left).
`data-state="done"`, `"failed"` or `"cancelled"` marks how a finished row ended, with an edge as
well as colour. When the length is unknown, put a `.ui-spinner` in the head instead of the bar;
say what is happening, not only that something is.

## Code block

```html
<figure class="ui-codeblock">
  <figcaption class="ui-codeblock__bar">
    <span>python</span><button class="ui-codeblock__button" type="button"></button>
  </figcaption>
  <pre><code class="hljs">…</code></pre>
</figure>
```

With `ui-components.js` loaded the button copies the code as plain text and shows "Copied". Leave
it empty to get the word for "Copy" in the page's language.

The slab is dark in every theme, light themes too. The base layer maps highlight.js classes to
the syntax tokens; load highlight.js without its own theme stylesheet.

## Chat, empty state, media

The simple form, a stack of bubbles, still works. A full conversation:

```html
<div class="ui-thread" role="log" aria-label="Conversation">
  <div class="ui-separator" role="separator"><span>Monday</span></div>
  <div class="ui-bubble ui-bubble--user" data-run="first">Are we still on?</div>
  <div class="ui-bubble ui-bubble--user" data-run="last">Six o'clock<span class="ui-bubble__meta">09:41</span></div>
  <div class="ui-separator ui-separator--unread" role="separator"><span>New</span></div>
  <div class="ui-message">
    <span class="ui-avatar ui-avatar--sm ui-avatar--assistant" aria-hidden="true">AI</span>
    <div class="ui-bubble ui-markdown">…</div>
  </div>
  <div class="ui-reactions">
    <button class="ui-reaction" type="button" aria-pressed="true" aria-label="Thumbs up, 2, you reacted">
      <span class="ui-emoji--color">👍</span><span class="ui-reaction__count">2</span></button>
  </div>
  <p class="ui-notice">Sam joined the chat</p>
  <div class="ui-bubble ui-bubble--prose ui-markdown">A reply that reads as a page…</div>
  <div class="ui-typing-row" role="status">
    <span class="ui-typing" aria-hidden="true"><span></span><span></span><span></span></span>
    <span class="ui-typing__who">Sam is typing</span>
  </div>
</div>

<button class="ui-jump" type="button" aria-label="Jump to latest, 3 new">
  <svg class="ui-icon" aria-hidden="true"><use href="…/icons.svg#arrow-down"/></svg>
  <span class="ui-count ui-count--accent">3</span>
</button>

<form class="ui-composer">
  <div class="ui-composer__tray">
    <div class="ui-attachment">
      <img class="ui-attachment__thumb" src="…" alt="">
      <span class="ui-attachment__name">photo.jpg</span>
      <button class="ui-attachment__remove" type="button" aria-label="Remove photo.jpg"></button>
    </div>
  </div>
  <div class="ui-composer__row">
    <button class="ui-btn ui-btn--ghost ui-btn--icon" type="button" aria-label="Attach">…</button>
    <textarea class="ui-composer__input" rows="1" aria-label="Message"></textarea>
    <button class="ui-btn ui-btn--primary ui-btn--icon ui-composer__send" aria-label="Send">…</button>
  </div>
</form>
```

- `data-run="first|middle|last"` on consecutive bubbles from one sender tightens the gap and
  squares the corners on the sender's side; a lone bubble needs nothing. The user's bubbles sit
  at the inline end, so they move to the left on a right-to-left page.
- Bubble text takes its direction from its own first letter (`unicode-bidi: plaintext`): an
  Arabic message in an English chat lines up right.
- `--prose` drops the bubble for a long assistant reply: full measure, prose line height.
- `.ui-avatar--assistant` is a rounded square, a person stays round, so who is who reads by shape.
- The composer's field grows with its text up to `--ui-rows` lines (6) and keeps the send slot in
  place; swap the send button for a stop button while a reply streams. The tray hides when empty.
  Where the browser cannot size a field to its content, `ui-components.js` does it
  (`UIComponents.autosize(textarea)`; `.ui-textarea--auto` gets the same for a form field).
- The attachment's remove button is a 44px target even though it draws small.
- `.ui-thread` holds the reading position while older messages load above it (`overflow-anchor`).
  It does not follow new or streaming messages: `UIComponents.followEnd(thread)` from the part
  [chat](parts/chat.md) does, until the reader scrolls up.
- The part [chat](parts/chat.md) runs a whole conversation on this markup: streaming Markdown, thinking,
  tools, versions of a reply. [waits](parts/waits.md) says what a model is doing before its first word, and
  [stage](parts/stage.md) gives the assistant a face that talks.
- A reply that streams into a `role="log"` thread is read out piece by piece unless its bubble
  carries `aria-busy="true"` until it is complete.

An empty state says what is missing, why it matters and what to do next; the `__actions` slot
holds the next step as one or two buttons (`__icon` is optional).

```html
<div class="ui-stack">
  <div class="ui-bubble ui-bubble--user">Hi</div>
  <div class="ui-bubble ui-markdown"><p>Hello! <strong>How can I help?</strong></p></div>
  <span class="ui-typing" role="img" aria-label="Typing"><span></span><span></span><span></span></span>
</div>

<div class="ui-empty">
  <h3 class="ui-empty__title">No jobs yet</h3>
  <p class="ui-empty__desc">Start one to see it here.</p>
  <div class="ui-empty__actions"><button class="ui-btn ui-btn--primary">New job</button></div>
</div>

<img class="ui-media" src="photo.jpg" alt="…">   <!-- follows the theme's media filter -->
```

## Breadcrumbs and pagination

```html
<nav aria-label="Breadcrumb"><ol class="ui-breadcrumbs">
  <li><a href="/">Home</a></li><li><a href="/jobs">Jobs</a></li>
  <li><span aria-current="page">render-12</span></li>
</ol></nav>

<nav class="ui-pagination" aria-label="Pages">
  <a class="ui-btn ui-btn--sm" href="?p=1">Previous</a>
  <a class="ui-btn ui-btn--sm" href="?p=1">1</a>
  <a class="ui-btn ui-btn--sm" href="?p=2" aria-current="page">2</a>
  <a class="ui-btn ui-btn--sm" href="?p=3">Next</a>
</nav>
```

The current page is filled with `--selected`.

## Avatar and chips

```html
<span class="ui-avatar" aria-hidden="true">JL</span>          <!-- --sm, --lg; or an <img class="ui-avatar"> -->
<span class="ui-avatar ui-avatar--assistant" aria-hidden="true">AI</span>   <!-- a bot: rounded square -->
<span class="ui-chip">python <button class="ui-chip__remove" aria-label="Remove python"></button></span>
<button class="ui-chip" aria-pressed="true">Pinned</button>  <!-- a selectable chip -->
```

## Disclosure (accordion) and drawer

```html
<details class="ui-details" name="settings" open>
  <summary>General</summary>
  <div class="ui-details__body">…</div>
</details>
<details class="ui-details" name="settings"><summary>Advanced</summary><div class="ui-details__body">…</div></details>

<dialog class="ui-drawer" id="filters" aria-labelledby="filters-title">  <!-- --start: at the inline start -->
  <form method="dialog"><h2 id="filters-title">Filters</h2>… <button class="ui-btn">Done</button></form>
</dialog>
<script>document.getElementById('filters').showModal();</script>
```

Details elements with the same `name` open one at a time.

## Fieldset, file input, long tables

```html
<fieldset class="ui-fieldset"><legend>Upload</legend>
  <input class="ui-input" type="file">
</fieldset>

<div class="ui-table-wrap ui-table-wrap--scroll" tabindex="0" role="region" aria-label="Log"
     style="--ui-table-max-h: 320px">
  <table class="ui-table ui-table--sticky">…</table>     <!-- the header row stays put -->
</div>
```

A wrapper that can scroll (sideways on a phone, or `--scroll`) takes `tabindex="0"`, `role="region"`
and an `aria-label`: keyboard users can then focus it and scroll with the arrow keys, and screen
readers announce what it holds.

## Pages a framework draws

`ui-components.js` fills in words, names and states on the elements it finds. A framework that owns the
page (Vue, React, NiceGUI) may write over that, or never let the script see the element. Then write the
finished markup yourself; the CSS needs nothing else. `<html data-ui-js>` must be there, because
without it the buttons only the script can fill are hidden: the script sets it, or you do.

| Component | What the finished element has |
|---|---|
| Close, handle, back, clear, dismiss buttons | `type="button"` and `aria-label` ("Close", "Back", "Clear", "Dismiss") |
| Copy button | its word as text, or an `aria-label`; for two seconds after a press `data-copied="true"`, or `"failed"` |
| Setting that differs from its default | `data-modified` on `.ui-setting`; in the reset button the text "Reset to default" and `aria-label="Reset Port to default"` |
| Setting being saved | last in `.ui-setting__control`: `<span class="ui-setting__status" data-state="saving">Saving…</span>`, then `data-state="saved"` |
| Setting not saved | the same span with `id` and `data-state="error"`; on the control `aria-invalid="true"` and that id in `aria-describedby` |
| Field with an error | after the control `<span class="ui-error" id="port-error">Must be at least 1.</span>`; on the control `aria-invalid="true"` and that id in `aria-describedby` |
| Save bar | no `hidden` while something waits; the count in `.ui-savebar__text`; `aria-busy="true"` on Save while it saves; `data-state="error"` on the bar with the reason as its text |
| Settings page | on `.ui-settings-page`: `data-ui-ready`, and `data-open` while a phone shows a section; `data-current` on that `.ui-settings-pane`; `aria-current="page"` on its link |
| Dialog | `aria-labelledby` its title, `aria-describedby` its text |

Whatever the app reads out loud goes through `UIComponents.announce(text)`, which works beside any
framework. So do `confirm()`, `toast()`, `layers`, the parts and everything else that makes its own elements.

## Printing and high contrast

The runtime prints a dark theme in a light one (`data-print-theme` on the script tag changes
it), and the component layer hides the side nav, toasts, menus, drawers and tooltips in print
and keeps cards, tables and callouts in one piece. Under `prefers-contrast: more` lines take the
control-edge strength and tertiary text the secondary tier, in every theme.

## Unprefixed helpers in the base layer

`ui-theme-base.css` also keeps a few unprefixed helpers that older apps rely on: `.num` and
`.tnum` (tabular figures), `.stat-value`, `.slider-value`, `.kicker`, `.divider`,
`.divider--dashed`, and the reduced-motion hooks `.ambient` and `.skeleton`. New code uses the
`ui-` names (`.ui-num`, `.ui-kicker`, `.ui-divider`, `.ui-skeleton`). If the app already has a
class with one of these names, its own rule wins when it is at least as specific and loads
later.

