# Overview: icons, page setup, themes and the folder

The longer product description, the icon notes, the theme list and the folder contents that used to sit in the README.

<p align="center">
  <img src="images/specimen-glacier.png" width="900" alt="ThemeForge specimen board in the Glacier theme: switches, checkboxes, buttons, form fields and surface tokens">
  <br><sub>The specimen board in the Glacier theme: every control and surface token, with the theme picker along the top.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="images/specimen-high-contrast.png" alt="The same specimen board in the High Contrast theme"><br><sub>High Contrast: the same components with a yellow primary and heavier outlines.</sub></td>
    <td width="50%"><img src="images/specimen-slate.png" alt="The same specimen board in the Slate theme"><br><sub>Slate: a neutral grey-blue theme from the same tokens.</sub></td>
  </tr>
</table>

ThemeForge is a drop-in CSS theme system for web apps that an AI coding agent installs in
one step: thirteen colour themes (dark, OLED black, light, a neutral default and a high-contrast
pair, with automatic dark mode from the OS setting), a theme picker, design tokens, a base element layer, text standards,
ready-made component classes and 117 outline icons that take the theme's colours. MIT-0 licensed: use it any way you like, nothing to credit or keep. Plain CSS and a small script in one folder,
`ui-theme/`. No build step, no dependencies, any framework. The Python package is the
**`themeforge`** distribution (a wheel; you `import forgeui` and run `python -m forgeui`), installed from the git
release tag until it is published on PyPI; the repository, the `ui-theme/` folder and every token and class keep
the ThemeForge names, so nothing an app depends on changes with the name.

![On, off, selected and disabled controls in every theme](images/gallery.png)

See every component in every theme in [`specimen/index.html`](../specimen/index.html) (serve the
repository with `python3 -m http.server` and open `/specimen/`).

**Using an AI agent?** Point it at [`AGENTS.md`](../AGENTS.md): "Add ThemeForge to this app
following AGENTS.md in https://github.com/LaserLloyd/ThemeForge". Or hand it the release zip,
which holds the folder, `AGENTS.md`, the docs, tokens and examples in one download:
**[ThemeForge.zip](https://github.com/LaserLloyd/ThemeForge/releases/latest/download/ThemeForge.zip)**
(always the newest release; each one is also on the
[releases page](https://github.com/LaserLloyd/ThemeForge/releases) as `ThemeForge-<version>.zip`).
Tell it: "Unzip ThemeForge.zip and add the theme to this app following its AGENTS.md."

## Icons, not emoji

Emoji used as icons look cheap and ignore the theme. The folder carries 117 outline icons
(drawn for ThemeForge, MIT-0 like the rest) in one sprite: the ones the LaserLloyd
apps (DisPatch, MailForge, StudioForge, ChatForge, CrucibleForge and the rest) use. They take the
text colour and the theme's stroke weight, so every theme has the same set in its own colours,
and the high-contrast pair draws them heavier:

![The 117 icons](images/icons.svg)

```html
<button class="ui-btn"><svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#trash"/></svg>Delete</button>
```

`UIComponents.iconFor('🗑️')` returns `'trash'`, so an app that used emoji can switch mechanically.
NiceGUI apps keep their Material names: `ui.button(icon=forgeui.quasar_icon('delete_forever'))`
draws `trash`. Emoji people type stay emoji. The names, both maps and the three emoji styles are in
[`docs/ICONS.md`](ICONS.md); to find the emoji an app still draws, see
[Moving an app over](ICONS.md#moving-an-app-over).

## Add it to your pages

In every page's `<head>` (change `/static/ui-theme` to the folder you chose):

```html
<script src="/static/ui-theme/ui-theme.js"
        data-themes="purple,midnight-gold,glacier,forest,paper,daylight,high-contrast,high-contrast-light"
        data-default="auto" data-default-dark="midnight-gold" data-default-light="daylight"
        data-storage-key="myapp.theme"></script>
<link rel="stylesheet" href="/static/ui-theme/ui-theme-base.css">
<link rel="stylesheet" href="/static/ui-theme/ui-components.css">
<!-- your stylesheets -->
<link rel="stylesheet" href="/static/ui-theme/ui-theme.css">
```

and a picker wherever you like: `<select data-ui-theme-picker aria-label="Theme"></select>`.
Build with tokens (`var(--surface-2)`, `var(--text-secondary)`) and classes
(`ui-btn ui-btn--primary`, `ui-card`, `ui-switch`). Full guide: [`AGENTS.md`](../AGENTS.md).
Works in current Chrome, Edge, Firefox and Safari (2024 or newer).

With the `themeforge` package installed in your app's environment (Python apps), the same tags come from the manifest:

```python
import forgeui
forgeui.mount(app, "/static/ui-theme", folder="static/ui-theme")   # FastAPI or NiceGUI: serves your vendored copy (with overlays), no-cache
head = forgeui.head_html_from_manifest("forgeui.json", prefix="/static/ui-theme")   # the <head> tags
```

How the manifest, versions and overlays work: [`docs/THEME_SYSTEM.md`](THEME_SYSTEM.md).

## Themes

| | Theme | Kind | |
|---|---|---|---|
| ![](images/swatch-purple.svg) | Purple | dark | Violet accent and soft lavender text on deep indigo. The base theme. |
| ![](images/swatch-midnight-gold.svg) | Midnight Gold | OLED | Warm gold on true black. |
| ![](images/swatch-glacier.svg) | Glacier | OLED | Ice-blue text and actions on true black. |
| ![](images/swatch-forest.svg) | Forest | OLED | Pale sage and lichen with bark browns on true black. |
| ![](images/swatch-paper.svg) | Paper | light | Warm parchment, ink-brown text, a serif for prose. |
| ![](images/swatch-daylight.svg) | Daylight | light | Clean white with a blue accent. |
| ![](images/swatch-slate.svg) | Slate | dark | The neutral professional default: grey-blue, steel accent, dense but calm. |
| ![](images/swatch-high-contrast.svg) | High Contrast | dark | White on black, yellow actions, 7:1 text, solid colours. |
| ![](images/swatch-high-contrast-light.svg) | High Contrast Light | light | Black on white, blue actions, 7:1 text, solid colours. |
| ![](images/swatch-electric-yellow.svg) | Electric Yellow | dark, opt-in | Acid yellow on graphite. |
| ![](images/swatch-laserlloyd.svg) | LaserLloyd | dark, opt-in | Laser blue on graphite; pairs with LaserLloyd Light. |
| ![](images/swatch-laserlloyd-light.svg) | LaserLloyd Light | light, opt-in | The light partner of LaserLloyd. |
| ![](images/swatch-night-red.svg) | Night Red | OLED, opt-in | Low blue light: ember text on black, zero blue in any colour. |

The first nine are the core set an app offers by default; the opt-in four appear only when an
app lists them. The slugs for `data-themes` are in [`docs/THEME_SYSTEM.md`](THEME_SYSTEM.md#the-themes).
Every theme passes a contrast audit
([`docs/contrast-report.md`](contrast-report.md)): body text at 7:1, secondary text at
4.5:1 on every surface, control edges and on/off states at 3:1. On, selected and disabled
states read by shape as well as colour in every theme. More in
[`docs/THEMES.md`](THEMES.md), including how to add your own theme.

## What is in the folder

| File | |
|---|---|
| `ui-theme.js` | the runtime: applies the saved theme before first paint, follows the OS light/dark setting with `data-default="auto"`, fills pickers, syncs tabs, exposes `window.UITheme` |
| `ui-theme-base.css` | element defaults, focus ring, scrollbars, reduced motion, text tiers, `.ui-markdown`, highlight.js colours |
| `ui-components.css` | buttons, fields, checkboxes, radios, switches, cards, badges, callouts, banners, tabs, segmented controls, toolbars, tables, list rows, search, dialogs and bottom sheets, menus, tooltips, toasts, progress, code blocks, chat parts (thread, bubbles, composer, reactions), an app shell and a phone tab bar |
| `ui-layered.css`, `ui-layered-nobase.css`, `ui-icon-masks.css` | optional: the stylesheets in cascade layers, with and without the element defaults; every icon as a CSS mask |
| `ui-theme.css` | the tokens of all thirteen themes (about 26 KB gzipped) |
| `ui-components.js` | optional: themed `confirm()`, `alert()`, `prompt()` and toasts, copy-to-clipboard, inline validation, settings rows, icon and emoji helpers, translatable words (`locales/`) |
| `icons.svg`, `icons.json` | 117 outline icons in one sprite, and their names, labels, and the emoji and Material Icons names each replaces (license in `icons-LICENSE.txt`) |
| `locales/` | the words `ui-components.js` shows, in eight languages (en, ar, de, es, fr, ja, pt, zh) |
| `adapters/` | NiceGUI/Quasar, Tailwind CSS v4 and v3 |
| `update.py` | installs and updates the folder, checking every file (apps without pip); `python -m forgeui vendor` does the same from a manifest |
| `ui-theme.d.ts` | TypeScript declarations for `window.UITheme` and `window.UIComponents` |
| `themes.json`, `VERSION`, `files.json`, `README.md` | the theme list, version, checksums, and usage notes |

## Used by

- [StudioForge](https://github.com/LaserLloyd/StudioForge): a GPU LLM server over llama.cpp
  with an OpenAI-compatible API and a web dashboard
- [DisPatch](https://github.com/LaserLloyd/DisPatch_Chat): self-hosted chat for a household
  and its AI agents

## Read more

- [ThemeForge: a drop-in CSS theme system an AI agent installs in one step](https://www.laserlloyd.com/projects/themeforge-a-drop-in-css-theme-system-an-ai-agent-installs-in-one-step/),
  the article on how it was built and why
- [laserlloyd.com](https://www.laserlloyd.com/): the other projects

## License details

[MIT-0](../LICENSE) (MIT No Attribution): use, copy, change, sell or ship any of it, the icons
included, with no conditions at all. Nothing has to be credited and no notice has to be kept. The
icons were drawn for ThemeForge, so no third-party license comes with them. Releases up to 1.4.0
were MIT, and 1.3.0 and 1.4.0 carried Lucide icons under ISC; update to drop both. The font stacks
name Inter, JetBrains Mono, Space Grotesk and Archivo; none are bundled, and every stack falls back
to system fonts.

One library by someone else is in the repository, outside the bundle: `vendor/headaudio/`, MIT, for the optional part
[lips](parts/lips.md). An app that ships that folder ships its `LICENSE` with it.
