# The character package (`forge-rig`, version 1)

What the part [stage](parts/stage.md) plays, and what a person or an AI
agent can write by hand. It is one JSON file. The engine knows no animals and no body parts: it moves
**channels**, and the package says what each channel does to which part. Examples: `src/rigs/person.json`
(shapes) and `src/rigs/frog.json` (pixels); eleven more in `src/animals/`.

## The file

| Key | What it is |
|---|---|
| `format`, `version` | `"forge-rig"`, `1`. A higher version is refused with a clear message; a lower one is brought up to date by a migration step |
| `name`, `author`, `license`, `origin` | who made it, how, and what others may do with it. The stage shows only the name |
| `size` | `[width, height]` in the drawing's own units; everything below uses them |
| `focus` | the circle people see: centre `x`, `y`, width `w`; `face` is the width of the face. A face under 45% of the circle is moved closer |
| `style`, `rate` | `"smooth"`, or `"stepped"` with 8 to 12 drawings a second |
| `pixel` | `true`: whole-number scaling, whole-cell moves, no turning or stretching |
| `backdrop`, `palette` | a colour behind everything; colours by name (one letter each for `rows`) |
| `images` | pictures by name: `data:` PNG, JPEG or WebP, or files beside the package. Never SVG, never another site |
| `template` | which layout it follows: `flat-front-face`, `wide-mouth`, `round-animal`, `screen-face` |
| `features` | `eyes`, `brows`, `mouth`: `present`, `covered` or `none`. For tools; the engine goes by the parts that are there |
| `moods` | the moods allowed. Leave `angry` out for a character that should never look it |
| `personality` | `energy`, `curiosity`, `sleepiness` from 0 to 1, `sleep: false` to stay awake |
| `parts`, `clips`, `extras` | below |

Keys the engine does not know stay in the file, so a newer tool's work survives an older app. Kinds and
channels of your own take a prefix (`"myapp.glow"`); an engine that does not know a kind leaves it out.

## A part

| Key | What it is |
|---|---|
| `id`, `tags` | its own name; the names clips use (`hair`, `ears`), so one clip fits many characters |
| `parent` | moves with that part. `pivot` is the point it turns around |
| `z` | drawing order, low first |
| `art` or `arts` | one drawing, or several by name. `rest` is the one shown first |
| `swap` | which drawing: `{ "by": "mouth" }`, or by a channel past its marks: `{ "by": "lids", "at": [[0.3, "half"], [0.86, "shut"]] }` |
| `moves` | per channel, what a value of 1 adds: `x`, `y`, `rotate` (degrees), `scaleX`, `scaleY`, `skewX`, `opacity`. -1 does the opposite |
| `mask` | seen only inside the first shape of that part: an iris in its eye |
| `lag` | follows late, like hair: `hz` (2 to 3), `damp` (0.2 to 0.5), `turn`, `shift`, `most` in degrees |
| `opacity` | 0 to 1; start at 0 and let a channel bring it in |

A drawing is one of `{ "draw": [{ "path", "fill", "stroke", "width", "opacity" }] }`,
`{ "rows": ["..aa..", …], "at": [x, y] }`, `{ "image": "sheet", "crop": [x, y, w, h], "at": [x, y, w, h] }`.

**Mouths:** `closed` `smile` `frown` `small` `open` `wide` `round` `teeth`. Two are enough; a missing one is
replaced by its nearest. Give the mouth part its `width`, so the stage knows when it is too small to read.
**Eyes:** white, iris masked by it, a lid in skin colour that slides down, a lash line that swaps.

## Channels

| Channel | -1 to 1 |
|---|---|
| `head.turn` `head.tilt` `head.nod` | right is positive; down is positive for `nod` |
| `body.lean` `body.rise` `body.turn` | |
| `eyes.x` `eyes.y` | right and down |
| `lids` | 0 open, 1 shut |
| `brows.lift` `brows.tilt` | up; 1 is angry, -1 is worried |
| `breath` `voice` | 0 to 1 |

Keep the amounts small. With layers: head 6° and 4% of the picture. A flat picture: 2° and 2%, because nothing
is painted behind it. Breath: 1% of the height at most. For depth, let near parts (nose) move a little more on
`head.turn` than far ones (back hair, the other way).

## A clip

```json
"tuckIn": { "length": 1600, "layer": "gesture", "priority": 1, "interrupt": true,
  "trigger": { "state": ["bored", "drowsy"] },
  "tracks": { "head.nod": [[0, 0], [120, -0.1], [400, 1], [1200, 1], [1600, 0]] },
  "swap": { "eyes": [[300, "shut"], [1300, null]] },
  "hide": { "ears": [[350, true], [1300, false]] },
  "order": { "head": [[300, 5], [1300, 20]] },
  "mask": { "head": [[300, "shell"], [1300, null]] },
  "marks": [[400, "hidden"]] }
```

Times are in ms. `tracks` add to what the character is doing; an ease can follow the value: `"snap"`,
`"linear"`, `"hold"`. `swap`, `hide`, `order` and `mask` name a part or a tag; `null` lets go. A mark fires the
stage's `mark` event, for a sound or a line of your own. With a `trigger` it plays by itself in those states;
any clip plays with `play('tuckIn')`. Speech cuts it off unless `interrupt` is `false`.

## A movement as a file of its own

```json
{ "format": "forge-clip", "version": 1, "name": "tuckIn",
  "needs": { "channels": ["tuck", "lids"], "tags": ["head"] }, "clip": { "length": 1600 } }
```

The part [motion](parts/motion.md) writes and reads these. `needs` is worked out from the clip. On a character that lacks a
channel or a tag, that row is left out and said; when nothing fits, the file is refused.

## A scene

`{ "format": "forge-scene", "version": 1, "size": [400, 400], "palette": {}, "loops": {}, "parts": [] }`: the parts are those of a
character. Each channel has a loop instead of a mind: `"clouds": { "kind": "drift", "seconds": 60, "from": 0 }`. `drift` goes from 0 to
1 and starts again, `sway` goes between -1 and 1, `pulse` between 0 and 1. `states` names when it shows. More in
[scenes](parts/scenes.md).

## How it moves

The numbers are `UIComponents.stage.feel`. Poses hold for 2 to 8 seconds and change in 0.2 to 0.3, with a small
dip before and a small overshoot after. Head and body choose apart, so eight poses each make 64 ways to stand.
A mouth stays at least 83 ms and closes within 150 ms of silence. Moving slowly all the time is what makes a
puppet look cheap; holding still and then moving with purpose does not.

## From a picture

The part [maker](parts/maker.md) writes such a package from one picture; [AVATARS.md](AVATARS.md) says how.

## Not built, and where it would go

An editor for clips, scenery behind and in front of the character, several characters on one stage, and
players for Lottie or VRM files. The slots are there: `background` and `ground` tags, `z`, `mask` and `marks`,
package keys that are kept, `clock: 'manual'` for one shared clock or an export to video.

## Checking one

`UIComponents.stage.check(rig)` gives `{ rig, notes }` or an error that says what is wrong. Limits: 12 MB,
160 parts, 1500 shapes, 60 pictures, 200 clips.
