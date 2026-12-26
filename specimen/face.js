/* face.js: what face.html does. The parts an app would write are bot, talk() and the buttons. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id);
  const cast = { Person: UI.stage.rigs.person, Frog: UI.stage.rigs.frog };
  ['duck', 'cat', 'dog', 'robot', 'owl', 'penguin', 'tortoise', 'bee', 'fruitbat', 'octopus', 'lobster'].forEach((k) => { cast[UI.stage.rigs[k].name] = UI.stage.rigs[k]; });
  const bot = UI.stage($('stage'), { avatar: cast.Person });
  const lines = {
    neutral: ['Hello. I wait here until you talk to me, and I look around while I do.', 'I can think, work and listen too. Try the buttons below.'],
    happy: ['That is good news! Tell me the rest of it.', 'It worked the first time. I did not expect that!'],
    sad: ['Oh. I hoped that would go better.', 'I am sorry. Shall we try another way?'],
    surprised: ['Wait, what? Say that again.', 'Oh! I did not see that coming.'],
    angry: ['No. That file was not yours to delete.', 'I told it twice, and it did it again.']
  };
  let mood = 'neutral', turn = 0, context = null, out = null, notes = [], ends = 0, timer = 0;

  /* ---- A voice made here: one short note for each syllable, so there is something to hear ---- */
  const wordsOf = (text) => { let at = 120; return text.split(' ').map((word) => { const beats = Math.max(1, (word.toLowerCase().match(/[aeiouy]+/g) || []).length), start = at, end = at + beats * 150 + 40; at = end + (/[.!?]$/.test(word) ? 420 : /,$/.test(word) ? 220 : 45); return { text: word, start, end, beats }; }); };
  const voice = (words) => {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
    context = context || new Context(); if (context.state !== 'running') context.resume().catch(() => {});
    if (!out) { out = context.createGain(); out.gain.value = .16; const soft = context.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1500; soft.connect(out); out.connect(context.destination); out.into = soft; }
    const t0 = context.currentTime, base = { sad: 150, angry: 165, surprised: 250, happy: 225 }[mood] || 195;
    words.forEach((w, n) => { for (let i = 0; i < w.beats; i++) {
      const a = t0 + (w.start + i * 150) / 1000, o = context.createOscillator(), g = context.createGain(), f = base * (1 + .16 * Math.sin(n * 1.7 + i) - .1 * n / words.length);
      o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.06, a); o.frequency.exponentialRampToValueAtTime(f, a + .12); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + .025); g.gain.linearRampToValueAtTime(0, a + .14);
      o.connect(g); g.connect(out.into); o.start(a); o.stop(a + .16); notes.push(o);
    } });
  };
  let feeding = 0, voiced = null, waiting = null;
  const unsend = () => { window.clearInterval(feeding); window.clearTimeout(feeding); if (waiting) { waiting.destroy(); waiting = null; } if (voiced) { voiced.stop(); voiced = null; } };
  const hush = () => { unsend(); notes.forEach((o) => { try { o.stop(); } catch (e) { /* already over */ } }); notes = []; window.clearTimeout(timer); ends = 0; $('talk').textContent = 'Talk'; };
  function talk() {
    const text = (lines[mood] || lines.neutral)[turn++ % 2], words = wordsOf(text); press(states, 'By itself'); deaf(); bot.state('auto');
    voice(words); bot.say({ words }); $('says').textContent = text; $('talk').textContent = 'Stop'; ends = words[words.length - 1].end + 300; timer = window.setTimeout(hush, ends);
  }

  /* ---- The microphone: what it does while you talk (it nods when a sentence ends). Nothing is recorded or sent. ---- */
  let heard = null, asking = false;
  const deaf = () => { if (!heard) return; bot.mic(null); heard.getTracks().forEach((track) => track.stop()); heard = null; $('mic').setAttribute('aria-pressed', 'false'); };
  $('mic').addEventListener('click', async () => {
    if (heard) { deaf(); bot.state('auto'); press(states, 'By itself'); return; }
    if (asking) return;
    stop(); asking = true;
    try { heard = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { $('says').textContent = 'No microphone here. It needs https (or localhost) and your yes.'; return; } finally { asking = false; }
    bot.mic(heard); bot.state('listening'); press(states, 'Listening'); $('mic').setAttribute('aria-pressed', 'true'); $('says').textContent = 'Listening. Say a sentence, then pause.';
  });
  const stop = () => { deaf(); hush(); bot.stop(); };
  $('talk').addEventListener('click', () => (ends ? stop() : talk()));
  /* ---- A reply without sound, as a chat app gets it: a wait first, then the text in small pieces. ---- */
  $('stream').addEventListener('click', () => {
    stop(); press(states, 'By itself'); bot.state('auto');
    let rest = $('text').value; const wait = waiting = UI.wait($('waiting'), { state: 'thinking', after: 0 }), voice = voiced = bot.read(); bot.follow(wait);
    feeding = window.setTimeout(() => {
      feeding = window.setInterval(() => {
        const piece = rest.slice(0, 5); rest = rest.slice(5); wait.done(); waiting = null; voice.add(piece);
        if (!rest) { voice.end(); window.clearInterval(feeding); }
      }, 90);
    }, 1200);
  });
  bot.on('tap', () => { if (ends) stop(); });

  /* ---- The buttons ---- */
  const press = (row, label) => row.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === label)));
  const buttons = (host, list, first) => { const row = list.map(([label, run]) => UI.node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click() { press(row, label); run(); } } }, label)); host.append(...row); press(row, first); return row; };
  const states = buttons($('states'), [['By itself', () => bot.state('auto')], ...[['Listening', 'listening'], ['Thinking', 'thinking'], ['Working', 'working'], ['Something failed', 'error']].map(([label, s]) => [label, () => { stop(); bot.state(s); }])], 'By itself');
  const waits = [['Look around', 'curious'], ['Bored', 'bored'], ['Sleepy', 'drowsy'], ['Asleep', 'asleep'], ['Excited', 'eager']];
  waits.forEach(([label, idle]) => $('waits').append(UI.node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click() { stop(); press(states, 'By itself'); bot.state('auto'); bot.idle(idle); } } }, label)));
  const moods = buttons($('moods'), Object.keys(lines).map((m) => [m[0].toUpperCase() + m.slice(1), () => { mood = m; bot.poke(); bot.mood(m); }]), 'Neutral');
  const swap = (label) => { stop(); shown = cast[label]; bot.avatar(shown); make(); bot.mood(mood); press(moods, mood[0].toUpperCase() + mood.slice(1)); };
  buttons($('backs'), ['', 'meadow', 'night', 'underwater', 'room', 'code'].map((k) => [k ? UI.stage.scenes[k].name : 'Nothing', () => bot.scene('back', k)]), 'Nothing');
  buttons($('fronts'), ['', 'rain', 'snow', 'confetti', 'thinking', 'asleep'].map((k) => [k ? UI.stage.scenes[k].name : 'Nothing', () => bot.scene('front', k)]), 'Nothing');
  let making = null, shown = cast.Person;
  const make = () => { if (making) { making.destroy(); making = null; } if ($('moving').open) making = UI.motion($('motion'), { rig: shown, clip: shown === UI.stage.rigs.tortoise ? 'tuckIn' : 'nod', onSave: ({ rig, file }) => { shown = rig; bot.avatar(rig).then(() => bot.play(file.name)); } }); };
  $('moving').addEventListener('toggle', make);
  let who = buttons($('who'), Object.keys(cast).map((label) => [label, () => swap(label)]), 'Person');

  UI.maker($('maker'), { onAccept({ rig }) {
    cast.Yours = rig; $('who').textContent = ''; who = buttons($('who'), Object.keys(cast).map((label) => [label, () => swap(label)]), 'Yours'); swap('Yours'); $('stage').scrollIntoView({ block: 'center' });
  } });
}());
