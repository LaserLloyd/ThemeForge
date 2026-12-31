# Changelog

Versions follow [Semantic Versioning](https://semver.org/). A release is a git tag `vX.Y.Z`;
`ui-theme/VERSION` and `UITheme.version` carry the same number. Token names are the public
API: removing or renaming one is a major version. From 2.6.1 on, each round of additions and fixes raises
the last number; the middle one is kept for a round that asks something of an app.

## 3.0.0

In work. **ThemeForge is the look alone from here.** The parts, the templates, the character engine, the tools and `forgeui` are
[CoreForge](https://github.com/LaserLloyd/CoreForge), which carries this look inside it. A major release because of what leaves the
folder, not because of any name: every theme, every token and the four files a page loads for the look are as they were in 2.6.3.

- **In `ui-theme/` now:** `ui-theme.js`, `ui-theme.css`, `ui-theme-base.css`, `themes.json`, `adapters/`, `update.py`, `README.md`,
  `VERSION`, `files.json`. Gone from here, and in CoreForge: `ui-components.js`, `ui-components.css`, `ui-layered*.css`,
  `ui-icon-masks.css`, `icons.*`, `locales/`, `parts/`, `ui-theme.d.ts`, `changes.json`.
- **An app that uses parts** moves to CoreForge and keeps its folder and every path in it. `update.py` stops before this release
  by itself; passing `--ref v3.0.0` to it would take the parts away.
- **An app that uses only the colours** updates as before.
- This repository no longer holds sources, tests or the Python package. `ui-theme/`, `tokens/` and the pages in `docs/` are written
  by CoreForge's build (`python tools/sync_theme.py theme --out <checkout>`), from the one source of the themes.
- The changes of 2.6.3 below were made here before the split and are in CoreForge 3.0.0.

## 2.6.3

Characters: a second round of the maker and the stage, and the first soft parts. Fixes for Windows. Nothing is renamed or removed; every
addition is off until an app turns it on. No app uses the character additions yet: they were tried on the kit's own pages and in its
checks, in Chromium on Linux and on Windows.

- **`maker`:** builds a character in steps an app can follow (`maker.build.md`), from drawn pictures of the same face (`maker.drawn.md`),
  and from a picture with a place in it: the place stands still, the figure lies on it, a tail or other loose piece hangs on a part of
  its own (`maker.layers.md`). One line asks what is special about the face, and the marks of a mouth go into every mouth and mood.
  A laugh opens through shut teeth; a head turn gets fifteen frames a side when its poses are far apart (`maker.smooth.md`).
- **New part `painter`:** the pictures a maker asks for, from a service the app names: an endpoint of its own, MiniMax, OpenAI or a
  workflow server (`painter.md`). `python -m forgeui avatar` starts from words too.
- **New part `hearing`:** mouths from the sound itself, with a small network that runs in the page (`hearing.md`; its model is under
  `vendor/viseme-model/`, MIT, listed in THIRD_PARTY_NOTICES).
- **`stage`:** a head drawn from several sides turns while it listens and thinks and speaks from the front; a glance moves the iris and
  leaves lashes and hair; laughs, nods and turns hand over more softly.
- **`stage` (experimental):** soft parts of a figure move with weight, any way up: bust, buttocks, belly, thigh, cheek, hair, ears, with
  coverings and touches (`stage.soft.md`). A character without `soft` plays exactly as before. The motion was reviewed and passed; the
  look of a touch and of the edges was not, so the format may still change. In a file made now, use `kind`, place, size and `material`;
  the fine numbers will change, and one is renamed in the next release.
- **`forgeui.between`:** in-between frames for mouths and turns, drawn by a workflow server or on the machine itself.
- **`stage`, `talk`:** a video smaller than 160 dots is WebM where the browser records it. A graphics card's H.264 encoder takes no picture that
  small and recorded nothing ("the video could not be recorded" at 128 and 144 on Windows with hardware encoding). Tried with hardware
  encoding on Windows: 128, 129 and 144 record. Still open: the first film of a freshly started browser often comes out empty there.
- **`themes`:** the cards follow a choice that changes no colour: with the system dark and its theme showing, choosing that same theme by name
  somewhere else (a picker, another part) left "As the system" marked. New `UITheme.onChoice(fn)`: called after every choice, also such a one;
  `onChange` stays as it is, for a change of colour.
- **Tests on Windows:** `tests/run_browser_tests.py` and `tests/run_pages_in_browser.py` drive Chrome over the protocol pipe on Windows too
  (the two pipe ends go over as inherited handles). Before, the first used a one-shot mode that stopped part of the way through with full
  Chrome, and the second did not run there at all. The page may now take 480 s: the whole run needs about 180 s on Windows.
  Two tests of `refresh` no longer fail on a checkout that sits exactly on a release tag. Script files are served as scripts whatever
  the machine's own list of file kinds says. CI does not run the browser suites on Windows: on GitHub's Windows machine 46 checks differ
  (no sound device, another window size); on a desktop Windows they pass.
## 2.6.2

Fixes from use in an app; nothing is renamed or removed. An app that takes formulas from `markdown.html()` calls `UIComponents.init()` on them.
The new options of `composer`, `voice`, `files` and `approvals` come from putting these parts into two chat apps, DisPatch and ChatForge. They were tried in Chromium at desk and phone
size, with the order of keys Safari uses for an input method simulated; not yet in Safari, in Firefox or on a real phone.

- **`python -m forgeui between`**, an optional extra: draws the pictures between a character's mouths and lids once, on your computer or on a
  ComfyUI server, so that a page only plays pictures that exist. [BETWEEN.md](docs/BETWEEN.md).
- **Characters that build themselves:** describe one in the part `maker` ("a tired detective, watercolour"), and an image service draws it and then
  the same head with the mouths of calm talk, the eyes shut, moods and small turns. It lives from the first picture on and talks from the first drawn
  mouth; each further one is laid on the first, evened out in its light, cut to the place that changed and checked by measuring. One that is not right is shown with the reason. Skin and lips keep the colour and the
  light of the first picture, so nothing flickers while it talks. *Let it talk* does it for a picture that was dropped in. `onBuilt` is the place for a name and a voice. [maker.build.md](docs/parts/maker.build.md)
- **A mouth is drawn or it stays shut.** A character from one picture, without an image service, breathes, blinks and looks around with its mouth closed; one line
  under it says what lets it talk. `bends: true` in the maker bends the one picture as before; characters that were saved play as they did.
- **A new part, `hearing`:** a voice without times gets the right mouths from a small network that runs in the browser: a finished clip is heard before it plays, a live
  voice as it comes. Its file (1 MB, MIT, by InterviewFlowAI) is in `vendor/viseme-model/`. Without the part nothing changes. [hearing.md](docs/parts/hearing.md)
- **A picture as people have them:** the part `maker` can show all of a tall or wide picture (*Show the whole picture*; `onAccept` says `shape: 'full'` for the stage); a coat or a pigtail
  the finder is not sure of stays whole when the background goes; pointed ears on a drawn head move without a tap; an arm is offered only where elbow and hand are clearly seen.
- **Hair and ears that move by themselves:** a face can have parts that are cut out (`pieces`): pigtails swing late with the head, an animal's ears show the mood and twitch, and nothing beside them is dragged along. [RIGS.md](docs/RIGS.md)
- **The last step by itself:** after the faces, `python -m forgeui avatar` draws the pictures between them, once its two networks are there, and exchanges the character; a page with
  a ComfyUI server has the server do it. [maker.smooth.md](docs/parts/maker.smooth.md)
- **A new part, `painter`:** one way to ask an image service for a picture: OpenAI and the services with its interface, MiniMax, a workflow server
  (ComfyUI, two workflows to start from in `docs/workflows/`), an address of your app, or an object of yours. The pack `characters` has it.
- **A head that turns, drawn:** `forgeui between --turn` makes a strip out of four pictures of the turned head ([BETWEEN.md](docs/BETWEEN.md)).
- **Photos become drawn characters:** a person in a photo is drawn once, in one of seven looks, and the character is built from the drawing. Marks such as a mole, make-up or braces are named in every request (`keep`), and stay where they are.
- **The maker has one way through:** a picture in, one large button, done. Under the character stands what is going on and for how long; the drawn faces and everything that puts something right are folded away, and open by themselves when the finder was not sure.
- **`finder` and `maker` find more faces by themselves:** people from the side, small ones, and the main one of several, with small pictures of the others to
  press. The eyes of anime faces are found by their colour. A dog that is taken for a person is rarer. `finder.find()` also says how the head is held, how sure each
  part is and where every other face is. After three seconds of looking the taps are offered while the search goes on. A connected service can be asked where the face is
  (`point`): a vision model (`look`), or where there is none an image service that paints dots on the picture. The answer is checked before it is used. `python tools/measure_finder.py FOLDER` counts how many of your pictures work: 80 of our 123, with 15 in a wrong place (74 and 24 before).
- `python -m forgeui avatar` starts without a picture too, and draws with MiniMax, OpenAI or your workflow server; `--keep DIR` saves the answers and `--replay DIR` plays them again without a service. The calls for a server of yours moved
  from `forgeui/avatar.py` to `forgeui/painter.py`.
- **`approvals`:** an answer that did not get through shows why; an answered card says what came of it ("Allowed: Run the tests") and no longer
  repeats a question: "Allow Bash?" becomes "Allowed: Bash" with the command beside it. `titleDone` for words of your own. With a word
  of the app for how long an answer holds, the card says that and not "always".
- **`markdown.html()`:** formulas of the part `maths` come as they were written, and `UIComponents.init()` draws them in place, so they are whole
  under a strict content policy too and wide ones scroll.
- **`markdown`:** a formula in `\[ … \]` or `\( … \)` that is still arriving keeps its brackets.
- **`markdown`:** `rich()`, the answer for another program, keeps right-aligned and centred columns of a table.
- **`voice`:** works with a message box an app already has: `place` says where the button and the moving line go, and the field is neither moved nor
  wrapped; `chat` and `elsewhere` keep words with the conversation they were said for. Words no longer take the focus from another field one
  writes in meanwhile, and `disabled` writes what was said till then instead of dropping it. A live recogniser can say when it is quiet (`still`),
  so a pause ends it in a loud room too.
- **`maths`:** an app's `* { padding: 0 }` no longer squeezes matrices.
- **`composer`:** sending while an answer comes (`queue`), "Stopping" until it has ended (`stopping`), drafts in a store of the app's own, one for each person
  (`drafts`), Ctrl and Enter for a new line (`modEnter`), a line under the box (`below`), a placeholder that can change, and its buttons by name.
  It can take the elements a page has already (`use`), stay in one line (`layout: 'line'`), leave drops to the app (`files.zone`, `take()`) and
  forget everything when the next person comes (`reset()`). A draft is no longer lost when one leaves a conversation before it was read from the
  store, or closes another tab where it was not typed; a finger that chose a file no longer gets the keyboard.
- **`composer` in a desktop app:** a limit of the app's own (`canSend`), Enter while an answer comes (`onBusy`), arrow up in an empty box (`onUp`), a long paste
  offered as a file (`longText`), one line until the text needs a second (`layout: 'grow'`), keys named under the pointer (`titles`), and a Stop of the page
  without `queue`. When the last file is taken away the focus goes back to the field, and with `onRefused` too many files are refused there, not in a toast.
- **Writing Japanese, Chinese and Korean:** while a word is still being written, the menus for `/` and `@` of `composer` stay away and leave the
  arrows, Enter and Escape to the input method, and words from `voice` and `insert()` wait until it has ended, or until
  nobody has gone on with it for a second; before, spoken words took the place of the word being written. The Enter that ends a word no longer starts the wish of `maker` or closes a filter of `tables`, and in Safari it no longer
  saves a cell, an edited message of `chat` or a form with a save bar.
- **`files`:** `maxSize` can depend on the file, `pasteAccept` says which files come in by paste, and small pictures can be of films too (`thumbs: 'films'`) or be
  asked for each time, again with `refresh()`. An app can open a dialog of its own (`choose`), draw the files its own way (`chip`), hear that one was taken away
  (`onRemove`) and have a file that failed leave the row (`failed` gives false).
- **`select`:** in a field one can type in, Enter on a choice takes the choice and no longer reaches the app as well, which could send a form too early.
- **`diff`:** a patch without line numbers has no empty columns for them; lines far from the window no longer change the width of the columns.

## 2.6.1

Adds; nothing is renamed or removed, and a `forgeui.json` that says `"2.6"` takes it as it is.

- **Whole apps to start from:** `python -m forgeui new my-app --template chat`, `dashboard`, `inbox`, `tasks`,
  `tool` or `board`; `--list` shows them. Each runs with `python app.py`
  and nothing installed, on desk, tablet and phone, with made-up data: the menu, search, settings with themes and comfort, PIN lock, a live
  line, offline start, icons and two themes made from one colour, and tests are the same in all of them. One file, `app.config.toml`, holds what
  one changes first. `forgeui refresh` keeps the shared frame (`base/`) up to date, as it does the parts. Without `--template` you get the small starter as before. [NEW_APP.md](docs/NEW_APP.md).
- **`lock`** can show the people of an app as faces to choose from (`people`), each with a PIN of an own length or none, and can be left again
  (`cancel`), for asking the PIN before one action.
- **A new part, `lanes`:** columns of cards, as on a kanban board. Cards go within a lane and to the next by mouse, finger, keys or their menu;
  counts, adding one after another, another title in place, folded lanes, and on a phone one lane at a time with a swipe or by its name. Plain
  JSON in and out, one `onChange` for each thing done, undo and redo. The pack `data` has it.
- **A new part, `composer`:** the box a message is written in. It grows; Enter sends and Shift+Enter breaks the line (switchable, and never in the
  middle of a word of a Japanese or Chinese input method); files by button, paste and drop with small pictures and progress; quotes from a message;
  a menu while one types `/` or `@`; a draft for each conversation; Send that is Stop while an answer comes; places for buttons of your own and
  for a voice button. On a phone it sits right over the keyboard. A message that could not be sent comes back. The pack `chat` has it.
- **A new part, `voice`:** a microphone button for the composer or any text field. Press it, or hold it while you talk; a line moves with the
  voice, a pause ends it, and the words go in at the cursor. Your app says who makes words of the sound: a function of yours, an address of
  your server, or the browser's own recognition; none comes with the kit. The recording is a WAV of 16 kHz or the browser's small form, survives
  a failure, and the microphone is let go at once. Asking, refused, missing and not secure each have their words. The pack `chat` has it.
- **A new part, `diff`:** what changed between two texts or in a patch, in one column or side by side. Changed words are marked within their line,
  unchanged stretches folded; line numbers, colours for code, going from change to change, copying the new text, the old one or a patch. Patches of
  several files, and those a model writes without line numbers. Tens of thousands of lines stay smooth.
- **A new part, `approvals`:** what an agent wants to do, for a person to allow once, always or not, with a reason if one likes. It shows the tool, the
  target, the arguments, the command or the change of a file; several wait together; time runs out; answered cards shrink to a line. The pack `chat`
  has it and `diff`.
- **A new part, `reactions`:** the row of emoji under a message, with counts, yours marked, who it was as a tooltip or a list, a quick chooser and
  all the others behind it.
- **A new part, `maths`,** an add-on: formulas in TeX as MathML, in the messages of `markdown` as soon as it is loaded beside it, and anywhere with
  `data-ui-maths`. The browser lays them out in the colours of the theme and reads them aloud; wide ones scroll in themselves, one that cannot be
  read shows its source, copying gives the TeX. Temml (MIT) and the font STIX Two Math (OFL) are in `vendor/temml/` and are fetched with the first
  formula. Add `maths` to `parts` in `forgeui.json`; no pack has it.
- **`markdown`:** a formula on lines of its own that is still arriving stays in one place; `maths: false` keeps to plain signs.
- **`lists`:** a row dragged to the side of the page also moves a row of lists that scrolls sideways.
- **From the installed package:** `forgeui new` gives the same app as a checkout, and `forgeui refresh` works. The wheel carries marked, DOMPurify and
  highlight.js for that, each with its license; the large models of `finder` stay in the repository.
- **`lanes`:** `update(id, { … }, { step: false })` goes with the step before it, also on the way back.
- **Toasts** stand above the page's bottom bar: a `ui-tabbar`, or anything marked `data-ui-bottom`, such as a composer.
- **`markdown`, `chat`:** the second line of a long task stands under the first, not under its box. Under what a person wrote there is less empty
  room where the buttons wait.
- **`tables`:** no more "ResizeObserver loop" message from the browser when the place of a table changes, and the head has the round corners of the frame.
- **The server of `forgeui new`:** a request it refuses gets its answer even when a large file came along; before, the line broke first.
- **`forgeui new --git`** asks for the git name outside this checkout, whose own name does not count for the new repository.
- **`forgeui audit`** says of a copy that it comes from a build that was never released.
- **`charts`, a second figure for each lying bar:** `second` holds a share, a change or both, with an arrow, its colour and the words "up" and
  "down" in the tooltip, the table and the CSV (new strings `chartSecond`, `chartUp`, `chartDown`).
- **`charts`, long names of bars** go on two lines before they are cut.
- **`charts`, fixed:** under a bar stands its own time, not the nearest round hour; the tooltip names the usual range and the target also where
  their series has no value; the target of a lying bar no longer runs through the name above it; names under standing bars keep their
  distance with large text; the name of a band is clear of the highest number; the last point of a small line no longer hides its end.

## 2.6.0

Adds; nothing is renamed or removed except in the part `maker` (below). Raise `"version"` in `forgeui.json` to `"2.6"`.

**Where the new parts have been used.** In apps people work with every day: `markdown`, `thinking`, `themes`, `comfort`, `colour`, `pages`,
`gallery`, `compare`, `crop`, `finder` and the new `maker`. In apps on their development branch: `select`, `dates` (days and times), `tables`,
`charts`. So far on the example pages and in the tests only: the hours of a week, `talk`, `faces`, `forgeui theme`. Nothing has been
tried in Safari or on a real phone yet.

- **A new part, `dates`:** days, times, months and weeks in fields one can type in the way it is written here ("30.12.", "tomorrow", "9 pm"),
  made from the browser's own (`data-ui-date`), which keeps the value and the form; a first and last day in one field with ready-made
  spans; a calendar for the page; and the hours of a week, painted by mouse, finger or keys, with plain JSON as the value.
- **A new part, `charts`:** bars (standing, lying, beside each other, stacked, with a hashed end for bonus points), lines and areas, small
  trend lines, gauges and meters, a number with its change, rings, maps of heat and the calendar of a year. Drawn from numbers or from a
  table that is there (`data-ui-chart`), in the theme's colours and the page's language. A tooltip by mouse, finger and keys, a legend that
  switches series, the numbers as a table, and downloads as PNG, SVG and CSV. The pack `data` has it.
- **Tokens:** `--chart-1` to `--chart-8`, the series of a chart in an order that keeps neighbours apart, also for the colour-blind.
- **Message text**, a new part `markdown`: one renderer for what models and people write. Headings, tasks, note boxes, footnotes,
  tables that sort, code with copy, wrap and colours, formulas as far as signs go, pictures and video in the viewer, each paragraph in its own direction. It draws
  only what is new, so a reply can be read and selected while it grows. Modes `standard` and `roleplay` (speech, actions,
  thoughts, names, asides, whispers, shouts, scenes) are lists of rules in JSON, and an app or its users can write their own.
- **Reasoning**, a new part `thinking`: finds it whatever marks a model uses, whole or damaged, and shows it in a box that is
  alive while the model thinks and one quiet line afterwards, with the time and the tokens. The part `chat` uses both when they
  are loaded, with options as `text: { ... }`.
- **`markdown.html()`** gives a model's reply as a whole, with the box around the thinking; `answer` and `rich()` are the answer alone, as Markdown and
  as HTML for another program.
- **Libraries** for `markdown`, in `vendor/` with their own licenses and never in `ui-theme/`: marked 18.4.5 (MIT), DOMPurify 3.5.2
  (Apache-2.0) and highlight.js 11.13.0 (BSD-3-Clause). `THIRD_PARTY_NOTICES.md` lists all of them.
- **A character from any picture.** The part `maker` is new inside: the picture itself is bent, so a photo, a drawing or a pet talks,
  blinks, looks around and turns its head, and still looks like the picture. The face is found by the new part `finder`, in the
  browser; where it is not, three taps show it. Dots can be dragged, the background can go, and the character says hello at once.
  Characters saved before play as they did. **Changed:** the drawn sheets of parts, `templates`, `marks` and `slots` are gone; `edit` now
  draws the character from the front, and `create` draws one from words. The words are new too: [maker.words.md](docs/parts/maker.words.md).
- **More that moves:** an ear, a tail, hair or a hand with two taps and a choice of seven ways to move; a hat, glasses or a prop as a
  picture on top; arms found by themselves.
- **New part `faces`:** eleven characters made from pictures. **New part `finder`:** the face, the arms and the background of a picture;
  its models (Apache-2.0) are in `vendor/face-finder/`, 5.9 MB, brought along by a refresh and loaded when needed.
- **The stage:** `speak(text)` in the voice of the device with the mouth on the words; `react('laugh')` and seven more; `captions`
  and the event `word`; `watch` for eyes that follow the pointer; `shape: 'full'` for the whole picture; the mood `concerned`. Mouth
  shapes from text know pairs of letters (th, sh, oo) and silent e, and vowels last longer.
- **New part `talk`:** characters say a script, alone or in conversation (`Mira: …`, `*laughs*`). The listener looks and reacts, captions run in step, and it is
  saved as a video in the browser: MP4 or WebM, with sound when the voice is the person's own or a service's.
- **A face for a model's reply:** `bot.reply()` takes the same verbs as `UIComponents.markdown`. It thinks while the model thinks, and what a sentence says
  brings a reaction, from a small table you can replace.
- **Animals:** the finder knows cats, foxes, rabbits and faces like theirs (`pets`, 5 MB, MIT), and their ears twitch. "That is not right" in the maker looks again.
  A picture can be pasted anywhere on the page.
- Long parts are kept in several files, one job each (`src/parts/stage/`, `src/parts/maker/`); the files apps get are whole as before.
- **A new part, `tables`:** search, filters as chips, sorting by several columns, columns dragged to another place, pulled wider or
  hidden, tight or roomy rows, rows to tick with a bar of actions, to open and to unfold, groups, totals, copy and CSV, and cells changed
  in place, with the app's answer at the cell. From a `<table>` that is in the page, from a list, or from a server page by page; tens
  of thousands of rows scroll as well as ten. On a phone a card for each row, where the app wants it. What people set up is remembered.
  The small `table()` of the part `lists` stays as it was. The pack `data` has the new one.
- **Calendars and the hours of a week** (part `dates`) follow a page that changes its language while they are open.
- **`select`:** the letters found stand in bold, and a server can give its choices page by page as the list is scrolled.
- **A new part, `themes`:** a theme is chosen from small pictures drawn in the theme's own colours, with "Match system" and the
  opt-in ones behind a fold. With `try` the page wears a theme while the pointer or the focus is on its card.
- **A new part, `comfort`, and `UITheme.comfort()`:** text size, line spacing, font, density, contrast, motion and solid surfaces,
  chosen by the person, remembered under one key and on the page before it is drawn. The part is the settings for them. Motion can
  also be switched on in full where the system asks for less.
- **`UITheme`:** `set('auto')` follows the system in any app, `chosen()`, `system()`, and `preview(slug)` to show a theme without
  choosing it. `UIComponents.still()` says whether less motion is wanted.
- **A new part, `pages`:** views of one page, and whole pages, slide or fade into each other instead of jumping, forward and back;
  a row or its picture grows into the page behind it. `UIComponents.transition()` for views; from page to page the stylesheet is enough.
- **A theme from a brand colour:** `python -m forgeui theme --from '#c2410c'` writes a dark and a light theme that pass every contrast
  floor, as a file the app adds beside the bundle; `--black` and `--corners` as they like. The page `specimen/brand.html` does the same with a picker or a logo.
  `ui-theme.js` offers such themes with `data-own-themes`; from a `forgeui.json` that comes by itself.
- **A new part, `colour`:** people make a theme from a colour of their own, dark and light, with sharp or soft corners and true black if they
  like, kept on the device and there before the first paint. The gallery of the part `themes` has a card for it.
- **A full slide on the phone** for page changes: `<html data-ui-slide="full">`.
- **A theme for day and one for night**, chosen beside "Match system" in the part `themes`. OpenDyslexic is a font of its own in
  `comfort`, where the device has it.
- **A new part, `gallery`:** pictures, videos and files in even tiles, whole in rows or columns, or in one row for a message. Thousands of them,
  from a list or a server page by page; only what is near the window is drawn and loaded. It opens in the viewer in the same order and grows
  into it. Several are chosen with a tick, Ctrl, Shift, a long press or a drag, with a bar of actions; headings by day; words, buttons and
  signs on the tiles; an order of one's own by dragging; tiles for pictures that are still being made.
  Two fingers change the size of the tiles. "All" with a server's list means everything, and tells the app `{ all: true, except: [...] }`.
- **A new part, `compare`:** two pictures, or two videos in step, against each other: a divider upright or flat, side by side, see-through, by turns, or only what differs. Both zoom and move
  together. In the page, over the whole screen, from two chosen in the gallery, and from the viewer.
- **A new part, `crop`:** cut, turn, straighten and flip a picture in free or fixed shapes and a circle, light, contrast, colour and warmth with before and after, and a mask
  painted for an image model. Undo over all of it. The result is a file of the size, type and quality asked for, and plain numbers for a server that keeps the original.
  `<input type="file" data-ui-crop="circle">` needs no script. Large photos are worked on in a worker.
- **The viewer** grows out of the picture that was pressed and back into it, when the part `pages` is there (`origin`; links do it by themselves). The small picture
  stands in at full size until the large one is there. `onShow`, `onClose`, and `add()` for a list that goes on.
- **`pages`:** a link of the viewer's albums is no longer taken for the part of the page that moves.
- **Packs:** `files` has `gallery`, `compare` and `crop`; `look` has `themes`, `colour`, `comfort` and `pages`; `characters` is new; `chat` has the message text and `data` the controls and tables.
- **Refresh:** an app that lists its `files` gets the icons and the script its parts need without naming them.
- **Refresh:** libraries, models and other binary files arrive byte for byte; the check sees when one does not.

## 2.5.0

Adds; nothing is renamed or removed. Raise `"version"` in `forgeui.json` to `"2.5"`.

- **The viewer** shows every kind of file: pictures, moving pictures, video, sound, PDF, somebody's page, and for anything else a
  card with its name, size, Open and Download. An item says what it is with `type` or `mime`, else its ending decides. With
  `render` the app shows something of its own in it, such as a text or a table.
- **A video zooms** like a picture: wheel, trackpad pinch, double click, two fingers and + - 0, about the pointer, and it is dragged
  when zoomed. Its controls are the viewer's own bar (play, place, sound, speed, full screen), which stays in place meanwhile.
  Swiping works on a video too. Space plays, M mutes, F fills the screen; alone, the arrow keys go five seconds.
- **The viewer waits and fails in the open:** a ring while something loads, and a card with Retry, Open and Download for what the
  browser cannot show.
- **The viewer's words** say "Previous", "Next" and "2 of 5" instead of naming a picture. A test that looks for "Next picture" changes.
- **Icons:** `volume`, `volume-off`.
- **The core in pieces:** `"core": ["dialogs", "copy"]` in `forgeui.json` ships a `ui-components.js` of only those pieces, 46 to 90 kB
  in place of 118; what the app's parts call and say comes along by itself. Left out, the file is whole, as before.
- **Packs:** `"packs": ["chat"]` stands for the parts that go together. There are `chat`, `files` and `data`.
- **A new part, `update`:** "A new version is ready" with Reload in a tab that still runs the old one, and the service worker registered.
- **Libraries of others come along:** a part that needs one says so (`vendor` in `parts.json`) and `refresh` copies it, license and all, into
  `<dest>/vendor/`. `"vendor": []` in `forgeui.json` for none.
- **`<dialog closedby="any">`** closes on a press beside it in browsers that do not know the attribute yet, too.
- **A new part, `select`:** a drop-down that looks like the app, made from the `<select>` or `<input>` that is there (`data-ui-select`),
  which keeps its value, its `change` and its form. Search, pictures, a second line and badges, groups, several as chips, clear, add a new
  one, any text with suggestions, choices from a server. On a phone it opens from below. The pack `data` has it.
- **`UIComponents.panel()`** (part `layers`): something of your own opened at a button, and on a phone as a sheet from below.
- **`forgeui audit`:** one table of which app has which version on `main` and on `dev`, and which copy was edited.
- **Menus:** a line can carry an `id`, a class and a node of your own before and after its words (`lead`, `tail`), and `radio: true`
  makes it one of a choice; the menu itself takes `id` and `className`. `UIComponents.menu.current` is the open menu and the
  document hears `ui-menu` as one opens or closes. Tab closes a menu and goes on from its button. The words of a command
  (`label`, `group`, `hint`, `words`) can be functions, so a new language needs no new `add()`. `pick` and `commands` have their
  own page, `menus.commands.md`.
- **The picker:** `value = null` chooses nothing; an item can have `ariaLabel` and `style`; group headings are headings; `groups` can
  list the headings, which then stand also when empty, and `addGroup` puts the add tile in one. With `tab: 'each'` the arrows work too.
- **Small helpers in core:** `fileSize` (until now only with the part `files`; the viewer uses it too), `timeAgo` and `duration` in the page's language,
  `<time datetime data-ui-ago>` that stays current, `empty` for the "nothing here" block and `fault` for a "that did not work"
  card with Try again. New words: `timeNow`, `faultTitle`, `faultRetry`, `faultDetails`.
- **Sorting:** a list drawn anew while a row is held no longer ends up with that row twice.

## 2.4.4

Small things from the apps on 2.4.3; nothing is renamed or removed.

- **A character** with `fps` costs what a timer at that rate costs: nothing asks for frames in between. At rest (out of sight, behind
  a modal dialog, in a hidden tab) nothing runs at all. `python tools/measure_stage.py` measures it. A clock stepped by hand
  says no old words after a hidden tab either.
- **Drop targets** can be a function, asked when files come, for places that depend on rights or the kind of file; none means no
  overlay, and the button, paste and `take()` are held to the same answer. New: `hint`, the overlay is said aloud with either,
  and the word `filesNoPlace`.
- **Menus** can open beside their button (`side`) or as a sheet at the bottom of the screen (`sheet`, also in `contextMenu`).
  The back line of a second level has the class `ui-menu__back` and says "Back", and the menu is named after the level it shows.
- **A chat** on a busy machine no longer takes a jump that WebKit undid late for the reader scrolling up.
- **The viewer:** a video the browser will not start now has a button on it, and one tap plays it (`unmute`, `blocked()`,
  `on('blocked')`; `unmute: false` for none: pass it as long as your app has a hint of its own). Until now it stood still and said nothing.
- **Refresh:** `"copies"` in `forgeui.json` names further copies of it, which are kept the same byte for byte. Until now the
  refresh raised `version` in the root file only, and an app's test that compared the two stopped it.
- **Refresh:** where git cannot commit for want of a name, the tests are not run and the two lines to type are printed.
  Until now it did the work, ran the tests and ended on git's own text.
- **Refresh:** a `forgeui.json` without `test` is said on the line itself, `(nothing tested)`, in `--check` too.

## 2.4.3

Fixes from a review of 2.4.2; nothing is new, renamed or removed.

- **The lock:** with a full PIN and a name just typed, a press on "Remember this device" or on the number keys sent the PIN before
  the choice or the correction counted. It now waits for the button.
- **The viewer:** when a `keep` action opens a dialog, its button gets the focus back also if the details changed meanwhile, and an
  action whose id is a number shows that it is busy.
- **Menus:** a menu closes when its button is taken off the page, not only at the next scroll or change of size.
- **The picker** stays one Tab stop when items change or come while the focus is in the bar.
- **A character** says no old words after a hidden tab, also when the reply came in quick small pieces; `fps` is the most it
  draws, on every screen; `avatar(null)` takes the old drawing away.
- **The movement maker:** a press on the time line while recording stops it and goes to that time.
- **The board:** a click with the mouse selects the item, Shift and a click selects several, and a double-click opens one. Until now
  the selection went away instead.
- **`forgeui avatar`** warns on Python 3.9, too, that a drawing may have been paid for when the service does not answer in time.

## 2.4.2

Fixes and additions from the first apps and from running the open list in Firefox and WebKit; nothing is renamed or removed.

- **The maker** repairs drawn parts that did not sit on the face: outlined lips on a face without lips, loose strokes around
  closed eyes, a lash of the open eye that stayed with the brow. It says so when it cannot.
- **The maker's texts** are all in its `words`: the names of the kinds of face and of the sheets, the reasons a drawn part is
  turned down, the error messages and the name of a saved file were English only.
- **Jobs** have the states `paused` (the bar stays, `clear()` leaves it) and `unknown`; a state they do not know showed
  as "Done" and went with `clear()`, and now shows as unknown and stays. `actions` and `onAction` put the app's own buttons on a row.
- **The lock** can ask for a user name (`userField`), say its own word on the button (`openLabel`), and ask password
  managers not to save a PIN (`save: false`). With `userOptional` the name may stay empty.
- **A secret field** tells a floating label how much room its buttons take (`--ui-secret-room`), so the eye no longer covers
  a long one on a phone; Quasar's labels end there by themselves.
- **Steps:** `jump: true` makes the steps in the list buttons; going forward still passes each check on the way.
  `jump: 'all'` opens the steps not seen yet too.
- **Viewer actions** with `keep: true` leave the viewer open; a promise from `onAction` shows the button busy.
- **Files:** a drop zone can offer several `targets` (with `icon` and `detail`; beside them nothing is taken), or be without an element (`dropZone(null, ...)`); `dropGuard()`
  keeps a file that misses from replacing the page, and with `links` a link too; `attachments` takes `thumbs: false`, `failed` and `retry`.
- **A character talks without sound:** `bot.read()` gives a voice that is fed a reply piece by piece as it arrives and
  moves the mouth at a reading pace. A number given to `say` as a word now opens the mouth too.
- **A character follows a waiting line:** `bot.follow(wait)` thinks, works, talks and shows a failure as the wait says.
  A wait has `on('state')` and `on('end')`, and a chat message `waiting`.
- **Several waiting lines in a chat message:** `wait({ id, state })` starts or changes a line of its own, and
  `state: 'done'` ends that one only.
- **Blocked sound:** `bot.blocked(retry)` shows a button on the character that starts it with one tap; with the option
  `unmute` it also comes by itself when the app's Web Audio is held while it speaks. Event `blocked`; word `stageUnmute`.
- **The movement maker** records several sliders in one take (button Record), adds marks, and plays the sound of a mark
  in the preview (option `sounds`).
- **A character costs less:** `fps` (a number, or one for each state) caps its drawing; it rests behind a modal dialog, and
  after a hidden tab it does not say old words.
- **A character that does not come** says why: `bot.problem` and the event `error` have `where` and a short `word`.
  `stage.check(rig, { dataOnly: true })` refuses a package with a picture that is not inside it.
- **Several characters on one clock:** `UIComponents.stage.clock()`, given as the option `clock`, plays, pauses and steps
  them together.
- **A movement as a video:** `bot.film(clip)` records a file that plays (mp4, else webm), with no dependency;
  `supports().film` says whether the browser can. The movement maker has Save as video.
- **A chat message** whose wait was cancelled shows the next `wait()` again.
- **The docs of stage and lips** give the measured lag of the mouth behind the sound (about 55 ms, no offset needed).
- **The specimen pages** have what a try on a phone needs: a Microphone button on `face.html` and a list without
  handles on `kit.html`.
- **A chat** keeps following a new reply in WebKit (Safari's engine), which could put the thread back where it was over
  the jump to the end; the chat took that for the reader scrolling up.
- **The picker** can stand as a column or wrap as a grid (`orientation`), show group headings (`groups`), take a face and a
  state mark drawn by the app (`face`, `dot`), a class and data on an item, items that stay in place under `order`
  (`fixed`), an add tile with a visible label (`addTile`) and a Tab stop for every item (`tab`). What the app put into
  its row now stays where it is when the items change.
- **A character that is talked over** (`stop()`) no longer starts talking again from the last moments the player
  still sounds.
- **The part lips** no longer warns on every page that its stylesheet is missing: it has none.
- **Firefox and WebKit:** the browser tests' page and the specimen pages run clean there; the page no longer fails on its
  own account (frames kept in view, checks that expected Chrome's way of saying and timing things).
- **The viewer:** `loop: false` on an item plays a video once again (ignored since 2.4.0), and `update()` with `loop`
  changes the video on screen as it plays; one that has ended begins again when `loop` turns on.
- **The picker and the palette** no longer match a group's name while anything matches without it: with a group
  "Actions", typing "ion" matched every action and Enter ran the first. "Recent" is no search key at all, and
  `recent: false` (or a number) leaves it out.
- **A refresh** that finds its branch checked out in another worktree says what to do: `--branch`.
- **A menu** follows its button wherever that goes while it is open (a phone's keyboard, a rotation, a reply growing above it, a
  scroll), and closes only when the button is gone or out of sight. Before, it stayed where it had opened.
- **Menus:** a `data` key that makes no attribute name is left out, and the menu still opens.
- **The avatar maker** was tried with the live service ([docs/AVATARS.md](docs/AVATARS.md) has the times and what was turned down), and a service that does not answer in time says so, with the warning that the drawing may have been paid for.
- **Lists and pickers in a grid:** Alt+Down and Alt+Up move the item a row, not one place; in the picker's grid the
  plain arrows up and down go a row too.
- **Lists:** with only one other item, a dragged one goes above or below it in a column and beside it in a row, and the marker
  shows it: the list's own layout says which.
- **Lists:** a row that is one whole link and its own `handle` opens at a click and still sorts. New in `drag`: `late`.
- **Lists:** rows can be dropped onto a target by keyboard: Alt+Enter, the arrows, Enter (`onto`, `onDrop`).
- **Lists:** where `handle` matches the row itself, buttons, links and fields inside keep their clicks and keys. New
  `grip`: a keyboard grip in rows that are dragged anywhere.
- **The frame editor** keeps the keys after a press on empty ground beside the picture, or with the draw tool.
- **The frame editor:** `reading` can be set on a live editor. New `clickCorner`: one click
  on a side of the selected frame adds a point.

## 2.4.1

Fixes from the first apps on 2.4, and small additions. Nothing is renamed or removed.

- **Sortable lists** move all selected rows together (`selected`) and drop onto a folder, a tab or a bin (`onto`, `onDrop`).
- **The frame editor** changes the app's own fields as a step that Undo knows (`data`).
- **The viewer** takes news for an item while it is open (`update`).
- **Menus** stay when the window changes its size, and a line takes `title`, `data`, `download` and an icon of your own.
- **Lists** can be taken down inside `onChange`; `dragging` says whether a drag is running, `image` gives the picture that goes along.
- **Drop zones** wait while a dialog is open over them, can be switched off (`disabled`), and `strict: false` lets every dropped file through.
- **A refresh** calls the app what `name` in `forgeui.json` says. Icon `star`.

## 2.4.0

A minor change: nothing is renamed or removed.

- **From putting the kit into real apps:** a menu no longer closes on a scroll that was still running, and a line can have a badge;
  buttons in a sortable row work without a handle; a wait can go on from the server's start time (`since`); a tray shows files that
  are there already (`have`) and leaves the picture alone that a document pastes beside its text; the viewer takes other buttons for
  each picture and `loop: false`; a cut frame follows the reading direction (`reading`). Icons `bookmark` and `git-branch`.
- **A character that talks**: the new part *stage*. Give it a picture or a rig and your audio player; it waits,
  listens, thinks and talks, gets bored, falls asleep and wakes up. Tell it more (a state, a mood, word
  timings) and it does more. Everything that can go wrong ends at the still picture with a ring.
- **Two ready characters**: the part *rigs*, a person drawn in shapes and a pixel frog. A character is a file of
  data; [docs/RIGS.md](docs/RIGS.md) is the format.
- **Eleven more characters**: the part *animals*: owl, penguin, tortoise, bee, fruit bat, octopus and lobster in pixels, and a
  duck, a cat, a dog and a robot in shapes, each with a movement of its own.
- **Backgrounds and overlays** for characters: the part *scenes* has ten (a meadow, a night, under water, a room, code, rain, snow,
  confetti, a thinking bubble, a sleeping Z), and `scene('back', …)` also takes a picture or your own video.
- **A movement maker**: the part *motion* makes a special movement for any character with sliders, a time line and recording by
  hand, and saves it as a small file that fits other characters too. The tortoise going into its shell is its worked example.
- **Characters from your own pictures**: the part *maker* and the command `python -m forgeui avatar picture.png`.
  Mark the eyes and the mouth and it talks, without any service. Lend it a vision model and an image model and it
  finds the face and has better parts drawn; it names the cost first, checks every drawing, and keeps the picture
  where one fails. [docs/AVATARS.md](docs/AVATARS.md) is for people, for apps and for AI agents.
- **Lips that follow the sounds**: the part *lips* reads the mouth shape from the voice itself, for speech without
  word timings. It uses HeadAudio (MIT, by Mika Suominen), copied unchanged into the folder `vendor/headaudio/`; the
  bundle stays free of it. Where it cannot run, the mouth follows loudness.

## 2.3.0

A minor change: nothing is renamed or removed, and nothing looks different until an app loads a new part.

- **Twelve new parts** (`ui-theme/parts/`), each a script and a stylesheet of its own with a page of directions.
  An app names the ones it wants under `parts` in `forgeui.json`; what a part needs comes along.
  - *frames*: a frame editor on a picture, for panels, crops and regions. Drag inside a frame to move it, a
    side to resize it, a corner to pull that point; double-click or right-click adds a point; Ctrl and drag
    copies. Cut, merge, even gaps, undo, zoom, touch and keyboard. An Options list switches snapping, gap
    dragging, drawing, the magnifier, sizes and tips on or off.
  - *board*: things people arrange by hand, with lines to line up to, copy, layers and undo.
  - *menus*: menus from a list, right-click menus, search and pick, a command palette, keyboard shortcuts.
  - *panes*: a divider between two panes, and dialogs people can resize; both remember their size.
  - *lock*: a page for a PIN or password and locking after a quiet time. The server does the checking;
    `lock.md` says what it has to do.
  - *picker*: a bar of characters, voices or models, with faces, states, order and search.
  - *lists*: lists put in order by hand, within and between lists, and tables that sort and filter.
  - *files*: drop, paste or choose files, and the row of what waits to be sent.
  - *live*: a log that follows, jobs with progress, retry with growing pauses, a lost-connection banner.
  - *waits*: what to show while something takes time: fourteen states from thinking to loading a model,
    each with its own small animation; the time so far when it is long, a way out when it stalls.
  - *chat*: a conversation with a model: Markdown that draws well while it grows, following the end,
    thinking to fold away, tools to allow, versions of a reply, speed and context. `draft()` keeps what was
    typed and not sent.
  - *forms*: a form in steps, and a field for a secret that hides again.
- **`python -m forgeui new my-app`** starts an app: a small Python server with a PIN lock that is checked on
  every request, a page built from the parts, tests, and the copy and lock file that `refresh` keeps up to
  date. See [docs/NEW_APP.md](docs/NEW_APP.md).
- **`UIComponents.node`, `safeUrl`, `keep` and `wire`**: the small helpers the parts are made with, for apps
  that write their own.
- Eight new icons. 159 new words in all eight languages; the translations are machine drafts.
- `specimen/kit.html` shows the new parts.

## 2.2.0

A minor change: nothing is renamed or removed. The one thing that looks different is the switch.

- **Switches say on or off at a glance**: the knob holds a tick when on and a cross when off, in
  place of the small bar and ring, whose ring read like an "O" for "on". It works in black and white,
  and the NiceGUI/Quasar toggle matches. No markup changes.
- **Settings page** (`.ui-settings-page`): a ready-made settings screen with sections in a side
  list, a search over every setting, named "Advanced" drop-downs, and a list-then-section layout on
  a phone or in a narrow dialog. `UIComponents.init()` runs it; see
  [docs/COMPONENTS.md](docs/COMPONENTS.md#settings-page) and `specimen/settings.html`.
- **Saved, saving, not saved**: `UIComponents.settingState(row, state)` says beside a control what
  happened to it, and `UIComponents.saveBar(bar, options)` runs one save bar for fields that save
  together: it counts the changes, waits for the app, keeps them when saving fails, and asks before
  the page is left.
- **Parts** (`ui-theme/parts/`): bigger pieces in files of their own, loaded only by the apps that use them, each
  with a short page of directions.
  - *windows*: `<ui-window>` can be moved, resized, docked beside the page and minimised to a pill in
    `<ui-switcher>`; on a phone it fills the screen. Every drag has a button or key that does the same.
  - *viewer*: `UIComponents.viewer()` shows pictures full screen with zoom, swipe, details and the
    app's own actions.
  - *layers*: the phone's Back button closes what is on top, and dragging and swiping for your own panels.
- **`UIComponents.layers`**: one list of what is open over the page; `layers.closeAll()` closes it all, for
  an app that locks.
- **`python -m forgeui refresh`** updates several repositories from one checkout: the copy, a lock file,
  directions for that app and an offline check, kept only where the app's own tests pass. See
  [docs/UPDATING.md](docs/UPDATING.md#many-repositories-at-once-refresh). `forgeui.json` takes `parts`,
  `project`, `test` and `hold`.
- **Outlined and flat Quasar buttons** in a status colour are readable on light themes (they were 1.5:1 on Paper).
- **Pages a framework draws** (Vue, React, NiceGUI): [docs/COMPONENTS.md](docs/COMPONENTS.md#pages-a-framework-draws)
  lists what the script adds to each component, so the framework can write it.
- `src/names.json` lists every public name, and the build check fails when one goes missing.
- `head_html(parts=[...])` writes the tags for the parts, and `head_html_from_manifest` also reads
  the `app.json` inside a copy.
- `specimen/parts.html` shows the windows and the viewer.
- The specimen has a "Parts" list, so a component is one press away instead of a long scroll, and a
  sample settings page. On a phone its theme tabs are one row.
- Nine new words in all eight languages. The translations are machine drafts.

## 2.1.0

A minor release: everything is added, nothing is renamed or removed, so a 2.0 app keeps working.
Some values move, so look at the app after updating; [docs/UPDATING.md](docs/UPDATING.md#moving-from-20-to-21)
lists each visible change and how to keep the 2.0 look where you want it.

**Fixes**

- Menus opened from a button (`popovertarget`) appeared in the middle of the page unless the
  app placed them; they now open next to their button and flip when there is no room (CSS
  anchor positioning, with a script fallback). A menu the app places itself, by its own rule or
  inline coordinates, stays where the app puts it.
- Toasts were hidden behind an open modal dialog; they now sit in the top layer, and move to the
  top edge while a bottom sheet is open so they never cover its buttons.
- `hidden` on a `ui-` element did nothing when the component set its own `display` (a `.ui-btn`
  stayed visible).
- `UITheme.color()` returned `oklch()` and other syntaxes unchanged; it now always returns `rgb()`
  or `rgba()`.
- The chip's remove button was an 18px target; it is 24px.
- A container with `data-palette="purple"` on a page in another theme kept the page's colours,
  because Purple's values lived on `:root` only; and in any themed container, tokens derived from
  others (`--selected`, the chart ramps, the new surface roles and washes) kept the page's
  values. Every theme, the base one included, can now be shown inside a container (a theme
  preview card).
- A page reset no longer breaks the parts: a dialog stays centred after `* { margin: 0 }`, and hover
  and press are still drawn after `button { background: none }`.
- `ui-components.css` works on a page without `ui-theme-base.css`: fields stay inside their column,
  spinners turn, and loops stop under reduced motion.
- Added and removed lines in a code block could not be read in High Contrast Light (1.1:1): the
  lines are now tinted from their own text colour in every theme.
- On a page without `ui-components.js` (not used, or it failed to load) a menu opens under its button,
  and buttons that only the script can name are not shown.
- `update.py` and `forgeui vendor --check` could call a copy fine when a file was missing, when
  `files.json` had been changed to match an edit, or when two versions were mixed. They now name
  what is wrong, and a rerun completes a half-made copy. A download cut short is a plain error.
- `update.py` offered the latest release to a copy that was already newer. It now says the copy is
  ahead and changes nothing; `--ref` goes back on purpose.

**Accessibility**

- Menus take the keyboard (first item focused, arrows, Home, End, typeahead, Tab and Esc close
  and return focus). Toolbars and tablists with `data-ui-roving` are one tab stop with arrow keys.
- Tooltips hide on Esc, wait a moment on hover and wrap long text.
- Toasts have a close button and an optional action; a toast with an action stays until it is
  acted on or closed, others wait while hovered or focused. Every toast is spoken through a live
  region that is on the page from the start (and one inside each helper dialog), not through
  the toast region, which appears and moves; and kept in `UIComponents.toastLog()` (also a
  `ui-toast` event). The region is a "Notifications" landmark.
- A sticky `.ui-app__header` sets the page's scroll padding, so focus is never hidden under it.
- On a touch screen controls are 36/44/52px tall and the smallest target is 44px; field text is at
  least 16px.
- `html[data-motion="reduce"]`, `html[data-transparency="reduce"]` and `html[data-reading="comfort"]`
  let an app offer these as settings; the system preferences still apply without them. Every
  duration token is 0 under reduced motion.
- `prefers-contrast: more` turns translucent surfaces opaque and thickens the focus ring.
- Pointing icons (arrows, chevrons, send, reply, undo, external link, sign out) mirror on a
  right-to-left page, also when the sprite is inlined from another origin. The `mirror` flag in
  `icons.json` says which; the rule has no specificity, so an app's own transform wins.
- The composer shows a focus ring around the whole field when its text area has focus.
- The words of the JavaScript helpers and of the theme picker follow `<html lang>` in the eight
  languages that ship; before, they stayed English until the app loaded a language.
  `data-locale="off"` keeps English.
- A confirm or alert without a title is named by its message, not by an English "Confirm".
- A table or code block that is wider than its column is a named Tab stop while it overflows.
- Avatars and tab bar counts grow with the reader's text size.
- A toast that is showing when a dialog opens moves into the dialog, where it can be read and closed.
- Code blocks and copy fields read left to right on a right-to-left page.
- Forced colours: rules for every new part, and the unread and current marks keep the system
  highlight colour.

**Tokens** (37 new; see [docs/TOKENS.md](docs/TOKENS.md))

- Surface roles: `--surface-raised`, `--surface-hover`, `--surface-input`, `--surface-sidebar`,
  right for dark and light grounds. Neutral tints `--wash-1`...`--wash-3`; `--state-layer` with
  `--state-hover`, `--state-pressed`, `--state-dragged`.
- Radii by role, set per theme: `--radius-control`, `--radius-container`, `--radius-sheet`; avatar
  shapes `--avatar-shape-person` and `--avatar-shape-assistant`.
- Sizes: `--target-min`; `--pane-list-w`, `--pane-side-w`, `--composer-h`, `--scroll-pad-top`,
  `--scroll-pad-bottom`. Control heights now follow `data-density` (`compact` is the 2.0 size,
  `comfortable` the new default, `spacious`).
- Type: the scale is in rem, so it follows the reader's text size; `--fs-control`, `--fs-label`,
  fluid `--step--1`...`--step-3` for content, `--ws-base`. Label tracking is lighter (0.08em).
- Motion: `--ease-emphasized`, `--ease-exit`, `--ease-spring-spatial` (a spring written with
  `linear()`), `--dur-exit`, `--motion-shift`.
- Layers: `--z-window` (floating tool windows) and `--z-screen` (a full-screen veil).
- The switch is 44 by 24 (`--toggle-w`, `--toggle-h`).

**Components**

- Dialogs become bottom sheets below 600px wide (`--center` keeps one centred,
  `<html data-dialogs="center">` keeps all centred, `--sheet` makes one a sheet everywhere; an
  app's own `.ui-dialog` rule still wins), with optional `__header`, `__close` and a drag
  `__handle` (the close button respects `preventDefault()` and, in a `method="dialog"` form,
  submits its value); dialogs, drawers,
  menus and toasts animate in and out with `@starting-style` and stop animating under reduced
  motion.
- New: `.ui-item` (list row with unread and current states), `.ui-search`, `.ui-banner`,
  `.ui-toolbar`, `.ui-tabbar` (phone bottom navigation), `.ui-popover`; chat parts `.ui-thread`,
  `.ui-message`, bubble runs (`data-run`), `.ui-bubble--prose`, `.ui-bubble__meta`, `.ui-notice`,
  `.ui-separator` (`--unread`), `.ui-jump`, `.ui-reaction`, `.ui-typing-row`, `.ui-composer`,
  `.ui-attachment`, `.ui-avatar--assistant`, `.ui-textarea--auto`; `.ui-focus-all` (opt-in focus
  ring for an app's own controls).
- `.ui-native` draws plain checkboxes, radios and switches like the classes, for markup you cannot
  give classes to. `ui-btn--ghost ui-btn--danger` is a quiet destructive button.
- NiceGUI/Quasar buttons and tabs keep their labels as written instead of in capitals.
- Every neutral control reacts to hover and press with the same state layer; secondary buttons
  are a tonal fill; buttons scale down slightly when pressed.
- Bubbles take their text direction from their content (`unicode-bidi: plaintext`).
- Each theme has a shape character (Paper and Electric Yellow nearly square, Glacier soft).
- Midnight Gold, Glacier and Forest raise their card and hover surfaces a step, so cards read on
  true black.
- The primary button leads in every theme. Midnight Gold, Glacier and Forest fill it with their
  signature colour and a dark label (the dark fill was weaker than a pressed toggle next to it);
  Paper's actions, links and focus ring are blue-black ink, so Primary no longer shares Delete's
  red. A test holds every theme to both rules.
- An unread list row shows either its count or a dot, not both; the tab bar's count is ringed
  and clear of the current item's pill; a banner's action stays at the end when it wraps.

**Files and API**

- `ui-layered.css`: the three stylesheets in cascade layers (`tf.base < tf.components < tf.themes`);
  `forgeui.head_html(layered=True)` writes the head for it. The classic files are unchanged and
  unlayered.
- `ui-layered-nobase.css`: the layered entry without the element styles
  (`forgeui.head_html(layered=True, base=False)`; `base=False` works for the classic files too).
- `forgeui.json` takes `"files"`: a copy of only the bundle files the app uses.
- `update.py --verify` checks a copy without the network.
- `UIComponents.checkBundle()` compares the versions of the bundle's files on the page and warns once
  in the console when they differ (a stale cache, half a copy). `UIComponents.version`.
- `dismissable: true` for `confirm()`, `alert()` and `prompt()`: a press outside answers as Cancel.
- `UITheme.setLabels()` sets the words of the theme pickers.
- `ui-icon-masks.css`: every icon as `--ui-mask-<name>`, for CSS masks.
- Icons `log-out` and `shuffle` (107 in all).
- `UIComponents.dismissToast()`, `toastLog()`, `autosize()`; `toast()` takes `action` and `close`.
  Locale keys `close`, `dismiss`, `clear`, `notifications`, `code`, `table`, `theme`, `matchSystem`,
  `themesCore`, `themesOptIn` in all eight languages.
- No `style` attributes anywhere: `ui-components.js` uses the CSSOM, and the sprite's symbols
  no longer carry one (the stroke width comes from `.ui-icon { stroke-width: var(--icon-stroke,
  2) }`), so pages with a strict Content-Security-Policy (no `'unsafe-inline'` for styles) work.
- The installer one-liner in the README, `AGENTS.md` and `docs/install.md` runs `update.py` from
  the release tag (`.../ThemeForge/v2.1.0/ui-theme/update.py`) instead of the `main` branch;
  `build` stamps the version into it and `check` fails on a branch URL or a stale version.
  `docs/install.md` shows how to download the file and read it before running it.
- `ui-components.js` loaded twice keeps the first copy instead of wiring every listener twice.
- `UITheme.color()` gives back a value the browser does not know as a colour unchanged, not black.
- `tests/run_browser_tests.py` reads the page over the DevTools pipe in real time: full Chrome no
  longer acts on `--dump-dom` in headless mode, and the runner waited for its timeout.
- Light themes set `color-scheme: only light`, and the runtime writes `only light` into an existing
  `<meta name="color-scheme">`, so forced dark modes leave them alone.

## 2.0.1

Licence holder name: the copyright line in `LICENSE` and `ui-theme/icons-LICENSE.txt` now reads
"Laser Lloyd", the public name. No token, class, icon, theme or code change.

## 2.0.0

A major release because two things an app may lean on change names or go away: the Python
distribution is now `themeforge`, and `sync_theme.py install` with its app registry is gone. No
token, class, icon, theme slug or locale key is renamed or removed.

**Upgrading from 1.x**

- The two edits go together: the install requirement becomes
  `themeforge @ git+https://github.com/LaserLloyd/ThemeForge@v2.0.0` (it was `forgeui @ git+…`), and
  an app's `forgeui.json` raises `"version"` to `"2.0"` (a `1.x` pin refuses a 2.0 bundle, as it should
  for any major). Keeping the old name with the new tag fails with
  `Package metadata name 'themeforge' does not match given name 'forgeui'` (uv) or
  `.dist-info directory 'themeforge-2.0.0.dist-info' does not start with 'forgeui'` (pip). That error
  means rename the requirement; it does not mean the tag is broken.
- Uninstall the old package first (`pip uninstall forgeui`); `import forgeui` and `python -m forgeui`
  are unchanged, and a `themeforge` command joins `forgeui`. If `forgeui` was uninstalled after
  `themeforge` was installed, the files both packages share are gone and `python -m forgeui` fails
  with `No module named forgeui.__main__`; reinstall with
  `pip install --force-reinstall "themeforge @ git+https://github.com/LaserLloyd/ThemeForge@v2.0.0"`.
- Apps still registered with `sync_theme.py install` vendor with `python -m forgeui vendor`
  instead ([docs/UPDATING.md](docs/UPDATING.md)); `UI_THEME_APPS` is no longer read.

**License: MIT-0.** ThemeForge is now [MIT No Attribution](LICENSE): apps can use, copy, change and
ship any of it with no conditions, and nothing has to be credited or kept. Up to 1.4.0 it was MIT,
which asks every copy to keep the notice, and 1.3.0 and 1.4.0 also carried Lucide's icons under ISC
(with a notice of its own and Feather's MIT notice for some icons).

- **The icons are ThemeForge's own.** All 105 are redrawn for ThemeForge on the same 24px grid with
  a 2px round stroke, under the same names, so every `icons.svg#name`, `UIComponents.icon()`,
  `iconFor()` and `forgeui.quasar_icon()` call keeps working; the drawings change, the API does not.
  The sources live in `src/icons/svg/`; the Lucide files are gone.
- `ui-theme/icons-LICENSE.txt` stays (it is a bundle file) and now says the icons are MIT-0 like the
  rest, with no conditions. `pyproject.toml` declares `MIT-0`, and the Docker image label too.
- A test fails the build if an icon source looks copied from another set, and `docs/ICONS.md` says
  how to draw a new one.

**New**

- **Eight languages.** The string table ships in every language laserlloyd.com offers: English,
  Arabic, German, Spanish, French, Japanese, Portuguese (European, as DisPatch uses) and Chinese
  (Simplified). `pt-BR` and `zh-TW` fall back to `pt` and `zh`. Arabic sets solid (tracking pulled
  its joined letters apart) and falls through Inter to the system's Arabic face. The specimen's
  language switch lists all eight and turns right-to-left for Arabic.
- **Sortable table headers:** a `.ui-table__sort` button in a `th`, with its arrow as a
  `.ui-table__sort-icon` (`arrow-up-down` until sorted, then `arrow-up` or `arrow-down`). The app sorts
  and sets `aria-sort`; the CSS draws the state: `none` leaves the arrow in tertiary text, and
  `ascending` or `descending` make the label primary text and semibold, with the arrow in the same
  colour. In a `th.num` the button fills the cell and sits at the inline end. The label keeps the
  header's capitals and tracking, and the button is a 24px target that does not make the row taller.
- **PyPI-ready:** `docs/PYPI.md` is the package page, the release builds an sdist next to the
  wheel, and an opt-in `pypi` job publishes with trusted publishing once the maintainer turns it on
  ([CONTRIBUTING.md](CONTRIBUTING.md), "Publishing to PyPI") (#2, #6).
- **`python -m forgeui icons PATH...`** lists the emoji and Material icon names an app should draw
  with the bundle's icons, one `path:line: what -> icon` line each, the way `iconFor()` reads them.
  It is advisory: `--check` is an optional CI gate for an app that is already clean, `--json` is for
  tools, and a line marked `forgeui: allow-icons` keeps its emoji. It skips comments, docstrings and
  `test`/`tests` folders, and reports `…` and `×` only as the whole text of an element, never inside a
  quoted string. AGENTS.md lists it as an advisory step, and `docs/ICONS.md` says how to move an app
  over. `×` now maps to `x` as well, since it is the usual hand-typed close glyph (alone only:
  `3 × 4` stays a sign).
- **Before/after screenshots on pull requests:** CI renders the specimen in every theme for the PR
  and its base branch and uploads both as the `specimen-screenshots` artifact.
- `--text-disabled` is documented as what it is: a 3:1 floor for disabled controls only (WCAG
  1.4.3 exempts them); every other quiet text uses `--text-tertiary` at 4.5:1 (#9).

**Changed**

- Every icon's drawing changed. The names and the API stay the same (`icons.svg#name`,
  `UIComponents.icon()`, `iconFor()`, `forgeui.quasar_icon()`), but the redrawn icons sit slightly
  inside the old 2..22 box, so they read a touch smaller at 24px. A screenshot test will see every
  icon move.
- `update.py` with no `--ref` stops before a major release and says to read this file and rerun
  with `--ref v<new>`; `--check` reports the update as a major. An explicit `--ref` or `--source` is
  the deliberate yes. It guards the next major: a 1.x copy's own `update.py` moves to 2.0 without
  asking, which is safe because 2.0 removes nothing from the bundle.
- `python -m forgeui --version` prints `themeforge <version> (bundle <version>)`.

**Removed**

- `sync_theme.py install`, the machine-local app registry and `UI_THEME_APPS`, deprecated since
  1.2.0 (#11).

**Fixes**

- A copy button that is only an icon keeps it: `init()` names it with `aria-label` instead of
  replacing the icon with the word "Copy", and the "Copied" feedback swaps only a button's word,
  never its icon (#15). An icon-only label that is not a button (`.ui-setting__env`) gets
  `role="img"` with its `aria-label`, so screen readers read it.
- `loadLocale()`: only the newest call applies, so `data-locale="auto"` and an app's own
  `loadLocale('ja')` no longer race, and a new language file's words replace the previous file's
  instead of mixing with them (#14).
- `update.py` checks every path it will write before writing anything, so a subfolder that is a
  link to somewhere else is refused rather than written through, and the message names the link (#13).
- `forgeui.head_html()` and `forgeui.quasar_icon()` notice a copy vendored again under a running
  server: their caches follow the files' modification times (#16).
- The specimen preview image runs on nginx 1.30 (the 1.28 base it used stopped getting updates in
  February), pinned by digest; it listens on IPv4 only, so it starts on hosts with IPv6 turned off;
  and compose passes `REVISION` and `CREATED` into its labels (#7).
- Docs: scrollable table wrappers take `tabindex="0"`, `role="region"` and a label (#4); the
  specimen has a language switch (#5); the README's head example includes the
  high-contrast pair and says how to roll back (#8).

## 1.4.0

The icon set grows from 48 to 105 so it covers what the LaserLloyd apps draw today. An audit of
DisPatch (Chat and Voice), MailForge, StudioForge, ChatForge, CrucibleForge, SpeechForge,
InfoForge and TransForge found 57 icons they use (as emoji, Material Icons names or
hand-drawn SVG) that the set did not have. Nothing is removed or renamed.

- **57 icons added**, all Lucide 1.50.0: `activity` `archive` `arrow-down` `arrow-right`
  `arrow-up` `arrow-up-down` `ban` `book-open` `brain` `camera` `chevron-left` `chevron-up`
  `circle-question-mark` `clipboard-list` `clock` `cloud-off` `code` `cpu` `database`
  `ellipsis-vertical` `eraser` `eye` `eye-off` `flag` `flask-conical` `gauge` `grip-vertical`
  `history` `image-off` `inbox` `key` `life-buoy` `list` `list-checks` `lock-open` `mail`
  `mail-open` `maximize-2` `messages-square` `moon` `music` `pause` `pin` `power` `reply` `save`
  `shield` `shield-alert` `shield-check` `sliders-horizontal` `smartphone` `sun` `tag` `target`
  `undo-2` `unlink` `user-plus`. The sprite is 33 KB (5 KB gzipped).
- **Material Icons names:** every icon lists the Material names that mean it (223 in all), in
  `icons.json` and the table in [`docs/ICONS.md`](docs/ICONS.md), for the NiceGUI apps.
- **`forgeui.quasar_icon(name, prefix="/theme")`** returns Quasar's `svguse:` string for an icon,
  from its name or a Material name it lists: `ui.button(icon=forgeui.quasar_icon('delete_forever'))`
  draws `trash` from the sprite (checked against the Quasar that NiceGUI 3.18 ships).
- **Emoji map:** 263 emoji and symbols (from 164). These now name the closer new icon: ✉📧📨📩📮
  `mail` (was `send`), 📥📬 `inbox`, 📷📸 `camera` (was `image`), ⬆ ⬇ `arrow-up`/`arrow-down` (were
  `upload`/`download`), ◂◀‹❮ `chevron-left` (was `arrow-left`), ⋮ `ellipsis-vertical`, 🗄
  `database` and 🗃📦 `archive` (were `folder`/`puzzle`), 📋 `clipboard-list`, 📖📚 `book-open`,
  🔑🗝 `key` and 🛡 `shield` (were `lock`), 🎛🎚 `sliders-horizontal` (was `wrench`), ⛔🚫 `ban`
  (was `circle-x`).
- **Policy:** the set holds what the apps draw rather than a fixed count: an icon is added when an
  app needs one and no icon already means it, and the build refuses more than 120.

## 1.3.0

Icons, so apps stop using emoji as icons. Nothing is removed or renamed.

**Icons** ([`docs/ICONS.md`](docs/ICONS.md))

- **`ui-theme/icons.svg`**: 48 outline icons from [Lucide](https://lucide.dev) 1.50.0 (ISC; the
  notice ships as `ui-theme/icons-LICENSE.txt`), one sprite of 15 KB (3 KB gzipped). Use:
  `<svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#settings"/></svg>`.
  They draw in `currentColor` with the theme's stroke weight, so every theme colours them. The set
  covers app chrome (actions, navigation, status, areas, people and AI, system, media,
  reactions) and stays under 50; icon names are public API like token names.
- **`.ui-icon`** (1.25em, or `--sm` 16px, `--md` 20px, `--lg` 24px, or `--ui-icon-size`) with colour
  modifiers `--muted`, `--accent`, `--success`, `--warning`, `--danger`, `--info`.
- **Emoji, three ways:** as an icon (an emoji in app chrome becomes the outline icon it stands
  for), as text (`.ui-emoji`: a typed emoji in the text colour, text presentation), or in colour
  (`.ui-emoji--color`: native colours, toned by the theme's `--media-filter`, so Night Red keeps
  them red).
- **`ui-components.js`:** `UIComponents.icon(name, { label, size })`, `UIComponents.iconFor('🗑️')`
  (the icon an emoji or symbol stands for: 164 mapped, e.g. ⚙ 🗑 📁 ✅ ❌ ✕ ▸ ☰),
  `UIComponents.icons()`, `UIComponents.emojify(element, 'icon' | 'text' | 'color')`, and
  `data-ui-emoji="..."` on an element to do it on load. The sprite is found next to the script
  (`data-icons` overrides); on another origin (the CDN) it is fetched once and inlined, because
  `<use>` cannot cross origins. `ui-theme.d.ts` types the icon names.
- **`ui-theme/icons.json`**: the names, labels, uses and emoji map, for server-side templates
  and agents.

**Tokens** (added in every theme)

- `--icon-stroke` (2; 2.5 in the high-contrast pair and under `prefers-contrast: more`).
- `--font-emoji`: a monochrome-first stack (Noto Emoji, then system symbol fonts) for `.ui-emoji`.

**Releases**

- **Merging a version bump to `main` is the release.** `.github/workflows/release.yml` checks the
  tree, builds the release zip and the wheel, and publishes a GitHub release with the tag, so
  `update.py`'s "latest" (the tag that `main` names) always exists.
- **`ThemeForge-<version>.zip`** (`tools/release_zip.py`): the bundle, `AGENTS.md`, the docs, tokens
  and examples, for handing to an AI agent or an offline machine.
  `https://github.com/LaserLloyd/ThemeForge/releases/latest/download/ThemeForge.zip` is always
  the newest.

## 1.2.0

The package is now called **ForgeUI** (the repository stays ThemeForge, and the shipped
contract is unchanged: the `ui-theme/` folder, `window.UITheme`, every `--token` and every
`ui-*` class keep their names, and `VERSION` still reads `ThemeForge <version> <hash>`).
Nothing is removed or renamed. The index of the rules is the new
[`docs/THEME_SYSTEM.md`](docs/THEME_SYSTEM.md).

**Distribution**

- **`forgeui` Python package** (`pyproject.toml`, a pure-data wheel, standard library only,
  Python 3.9 or newer): the `ui-theme/` bundle as package data, plus `forgeui.static_dir()`,
  `forgeui.head_html()` (the head tags in the required order, with `?v=` hashes, adapters,
  overlays and a CSP nonce), `forgeui.head_html_from_manifest()` and `forgeui.mount(app)` for
  FastAPI and NiceGUI. CI builds the wheel and sdist (`python -m build`, `twine check`) on Linux
  and Windows and vendors the examples with the built wheel. Not on PyPI yet: the name `forgeui`
  there belongs to an unrelated project, so the docs install from the release tag
  (`pip install "forgeui @ git+...ThemeForge@v1.2.0"`) until the distribution is renamed or published.
- **`python -m forgeui vendor [--version X] [--check] [--force] [--source <zip|folder>]`**, driven
  by a `forgeui.json` manifest kept in each app's own repository (`dest`, `version`, `adapters`,
  `extra_files`, `settings`): verifies `files.json` before writing, refuses to overwrite
  hand-edited files, writes `VERSION` last, and `--check` exits 1 on drift (version, stale,
  edited or missing files, changed overlays, settings that name a theme the bundle lacks).
  Overlays live under app-owned names and are never appended into bundle files. `init` writes a
  starter manifest and `head` prints the head tags.
- **Deprecated:** `sync_theme.py install` and its machine-local app registry (`--apps`,
  `UI_THEME_APPS`). Both still work and print a message; the next major version removes them.
  `update.py` is unchanged and still the route for apps without pip.

**Components** (CSS in `ui-components.css`, behaviour in `ui-components.js`)

- **Settings row** `.ui-settings` / `.ui-setting`: label, description, control, a reset-to-default
  button that appears only while the value differs, a Basic/Advanced marker
  (`data-level`, with `data-level-filter="basic"` on the group) and a "set by environment" badge
  that locks the control (`data-source="env"`). `UIComponents.setting(row, { default, onReset })`.
- **Copy field** `.ui-copy` and `UIComponents.copy(el | string)`: clipboard API on secure
  contexts, hidden-textarea `execCommand` fallback on plain `http://` pages, "Copied" feedback and
  a polite announcement. `.ui-codeblock__button` now copies the code too.
- **Inline validation** `UIComponents.validate(field, message, { focus, announce })`:
  `aria-invalid`, a `.ui-error` after the control, `aria-describedby` and a live-region
  announcement; an empty message clears it.
- **Progress with cancel** `.ui-progress-row` (label, value, detail and a cancel slot;
  `data-state` for how a finished row ended), and an **empty-state action slot**
  (`.ui-empty__actions`, `__desc`, `__icon`).
- `.ui-visually-hidden`, and `.ui-error:empty` is hidden.

**Themes**

- **`high-contrast` (dark) and `high-contrast-light`:** a dedicated pair with the new `high`
  contrast profile: 7:1 for every text colour (tiers, links and hover, status text, labels on
  fills, syntax, narrative roles), 4.5:1 for edges, the focus ring, state indicators and chart
  colours, 3:1 for every line, status hues far apart, and an opacity audit that fails any
  translucent colour token (the media scrim and canvas overlays are exempt). Surfaces, strokes,
  glows and the scrim are solid, shadows are zero-size and the focus ring is 3px.
- **`slate`:** a neutral grey-blue "professional default" with a steel accent, muted status
  colours and denser geometry (radii 3 to 12px, controls 26, 32 and 40px).
- All three are core themes; `<html data-contrast-profile>` can now be `high`
  (the TypeScript declarations list it).

**i18n and accessibility of the helpers**

- A string table for every word the JavaScript puts on the page (`UIComponents.setStrings`,
  `strings`, `t`, `resetStrings`), `loadLocale('ja')` and `data-locale="auto"` on the script tag,
  `data-ui-str-<key>` attribute overrides on any element, `{placeholder}` filling, and Intl
  `formatNumber` / `formatDate` in the page's language.
- `ui-theme/locales/en.json` and `ja.json`.
- `tests/runtime.html` now checks long pseudo-translated words at 800px and 320px for overflow,
  and a right-to-left page; unit tests check that every language has every key.

**Fixes**

- `python -m forgeui --help` and `--version` answer even when the bundle folder is missing (they
  say `bundle missing` instead of raising).
- `sync_theme.py check` (and two unit tests) no longer fail on a clean checkout: sibling
  `LaserLloyd/*` links are allowed in a "Used by" section (a link to the archived UnifyingTheme
  there, or a sibling link anywhere else, is still rejected).
- `check` now also verifies that `docs/THEME_SYSTEM.md` lists exactly the themes of
  `src/themes.json`, and `build` regenerates that list.

## 1.1.2

- Forest: `--cta-gradient` starts from a lighter step of its green accent and `--notify` is
  the pale lichen of its focus ring. 1.1.0 had carried the stops of an earlier brown Forest.

## 1.1.1

- `install` and `update.py` accept a copy whose `VERSION` reads `ui-theme <date> <hash>`, the
  stamp the drop-in folder carried before the first release, instead of refusing it as "not
  a ui-theme folder".

## 1.1.0

Three tokens every theme now defines, and the runtime says which contrast profile is on.
Nothing is removed or renamed.

- **`--cta-gradient`:** the gradient fill for a primary call to action, from the hover step
  to the resting step (a background image only; its label still uses `--on-cta`). Core
  themes carry the gradient DisPatch shipped with; opt-in themes derive theirs.
- **`--notify` and `--notify-idle`:** the unread indicator, solved as a pair against the
  rail and sidebar grounds: `--notify` at 4.5:1 or better on `--surface-0` and `--surface-1`,
  `--notify-idle` at no more than 3:1 there, and the two at least 3:1 apart. The contrast
  checker enforces all three (the idle rule is its first ceiling).
- **`<html data-contrast-profile="standard|night">`:** set by the runtime next to
  `data-theme`, so component CSS can adapt to a night theme without naming a slug;
  `UITheme.theme()` carries `contrastProfile` and the TypeScript declarations list it.
- **Mono font stacks:** `SFMono-Regular` and `Menlo` dropped from every `--font-mono`.
  `ui-monospace` already covers Apple, and on Linux fontconfig maps both names to a
  proportional sans, so code rendered proportionally there.
- **`sync_theme.py install`:** writes each copy's `VERSION` last, so a copy that failed
  partway never reads as current; when every registered app was skipped it says so and
  exits 1 instead of printing "installed" after writing nothing.

## 1.0.0

First public release.

- **Ten themes:** Purple (the base), Midnight Gold, Glacier, Forest, Paper and Daylight
  (core); Electric Yellow, LaserLloyd, LaserLloyd Light and Night Red (opt-in). Every theme
  passes `tools/check_contrast.py` with no failures.
- **The drop-in bundle `ui-theme/`:** runtime, base layer with the text standard, component
  layer, tokens, adapters, `themes.json`, `update.py`, and `files.json` checksums.
- **Runtime:** `data-default="auto"` follows the OS light/dark preference until the visitor
  picks (with `data-default-dark` / `data-default-light`); `UITheme.reset()`; the picker
  offers "Match system" in auto mode; pickers and toggles a framework renders after load
  mount themselves; `window.UI_THEME_MANIFEST` takes `themes` as an array or a comma string;
  another tab's `localStorage.clear()` repaints the default.
- **TypeScript:** `ui-theme.d.ts` declares `window.UITheme`, `window.UIComponents` and the
  `ui-theme-change` event.
- **Control states:** new tokens `--selected`, `--on-selected`, `--unselected-border` and
  `--unselected-fg`. On, checked, pressed and current read by fill and shape in every theme
  (an accent "on" beside a grey "off" was 1.0-1.6:1 in most themes); disabled controls are
  dashed and unfilled. Native checkboxes and radios take `--selected` as their accent colour.
- **Component layer `ui-components.css`:** buttons, fields, checkbox, radio and switch (with
  on/off marks and an optional On/Off label), cards, wells, stats, badges, counts, dots,
  callouts, tabs, segmented controls, tables, lists, dialog, menu, tooltip, toasts, progress,
  spinner, skeleton, code block, empty state, chat bubbles, an app shell and layout helpers.
  Logical properties throughout (works right-to-left); forced-colours safe.
- **More components:** breadcrumbs, pagination, avatar, chips (removable and selectable),
  disclosure/accordion (`<details>`), drawer (side sheet on `<dialog>`), fieldset, file input,
  sticky table header, a tooltip that opens below. Counts are neutral by default (`--accent`,
  `--danger` variants); status dots use the status text colours.
- **Printing:** a dark theme prints in a light one (`data-print-theme`), and print hides the
  side nav, toasts, menus, drawers and tooltips.
- **High contrast:** under `prefers-contrast: more` every theme raises its lines to the
  control-edge strength and its tertiary text to the secondary tier.
- **Chart ramps:** `--seq-1` ... `--seq-5` and `--div-1` ... `--div-5`, mixed from each theme.
- **`ui-components.js`:** themed `confirm()`, `alert()`, `prompt()` and `toast()`.
- **New tokens:** `--code-header-bg` and `--code-stroke` (code block chrome, dark in every
  theme), `--media-filter` (images marked `.ui-media`; Night Red turns them red).
- **Adapters:** NiceGUI/Quasar (toggles, checkboxes and radios use the control-state design;
  disabled controls are dashed at full opacity), Tailwind CSS v4 (`@theme inline` mapping)
  and a Tailwind v3 preset.
- **`update.py`:** installs and updates a copy from GitHub releases, verifies every file,
  replaces only the files it owns, refuses hand-edited files, and resumes a run that stopped
  half way (a file held open).
- **Design tokens:** `tokens/<theme>.json` in the W3C DTCG format, generated from the CSS.
- **Contrast fixes** carried into this release: Purple `--text-secondary` #a0a0bd,
  `--accent-hover` and `--cta-hover` #8250f0, `--border-strong` #6f6f9c; Paper
  `--text-secondary` #4a3722, `--success-text` #0e4a2e, `--warning-text` #5a3a00,
  `--danger-text` #8a1a15; Glacier and Forest slider fill on the highlight colour; Paper and
  Daylight `--unselected-border` on the tertiary ink.
- **Contrast checks for every pair the components render,** with the values they caught:
  `--rp-ooc` takes the tertiary ink in Purple, Paper, Electric Yellow and LaserLloyd Light;
  `--chart-axis` reaches 3:1 in Purple (#66668a), LaserLloyd Light (#788794) and Night Red
  (#bc0000); `--canvas-handle` is white in the three light themes (it sits on the dark mask);
  Paper's `--text-link` is #781a14 (4.5:1 on its darkest surface); Night Red's
  `--diff-remove-text` is #ff3000.
