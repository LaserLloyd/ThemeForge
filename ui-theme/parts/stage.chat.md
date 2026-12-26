# stage in a text chat

A [character](stage.md) for a reply that is read, not heard. Comes with the part `stage`.

**Talking without sound:** in a text chat, `const voice = bot.read()`, then `voice.add(piece)` for each piece of the reply as
it comes (cut anywhere) and `voice.end()`. The mouth keeps a reading pace (`pace`, words a second, 2.5), pauses at stops and
line ends, and takes a beat for each character of Chinese, Japanese, Thai and the like. A stream faster than that is
skimmed: no more than `behind` ms (3000) waits to be spoken, `Infinity` speaks it all. `voice.stop()`, `bot.stop()`, a
`say` or the next `read` end it at once, and later `add`s do nothing. With less motion the mouth stays still in the talking pose.
