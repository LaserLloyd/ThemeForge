# Working on @@NAME@@

- `web/ui-theme/` is a copy of ThemeForge. **Never edit it.** What it offers: `web/ui-theme/parts/index.md`, then the one page of the
  part you need. Do not read its scripts and stylesheets.
- Before you write a menu, a dialog, a list, a drop zone or a log view, look there. Missing in the app: add its name to `parts` in
  `forgeui.json`, commit, and run `python -m forgeui refresh <this folder>` from a ThemeForge checkout.
- Styles of this app: `web/app.css`, only with `var(--...)` names. Script of this app: `web/app.js`.
- Every route goes through `Handler.answer()` in `app.py`. A new one needs a session unless it is named in `OPEN`, and it is named there
  only when it gives away nothing.
- A change to a stored file raises its `version`, and the code still reads the older one.
- Done means: `python -m unittest discover -s tests` and `python scripts/themeforge/check.py` (there after the first refresh) pass, and the page was looked at with the
  keyboard alone and at phone width.
- Work goes to `dev`. `main` is what people run.
