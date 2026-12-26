# To do on dev

What is left as of 2026-12-26, for whoever picks this up. `dev` is ahead of `main` by everything under
"2.4.1" and "2.4.2" in [CHANGELOG.md](CHANGELOG.md). Edit `src/`, `tools/` and `forgeui/`, never `ui-theme/`: it is built.
Nothing on `dev` is half done. Take a line out of this file when it is finished.

## Where the checks stand

All of these pass before a change is pushed; the browser suite also runs in Firefox and in the WebKit engine
([CONTRIBUTING.md](CONTRIBUTING.md), "The loop"). The full CI has the state of the last push:

```
python3 tools/sync_theme.py build && python3 tools/sync_theme.py check
python3 tools/check_contrast.py --fail-on any > /dev/null
python3 -m unittest discover -s tests
python3 tests/run_browser_tests.py        # needs Chrome or Chromium
python3 tests/run_pages_in_browser.py     # needs Chrome or Chromium
gh workflow run ci.yml --ref dev          # all of it, with Windows and screenshots
```

## Must do before a release

The number is set: **2.4.2**. Pushing `dev` to `main` publishes it and makes the tag `v2.4.2`, so the install lines in the docs
that name that tag work only from then on. The owner says when.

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
      button while the keyboard goes away (if the keyboard stays, close it with its own key: the menu stays). Turn the phone
      with a menu open, and scroll a little so that the address bar goes: the menu stays by its button.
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

6. **Lips from real voices: one look.** Measured with synthetic voices ([docs/parts/lips.md](docs/parts/lips.md)). Done
   when: a person has watched it once with sound on real speakers.
7. **New in 2.4.2, seen by scripts only.** Done when a person has done each once:
   1. An iPhone and an Android phone hold a character's sound back: its button "Turn on sound" shows, and one tap starts the
      sound ([docs/parts/stage.sound.md](docs/parts/stage.sound.md)).
   2. "Save as video" in the movement maker gives a file that plays, in Safari too, or the button is not there.
   3. A lock with `save: false`: a browser and a password manager do not offer to save the PIN, and a screen reader can use it.
   4. A file dragged from the desktop: onto each of two `targets`, and beside them with `dropGuard()` on; the page stays.

## Later: not built

8. **The viewer says nothing when the browser will not start a video.** `src/parts/ui-viewer.js` (`mediaFor`). The hint "Turn on
   sound" belongs to the stage only (`bot.blocked`, `src/parts/ui-stage.js`). Done when: a video whose `play()` the browser
   refuses shows a button on the picture, one tap starts it, and a test with a refused `play()` proves both.
