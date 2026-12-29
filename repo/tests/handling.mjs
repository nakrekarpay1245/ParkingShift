// Race steers about half as sharply as Park, stays controllable at every speed, and every track stays winnable.
// Park handling is pinned to poses recorded before the race changes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARS } from "../src/course.js";
import { effectiveCar } from "../src/tuning.js";
import { Drive } from "../src/drive.js";
import { RACE_TRACKS, makeRaceCourse } from "../src/modes.js";
import { autoRace, DT } from "../src/autodrive.js";
import { raceTopSpeed, RACE_NITRO_TOP, RACE_LAT_MAX } from "../src/race_handling.js";
import { parkTrace } from "./park_trace.mjs";
import { rig } from "./rigs.mjs";
import { RACE_REF } from "./refs.mjs";

assert.deepEqual(parkTrace(), JSON.parse(readFileSync(new URL("./park_trace.json", import.meta.url))), "Park handling changed");

const maxed = (c) => effectiveCar(c, { engine: 3, brake: 3, tire: 3, tech: 0 });
/** Heading change after holding left for `secs` at a pinned speed, and the settled yaw rate. */
function turn(car, mode, v, secs) {
  const d = new Drive({ ...rig("plaza"), mode }, car);
  d.countdown = 0;
  let h0 = d.h;
  const step = (keys) => { d.v = v; d.step(DT, keys); d.x = 0; d.z = 0; };
  for (let t = 0; t < secs; t += DT) step({ left: true });
  const early = Math.abs(d.h - h0);
  for (let t = 0; t < 2; t += DT) step({ left: true });
  h0 = d.h;
  step({ left: true });
  return { early, rate: Math.abs(d.h - h0) / DT };
}

let worstRatio = 0, worstLat = 0;
for (const base of CARS) {
  for (const car of [base, maxed(base)]) {
    const top = raceTopSpeed(car.top);
    for (let v = 3; v <= top * RACE_NITRO_TOP; v += 4) {
      const race = turn(car, "race", v, 0.25), park = turn(car, "park", v, 0.25);
      const ratio = race.early / park.early;
      worstRatio = Math.max(worstRatio, ratio);
      assert.ok(ratio <= 0.56, `${car.id} at ${v} m/s: race answers ${(ratio * 100).toFixed(0)}% as sharply as park`);
      const lat = race.rate * v;
      worstLat = Math.max(worstLat, lat);
      assert.ok(lat <= RACE_LAT_MAX * 1.55 * 1.15, `${car.id} at ${v} m/s pulls ${lat.toFixed(0)} m/s² sideways`);
      // Still enough lock to drive the tightest corner (radius 16 m) at a sensible speed.
      if (v <= 11) assert.ok(v / race.rate < 16, `${car.id} at ${v} m/s turns in ${(v / race.rate).toFixed(0)} m`);
    }
    assert.ok(top * RACE_NITRO_TOP <= 52, `${car.id}: ${top} m/s is too fast to control`);
  }
}
const sorted = [...CARS].sort((a, b) => a.top - b.top);
sorted.forEach((c, i) => i && assert.ok(raceTopSpeed(c.top) >= raceTopSpeed(sorted[i - 1].top), "faster cars stay faster"));
console.log(`✓ race steering is at most ${(worstRatio * 100).toFixed(0)}% of park, ≤ ${worstLat.toFixed(0)} m/s² sideways; park handling identical`);

const fastest = maxed(sorted.at(-1));
for (const t of RACE_TRACKS) {
  const [id, lv] = RACE_REF[t.id];
  const ref = effectiveCar(CARS.find((c) => c.id === id), { engine: lv, brake: lv, tire: lv, tech: 0 });
  for (const car of [ref, fastest]) {
    const run = autoRace(makeRaceCourse(t.id), car);
    assert.ok(run.result, `${t.id} finishes with ${car.id}`);
    assert.equal(run.result.rank, 1, `${t.id} winnable with ${car.id}`);
    assert.ok(run.hits <= 5, `${t.id} with ${car.id}: ${run.hits} contacts`);
  }
}
console.log("✓ every race track driven and won with the gate car and with the fastest car");
