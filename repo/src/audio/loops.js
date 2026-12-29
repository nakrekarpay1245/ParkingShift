// Continuous driving layers: tyres on each surface, squeal, wind, rain and nitro.
import { rig, glide, clamp } from "./core.js";

// rolling noise: [filter, frequency, Q, level]; squeal: how much the surface lets tyres sing.
export const SURFACES = {
  asphalt: { roll: ["lowpass", 420, 0.7, 0.16], squeal: 1, scrub: 900 },
  wet: { roll: ["highpass", 2600, 0.6, 0.075], squeal: 0.4, scrub: 2400 },
  snow: { roll: ["bandpass", 1500, 0.8, 0.17], squeal: 0.06, scrub: 1700 },
};

export function createDriveLoops(g) {
  const { ctx, noise } = g;
  const r = rig(ctx);
  const bed = (type, f, q, offset) => {
    const gain = r.gain(0, g.drive);
    const filter = r.filter(type, f, q, gain);
    r.noise(noise, filter, offset);
    return { gain: gain.gain, filter };
  };
  const roll = bed("lowpass", 420, 0.7, 0.1);
  const scrub = bed("bandpass", 900, 1.2, 0.5);
  const wind = bed("lowpass", 700, 0.3, 0.9);
  // Rain and nitro are only built the first time they are heard.
  let rain = null,
    nitro = null;

  // Squeal: two close triangle voices with a fast wobble read as a cartoon "eeee".
  const squealGain = r.gain(0, g.drive);
  const squealLow = r.filter("lowpass", 2600, 0.8, squealGain);
  const s1 = r.osc("triangle", 880, squealLow),
    s2 = r.osc("triangle", 932, squealLow);
  const wobble = r.gain(28, s1.frequency);
  wobble.connect(s2.frequency);
  r.osc("sine", 13, wobble);

  return {
    /** s = { speed (m/s), squeal 0..1, surface, rain, nitro } */
    update(s, t = ctx.currentTime) {
      const surf = SURFACES[s.surface] || SURFACES.asphalt;
      const speed = Math.abs(s.speed);
      const pace = clamp(speed / 22, 0, 1);
      const [type, f, q, level] = surf.roll;
      if (roll.filter.type !== type) roll.filter.type = type;
      roll.filter.Q.value = q;
      glide(roll.filter.frequency, f * (0.75 + pace * 0.55), t, 0.08);
      // Snow crunches in steps.
      const crunch = s.surface === "snow" ? 0.7 + 0.3 * Math.abs(Math.sin(t * (6 + speed * 2))) : 1;
      glide(roll.gain, speed > 0.2 ? level * Math.sqrt(pace) * crunch : 0, t, 0.06);
      const slip = clamp(s.squeal || 0, 0, 1);
      glide(scrub.filter.frequency, surf.scrub * (0.9 + slip * 0.25), t, 0.05);
      glide(scrub.gain, slip * 0.1, t, 0.04);
      glide(squealGain.gain, Math.max(0, slip - 0.12) * surf.squeal * 0.06, t, 0.035);
      const pitch = 760 + slip * 260 + pace * 90;
      glide(s1.frequency, pitch, t, 0.05);
      glide(s2.frequency, pitch * 1.06, t, 0.05);
      glide(wind.filter.frequency, 350 + speed * 28, t, 0.12);
      glide(wind.gain, clamp((speed - 8) / 36, 0, 1) * 0.11, t, 0.15);
      if (s.rain) rain ||= bed("highpass", 1800, 0.4, 1.3);
      if (rain) glide(rain.gain, s.rain ? 0.045 : 0, t, 0.3);
      if (s.nitro) nitro ||= bed("bandpass", 900, 0.8, 0.7);
      if (nitro) {
        glide(nitro.filter.frequency, s.nitro ? 1500 : 500, t, 0.18);
        glide(nitro.gain, s.nitro ? 0.16 : 0, t, s.nitro ? 0.06 : 0.12);
      }
    },
    dispose() {
      r.dispose(ctx.currentTime + 0.15);
      for (const gain of [roll.gain, scrub.gain, wind.gain, rain?.gain, nitro?.gain, squealGain.gain].filter(Boolean)) gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    },
  };
}
