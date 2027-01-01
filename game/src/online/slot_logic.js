// What the slot machine shows and when. Pure: no DOM, no WebGL, so the tests can read it.
// The host has already rolled the result; nothing here can change it.
import { KINDS } from "./items.js";

/** What is painted round each reel: the four items and two pieces of junk. */
export const SYMBOLS = [...KINDS, "cone", "tyre"];
export const FACES = SYMBOLS.length;
/** The order round each of the three reels: different, so that they never look like copies. */
export const REELS = [
  ["ice", "cone", "oil", "spikes", "tyre", "mine"],
  ["spikes", "oil", "tyre", "mine", "cone", "ice"],
  ["mine", "spikes", "cone", "ice", "oil", "tyre"],
];

/** Seconds after the window opens. ITEMS.popupMs is the end of it all. */
export const SHOW = {
  stops: [0.72, 1.0, 1.3],
  hold: 0.14, // extra wait for the last reel when the first two match
  result: 0.08, // after the last reel has stopped
  fly: 0.26, // after the result: the won item leaves for the HUD
  flight: 0.42,
  leave: 0.22, // the window drops away at the very end
  skipped: 0.75, // what is left after a tap: long enough to see what came
};

/**
 * The three symbols to stop on. A win is three of the item. A miss is three independent, evenly
 * likely picks, thrown again only when all three agree: near misses happen exactly as often as chance
 * makes them.
 */
export function pickFaces(item, rng = Math.random) {
  if (KINDS.includes(item)) return [item, item, item];
  for (;;) {
    const faces = [0, 1, 2].map(() => SYMBOLS[Math.min(FACES - 1, Math.floor(rng() * FACES))]);
    if (faces[0] !== faces[1] || faces[1] !== faces[2]) return faces;
  }
}

export const stopTimes = (faces) => [SHOW.stops[0], SHOW.stops[1], SHOW.stops[2] + (faces[0] === faces[1] ? SHOW.hold : 0)];

const SPEED = 15, // faces a second
  BRAKE = 0.3; // seconds

/**
 * Where reel `n` is, in faces turned, `t` seconds in, when it must show `face` from `stop` on. A whole
 * number of faces at rest: REELS[n][position % FACES] is on the pay line.
 */
export function reelAt(n, face, t, stop) {
  const from = n * 2.3; // the reels do not start in step
  const brakeAt = stop - BRAKE,
    p = from + SPEED * brakeAt,
    run = SPEED * BRAKE;
  let end = Math.ceil(p + run / 3); // at least this far, so that it never turns back
  while (end % FACES !== REELS[n].indexOf(face)) end++;
  if (t <= brakeAt) return from + SPEED * Math.max(0, t);
  if (t < stop) {
    // A cubic that leaves at full speed and arrives standing still.
    const u = (t - brakeAt) / BRAKE;
    return p + (end - p) * u * u * (3 - 2 * u) + run * u * (1 - u) * (1 - u);
  }
  const since = t - stop;
  return end + Math.sin(since * 34) * 0.14 * Math.exp(-since * 13); // it rocks into its notch
}
