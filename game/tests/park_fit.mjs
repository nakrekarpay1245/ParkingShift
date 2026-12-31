// The car you select is the car you drive, in every mode. Oversized cars are shrunk in Park only, and every
// park course must still be completable (clean, no contacts) with each of them, stock and fully upgraded.
import assert from "node:assert/strict";
import { CARS, courses } from "../src/course.js";
import { effectiveCar } from "../src/tuning.js";
import { Drive } from "../src/drive.js";
import { autoRun } from "../src/autodrive.js";
import { fitsPark, parkCar, modelShape } from "../src/park_fit.js";
import { makeRaceCourse, makeDragCourse } from "../src/modes.js";

const max = (c) => effectiveCar(c, { engine: 3, brake: 3, tire: 3, tech: 3, paint: "#d4fa52", rim: "gold", spoiler: true });
const modes = [courses[0], makeRaceCourse(), makeDragCourse()];

for (const base of CARS)
  for (const car of [base, max(base)])
    for (const course of modes) {
      const driven = new Drive(course, car).car;
      const park = (course.mode || "park") === "park";
      for (const k of ["id", "color", "rimHex", "spoiler", "accel", "top", "brake", "grip", "steer", "lights", "sensors"])
        assert.equal(driven[k], car[k], `${car.id} ${course.mode || "park"}: ${k}`);
      if (!park || fitsPark(car)) assert.equal(driven, car, `${car.id}: dimensions unchanged`);
      else {
        assert.ok(fitsPark(driven), `${car.id} fits after scaling`);
        assert.equal(parkCar(driven), driven, "scaling twice changes nothing");
        for (const k of ["width", "length", "wheelbase", "wheelR"]) {
          assert.ok(Math.abs(driven[k] - car[k] * driven.scale) < 1e-9, `${car.id} ${k} scales with the model`);
          assert.ok(Math.abs(modelShape(driven)[k] - car[k]) < 1e-9);
        }
      }
    }
console.log("✓ 54 cars × 3 modes: the selected car, paint and upgrades are what is driven");

// A player can wait for a moving hazard or roll a little further into the bay; the autopilot gets the same.
function* variants({ legs }) {
  yield { legs };
  const first = legs[0], last = legs.at(-1);
  for (const wait of [0.5, 1, 1.5, 2, 3, 4]) yield { legs: [{ d: first.d, p: first.p.slice(0, 3), wait }, ...legs] };
  for (const extra of [0.1, 0.25, 0.4]) {
    const [x, z, h] = last.p.slice(-3);
    yield { legs: [...legs.slice(0, -1), { ...last, p: [...last.p, x + Math.sin(h) * extra * last.d, z + Math.cos(h) * extra * last.d, h] }] };
  }
}
const big = CARS.filter((c) => !fitsPark(c));
for (const base of big)
  for (const car of [base, max(base)])
    for (const course of courses) {
      let ok = false;
      for (const route of variants(course.route)) {
        const run = autoRun(course, car, route);
        if ((ok = run.won && !run.hits)) break;
      }
      assert.ok(ok, `${course.id} not completed cleanly with ${car.id}${car === base ? "" : " (maxed)"}`);
    }
console.log(`✓ all ${courses.length} park courses completed cleanly with all ${big.length} scaled cars, stock and maxed`);
