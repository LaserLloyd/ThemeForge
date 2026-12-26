# stage on a clock of its own

Several [characters](stage.md) on one time. Comes with the part `stage`.

```js
const time = UIComponents.stage.clock();                      // it starts playing, as the page's clock does
const a = UIComponents.stage(left, { avatar: owl, clock: time }), b = UIComponents.stage(right, { avatar: cat, clock: time });
time.pause();  time.step(500);  time.play();                   // time.now (ms that have passed), time.playing
```

Playing, they are drawn in the same frame, and a hidden page or a character out of sight behaves as on the page's clock.
`step(ms)` moves all of them by exactly that, playing or not. A character that fails does not stop the others; `destroy()`
takes it off the clock. `bot.step(ms)` still moves one alone.
