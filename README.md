# ThemeForge

The look for web apps, and nothing else: 13 colour themes, a theme picker, design tokens, a base element
layer and a text standard. Plain CSS and one small script. No build step, no dependencies, MIT-0.

Copy one folder, `ui-theme/`, into an app. Its page then follows the reader's light or dark setting, remembers a
choice, and every colour in your own CSS comes from a token that each theme fills and that passes a contrast check.

**Want ready-made parts as well** (buttons and dialogs, a chat with its message box, tables, charts, a viewer,
talking characters)? That is [CoreForge](https://github.com/LaserLloyd/CoreForge). It carries this look inside it, so
an app takes one or the other, not both. Up to 2.6.3 the two were one kit under this name; see "From 2.x" below.

## The themes

| | Theme | Name in `data-themes` | Ground |
|---|---|---|---|
| <img src="docs/images/swatch-purple.svg" width="220" alt="Purple"> | **Purple** | `purple` | dark |
| <img src="docs/images/swatch-midnight-gold.svg" width="220" alt="Midnight Gold"> | **Midnight Gold** | `midnight-gold` | oled |
| <img src="docs/images/swatch-glacier.svg" width="220" alt="Glacier"> | **Glacier** | `glacier` | oled |
| <img src="docs/images/swatch-forest.svg" width="220" alt="Forest"> | **Forest** | `forest` | oled |
| <img src="docs/images/swatch-paper.svg" width="220" alt="Paper"> | **Paper** | `paper` | light |
| <img src="docs/images/swatch-daylight.svg" width="220" alt="Daylight"> | **Daylight** | `daylight` | light |
| <img src="docs/images/swatch-slate.svg" width="220" alt="Slate"> | **Slate** | `slate` | dark |
| <img src="docs/images/swatch-high-contrast.svg" width="220" alt="High Contrast"> | **High Contrast** | `high-contrast` | dark |
| <img src="docs/images/swatch-high-contrast-light.svg" width="220" alt="High Contrast Light"> | **High Contrast Light** | `high-contrast-light` | light |
| <img src="docs/images/swatch-electric-yellow.svg" width="220" alt="Electric Yellow"> | **Electric Yellow** | `electric-yellow` | dark |
| <img src="docs/images/swatch-laserlloyd.svg" width="220" alt="LaserLloyd"> | **LaserLloyd** | `laserlloyd` | dark |
| <img src="docs/images/swatch-laserlloyd-light.svg" width="220" alt="LaserLloyd Light"> | **LaserLloyd Light** | `laserlloyd-light` | light |
| <img src="docs/images/swatch-night-red.svg" width="220" alt="Night Red"> | **Night Red** | `night-red` | oled |

## Install

```
python3 -c "import urllib.request as u,sys;sys.argv=['update.py','--dest','static/ui-theme'];exec(u.urlopen('https://raw.githubusercontent.com/LaserLloyd/ThemeForge/v3.0.0/ui-theme/update.py').read())"
```

or copy the folder `ui-theme/` from a [release](https://github.com/LaserLloyd/ThemeForge/releases) into the app.
Then, in the page:

```html
<head>
  <script src="/static/ui-theme/ui-theme.js"
          data-themes="purple,midnight-gold,glacier,forest,paper,daylight"
          data-default="auto" data-default-dark="midnight-gold" data-default-light="daylight"
          data-storage-key="myapp.theme"></script>
  <link rel="stylesheet" href="/static/ui-theme/ui-theme-base.css">
  <!-- your stylesheets here -->
  <link rel="stylesheet" href="/static/ui-theme/ui-theme.css">
</head>
<body>
  <select data-ui-theme-picker aria-label="Theme"></select>
</body>
```

The script is a plain, blocking `<script>` first in `<head>` (never `defer`, `async` or `type="module"`): it paints
the theme before the page shows. `ui-theme-base.css` goes before your CSS so your rules win; `ui-theme.css` goes
after it so none of your old variables shadows a token. [`ui-theme/README.md`](ui-theme/README.md) has the rest.

In your own CSS use the tokens, never a colour: `background: var(--surface-1); color: var(--text-primary);
border: 1px solid var(--border-default);`. Every token, by group: [`docs/TOKENS.md`](docs/TOKENS.md). What each
theme measures: [`docs/contrast-report.md`](docs/contrast-report.md). The same values for design tools, in the
W3C format: [`tokens/`](tokens/).

## Update

`python static/ui-theme/update.py` takes the latest release; `--check` only reports; `--verify` says whether the
copy is whole. Nothing in the folder is yours to edit: it is replaced whole.

## From 2.x

Up to 2.6.3 this repository was the whole kit: the look, more than a hundred parts, the `forgeui` tool. From 3.0.0
the parts and the tool are [CoreForge](https://github.com/LaserLloyd/CoreForge) and this is the look alone.

- **An app that uses parts** (`ui-components.js`, anything under `ui-theme/parts/`, `forgeui.json`): move to
  CoreForge. Its folder keeps its name and every file its path. `update.py` stops before 3.0.0 on its own, because
  it is a major release; do not pass `--ref v3.0.0` here, that would take the parts away. See CoreForge's
  `docs/UPDATING.md`, "Moving from ThemeForge 2.x to CoreForge 3.0".
- **An app that uses only the colours**: `python static/ui-theme/update.py --ref v3.0.0`. The four files it loads
  keep their names and every token keeps its name.

Releases up to `v2.6.2` stay where they are, with everything in them.

## Where a theme is made

In CoreForge, which holds the one source of every theme (`src/css/`) and the tools that check it. This repository's
`ui-theme/`, `tokens/` and `docs/` are written from there (`python tools/sync_theme.py theme --out <this checkout>`)
and are never edited here. To propose a theme or a change to one, open it against CoreForge.

## Recent updates

- **3.0.0, in work:** The look alone. The parts and the tools are CoreForge now. Themes, tokens, the base layer and the theme script are unchanged from 2.6.3.

## License

MIT-0: no conditions, no attribution needed. See [LICENSE](LICENSE).
