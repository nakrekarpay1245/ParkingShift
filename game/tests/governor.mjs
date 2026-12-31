// Automatic quality: resolution first, tiers last, and both must come back.
import assert from "node:assert/strict";
import { Governor, SCALES } from "../src/quality.js";

/** `ms(scale)` is the frame time a pretend device needs at a resolution scale. */
function run(g, seconds, ms, tier = "medium") {
  const seen = [];
  for (let t = 0; t < seconds; ) {
    const dt = ms(g.scale) / 1000;
    t += dt;
    const change = g.sample(dt, tier);
    if (change === "down" || change === "up") seen.push(change);
  }
  return seen;
}

let g = new Governor();
assert.deepEqual(run(g, 30, () => 16.7, "high"), []);
assert.equal(g.scale, 1, "a smooth device keeps full resolution");

g = new Governor();
assert.deepEqual(run(g, 15, (s) => Math.max(16.7, 26 * s * s)), []);
assert.ok(g.scale < 1 && g.scale >= 0.7, "fill-bound: resolution drops, tier stays: " + g.scale);
run(g, 120, () => 16.7);
assert.equal(g.scale, 1, "and comes back when the load goes");

g = new Governor();
assert.deepEqual(run(g, 40, () => 33.4), [], "a browser capped at 30 Hz must not lose a tier");
run(g, 20, () => 33.4);
assert.equal(g.scale, 1, "nor resolution, once lowering it has proved useless");

g = new Governor();
run(g, 20, (s) => Math.ceil((30 * s * s) / 16.7) * 16.7); // vsync: 30 ms of work shows as 33
assert.ok(30 * g.scale * g.scale <= 16.7, "vsync steps do not hide the gain: " + g.scale);

g = new Governor();
assert.ok(run(g, 30, (s) => 70 * s * s + 15).includes("down"), "hopelessly slow: a tier is dropped");

g = new Governor(SCALES.at(-1));
assert.ok(run(g, 60, () => 16.7, "low").includes("up"), "steps back up");

g = new Governor();
assert.deepEqual(run(g, 3, () => 400), [], "tab switches are not slowness");

console.log("✓ governor: scales before tiers, recovers, ignores capped and hidden frames");
