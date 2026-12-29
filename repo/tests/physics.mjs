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
import {
  effectiveCar,
  defaultCarMod,
  makeTestTrack,
  generateDailyQuests,
} from "../src/tuning.js";
import {
  defaultEditorBlueprint,
  validateCustomBlueprint,
  buildCustomCourse,
} from "../src/editor.js";
import {
  SIM_MODES,
  RACE_TRACKS,
  makeRaceCourse,
  makeDragCourse,
  makeStuntCourse,
  makeCityCourse,
  makeDeliveryCourse,
} from "../src/modes.js";
import {
  ENGINE_PROFILES,
  resolveEngineProfile,
  createEngineState,
  computeEngineTelemetry,
} from "../src/engine_audio.js";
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
    const rem =
        course.distance - near.d < 1.5
          ? Math.hypot(course.goal.x - d.x, course.goal.z - d.z)
          : course.distance - near.d,
      stop =
        rem <
        Math.min(0.55, Math.max(0.12, (course.goal.length - car.length) * 0.32)),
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
for (const c of courses.slice(0, 10)) for (const car of CARS) autopark(c, car);

// Course catalog integrity (120 courses)
assert.equal(courses.length, 120, "Expected 120 total courses (68 base + 52 Dr. Driving / Dr. Parking arcade)");
assert.equal(
  new Set(courses.map((c) => c.name)).size,
  120,
  "All 120 course names must be unique",
);
for (const c of courses) {
  assert.ok(c.goal.width >= 3.55, `${c.name} goal width too narrow`);
  assert.ok(c.goal.length >= 6.8, `${c.name} goal length too short`);
  assert.ok(
    c.box.minX <= 0 && c.box.maxX >= 0 && c.box.minZ <= 0 && c.box.maxZ >= 0,
    `${c.name} start outside box`,
  );
  assert.ok(
    c.goal.x >= c.box.minX &&
      c.goal.x <= c.box.maxX &&
      c.goal.z >= c.box.minZ &&
      c.goal.z <= c.box.maxZ,
    `${c.name} goal outside box`,
  );
  for (const cp of c.coinPickups || []) {
    assert.ok(
      cp.x >= c.box.minX && cp.x <= c.box.maxX && cp.z >= c.box.minZ && cp.z <= c.box.maxZ,
      `${c.name} coin outside box`,
    );
  }
  for (const pc of c.parkedCars || []) {
    assert.ok(
      pc.x >= c.box.minX && pc.x <= c.box.maxX && pc.z >= c.box.minZ && pc.z <= c.box.maxZ,
      `${c.name} parked car outside box`,
    );
  }
  for (const el of c.elevators || []) {
    assert.ok(
      el.x >= c.box.minX && el.x <= c.box.maxX && el.z >= c.box.minZ && el.z <= c.box.maxZ,
      `${c.name} elevator outside box`,
    );
  }
  for (const rp of c.ramps || []) {
    assert.ok(
      rp.x >= c.box.minX && rp.x <= c.box.maxX && rp.z >= c.box.minZ && rp.z <= c.box.maxZ,
      `${c.name} ramp outside box`,
    );
  }
  for (const dk of c.decks || []) {
    assert.ok(
      dk.minX >= c.box.minX - 0.5 && dk.maxX <= c.box.maxX + 0.5 && dk.minZ >= c.box.minZ - 0.5 && dk.maxZ <= c.box.maxZ + 0.5,
      `${c.name} deck outside box`,
    );
  }
  for (const bt of c.buttons || []) {
    assert.ok(
      bt.x >= c.box.minX && bt.x <= c.box.maxX && bt.z >= c.box.minZ && bt.z <= c.box.maxZ,
      `${c.name} button outside box`,
    );
  }
  const spawnCheck = new Drive(c, CARS[0]);
  for (let k = 0; k < 5; k++) spawnCheck.step(dt, {});
  assert.equal(spawnCheck.status, "run", `${c.name} failed immediately at spawn`);
  assert.equal(spawnCheck.health, spawnCheck.maxHealth, `${c.name} collided immediately at spawn`);
}

// Helper to resolve any named course cleanly regardless of interleaved ordering
const byName = (nm) => {
  const found = courses.find((c) => c.name === nm);
  assert.ok(found, `Missing expected course: ${nm}`);
  return found;
};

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
assert.equal(s.records.length, 120);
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

// Legacy 10-record and 68-record save migration & freeplay mode
const legacySave = {
  version: 1,
  coins: 900,
  owned: ["volt"],
  car: "volt",
  selected: 9,
  records: Array.from({ length: 10 }, (_, idx) => ({
    stars: 3,
    time: 10 + idx,
  })),
  attempts: 20,
  parks: 10,
};
const migrated = validateSave(legacySave);
assert.equal(migrated.records.length, 120);
assert.equal(unlocked(migrated), 10);
assert.equal(migrated.freeplay, false);
const mid68Save = validateSave({
  ...legacySave,
  selected: 67,
  records: Array.from({ length: 68 }, (_, idx) => ({ stars: 2, time: 15 + idx })),
});
assert.equal(mid68Save.records.length, 120);
assert.equal(unlocked(mid68Save), 68);
assert.equal(mid68Save.selected, 67);
const fpSave = validateSave({ ...newSave(), freeplay: true, selected: 119 });
assert.equal(unlocked(fpSave), 119);
assert.equal(fpSave.selected, 119);

let sv = validateSave({
  ...newSave(),
  coins: 500,
  owned: ["volt", "togg_t10x", "togg_t10f", "semi", "forklift", "unknown_car"],
  car: "togg_t10x",
});
assert.deepEqual(sv.owned, ["volt", "togg_t10x", "togg_t10f", "semi", "forklift"]);
assert.equal(sv.car, "togg_t10x");

assert.equal(CARS.length, 54, "Expected 54 total vehicles in CARS");
assert.equal(new Set(CARS.map((c) => c.id)).size, 54, "Vehicle IDs must be unique");
assert.equal(new Set(CARS.map((c) => c.name)).size, 54, "Vehicle names must be unique");
for (const reqId of [
  "volt",
  "nova",
  "forklift",
  "tow",
  "semi",
  "truck",
  "tractor",
  "togg_t10f",
  "togg_t10x",
  "gt",
  "roadster",
  "muscle",
  "kart",
  "buggy",
  "taxi",
  "van",
  "pickup",
  "police",
  "ambulance",
  "fire",
  "bus",
  "limo",
]) {
  assert.ok(CARS.some((c) => c.id === reqId), `Missing expected vehicle id: ${reqId}`);
}
assert.equal(CARS.find((c) => c.id === "forklift").rearSteer, true);

// --- Extra Mechanics Tests (Interleaved Career Courses 11..68) ---

// 1. Gate & Button (İlk Şalter)
{
  const gateCourse = byName("İlk Şalter");
  const d = new Drive(gateCourse, pp);
  // Driving straight into closed gate causes collision
  for (let i = 0; i < 400 && d.health === 5; i++) d.step(dt, { up: true });
  assert.ok(d.health < 5, "Closed gate should block and damage car on impact");

  // Trigger button opens gate cleanly
  const d2 = new Drive(gateCourse, pp);
  const btn = gateCourse.buttons[0];
  d2.x = btn.x;
  d2.z = btn.z;
  d2.step(dt, {});
  assert.equal(d2.buttons[0].pressed, true);
  assert.equal(d2.gates[0].active, true);
  for (let i = 0; i < 60; i++) d2.step(dt, {});
  assert.ok(d2.gates[0].open > 0.9, "Gate should animate open after button press");
}

// 2. Timed Gate Reset (Zamanlı Bariyer) & Hold Button (Bekçi Kulübesi)
{
  const timedC = byName("Zamanlı Bariyer");
  const timed = new Drive(timedC, pp);
  timed.x = timedC.buttons[0].x;
  timed.z = timedC.buttons[0].z;
  timed.step(dt, {});
  assert.equal(timed.gates[0].active, true);
  // Move off button and advance past 18s
  timed.x = 0;
  timed.z = 0;
  for (let i = 0; i < 90 * 19; i++) timed.step(dt, {});
  assert.equal(timed.gates[0].active, false, "Timed gate should close after timer expires");

  const holdC = byName("Bekçi Kulübesi");
  const holdDrive = new Drive(holdC, pp);
  holdDrive.x = holdC.buttons[0].x;
  holdDrive.z = holdC.buttons[0].z;
  holdDrive.step(dt, {});
  assert.equal(holdDrive.buttons[0].pressed, false, "Hold button requires stopping briefly");
  for (let i = 0; i < 90 * 1.1; i++) holdDrive.step(dt, {});
  assert.equal(holdDrive.buttons[0].pressed, true, "Hold button activates after ~0.9s");
}

// 3. Elevators & Rotating Elevator
{
  const elDrive = new Drive(byName("Dönerli Asansör"), pp); // -90 deg
  const el = elDrive.elevators[0];
  elDrive.x = el.x;
  elDrive.z = el.z;
  elDrive.v = 0;
  for (let i = 0; i < 90 * 2.5; i++) elDrive.step(dt, {});
  assert.equal(el.state, "done");
  assert.ok(Math.abs(elDrive.y - 3.2) < 0.05, "Car should lift to 3.2m");
  assert.ok(
    Math.abs(Math.sin(elDrive.h - Math.PI / 2)) < 0.05,
    "Rotating elevator should rotate car heading -90deg (to +X = PI/2)",
  );
  // Drive straight forward onto upper deck & goal with controlled speed
  for (let i = 0; i < 90 * 10 && elDrive.status === "run"; i++) {
    const rem = elDrive.course.goal.x - elDrive.x;
    const stop = rem < 0.35;
    const gas = !stop && Math.abs(elDrive.v) < Math.min(4.0, Math.max(0.9, rem * 1.4));
    elDrive.step(dt, { up: gas, brake: stop });
  }
  assert.equal(elDrive.status, "won", "Should park cleanly after rotating elevator");

  // Descending elevator
  const desc = new Drive(byName("İniş Asansörü"), pp);
  assert.equal(desc.y, 3.2);
  desc.x = desc.elevators[0].x;
  desc.z = desc.elevators[0].z;
  for (let i = 0; i < 90 * 2.5; i++) desc.step(dt, {});
  assert.ok(Math.abs(desc.y) < 0.05, "Descending elevator should lower car to 0m");
}

// 4. Traffic AI (İlk Kavşak)
{
  const tr = new Drive(byName("İlk Kavşak"), pp);
  const x0 = tr.traffic[0].x;
  for (let i = 0; i < 45; i++) tr.step(dt, {});
  assert.notEqual(tr.traffic[0].x, x0, "AI traffic vehicle must move over time");

  // Place player in front of AI path to verify collision
  tr.x = tr.traffic[0].x;
  tr.z = tr.traffic[0].z;
  tr.v = 3.0;
  tr.step(dt, { up: true });
  assert.ok(tr.health < 5, "Hitting traffic vehicle must reduce health");
}

// 5. Ramp Climb & Bridge Gap Jump (İlk Uçuş & Köprü Boşluğu)
{
  const rampDrive = new Drive(byName("İlk Uçuş"), pp);
  for (let i = 0; i < 90 * 14 && rampDrive.status === "run"; i++) {
    const rem = rampDrive.z - rampDrive.course.goal.z;
    const stop = rem < 0.35;
    const gas = !stop && Math.abs(rampDrive.v) < Math.min(6.0, Math.max(0.9, rem * 1.4));
    rampDrive.step(dt, { up: gas, brake: stop });
  }
  assert.equal(rampDrive.status, "won", "Should drive up ramp onto upper deck and park");
  assert.ok(Math.abs(rampDrive.y - 2.0) < 0.05);

  const gapDrive = new Drive(byName("Köprü Boşluğu"), CARS.find((c) => c.id === "gt"));
  assert.equal(gapDrive.y, 1.6);
  let sawAirborne = false;
  for (let i = 0; i < 90 * 12 && gapDrive.status === "run"; i++) {
    if (gapDrive.airborne) sawAirborne = true;
    const rem = gapDrive.z - gapDrive.course.goal.z;
    const stop = rem < 0.35;
    const gas = !stop && Math.abs(gapDrive.v) < Math.min(7.5, Math.max(0.9, rem * 1.4));
    gapDrive.step(dt, { up: gas, brake: stop });
  }
  assert.equal(sawAirborne, true, "Bridge gap jump should launch car airborne");
  assert.equal(gapDrive.status, "won", "Should clear bridge gap and park on far deck");
}

// 6. Roof Watermelon Cargo Basket (Pazar Yolu, Kasisli Sokak, Hasat Finali)
{
  const pazar = byName("Pazar Yolu");
  const cargoDrive = new Drive(pazar, pp);
  assert.equal(cargoDrive.cargo.count, 15);
  assert.equal(cargoDrive.cargo.kept, 15);
  assert.equal(cargoDrive.cargo.loaded, true);

  // Sharp turn + hard braking / bumps spills watermelons
  let lostReason = null;
  const spillDrive = new Drive(byName("Kasisli Sokak"), CARS.find((c) => c.id === "gt"), (t, e) => {
    if (t === "finish") lostReason = e.reason;
  });
  // Floor it over all 3 speed bumps
  for (let i = 0; i < 90 * 10 && spillDrive.status === "run"; i++) {
    spillDrive.step(dt, { up: true, left: i % 40 < 20, right: i % 40 >= 20 });
  }
  assert.ok(spillDrive.cargo.kept < 15, "Reckless driving over bumps must spill watermelons");

  // Exceeding loss threshold ends level with cargo reason
  const failCargo = new Drive(pazar, pp, (t, e) => {
    if (t === "finish") lostReason = e.reason;
  });
  failCargo.cargo.kept = failCargo.cargo.minKeep - 1;
  failCargo.step(dt, {});
  assert.equal(failCargo.status, "lost");
  assert.equal(lostReason, "cargo");

  // Pickup startsEmpty (Hasat Finali)
  const pickupDrive = new Drive(byName("Hasat Finali"), pp);
  assert.equal(pickupDrive.cargo.loaded, false);
  assert.equal(pickupDrive.goalActive, false);
  pickupDrive.x = pickupDrive.cargo.pickup.x;
  pickupDrive.z = pickupDrive.cargo.pickup.z;
  pickupDrive.step(dt, {});
  assert.equal(pickupDrive.cargo.loaded, true);
  assert.equal(pickupDrive.cargo.kept, 15);
  assert.equal(pickupDrive.goalActive, true);
}

// 7. Falling Balloons in Plaza (İlk Meydan Avı & Balon & Bariyer)
{
  const bDrive = new Drive(byName("İlk Meydan Avı"), pp);
  assert.equal(bDrive.goalActive, false, "Balloon course goal starts passive");
  assert.ok(bDrive.balloons.items.length > 0, "Should spawn initial balloons");
  // Move directly to park spot prematurely: must NOT win
  Object.assign(bDrive, {
    x: bDrive.course.goal.x,
    z: bDrive.course.goal.z,
    h: bDrive.course.goal.h,
    moved: true,
  });
  for (let i = 0; i < 140; i++) bDrive.step(dt, { brake: true });
  assert.equal(bDrive.status, "run", "Cannot win before catching target balloons");

  // Catch 4 balloons (including automatic gate trigger on Balon & Bariyer)
  // AND assert every spawned/respawned balloon stays strictly in front of closed gate!
  const bgDrive = new Drive(byName("Balon & Bariyer"), pp);
  const g1z = Math.max(bgDrive.gates[0].z1, bgDrive.gates[0].z2);
  for (let k = 0; k < 4; k++) {
    assert.ok(bgDrive.balloons.items.length > 0, `Balloon ${k + 1} must spawn`);
    for (const it of bgDrive.balloons.items) {
      assert.ok(
        it.z > g1z + 1.5,
        `Balloon ${it.id} at z=${it.z.toFixed(2)} must stay reachable in front of closed gate (z=${g1z})`,
      );
    }
    const it = bgDrive.balloons.items[0];
    it.y = 1.5;
    bgDrive.x = it.x;
    bgDrive.z = it.z;
    bgDrive.step(dt, {});
  }
  assert.equal(bgDrive.balloons.collected, 4);
  assert.equal(bgDrive.goalActive, true);
  assert.equal(bgDrive.gates[0].active, true, "Collecting target balloons opens linked gate");

  // Sweep EVERY course combining balloons & gates: zero balloons behind closed gates
  for (const c of courses) {
    if (!c.balloons || !c.gates?.length) continue;
    const d = new Drive(c, pp);
    const closedZ = Math.max(...d.gates.map((gt) => Math.max(gt.z1, gt.z2)));
    for (let k = 0; k < d.balloons.target; k++) {
      assert.ok(d.balloons.items.length > 0, `${c.name}: balloon ${k + 1} missing`);
      for (const it of d.balloons.items) {
        assert.ok(
          it.z > closedZ + 1.4,
          `${c.name}: balloon z=${it.z.toFixed(2)} spawned behind closed gate z=${closedZ}`,
        );
      }
      const it = d.balloons.items[0];
      it.y = 1.5;
      d.x = it.x;
      d.z = it.z;
      d.step(dt, {});
    }
  }
}

// 8. Special Zones: Wash, Charge, Conveyor, Ferry+Water, Turntable, Barrels, Photo, Ice
{
  const washC = byName("Oto Yıkama Tüneli");
  const wash = new Drive(washC, pp);
  assert.equal(wash.goalActive, false);
  wash.x = washC.washZone.x;
  wash.z = washC.washZone.z;
  wash.step(dt, {});
  assert.equal(wash.washed, true);
  assert.equal(wash.goalActive, true);

  const chargeC = byName("Şarj & Yakıt Durağı");
  const charge = new Drive(chargeC, pp);
  assert.equal(charge.goalActive, false);
  charge.x = chargeC.chargeZone.x;
  charge.z = chargeC.chargeZone.z;
  for (let i = 0; i < 90 * 2.1; i++) charge.step(dt, {});
  assert.equal(charge.chargeDone, true);
  assert.equal(charge.goalActive, true);

  const convC = byName("Yürüyen Bant Köprüsü");
  const conv = new Drive(convC, pp);
  conv.x = convC.conveyors[0].x;
  conv.z = convC.conveyors[0].z;
  const cx0 = conv.x;
  conv.step(dt, {});
  assert.ok(conv.x > cx0, "Conveyor should push car laterally");

  const ferry = new Drive(byName("Hareketli Feribot"), pp);
  ferry.x = 8;
  ferry.z = -15;
  ferry.y = -0.5;
  ferry.step(dt, {});
  assert.equal(ferry.health, 4, "Falling into water costs 1 health and respawns safely");
  assert.equal(ferry.z, 0, "Car respawns at safe anchor");

  const ttC = byName("Döner Zemin");
  const tt = new Drive(ttC, pp);
  tt.x = ttC.turntables[0].x;
  tt.z = ttC.turntables[0].z;
  const h0 = tt.h;
  tt.step(dt, {});
  assert.notEqual(tt.h, h0, "Turntable rotates car heading");

  const brC = byName("Mıknatıslı Temizlik");
  const br = new Drive(brC, pp);
  for (const b of brC.barrels) {
    br.x = b.x;
    br.z = b.z;
    br.v = 3;
    br.step(dt, {});
  }
  assert.equal(br.health, 5, "Collecting barrels must never damage the car");
  assert.equal(br.goalActive, true);

  const phC = byName("Fotoğraf Çekimi");
  const ph = new Drive(phC, pp);
  for (const pz of phC.photoZones) {
    ph.x = pz.x;
    ph.z = pz.z;
    for (let i = 0; i < 90; i++) ph.step(dt, {});
  }
  assert.equal(ph.goalActive, true);

  const ice = new Drive(byName("Buz Pistinde Kayma"), pp);
  assert.equal(ice.objectiveText(), "BUZ PİSTİ: DİKKAT");
}

// 9. Unified 3D Physics: 4-Wheel Ramp Posture, Solid Deck Walls, Traffic 3s Stop/Resume & 3D Cargo
{
  const ilkUcus = byName("İlk Uçuş");
  const rampP = new Drive(ilkUcus, CARS.find((c) => c.id === "gt"));
  rampP.z = -14.5;
  rampP.y = 1.0;
  for (let i = 0; i < 20; i++) rampP.step(dt, {});
  assert.ok(rampP.slopePitch < -0.15, `Climbing -Z ramp must have negative slopePitch (nose up), got ${rampP.slopePitch}`);

  rampP.z = -17.4;
  rampP.y = 1.85;
  for (let i = 0; i < 20; i++) rampP.step(dt, {});
  const fb = rampP.worldPoint(0, rampP.car.length * 0.48);
  const frontOverhangY = rampP.y - Math.sin(rampP.slopePitch) * (rampP.car.length * 0.48);
  assert.ok(
    frontOverhangY >= 1.98,
    `Front bumper at (${fb.z.toFixed(2)}) must clear 2.0m deck (got ${frontOverhangY.toFixed(3)})`,
  );

  // Ground-level car drives cleanly underneath high 3.2m deck on "Geri Çıkışlı Asansör" with no invisible wall or false sensor hit
  const geriC = byName("Geri Çıkışlı Asansör");
  const underDeck = new Drive(geriC, CARS.find((c) => c.id === "togg_t10x") || pp);
  for (let i = 0; i < 90 * 4.5 && underDeck.z > -15.5; i++) {
    underDeck.step(dt, { up: true });
  }
  assert.ok(underDeck.z < -12.8, `Must drive straight under 3.2m deck toward elevator without invisible wall (z=${underDeck.z.toFixed(2)})`);
  assert.equal(underDeck.health, 5, "Driving under 3.2m deck on open road must take zero damage");

  // Ground-level car collides with actual rendered deck corner pillar (at dk.minX + 0.4, dk.maxZ - 0.4)
  const dk0 = ilkUcus.decks[0];
  const pillarDrive = new Drive(ilkUcus, pp);
  pillarDrive.x = dk0.minX - 1.6;
  pillarDrive.z = dk0.maxZ - 0.4;
  pillarDrive.y = 0;
  pillarDrive.h = Math.PI / 2;
  pillarDrive.v = 4.5;
  for (let i = 0; i < 60; i++) pillarDrive.step(dt, { up: true });
  assert.ok(pillarDrive.x < dk0.minX + 0.4, "Ground-level car must collide with rendered deck corner pillar");

  // Tall semi (2.75m roof) cannot clear low 2.0m deck slab underside, whereas regular car (1.5m) can
  const semiCar = CARS.find((c) => c.model === "semi") || pp;
  const lowSlabHit = new Drive(ilkUcus, semiCar);
  lowSlabHit.x = dk0.minX - 2.2;
  lowSlabHit.z = -24;
  lowSlabHit.y = 0;
  lowSlabHit.h = Math.PI / 2;
  lowSlabHit.v = 4.5;
  for (let i = 0; i < 60; i++) lowSlabHit.step(dt, { up: true });
  assert.ok(lowSlabHit.x < dk0.minX, "Tall semi truck (2.75m) must collide with low 2.0m concrete deck slab");

  const tDrive = new Drive(byName("İlk Kavşak"), pp);
  const car0 = tDrive.traffic[0];
  assert.equal(car0.v, 0, "Traffic starts at 0 speed and accelerates smoothly");
  for (let i = 0; i < 60; i++) tDrive.step(dt, {});
  assert.ok(car0.v > 1.5, "Traffic accelerates smoothly up toward cruise speed");

  tDrive.x = car0.x + Math.sin(car0.h) * 2.2;
  tDrive.z = car0.z + Math.cos(car0.h) * 2.2;
  tDrive.v = 0;
  for (let i = 0; i < 90 * 2 && car0.blockedTimer <= 0; i++) tDrive.step(dt, {});
  assert.ok(car0.blockedTimer > 2.5, "Traffic car must stop and start ~3s wait timer upon hitting player");
  assert.equal(car0.v, 0, "Traffic car must stop immediately on impact");
  assert.ok(tDrive.health < 5, "Traffic hitting stationary player must push/damage player without passing through");

  for (let i = 0; i < 90 * 1.5; i++) tDrive.step(dt, {});
  assert.equal(car0.v, 0, "Traffic car remains stopped while waiting out 3s timer");

  tDrive.x = 0;
  tDrive.z = 0;
  for (let i = 0; i < 90 * 2.2; i++) tDrive.step(dt, {});
  assert.ok(car0.blockedTimer === 0 && car0.v > 1.0, "Traffic car resumes driving smoothly after 3s once lane clears");

  const gentleCargo = new Drive(byName("Pazar Yolu"), pp);
  for (let i = 0; i < 90 * 1.5; i++) gentleCargo.step(dt, { up: true });
  assert.equal(gentleCargo.cargo.kept, 15, "Gentle straight acceleration keeps all 15 watermelons in basket");
  assert.ok(
    gentleCargo.cargo.items.some((it) => Math.abs(it.lz - it.oz) > 0.005),
    "Watermelons physically shift rearward inside basket under acceleration",
  );
}

// 10. Tiered Car Progression, Tire Slip/Drift/Skid/Smoke, Creep Gear, Lights & 360 Sensors
{
  const volt = CARS.find((c) => c.id === "volt"); // Tier 1
  const nova = CARS.find((c) => c.id === "nova"); // Tier 2
  const semi = CARS.find((c) => c.id === "semi"); // Tier 3
  const apex = CARS.find((c) => c.id === "fantom_apex"); // Tier 4

  assert.equal(volt.tier, 1);
  assert.equal(volt.abs, false);
  assert.equal(volt.lights, 0);
  assert.equal(volt.sensors, "none");
  assert.equal(volt.creepGear, false);

  assert.equal(nova.tier, 2);
  assert.equal(nova.lights, 1);
  assert.equal(nova.sensors, "rear");
  assert.equal(nova.creepGear, false);

  assert.equal(semi.tier, 3);
  assert.equal(semi.lights, 2);
  assert.equal(semi.sensors, "front_rear");
  assert.equal(semi.creepGear, true);

  assert.equal(apex.tier, 4);
  assert.equal(apex.abs, true);
  assert.equal(apex.lights, 3);
  assert.equal(apex.sensors, "360");
  assert.equal(apex.creepGear, true);
  assert.ok(apex.brake > volt.brake && apex.grip > volt.grip && apex.reverse > volt.reverse);

  // Non-ABS Tier 1 wheel lockup & slide vs ABS Tier 4 crisp stop
  const dLock = new Drive(courses[0], volt);
  dLock.v = 9.0;
  let sawLock = false,
    sawBrakeSkid = false;
  for (let i = 0; i < 45; i++) {
    dLock.step(dt, { down: true, brake: true });
    if (dLock.wheelsLocked) sawLock = true;
    if (dLock.wheelPhysics.some((w) => w.skid > 0.35 && w.smoke > 0.25)) sawBrakeSkid = true;
  }
  const dAbs = new Drive(courses[0], apex);
  dAbs.v = 9.0;
  let absLocked = false;
  for (let i = 0; i < 45; i++) {
    dAbs.step(dt, { down: true, brake: true });
    if (dAbs.wheelsLocked) absLocked = true;
  }
  assert.equal(sawLock, true, "Non-ABS Tier 1 car locks wheels under hard braking");
  assert.equal(sawBrakeSkid, true, "Locked braking emits skid and tire smoke telemetry");
  assert.equal(absLocked, false, "ABS Tier 4 car avoids wheel lockup under braking");
  assert.ok(Math.abs(dAbs.v) < Math.abs(dLock.v), "Tier 4 ABS decelerates faster than Tier 1 locked tires");

  // Controlled Handbrake Drift generates slipAngle, driftIntensity & rear skid/smoke
  const driftDrive = new Drive(courses[40], CARS.find((c) => c.id === "drift_s15"));
  for (let i = 0; i < 90 * 1.4; i++) driftDrive.step(dt, { up: true });
  let maxDrift = 0,
    maxSqueal = 0;
  for (let i = 0; i < 45; i++) {
    driftDrive.step(dt, { up: true, left: true, brake: i < 20 });
    maxDrift = Math.max(maxDrift, driftDrive.driftIntensity);
    maxSqueal = Math.max(maxSqueal, driftDrive.tireSqueal);
  }
  assert.ok(maxDrift > 0.35, `Handbrake cornering induces drift (got ${maxDrift.toFixed(2)})`);
  assert.ok(maxSqueal > 0.3, `Drift produces tire squeal intensity (got ${maxSqueal.toFixed(2)})`);

  // Precision Creep Gear
  const noCreep = new Drive(courses[0], volt);
  assert.equal(noCreep.toggleCreep(), false, "Tier 1 Volt cannot enable Creep Gear");
  const withCreep = new Drive(courses[0], apex);
  assert.equal(withCreep.toggleCreep(), true, "Tier 4 car activates Creep Gear");
  for (let i = 0; i < 90 * 3; i++) withCreep.step(dt, { up: true });
  assert.ok(withCreep.v <= 2.55, `Creep Gear caps forward speed around 2.5 m/s (got ${withCreep.v.toFixed(2)})`);

  // Directional Parking Sensors (none vs rear vs front_rear vs 360)
  const plazaWalls = courses[40]; // surrounded by walls
  const sNone = new Drive(plazaWalls, volt);
  sNone.x = plazaWalls.box.maxX - (volt.length * 0.5 + 0.9);
  sNone.z = 0;
  sNone.h = Math.PI / 2;
  sNone.step(dt, {});
  assert.equal(sNone.sensorData, null, "Tier 1 has no parking sensors");

  const sRear = new Drive(plazaWalls, nova);
  sRear.x = plazaWalls.box.maxX - (nova.length * 0.5 + 0.9);
  sRear.z = 0;
  sRear.h = -Math.PI / 2; // facing -X, rear faces +X wall (maxX)
  sRear.step(dt, {});
  assert.ok(sRear.sensorData.rear !== null && sRear.sensorData.rear < 1.5, "Tier 2 detects rear obstacle");
  assert.equal(sRear.sensorData.front, null, "Tier 2 does not sense front");

  const sFR = new Drive(plazaWalls, semi);
  sFR.x = plazaWalls.box.maxX - (semi.length * 0.5 + 0.9);
  sFR.z = 0;
  sFR.h = Math.PI / 2; // nose faces +X wall (maxX)
  sFR.step(dt, {});
  assert.ok(sFR.sensorData.front !== null && sFR.sensorData.front < 1.5, "Tier 3 detects front obstacle");
  assert.equal(sFR.sensorData.left, null, "Tier 3 does not have side sensors");

  const s360 = new Drive(plazaWalls, apex);
  s360.x = plazaWalls.box.maxX - (apex.width * 0.5 + 0.9);
  s360.z = plazaWalls.box.maxZ - (apex.length * 0.5 + 0.9);
  s360.h = 0; // front toward +Z wall (maxZ), left (+X) toward +X wall (maxX)
  s360.step(dt, {});
  assert.ok(
    s360.sensorData.front !== null && s360.sensorData.left !== null,
    "Tier 4 360° sensor detects both front and side walls",
  );
}

// 11. Tuning, Weather/Rain, Manual P/R/N/D, Horn Yield, Articulated Trailers, Valet/Repair, Test Track, Track Editor & Ghost
{
  // A) Garage upgrades & visual customization
  const volt = CARS.find((c) => c.id === "volt");
  const base = effectiveCar(volt, defaultCarMod());
  const modded = effectiveCar(volt, {
    engine: 2,
    brake: 1,
    tire: 2,
    tech: 3,
    paint: "#d9343a",
    rim: "black",
    spoiler: true,
  });
  assert.ok(modded.top > base.top && modded.accel > base.accel, "Engine upgrade boosts speed and acceleration");
  assert.equal(modded.abs, true, "Brake Lv1 unlocks ABS");
  assert.ok(modded.grip > base.grip, "Tire upgrade boosts grip");
  assert.equal(modded.lights, 3, "Tech Lv3 upgrades headlights to Matrix LED");
  assert.equal(modded.sensors, "360", "Tech Lv3 upgrades sensors to 360");
  assert.equal(modded.creepGear, true, "Tech Lv3 unlocks Creep Gear");
  assert.equal(modded.color, "#d9343a");
  assert.equal(modded.spoiler, true);
  assert.equal(modded.rimHex, "#1e2224");

  // B) Free Test Track & Custom Track Editor
  const ttRain = makeTestTrack("rain");
  assert.equal(ttRain.isTestTrack, true);
  assert.equal(ttRain.weather, "rain");
  const ttDrive = new Drive(ttRain, volt);
  ttDrive.health = 1;
  ttDrive.v = 6;
  const wall = ttRain.box.maxZ;
  ttDrive.z = wall - 1.2;
  ttDrive.h = 0;
  for (let i = 0; i < 60; i++) ttDrive.step(dt, { up: true });
  assert.equal(ttDrive.status, "run", "Test track never ends in failure on 0 health");
  assert.equal(ttDrive.health, 1, "Test track clamps health safely at 1 without failing");

  const bp = defaultEditorBlueprint();
  bp.name = "Deneme Pist";
  bp.cones.push({ x: 3, z: -5 });
  bp.pairs.push({ bx: -4, bz: -6, gx: 0, gz: -9, gh: 0 });
  const validBp = validateCustomBlueprint(bp);
  const customCourse = buildCustomCourse(validBp, 99);
  assert.equal(customCourse.isCustom, true);
  assert.equal(customCourse.cones.length, 5);
  assert.equal(customCourse.gates.length, 1);
  assert.equal(customCourse.buttons.length, 1);

  // C) Rain weather slows braking compared to clear weather
  const gt = CARS.find((c) => c.id === "gt");
  const clearD = new Drive(courses[0], gt);
  const rainD = new Drive(byName("Gece Fırtına Finali"), gt); // night_rain
  clearD.h = Math.PI;
  clearD.vx = 0;
  clearD.vz = -12;
  rainD.h = Math.PI;
  rainD.vx = 0;
  rainD.vz = -12;
  for (let i = 0; i < 20; i++) {
    clearD.step(dt, { brake: true });
    rainD.step(dt, { brake: true });
  }
  assert.ok(
    rainD.v > clearD.v && rainD.v > 0,
    `Wet asphalt stops slower than dry asphalt (rain=${rainD.v.toFixed(2)}, clear=${clearD.v.toFixed(2)})`,
  );

  // D) Manual P/R/N/D Gear Selector
  const sim = new Drive(courses[0], volt, null, { simGear: true });
  assert.equal(sim.gearSelect, "D");
  sim.setGear("P");
  for (let i = 0; i < 30; i++) sim.step(dt, { up: true });
  assert.equal(sim.v, 0, "Park gear (P) prevents acceleration");
  sim.setGear("R");
  for (let i = 0; i < 30; i++) sim.step(dt, { down: true });
  assert.equal(sim.v, 0, "Reverse gear (R) treats S/down as foot brake rather than throttle");
  for (let i = 0; i < 40; i++) sim.step(dt, { up: true });
  assert.ok(sim.v < -0.5, "Reverse gear (R) reverses when throttle (W/up) is pressed");

  // E) Horn Yields Nearby AI Traffic
  const tc = new Drive(byName("İlk Kavşak"), volt);
  const tr0 = tc.traffic[0];
  tc.x = tr0.x - 4;
  tc.z = tr0.z;
  for (let i = 0; i < 30; i++) tc.step(dt, {});
  const yCount = tc.honk();
  assert.ok(yCount >= 1, "Honk yields nearby AI traffic vehicle");
  assert.ok(tr0.yieldTimer > 1.0);
  tc.step(dt, {});
  assert.equal(tc.health, 5, "Honk yielding causes no damage");

  // F) Articulated Trailer Physics & Dual Car+Trailer Goal Check (Römork İlk Çekim)
  const tCourse = byName("Römork İlk Çekim");
  const towCar = CARS.find((c) => c.id === "pickup");
  const trDrive = new Drive(tCourse, towCar);
  assert.ok(trDrive.trailer !== null, "Trailer course initializes articulated trailer");
  for (let i = 0; i < 90 * 2.5; i++) trDrive.step(dt, { up: true, left: i > 90 });
  assert.ok(trDrive.trailer.z !== trDrive.z && trDrive.trailer.h !== 0, "Trailer articulates smoothly around hitch");
  Object.assign(trDrive, {
    x: tCourse.goal.x,
    z: tCourse.goal.z,
    h: tCourse.goal.h,
    v: 0,
    vx: 0,
    vz: 0,
    moved: true,
  });
  trDrive.trailer.h = tCourse.goal.h + 1.1;
  for (let i = 0; i < 120; i++) trDrive.step(dt, { brake: true });
  assert.equal(trDrive.status, "run", "Cannot win trailer course if trailer is outside goal");
  trDrive.x = tCourse.goal.x;
  trDrive.z = tCourse.goal.z - 2.7;
  trDrive.h = tCourse.goal.h;
  trDrive.v = 0;
  trDrive.vx = 0;
  trDrive.vz = 0;
  trDrive.trailer.h = tCourse.goal.h;
  for (let i = 0; i < 120; i++) trDrive.step(dt, { brake: true });
  assert.equal(trDrive.status, "won", "Wins when both tow vehicle and trailer are parked cleanly");

  // G) Valet Multi-Checkpoints & Repair Station (Vale & Servis Hattı)
  const vCourse = byName("Vale & Servis Hattı");
  const vd = new Drive(vCourse, volt);
  assert.equal(vd.goalActive, false, "Valet course goal stays passive until valet checkpoints complete");
  for (const vp of vd.valetPoints) {
    vd.x = vp.x;
    vd.z = vp.z;
    for (let i = 0; i < 90 * 1.4; i++) vd.step(dt, {});
    assert.equal(vp.done, true, `Valet checkpoint ${vp.label} completes`);
  }
  assert.equal(vd.goalActive, false, "Goal remains passive until washZone is also visited");
  vd.x = vCourse.washZone.x;
  vd.z = vCourse.washZone.z;
  vd.step(dt, {});
  assert.equal(vd.washed, true, "Car wash completes on washZone");
  assert.equal(vd.goalActive, true, "Final parking goal activates after all valet checkpoints and car wash");
  vd.health = 2;
  vd.x = vCourse.repairZone.x;
  vd.z = vCourse.repairZone.z;
  vd.v = 0;
  vd.vx = 0;
  vd.vz = 0;
  for (let i = 0; i < 90 * 1.2; i++) vd.step(dt, {});
  assert.equal(vd.health, 5, "Repair station restores vehicle health to 5/5");
  assert.equal(vd.repaired, true);

  // H) Ghost Sample Recording & Save Preservation
  const gd = new Drive(courses[0], volt);
  for (let i = 0; i < 60; i++) gd.step(dt, { up: true });
  assert.ok(gd.ghostSamples.length >= 4, "Ghost telemetry records timestamped vehicle poses");
  const fullSave = validateSave({
    ...newSave(),
    mods: { volt: { engine: 2, paint: "#d9343a", rim: "gold", spoiler: true } },
    achievements: ["first_park"],
    quests: { date: "2026-11-30", items: generateDailyQuests("2026-11-30") },
    ghosts: { 0: { time: 11.4, car: "volt", samples: [[0, 0, 0, 0, 0], [0.5, 0, 0, -2, 0]] } },
    customCourses: [validBp],
    settings: { simGear: true, backupCam: true, ghost: true, cameraMode: 5 },
  });
  assert.equal(fullSave.mods.volt.engine, 2);
  assert.equal(fullSave.mods.volt.paint, "#d9343a");
  assert.deepEqual(fullSave.achievements, ["first_park"]);
  assert.equal(fullSave.customCourses.length, 1);
  assert.equal(fullSave.settings.simGear, true);
  assert.equal(fullSave.settings.backupCam, true);
  assert.equal(fullSave.settings.cameraMode, 5);
  assert.equal(validateSave({ ...newSave(), settings: { cameraMode: -3 } }).settings.cameraMode, 0);
  assert.equal(validateSave({ ...newSave(), settings: { cameraMode: 99 } }).settings.cameraMode, 5);

  // I) 6-Mode Simulation Hub Generators, Physics & Completion Rules
  assert.equal(SIM_MODES.length, 6, "Hub exposes all 6 core simulation modes");
  assert.deepEqual(
    SIM_MODES.map((m) => m.id),
    ["park", "race", "drag", "stunt", "city", "taxi"],
  );
  const gtCar = CARS.find((c) => c.id === "gt");

  // I.1) Race Mode: 3-2-1 countdown lock & release, sequential checkpoints & finish
  const raceCourse = makeRaceCourse("clear", 1);
  let raceRes = null;
  const rd = new Drive(raceCourse, gtCar, (t, e) => {
    if (t === "finish") raceRes = e;
  });
  assert.equal(rd.countdown, 3.0, "Race starts with 3.0s countdown");
  for (let i = 0; i < 90; i++) rd.step(dt, { up: true });
  assert.equal(rd.v, 0, "Car stays held during race countdown");
  for (let i = 0; i < 200; i++) rd.step(dt, { up: true });
  assert.equal(rd.countdown, 0, "Countdown clears after 3s");
  assert.ok(rd.v > 2, "Car accelerates immediately after green light");
  // Traverse checkpoints sequentially cp0 -> cp1 -> cp2 -> cp3 (finish)
  for (const cp of raceCourse.race.checkpoints) {
    rd.x = cp.x;
    rd.z = cp.z;
    rd.step(dt, { up: true });
  }
  assert.equal(rd.status, "won", "Crossing all sequential checkpoints completes 1-lap race");
  assert.ok(raceRes && raceRes.win && raceRes.mode === "race" && raceRes.reward > 0);

  // I.2) Drag Mode: 240m sprint win when player beats Valkyrie Drag
  const dragCourse = makeDragCourse("clear", gtCar.top);
  let dragRes = null;
  const dd = new Drive(dragCourse, gtCar, (t, e) => {
    if (t === "finish") dragRes = e;
  });
  for (let i = 0; i < 90 * 3.1; i++) dd.step(dt, { up: true });
  assert.equal(dd.countdown, 0, "Drag countdown clears");
  dd.z = dragCourse.drag.finishZ - 1;
  dd.step(dt, { up: true });
  assert.equal(dd.status, "won", "Crossing finish line before rival wins drag race");
  assert.ok(dragRes && dragRes.win && dragRes.mode === "drag");

  // I.3) Stunt Mode: endless mode health resilience, air-time + stunt ring score
  const stuntCourse = makeStuntCourse("clear");
  const sd = new Drive(stuntCourse, gtCar);
  assert.equal(sd.isEndless, true, "Stunt arena is endless");
  sd.y = 3.3;
  sd.airborne = true;
  sd.x = stuntCourse.stunt.rings[0].x;
  sd.z = stuntCourse.stunt.rings[0].z;
  for (let i = 0; i < 45; i++) sd.step(dt, { up: true });
  assert.ok(sd.stunt.ringsCleared >= 1, "Driving through stunt ring awards ring clearance");
  assert.ok(sd.stunt.score >= 250, "Stunt mode accumulates ring & airtime score");
  sd.health = 1;
  sd.cooldown = 0;
  sd.y = 0;
  sd.airborne = false;
  sd.x = stuntCourse.obstacles[0].x;
  sd.z = stuntCourse.obstacles[0].z;
  sd.vx = 0;
  sd.vz = -8;
  sd.v = 8;
  sd.step(dt, {});
  assert.ok(sd.status === "run" && sd.health >= 1, "Endless mode does not fatally end on crash");

  // I.4) City Mode: cruising traffic & 3.0s collision stop preserved
  const cityCourse = makeCityCourse("clear");
  const cd = new Drive(cityCourse, gtCar);
  assert.equal(cd.isEndless, true);
  assert.ok(cityCourse.obstacles.length >= 12 && cd.traffic.length === 4);
  const cityCar = cd.traffic[0];
  cd.x = cityCar.x;
  cd.z = cityCar.z;
  cd.v = 3;
  cd.vx = 0;
  cd.vz = -3;
  cd.step(dt, {});
  assert.equal(cityCar.blockedTimer, 3.0, "City traffic stops for 3.0s on collision");

  // I.5) Taxi & Cargo Delivery Mode: 3 sequential pickup -> dropoff shifts complete mission
  const taxiCourse = makeDeliveryCourse("taxi", "clear");
  let taxiRes = null;
  const td = new Drive(taxiCourse, gtCar, (t, e) => {
    if (t === "finish") taxiRes = e;
  });
  for (const job of taxiCourse.delivery.jobs) {
    td.x = job.pickup.x;
    td.z = job.pickup.z;
    td.v = 0;
    td.vx = 0;
    td.vz = 0;
    for (let i = 0; i < 45; i++) td.step(dt, {});
    td.x = job.dropoff.x;
    td.z = job.dropoff.z;
    td.v = 0;
    td.vx = 0;
    td.vz = 0;
    for (let i = 0; i < 45; i++) td.step(dt, {});
  }
  assert.equal(td.status, "won", "Completing all 3 pickup/dropoff jobs finishes shift");
  assert.ok(taxiRes && taxiRes.deliveries === 3 && taxiRes.reward > 400);

  // I.6) hubStats save preservation & defaults
  const hubSave = validateSave({
    ...newSave(),
    hubStats: { raceWins: 4, dragBest: 8.42, stuntBest: 2150, deliveries: 9 },
  });
  assert.equal(hubSave.hubStats.raceWins, 4);
  assert.equal(hubSave.hubStats.dragBest, 8.42);
  assert.equal(hubSave.hubStats.stuntBest, 2150);
  assert.equal(hubSave.hubStats.deliveries, 9);
}

// 12. Dr. Driving & Dr. Parking Interleaved Progression, Expanding Scale & Multi-Mechanic Combos (Courses 11..120)
{
  const volt = CARS.find((c) => c.id === "volt");
  const apex = CARS.find((c) => c.id === "fantom_apex");
  const gtCar = CARS.find((c) => c.id === "gt");

  // 12.0) Anti-clustering & 4-tier progressive area expansion
  for (let idx = 10; idx < courses.length; idx++) {
    assert.equal(courses[idx].i, idx, `Course index mismatch at ${idx}`);
    if (idx > 10) {
      assert.notEqual(
        courses[idx].mech,
        courses[idx - 1].mech,
        `Consecutive courses #${idx} (${courses[idx - 1].name}) and #${idx + 1} (${courses[idx].name}) must NOT repeat the same primary mech (${courses[idx].mech})`,
      );
    }
  }
  const areaOf = (c) => (c.box.maxX - c.box.minX) * (c.box.maxZ - c.box.minZ);
  const avgArea = (arr) => arr.reduce((s, c) => s + areaOf(c), 0) / arr.length;
  const t1 = avgArea(courses.slice(68, 81));
  const t2 = avgArea(courses.slice(81, 94));
  const t3 = avgArea(courses.slice(94, 107));
  const t4 = avgArea(courses.slice(107, 120));
  assert.ok(
    t1 < t2 && t2 < t3 && t3 < t4,
    `Arcade tier areas must grow progressively (T1=${Math.round(t1)}, T2=${Math.round(t2)}, T3=${Math.round(t3)}, T4=${Math.round(t4)})`,
  );
  assert.ok(t4 >= 6000, `Tier 4 mega-campuses average >= 6000 m² (got ${Math.round(t4)})`);
  const multiComboCount = courses
    .slice(68, 120)
    .filter((c) => {
      const featureCount = [
        Boolean(c.parkedCars?.length),
        Boolean(c.traffic?.length),
        Boolean(c.balloons),
        Boolean(c.elevators?.length),
        Boolean(c.ramps?.length),
        Boolean(c.cargo),
        Boolean(c.gates?.length),
        Boolean(c.sweepers?.length),
        Boolean(c.coinPickups?.length),
        Boolean(c.boostPads?.length),
        Boolean(c.oilPatches?.length),
        Boolean(c.turntables?.length),
        Boolean(c.conveyors?.length),
        Boolean(c.ferries?.length),
        Boolean(c.washZone),
        Boolean(c.chargeZone),
        Boolean(c.valetPoints?.length),
        Boolean(c.trailer),
        Boolean(c.noBrakes),
        Boolean(c.fuelLimit),
        Boolean(c.vipSmooth),
        Boolean(c.oneHit),
        Boolean(c.timeLimit),
      ].filter(Boolean).length;
      return featureCount >= 2;
    }).length;
  assert.equal(multiComboCount, 52, "Every single course from 69-120 combines multiple mechanics");

  // 12.1) Static parkedCars OBB collision & directional sensor proximity (Course 69)
  const garageCourse = byName("Geniş Bulvar Paralel");
  const gDrive = new Drive(garageCourse, apex);
  assert.ok(gDrive.parkedCars.length >= 2, "Garage course initializes static parked cars");
  const neighbor = gDrive.parkedCars[0];
  gDrive.x = neighbor.x;
  gDrive.z = neighbor.z + 3.2;
  gDrive.h = Math.PI;
  gDrive.step(dt, {});
  assert.ok(
    gDrive.sensorData && gDrive.sensorData.front !== null && gDrive.sensorData.front < 1.6,
    "360° parking sensors detect static neighbor parkedCar proximity",
  );
  gDrive.v = 4.0;
  gDrive.vz = -4.0;
  for (let i = 0; i < 45 && gDrive.health === gDrive.maxHealth; i++) {
    gDrive.step(dt, { up: true });
  }
  assert.ok(gDrive.health < gDrive.maxHealth, "Colliding with static parkedCar damages vehicle");

  // 12.2) No-Brakes Mode (Course 77) & Coast-to-Goal
  const nbCourse = byName("Frensiz Jeton Şikanı");
  const nbBrakeTest = new Drive(nbCourse, gtCar);
  nbBrakeTest.h = Math.PI;
  nbBrakeTest.v = 6.0;
  nbBrakeTest.vz = -6.0;
  nbBrakeTest.step(dt, { brake: true, down: true });
  const vWithBrakeInput = nbBrakeTest.v;
  const nbCoast = new Drive(nbCourse, gtCar);
  nbCoast.h = Math.PI;
  nbCoast.v = 6.0;
  nbCoast.vz = -6.0;
  nbCoast.step(dt, {});
  assert.ok(
    Math.abs(vWithBrakeInput - nbCoast.v) < 0.02,
    "noBrakes disables Space handbrake & reverse-braking impulse",
  );
  // Also verify straight classic no-brakes feasibility on lane helper physics
  const straightNb = new Drive(
    {
      ...nbCourse,
      coinPickups: [],
      parkedCars: [],
      cones: [],
      goal: { x: 0, z: -26, h: Math.PI, width: 4.2, length: 7.5, y: 0 },
    },
    volt,
  );
  for (let i = 0; i < 90 * 14 && straightNb.status === "run"; i++) {
    const distToGoal = straightNb.z - straightNb.course.goal.z;
    const throttle =
      (distToGoal > 4.8 && straightNb.v < 6.8) ||
      (distToGoal > 0.6 && distToGoal <= 4.8 && straightNb.v < 1.2);
    straightNb.step(dt, { up: throttle });
  }
  assert.equal(straightNb.status, "won", "No-brakes vehicle coasts cleanly to stop inside goal");

  // 12.3) Fuel Limit Mode: throttle drains, coasting preserves fuel, empty stalls outside goal (Course 71)
  const fuelCourse = byName("Eko Bulvar Süzülüş");
  const fDrive = new Drive(fuelCourse, volt);
  const fStart = fDrive.fuel;
  for (let i = 0; i < 60; i++) fDrive.step(dt, { up: true });
  const fAfterGas = fDrive.fuel;
  assert.ok(fAfterGas < fStart, "Holding throttle drains fuel");
  for (let i = 0; i < 45; i++) fDrive.step(dt, {});
  assert.equal(fDrive.fuel, fAfterGas, "Coasting without throttle uses zero fuel");

  let fuelReason = null;
  const fFail = new Drive(fuelCourse, volt, (t, e) => {
    if (t === "finish") fuelReason = e.reason;
  });
  fFail.fuel = 0.01;
  fFail.v = 0;
  fFail.vx = 0;
  fFail.vz = 0;
  for (let i = 0; i < 30 && fFail.status === "run"; i++) fFail.step(dt, { up: true });
  assert.equal(fFail.status, "lost", "Running out of fuel outside goal fails level");
  assert.equal(fuelReason, "fuel");

  // 12.4) VIP Smoothness Mode: rough swerves/bumps drop comfort -> 'vip' failure (Course 83)
  let vipReason = null;
  const vipDrive = new Drive(byName("VIP Yıkama & Kasis"), gtCar, (t, e) => {
    if (t === "finish") vipReason = e.reason;
  });
  for (let i = 0; i < 90 * 6 && vipDrive.status === "run"; i++) {
    vipDrive.step(dt, { up: true, left: i % 30 < 15, right: i % 30 >= 15 });
  }
  assert.ok(vipDrive.vipComfort < 100, "Sharp swerving & fast bumps reduce VIP comfort");
  vipDrive.vipComfort = 1;
  vipDrive.moved = true;
  vipDrive.vx = Math.cos(vipDrive.h) * 8.0;
  vipDrive.vz = -Math.sin(vipDrive.h) * 8.0;
  for (let i = 0; i < 6 && vipDrive.status === "run"; i++) {
    vipDrive.step(dt, { up: true, left: true });
  }
  assert.equal(vipDrive.status, "lost");
  assert.equal(vipReason, "vip");

  // 12.5) Blitz Time Limit Expiry (Course 75: 28s Yıkama & Cep Blitz)
  let timeReason = null;
  const blitzC = byName("28s Yıkama & Cep Blitz");
  const tFail = new Drive(blitzC, volt, (t, e) => {
    if (t === "finish") timeReason = e.reason;
  });
  for (let i = 0; i < 90; i++) tFail.step(dt, {});
  assert.equal(tFail.timeRemain, 28, "Blitz timer waits cleanly until player begins driving");
  tFail.step(dt, { up: true });
  for (let i = 0; i < 90 * 29 && tFail.status === "run"; i++) tFail.step(dt, {});
  assert.equal(tFail.status, "lost");
  assert.equal(timeReason, "time");

  // 12.6) One-Hit Perfection Mode: 1 HP, single hit loses with 'oneHit', clean park awards 3 stars (Course 86)
  let oneHitReason = null;
  const ohC = byName("Tek Hata: AVM Çıkışı");
  const ohDrive = new Drive(ohC, volt, (t, e) => {
    if (t === "finish") oneHitReason = e.reason;
  });
  assert.equal(ohDrive.maxHealth, 1);
  assert.equal(ohDrive.health, 1);
  ohDrive.x = ohDrive.parkedCars[0].x;
  ohDrive.z = ohDrive.parkedCars[0].z + 3.2;
  ohDrive.v = 4.0;
  ohDrive.vz = -4.0;
  for (let i = 0; i < 45 && ohDrive.status === "run"; i++) ohDrive.step(dt, { up: true });
  assert.equal(ohDrive.status, "lost");
  assert.equal(oneHitReason, "oneHit");

  let ohRes = null;
  const ohWin = new Drive(ohC, volt, (t, e) => {
    if (t === "finish") ohRes = e;
  });
  for (const cp of ohWin.coinPickups) cp.collected = true;
  Object.assign(ohWin, {
    x: ohWin.course.goal.x,
    z: ohWin.course.goal.z,
    h: ohWin.course.goal.h,
    moved: true,
  });
  for (let i = 0; i < 120; i++) ohWin.step(dt, { brake: true });
  assert.equal(ohWin.status, "won");
  assert.equal(ohRes.stars, 3, "Clean oneHit park awards 3 stars");

  // 12.7) Boost Pads & Oil Slicks (Courses 74 & 76)
  const bpDrive = new Drive(byName("Turbo Rampa & Jeton"), volt);
  const pad = bpDrive.boostPads[0];
  bpDrive.x = pad.x;
  bpDrive.z = pad.z;
  bpDrive.v = 2.0;
  bpDrive.vz = -2.0;
  bpDrive.step(dt, {});
  assert.ok(bpDrive.v >= 12.0, `Boost pad launches speed to >=12 m/s (got ${bpDrive.v.toFixed(2)})`);

  const oilC = byName("Üç Şerit & Yağ Kavşağı");
  const oilDrive = new Drive(oilC, apex);
  const oil = oilC.oilPatches[0];
  oilDrive.x = oil.x;
  oilDrive.z = oil.z;
  oilDrive.h = Math.PI;
  oilDrive.vx = 3.5;
  oilDrive.vz = -4.0;
  oilDrive.step(dt, { up: true });
  assert.ok(oilDrive.driftIntensity > 0.25, "Oil slick induces strong lateral slide even on Tier 4 car");

  // 12.8) Rotating Sweeper Barrier Animation & Collision (Course 82)
  const swDrive = new Drive(byName("Süpürge & Yağlı Cep"), volt);
  const sw0 = swDrive.sweepers[0];
  const hInit = sw0.h;
  for (let i = 0; i < 45; i++) swDrive.step(dt, {});
  assert.notEqual(sw0.h, hInit, "Sweeper barrier rotates smoothly over time");
  swDrive.x = sw0.cx;
  swDrive.z = sw0.cz;
  swDrive.v = 4.0;
  swDrive.vz = -4.0;
  swDrive.step(dt, { up: true });
  assert.ok(swDrive.health < swDrive.maxHealth, "Hitting sweeping barrier damages vehicle");

  // 12.9) Multi-Mechanic Combo: Balon + Şalter + Kapı + Döner Asansör + Jeton (Course 97)
  const comboCourse = byName("Balon, Şalter & Asansör");
  const cDrive = new Drive(comboCourse, volt);
  assert.equal(cDrive.goalActive, false, "Combo goal starts passive");
  assert.ok(cDrive.objectiveText().startsWith("BALON:"), "HUD prioritizes incomplete balloon objective first");
  for (let k = 0; k < 5; k++) {
    const it = cDrive.balloons.items[0];
    it.y = 1.5;
    cDrive.x = it.x;
    cDrive.z = it.z;
    cDrive.step(dt, {});
  }
  assert.equal(cDrive.gates[0].active, true, "5 balloons open Gate 1");
  assert.ok(cDrive.objectiveText().startsWith("JETON:"), "HUD advances to remaining gold coin pickups after balloons finish");
  for (const cp of cDrive.coinPickups) {
    cDrive.x = cp.x;
    cDrive.z = cp.z;
    cDrive.step(dt, {});
  }
  assert.ok(cDrive.objectiveText().startsWith("KAPI:"), "HUD advances to locked Gate 2");
  cDrive.x = comboCourse.buttons[0].x;
  cDrive.z = comboCourse.buttons[0].z;
  cDrive.step(dt, {});
  assert.equal(cDrive.gates[1].active, true, "Button opens Gate 2");
  assert.equal(cDrive.goalActive, true, "Goal activates once balloons & coins are complete");

  // 12.10) Combo Trailer (Course 116) with longest Semi tractor & Grand Finale (Level 120)
  const semiTrailer = new Drive(byName("Eko Ağır Nakliye"), CARS.find((c) => c.id === "semi"));
  for (let i = 0; i < 5; i++) semiTrailer.step(dt, {});
  assert.equal(semiTrailer.health, 5, "Course 116 trailer spawns cleanly even with longest Semi tractor");

  const finale = new Drive(courses[119], gtCar);
  assert.equal(finale.timeLimit, 85);
  assert.equal(finale.weather, "night_rain");
  assert.equal(finale.coinPickups.length, 3);
  assert.equal(finale.sweepers.length, 2);
  assert.equal(finale.boostPads.length, 1);
  assert.equal(Boolean(finale.balloons), true);
  assert.equal(Boolean(finale.course.washZone), true);
}

// 13) Bespoke Engine Audio Architecture (54 unique vehicles, RPM/gearshifts, BOV, overrun pops, air brakes & telemetry)
{
  assert.equal(CARS.length, 54, "Expected 54 vehicles in catalog");
  const fingerprints = new Set();
  for (const car of CARS) {
    const prof = ENGINE_PROFILES[car.id];
    assert.ok(prof, `Missing engine sound profile for ${car.id}`);
    assert.ok(prof.idleHz > 14 && prof.redlineHz > prof.idleHz, `${car.id} valid freq span`);
    assert.ok(prof.masterVol > 0.05 && prof.masterVol <= 0.2, `${car.id} safe masterVol`);
    const fp = [
      prof.arch,
      prof.idleHz,
      prof.redlineHz,
      prof.gears,
      prof.throatHz,
      prof.throatGain,
      prof.detune2,
      prof.whineMode,
      prof.whineBase,
      prof.whineSpan,
      prof.whineGain,
      prof.lopeHz,
      prof.lopeDepth,
      prof.drive,
      prof.bovLevel,
      prof.popLevel,
      prof.airBrake,
    ].join("|");
    assert.equal(fingerprints.has(fp), false, `Duplicate engine sound fingerprint for ${car.id}`);
    fingerprints.add(fp);

    // Quick simulation of engine DSP loop for every single car
    const st = createEngineState();
    const out = computeEngineTelemetry(st, 1 / 60, car, {
      v: car.top * 0.65,
      gas: true,
      gearSelect: "D",
    });
    assert.ok(out.fundHz >= prof.idleHz && out.cutoffHz >= prof.cutoffBase);
  }
  assert.equal(fingerprints.size, 54, "All 54 vehicle engine sounds are strictly distinct");

  // Multi-speed ICE upshift check (Muscle V8 & Şimşek V10) vs EV seamless ramp (Fantom EV-X)
  const v10 = CARS.find((c) => c.id === "simsek_v10");
  const evHyper = CARS.find((c) => c.id === "fantom_apex");
  const sV10 = createEngineState();
  let upshifts = 0;
  for (let i = 0; i <= 120; i++) {
    const out = computeEngineTelemetry(sV10, 1 / 60, v10, {
      v: (i / 120) * v10.top,
      gas: true,
      gearSelect: "D",
    });
    if (out.shiftEvent > 0) upshifts++;
  }
  assert.ok(upshifts >= 4, `V10 executes multi-gear upshifts during pull (got ${upshifts})`);

  const sEv = createEngineState();
  let evShifts = 0;
  for (let i = 0; i <= 90; i++) {
    const out = computeEngineTelemetry(sEv, 1 / 60, evHyper, {
      v: (i / 90) * evHyper.top,
      gas: true,
      gearSelect: "D",
    });
    if (out.shiftEvent !== 0) evShifts++;
    assert.equal(out.lopeDepth, 0, "EV hypercar has zero combustion cam lope");
    assert.ok(out.whineHz > 300, "EV hypercar inverter whine actively tracks motor speed");
  }
  assert.equal(evShifts, 0, "Single-speed EV has zero combustion gear shift dips");

  // Turbo BOV + rally pop + semi air-brake trigger tests
  const s15 = CARS.find((c) => c.id === "drift_s15");
  const stBov = createEngineState();
  for (let i = 0; i < 45; i++) {
    computeEngineTelemetry(stBov, 1 / 60, s15, { v: s15.top * 0.85, gas: true });
  }
  const liftOut = computeEngineTelemetry(stBov, 1 / 60, s15, {
    v: s15.top * 0.85,
    gas: false,
  });
  assert.equal(liftOut.triggerBov, true, "Silvia S15 triggers turbo BOV flutter on throttle lift-off");
  assert.equal(liftOut.triggerPop, true, "Silvia S15 triggers overrun exhaust crackle on lift-off");

  const semi = CARS.find((c) => c.id === "semi");
  const stSemi = createEngineState();
  const airOut = computeEngineTelemetry(stSemi, 1 / 60, semi, {
    v: 6.5,
    gas: false,
    braking: true,
  });
  assert.equal(airOut.triggerAirBrake, true, "Atlas V8 Semi triggers pneumatic air brake release when braking at speed");

  // Drive.engineGas distinguishes forward braking from acceleration & neutral revving
  const parkC = courses[0];
  const dSim = new Drive(parkC, v10, () => {}, { simGear: true });
  dSim.setGear("N");
  dSim.step(dt, { up: true });
  assert.equal(dSim.engineGas, true, "Neutral free-revving engages engineGas");
  assert.ok(Math.abs(dSim.v) < 0.05, "Neutral free-revving does not move the car");

  dSim.setGear("D");
  for (let i = 0; i < 40; i++) dSim.step(dt, { up: true });
  assert.equal(dSim.engineGas, true, "Forward throttle engages engineGas");
  dSim.step(dt, { down: true });
  assert.equal(dSim.braking, true, "Pressing down while moving forward engages braking");
  assert.equal(dSim.engineGas, false, "Braking while moving forward must NOT falsely rev engineGas");

  const dragC = makeDragCourse("clear", v10.top);
  const dDrag = new Drive(dragC, v10);
  assert.ok(dDrag.countdown > 0, "Drag course starts with launch countdown");
  dDrag.step(dt, { up: true });
  assert.equal(dDrag.engineGas, true, "Launch control revving during Drag countdown engages engineGas");

  // Upgraded engine sharpens profile while remaining distinct
  const tunedV10 = effectiveCar(v10, { engine: 3, brake: 0, tire: 0, tech: 0 });
  assert.ok(
    resolveEngineProfile(tunedV10).redlineHz > resolveEngineProfile(v10).redlineHz,
    "Engine upgrade increases redline acoustic pitch ceiling",
  );
}

// K) 5 Elevated Distinct NFS Tracks, 2.65x Speeds, Price-Speed Scaling, Nitro+Left & Smooth Steering
{
  assert.equal(RACE_TRACKS.length, 5, "Exactly 5 progressive race tracks exist");
  const trackAspects = new Set();
  for (let i = 0; i < RACE_TRACKS.length; i++) {
    const tr = RACE_TRACKS[i];
    if (i > 0) {
      assert.ok(
        tr.lengthM > RACE_TRACKS[i - 1].lengthM,
        `Track ${i + 1} (${tr.lengthM}m) must be longer than Track ${i} (${RACE_TRACKS[i - 1].lengthM}m)`,
      );
      assert.ok(
        tr.maxY > RACE_TRACKS[i - 1].maxY,
        `Track ${i + 1} elevation (${tr.maxY}m) must exceed Track ${i} (${RACE_TRACKS[i - 1].maxY}m)`,
      );
    }
    const xs = tr.pts.map((p) => p.x);
    const zs = tr.pts.map((p) => p.z);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanZ = Math.max(...zs) - Math.min(...zs);
    trackAspects.add(`${tr.biome}:${Math.round((spanX / Math.max(1, spanZ)) * 10)}`);
  }
  assert.ok(RACE_TRACKS[0].maxY >= 3.0, `Track 1 Coastal Sprint includes coastal rise >= 3m (got ${RACE_TRACKS[0].maxY}m)`);
  assert.ok(RACE_TRACKS[4].maxY >= 16.0, `Track 5 Apex GP includes high >= 16m elevation climbs (got ${RACE_TRACKS[4].maxY}m)`);
  assert.equal(trackAspects.size, 5, "Each of the 5 race circuits has a distinct biome & bounding silhouette");

  const gtCar = CARS.find((c) => c.id === "gt");
  const voltCar = CARS.find((c) => c.id === "volt");
  const trackCoupe = CARS.find((c) => c.id === "coupe_track");
  const hyperCar = CARS.find((c) => c.id === "fantom_apex");
  assert.ok(
    hyperCar.price > trackCoupe.price &&
      trackCoupe.price > voltCar.price &&
      hyperCar.top > trackCoupe.top &&
      trackCoupe.top > voltCar.top,
    "Higher-priced sport/racing cars scale monotonically in top speed",
  );

  const hillCourse = makeRaceCourse("clear", 2, "canyon_climb", gtCar);
  assert.ok(hillCourse.race?.compiled && typeof hillCourse.terrainAt === "function");

  // Hill terrain elevation query fidelity
  const highPt = hillCourse.race.loop.reduce((best, p) => (p.y > best.y ? p : best), hillCourse.race.loop[0]);
  assert.ok(highPt.y >= 11.5, `Canyon Climb has smooth mountain pass >= 11.5m (got ${highPt.y.toFixed(2)})`);
  const onRoadQ = hillCourse.terrainAt(highPt.x, highPt.z);
  assert.ok(Math.abs(onRoadQ.y - highPt.y) < 0.25 && onRoadQ.onAsphalt, "On-track terrain query matches spline elevation");
  const farOffX = highPt.x + Math.cos(highPt.h) * 28;
  const farOffZ = highPt.z - Math.sin(highPt.h) * 28;
  const offRoadQ = hillCourse.terrainAt(farOffX, farOffZ);
  assert.ok(offRoadQ.y < 0.05 && !offRoadQ.onAsphalt, "Terrain outside embankment settles smoothly to ground level");

  // Smooth steering progression test (both Park and Race avoid instant snap-steer)
  const parkCourse = courses[0];
  const parkSmooth = new Drive(parkCourse, gtCar);
  for (let i = 0; i < 6; i++) parkSmooth.step(dt, { up: true, left: true });
  assert.ok(
    Math.abs(parkSmooth.steering) > 0.02 && Math.abs(parkSmooth.steering) < gtCar.steer * 0.55,
    `Park steering ramps smoothly instead of snapping instantly (got ${parkSmooth.steering.toFixed(3)} / ${gtCar.steer})`,
  );

  // Physical AI racers: countdown hold, green-light launch, hill climbing, barrier containment & overtaking
  let nitroSfxCount = 0;
  const rd = new Drive(hillCourse, gtCar, (t, e) => {
    if (t === "sfx" && e.kind === "nitro") nitroSfxCount++;
  });
  assert.equal(rd.nitro, 0.45, "Race starts with 45% initial Nitro tank");
  assert.equal(rd.traffic.length, 3, "Race spawns 3 physical AI racers");

  // Step past 3.0s launch countdown + 5s idle on grid without input -> AI passes cleanly and race stays alive
  for (let i = 0; i < 90 * 8.0; i++) rd.step(dt, {});
  assert.equal(rd.countdown, 0, "Race countdown completes cleanly");
  assert.equal(rd.status, "run", "Standing idle at green light must never terminate race");
  assert.ok(rd.health >= 1, "Race health remains >= 1 (arcade racing non-fatal)");

  // Run AI racers for 10 seconds with physical steering, corner braking & overtaking
  const initialHeadings = rd.traffic.map((r) => r.h);
  for (let i = 0; i < 90 * 10; i++) rd.step(dt, { up: true });
  rd.traffic.forEach((r, idx) => {
    assert.ok(r.lapDist > 100, `AI racer ${r.name} physically advances along circuit at 2.65x pace (lapDist=${r.lapDist.toFixed(1)})`);
    assert.notEqual(
      Number(r.h.toFixed(2)),
      Number(initialHeadings[idx].toFixed(2)),
      `AI racer ${r.name} actively steers heading around corners`,
    );
    const q = hillCourse.terrainAt(r.x, r.z);
    assert.ok(q.absLat <= hillCourse.race.barrierR + 0.6, `AI racer ${r.name} remains inside Armco barriers`);
  });

  // Also verify Apex GP (+18m viaduct & climbs) AI runs cleanly for 16s without getting stuck
  const apexCourse = makeRaceCourse("clear", 4, "apex_gp", hyperCar);
  const ad = new Drive(apexCourse, hyperCar);
  for (let i = 0; i < 90 * 3.1; i++) ad.step(dt, {});
  for (let i = 0; i < 90 * 16.0; i++) ad.step(dt, { up: true });
  ad.traffic.forEach((r) => {
    assert.ok(r.lapDist > 160, `Apex GP AI racer ${r.name} climbs +18m circuit cleanly (lapDist=${r.lapDist.toFixed(1)})`);
    const q = apexCourse.terrainAt(r.x, r.z);
    assert.ok(q.absLat <= apexCourse.race.barrierR + 0.7, `Apex GP AI racer ${r.name} stays inside barriers`);
  });

  // Anti-stuck recovery: (1) pin AI nose-first into outer wall -> deflects cleanly back onto asphalt
  const pinned = rd.traffic[1];
  const pinQ = hillCourse.race.compiled.sampleAtS(pinned.splineS);
  const wallLat = hillCourse.race.barrierR - pinned.width * 0.56;
  pinned.x = pinQ.x + Math.cos(pinQ.h) * wallLat;
  pinned.z = pinQ.z - Math.sin(pinQ.h) * wallLat;
  pinned.h = pinQ.h + Math.PI * 0.5;
  pinned.vx = 0;
  pinned.vz = 0;
  pinned.v = 0;
  pinned.stuckTimer = 0;
  pinned.recoverTimer = 0;
  const distAtPin = pinned.lapDist;
  for (let i = 0; i < 90 * 4.0; i++) rd.step(dt, {});
  assert.ok(
    pinned.v > 8.0 && pinned.lapDist > distAtPin + 25,
    `Wall-pinned AI escapes & rejoins race at speed (v=${pinned.v.toFixed(1)}, dS=${(pinned.lapDist - distAtPin).toFixed(1)})`,
  );

  // (2) Simulate boxed-in stall (stuckTimer reaches threshold) -> triggers reverse unstick maneuver & recovers
  pinned.stuckTimer = 0.96;
  pinned.v = 0;
  pinned.vx = 0;
  pinned.vz = 0;
  let sawReverseUnstick = false;
  for (let i = 0; i < 90 * 2.5; i++) {
    rd.step(dt, {});
    if (pinned.v < -1.0) sawReverseUnstick = true;
  }
  assert.ok(sawReverseUnstick, "Stalled AI racer triggers physical reverse recovery maneuver");
  assert.ok(pinned.v > 4.0, `Reverse-recovered AI accelerates back to racing pace (v=${pinned.v.toFixed(1)})`);

  // Place player stationary directly on the AI racer's intended racing line ahead -> verify dynamic overtake steering
  const chaser = rd.traffic[0];
  const chQ = hillCourse.terrainAt(chaser.x, chaser.z);
  const blockLat = chaser.desiredLat;
  const aheadPt = hillCourse.race.compiled.sampleAtS(chQ.s + 11);
  rd.x = aheadPt.x + Math.cos(aheadPt.h) * blockLat;
  rd.z = aheadPt.z - Math.sin(aheadPt.h) * blockLat;
  rd.y = aheadPt.y;
  rd.h = aheadPt.h;
  rd.splineIdx = -1;
  rd.v = 0;
  rd.vx = 0;
  rd.vz = 0;
  const latBefore = chaser.desiredLat;
  for (let i = 0; i < 60; i++) rd.step(dt, {});
  assert.notEqual(
    Number(chaser.desiredLat.toFixed(2)),
    Number(latBefore.toFixed(2)),
    "AI racer shifts racing line dynamically to overtake stationary blocker ahead",
  );

  // Clean launch for 2.65x forward speed + Nitro boost + Nitro+Left steering + price-to-speed on Apex GP 216m DRS straight
  const sprintCourse = makeRaceCourse("night", 1, "apex_gp", gtCar);
  let sprintNitroSfx = 0;
  const nd2 = new Drive(sprintCourse, gtCar, (t, e) => {
    if (t === "sfx" && e.kind === "nitro") sprintNitroSfx++;
  });
  for (let i = 0; i < 90 * 3.1; i++) nd2.step(dt, {});
  for (let i = 0; i < 90 * 4.2; i++) nd2.step(dt, { up: true });
  assert.ok(
    nd2.v > gtCar.top * 2.45,
    `Race forward reaches ~2.65x base top speed (${nd2.v.toFixed(1)} vs ${(gtCar.top * 2.65).toFixed(1)})`,
  );

  // Price-to-speed in Race mode: Fantom Apex significantly faster than entry Volt RS
  const ndVolt = new Drive(sprintCourse, voltCar);
  const ndHyper = new Drive(sprintCourse, hyperCar);
  for (let i = 0; i < 90 * 3.1; i++) {
    ndVolt.step(dt, {});
    ndHyper.step(dt, {});
  }
  for (let i = 0; i < 90 * 4.2; i++) {
    ndVolt.step(dt, { up: true });
    ndHyper.step(dt, { up: true });
  }
  assert.ok(
    ndHyper.v > ndVolt.v + 9.0,
    `Expensive hypercar (${ndHyper.v.toFixed(1)} m/s) clearly outruns entry car (${ndVolt.v.toFixed(1)} m/s) in Race mode`,
  );

  // Ignite Nitro straight first (> 3.15x base top speed), then hold LEFT + NITRO + GAS cleanly
  const nitroBeforeBoost = nd2.nitro;
  let peakNitroV = nd2.v;
  for (let i = 0; i < 90 * 0.8; i++) {
    nd2.step(dt, { up: true, nitro: true });
    if (nd2.v > peakNitroV) peakNitroV = nd2.v;
  }
  const hBeforeNitroLeft = nd2.h;
  for (let i = 0; i < 90 * 0.55; i++) nd2.step(dt, { up: true, nitro: true, left: true });
  assert.equal(nd2.nitroActive, true, "Holding nitro + left + gas engages active boost");
  assert.ok(sprintNitroSfx >= 1, "Engaging nitro triggers afterburner SFX once");
  assert.ok(nd2.nitro < nitroBeforeBoost, "Active nitro drains tank smoothly");
  assert.ok(peakNitroV > gtCar.top * 3.1, `Nitro exceeds 3.1x base top speed (${peakNitroV.toFixed(1)} vs ${(gtCar.top * 3.1).toFixed(1)})`);
  assert.ok(nd2.h > hBeforeNitroLeft + 0.18, `Car turns LEFT smoothly while Nitro is active (dH=${(nd2.h - hBeforeNitroLeft).toFixed(2)})`);

  // KeyX instant toggle ON -> release X -> W+A steers left cleanly while latched -> 2nd KeyX press turns OFF
  const ndTap = new Drive(sprintCourse, gtCar);
  for (let i = 0; i < 90 * 3.1; i++) ndTap.step(dt, {});
  for (let i = 0; i < 90 * 1.6; i++) ndTap.step(dt, { up: true });
  const hTapStart = ndTap.h;
  for (let i = 0; i < 5; i++) ndTap.step(dt, { up: true, nitroToggleKey: true }); // tap X ON
  for (let i = 0; i < 55; i++) ndTap.step(dt, { up: true, left: true }); // release X & steer W+A freely
  assert.equal(ndTap.nitroLatched, true, "Tapping KeyX toggles Nitro latch ON immediately");
  assert.equal(ndTap.nitroActive, true, "Nitro stays active hands-free so W+A steers left cleanly on 2KRO keyboards");
  assert.ok(ndTap.h > hTapStart + 0.18, "Car steers left cleanly during toggled Nitro burst");
  ndTap.step(dt, { up: true, nitroToggleKey: true }); // 2nd tap X toggles OFF
  assert.equal(ndTap.nitroLatched, false, "Second tap on KeyX toggles Nitro latch OFF");

  // Hold SHIFT / E / Mouse nitroHold + W + A turns left cleanly & stops immediately on release
  const hHoldStart = ndTap.h;
  for (let i = 0; i < 30; i++) ndTap.step(dt, { up: true, left: true, nitroHold: true });
  assert.equal(ndTap.nitroActive, true, "Holding SHIFT/Mouse nitroHold boosts while steering LEFT");
  assert.ok(ndTap.h > hHoldStart + 0.08, "Heading steers LEFT cleanly while holding nitroHold");
  ndTap.step(dt, { up: true, left: true });
  assert.equal(ndTap.nitroActive, false, "Releasing nitroHold stops boost immediately");

  // Drift-to-Nitro recharge: initiate sustained high-speed drift turn without nitro pressed
  nd2.nitro = 0.25;
  nd2.nitroActive = false;
  nd2.nitroLatched = false;
  for (let i = 0; i < 70; i++) nd2.step(dt, { up: true, left: true, brake: true });
  assert.ok(nd2.nitro > 0.25, `Drifting recharges nitro tank (now ${(nd2.nitro * 100).toFixed(1)}%)`);

  // Verify ~2.65x reverse speed in race mode on clear straightaway
  const ndRev = new Drive(sprintCourse, gtCar);
  for (let i = 0; i < 90 * 3.1; i++) ndRev.step(dt, {});
  for (let i = 0; i < 90 * 2.6; i++) ndRev.step(dt, { up: true });
  ndRev.v = 0;
  ndRev.vx = 0;
  ndRev.vz = 0;
  let minRevV = 0;
  for (let i = 0; i < 90 * 2.8; i++) {
    ndRev.step(dt, { down: true });
    if (ndRev.v < minRevV) minRevV = ndRev.v;
  }
  assert.ok(
    minRevV < -gtCar.reverse * 2.45,
    `Race reverse reaches ~2.65x base reverse speed (${minRevV.toFixed(1)} vs -${(gtCar.reverse * 2.65).toFixed(1)})`,
  );

  // Engine telemetry cleanly reflects active nitro pitch/whine boost
  const sNitro = createEngineState();
  const baseTel = computeEngineTelemetry(sNitro, 1 / 60, gtCar, {
    v: gtCar.top * 0.85,
    gas: true,
    nitroActive: false,
  });
  const boostTel = computeEngineTelemetry(sNitro, 1 / 60, gtCar, {
    v: gtCar.top * 0.85,
    gas: true,
    nitroActive: true,
  });
  assert.equal(boostTel.nitroActive, true);
  assert.ok(
    boostTel.cutoffHz > baseTel.cutoffHz && boostTel.whineGain > baseTel.whineGain,
    "Nitro boosts engine filter cutoff & induction turbine gain",
  );
}

console.log(
  "✓ 540 classic runs, 54-car catalog, 120-course Park catalog, 6-mode Hub, 5 elevated NFS race tracks, 2.65x speeds, Nitro+Left & smooth steering checks passed.",
);





// --- Career order, save gaps, replay economy, parking precision, level audit ---
{
  const { ORDER, nextCourse, isUnlocked } = await import("../src/course.js");
  const { careerReward, precisionScore, precisionBonus } = await import("../src/assist.js");
  const { auditCourse, duplicates } = await import("../scripts/audit-levels.mjs");

  assert.equal(new Set(ORDER).size, courses.length, "ORDER is a permutation");
  assert.equal(ORDER.at(-1), courses.length - 1, "finale stays last");
  assert.equal(nextCourse(6), 10, "first mechanic lesson follows the classic basics");

  const gap = newSave();
  gap.records[0] = { stars: 3, time: 9 };
  gap.records[40] = { stars: 2, time: 30 };
  const kept = validateSave(JSON.parse(JSON.stringify(gap)));
  assert.equal(kept.records[40].stars, 2, "stars after a gap survive reload");
  assert.equal(isUnlocked(kept, 40), true);
  assert.equal(unlocked(kept), 1);
  assert.equal(isUnlocked(kept, 41), false);
  assert.equal(validateSave({ version: 1 }).settings.reducedMotion, false);

  assert.equal(careerReward(200, { stars: 3 }, 3, false).reward, 80);
  assert.equal(careerReward(200, { stars: 3 }, 3, true).reward, 200);
  assert.equal(careerReward(200, { stars: 2 }, 3, false).reward, 200);
  assert.equal(careerReward(200, { stars: 0 }, 1, false).reward, 200);

  const d = new Drive(courses[0], CARS[0]);
  const g = courses[0].goal;
  Object.assign(d, { x: g.x, z: g.z, h: g.h });
  assert.equal(precisionScore(d), 100);
  d.x += 1.5;
  d.h += 0.35;
  assert.ok(precisionScore(d) < 20);
  assert.equal(precisionBonus(100), 45);
  assert.equal(precisionBonus(20), 0);

  for (const c of courses) assert.deepEqual(auditCourse(c), [], `course ${c.i + 1} audit`);
  assert.deepEqual(duplicates(0.9), [], "no near-identical courses");
  const samples = [[0, 0, 0, 0, 0], [0.5, 0, 0, -2, 0]];
  const withGhost = newSave();
  withGhost.ghosts[3] = { time: 12, car: "volt", at: 5, samples };
  const back = validateSave(JSON.parse(JSON.stringify(withGhost)));
  assert.equal(back.ghosts[3].samples.length, 2, "ghost laps survive reload");
  for (let i = 0; i < 45; i++) withGhost.ghosts[i] = { at: i, samples };
  const pruned = validateSave(JSON.parse(JSON.stringify(withGhost))).ghosts;
  assert.equal(Object.keys(pruned).length, 30);
  assert.ok(pruned[44] && !pruned[0], "oldest ghosts are dropped first");
  console.log("✓ career order, save gaps, replay economy, precision, ghosts and level audit");
}
