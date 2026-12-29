// An original procedural score. Each theme is a long form of eight-bar sections; the melody is
// re-composed from a seed on every pass, so a loop never comes round quite the same.
import { tone, hiss, midi } from "./core.js";

// Chords are [root, third, fifth] as MIDI notes around the octave below middle C.
const maj = (r) => [r, r + 4, r + 7];
const min = (r) => [r, r + 3, r + 7];

// Patterns are sixteen steps: bass 0/1/2 = chord note, o = octave; drums k/s/h/t; "." rests.
const THEMES = {
  // Sunny seaside bounce.
  menu: {
    bpm: 104, lowpass: 5200, level: 1.5,
    form: ["A", "A2", "B", "A", "C"],
    chords: { A: [maj(53), min(50), maj(46), maj(48)], B: [maj(46), maj(48), min(45), min(50)], C: [min(55), maj(48), maj(53), maj(53)] },
    bass: "0.....2.o...2...", drums: "k.h.s.h.k.hks.h.", comp: "....x.....x...x.",
    lead: { type: "triangle", density: 0.55, octave: 24, vol: 0.05 }, scale: [53, 55, 57, 60, 62],
  },
  // Unhurried and sparse: the parking sensors and the engine own the foreground.
  park: {
    bpm: 84, lowpass: 1500, level: 0.95,
    form: ["A", "A2", "C", "B", "A", "C"],
    chords: { A: [maj(48), min(45), maj(53), maj(55)], B: [maj(53), min(52), min(50), maj(55)], C: [min(45), maj(53), maj(48), maj(55)] },
    bass: "0.......2.......", drums: "....h.......h.h.", comp: "..x.....x.......",
    lead: { type: "sine", density: 0.28, octave: 12, vol: 0.05 }, scale: [60, 62, 64, 67, 69],
  },
  race: {
    bpm: 138, lowpass: 4200, level: 1.2,
    form: ["A", "A2", "B", "A2", "C", "B"],
    chords: { A: [min(45), min(45), maj(41), maj(43)], B: [maj(41), maj(43), min(40), min(45)], C: [min(50), min(50), maj(46), maj(52)] },
    bass: "0.0o..0.0.0o..2o", drums: "k.h.s.hkk.h.s.hh", comp: "..x..x....x..x..",
    lead: { type: "square", density: 0.4, octave: 24, vol: 0.028 }, scale: [57, 60, 62, 64, 67],
  },
  // A coiled ostinato in a Hicaz-flavoured mode.
  drag: {
    bpm: 122, lowpass: 3200, level: 1.15,
    form: ["A", "A2", "B", "A", "C"],
    chords: { A: [maj(40), maj(40), maj(41), maj(40)], B: [min(45), maj(41), maj(43), maj(40)], C: [min(50), maj(40), min(50), maj(40)] },
    bass: "0.00..0.0.00..o.", drums: "k..hs..hk.khs..h", comp: "x.......x.......",
    lead: { type: "sawtooth", density: 0.32, octave: 24, vol: 0.022 }, scale: [52, 53, 56, 57, 59, 60, 62],
  },
  win: {
    bpm: 112, lowpass: 4800, level: 1.1,
    form: ["A", "C", "B", "C"],
    chords: { A: [maj(48), maj(55), min(57), maj(53)], B: [maj(53), maj(55), min(52), min(57)], C: [maj(48), maj(53), maj(48), maj(55)] },
    bass: "0.....o.2.......", drums: "k...h...s...h...", comp: "..x...x...x...x.",
    lead: { type: "triangle", density: 0.45, octave: 24, vol: 0.04 }, scale: [60, 62, 64, 67, 69],
    delay: 2.4, // let the win jingle finish first
  },
  lost: {
    bpm: 72, lowpass: 1600, level: 1,
    form: ["A", "C", "B", "C"],
    chords: { A: [min(45), min(50), maj(52), min(45)], B: [maj(53), maj(48), min(50), maj(52)], C: [min(45), maj(41), min(50), maj(52)] },
    bass: "0...........2...", drums: "................", comp: "x.......x.......",
    lead: { type: "sine", density: 0.25, octave: 12, vol: 0.045 }, scale: [57, 59, 60, 64, 65],
    delay: 2.4,
  },
};
const BARS = 8;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
/** The scale tone nearest to a note, so the melody follows the chord without leaving the key. */
function snap(note, scale) {
  let best = note, gap = 99;
  for (const s of scale)
    for (let o = -36; o <= 48; o += 12)
      if (Math.abs(s + o - note) < gap) (best = s + o), (gap = Math.abs(s + o - note));
  return best;
}
/** A two-bar motif: [step, scale-degree offset, length in steps]. */
function motif(random, density) {
  const notes = [];
  let pitch = 2;
  for (let step = 0; step < 32; step += 2) {
    if (random() > density * (step % 8 === 0 ? 1.3 : 1) || step > 27) continue;
    pitch = Math.max(0, Math.min(9, pitch + Math.floor(random() * 5) - 2));
    notes.push([step, pitch, random() < 0.3 ? 4 : 2]);
  }
  return notes;
}

export function createMusic(g) {
  const { ctx } = g;
  const tilt = ctx.createBiquadFilter();
  tilt.type = "lowpass";
  tilt.frequency.value = 5000;
  tilt.Q.value = 0.5;
  tilt.connect(g.music);
  let deck = null, // the theme playing now
    muffled = false,
    passes = 0;

  const cutoff = () => {
    if (deck) tilt.frequency.setTargetAtTime(muffled ? Math.min(900, deck.theme.lowpass) : deck.theme.lowpass, ctx.currentTime, 0.25);
  };
  function fadeOut(old) {
    const t = ctx.currentTime;
    old.bus.gain.cancelScheduledValues(t);
    old.bus.gain.setTargetAtTime(0, t, 0.28);
    // Notes are scheduled under half a second ahead, so the bus is free soon after.
    if (typeof window !== "undefined") setTimeout(() => old.bus.disconnect(), 8000);
  }

  function schedule(d, t) {
    const { theme, step } = d;
    const sixteenth = 60 / theme.bpm / 4;
    const inBar = step % 16,
      bar = Math.floor(step / 16) % BARS,
      section = Math.floor(step / (16 * BARS)) % theme.form.length;
    const name = theme.form[section][0],
      variation = theme.form[section].length > 1,
      quiet = name === "C";
    const chord = theme.chords[name][Math.floor(bar / (variation ? 1 : 2)) % 4];
    const out = d.bus;
    if (step % (16 * BARS) === 0) {
      const pass = Math.floor(step / (16 * BARS));
      d.motif = motif(seeded(d.seed + pass * 7919), theme.lead.density * (quiet ? 0.6 : 1));
      d.answer = motif(seeded(d.seed + pass * 104729 + 5), theme.lead.density);
      d.rest = pass % 5 === 3; // now and then the melody simply sits out
    }
    const b = theme.bass[inBar];
    if (b !== ".") {
      const note = b === "o" ? chord[0] + 12 : chord[Number(b)];
      tone(g, { f: midi(note - 12), t, dur: sixteenth * 2.6, vol: 0.1, type: "triangle", lp: 700, out });
    }
    if (theme.comp[inBar] === "x" && !(quiet && bar % 2))
      for (const n of chord) tone(g, { f: midi(n + 12), t: t + (n % 3) * 0.006, dur: sixteenth * 2.2, vol: 0.022, type: "triangle", lp: 2200, out });
    if (inBar === 0 && bar % 2 === 0)
      for (const n of chord) tone(g, { f: midi(n + 12), t, dur: sixteenth * 30, vol: 0.009, type: "sine", attack: 0.4, out });
    // Drums drop away in the break and on the last half-bar before a new section.
    const hit = quiet && theme.drums[inBar] !== "h" ? "." : theme.drums[inBar];
    const fill = bar === BARS - 1 && inBar >= 12;
    if (fill && theme.drums[0] === "k") hiss(g, { t, dur: 0.07, vol: 0.012 + (inBar - 12) * 0.008, f: 1800, q: 1, out });
    else if (hit === "k") tone(g, { f: 130, to: 45, t, dur: 0.14, vol: 0.13, attack: 0.002, out });
    else if (hit === "s") {
      hiss(g, { t, dur: 0.11, vol: 0.045, f: 1900, q: 0.8, out });
      tone(g, { f: 190, to: 140, t, dur: 0.07, vol: 0.04, type: "triangle", out });
    } else if (hit === "h") hiss(g, { t, dur: 0.035, vol: 0.022, f: 7500, type: "highpass", out });
    // Melody: call, call, answer, breath.
    const phrase = Math.floor(bar / 2);
    if (!d.rest && phrase !== 3 && !(section === 0 && phrase === 0)) {
      const notes = phrase === 2 ? d.answer : d.motif;
      const at = (bar % 2) * 16 + inBar;
      for (const [s, degree, length] of notes)
        if (s === at) {
          const note = snap(chord[0] + theme.lead.octave + degree * 2, theme.scale);
          tone(g, { f: midi(note), t, dur: sixteenth * length * 1.3, vol: theme.lead.vol, type: theme.lead.type, lp: 3000, attack: 0.012, out });
        }
    }
  }

  return {
    get theme() {
      return deck?.name || null;
    },
    /** Crossfade to a theme, or to silence with null. */
    set(name) {
      if (name === (deck?.name || null)) return;
      if (deck) fadeOut(deck);
      deck = null;
      const theme = THEMES[name];
      if (!theme) return;
      const bus = ctx.createGain();
      const t = ctx.currentTime,
        start = t + (theme.delay || 0.12);
      bus.gain.setValueAtTime(0, t);
      bus.gain.setTargetAtTime(theme.level, start, 0.35);
      bus.connect(tilt);
      deck = { name, theme, bus, step: 0, next: start, seed: 31 + name.length * 1009 + passes++ * 6151 };
      cutoff();
    },
    muffle(on) {
      muffled = on;
      cutoff();
    },
    /** Schedule everything up to `until` (audio time). */
    tick(until) {
      if (!deck) return;
      const sixteenth = 60 / deck.theme.bpm / 4;
      // After a stall, rejoin in time instead of playing the backlog.
      if (deck.next < ctx.currentTime - 0.2) deck.next = ctx.currentTime + 0.05;
      while (deck.next < until) {
        schedule(deck, deck.next);
        deck.next += sixteenth;
        deck.step++;
      }
    },
  };
}
