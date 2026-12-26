# Making characters that talk

From one picture to a character for the part [stage](parts/stage.md). This page is for a person first, then for
an app, then for an AI agent that is asked to do either. The format of the result is in [RIGS.md](RIGS.md).

## For a person

1. Take a picture of one face from the front, on a plain background: PNG, JPEG or WebP, 512 dots or more.
2. Run `python -m forgeui avatar robin.png` in a copy of ThemeForge. A page opens; it lives on your computer only.
3. Drag the boxes onto the eyes, the brows and the mouth, a little larger than the thing itself. Choose the kind of
   face. Set what sunglasses or a mask hide to *Covered*, and what is not there to *None*.
4. Press *Talk*, *Think* and *Happy*. If you like it, press *Save*: that is the finished character, for free.
5. For more, set your key first (`MINIMAX_API_KEY`) and start again. *Find the face for me* places the boxes (it first says who the picture is sent to).
   *Draw better parts* asks for up to four pictures and says what they cost before it sends them.

| it says | that means |
|---|---|
| made from the picture | no drawing was asked for, or it was turned down; the reason stands next to it |
| its background is not one flat colour | the service did not follow the request. *Draw again* asks for that one picture only |
| it is not the same picture any more | the service changed the character. The face made from your picture is used |
| the plan does not include this model | nothing was drawn. The maker never moves to another model or way of paying by itself |

**What it costs** with MiniMax (December 2026, paid by use): about $0.043 for each drawn picture, so up to about
$0.17 for a character. Whether a subscription covers `MiniMax-H3-Image` depends on the plan; the first picture tells.

## For an app with bots of its own

The browser part is `maker`; the keys stay on your server, behind two addresses of yours:

| your address | gets | calls | gives back |
|---|---|---|---|
| `POST /api/avatar/look` | `{ picture, prompt }` | a vision model, OpenAI-style `chat/completions` | the text |
| `POST /api/avatar/edit` | `{ pictures, prompt, aspect, area }` | an image model that draws from pictures | a `data:` address |

`look()` and `edit()` in [`forgeui/avatar.py`](../forgeui/avatar.py) do both for MiniMax with nothing but Python's
standard library. Copy them, or write the same two for the service your app already has. They hold for any service:

- Only a signed-in person may call them, with a limit per person and day, and the size of a request bounded.
- `edit` can take minutes and is paid for even when nobody waits any more. Give it 15 minutes, never repeat it, and
  run it as a job if your proxy cuts long requests off.
- Answer a refusal with its own words. `ServiceError.kind` is `key`, `money`, `plan`, `refused`, `busy`, `input` or `service`.
- Say on the page that the picture is sent, and to whom.
- Take prompts only from signed-in people, as you would a chat message: the browser writes them.

Save the rig next to the bot's picture, after `UIComponents.stage.check(rig)`, and keep the picture: it is what the
stage falls back on. A rig from a stranger is data and cannot run anything, but check it all the same.

```js
const rig = await fetch(`/bots/${id}/character.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
UIComponents.stage(host, { avatar: rig || bot.picture, still: bot.picture, name: bot.name, audio });
```

Another way of taking a character apart, such as a model that gives real layers, fits in too: anything that
writes a rig works with the stage.

## For an AI agent

- Asked for "a talking avatar from this picture": run the command above with `--no-open`, give the person the address,
  and let them look. Do not judge the looks yourself and do not press *Draw better parts* for them; it costs money.
- Asked to join it to an app: load the part `maker`, write the two addresses, pass `onAccept`. Do not write a cutter,
  a prompt or a face finder of your own; all three are in `ui-maker.js`.
- To try a key: `python -m forgeui avatar robin.png --find`. It prints where the face is and draws nothing.
- To see why a part was not used: `maker.made.slots`.
- A new kind of face is a few lines of data in `templates`, not code. If a character needs parts that move on their
  own (ears, a tail, a hat), add them to the rig: `lag` and `extras` in [RIGS.md](RIGS.md).
- Never put a key in a file of the repository, in a page or in a test.

## How it works

The marked places are filled from the skin around them, so there is a face without features. What differs between that
and the picture is the feature, cut out dot by dot. The picture itself is never redrawn where it can be seen.
Drawn sheets come on a flat colour the character does not have; code makes that colour see-through, finds out how the
sheet lies on the picture, evens out the colours at the edges and measures each cell of a grid. Head and body move
apart only if both were drawn whole; otherwise the picture moves a little, in one piece.

**Tried with the live service** (MiniMax on a subscription, December 2026; the tests themselves still run against a
stand-in). A picture goes as a `data:` address. Finding the face took about 8 seconds, a drawn picture 15 to 20, and the
subscription covered `MiniMax-H3-Image`. Two characters were made with one press each:

| picture | drawn | made from the picture, and why |
|---|---|---|
| a drawn face from the front, 1004 dots, on a soft gradient | eyes, mouths | face: "its background is not one flat colour"; body: "the face has to be drawn first", so it was not asked for (3 pictures, not 4) |
| a pixel frog, 320 dots, on black | face, body, mouths | eyes: "it does not show a pair of eyes" (the boxes that were found held only the pupils) |

So give it a picture on one flat colour, and look at the eye boxes of a character with large eyes before you draw.
A wrong key says "the key was not accepted", an address that is not there "the service could not be reached", a file
that is no picture "the service did not understand the request", and a service that stays silent "the service did not
answer within … seconds", with the warning that the drawing may have been paid for. Not seen yet: a plan whose limit is used up.
