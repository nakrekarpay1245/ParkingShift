// The campaign is completable with the real physics, fair to buy through, and its layouts are sound.
import "./handling.mjs";
import "./drag-timing.mjs";
import "./drag-start.mjs";
import "./nitro.mjs";
import assert from "node:assert/strict";
import { CARS, courses, newSave, validateSave } from "../src/course.js";
import { LEVELS, fitsPark, PARK_LIMIT } from "../src/levels.js";
import { effectiveCar, UPGRADE_DEFS } from "../src/tuning.js";
import { RACE_TRACKS, DRAG_RACES, RACE_GATE, makeRaceCourse, makeDragCourse, raceLock, dragLock, SIM_MODES } from "../src/modes.js";
import { autoRun, autoRace, DT } from "../src/autodrive.js";
import { runDrag, proInput } from "../src/drag.js";
import { Drive } from "../src/drive.js";
import { auditCourse, duplicates } from "../scripts/audit-levels.mjs";
import { RACE_REF, DRAG_REF } from "./refs.mjs";

const carById = (id) => CARS.find((c) => c.id === id);
const car = ([id, lv]) => effectiveCar(carById(id), { engine: lv, brake: lv, tire: lv, tech: 0 });

assert.deepEqual(SIM_MODES.map((m) => m.id), ["park", "race", "drag"]);
assert.ok(courses.length >= 30 && RACE_TRACKS.length >= 5 && DRAG_RACES.length >= 10);
assert.equal(new Set(LEVELS.map((l) => l.id)).size, courses.length);
assert.equal(new Set(courses.map((c) => c.name)).size, courses.length);

// Park: every course, with the starter car and with the longest allowed car, without touching anything.
const longest = CARS.filter(fitsPark).sort((a, b) => b.length - a.length)[0];
assert.ok(longest.length <= PARK_LIMIT.length && longest.length > 5);
for (const c of courses) {
  assert.deepEqual(auditCourse(c), [], `${c.id} audit`);
  for (const who of [CARS[0], longest]) {
    const run = autoRun(c, who, c.route);
    assert.ok(run.won && run.hits === 0, `${c.id} with ${who.id}: won=${run.won} hits=${run.hits}`);
    assert.ok(run.time <= c.par, `${c.id} ${who.id} ${run.time.toFixed(1)}s over par ${c.par}`);
    assert.equal(run.result.stars, 3, `${c.id}: clean run inside par is 3 stars`);
  }
  assert.ok(c.par >= 15 && c.par <= 90, `${c.id} par ${c.par}`);
}
assert.deepEqual(duplicates(), [], "no near-identical courses");
console.log(`✓ ${courses.length} park courses driven clean with ${CARS[0].id} and ${longest.id}`);

// Race: distinct non-crossing shapes; the car available at that point wins inside par; rivals keep going.
for (const [i, t] of RACE_TRACKS.entries()) {
  const course = makeRaceCourse(t.id);
  const pts = course.race.loop, L = course.race.loopLength;
  for (let a = 0; a < pts.length; a += 4)
    for (let b = a + 4; b < pts.length; b += 4) {
      const along = Math.min(Math.abs(pts[a].d - pts[b].d), L - Math.abs(pts[a].d - pts[b].d));
      if (along > 90) assert.ok(Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z) > course.race.halfW * 2, `${t.id} folds onto itself`);
    }
  const run = autoRace(course, car(RACE_REF[t.id]));
  assert.equal(run.result?.rank, 1, `${t.id} winnable with ${RACE_REF[t.id]}`);
  assert.equal(run.result.stars, 3, `${t.id} 3 stars inside par`);
  assert.ok(run.result.reward > 0 && RACE_TRACKS[i].laps >= 2, `${t.id} reward and laps`);
  // Let the rivals finish alone: none may stall.
  const idle = new Drive(makeRaceCourse(t.id), CARS[0]);
  for (let k = 0; k < 90 * 45; k++) idle.step(DT, {});
  const before = idle.traffic.map((r) => r.lapDist);
  for (let k = 0; k < 90 * 15; k++) idle.step(DT, {});
  idle.traffic.forEach((r, k) => assert.ok(r.lapDist - before[k] > 150, `${t.id}: rival ${r.name} stuck (${Math.round(r.lapDist - before[k])} m in 15 s)`));
  // Rivals never scale with the player.
  const speeds = (c) => makeRaceCourse(t.id, c).traffic.map((r) => r.speed);
  assert.deepEqual(speeds(carById("volt")), speeds(carById("gt")));
  if (i) assert.ok(course.traffic[0].speed > makeRaceCourse(RACE_TRACKS[i - 1].id).traffic[0].speed, "rivals get faster");
}
assert.ok(autoRace(makeRaceCourse("midye"), CARS[0]).result.rank <= 3, "first track: podium with the stock starter");
console.log("✓ 5 race tracks won with the car available at that point");

// Drag: winnable with a tidy run through Drive's own inputs, and not by holding the throttle.
for (const race of DRAG_RACES) {
  const ref = car(DRAG_REF[race.id].car);
  let result = null;
  const d = new Drive(makeDragCourse(race.id), ref, (type, e) => type === "finish" && (result = e));
  for (let i = 0; i < 90 * 70 && d.status === "run"; i++) {
    const k = proInput(d.drag.me, d.drag.race, d.countdown);
    // Buttons are edge triggered, exactly like a finger tap.
    d.step(DT, { up: k.gas, brake: k.shift, nitro: k.nitro });
  }
  assert.equal(d.status, "won", `${race.id} winnable`);
  assert.ok(result.reward > 0, `${race.id} pays a reward`);
  assert.equal(result.stars, 3, `${race.id}: ${result.dragTime} vs par ${race.par}, ${result.launch}`);
  const lazy = runDrag(race, ref, () => ({ gas: true }));
  assert.ok(lazy.me.finish === null || lazy.me.finish > lazy.rival.finish, `${race.id} must not be won by throttle alone`);
}
console.log("✓ 10 drag races won with the car available at that point; throttle alone never wins");

// Economy: with only two-star parks and event prizes (no quests, achievements or replays) every reference car is affordable in time.
const price = ([id, lv]) => carById(id).price + lv;
let coins = 0;
const owned = new Map([["volt", 0]]);
const buy = ([id, lv], where) => {
  if (!owned.has(id)) { coins -= carById(id).price; owned.set(id, 0); }
  for (let l = owned.get(id); l < lv; l++) coins -= UPGRADE_DEFS.filter((u) => u.key !== "tech").reduce((a, u) => a + u.prices[l], 0);
  owned.set(id, Math.max(lv, owned.get(id)));
  assert.ok(coins >= 0, `cannot afford ${id}+${lv} at ${where} (short ${-coins})`);
};
let race = 0, drag = 0;
courses.forEach((c, i) => {
  coins += 40 + 2 * 25 + i * 6;
  if (race < RACE_TRACKS.length && i + 1 >= RACE_GATE[race]) {
    const id = RACE_TRACKS[race].id;
    buy(RACE_REF[id], id);
    coins += 250 + 80 * race++;
  }
  for (let n = 0; n < 2 && i + 1 >= 8 && drag < DRAG_RACES.length; n++) {
    if (n && i % 2) break;
    const id = DRAG_RACES[drag].id;
    buy(DRAG_REF[id].car, id);
    coins += 130 + 30 * drag++;
  }
});
assert.equal(race, 5);
assert.equal(drag, 10);
console.log(`✓ economy: every gate affordable, ${coins} credits spare at the end`);

// Locks, and migration of an old-campaign save.
const fresh = newSave();
assert.ok(raceLock(fresh, 0) && dragLock(fresh, 0));
const old = { version: 1, coins: 4321, owned: ["volt", "gt", "semi"], car: "gt", selected: 90, records: Array(120).fill({ stars: 3, time: 9 }), ghosts: { 3: { samples: [[0, 0, 0, 0, 0], [1, 0, 0, 1, 0]] } }, mods: { gt: { engine: 2 } }, settings: { sfx: false }, hubStats: { raceWins: 3 }, achievements: ["melon_hero", "first_park"], customCourses: [{ id: "custom_1", name: "Benim", cones: [], obstacles: [] }] };
const moved = validateSave(JSON.parse(JSON.stringify(old)));
assert.equal(moved.version, 2);
assert.equal(moved.coins, 4321);
assert.deepEqual(moved.owned, ["volt", "gt", "semi"]);
assert.equal(moved.car, "gt");
assert.equal(moved.mods.gt.engine, 2);
assert.equal(moved.settings.sfx, false);
assert.equal(moved.customCourses[0].name, "Benim");
assert.deepEqual(moved.achievements, ["first_park"]);
assert.ok(moved.records.length === courses.length && moved.records.every((r) => r.stars === 0));
assert.deepEqual(moved.ghosts, {});
assert.deepEqual(validateSave(JSON.parse(JSON.stringify(moved))), moved, "migration is stable");
moved.race.midye = { stars: 2, time: 40 };
moved.drag.isinma = { stars: 3, time: 8.8 };
const back = validateSave(JSON.parse(JSON.stringify(moved)));
assert.equal(back.race.midye.stars, 2);
assert.equal(back.drag.isinma.time, 8.8);
for (const bad of [null, 5, { version: 9 }, { version: 2, race: 7, drag: { a: null }, records: "x" }]) assert.equal(validateSave(bad).version, 2);
console.log("✓ locks and save migration");
