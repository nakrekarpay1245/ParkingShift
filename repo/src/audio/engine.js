// The player's engine: a cartoon voice per vehicle type, driven by the rpm / gear / boost model
// in engine_audio.js. Built when a drive (or a garage audition) starts and released afterwards.
import { rig, glide, clamp } from "./core.js";

// Character per engine family.
//   putt: depth of the amplitude "putt-putt" (the cartoon part), strongest at idle
//   div : fundamental / div = putt rate
//   body: level trim so that a kart and a lorry sit equally well in the mix
const VOICES = {
  i4_eco: { putt: 0.35, div: 3, body: 1 },
  i4_sport: { putt: 0.2, div: 3, body: 0.95 },
  vintage_i4: { putt: 0.6, div: 4, body: 1 },
  kart_2t: { putt: 0.45, div: 6, body: 0.72 },
  single_thump: { putt: 0.85, div: 4, body: 0.95 },
  boxer_flat: { putt: 0.55, div: 3, body: 1 },
  v6_sport: { putt: 0.2, div: 2, body: 1 },
  v8_muscle: { putt: 0.6, div: 4, body: 1.08 },
  v8_flatplane: { putt: 0.25, div: 3, body: 0.95 },
  v10_scream: { putt: 0.12, div: 2, body: 0.9 },
  v12_lux: { putt: 0.08, div: 2, body: 0.9 },
  v12_hyper: { putt: 0.1, div: 2, body: 0.92 },
  diesel_van: { putt: 0.55, div: 3, body: 1.05 },
  diesel_heavy: { putt: 0.7, div: 3, body: 1.12 },
  tractor_diesel: { putt: 0.95, div: 3, body: 1.05 },
  hydro_work: { putt: 0.4, div: 3, body: 0.9 },
  ev_city: { putt: 0, div: 1, body: 0.75 },
  ev_perf: { putt: 0, div: 1, body: 0.72 },
};

const curves = new Map();
function driveCurve(amount) {
  const tier = clamp(Math.round(amount * 20), 0, 12);
  if (!curves.has(tier)) {
    const curve = new Float32Array(257);
    const k = 0.3 + tier * 1.6;
    for (let i = 0; i < curve.length; i++) {
      const x = i / 128 - 1;
      const a = x + (x > 0 ? 0.004 * tier * x * x : 0);
      curve[i] = ((1 + k) * a) / (1 + k * Math.abs(a));
    }
    curves.set(tier, curve);
  }
  return curves.get(tier);
}

export function createEngineVoice(g, profile) {
  const v = VOICES[profile.arch] || VOICES.i4_eco;
  const { ctx } = g;
  const r = rig(ctx);
  const out = r.gain(0, g.drive);
  const chug = r.gain(1, out);
  const low = r.filter("lowpass", profile.cutoffBase, profile.filterQ, chug);
  const throat = r.filter("peaking", profile.throatHz, profile.throatQ, low);
  throat.gain.value = profile.throatGain;
  const shaper = r.shaper(driveCurve(profile.drive), throat);

  const layer = (type, ratio, level, detune = 0) => {
    const gain = r.gain(level, shaper);
    const osc = r.osc(type, profile.idleHz * ratio, gain);
    osc.detune.value = detune;
    return osc;
  };
  const o1 = layer(profile.wave1, 1, profile.mix[0]);
  const o2 = layer(profile.wave2, profile.ratio2, profile.mix[1], profile.detune2);
  const o3 = layer(profile.wave3, profile.ratio3, profile.mix[2]);

  // Cam lope (pitch) and putt-putt (loudness).
  const lopeGain = r.gain(0, o1.frequency);
  const lope = r.osc("sine", profile.lopeHz, lopeGain);
  const puttGain = r.gain(0, chug.gain);
  const putt = r.osc("triangle", profile.idleHz / v.div, puttGain);

  const whineGain = r.gain(0, g.drive);
  const whine = r.osc(profile.whineMode === "none" ? "sine" : profile.whineWave, 420, whineGain);

  const airGain = r.gain(0, g.drive);
  const air = r.filter("bandpass", profile.noiseHz, profile.noiseQ, airGain);
  r.noise(g.noise, air, 0.2);

  // The harmonic stack is loud before the volume stage; this brings every family to one level.
  const level = 0.42 * v.body;

  return {
    arch: profile.arch,
    update(m, t = ctx.currentTime) {
      glide(o1.frequency, m.fundHz, t, 0.035);
      glide(o2.frequency, m.harmHz, t, 0.035);
      glide(o3.frequency, m.subHz, t, 0.035);
      glide(low.frequency, clamp(m.cutoffHz * 1.25, 80, 7000), t, 0.04);
      glide(lope.frequency, m.lopeHz, t, 0.1);
      glide(lopeGain.gain, m.fundHz * m.lopeDepth, t, 0.06);
      const depth = v.putt * clamp(1 - m.rpmSpan * 1.5, 0.12, 1) * 0.55;
      glide(putt.frequency, Math.max(5, m.fundHz / v.div), t, 0.05);
      glide(puttGain.gain, depth, t, 0.08);
      glide(chug.gain, 1 - depth * 0.45, t, 0.08);
      // A shift lets go of the throttle for a blink, so it is heard as well as felt.
      glide(out.gain, m.engineGain * level, t, 0.04);
      if (m.whineHz > 40) glide(whine.frequency, m.whineHz, t, 0.04);
      glide(whineGain.gain, m.whineGain * 0.4, t, 0.05);
      glide(air.frequency, profile.noiseHz * (0.8 + m.rpmSpan * 0.7), t, 0.08);
      glide(airGain.gain, m.noiseGain * 0.5, t, 0.06);
    },
    dispose(fade = 0.06) {
      const t = ctx.currentTime;
      for (const p of [out.gain, whineGain.gain, airGain.gain]) {
        p.cancelScheduledValues(t);
        p.setTargetAtTime(0, t, fade / 3);
        p._to = undefined;
      }
      r.dispose(t + fade + 0.05);
    },
  };
}
