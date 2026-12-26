# Replacing code of your own with a part

For an app that already has its own menus, PIN page, resizers or log view. One part at a time: each step ends
with the app's tests passing and a commit in the app's own repository. ThemeForge never reaches into the app;
the app holds a copy of the files it uses.

## Before the first part

1. **Name what the app takes** in `forgeui.json`. An app without that file: `python -m forgeui init --dest <folder of the copy>`.

   ```json
   { "dest": "static/ui-theme", "version": "2.3", "adapters": [], "parts": ["menus", "lock"], "test": ["python -m pytest -q"] }
   ```

2. **Look first, then update**, from a ThemeForge checkout:

   ```
   python -m forgeui refresh ../my-app --check     # what would change; writes nothing
   python -m forgeui refresh ../my-app             # one commit on its dev branch, after its tests pass
   ```

   Is `dev` checked out in another worktree? Then it stops; `--branch my-work` puts the commit on that branch,
   which has to be there already (`git branch my-work dev`).
   A copy that somebody edited is refused by name. Move that edit into the app's own files, then run it again.
3. **Load the part.** `python -m forgeui head --manifest ../my-app/forgeui.json --prefix /static/ui-theme` prints the tags in
   the right order: part stylesheets before `ui-theme.css`, part scripts after `ui-components.js`. An app that builds its
   head with `head_html_from_manifest()` has them already.
4. **An offline cache list** (service worker) needs the new files too, and a new cache name.

## Which part for what

| What the app has now | Part | What to keep |
|---|---|---|
| a PIN or password page, an idle timer | `lock` | the server's check, its sessions and its throttle: compare them with the five points in `lock.md` |
| hand-built menus, right-click menus, a command palette, key handlers | `menus` | the actions; each becomes one `run` |
| a draggable divider, dialogs people resize | `panes` | nothing; bring an old size over once (below) |
| floating or docked panels, minimised pills | `windows` | the content |
| a lightbox | `viewer` | the list of pictures and your own buttons |
| a character, voice or model strip | `picker` | the records and what a choice does |
| drag to reorder, a sortable or filtered table | `lists` | the call that saves the order |
| drop zones, paste, upload rows | `files` | the upload address; the server's own checks |
| a log view, download rows, reconnect code | `live` | the socket or the polling |
| typing dots, spinners with words, "loading model" lines | `waits` | what the server reports: each phase becomes one `set` |
| a chat with a model: streaming, scrolling, regenerate, tool chips | `chat` | the stream, the stored messages; your own Markdown can stay (`markdown`) |
| a pulsing circle or picture for a voice bot | `stage`, `rigs`, `animals` | the player and the states you have; the button around it stays |
| a talking character whose voice has no word timings | `lips` | your player; copy `vendor/headaudio/` once and pass the stage the voice's Web Audio node |
| a picture, a video or weather behind or over a character | `scenes`, `stage` | your own pictures and videos: `scene('back', video)` |
| a character that should do something special when asked | `motion`, `stage` | where the finished character is stored (`onSave`) |
| a still bot picture that should talk | `maker`, `stage` | your upload, your keys and your image service; the maker calls them through two functions |
| a set-up wizard, API key fields | `forms` | the checks on the server |
| a page layout people arrange | `board` | the stored items |
| panels or regions marked on a picture | `frames` | the stored records; steps [below](#a-frame-editor-of-your-own) |

## Each part

1. Read the part's one page in the copy (`parts/<name>.md`), not its script.
2. Put it beside the old code, on the same data. Compare by hand: mouse, keyboard only, a phone width.
3. Delete the old code **in the same commit**, its styles and its words too. Search for the old class names and ids.
4. Carry stored choices over once:

   ```js
   const old = localStorage.getItem('sidebar-width');
   if (old) { UIComponents.split(root).set(parseInt(old, 10)); localStorage.removeItem('sidebar-width'); }
   ```

5. Run the app's tests, then `python scripts/themeforge/check.py`. Commit in the app's repository.

Something missing? If two apps would want it, add it to ThemeForge and refresh. If only this app wants it, keep
it in this app's own files. Never edit the copy.

## A frame editor of your own

An older editor that calls back for every change (`select`, `shape`, `split`, `merge`, `add`, `remove`) becomes one `onChange` with the whole list. The records stay the same, so nothing stored has to change:

1. Replace the editor's element with an empty `<div>` and call `frames()` with the same picture, size and records.
2. In `onChange` write the list into your page record in one step (`record.panels = panels`) and save as before. Drop your own undo: the editor has one.
3. `reading_idx` is set from the order of the list. Your buttons for left-to-right or right-to-left call `editor.order()`; an order list beside the picture calls `editor.move(from, to)`.
4. Send your page's `keydown` to `editor.key(event)` if shortcuts should work without a click on the picture first; it returns true when it used the key, and leaves the keys of a text field alone.
5. When another picture is shown call `destroy()` and make a new one.

## An app without `ui-components.js`

Parts stand on it, so load it first. It changes nothing on a page by itself except elements that carry `ui-` classes.
Check a page that has them, then add the parts.

## Undo

Each refresh is one commit and each part another. `git revert` the one that went wrong; the others stay.
