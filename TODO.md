# To do on dev

What is left as of 2026-12-26, for whoever picks this up. `dev` is ahead of `main` by everything under
"Not released yet" in [CHANGELOG.md](CHANGELOG.md). Edit `src/`, `tools/` and `forgeui/`, never `ui-theme/`: it is built.
Nothing on `dev` is half done. Take a line out of this file when it is finished.

## Where the checks stand

Code commit `02c1eb1`: every CI job passed (unit tests, real Chrome by mouse and keyboard, Windows, the oldest
Python, screenshots). After it only this file was added, and that was checked with the quick commands alone.
The code that is only on `dev` had one review with nine findings, all fixed. **The fixes in `02c1eb1` had no second review.**

```
python3 tools/sync_theme.py build && python3 tools/sync_theme.py check
python3 tools/check_contrast.py --fail-on any > /dev/null
python3 -m unittest discover -s tests
python3 tests/run_browser_tests.py        # needs Chrome or Chromium
python3 tests/run_pages_in_browser.py     # needs Chrome or Chromium
gh workflow run ci.yml --ref dev          # all of it, with Windows and screenshots
git diff 2be0ece..HEAD -- src/parts src/ui-theme.d.ts forgeui     # what a review has to read
```

## Must do before a release

1. **Version number.** Everything still says 2.4.0, which is released with other contents. The owner picks the number (the
   additions make it a minor one). Files: `CHANGELOG.md` ("Not released yet" becomes the number and date) and every place
   `tools/sync_theme.py check` names when they differ. Done when: `check` says ok and `python3 -m forgeui --version` gives the new number.
2. **Look over the last fixes.** `git show 02c1eb1`: `ui-viewer.js` (`update`), `ui-files.js` (`shut`), `ui-lists.js`
   (`target`), `ui-menus.js` (`data`). Done when: someone other than the writer has read them.
3. **A real phone.** `src/parts/ui-stage.js`, `src/parts/ui-menus.js`, `specimen/face.html`. Never run on one. Done when, on an iPhone and an Android phone:
   the face starts after one tap, listens, moves its mouth with a voice and stays smooth for five minutes; an open menu
   stays when the keyboard goes away; a list row can be dragged after a long press. The microphone needs https.
4. **Safari and Firefox.** The checks run in Chrome only. Done when `specimen/` pages open with no error in the console in
   both, and menus, drag and drop, the viewer, the frame editor and the face work by hand. Look first at `:modal`,
   popovers, `AudioWorklet` and `ClipboardItem`.

## Later: never tried for real

5. **A live image service for the avatar maker.** `forgeui avatar` and `src/parts/ui-maker.js` are tested with
   made-up answers only. Unknown: whether the service takes a picture as a data address, and how long and dear one avatar is.
   Done when: one real picture has become a working character, and wrong answers and time-outs gave a clear message. A call can cost money: ask the owner first.
6. **Lips from real voices.** `vendor/headaudio`, `src/parts/ui-stage.js`. Tried with test sounds only. Done when: two or three
   voices from a speech engine look right, and the manual offset is noted in `docs/parts/stage.md` if one is needed.

## Later: not built

7. **Lists: no keyboard way to drop onto a target.** `src/parts/ui-lists.js` (`onto`, `onDrop`). The docs tell apps to offer
   a menu item. Done when: a selected row can be sent to a target by keyboard, and it is announced.
8. **Lists and pickers in a grid: up and down go one place, not one row.** `src/parts/ui-lists.js`, `src/parts/ui-picker.js`. Done when: Alt+Down moves to the row below.
9. **Picker:** vertical, or a wrapping grid with group headings; faces drawn by the app; items that stay in place; state dots of
   the app's own. `src/parts/ui-picker.js`. Done when: each is an option with a line in `docs/parts/picker.md` and a test in `tests/parts-kit.js`.
10. **Several waiting lines at once.** `src/parts/ui-waits.js`. Done when: two waits in one chat run and end on their own.
11. **"Click to unmute" hint** when the browser blocks sound. `src/parts/ui-stage.js`. Done when: a blocked start shows the hint and one tap starts the sound.
12. **Movement maker records one slider at a time, and marks play no sound.** `src/parts/ui-motion.js` (`take`). Done when: two sliders record in one take, and a mark can name a sound that plays in the preview.
13. **Several characters in one scene, and export to video.** `src/parts/ui-stage.js`. `stage.pose(clip, ms)` draws one moment, so an
    export can step through it. Done when: two characters share one clock, and a clip saves as a file that plays.
