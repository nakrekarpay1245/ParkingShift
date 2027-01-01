// Friends' ghosts, without network or DOM: the wire format and its validation, the host's relay and live
// interpolation. A friend is shown only while we are both on the same course number, where they are now.
// Ghosts are pictures only; nothing here touches the physics.

export const GHOST = {
  sendMoving: 125, // ms between live poses while the car rolls
  sendStill: 500, // and while it stands, so that "no news" means a real gap
  flush: 100, // the host bundles what it relays
  delay: 350, // live ghosts are drawn this far in the past
  fadeAfter: 1800, // silence before a live ghost starts to fade
  goneAfter: 3000,
  maxBuffered: 32 * 1024, // skip live poses while this much is still waiting to leave
  opacity: 0.7, // of the car itself; the glow around it is stronger
};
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

// ---- The host: passes live poses on to the players on the same course ----
export class GhostRelay {
  constructor(now = () => Date.now()) {
    this.now = now;
    this.links = new Map(); // player id -> link state
    this.matchId = 0;
  }

  /** `link` needs send(msg); `buffered` (bytes waiting) is optional. */
  add(id, link) {
    this.links.set(id, { link, course: -1, poses: [], tokens: 30, filled: this.now() });
  }
  remove(id) {
    this.links.delete(id);
  }
  /** Where player `id` was last heard from, or undefined. */
  seen(id) {
    return this.links.get(id)?.seen;
  }
  sync(room) {
    if (room.matchId === this.matchId) return;
    this.matchId = room.matchId;
    for (const l of this.links.values()) Object.assign(l, { course: -1, poses: [], seen: undefined });
  }

  /** A message from player `id` (known from the connection, never from the message). */
  receive(id, msg, room) {
    this.sync(room);
    const from = this.links.get(id),
      player = room.player(id);
    if (!from || !player || player.left || room.phase !== "race") return;
    if (msg.t !== "g") return;
    const p = msg.p;
    if (!validPose(p) || p[0] !== room.matchId || p[1] >= room.courses.length) return;
    const t = this.now();
    from.tokens = Math.min(30, from.tokens + ((t - from.filled) * 15) / 1000);
    from.filled = t;
    if (from.tokens < 1) return;
    from.tokens--;
    from.course = p[1];
    from.seen = { k: p[1], x: p[4] / 100, z: p[6] / 100, at: t }; // what trap messages are checked against
    for (const [other, l] of this.links)
      if (other !== id && l.course === p[1]) {
        l.poses.push([id, ...p]);
        if (l.poses.length > 24) l.poses.shift();
      }
  }

  /** Every `GHOST.flush` ms: one bundle of poses per player. */
  flush(room) {
    this.sync(room);
    for (const l of this.links.values()) {
      const busy = (l.link.buffered || 0) > GHOST.maxBuffered;
      if (l.poses.length && !busy) l.link.send({ t: "gs", l: l.poses });
      l.poses = [];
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
/** Everything heard about the others in the current match. */
export class GhostBook {
  constructor() {
    this.matchId = 0;
    this.reset(0);
  }
  reset(matchId) {
    this.matchId = matchId;
    this.live = new Map(); // id -> LiveTrack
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
  /**
   * The ghosts to draw now for me, on course number `k` (0-based): the friends who are on that very course,
   * by the host's count of what they have parked and by their own latest pose, where they are right now.
   */
  ghosts({ players, me, k, now }) {
    const out = [];
    players.forEach((p, index) => {
      if (p.id === me || p.left || !p.on || p.done.length !== k) return;
      const track = this.live.get(p.id);
      const pose = track?.k === k ? track.sample(now) : null;
      if (pose) out.push({ id: p.id, index, nick: p.nick, carId: p.cars[k], ...pose });
    });
    return out;
  }
}
