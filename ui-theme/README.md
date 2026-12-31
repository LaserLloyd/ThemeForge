# ui-theme 3.0.0

The look for web apps, and nothing else: thirteen colour themes, a theme picker, design tokens, a base
element layer and a text standard. Plain CSS and one small script; no build step, no dependencies.
Source and full docs: https://github.com/LaserLloyd/ThemeForge

Ready-made parts (buttons and dialogs, a chat, tables, charts, a viewer, talking characters) are a
separate kit that carries this look inside it: https://github.com/LaserLloyd/CoreForge. An app that
takes CoreForge does not need this folder as well.

**Do not edit anything in this folder.** It is replaced whole on every update. Keep your
app's own styles in your app's own CSS files.

## Files

| File | What it is | How to load it |
|---|---|---|
| `ui-theme.js` | the runtime: applies the saved theme before first paint, fills pickers, `window.UITheme` | classic blocking `<script>`, first thing in `<head>` |
| `ui-theme-base.css` | element defaults (body type, links, focus ring, scrollbars, selection), text tiers `.ui-text-*`, markdown `.ui-markdown` | `<link>` **before** your CSS |
| `ui-theme.css` | the colour tokens of every theme | `<link>` **after** your CSS |
| `adapters/quasar.js`, `adapters/quasar.css` | NiceGUI / Quasar apps only | JS right after `ui-theme.js`, CSS right after `ui-theme.css` |
| `adapters/tailwind.css` | Tailwind CSS v4 apps: `bg-surface-2`, `text-fg`, ... | `@import` it after `tailwindcss` |
| `adapters/tailwind-v3.preset.js` | Tailwind CSS v3: the same names as a preset | `presets: [require(...)]` in `tailwind.config.js` |
| `themes.json` | the theme list, for server-side code | not loaded by pages |
| `update.py` | installs, updates and checks this folder | `python ui-theme/update.py` (`--verify`: is this copy whole?) |
| `VERSION`, `files.json` | version and file checksums | not loaded |

## Wire it into a page

```html
<head>
  <script src="/static/ui-theme/ui-theme.js"
          data-themes="purple,midnight-gold,glacier,forest,paper,daylight"
          data-default="auto"
          data-default-dark="midnight-gold"
          data-default-light="daylight"
          data-storage-key="myapp.theme"></script>
  <link rel="stylesheet" href="/static/ui-theme/ui-theme-base.css">
  <!-- your stylesheets here -->
  <link rel="stylesheet" href="/static/ui-theme/ui-theme.css">
</head>
<body>
  <select data-ui-theme-picker aria-label="Theme"></select>
</body>
```

1. The script is a plain, blocking `<script>` first in `<head>`: never `type="module"`,
   `defer` or `async`. It reads its settings from its own tag and paints the theme before
   the page shows, so there is no flash.
2. `ui-theme-base.css` loads before your CSS, so your rules win.
3. `ui-theme.css` loads after your CSS, so no old variable of yours can shadow a token.

Use the tokens in your own CSS: `background: var(--surface-1); color: var(--text-primary);
border: 1px solid var(--border-default);`. Every token is listed in `docs/TOKENS.md` of the repository.

## Update

`python ui-theme/update.py` installs the latest release; `--check` only reports; `--verify` checks
this copy without the network; `--ref v3.0.0` pins a version.
