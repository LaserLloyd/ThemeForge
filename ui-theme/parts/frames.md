# frames

A frame editor on a picture: panels, crops, regions, masks. Files: `ui-frames.js`, `ui-frames.css`. Needs: core, `ui-menus.js`.

```js
const editor = UIComponents.frames(document.querySelector('#page'), {
  image: '/pages/12.webp', size: [1600, 2400],          // the picture's own pixels
  frames: page.panels,                                  // [{ polygon: [[x, y], ...], ...your fields }]
  onChange: (panels, { kind }) => save(panels)
});
```

**How it is used**

| To | Do |
|---|---|
| start | New frame (N) puts a square in the largest free place; or drag on the empty picture |
| move a frame | drag inside it |
| move one side | point at the side and drag; the corners follow along the sides next to it |
| move one corner | drag the corner anywhere; Shift keeps the frame a box |
| move both frames at a gap | drag in the middle of the gap, or Shift and drag a side |
| add a point | double-click or right-click the side, keep holding to drag it |
| take a point away | double-click or right-click it |
| copy a frame | Ctrl (Command on a Mac) and drag it, or Ctrl+D |
| cut, merge, even out the gaps | X and a line across; select two, M; G |
| place freely for a moment | hold Alt while dragging |

Touch: tap a frame to choose it, then drag; hold a side to add a point, hold a corner to take it away; two fingers zoom and move the picture. Keyboard: Tab to a frame, arrows move it (Shift by 10), S and C walk its sides and corners and the arrows move that one, Insert adds a point, Delete removes, Ctrl+Z and Ctrl+Y.

| Option | Meaning | Default |
|---|---|---|
| `image` `size` `alt` | address, `[width, height]`, words for the picture | `size` from the picture |
| `frames` | your records; every field you had is kept | `[]` |
| `min` `corners` | smallest side in picture px; most corners | 12 60 |
| `snap` | how near, in screen px, before it lines up | 6 |
| `gap` `gutter` | the widest space that still counts as a gap; the gap that new cuts, copies and Even gaps use, in picture px | 6% of the picture; the page's usual gap |
| `tools` | which buttons, in order | all |
| `features` | first state of each switch below | all on |
| `hide` | switches not to offer | none |
| `remember` | where the switches are kept, per person; `''` for nowhere | `ui-frames` |
| `suggestions` | shapes shown dashed; a click takes one | none |
| `find(point)` | your own edge search: a promise of a shape | no button |
| `onSelect(ids)` `onStatus(text)` `onBusy(on)` `onReady()` `onFeatures(on)` | | |

**The switches** people have under Options: `snapFrames`, `snapEdges`, `snapGaps`, `gaps` (both sides of a gap move together), `sketch` (drag on the empty picture draws), `glass` (a magnifier), `sizes`, `tips`. The editor works with any of them off.

Returns `value()`, `load(frames)`, `selected`, `select(i)`, `tool`, `setTool(name)`, `features`, `setFeature(name, on)`, `square()`, `add(polygon)`, `duplicate()`, `remove()`, `merge()`, `split(a, b)`, `halve('across' or 'down')`, `even()`, `straighten()`, `move(from, to)`, `order('ltr', 'rtl' or 'vertical')`, `crop(i)`, `undo()`, `redo()`, `zoomTo(n)`, `key(event)`, `suggest(shapes)`, `busy`, `destroy()`.

**What comes out:** each record as it went in, with `polygon` in whole pixels, `bbox` `[x0, y0, x1, y1]`, `reading_idx` from 1, `over` when it had holes or extra shapes, and `key: null` for a new or copied frame. A cut keeps the record on the first piece. A shape that would cross itself, be thinner than `min` or need more than `corners` is never saved; frames that do not face each other are not merged, because the space between them would be swallowed.

**Built in, do not write again:** zoom, picture loading, hit areas in screen pixels at any zoom, one undo step for each drag, Escape to give up a drag, right-to-left, spoken frames.

**Do not** scale the coordinates yourself or lay your own handles over it.

## Coming from an editor of your own

An older editor that calls back for every change (`select`, `shape`, `split`, `merge`, `add`, `remove`) becomes one `onChange` with the whole list. The records stay the same, so nothing stored has to change:

1. Replace the editor's element with an empty `<div>` and call `frames()` with the same picture, size and records.
2. In `onChange` write the list into your page record in one step (`record.panels = panels`) and save as before. Drop your own undo: the editor has one.
3. `reading_idx` is set from the order of the list. Your buttons for left-to-right or right-to-left call `editor.order()`; an order list beside the picture calls `editor.move(from, to)`.
4. Send your page's `keydown` to `editor.key(event)` if shortcuts should work without a click on the picture first; it returns true when it used the key.
5. When another picture is shown call `destroy()` and make a new one.
