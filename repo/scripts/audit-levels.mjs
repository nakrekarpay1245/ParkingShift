// Layout audit: overlap at spawn/goal, unreachable goals, narrow passages and near-duplicate courses.
import { fileURLToPath } from "node:url";
import { courses } from "../src/course.js";
import { solids, collides } from "./planner.mjs";

export function auditCourse(c) {
  const problems = [];
  const all = new Set((c.gates || []).map((g) => g.id));
  const world = solids(c, all);
  if (collides(solids(c), 0, 0, Math.PI, 0.15)) problems.push("spawn overlaps");
  if (collides(world, c.goal.x, c.goal.z, c.goal.h, c.trailer ? 0 : 0.05)) problems.push("goal overlaps");
  if (!c.route) return [...problems, "no route: goal unreachable"];
  // The whole planned path must clear the widest allowed car (turntables rotate the car, so legs are checked separately).
  let narrow = 0;
  for (const leg of c.route.legs)
    for (let i = 0; i < leg.p.length; i += 3) if (collides(world, leg.p[i], leg.p[i + 1], leg.p[i + 2], 0.12)) narrow++;
  if (narrow) problems.push(`passage too narrow at ${narrow} route points`);
  const last = c.route.legs.at(-1).p;
  if (Math.hypot(last.at(-3) - c.goal.x, last.at(-2) - c.goal.z) > 1.8) problems.push("route does not end in the goal");
  return problems;
}

/** Features of a layout on a coarse grid; mirrored copies count as duplicates too. */
function features(c, mirror) {
  const set = new Set();
  const key = (t, x, z) => `${t}:${Math.round((mirror * x) / 2.5)}:${Math.round(z / 2.5)}`;
  for (const o of c.obstacles) set.add(key("o", o.x, o.z));
  for (const o of c.cones) set.add(key("c", o.x, o.z));
  for (const o of c.parkedCars) set.add(key("p", o.x, o.z));
  for (const k of ["buttons", "sweepers", "elevators", "ramps", "oilPatches"]) for (const o of c[k] || []) set.add(key(k, o.x, o.z));
  set.add(key("goal", c.goal.x, c.goal.z));
  return set;
}
export function duplicates(limit = 0.6, list = courses) {
  const out = [];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      for (const mirror of [1, -1]) {
        const a = features(list[i], 1), b = features(list[j], mirror);
        const shared = [...a].filter((k) => b.has(k)).length;
        if (shared / (a.size + b.size - shared) >= limit) out.push([list[i].id, list[j].id]);
      }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const c of courses) console.log(c.num, c.id, c.par + "s", auditCourse(c).join("; ") || "ok");
  console.log("duplicates", JSON.stringify(duplicates()));
}
