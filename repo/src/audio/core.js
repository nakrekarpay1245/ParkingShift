// Audio graph shared by the game and the offline renderer: it only needs a BaseAudioContext.
//
//   sfx ───┐
//   drive ─┤
//   amb ───┼─► fx (effects volume) ────┐
//        │                           ├─► master (mute / hidden) ─► limiter ─► soft ceiling
//   music ─► duck ─► vol (music) ────┘

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function createGraph(ctx) {
  const gain = (value, to) => {
    const g = ctx.createGain();
    g.gain.value = value;
    if (to) g.connect(to);
    return g;
  };
  // Nothing may clip: a compressor for the pile-ups, then a curve that cannot exceed 0.97.
  const ceiling = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 512 - 1,
      a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  }
  ceiling.curve = curve;
  ceiling.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 8;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.16;
  limiter.connect(ceiling);
  const master = gain(1, limiter);
  const fx = gain(1, master);
  // One-shots and cues are lifted so they read over the engine, road and nitro on the drive bus.
  const sfx = gain(2.2, fx);
  const drive = gain(1, fx);
  const amb = gain(1, fx);
  const musicVol = gain(1, master);
  const duck = gain(1, musicVol);
  const music = gain(1, duck);

  // One noise buffer for everything (seeded, so offline renders are repeatable).
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  return { ctx, master, fx, sfx, drive, amb, music, musicVol, duck, noise, ends: [] };
}

// Voices are counted by their scheduled end, not by "ended": a note sent into a bus that has since
// been unplugged never fires that event, and a counter would slowly fill up and mute the game.
export function crowded(g, max = 90) {
  if (g.ends.length <= max) return false;
  const now = g.ctx.currentTime;
  g.ends = g.ends.filter((end) => end > now);
  return g.ends.length > max;
}

function release(g, src, nodes, end) {
  g.ends.push(end);
  src.onended = () => {
    src.disconnect();
    for (const n of nodes) n.disconnect();
  };
}

function envelope(ctx, t, dur, vol, attack) {
  const e = ctx.createGain();
  e.gain.setValueAtTime(0.0001, t);
  e.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(attack, dur * 0.6));
  e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return e;
}

/** One pitched voice. `to` glides the pitch, `lp` rounds the edges, `vib` wobbles it. */
export function tone(g, { f, t = g.ctx.currentTime, dur = 0.15, vol = 0.1, type = "sine", to = 0, attack = 0.008, lp = 0, vib = 0, vibHz = 7, out = g.sfx }) {
  // A voice cap keeps a pile-up of events from ever costing frames.
  if (crowded(g)) return;
  const ctx = g.ctx;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(18, f), t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(18, to), t + dur);
  const e = envelope(ctx, t, dur, vol, attack);
  const nodes = [e];
  let head = o;
  if (lp) {
    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = lp;
    head.connect(flt);
    head = flt;
    nodes.push(flt);
  }
  head.connect(e);
  e.connect(out);
  if (vib) {
    const l = ctx.createOscillator(),
      lg = ctx.createGain();
    l.frequency.value = vibHz;
    lg.gain.value = f * vib;
    l.connect(lg).connect(o.frequency);
    l.start(t);
    l.stop(t + dur + 0.03);
    release(g, l, [lg], t + dur + 0.03);
  }
  o.start(t);
  o.stop(t + dur + 0.03);
  release(g, o, nodes, t + dur + 0.03);
}

/** A filtered slice of noise. */
export function hiss(g, { t = g.ctx.currentTime, dur = 0.2, vol = 0.1, f = 1500, to = 0, q = 1, type = "bandpass", attack = 0.006, out = g.sfx }) {
  if (crowded(g)) return;
  const ctx = g.ctx;
  const src = ctx.createBufferSource();
  src.buffer = g.noise;
  src.loop = true;
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t);
  if (to) flt.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  const e = envelope(ctx, t, dur, vol, attack);
  src.connect(flt).connect(e).connect(out);
  // Vary the slice with time so repeats never sound stamped.
  src.start(t, (t * 7.31) % 1.6);
  src.stop(t + dur + 0.03);
  release(g, src, [flt, e], t + dur + 0.03);
}

/** A set of long-running nodes that is built once and released as a whole. */
export function rig(ctx) {
  const nodes = [],
    sources = [];
  const add = (n) => (nodes.push(n), n);
  return {
    gain(value, to) {
      const n = add(ctx.createGain());
      n.gain.value = value;
      if (to) n.connect(to);
      return n;
    },
    filter(type, f, q, to) {
      const n = add(ctx.createBiquadFilter());
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      if (to) n.connect(to);
      return n;
    },
    shaper(curve, to) {
      const n = add(ctx.createWaveShaper());
      n.curve = curve;
      if (to) n.connect(to);
      return n;
    },
    osc(type, f, to) {
      const n = ctx.createOscillator();
      if (typeof type === "string") n.type = type;
      else n.setPeriodicWave(type);
      n.frequency.value = f;
      if (to) n.connect(to);
      n.start();
      sources.push(n);
      return n;
    },
    noise(buffer, to, offset = 0) {
      const n = ctx.createBufferSource();
      n.buffer = buffer;
      n.loop = true;
      if (to) n.connect(to);
      n.start(0, offset);
      sources.push(n);
      return n;
    },
    dispose(at = ctx.currentTime) {
      let left = sources.length;
      const free = () => {
        for (const n of nodes) n.disconnect();
      };
      if (!left) free();
      for (const s of sources) {
        s.onended = () => {
          s.disconnect();
          if (!--left) free();
        };
        try {
          s.stop(at);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}

/** setTargetAtTime that skips writes when the target barely moved (this runs every frame). */
export function glide(param, value, t, tc) {
  const last = param._to;
  if (last !== undefined && Math.abs(value - last) <= Math.abs(last) * 0.01 + 1e-4) return;
  param._to = value;
  param.setTargetAtTime(value, t, tc);
}
