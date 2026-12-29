// Seconds between shifts and length of the perfect / good shift windows, for every car, race and gear.
// node scripts/drag-timing.mjs [--write]   (--write regenerates docs/DRAG_TIMING.md from scripts/drag-timing-before.json)
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { CARS } from "../src/course.js";
import { effectiveCar } from "../src/tuning.js";
import { DRAG_RACES, stepRunner, newRunner, LAUNCH, SHIFT_PERFECT, SHIFT_GOOD } from "../src/drag.js";

const DT = 1 / 1440;
/** For gears 1-4: [seconds from the green (or the last shift) to the middle of the perfect band, perfect window, good window]. */
export function gearTimes(race, car) {
  const far = { ...race, dist: 1e9 };
  const s = newRunner();
  s.rev = LAUNCH;
  const out = [];
  for (let gear = 0; gear < 4; gear++) {
    // Probe: hold this gear and time how long the needle stays in each band.
    const probe = { ...s };
    let perfect = 0, good = 0;
    for (let t = 0; t < 90 && probe.rpm <= SHIFT_PERFECT[1]; t += DT) {
      stepRunner(probe, { gas: true }, car, far, true, DT);
      if (probe.rpm >= SHIFT_GOOD) good += DT;
      if (probe.rpm >= SHIFT_PERFECT[0] && probe.rpm <= SHIFT_PERFECT[1]) perfect += DT;
    }
    // Real run: shift at 0.9.
    let t = 0;
    while (s.rpm < 0.9 && t < 90) { stepRunner(s, { gas: true }, car, far, true, DT); t += DT; }
    out.push([t, perfect, good]);
    stepRunner(s, { gas: true, shift: true }, car, far, true, DT);
  }
  return out;
}

export function allTimes() {
  const out = {};
  for (const race of DRAG_RACES)
    for (const car of CARS)
      for (const lv of [0, 3])
        out[`${race.id}|${car.id}|${lv}`] = gearTimes(race, effectiveCar(car, { engine: lv, brake: lv, tire: lv, tech: 0 })).map((g) => g.map((v) => +v.toFixed(3)));
  return out;
}

function writeDoc(now) {
  const old = JSON.parse(readFileSync(new URL("./drag-timing-before.json", import.meta.url)));
  // Gear timing depends only on the car and the slope; check that and group the races accordingly.
  const groups = new Map();
  for (const race of DRAG_RACES) {
    const sig = CARS.map((c) => JSON.stringify([now[`${race.id}|${c.id}|0`], now[`${race.id}|${c.id}|3`]])).join();
    if (!groups.has(sig)) groups.set(sig, []);
    groups.get(sig).push(race);
  }
  const f = (v) => v.toFixed(2);
  let md = "# Drag vites süreleri (saniye)\n\n`node scripts/drag-timing.mjs --write` ile üretilir. Her hücre **eski → yeni**. *Ara*: yeşil ışıktan / önceki vitesten ibrenin 0,90'a gelmesine; *Mük.*: ibrenin mükemmel bantta (0,86–0,95) kaldığı süre; *İyi*: 0,76'dan 0,95'e kadar kaldığı süre. Nitrosuz, kusursuz kalkışla ölçülür. G1 = 1→2 geçişi.\n";
  const gears = ["G1", "G2", "G3", "G4"];
  const min = gears.map(() => [Infinity, Infinity, Infinity]), max = gears.map(() => [0, 0, 0]), ratio = [Infinity, Infinity, Infinity];
  for (const races of groups.values()) {
    md += `\n## ${races.map((r) => r.name).join(", ")}\n\n| Araç | Sv | ${gears.flatMap((g) => [g + " ara", g + " mük.", g + " iyi"]).join(" | ")} |\n|---|---|${"---|".repeat(12)}\n`;
    for (const c of CARS)
      for (const lv of [0, 3]) {
        const key = `${races[0].id}|${c.id}|${lv}`;
        md += `| ${c.name} | ${lv} | ${now[key].flatMap((g, i) => g.map((v, j) => {
          min[i][j] = Math.min(min[i][j], v); max[i][j] = Math.max(max[i][j], v); ratio[j] = Math.min(ratio[j], v / old[key][i][j]);
          return `${f(old[key][i][j])} → ${f(v)}`;
        })).join(" | ")} |\n`;
      }
  }
  md += `\n## Özet (bütün araçlar ve yarışlar, yeni fizik)\n\n| Vites | Ara | Mükemmel pencere | İyi pencere |\n|---|---|---|---|\n${gears.map((g, i) => `| ${g} | ${[0, 1, 2].map((j) => `${f(min[i][j])}–${f(max[i][j])} s`).join(" | ")} |`).join("\n")}\n\nEn küçük uzama katsayısı: ara ×${f(ratio[0])}, mükemmel ×${f(ratio[1])}, iyi ×${f(ratio[2])}.\n`;
  writeFileSync(new URL("../docs/DRAG_TIMING.md", import.meta.url), md);
  console.log(md.slice(md.indexOf("## Özet")), groups.size);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const now = allTimes();
  if (process.argv[2] === "--baseline") writeFileSync(new URL("./drag-timing-before.json", import.meta.url), JSON.stringify(now));
  else if (process.argv[2] === "--write") writeDoc(now);
}
