// The drag start: Space (keyboard), the shift pedal (touch) and gas all rev; the zone is learnable;
// what the gauge shows is exactly what the launch is judged on.
import assert from "node:assert/strict";
import { CARS } from "../src/course.js";
import { Drive } from "../src/drive.js";
import { DRAG_RACES, makeDragCourse, launchZone, inLaunchZone, REV_UP, REV_CALM } from "../src/drag.js";
import { DT } from "../src/autodrive.js";

const fresh = (id) => new Drive(makeDragCourse(id), CARS[0]);
const stage = (d, keys) => { while (d.countdown > 0) d.step(DT, keys(d)); };

/** A player who sees the needle 0.2 s late and only holds or releases one key. */
function human(key, lag = 0.2) {
  const seen = [];
  return (d) => {
    seen.push(d.drag.me.rev);
    const rev = seen[Math.max(0, seen.length - 1 - Math.round(lag / DT))];
    return { [key]: rev < 0.68 };
  };
}

for (const race of DRAG_RACES) {
  const [lo, hi] = launchZone(race);
  assert.ok(hi - lo >= 0.239, `${race.id}: zone ${(hi - lo).toFixed(2)} is too narrow`);
  assert.ok((hi - lo) / (REV_UP * REV_CALM) >= 0.79, `${race.id}: needle crosses the zone too fast`);
  // Space (keys.brake / keys.shift), touch shift pedal (keys.brake) and the gas pedal (keys.up).
  for (const key of ["brake", "shift", "up"]) {
    const d = fresh(race.id);
    let inside = 0, late = 0;
    const play = human(key);
    stage(d, (x) => {
      if (x.countdown < 1.5) { late++; inside += inLaunchZone(x.drag.me.rev, race); }
      return play(x);
    });
    assert.ok(inside / late > 0.99, `${race.id}/${key}: held the zone only ${((100 * inside) / late).toFixed(0)}% of the last 1.5 s`);
    assert.equal(d.drag.me.launch, "perfect", `${race.id}/${key}`);
  }
  // The verdict is the needle's last shown value against the drawn zone, at both edges and just outside.
  for (const [rev, verdict] of [[lo, "perfect"], [hi, "perfect"], [lo - 0.001, "bog"], [hi + 0.001, "spin"]]) {
    const d = fresh(race.id);
    d.countdown = DT / 2;
    d.drag.me.rev = d.drag.me.rpm = rev;
    d.step(DT, {});
    assert.equal(d.drag.me.launch, verdict, `${race.id} rev ${rev}`);
  }
}

// Holding Space through the green, or a balancing tap just after it, is not a gear change.
const d = fresh("isinma");
stage(d, () => ({ brake: true }));
for (let i = 0; i < 20; i++) d.step(DT, { brake: true });
for (let i = 0; i < 20; i++) d.step(DT, {});
d.step(DT, { brake: true });
assert.deepEqual([d.drag.me.gear, d.drag.me.bad], [0, 0]);
for (let i = 0; i < 90 * 1.2; i++) d.step(DT, {});
d.step(DT, { brake: true });
assert.equal(d.drag.me.gear, 1, "after the grace time a tap shifts");
console.log("✓ drag start: Space, pedals and gas rev; zone holdable on every race; gauge and verdict agree");

// Direction courses: the HUD verdict "ok" is exactly what the parking check accepts.
const { facingState } = await import("../src/facing.js");
const { courses } = await import("../src/course.js");
const strict = courses.filter((c) => c.goal.oneWay);
assert.equal(strict.length, 6);
for (let deg = -180; deg <= 180; deg++) {
  const h = strict[0].goal.h + (deg * Math.PI) / 180;
  assert.equal(facingState({ course: strict[0], h }).state === "ok", Math.cos(h - strict[0].goal.h) > 0.916);
}
assert.equal(facingState({ course: courses[0], h: 0 }), null);
console.log("✓ direction courses: HUD verdict matches the parking rule");
