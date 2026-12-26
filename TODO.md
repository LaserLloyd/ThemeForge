# To do on dev

What is left as of 2026-12-26, for whoever picks this up. `dev` is ahead of `main` by everything under
"2.4.1" in [CHANGELOG.md](CHANGELOG.md). Edit `src/`, `tools/` and `forgeui/`, never `ui-theme/`: it is built.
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

The number is set: **2.4.1**. Pushing `dev` to `main` publishes it and makes the tag `v2.4.1`, so the install lines in the docs
that name that tag work only from then on. The owner says when.

2. **Look over the last fixes.** `git show 02c1eb1`: `ui-viewer.js` (`update`), `ui-files.js` (`shut`), `ui-lists.js`
   (`target`), `ui-menus.js` (`data`). Done when: someone other than the writer has read them.
3. **A real phone.** `src/parts/ui-stage.js`, `src/parts/ui-menus.js`, `specimen/face.html`. Never run on one. About ten
   minutes for each phone. Done when every "see" below holds on an iPhone and on an Android phone.
   1. On a computer on the same Wi-Fi, in this repository (needs `openssl` and Python 3.14 or newer), run this and leave
      it running. It serves the repository to your network, so do it at home.
      ```
      openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj /CN=phone-test -keyout /tmp/phone.key -out /tmp/phone.crt && python3 -m http.server 8443 --tls-cert /tmp/phone.crt --tls-key /tmp/phone.key
      ```
   2. On the phone, open `https://ADDRESS:8443/specimen/face.html`, with the computer's address for `ADDRESS`. Accept
      the warning (iPhone: Show Details, then visit the website; Android: Advanced, then Proceed). Turn silent mode off.
   3. Tap **Talk**, once. See and hear: the mouth moves with the notes, the words appear, the button says Stop.
   4. Tap **Microphone** and allow it. Say a sentence of two seconds or more, then pause; try three. See: the button
      stays pressed and the head nods after a sentence (not after every one). If it only nods after another tap on the
      page, write that down. If it says "No microphone here" although you allowed it, the phone does not accept this
      certificate: use one it trusts (`docs/parts/stage.md`, "On a phone").
   5. Tap **Microphone** off. For five minutes tap **Talk** each time it ends, changing the character now and then. See:
      no stutter, no freeze, no crackle.
   6. Open `https://ADDRESS:8443/specimen/kit.html`. Tap the "Find" box under the lists so that the keyboard comes up,
      then, without closing it, scroll up to "Menus and commands" and tap **Menu**. See: the menu opens and stays by its
      button while the keyboard goes away (if the keyboard stays, close it with its own key: the menu stays).
   7. In the list under "No handles here", swipe up quickly: the page scrolls and the order stays. Then rest a finger
      on a row for a moment until it lifts, and move it to the bottom. See: it follows the finger and stays there.
   8. Note anything that failed with the phone and its system version. Stop the server with Ctrl+C.
4. **A real Safari.** On 2026-12-26 the WebKit engine (26.5, the Linux build in Playwright's container image), not
   Safari itself, ran clean, as did Firefox 153: `tests/runtime.html`, every `specimen/` page without a console error,
   and menus, list dragging, the viewer, the frame editor and the face with a test sound, all headless and by script.
   Done when, in Safari on a Mac or an iPhone, the `specimen/` pages open without an error in the console and those five
   work by hand. Only a real one shows: sound you can hear and that it starts after a tap, a real microphone, fingers
   on the screen, the iPhone's keyboard, and copying a picture from the viewer.

## Later: never tried for real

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
14. **Frame editor: a click on empty ground takes the keys away.** `src/parts/ui-frames.js`. The focus goes to the page,
    so N, Ctrl+Z and the other keys do nothing until a frame is pressed again (seen in Chromium and Firefox). Done when:
    after a click on empty ground N still adds a frame.
