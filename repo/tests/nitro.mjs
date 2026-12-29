// Race nitro starts empty, is earned, is absent on entry-class and heavy cars, and no race needs it.
import assert from "node:assert/strict";
import { CARS } from "../src/course.js";
import { effectiveCar, hasNitro } from "../src/tuning.js";
import { Drive } from "../src/drive.js";
import { RACE_TRACKS, makeRaceCourse } from "../src/modes.js";
import { autoRace, raceDriver, DT } from "../src/autodrive.js";
import { RACE_REF } from "./refs.mjs";

const car = (id) => CARS.find((c) => c.id === id);
for (const id of ["volt", "serce", "kart", "van", "truck", "semi", "bus", "fire", "vinc", "forklift_pro", "heavy_hauler"]) assert.equal(hasNitro(car(id)), false, id);
for (const id of ["nova", "drift_s15", "wrc_rally", "gt", "fantom_apex"]) assert.equal(hasNitro(car(id)), true, id);

/** A race on an open road with no rivals in the way; `v` is pinned so only the inputs vary. */
function slide(id, keys, secs, v = 18) {
  const d = new Drive(makeRaceCourse("gece"), car(id));
  d.traffic.length = 0;
  d.countdown = 0;
  const start = { x: d.x, z: d.z, h: d.h };
  for (let t = 0; t < secs; t += DT) {
    Object.assign(d, start, { v });
    d.step(DT, keys);
  }
  return d;
}
assert.equal(new Drive(makeRaceCourse("gece"), car("gt")).nitro, 0, "starts empty");
assert.equal(slide("gt", { up: true }, 5).nitro, 0, "driving straight earns nothing");
assert.equal(slide("gt", { down: true }, 2).nitro, 0, "braking earns nothing");
const one = slide("gt", { up: true, left: true, brake: true }, 1).nitro;
assert.ok(one > 0.02 && one < 0.12, `one second of drift earns ${(one * 100).toFixed(0)}%`);
assert.ok(slide("gt", { up: true, left: true, brake: true }, 5).nitro < 0.6, "five seconds of drift is not a full tank");
assert.equal(slide("volt", { up: true, left: true, brake: true }, 5).nitro, 0, "no bottle, nothing to fill");
assert.equal(slide("volt", { up: true, nitroHold: true }, 1).nitroActive, false);

// Passing a rival pays once per rival and lap.
const d = new Drive(makeRaceCourse("gece"), car("gt"));
d.v = 20;
const rival = d.traffic[0];
rival.lapDist = 100;
for (const p of [90, 110, 90, 110]) d.rewardPasses(p);
assert.ok(Math.abs(d.nitro - 0.12) < 1e-9, `pass reward ${d.nitro}`);

// Winnable at the point it unlocks without ever pressing nitro, even if the gate car has it.
for (const t of RACE_TRACKS) {
  const [id, lv] = RACE_REF[t.id];
  const ref = effectiveCar(car(id), { engine: lv, brake: lv, tire: lv, tech: 0 });
  const run = autoRace(makeRaceCourse(t.id), ref, { nitro: false });
  assert.equal(run.result?.rank, 1, `${t.id} winnable without nitro (${id})`);
}
assert.ok(autoRace(makeRaceCourse("midye"), car("volt")).result.rank <= 3, "stock starter: podium on the first track");

// Earned, not given: over a whole clean race the tank builds up slowly.
for (const t of RACE_TRACKS.slice(1)) {
  const drive = new Drive(makeRaceCourse(t.id), effectiveCar(car(RACE_REF[t.id][0]), { engine: 1, brake: 1, tire: 1 }));
  let early = 0, peak = 0;
  for (let i = 0; i < 200 / DT && drive.status === "run"; i++) {
    drive.step(DT, raceDriver(drive, { nitro: false }));
    if (drive.time < 10) early = Math.max(early, drive.nitro);
    peak = Math.max(peak, drive.nitro);
  }
  assert.ok(early <= 0.3, `${t.id}: ${(early * 100).toFixed(0)}% after 10 s is too soon`);
  console.log(`  nitro ${t.id}: ${(early * 100).toFixed(0)}% after 10 s, ${(peak * 100).toFixed(0)}% by the flag (clean line, no drifting on purpose)`);
}
console.log("✓ nitro: empty at the start, earned by drifts and passes, absent on 25 cars, never needed to win");
assert.equal(CARS.filter((c) => !hasNitro(c)).length, 25);
