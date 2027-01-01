// Friends' ghosts, without network or DOM: wire formats and their validation, the host's relay, live
// interpolation and recorded-run replay. Ghosts are pictures only; nothing here touches the physics.

export const GHOST = {
  sendMoving: 125, // ms between live poses while the car rolls
  sendStill: 500, // and while it stands, so that "no news" means a real gap
  flush: 100, // the host bundles what it relays
  delay: 350, // live ghosts are drawn this far in the past
  fadeAfter: 1800, // silence before a live ghost starts to fade
  goneAfter: 3000,
  linger: 1200, // a finished replay stays this long, then fades for `fadeOut`
  fadeOut: 0.8,
  chunk: 200, // samples per message: PeerJS refuses JSON messages of 16 kB and more
  maxSamples: 1600,
  maxBuffered: 32 * 1024, // skip live poses while this much is still waiting to leave
  opacity: 0.38,
};
export const MAX_CHUNKS = Math.ceil(GHOST.maxSamples / GHOST.chunk);
const MAX_K = 33;

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- Live pose: [matchId, course, attempt, ms since the start, x cm, y cm, z cm, heading mrad] ----
const RANGES = [
  [0, 1e9],
  [0, MAX_K - 1],
  [0, 2e9],
  [-6e4, 1e9],
  [-1e5, 1e5],
  [-1e4, 1e4],
  [-1e5, 1e5],
  [-3200, 3200],
];
export const validPose = (p) => Array.isArray(p) && p.length === RANGES.length && RANGES.every(([lo, hi], i) => int(p[i], lo, hi));
export function packPose(matchId, k, attempt, ms, car) {
  const cm = (v, max) => clamp(Math.round(v * 100) || 0, -max, max);
  return [matchId, k, attempt, clamp(Math.round(ms) || 0, -6e4, 1e9), cm(car.x, 1e5), cm(car.y, 1e4), cm(car.z, 1e5), Math.round(wrapAngle(car.h) * 1000) || 0];
}

// ---- Recorded run: five integers per sample [time cs, x cm, y cm, z cm, heading mrad], delta coded ----
/** `samples` are Drive.ghostSamples ([s, x, y, z, rad]); `last` is where the car came to rest. */
export function packRun(samples, last) {
  const all = samples.slice(0, GHOST.maxSamples - 1);
  if (last && (!all.length || last[0] > all[all.length - 1][0])) all.push(last);
  const flat = [],
    prev = [0, 0, 0, 0, 0];
  for (const s of all) {
    const q = [Math.round(s[0] * 100), Math.round(s[1] * 100), Math.round(s[2] * 100), Math.round(s[3] * 100), Math.round(wrapAngle(s[4]) * 1000)];
    for (let i = 0; i < 5; i++) flat.push(q[i] - prev[i] || 0);
    prev.splice(0, 5, ...q);
  }
  return flat;
}
const LIMITS = [360000, 1e5, 1e4, 1e5, 3200]; // absolute values after adding the deltas up
/** Returns [[s, x, y, z, rad], ...] or null when the data is not a plausible run. */
export function unpackRun(flat) {
  if (!Array.isArray(flat) || !flat.length || flat.length % 5 || flat.length > GHOST.maxSamples * 5) return null;
  const out = [],
    q = [0, 0, 0, 0, 0];
  for (let n = 0; n < flat.length; n += 5) {
    for (let i = 0; i < 5; i++) {
      const d = flat[n + i];
      if (!Number.isInteger(d)) return null;
      q[i] += d;
      if (Math.abs(q[i]) > LIMITS[i]) return null;
    }
    if (q[0] < 0 || (out.length && flat[n] < 0)) return null; // time never runs backwards
    out.push([q[0] / 100, q[1] / 100, q[2] / 100, q[3] / 100, q[4] / 1000]);
  }
  return out;
}
export function runChunks(matchId, k, flat) {
  const size = GHOST.chunk * 5,
    n = Math.ceil(flat.length / size);
  return Array.from({ length: n }, (_, i) => ({ t: "run", m: matchId, k, i, n, d: flat.slice(i * size, (i + 1) * size) }));
}
const validChunk = (c) =>
  int(c?.m, 0, 1e9) && int(c.k, 0, MAX_K - 1) && int(c.n, 1, MAX_CHUNKS) && int(c.i, 0, c.n - 1) && Array.isArray(c.d) && c.d.length > 0 && c.d.length <= GHOST.chunk * 5 && c.d.every(Number.isInteger);

/** Puts chunks back together. One unfinished run per sender; a new first chunk starts over. */
export class Assembler {
  constructor() {
    this.open = new Map();
  }
  /** Returns the flat run when the last piece is in, else null. */
  add(from, c) {
    if (!validChunk(c)) return null;
    let run = this.open.get(from);
    if (c.i === 0) this.open.set(from, (run = { m: c.m, k: c.k, n: c.n, parts: [] }));
    if (!run || run.m !== c.m || run.k !== c.k || run.n !== c.n || run.parts.length !== c.i) return null;
    run.parts.push(c.d);
    if (run.parts.length < run.n) return null;
    this.open.delete(from);
    const flat = run.parts.flat();
    return unpackRun(flat) ? flat : null;
  }
}

// ---- The host: keeps this match's recorded runs and passes everything on ----
export class GhostRelay {
  constructor(now = () => Date.now()) {
    this.now = now;
    this.links = new Map(); // player id -> link state
    this.matchId = 0;
    this.runs = new Map(); // "id:k" -> flat
    this.parts = new Assembler();
  }

  /** `link` needs send(msg); `buffered` (bytes waiting) is optional. */
  add(id, link) {
    this.links.set(id, { link, course: -1, poses: [], out: [], tokens: 30, filled: this.now() });
  }
  remove(id) {
    this.links.delete(id);
    this.parts.open.delete(id);
  }
  sync(room) {
    if (room.matchId === this.matchId) return;
    this.matchId = room.matchId;
    this.runs.clear();
    this.parts.open.clear();
    for (const l of this.links.values()) Object.assign(l, { course: -1, poses: [], out: [] });
  }

  /** A message from player `id` (known from the connection, never from the message). */
  receive(id, msg, room) {
    this.sync(room);
    const from = this.links.get(id),
      player = room.player(id);
    if (!from || !player || player.left || room.phase !== "race") return;
    if (msg.t === "g") {
      const p = msg.p;
      if (!validPose(p) || p[0] !== room.matchId || p[1] >= room.courses.length) return;
      const t = this.now();
      from.tokens = Math.min(30, from.tokens + ((t - from.filled) * 15) / 1000);
      from.filled = t;
      if (from.tokens < 1) return;
      from.tokens--;
      from.course = p[1];
      for (const [other, l] of this.links)
        if (other !== id && l.course === p[1]) {
          l.poses.push([id, ...p]);
          if (l.poses.length > 24) l.poses.shift();
        }
    } else if (msg.t === "run") {
      // Only a course the host has already counted as parked can have a recording.
      if (msg.m !== room.matchId || !(msg.k < player.done.length)) return;
      const key = `${id}:${msg.k}`;
      if (this.runs.has(key)) {
        if (msg.i === msg.n - 1) from.link.send({ t: "run-ok", m: msg.m, k: msg.k });
        return;
      }
      const flat = this.parts.add(id, msg);
      if (!flat) return;
      this.runs.set(key, flat);
      from.link.send({ t: "run-ok", m: msg.m, k: msg.k });
      for (const [other, l] of this.links) if (other !== id) this.queueRun(l, id, msg.k, flat);
    }
  }

  queueRun(to, id, k, flat) {
    for (const chunk of runChunks(this.matchId, k, flat)) to.out.push({ ...chunk, id });
  }

  /** A player arrived or came back: send the recordings of the courses still ahead of them. */
  welcome(id, room) {
    this.sync(room);
    const to = this.links.get(id),
      player = room.player(id);
    if (!to || !player) return;
    const have = [...this.runs]
      .map(([key, flat]) => [...key.split(":").map(Number), flat])
      .filter(([from, k]) => from !== id && k >= player.done.length)
      .sort((a, b) => a[1] - b[1]);
    for (const [from, k, flat] of have) this.queueRun(to, from, k, flat);
  }

  /** Every `GHOST.flush` ms: one bundle of poses, and a few pieces of recordings, per player. */
  flush(room) {
    this.sync(room);
    for (const l of this.links.values()) {
      const busy = (l.link.buffered || 0) > GHOST.maxBuffered;
      if (l.poses.length && !busy) l.link.send({ t: "gs", l: l.poses });
      l.poses = [];
      if (!busy) for (const chunk of l.out.splice(0, 2)) l.link.send(chunk);
    }
  }
}

// ---- A player's view of the others ----
/** Interpolates one friend's live poses, a little in the past, on the receiver's clock. */
export class LiveTrack {
  constructor() {
    this.k = -1;
    this.attempt = -1;
    this.samples = []; // [ms of the sender, x, y, z, h]
    this.offset = 0; // receiver clock minus sender clock
    this.applied = null;
    this.heard = -Infinity;
    this.drawn = 0;
  }
  push(pose, now) {
    const [, k, attempt, ms, x, y, z, h] = pose;
    const last = this.samples[this.samples.length - 1];
    // A retry, another course, or a sender whose clock was set back: start afresh, no gliding.
    if (k !== this.k || attempt !== this.attempt || (last && ms < last[0] - 2000) || now - this.heard > GHOST.goneAfter) {
      Object.assign(this, { k, attempt, samples: [], applied: null, shown: null, starved: false, error: null });
    } else if (last && ms <= last[0]) return;
    const o = now - ms;
    // Follow the fastest delivery at once, and slower ones gently.
    this.offset = !this.samples.length || o < this.offset ? o : this.offset + (o - this.offset) * 0.05;
    this.samples.push([ms, x / 100, y / 100, z / 100, h / 1000]);
    if (this.samples.length > 40) this.samples.shift();
    this.heard = now;
  }
  sample(now) {
    const age = now - this.heard,
      list = this.samples;
    if (!list.length || age >= GHOST.goneAfter) return null;
    const dt = clamp(now - this.drawn, 0, 200);
    this.drawn = now;
    if (this.applied === null || Math.abs(this.offset - this.applied) > 1000) this.applied = this.offset;
    else this.applied += clamp(this.offset - this.applied, -dt * 0.25, dt * 0.25);
    const t = now - this.applied - GHOST.delay,
      pose = between(list, t, 4);
    this.ease(pose, dt);
    this.starved = t > list[list.length - 1][0];
    pose.alpha = clamp((GHOST.goneAfter - age) / (GHOST.goneAfter - GHOST.fadeAfter), 0, 1);
    return pose;
  }
  /** After running out of news the ghost is behind: it glides back onto its path instead of jumping. */
  ease(pose, dt) {
    const from = this.shown;
    if (this.starved && from) {
      const e = { x: from.x - pose.x, z: from.z - pose.z, h: wrapAngle(from.h - pose.h) };
      this.error = Math.hypot(e.x, e.z) < 4 ? e : null; // further than that is a reset
    }
    if (this.error) {
      const keep = Math.exp(-dt / 150);
      for (const key of ["x", "z", "h"]) pose[key] += this.error[key] *= keep;
    }
    this.shown = { x: pose.x, z: pose.z, h: pose.h };
  }
}
/** Pose at time `t` in samples [t, x, y, z, h]; a step longer than `jump` metres is a reset, not a drive. */
function between(list, t, jump = Infinity) {
  let lo = 0,
    hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid][0] <= t) lo = mid;
    else hi = mid - 1;
  }
  const a = list[lo],
    b = list[Math.min(lo + 1, list.length - 1)];
  let u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
  if (Math.hypot(b[1] - a[1], b[3] - a[3]) > jump) u = u < 1 ? 0 : 1;
  return { x: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u, z: a[3] + (b[3] - a[3]) * u, h: a[4] + wrapAngle(b[4] - a[4]) * u };
}
/** A recorded run at `t` seconds; after its end it waits a moment at the goal, then disappears. */
export function replayAt(samples, t) {
  const over = t - samples[samples.length - 1][0] - GHOST.linger / 1000;
  if (over >= GHOST.fadeOut) return null;
  return { ...between(samples, t), alpha: clamp(1 - over / GHOST.fadeOut, 0, 1) };
}

/** Everything heard about the others in the current match. */
export class GhostBook {
  constructor() {
    this.matchId = 0;
    this.reset(0);
  }
  reset(matchId) {
    this.matchId = matchId;
    this.live = new Map(); // id -> LiveTrack
    this.runs = new Map(); // "id:k" -> samples
    this.parts = new Assembler();
    this.attempt = "";
    this.followed = new Set(); // friends seen live while this attempt was under way
  }
  sync(matchId) {
    if (matchId !== this.matchId) this.reset(matchId);
  }
  poses(list, now, me) {
    if (!Array.isArray(list)) return;
    for (const entry of list.slice(0, 64)) {
      if (!Array.isArray(entry)) continue;
      const [id, ...pose] = entry;
      if (!int(id, 1, 1e6) || id === me || !validPose(pose) || pose[0] !== this.matchId) continue;
      let track = this.live.get(id);
      if (!track) {
        if (this.live.size >= 16) continue;
        this.live.set(id, (track = new LiveTrack()));
      }
      track.push(pose, now);
    }
  }
  run(msg, me) {
    if (!int(msg?.id, 1, 1e6) || msg.id === me || msg.m !== this.matchId) return;
    if (this.runs.size >= 16 * MAX_K) return;
    const flat = this.parts.add(msg.id, msg);
    if (flat) this.runs.set(`${msg.id}:${msg.k}`, unpackRun(flat));
  }
  /**
   * The ghosts to draw now, on course `k`, during my attempt `attempt`, `time` seconds after I set off.
   * A friend who has parked this course is replayed from my own start; one still on it is followed live.
   */
  ghosts({ players, me, k, attempt, time, now }) {
    const key = `${k}:${attempt}`;
    if (key !== this.attempt) {
      this.attempt = key;
      this.followed.clear();
    }
    const out = [];
    players.forEach((p, index) => {
      if (p.id === me || p.left) return;
      const track = this.live.get(p.id),
        run = p.done.length > k ? this.runs.get(`${p.id}:${k}`) : null;
      let pose = null,
        source = "live";
      if (run && !this.followed.has(p.id)) {
        pose = replayAt(run, time);
        source = "replay";
      } else if (p.on && track?.k === k) {
        pose = track.sample(now);
        if (pose && time > 0) this.followed.add(p.id);
      }
      if (pose) out.push({ id: p.id, index, nick: p.nick, carId: p.cars[k], source, ...pose });
    });
    return out;
  }
}
