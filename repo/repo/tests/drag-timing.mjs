// Every shift window and gap, for every car, race, gear and upgrade level, is at least 5x the old physics.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allTimes } from "../scripts/drag-timing.mjs";

const before = JSON.parse(readFileSync(new URL("../scripts/drag-timing-before.json", import.meta.url)));
const now = allTimes();
assert.deepEqual(Object.keys(now), Object.keys(before));
const names = ["gap between shifts", "perfect window", "good window"];
let least = Infinity;
for (const [key, gears] of Object.entries(now))
  gears.forEach((g, i) => g.forEach((v, j) => {
    assert.ok(before[key][i][j] > 0, `${key} G${i + 1} has no baseline`);
    least = Math.min(least, v / before[key][i][j]);
    assert.ok(v >= 5 * before[key][i][j], `${key} G${i + 1} ${names[j]}: ${before[key][i][j]} s → ${v} s is less than 5x`);
  }));
console.log(`✓ drag gaps and shift windows are at least ${least.toFixed(2)}x longer for every car, race and gear`);

// Old saves keep their drag and race stars; times from the old physics are dropped once, new ones are kept.
const { newSave, validateSave } = await import("../src/course.js");
const old = { ...newSave(), coins: 77, drag: { isinma: { stars: 3, time: 8.8 } }, race: { midye: { stars: 2, time: 40 } } };
delete old.simRev;
const moved = validateSave(JSON.parse(JSON.stringify(old)));
assert.equal(moved.coins, 77);
assert.deepEqual([moved.drag.isinma, moved.race.midye], [{ stars: 3, time: null }, { stars: 2, time: null }]);
moved.drag.isinma.time = 27.5;
assert.equal(validateSave(JSON.parse(JSON.stringify(moved))).drag.isinma.time, 27.5);
console.log("✓ old saves keep stars; stale race/drag times are cleared once");
