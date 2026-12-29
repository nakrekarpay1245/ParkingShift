// A quiet bed plus occasional little events for each district. All of it stays well under the car.
import { rig, tone, hiss, midi } from "./core.js";

/** beds: [filter, frequency, Q, level, swell Hz, swell depth] */
const PLACES = {
  mahalle: { beds: [["bandpass", 420, 0.6, 0.022, 0.13, 0.5]], every: [2.2, 5], events: ["sparrow", "sparrow", "cat", "teaspoon", "bikeBell"] },
  liman: { beds: [["lowpass", 500, 0.5, 0.05, 0.16, 0.8]], every: [2.5, 5.5], events: ["gull", "gull", "boatHorn", "buoy", "lap"] },
  sanayi: { beds: [["lowpass", 220, 0.7, 0.05, 0.5, 0.2]], every: [1.6, 4], events: ["hammer", "hammer", "drill", "airPuff", "clank"] },
  lunapark: { beds: [["bandpass", 700, 0.5, 0.022, 0.21, 0.7]], every: [1.8, 4], events: ["organ", "organ", "cheer", "whistle", "bikeBell"] },
  sahil: { beds: [["lowpass", 800, 0.4, 0.05, 0.11, 0.95]], every: [2.8, 6], events: ["gull", "sparrow", "lap", "boatHorn"] },
  kar: { beds: [["bandpass", 520, 2.2, 0.045, 0.09, 0.9]], every: [3, 7], events: ["chime", "crow", "sleigh"] },
};

const EVENTS = {
  sparrow: (g, t, o) => {
    for (let i = 0; i < 3; i++) tone(g, { f: 3300 + i * 260, to: 4300, t: t + i * 0.09, dur: 0.06, vol: 0.022, out: o });
  },
  cat: (g, t, o) => tone(g, { f: 620, to: 430, t, dur: 0.5, vol: 0.028, type: "sawtooth", lp: 1500, vib: 0.05, vibHz: 6, attack: 0.09, out: o }),
  teaspoon: (g, t, o) => {
    for (let i = 0; i < 4; i++) tone(g, { f: 3900 + (i % 2) * 380, t: t + i * 0.13, dur: 0.09, vol: 0.014, out: o });
  },
  bikeBell: (g, t, o) => {
    for (let i = 0; i < 2; i++) tone(g, { f: 2350, t: t + i * 0.16, dur: 0.3, vol: 0.022, out: o });
  },
  gull: (g, t, o) => {
    for (let i = 0; i < 3; i++) tone(g, { f: 1500 - i * 90, to: 900, t: t + i * 0.27, dur: 0.22, vol: 0.026, type: "triangle", attack: 0.04, out: o });
  },
  boatHorn: (g, t, o) => {
    for (const f of [110, 138]) tone(g, { f, t, dur: 1.5, vol: 0.035, type: "sawtooth", lp: 420, attack: 0.25, out: o });
  },
  buoy: (g, t, o) => tone(g, { f: 660, t, dur: 1.4, vol: 0.022, out: o }),
  lap: (g, t, o) => hiss(g, { t, dur: 0.9, vol: 0.045, f: 1200, to: 300, type: "lowpass", attack: 0.3, out: o }),
  hammer: (g, t, o) => {
    for (let i = 0; i < 3; i++) {
      tone(g, { f: 1180, t: t + i * 0.32, dur: 0.18, vol: 0.022, type: "triangle", out: o });
      hiss(g, { t: t + i * 0.32, dur: 0.03, vol: 0.05, f: 2600, q: 4, out: o });
    }
  },
  drill: (g, t, o) => tone(g, { f: 190, to: 240, t, dur: 0.7, vol: 0.028, type: "sawtooth", lp: 1100, vib: 0.08, vibHz: 34, attack: 0.08, out: o }),
  airPuff: (g, t, o) => hiss(g, { t, dur: 0.45, vol: 0.04, f: 3000, to: 1400, out: o }),
  clank: (g, t, o) => {
    for (const f of [430, 1130]) tone(g, { f, t, dur: 0.4, vol: 0.022, type: "triangle", out: o });
  },
  organ: (g, t, o) => {
    // A snatch of fairground organ, waltz time.
    [72, 76, 79, 77, 74, 71, 72].forEach((n, i) => tone(g, { f: midi(n), t: t + i * 0.19, dur: 0.17, vol: 0.018, type: "square", lp: 1500, vib: 0.008, out: o }));
  },
  cheer: (g, t, o) => {
    hiss(g, { t, dur: 1.3, vol: 0.05, f: 900, to: 1700, q: 1.4, attack: 0.5, out: o });
    tone(g, { f: 700, to: 1100, t: t + 0.3, dur: 0.6, vol: 0.012, attack: 0.2, out: o });
  },
  whistle: (g, t, o) => tone(g, { f: 900, to: 1900, t, dur: 0.45, vol: 0.022, out: o }),
  chime: (g, t, o) => {
    [88, 91, 95].forEach((n, i) => tone(g, { f: midi(n), t: t + i * 0.22, dur: 0.8, vol: 0.016, out: o }));
  },
  crow: (g, t, o) => {
    for (let i = 0; i < 2; i++) tone(g, { f: 640, to: 480, t: t + i * 0.34, dur: 0.22, vol: 0.022, type: "sawtooth", lp: 1600, vib: 0.1, vibHz: 40, out: o });
  },
  sleigh: (g, t, o) => {
    for (let i = 0; i < 6; i++) hiss(g, { t: t + i * 0.16, dur: 0.07, vol: 0.022, f: 7200, q: 6, out: o });
  },
  cricket: (g, t, o) => {
    for (let i = 0; i < 4; i++) tone(g, { f: 4400, t: t + i * 0.055, dur: 0.035, vol: 0.012, out: o });
  },
};

/** Call tick() a few times a second; random() is injectable for offline renders. */
export function createAmbience(g, district, { night = false, rain = false, random = Math.random } = {}) {
  const place = PLACES[district] || PLACES.mahalle;
  const r = rig(g.ctx);
  const out = r.gain(0, g.amb);
  out.gain.setTargetAtTime(0.75, g.ctx.currentTime, 0.6);
  const beds = [...place.beds];
  if (rain) beds.push(["highpass", 3000, 0.4, 0.03, 0.3, 0.2]);
  beds.forEach(([type, f, q, level, hz, depth], i) => {
    const gain = r.gain(level, out);
    const filter = r.filter(type, f, q, gain);
    r.noise(g.noise, filter, 0.33 * (i + 1));
    r.osc("sine", hz, r.gain(level * depth, gain.gain));
  });
  const events = night ? ["cricket", "cricket", "cricket", ...place.events.filter((e) => !/sparrow|hammer|drill/.test(e))] : place.events;
  let next = g.ctx.currentTime + 1;
  return {
    district,
    tick(until = g.ctx.currentTime + 0.4) {
      // After a stall (hidden tab) do not play the backlog.
      if (next < g.ctx.currentTime - 1) next = g.ctx.currentTime + 0.5;
      while (next < until) {
        EVENTS[events[Math.floor(random() * events.length)]](g, next, out);
        const [lo, hi] = place.every;
        next += lo + random() * (hi - lo);
      }
    },
    dispose() {
      out.gain.cancelScheduledValues(g.ctx.currentTime);
      out.gain.setTargetAtTime(0, g.ctx.currentTime, 0.15);
      r.dispose(g.ctx.currentTime + 4);
    },
  };
}
