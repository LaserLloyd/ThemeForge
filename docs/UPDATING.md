# Updating

An app holds a copy of `ui-theme/` and never edits it, so updating is replacing the copy.
Two tools do that safely, with the same guarantees (verified files, no overwriting of hand edits):
`python -m forgeui vendor` for repositories that keep a `forgeui.json` (the `themeforge` package; see
[THEME_SYSTEM.md](THEME_SYSTEM.md)), and `ui-theme/update.py` for apps without pip.

## With the Python package

```
pip install --upgrade "themeforge @ git+https://github.com/LaserLloyd/ThemeForge@v2.4.0"   # the release your forgeui.json accepts (from the tag until it is on PyPI)
python -m forgeui vendor                      # write the new copy (VERSION last)
python -m forgeui vendor --check              # CI: exit 1 when the copy drifted
python -m forgeui vendor --source ThemeForge-2.4.0.zip   # offline: a release zip, wheel, archive or folder
```

`--check` fails on a different version, a stale, edited or missing file, a `files.json` that is
missing or does not match the source, a missing or changed overlay, or settings that name a theme the bundle does not have. A hand-edited bundle file is
refused unless you pass `--force`: move the edit into an overlay (`extra_files`, e.g.
`adapters/<app>-extra.css`) first. Overlays are never appended into bundle files.

### Moving from 2.3 to 2.4

Nothing to change. Three parts are new, `stage`, `rigs` and `maker`: add them to `parts` in `forgeui.json` if you want a
character that talks ([directions](parts/stage.md)), and `maker` if people should make their own ([directions](AVATARS.md)).

### Moving from 2.2 to 2.3

2.3 adds and does not rename. Raise `"version"` in `forgeui.json` to `"2.3"` and update the copy.

- **Ten more parts.** An app that names `parts` keeps getting only those; add the new ones it needs. An app
  that names neither `files` nor `parts` gets them all, about 260 kB on disk that no page loads by itself.
- **An offline cache list** should add the parts the app loads.
- **Replacing code of your own** with a part: [ADOPTING.md](ADOPTING.md) has the order that works.

### Moving from 2.1 to 2.2

2.2 adds and does not rename. Raise `"version"` in `forgeui.json` to `"2.2"` and update the copy.

- **Switches look different:** the knob holds a tick when on and a cross when off. The markup is
  the same; a screenshot test that shows a switch needs a new picture.
- **Outlined and flat Quasar buttons** in the positive, negative, info and warning colours use the
  text shade, so they are readable on light themes. Remove a rule of your own that did this.
- **`parts/` is new:** windows, a picture viewer and touch gestures as separate files. Nothing loads
  them until your page does. An app that names `files` in `forgeui.json` does not get them until it
  names `parts` too; an app that names neither gets them all. Say `"parts": []` for none.
- **An offline cache list** that names the bundle's files should add the parts the app loads.

## Many repositories at once: `refresh`

`forgeui vendor` updates one app from inside it. If you look after several, run this from a
ThemeForge checkout instead:

```
python -m forgeui refresh ../app-one ../app-two --check          # what would change; writes nothing
python -m forgeui refresh ../app-one ../app-two                  # from what this checkout has committed
python -m forgeui refresh ../app-one --source v2.4.0             # from a release
```

Each repository gets one commit on its `dev` branch (`--branch` names another) with the parts its
`forgeui.json` asks for, `forgeui.lock.json` (version, commit and a checksum of every copied file),
`docs/UI.md` with directions for that app, a short section in its README and
`scripts/themeforge/check.py`. The work happens in a temporary worktree, and the commands under
`"test"` must pass before the branch moves. A repository that fails, has uncommitted changes, holds a
copy edited by hand or says `"hold"` is left exactly as it was, and the others go on. Nothing is
pushed or tagged. To go back, revert the commit.

The app needs no ThemeForge afterwards, not even in its tests:

```
python scripts/themeforge/check.py              # is the copy whole, unedited and as the lock says?
python scripts/themeforge/check.py --release    # also refuse a copy of an unreleased build
```

The copy describes itself in `app.json` (its parts, adapters and settings), so an app installed
without its repository can build its page head from it:
`forgeui.head_html_from_manifest("<dest>/app.json")`.

An app with a lock file is updated only this way: `update.py` stops and says so. An app that copied
the files by hand, with no manifest, is taken over when every file in the copy is one that
ThemeForge had at some time. The keys are in
[THEME_SYSTEM.md](THEME_SYSTEM.md#the-manifest-forgeuijson).

### Moving from 2.0 to 2.1

2.1 adds and does not rename: every token, class, icon, theme slug and locale key of 2.0 is still
there with the same meaning. Raise `"version"` in `forgeui.json` to `"2.1"`, run
`python -m forgeui vendor`, and look at the app, because some values moved:

- **Controls are 4px taller** (40px for a default button or field, 32 and 48 for the small and
  large sizes), and larger again on a touch screen. `<html data-density="compact">` gives back the
  2.0 sizes; set it on one panel instead of `<html>` to keep a dense table dense. The density
  sizes are absolute: on Slate, whose own sizes are smaller, `compact` makes controls taller.
- **Radii follow each theme's shape** (`--radius-control`, `--radius-container`, `--radius-sheet`).
  An app rule that set `border-radius` on a `ui-` class and loads after the bundle still wins.
- **Font sizes are in rem**, the same pixel sizes at the browser's default text size, larger when
  the reader has asked for larger text. A fixed `font-size` on `<html>` in the app scales them all
  (`html { font-size: 62.5% }` makes control text 8.75px: remove it or set `--fs-*` yourself).
- **Dialogs are bottom sheets below 600px wide.** The rule weighs one class, so an app rule on
  `.ui-dialog` loaded after the bundle still decides (a dialog the app centres stays centred).
  `ui-dialog--center` keeps one dialog centred; `<html data-dialogs="center">` keeps all of
  them centred, the `confirm()`/`prompt()` helpers' too.
- **Toasts are in the top layer,** above an open modal dialog, with a close button. While a
  bottom sheet is open they move to the top edge, clear of its buttons. A toast with an action
  stays until it is acted on or closed (pass `timeout` to change that). The region is no longer a
  live region (`role="region"`, named "Notifications"); toasts are spoken through a separate
  live region that stays on the page. Code that looked for `.ui-toasts` in `<body>` may find it
  inside the open dialog instead.
- **Menus open next to their button** when they are opened from it (`popovertarget`,
  `commandfor`, `showPopover({source})`) and the app has not placed them: a menu the app
  positions with its own rule, or with inline `top`/`left` (also when written in its `toggle`
  handler), stays where the app puts it, as in 2.0. Menus also move focus to their first item.
- **`[hidden]` now hides any `ui-` element,** a `.ui-btn` included; before, the component's own
  `display` won and the element stayed visible. This includes an app's own classes that start
  with `ui-`.
- **Light themes say `color-scheme: only light`,** so a browser's forced dark mode leaves them alone.
- **Pointing icons mirror on right-to-left pages** (arrows, chevrons, send, reply, undo, external
  link, sign out). The rule has no specificity: any `transform` the app sets on the icon (its own
  flip, a rotated disclosure chevron) replaces it, so nothing is flipped twice; such an app
  rule must include the flip itself where it wants one. `ui-icon--no-mirror` keeps an icon as drawn.
- **Icons need the `ui-icon` class for their stroke width.** The sprite's symbols no longer carry
  a `style` attribute (a strict `style-src` policy blocked it); `.ui-icon` sets
  `stroke-width: var(--icon-stroke, 2)`. An `<svg>` that uses the sprite without the class draws
  1px lines.
- **Four themes changed colour.** Midnight Gold, Glacier and Forest fill the primary button with
  their signature colour and a dark label (it was a dark fill weaker than a pressed toggle);
  Paper's actions, links and focus ring are blue-black ink instead of red, so Primary no longer
  looks like Delete. Screenshots and tests that pinned those colours need updating.
- **The JavaScript helpers speak the page's language.** When `<html lang>` is `ar`, `de`, `es`, `fr`,
  `ja`, `pt` or `zh`, `ui-components.js` fetches that file from `locales/` by itself (one small
  request) and "Cancel", "Copy" and the theme picker's words are no longer English. Words set with
  `setStrings()` are kept, and an app that calls `loadLocale()` decides alone.
  `data-locale="off"` on the script tag keeps English and asks for nothing.
- **Page resets no longer break the parts.** After `* { margin: 0 }` a dialog stays centred, and after
  `button { background: none }` hover and press are still drawn. An app rule on the bare element
  (`dialog { margin: 40px }`) therefore no longer moves a `.ui-dialog`: write it for `.ui-dialog`.
- **Wide tables and code blocks can be reached with Tab** while they overflow, so the arrow keys
  scroll them.
- **Without `ui-components.js`,** buttons that only it can fill and name (an empty copy, clear,
  reset or close button) are not shown. One with text or an `aria-label` stays.
- **Quasar buttons and tabs keep their labels as written** (`adapters/quasar.css`); Quasar's own
  uppercase is off. A button with an `uppercase` class keeps it; for a class of your own, or for all
  of them, set `text-transform: uppercase` in a rule loaded after the adapter.

A service worker or offline cache list that names the bundle's files should add the language files
the app's pages use, and `ui-layered.css`, `ui-layered-nobase.css` or `ui-icon-masks.css` if the app
loads them.

**Moving to `ui-layered.css` with a reset of your own:** an unlayered reset
(`* { margin: 0; padding: 0 }`) beats every component there, because no layer wins over a rule
outside one. Put the reset in a layer declared first, before the stylesheet is linked:
`@layer reset, tf.base, tf.components, tf.themes; @layer reset { * { margin: 0; padding: 0 } }`.
An app with element styles of its own loads `ui-layered-nobase.css` instead, which leaves the
base layer out.

### Moving from 1.x to 2.0

The distribution is now `themeforge`, and two edits go together: the install requirement changes
its name from `forgeui @ git+…` to `themeforge @ git+…@v2.4.0`, and `"version"` in `forgeui.json`
changes to `"2.3"` (a `1.x` pin refuses a 2.x bundle). Keep the old name with the new tag and pip
or uv refuses the tree:

```
uv:   Package metadata name 'themeforge' does not match given name 'forgeui'
pip:  .dist-info directory 'themeforge-2.4.0.dist-info' does not start with 'forgeui'
```

That error means "rename the requirement", not "the tag is broken". Swap the package once:
`pip uninstall forgeui`, then the install line above, then the `"version"` change and `vendor`.
Nothing in the bundle is renamed. `sync_theme.py install` is gone; an app it used to update gets a
`forgeui.json` (`python -m forgeui init --dest static/ui-theme`) or uses `update.py` below.

If `pip uninstall forgeui` ran after `themeforge` was installed, it deleted files both packages
share. Then `python -m forgeui` fails with `No module named forgeui.__main__` while `pip list` shows
`themeforge 2.4.0`. Recover with:

```
pip install --force-reinstall "themeforge @ git+https://github.com/LaserLloyd/ThemeForge@v2.4.0"
```

## With update.py

```
python3 static/ui-theme/update.py            # install the latest release
python3 static/ui-theme/update.py --check    # report only; exits 1 when an update exists or the copy is damaged
python3 static/ui-theme/update.py --verify   # no network: is this copy whole and unaltered?
python3 static/ui-theme/update.py --ref v2.4.0   # a specific release (or a branch or commit)
```

(On Windows, `python` or `py` instead of `python3`.) It needs Python 3.9 or newer and nothing
else.

From 2.0, `update.py` with no `--ref` (and no `--source`) stops before a major release. It prints
`<old> -> <new> is a major release`, then says to read `CHANGELOG.md` and rerun with
`--ref v<new>`; `--check` reports the update as a major. An explicit `--ref` or `--source` is the
deliberate yes. This applies to copies that already carry 2.0's `update.py`. A copy still running
a 1.x `update.py` moves to 2.0 without a question, which is safe because 2.0 removes nothing from
the bundle; the guard protects the next major.

A copy can also be newer than the latest release (taken from a checkout, or from a version that is
not published yet). `update.py` then says `this copy is <old>, newer than the latest published
release`, changes nothing and exits 0, with `--force` too. Name the older release with `--ref` to go
back to it.

## What it does

1. Learns the newest version from the repository's `main` branch (one small file), then
   downloads that release tag's archive from GitHub. If that tag is not published yet it says
   so and stops (`--ref main` installs the development tree instead).
2. Reads only the archive's `ui-theme/` folder into memory. Links, devices and paths that
   would leave the folder are refused; nothing is extracted to disk.
3. Checks every file against the new `files.json` (SHA-256), and refuses an incomplete or
   altered download.
4. Compares the installed copy with its own `files.json`. A bundle file that was edited by hand
   stops the update, with the list of files, unless you pass `--force`. Line endings do not
   count: a checkout that turned the files into CRLF is still unedited.
5. Writes new and changed files (each one atomically), removes files an older version had and
   the new one does not, and leaves every other file in the folder alone, so an app's own file
   there survives.
6. Prints the old and new version and the changed files.

Run it again any time: it is safe to repeat, and an up-to-date copy is left untouched. A copy with
a file missing is never called up to date; running it again completes it.

## What the checksums prove

`files.json` travels inside the download, so it proves the files arrived complete and
unaltered, and that the installed copy was not edited. The short hash in `VERSION` is computed from
the contents of all the other files, so two versions mixed in one folder are found too. It does not prove where they came
from: that rests on HTTPS to `github.com`. To fix exactly what you get, pin a release tag
(`--ref v2.4.0`) and review the diff in your app's version control after updating, like any
vendored code.

## After updating

- **Caching.** Pages pick up the new files on the next load only if the folder is served with
  `Cache-Control: no-cache` (or `max-age=0`), or if the URLs carry a content hash
  (`ui-theme.css?v=<hash>`). The most common "the update did nothing" is a cached file.
- **Read the changelog** ([`CHANGELOG.md`](../CHANGELOG.md)). Patch and minor releases never
  remove or rename a token; a major release may, and says which.
- **Commit the new copy** with the app.
- New themes in a release appear in an app's picker only when the app lists them in
  `data-themes`, except core themes when `data-themes` is omitted.

## Other ways

- **git:** clone this repository (`--depth 1`), copy `ui-theme/` over the app's copy.
- **degit:** `npx degit LaserLloyd/ThemeForge/ui-theme#v2.4.0 static/ui-theme --force`.
- **CDN:** apps that load the files from jsDelivr update by changing the pinned version in the
  URL: `https://cdn.jsdelivr.net/gh/LaserLloyd/ThemeForge@v2.4.0/ui-theme/ui-theme.css`.
  Never pin `@main`: the CDN caches it for up to 12 hours.
- **Offline:** copy a release archive (`.tar.gz`) to the machine and run
  `python3 update.py --source <archive> --dest static/ui-theme` with the `update.py` from the
  archive's `ui-theme/` folder; `--source` also takes an unpacked `ui-theme/` folder.

## Troubleshooting

| Message | Meaning |
|---|---|
| `edited by hand: ...` | A bundle file in the copy changed. Move the change into the app's own CSS, then rerun with `--force`. `--check` reports it as "updating needs --force". `forgeui vendor` says "refusing to overwrite files edited by hand" and `--check` prints `DRIFT edited ...`. |
| `asks for ...` (forgeui) | The source bundle's version is outside the manifest's `version` (or `--version`). Upgrade or pin `forgeui`, or change the manifest on purpose. |
| `the source failed verification` (forgeui) | The zip, wheel or folder given to `--source` is incomplete or altered; nothing was written. |
| `not a ui-theme folder` | `--dest` points at a folder with other files and no `VERSION`. Pick an empty or new folder. |
| `<old> -> <new> is a major release` | `update.py` stopped before a major release (2.0 and later). Read `CHANGELOG.md`, then rerun with `--ref v<new>`. |
| `does not match given name 'forgeui'` (uv), `does not start with 'forgeui'` (pip) | The requirement still says `forgeui` and the tag is 2.x. Rename it to `themeforge`; the tag is fine. See [Moving from 1.x to 2.0](#moving-from-1x-to-20). |
| `newer than the latest published release` | The copy is ahead of the newest release. Nothing to do; `--ref v<older>` goes back on purpose. |
| `DAMAGED ...`, `the copy is not whole` | A file is missing or changed. Run `update.py` again; `--force` replaces changed files. Without a readable `files.json` every file that differs counts as changed. |
| `this copy holds chosen files only` | The app's `forgeui.json` names `files` or `adapters`: update with `python -m forgeui vendor`. |
| `the same version number, but another build` | The copy was made from a development tree of this version. Run `update.py` to install the released build. |
| Browser console: `ThemeForge: ui-components.js is ... but ...` | The page mixes files of two versions: a stale cache, or half a copy. Reload without the cache, then check the copy with `--verify` or `forgeui vendor --check`. |
| `cannot verify HTTPS certificates` | A python.org build on macOS: run "Install Certificates.command" from its folder in Applications. |
| `HTTP 404` | Wrong `--ref`: no such tag, branch or commit. |
| `<urlopen error ...>` | No network access to github.com (proxy, firewall, offline). |
| `could not write ...` | A file is locked (an editor, a running server on Windows). Close it and rerun. |

`"name": "My App"` in `forgeui.json` is what the app is called in the pages a refresh starts (`docs/UI.md`, `README.md`). Without it that is the name of the repository.
