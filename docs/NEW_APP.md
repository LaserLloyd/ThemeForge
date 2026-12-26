# Starting a new app

```
python -m forgeui new ../my-app --name "My app" --git
cd ../my-app
python app.py --set-pin
python app.py                 # http://127.0.0.1:8000
python -m unittest discover -s tests
```

The app runs with Python 3.9 or newer and nothing installed. `--git` makes the repository with a `dev` branch and lets
`refresh` write the lock file and the directions; it needs a ThemeForge checkout. Without it you get the files only.

| File | What it is | Whose |
|---|---|---|
| `app.py` | the server: pages, JSON, a session checked on every request | yours |
| `pinlock.py` | PIN hashing, a throttle, sessions; a PIN set while the app runs holds at once | yours |
| `web/index.html` `app.js` `app.css` | the page, made of parts | yours |
| `web/sw.js` `manifest.webmanifest` `icon.svg` | installs on a phone, opens offline to a clear message | yours |
| `web/ui-theme/` | the copy of ThemeForge | generated, never edited |
| `forgeui.json` | which parts and themes the app takes | yours |
| `forgeui.lock.json` `docs/UI.md` `scripts/themeforge/check.py` | what the copy is, directions, a check | generated |
| `tests/test_app.py` | the lock, the data, the copy | yours |
| `AGENTS.md` | the rules below, for a coding assistant | yours |

## What keeps an app easy to update

1. **Yours and generated never mix.** Nothing under `web/ui-theme/` is edited. A change for every app goes into ThemeForge; a change
   for this app goes into `web/app.css` and `web/app.js`.
2. **Name what you use.** `parts` in `forgeui.json` lists the parts; what they need comes along. Short lists make small updates.
3. **Page head from data.** `app.py` builds the tags from `forgeui.json`, so a new part is one word in `forgeui.json` and a refresh.
4. **Only tokens for colour and size.** `var(--surface-2)`, never `#1b2030`. A new theme then works on the day it comes.
5. **Only what is written down.** Use the classes, options and events in a part's page. Do not reach into its inner elements.
6. **One commit for an update.** `refresh` runs the commands under `"test"` first and leaves the app as it was when they fail.
7. **`dev` first, then `main`.** `refresh` writes to `dev`. `check.py --release` in the release job refuses a copy of an unreleased build.
8. **Data beside the code, not in it.** `data/` is not in git. Stored files carry a `version` number and are read by code that knows the older ones.

## Adding and updating

```
# another part: add its name to "parts" in forgeui.json, commit, then from a ThemeForge checkout
python -m forgeui refresh ../my-app
```

`docs/UI.md` in the app then lists the part and its page of directions.

## Before the app leaves your own computer

It listens on `127.0.0.1` only. `--host` opens it to a network and refuses to start without a PIN. Name each address it is
reached by with `--allow-host`. On anything but a trusted home network put it behind HTTPS (a reverse proxy or a private
network such as a VPN) and start it with `--https`, so the cookie is sent encrypted only. A PIN keeps people in the house out of the app; it is not a
reason to put the app on the open internet.

## With FastAPI, Flask or NiceGUI

Keep `pinlock.py`, `web/` and `forgeui.json`; replace the request handling. The one rule that matters: the session check runs before
**every** route, sockets included, and names the few open ones.

```python
OPEN = ("/web/", "/api/session", "/api/unlock", "/manifest.webmanifest", "/sw.js")

@app.middleware("http")
async def locked(request, call_next):
    path = request.url.path
    if path != "/" and not path.startswith(OPEN) and not lock.valid(request.cookies.get("myapp_session")):
        return JSONResponse({"error": "locked"}, status_code=401)
    return await call_next(request)
```

Give the cookie a name of the app's own: browsers share cookies between every port of one computer. An HTTP middleware does not see WebSockets: check the cookie in each socket route before `accept()`.
