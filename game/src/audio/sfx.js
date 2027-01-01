// Every one-shot in the game. play(graph, name, value, when) works live and offline.
import { tone, hiss, midi, clamp } from "./core.js";

/** Notes in quick succession; the backbone of the jingles. */
function run(g, t, notes, step, opts) {
  notes.forEach((n, i) => n && tone(g, { f: midi(n), t: t + i * step, ...opts }));
}
/** A struck bell: fundamental plus an inharmonic partial. */
function bell(g, t, f, vol, dur = 0.45) {
  tone(g, { f, t, dur, vol, type: "sine", attack: 0.003 });
  tone(g, { f: f * 2.76, t, dur: dur * 0.45, vol: vol * 0.35, type: "sine", attack: 0.002 });
}
/** A rubbery cartoon thump. */
function thump(g, t, f, vol, dur = 0.16) {
  tone(g, { f, to: f * 0.35, t, dur, vol, type: "sine", attack: 0.002 });
}

const HORNS = {
  // [notes, waveform, lowpass, length, honks]
  car: [[69, 73], "square", 1700, 0.16, 2],
  small: [[76, 80], "square", 2400, 0.1, 2],
  bike: [[84], "triangle", 5000, 0.09, 3],
  truck: [[50, 57, 62], "sawtooth", 900, 0.7, 1],
  bus: [[62, 66], "sawtooth", 1100, 0.45, 1],
};
export const hornKind = (car = {}) =>
  /truck|semi|fire|tow/.test(car.model) ? "truck" : /bus/.test(car.model) ? "bus" : /trike|moto|forklift/.test(car.model) ? "bike" : (car.length || 4) < 3.4 ? "small" : "car";

export const SFX = {
  // ---- Interface ----
  tap: (g, t) => {
    tone(g, { f: 430, to: 760, t, dur: 0.07, vol: 0.11 });
    hiss(g, { t, dur: 0.025, vol: 0.03, f: 3200 });
  },
  back: (g, t) => tone(g, { f: 620, to: 360, t, dur: 0.09, vol: 0.11, type: "triangle" }),
  tab: (g, t) => tone(g, { f: 700, to: 880, t, dur: 0.05, vol: 0.08, type: "triangle" }),
  toggle: (g, t, on) => run(g, t, on ? [76, 83] : [83, 76], 0.055, { dur: 0.07, vol: 0.08, type: "triangle" }),
  open: (g, t) => {
    tone(g, { f: 260, to: 620, t, dur: 0.16, vol: 0.09 });
    hiss(g, { t, dur: 0.13, vol: 0.035, f: 900, to: 2600 });
  },
  close: (g, t) => tone(g, { f: 520, to: 210, t, dur: 0.13, vol: 0.08 }),
  deny: (g, t) => run(g, t, [52, 47], 0.11, { dur: 0.13, vol: 0.13, type: "square", lp: 900 }),
  pop: (g, t) => {
    tone(g, { f: 420, to: 1100, t, dur: 0.09, vol: 0.13 });
    tone(g, { f: 840, to: 1300, t: t + 0.04, dur: 0.09, vol: 0.06, type: "triangle" });
  },

  // ---- Countdown and race ----
  count: (g, t) => {
    tone(g, { f: midi(69), t, dur: 0.22, vol: 0.16, type: "square", lp: 2200 });
    thump(g, t, 190, 0.14);
  },
  go: (g, t) => {
    run(g, t, [81, 85, 88], 0.012, { dur: 0.5, vol: 0.09, type: "square", lp: 3200 });
    thump(g, t, 240, 0.18);
    hiss(g, { t, dur: 0.4, vol: 0.07, f: 1200, to: 5000 });
  },
  lap: (g, t) => {
    bell(g, t, midi(84), 0.13);
    bell(g, t + 0.12, midi(88), 0.11);
  },
  overtake: (g, t) => run(g, t, [79, 86], 0.06, { dur: 0.1, vol: 0.07, type: "triangle" }),
  start: (g, t) => {
    // Key turn: a short starter churn, then a friendly blip.
    for (let i = 0; i < 4; i++) tone(g, { f: 90 + i * 12, t: t + i * 0.07, dur: 0.06, vol: 0.09, type: "sawtooth", lp: 700 });
    tone(g, { f: 160, to: 320, t: t + 0.3, dur: 0.18, vol: 0.1, type: "triangle" });
  },

  // ---- Gearbox, nitro, exhaust ----
  gear: (g, t) => {
    thump(g, t, 210, 0.12, 0.07);
    hiss(g, { t, dur: 0.03, vol: 0.09, f: 2100, q: 3 });
    hiss(g, { t: t + 0.055, dur: 0.035, vol: 0.06, f: 1300, q: 3 });
  },
  shiftUp: (g, t) => {
    thump(g, t, 150, 0.09, 0.08);
    hiss(g, { t: t + 0.01, dur: 0.1, vol: 0.055, f: 2600, to: 900, q: 1.6 });
  },
  shiftDown: (g, t) => {
    thump(g, t, 120, 0.08, 0.07);
    tone(g, { f: 180, to: 290, t, dur: 0.08, vol: 0.05, type: "sawtooth", lp: 800 });
  },
  shiftPerfect: (g, t) => {
    SFX.shiftUp(g, t);
    run(g, t + 0.02, [88, 95], 0.05, { dur: 0.16, vol: 0.09, type: "triangle" });
  },
  shiftEarly: (g, t) => {
    SFX.shiftUp(g, t);
    tone(g, { f: 190, to: 95, t: t + 0.02, dur: 0.22, vol: 0.1, type: "sawtooth", lp: 600 });
  },
  bov: (g, t, level = 0.5) => {
    const n = level > 0.62 ? 3 : 1;
    for (let i = 0; i < n; i++) hiss(g, { t: t + i * 0.07, dur: n > 1 ? 0.075 : 0.16, vol: 0.24 * level * Math.pow(0.64, i), f: 2700 - i * 260, to: 1100, q: 3 });
  },
  backfire: (g, t, level = 0.5) => {
    for (let i = 0; i < (level > 0.6 ? 2 : 1); i++) {
      thump(g, t + i * 0.1, 150, 0.3 * level, 0.08);
      hiss(g, { t: t + i * 0.1, dur: 0.06, vol: 0.26 * level, f: 700, to: 200, type: "lowpass" });
    }
  },
  airBrake: (g, t, level = 0.6) => hiss(g, { t, dur: 0.26 + level * 0.14, vol: 0.24 * level, f: 3200, to: 1100, q: 1.2 }),
  nitro: (g, t) => {
    hiss(g, { t, dur: 0.55, vol: 0.2, f: 500, to: 3400, q: 1.2 });
    tone(g, { f: 180, to: 760, t, dur: 0.34, vol: 0.09, type: "sawtooth", lp: 2000 });
    thump(g, t, 130, 0.2);
  },

  // ---- Brakes, tyres, impacts ----
  brake: (g, t, speed = 4) => {
    const vol = 0.04 + clamp(speed / 20, 0, 1) * 0.04;
    tone(g, { f: 2150, to: 1750, t, dur: 0.22, vol, type: "triangle", vib: 0.02, vibHz: 31 });
    hiss(g, { t, dur: 0.16, vol: vol * 1.4, f: 2600, q: 4 });
  },
  land: (g, t) => {
    thump(g, t, 110, 0.24, 0.22);
    hiss(g, { t, dur: 0.14, vol: 0.09, f: 500, type: "lowpass" });
    tone(g, { f: 210, to: 320, t: t + 0.05, dur: 0.16, vol: 0.05, type: "triangle", vib: 0.06, vibHz: 18 });
  },
  /** value = { kind: "cone" | "wall" | "car" | "water", power: 0..1 } */
  hit: (g, t, { kind = "wall", power = 0.5 } = {}) => {
    const k = 0.45 + clamp(power, 0, 1) * 0.55;
    if (kind === "water") {
      hiss(g, { t, dur: 0.7, vol: 0.28 * k, f: 2500, to: 260, q: 0.7, type: "lowpass" });
      for (let i = 0; i < 5; i++) tone(g, { f: 260 + i * 70, to: 620 + i * 90, t: t + 0.15 + i * 0.08, dur: 0.07, vol: 0.07 });
      return;
    }
    if (kind === "cone") {
      // Hollow plastic "bonk" with a springy tail.
      tone(g, { f: 460, to: 190, t, dur: 0.13, vol: 0.24 * k, type: "triangle", attack: 0.002 });
      tone(g, { f: 920, to: 380, t, dur: 0.07, vol: 0.09 * k, type: "square", lp: 1800 });
      tone(g, { f: 240, to: 300, t: t + 0.09, dur: 0.22, vol: 0.06 * k, vib: 0.12, vibHz: 22 });
      return;
    }
    thump(g, t, 150, 0.34 * k, 0.25);
    hiss(g, { t, dur: 0.1 + 0.2 * k, vol: 0.22 * k, f: 2200, to: 260, q: 0.8 });
    if (kind === "car") {
      bell(g, t + 0.01, 610, 0.08 * k, 0.3);
      bell(g, t + 0.05, 940, 0.05 * k, 0.22);
    } else tone(g, { f: 95, to: 45, t: t + 0.01, dur: 0.18, vol: 0.12 * k, type: "sawtooth", lp: 500 });
  },
  horn: (g, t, kind = "car") => {
    const [notes, type, lp, len, honks] = HORNS[kind] || HORNS.car;
    for (let h = 0; h < honks; h++)
      for (const n of notes) tone(g, { f: midi(n), t: t + h * (len + 0.05), dur: len, vol: 0.2 / notes.length, type, lp, attack: 0.012 });
  },
  blink: (g, t) => {
    hiss(g, { t, dur: 0.016, vol: 0.3, f: 2600, q: 6 });
    hiss(g, { t: t + 0.13, dur: 0.014, vol: 0.22, f: 1800, q: 6 });
  },
  reverseBeep: (g, t) => tone(g, { f: 1150, t, dur: 0.22, vol: 0.05, type: "square", lp: 2000 }),

  // ---- Party items and traps: a drop and a hit for each ----
  itemWin: (g, t) => {
    run(g, t, [72, 76, 79, 84], 0.06, { dur: 0.13, vol: 0.12, type: "square", lp: 3200 });
    bell(g, t + 0.25, midi(96), 0.09, 0.5);
  },
  // A miss: two notes down and a sagging third.
  itemNone: (g, t) => {
    run(g, t, [60, 55], 0.12, { dur: 0.14, vol: 0.09, type: "triangle" });
    tone(g, { f: midi(51), to: midi(46), t: t + 0.24, dur: 0.36, vol: 0.09, type: "sawtooth", lp: 900, vib: 0.03, vibHz: 7 });
  },
  // The slot machine: lever and spin-up, the clatter, each reel dropping into its notch.
  slotSpin: (g, t) => {
    thump(g, t, 180, 0.2, 0.1);
    hiss(g, { t, dur: 0.06, vol: 0.14, f: 2400, q: 4 });
    tone(g, { f: 180, to: 620, t: t + 0.08, dur: 0.3, vol: 0.07, type: "triangle", vib: 0.05, vibHz: 24 });
    bell(g, t + 0.1, midi(88), 0.07, 0.3);
  },
  slotTick: (g, t) => {
    hiss(g, { t, dur: 0.018, vol: 0.11, f: 2900, q: 7 });
    tone(g, { f: 720, t, dur: 0.02, vol: 0.035, type: "square", lp: 2400 });
  },
  slotStop: (g, t, n = 0) => {
    thump(g, t, 190 + n * 40, 0.28, 0.12);
    bell(g, t, midi(72 + n * 4), 0.13, 0.3);
    hiss(g, { t, dur: 0.035, vol: 0.12, f: 1500, q: 3 });
  },
  slotFly: (g, t) => hiss(g, { t, dur: 0.42, vol: 0.13, f: 600, to: 4200, q: 2.5 }),
  slotLand: (g, t) => {
    thump(g, t, 240, 0.2, 0.09);
    tone(g, { f: 520, to: 1300, t, dur: 0.1, vol: 0.11 });
  },
  // Winning the mine: a fuse, a low boom and a cheeky fanfare.
  slotMine: (g, t) => {
    for (let i = 0; i < 3; i++) tone(g, { f: 1760, t: t + i * 0.08, dur: 0.045, vol: 0.09, type: "square", lp: 4000 });
    thump(g, t + 0.25, 120, 0.45, 0.45);
    hiss(g, { t: t + 0.25, dur: 0.4, vol: 0.18, f: 1400, to: 120, q: 0.6, type: "lowpass" });
    run(g, t + 0.34, [62, 68, 74, 80], 0.07, { dur: 0.16, vol: 0.11, type: "square", lp: 2600 });
  },
  dropIce: (g, t) => {
    tone(g, { f: 1800, to: 900, t, dur: 0.22, vol: 0.06, type: "sine" });
    for (let i = 0; i < 4; i++) bell(g, t + 0.22 + i * 0.035, 1900 + i * 420, 0.08, 0.2);
    hiss(g, { t: t + 0.22, dur: 0.18, vol: 0.12, f: 6500, type: "highpass" });
  },
  dropOil: (g, t) => {
    tone(g, { f: 480, to: 90, t, dur: 0.24, vol: 0.14, type: "sine" });
    hiss(g, { t: t + 0.2, dur: 0.22, vol: 0.18, f: 700, to: 160, type: "lowpass" });
    for (let i = 0; i < 3; i++) tone(g, { f: 150 + i * 40, to: 320 + i * 60, t: t + 0.34 + i * 0.09, dur: 0.07, vol: 0.09 });
  },
  dropSpikes: (g, t) => {
    for (let i = 0; i < 7; i++) hiss(g, { t: t + i * 0.04, dur: 0.025, vol: 0.16, f: 3000 + i * 260, q: 7 });
    bell(g, t + 0.3, 1450, 0.08, 0.25);
  },
  dropMine: (g, t) => {
    thump(g, t + 0.18, 170, 0.25, 0.14);
    thump(g, t + 0.34, 140, 0.14, 0.1);
    for (let i = 0; i < 3; i++) tone(g, { f: 1760, t: t + 0.46 + i * 0.13, dur: 0.06, vol: 0.09, type: "square", lp: 4000 });
  },
  hitIce: (g, t) => {
    for (let i = 0; i < 7; i++) bell(g, t + i * 0.045, 2600 - i * 230, 0.09, 0.22);
    hiss(g, { t, dur: 0.5, vol: 0.14, f: 5200, to: 1600, q: 1.5 });
    tone(g, { f: 520, to: 190, t: t + 0.1, dur: 0.6, vol: 0.09, type: "triangle", vib: 0.09, vibHz: 16 });
  },
  hitOil: (g, t) => {
    // A slide whistle over a wet skid.
    tone(g, { f: 380, to: 1250, t, dur: 0.35, vol: 0.14, type: "sine" });
    tone(g, { f: 1250, to: 300, t: t + 0.35, dur: 0.5, vol: 0.12, type: "sine", vib: 0.06, vibHz: 9 });
    hiss(g, { t, dur: 0.75, vol: 0.14, f: 900, to: 350, q: 1.4 });
  },
  hitSpikes: (g, t) => {
    hiss(g, { t, dur: 0.07, vol: 0.4, f: 1200, type: "lowpass" });
    thump(g, t, 220, 0.3, 0.1);
    hiss(g, { t: t + 0.07, dur: 0.75, vol: 0.18, f: 4200, to: 1400, q: 3 });
    for (let i = 0; i < 5; i++) thump(g, t + 0.3 + i * 0.16, 100, 0.13, 0.08);
  },
  hitMine: (g, t) => {
    thump(g, t, 110, 0.5, 0.7);
    hiss(g, { t, dur: 0.9, vol: 0.4, f: 1800, to: 90, q: 0.5, type: "lowpass" });
    tone(g, { f: 90, to: 32, t, dur: 0.8, vol: 0.25, type: "sawtooth", lp: 420 });
    for (let i = 0; i < 6; i++) bell(g, t + 0.4 + i * 0.09, 500 + ((i * 397) % 900), 0.045, 0.2);
    tone(g, { f: 900, to: 300, t: t + 0.25, dur: 0.8, vol: 0.05, type: "triangle", vib: 0.08, vibHz: 14 });
  },

  // ---- Parking ----
  sensor1: (g, t) => tone(g, { f: 980, t, dur: 0.06, vol: 0.16 }),
  sensor2: (g, t) => tone(g, { f: 1250, t, dur: 0.06, vol: 0.18 }),
  sensor3: (g, t) => tone(g, { f: 1560, t, dur: 0.07, vol: 0.2, type: "triangle" }),
  /** The whole car is inside the bay and straight. */
  spot: (g, t) => run(g, t, [76, 83], 0.07, { dur: 0.16, vol: 0.09, type: "triangle" }),
  hold: (g, t, v = 0) => {
    tone(g, { f: 520 + v * 620, t, dur: 0.09, vol: 0.09 });
    tone(g, { f: 1040 + v * 1240, t, dur: 0.05, vol: 0.025 });
  },
  parked: (g, t) => {
    thump(g, t, 180, 0.2);
    bell(g, t + 0.02, midi(88), 0.13, 0.7);
  },

  // ---- Results and rewards ----
  win: (g, t) => {
    run(g, t, [67, 72, 76, 79], 0.1, { dur: 0.2, vol: 0.12, type: "square", lp: 2600 });
    run(g, t + 0.44, [84], 0, { dur: 0.8, vol: 0.1, type: "square", lp: 2600, vib: 0.008 });
    for (const n of [60, 64, 67, 72]) tone(g, { f: midi(n), t: t + 0.44, dur: 0.85, vol: 0.055, type: "triangle" });
    hiss(g, { t: t + 0.44, dur: 0.6, vol: 0.05, f: 6000, type: "highpass" });
  },
  lost: (g, t) => {
    // The sad trombone, politely.
    [58, 57, 56].forEach((n, i) => tone(g, { f: midi(n), t: t + i * 0.24, dur: 0.22, vol: 0.12, type: "sawtooth", lp: 900 }));
    tone(g, { f: midi(55), to: midi(53), t: t + 0.72, dur: 0.75, vol: 0.13, type: "sawtooth", lp: 800, vib: 0.02, vibHz: 6 });
  },
  star: (g, t, n = 0) => {
    const note = [79, 83, 86][clamp(n, 0, 2)];
    bell(g, t, midi(note), 0.16, 0.5);
    tone(g, { f: midi(note + 12), t: t + 0.04, dur: 0.22, vol: 0.05, type: "triangle" });
    thump(g, t, 260, 0.12, 0.09);
  },
  coin: (g, t) => {
    tone(g, { f: midi(83), t, dur: 0.07, vol: 0.075, type: "square", lp: 5000 });
    tone(g, { f: midi(88), t: t + 0.07, dur: 0.26, vol: 0.075, type: "square", lp: 5000 });
  },
  tick: (g, t) => tone(g, { f: midi(91), t, dur: 0.035, vol: 0.04, type: "triangle" }),
  quest: (g, t) => run(g, t, [72, 79, 76, 84], 0.085, { dur: 0.22, vol: 0.11, type: "triangle" }),

  // ---- Garage ----
  buy: (g, t) => {
    // Cash drawer, bell, coins.
    hiss(g, { t, dur: 0.07, vol: 0.14, f: 1400, q: 2 });
    thump(g, t, 200, 0.16);
    bell(g, t + 0.09, midi(91), 0.12, 0.7);
    for (let i = 0; i < 5; i++) tone(g, { f: midi(96 + [0, 4, 2, 7, 5][i]), t: t + 0.2 + i * 0.055, dur: 0.09, vol: 0.04, type: "triangle" });
  },
  upgrade: (g, t) => {
    // Ratchet, then a rising "power up".
    for (let i = 0; i < 6; i++) hiss(g, { t: t + i * 0.042, dur: 0.025, vol: 0.11, f: 2400 + i * 140, q: 5 });
    tone(g, { f: 330, to: 990, t: t + 0.27, dur: 0.26, vol: 0.11, type: "triangle" });
    bell(g, t + 0.5, midi(86), 0.08);
  },
  spray: (g, t) => {
    hiss(g, { t, dur: 0.3, vol: 0.09, f: 5200, q: 0.8, attack: 0.04 });
    hiss(g, { t: t + 0.34, dur: 0.22, vol: 0.07, f: 4600, q: 0.8, attack: 0.03 });
    tone(g, { f: 700, to: 1400, t: t + 0.55, dur: 0.09, vol: 0.08 });
  },
  rim: (g, t) => {
    bell(g, t, 1240, 0.1, 0.35);
    hiss(g, { t: t + 0.08, dur: 0.09, vol: 0.07, f: 3000, q: 4 });
  },
  equip: (g, t) => {
    thump(g, t, 170, 0.15);
    run(g, t + 0.05, [72, 79], 0.08, { dur: 0.14, vol: 0.09, type: "triangle" });
  },

  // ---- Course mechanics ----
  gate: (g, t) => {
    tone(g, { f: 330, to: 520, t, dur: 0.12, vol: 0.12, type: "triangle" });
    bell(g, t + 0.08, 880, 0.08);
  },
  lift: (g, t) => tone(g, { f: 140, to: 300, t, dur: 0.45, vol: 0.1, type: "triangle", vib: 0.05, vibHz: 24 }),
  spill: (g, t) => {
    tone(g, { f: 260, to: 110, t, dur: 0.14, vol: 0.16, type: "triangle" });
    hiss(g, { t: t + 0.03, dur: 0.12, vol: 0.08, f: 600, type: "lowpass" });
  },
  flash: (g, t) => run(g, t, [85, 92], 0.05, { dur: 0.1, vol: 0.09, type: "sine" }),
  charge: (g, t) => run(g, t, [69, 73, 76, 81], 0.07, { dur: 0.14, vol: 0.09, type: "triangle" }),
  wash: (g, t) => {
    hiss(g, { t, dur: 0.5, vol: 0.09, f: 2400, to: 900, q: 0.7 });
    for (let i = 0; i < 6; i++) tone(g, { f: 500 + ((i * 311) % 600), to: 1200, t: t + i * 0.07, dur: 0.06, vol: 0.045 });
  },
};

/** Sounds that must be heard over the music: [how far it dips, for how long]. */
export const DUCK = { hitMine: [0.2, 1.1], hitSpikes: [0.5, 0.6], hitIce: [0.5, 0.6], hitOil: [0.5, 0.8], itemWin: [0.5, 0.6], slotMine: [0.35, 0.8], count: [0.5, 0.6], go: [0.5, 0.6], hit: [0.45, 0.5], win: [0.15, 1.6], lost: [0.15, 1.8], parked: [0.3, 0.7], star: [0.5, 0.45], horn: [0.6, 0.5], buy: [0.45, 0.8], lap: [0.55, 0.6], sensor3: [0.55, 0.35], quest: [0.4, 0.7], upgrade: [0.5, 0.8] };

export function play(g, name, value, t = g.ctx.currentTime) {
  if (!Object.hasOwn(SFX, name)) return false;
  SFX[name](g, t, value);
  return true;
}
