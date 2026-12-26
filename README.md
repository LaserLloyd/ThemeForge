# ThemeForge

A CSS theme system for web apps: thirteen themes, a theme picker, design tokens, ready-made components and 118 icons, in one folder you copy into your app.

<p align="center">
  <img src="docs/images/specimen-glacier.png" width="900" alt="ThemeForge specimen board in the Glacier theme: switches, checkboxes, buttons, form fields and surface tokens">
</p>
<p align="center">
  <img src="docs/images/specimen-daylight.png" width="496" alt="The same specimen board in the light Daylight theme">
  <img src="docs/images/phone-glacier.png" width="144" alt="Chat parts on a phone in the Glacier theme: search, message bubbles, reactions and an offline banner">
  <img src="docs/images/phone-daylight.png" width="144" alt="The same chat parts on a phone in the Daylight theme">
</p>

## Why ThemeForge

- Your app looks the same in every theme, and each theme passes a contrast check, so text stays readable.
- Nothing to build and nothing to load at run time: plain CSS and one small script, any framework.
- Every app that uses it carries an identical, checksum-verified copy, and a one-line check tells you when one has drifted.
- Adding it to an app is a short, fixed list of steps, written out for people and for coding assistants in [`AGENTS.md`](AGENTS.md).

## Features

**Thirteen themes.** Dark, OLED black, light, a neutral default and a high-contrast pair, plus four opt-in themes. The picker saves the choice before first paint, follows the OS light or dark setting, and keeps tabs in sync. Body text is 7:1, secondary text 4.5:1 ([contrast report](docs/contrast-report.md)).

**Tokens and components.** Colours, surfaces and text tiers are CSS variables (`var(--surface-2)`). Buttons, fields, switches, cards, tabs, tables, dialogs, menus, toasts and an app shell are classes (`ui-btn ui-btn--primary`). Adapters cover NiceGUI and Tailwind CSS v3 and v4.

**Bigger parts, each in its own file.** Windows people can move, resize, dock and minimise to pills, a full-screen picture viewer with zoom and swipe, a frame editor for panels and crops, a PIN page, menus and a command palette, a character bar, split panes, sortable lists, file drop, live logs, a chat with streaming replies, waiting animations and more. An app takes only the ones it uses, and each comes with a page of directions short enough to hand to a coding assistant: [parts](ui-theme/parts/index.md).

**A new app starts complete.** `python -m forgeui new ../my-app` writes a small server with a PIN lock, a page made of parts, tests and the files that keep its copy up to date: [starting a new app](docs/NEW_APP.md). An app that already has its own menus or PIN page: [replacing it with a part](docs/ADOPTING.md).

**One verified copy per app.** `python -m forgeui vendor` writes the folder from a `forgeui.json` manifest and `vendor --check` exits 1 on drift, so CI can fail when a copy is edited or stale. Apps without pip use `update.py`, which checks every file against a checksum list; `update.py --verify` checks a copy without the network. With several apps, `python -m forgeui refresh` updates them all from one checkout and keeps an update only where the app's own tests pass: [updating](docs/UPDATING.md#many-repositories-at-once-refresh).

**Additionally:**
- 118 outline icons in one sprite that follow the theme colours: [icons](docs/ICONS.md)
- Themed `confirm()`, `alert()`, `prompt()` and toasts that speak the page's language, eight of them built in: [components](docs/COMPONENTS.md)
- Every theme as W3C design tokens for design tools: [`tokens/`](tokens/)
- TypeScript declarations for `window.UITheme` and `window.UIComponents`
- Guides for Flask, FastAPI, Django, Vite, React, Vue, Svelte, NiceGUI, Tailwind and Electron: [integrations](docs/INTEGRATIONS.md)
- A ready-made settings page with search, named "Advanced" drop-downs and one save bar, made for desktop and phone: [settings page](docs/COMPONENTS.md#settings-page), [picture](docs/images/settings-page.png)
- A specimen page showing every component in every theme: [`specimen/index.html`](specimen/index.html); a call with a talking character, the size of a phone: [`specimen/face.html`](specimen/face.html)
- A read-only Docker preview of the specimen: [Docker](docs/deploy/docker.md)

## Quick start

Run this from your app's root folder (Python 3.9 or newer, no git, no pip):

<!-- install:start -->
Run from the app's root folder (Python 3.9 or newer; change `static/ui-theme` to the folder
you chose):

```
python3 -c "import urllib.request as u,sys;sys.argv=['update.py','--dest','static/ui-theme'];exec(u.urlopen('https://raw.githubusercontent.com/LaserLloyd/ThemeForge/v2.4.2/ui-theme/update.py').read())"
```

On Windows use `python` (or `py`) instead of `python3`; the line is the same in PowerShell,
cmd and bash. It runs the installer from the tagged release v2.4.2, which fetches the latest
release from GitHub, checks every file against its checksum list and writes the folder. Later updates are
`python3 static/ui-theme/update.py`. Offline: download a release archive (`.tar.gz`) elsewhere,
then run `python3 update.py --source <archive> --dest static/ui-theme` with the `update.py` from
its `ui-theme/` folder. If you were handed `ThemeForge.zip` (the release zip), unzip it and copy its
`ui-theme/` folder into the app, or run
`python3 ThemeForge-<version>/ui-theme/update.py --source ThemeForge-<version>/ui-theme --dest static/ui-theme`.
<!-- install:end -->

Then add this to every page's `<head>` and a picker wherever you like:

```html
<script src="/static/ui-theme/ui-theme.js"
        data-themes="purple,midnight-gold,glacier,forest,paper,daylight,high-contrast,high-contrast-light"
        data-default="auto" data-default-dark="midnight-gold" data-default-light="daylight"
        data-storage-key="myapp.theme"></script>
<link rel="stylesheet" href="/static/ui-theme/ui-theme-base.css">
<link rel="stylesheet" href="/static/ui-theme/ui-components.css">
<link rel="stylesheet" href="/static/ui-theme/ui-theme.css">
<select data-ui-theme-picker aria-label="Theme"></select>
```

Your page now follows the OS light or dark setting, and the picker switches themes. Windows, Linux and macOS, the Python package and Docker are in the [install guide](docs/install.md). To see everything first, serve the repository with `python3 -m http.server` and open `/specimen/`.

If you work with a coding assistant, [`AGENTS.md`](AGENTS.md) holds the same steps written out for it.

## Requirements

Python 3.9 or newer to install (the theme itself needs none). Works in current Chrome, Edge, Firefox and Safari (2024 or newer). Version 2.2.0: see the [changelog](CHANGELOG.md).

## Documentation

| | |
|---|---|
| [Install](docs/install.md) | Windows, Linux, macOS, upgrade and uninstall |
| [Overview](docs/overview.md) | Page setup, the theme list, the folder contents, icons, who uses it |
| [`AGENTS.md`](AGENTS.md) | Add the theme to an app, step by step |
| [Theme system](docs/THEME_SYSTEM.md) | Token rules, versioning, vendoring |
| [Tokens](docs/TOKENS.md), [Components](docs/COMPONENTS.md), [Text](docs/TEXT.md) | Every token, class and text style |
| [Themes](docs/THEMES.md), [Icons](docs/ICONS.md) | Design notes, adding a theme, the icon set |
| [Integrations](docs/INTEGRATIONS.md), [Updating](docs/UPDATING.md) | Frameworks, pinning, checksums |
| [New app](docs/NEW_APP.md), [Adopting a part](docs/ADOPTING.md) | A starter that is easy to update; swapping your own code for a part |
| [Docker preview](docs/deploy/docker.md), [Contributing](CONTRIBUTING.md), [Changelog](CHANGELOG.md) | |

## How it compares

As of December 2026, from each project's own documentation.

| | ThemeForge | Bootstrap | Pico CSS | Open Props | daisyUI |
|---|---|---|---|---|---|
| What it is | Themes, tokens, components, icons | CSS and JavaScript toolkit with dozens of components | Styles for HTML elements | CSS custom properties | Component plugin for Tailwind CSS |
| Ready-made components | Yes | Yes | Styles the elements themselves | No components (a normalize sheet is included) | Yes, 68 |
| Themes included | 13, with a theme picker | Light and dark; custom colour modes are possible | Light and dark, and 20 theme colours in its version picker | Not applicable | 35 |
| Light and dark mode | Automatic from the OS, plus 13 themes | Both; dark is switched on with a `data-bs-theme` attribute | Light and dark, automatic from the OS | The normalize sheet supports both | Light and dark are on by default, and a theme can be flagged as the default for the OS dark setting |
| Build step needed | No | No, a CDN link works | No for the basic setup | No | No with its CDN files, which load Tailwind's browser script; otherwise Node.js and Tailwind CSS |
| Works without classes | No, uses `ui-` classes | No, components use classes | Yes, class-less version | Not applicable | No, class names such as `btn` |

Bootstrap is the better pick when you want dozens of components with their JavaScript, started from a CDN link. Pico CSS is the better pick when you want clean styling of plain semantic HTML with little markup. Open Props is the better pick when you want only design tokens and will write every component yourself. daisyUI is the better pick when you build with Tailwind CSS and want themed components on top of it. [Bulma](https://bulma.io/) is the better pick when you want a CSS-only framework of components with an automatic dark mode, from one CSS file. Choose ThemeForge when you want many themes, a theme picker and matching components and icons. A utility-first tool such as Tailwind CSS suits you better when you would rather style each element in your markup.

## License and contact

[MIT-0](LICENSE): use, copy, change, sell or ship any of it, the icons included, with no conditions. Details in [docs/overview.md](docs/overview.md#license-details). Articles and other projects: [laserlloyd.com](https://www.laserlloyd.com/).

## Recent updates

- **2.4.2:** The picker can stand as a column or a grid with group headings, and there are fixes for chats in WebKit, for a talking character that is talked over, and for a warning from the lips part. Nothing is renamed.
- **2.4.1:** Sortable lists move several rows and drop onto a folder or a bin, and menus, drop zones, the viewer and the frame editor got fixes from use in real apps. Nothing is renamed.
- **2.4.0:** A character that talks (parts `stage` and `rigs`): a picture or a rig in a circle that listens, thinks and speaks with your audio. The part `maker` and `python -m forgeui avatar` make one from a single picture.
- **2.3.0:** Twelve more parts (frame editor, board, chat, waiting animations, menus and command palette, panes, PIN page, character bar, sortable lists, file drop, live logs, forms in steps) and `python -m forgeui new` to start an app. Nothing is renamed: [upgrade notes](docs/UPDATING.md#moving-from-22-to-23).
- **2.2.0:** Switches that show a tick or a cross, a ready-made settings page, windows and a picture viewer as separate parts, and one command that updates several apps. Nothing is renamed: [upgrade notes](docs/UPDATING.md#moving-from-21-to-22).
- **2026-12-23 (2.1.0):** Taller controls that suit touch screens, menus that open beside their button, toasts with Undo, and ready-made chat and list parts. Built-in words follow the page's language, code diffs are readable in every theme, and the updater says plainly when a copy is damaged or already newer than the latest release. Some values move, so read [the upgrade notes](docs/UPDATING.md#moving-from-20-to-21).
- **2026-10-22 (2.0.1):** The licence holder's name in the licence files. No code change.
- **2026-10-21 (2.0.0):** MIT-0, ThemeForge's own icons, eight languages, and the Python distribution renamed to `themeforge`.

Everything older is in the [changelog](CHANGELOG.md).
