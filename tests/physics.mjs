import assert from "node:assert/strict";
import {
  CARS,
  courses,
  clamp,
  newSave,
  validateSave,
  unlocked,
  starCount,
} from "../src/course.js";
import { Drive } from "../src/drive.js";
const dt = 1 / 90;
function autopark(course, car) {
  let result = null,
    finishes = 0;
  const d = new Drive(course, car, (t, e) => {
    if (t === "finish") {
      result = e;
      finishes++;
    }
  });
  let idx = 0;
  for (let i = 0; i < 90 * 150 && d.status === "run"; i++) {
    while (
      idx + 1 < course.path.length &&
      Math.hypot(course.path[idx + 1].x - d.x, course.path[idx + 1].z - d.z) <
        Math.hypot(course.path[idx].x - d.x, course.path[idx].z - d.z)
    )
      idx++;
    const near = course.path[idx],
      ahead = course.at(Math.min(course.distance, near.d + 2.6)),
      reverse = course.reverse,
      heading = d.h + (reverse ? Math.PI : 0),
      dx = ahead.x - d.x,
      dz = ahead.z - d.z;
    let err = Math.atan2(dx, dz) - heading;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    const rem = course.distance - near.d,
      stop = rem < 0.65,
      angle = clamp(
        Math.atan(
          (2 * car.wheelbase * Math.sin(err)) / Math.max(1, Math.hypot(dx, dz)),
        ) * (reverse ? -1 : 1),
        -car.steer,
        car.steer,
      );
    const gas =
      Math.abs(d.v) < Math.min(3.05, Math.max(1.0, rem * 1.4)) && !stop;
    d.step(dt, {
      up: !reverse && gas,
      down: reverse && gas,
      left: angle > 0 && d.steering < angle,
      right: angle < 0 && d.steering > angle,
      brake: stop,
    });
  }
  assert.equal(
    d.status,
    "won",
    `${course.name} / ${car.name}: couldn't park (${d.x.toFixed(2)},${d.z.toFixed(2)}).`,
  );
  assert.equal(result.stars, 3);
  assert.equal(d.health, 5);
  assert.equal(result.reward, 145 + 12 * course.i);
  assert.ok(d.time > 1);
  assert.equal(finishes, 1);
  for (let i = 0; i < 100; i++) d.step(dt, { up: true });
  assert.equal(finishes, 1);
  console.log(
    `✓ ${car.name} · ${course.name}: ${d.time.toFixed(1)}s, ${result.stars} stars, ${result.reward} credits`,
  );
}
for (const c of courses) for (const car of CARS) autopark(c, car);
const co = courses[0],
  pp = CARS[0];
let result,
  hitCount = 0;
const wreck = new Drive(co, pp, (t, e) => {
  if (t === "hit") hitCount++;
  if (t === "finish") result = e;
});
for (let h = 0; h < 5; h++) {
  let ob = co.cones[8];
  wreck.x = ob.x;
  wreck.z = ob.z + pp.length / 2 + 0.6;
  wreck.h = Math.PI;
  wreck.v = 4;
  wreck.cooldown = 0;
  wreck.contacts.clear();
  for (let i = 0; i < 60 && wreck.health === 5 - h; i++)
    wreck.step(dt, { up: true });
}
assert.equal(hitCount, 5);
assert.equal(wreck.status, "lost");
assert.equal(result.reward, 15);
for (let health = 1; health <= 5; health++) {
  let r;
  let d = new Drive(co, pp, (t, e) => {
    if (t === "finish") r = e;
  });
  Object.assign(d, {
    x: co.goal.x,
    z: co.goal.z,
    h: co.goal.h + Math.PI,
    health,
    moved: true,
  });
  for (let j = 0; j < 120; j++) d.step(dt, { brake: true });
  assert.equal(d.status, "won");
  assert.equal(r.stars, health === 5 ? 3 : health >= 3 ? 2 : 1);
}
let partial = new Drive(co, pp);
Object.assign(partial, { x: co.goal.x + 1.52, z: co.goal.z, h: co.goal.h });
for (let i = 0; i < 150; i++) partial.step(dt, { brake: true });
assert.equal(partial.status, "run");
const reverse = new Drive(courses[6], pp);
Object.assign(reverse, {
  x: reverse.course.goal.x,
  z: reverse.course.goal.z,
  h: reverse.course.goal.h,
  lastDir: 1,
});
for (let j = 0; j < 150; j++) reverse.step(dt, { brake: true });
assert.equal(reverse.status, "run");
reverse.lastDir = -1;
for (let j = 0; j < 150; j++) reverse.step(dt, { brake: true });
assert.equal(reverse.status, "won");
let s = newSave();
assert.equal(unlocked(s), 0);
s.records[0] = { stars: 3, time: 8.9 };
s.coins = 145;
s.selected = 8;
s.car = "nova";
let v = validateSave(s);
assert.equal(unlocked(v), 1);
assert.equal(v.selected, 1);
assert.equal(v.car, "volt");
assert.equal(starCount(v), 3);
assert.equal(v.records[0].time, 8.9);
assert.equal(v.coins, 145);
v.coins = -8;
assert.equal(validateSave(v).coins, 0);
assert.deepEqual(validateSave(null), newSave());
console.log(
  "✓ Collision, failure reward, all star tiers, containment, reverse parking, single payout and save validation.",
);
