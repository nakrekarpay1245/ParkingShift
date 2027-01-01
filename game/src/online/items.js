// Party items and traps: every number that tunes them is here. No DOM and no network, so the host, the
// clients and the tests all read the same rules.

/** The chance of each result when a course (except the last) is parked. Must add up to 1. */
export const ODDS = { none: 0.5, ice: 0.18, oil: 0.17, spikes: 0.11, mine: 0.04 };

export const ITEMS = {
  popupMs: 2500, // the slot machine; the match clock leaves this out (a skip gives the rest back)
  rollWaitMs: 1500, // how long the popup waits for a slow host before driving on
  lifeMs: 15000, // a trap disappears this long after it was used, reached or not
  armMs: 550, // it cannot hit while its drop animation plays
  startClear: 6.5, // no traps this close to the start (m, from the start point to the trap's centre)
  goalClear: 2, // nor this close to the parking bay (m, beyond its edges)
};

/** `radius`: size on the ground (m). The effect times are seconds of driving. */
export const TRAPS = {
  ice: { name: "Buz", icon: "iceblock", radius: 2.2, reach: 0.75, secs: 4, cap: 2.3, word: "BUUUZ!", cry: "buza bastı" },
  oil: { name: "Yağ", icon: "oil", radius: 2.2, reach: 0.75, secs: 3, cap: 99, word: "VIJJJ!", cry: "yağa kaydı" }, // secs: after leaving it
  spikes: { name: "Çivi", icon: "spikes", radius: 1.3, reach: 0.7, secs: 7, cap: 4.2, word: "PAT!", cry: "çiviye bastı" },
  mine: { name: "Mayın", icon: "mine", radius: 0.75, reach: 0.8, secs: 1.5, cap: 99, word: "BOOM!", cry: "mayına bastı" },
};
export const KINDS = Object.keys(TRAPS);

export function rollItem(rng = Math.random) {
  let r = rng();
  for (const kind of KINDS) {
    r -= ODDS[kind];
    if (r < 0) return kind;
  }
  return null;
}

/** Time the popups have taken out of the clock of a player who parked `done` of `total` courses. */
export const clockCredit = (done, total) => Math.max(0, Math.min(done, total - 1)) * ITEMS.popupMs;

/** A point in the frame of something at (x, z) heading h: metres to its left and ahead. */
const local = (px, pz, x, z, h) => {
  const dx = px - x,
    dz = pz - z;
  return { left: dx * Math.cos(h) - dz * Math.sin(h), ahead: dx * Math.sin(h) + dz * Math.cos(h) };
};

/** Why no trap may be laid here: "start" | "goal" | "outside" | "moving", or "" when it may. */
export function zoneProblem(course, x, y, z) {
  if (![x, y, z].every(Number.isFinite)) return "outside";
  const b = course.box;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ || y < -0.3) return "outside";
  if (Math.hypot(x - (course.startX || 0), z - (course.startZ || 0)) < ITEMS.startClear && Math.abs(y - (course.startY || 0)) < 2) return "start";
  const g = course.goal,
    at = local(x, z, g.x, g.z, g.h);
  if (Math.abs(at.left) < g.width / 2 + ITEMS.goalClear && Math.abs(at.ahead) < g.length / 2 + ITEMS.goalClear && Math.abs(y - (g.y || 0)) < 2) return "goal";
  if (course.water && z > course.water.minZ && z < course.water.maxZ && y < 0.1) return "outside";
  // Lifts, ferries and turntables carry cars away; a trap would be left hanging in the air.
  for (const p of [...(course.elevators || []), ...(course.turntables || [])])
    if (Math.hypot(x - p.x, z - p.z) < (p.r || Math.max(p.w, p.l) / 2) + 0.5) return "moving";
  for (const f of course.ferries || [])
    if (x > Math.min(f.x1, f.x2) - f.w / 2 && x < Math.max(f.x1, f.x2) + f.w / 2 && z > Math.min(f.z1, f.z2) - f.l / 2 && z < Math.max(f.z1, f.z2) + f.l / 2) return "moving";
  return "";
}

/**
 * Whether a car touches a trap. Returns { side } (+1: its left, -1: its right; used for the burst
 * tyre) or null.
 */
export function touches(car, spec, trap) {
  if (Math.abs((car.y || 0) - trap.y) > 1.2) return null;
  const at = local(trap.x, trap.z, car.x, car.z, car.h);
  const dx = Math.max(0, Math.abs(at.left) - spec.width / 2),
    dz = Math.max(0, Math.abs(at.ahead) - spec.length / 2),
    t = TRAPS[trap.kind];
  if (Math.hypot(dx, dz) > t.radius * t.reach) return null;
  return { side: Math.abs(at.left) > 0.05 ? Math.sign(at.left) : trap.id % 2 ? 1 : -1 };
}
