// Plans every park course, drives it with the real physics and writes src/routes.js (routes + measured par).
import { writeFileSync } from "node:fs";
import { courses, CARS } from "../src/course.js";
import { autoRun } from "../src/autodrive.js";
import { plan, solids } from "./planner.mjs";
import { ROUTES } from "../src/routes.js";
import { packRoutes } from "../src/route_codec.js";

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const volt = CARS[0];
const big = CARS.find((c) => c.id === "van");
const only = process.argv.slice(2);
const out = { ...ROUTES };

function planCourse(course, margin) {
  const legs = [];
  let from = { x: 0, z: 0, h: Math.PI };
  const open = new Set();
  const stage = (to, extra = {}, mark = {}) => {
    const r = plan(solids(course, open), from, to, { margin, forwardOnly: Boolean(course.trailer), kappa: course.trailer || course.ice ? 0.13 : undefined, ...extra });
    if (!r) return false;
    Object.assign(r.legs[r.legs.length - 1], mark);
    legs.push(...r.legs);
    from = r.end;
    return true;
  };
  for (const b of course.buttons || []) {
    if (!stage({ x: b.x, z: b.z, posTol: b.r * 0.6 }, {}, { wait: (b.hold || 0) + (b.hold ? 0.5 : 0) })) return null;
    open.add(b.target);
  }
  for (const e of course.elevators || []) {
    if (!stage({ x: e.x, z: e.z, h: Math.PI, posTol: 0.5, hTol: 0.1 }, {}, { lift: true })) return null;
    from = { x: from.x, z: from.z, h: from.h + (e.rotateDeg * Math.PI) / 180 };
    // The car turns about the table centre.
    const a = (e.rotateDeg * Math.PI) / 180, dx = from.x - e.x, dz = from.z - e.z;
    from.x = e.x + dx * Math.cos(a) + dz * Math.sin(a);
    from.z = e.z - dx * Math.sin(a) + dz * Math.cos(a);
  }
  const g = course.goal;
  const ok = stage({ x: g.x, z: g.z, h: g.h, posTol: course.trailer ? 1.6 : 0.55, latTol: course.trailer ? 0.4 : 0.25, hTol: 0.09, either: !g.oneWay && !course.trailer, reverseEnd: course.reverse });
  return ok ? { legs } : null;
}

// Moving hazards: try short pauses before each metre-stamp of the route until a run is clean.
function withPause(route, atLen, wait) {
  let left = atLen;
  const legs = [];
  let done = false;
  for (const l of route.legs) {
    if (done) { legs.push(l); continue; }
    for (let i = 3; i < l.p.length; i += 3) {
      left -= Math.hypot(l.p[i] - l.p[i - 3], l.p[i + 1] - l.p[i - 2]);
      if (left <= 0 && i < l.p.length - 6) {
        legs.push({ d: l.d, p: l.p.slice(0, i + 3), wait }, { ...l, p: l.p.slice(i) });
        done = true;
        break;
      }
    }
    if (!done) legs.push(l);
  }
  return done ? { legs } : null;
}
const runBoth = (course, route) => {
  const a = autoRun(course, volt, route);
  if (!a.won || a.hits) return { ok: false, a };
  const b = autoRun(course, big, route);
  return { ok: b.won && !b.hits, a, b };
};
function timeHazards(course, route, depth = 0) {
  const base = runBoth(course, route);
  if (base.ok) return { route, run: base };
  if (depth >= 3 || !(course.sweepers || course.traffic)) return null;
  const zs = [...(course.sweepers || []).map((s) => s.z + 6.5), ...(course.traffic || []).map((t) => t.path[0].z + 6)];
  for (const z of zs) {
    // Distance travelled when the route first reaches this stop line.
    let len = 0, stop = null;
    for (const l of route.legs) for (let i = 3; i < l.p.length && stop === null; i += 3) {
      len += Math.hypot(l.p[i] - l.p[i - 3], l.p[i + 1] - l.p[i - 2]);
      if (l.p[i + 1] <= z) stop = len;
    }
    if (stop === null) continue;
    for (let wait = 0.5; wait <= 9; wait += 0.5) {
      const r = withPause(route, stop, wait);
      if (!r) break;
      const res = runBoth(course, r);
      if (res.ok) return { route: r, run: res };
      // Keep a pause that gets further without contact and add the next one behind it.
      if (!res.a.hits && depth < 2) { const deeper = timeHazards(course, r, depth + 1); if (deeper) return deeper; }
    }
  }
  return null;
}

let failed = 0;
for (const course of courses) {
  if (only.length && !only.includes(course.id)) continue;
  const t0 = Date.now();
  let found = null, why = "no path";
  for (const margin of [0.34, 0.24, 0.15]) {
    const route = planCourse(course, margin);
    if (!route) continue;
    found = timeHazards(course, route);
    if (found) break;
    const r = runBoth(course, route);
    const run = r.b || r.a;
    why = `drive failed: won=${run.won} hits=${run.hits} at ${run.drive.x.toFixed(1)},${run.drive.z.toFixed(1)} h=${((run.drive.h * 180) / Math.PI).toFixed(0)} legs=${route.legs.length} margin=${margin} car=${r.b ? "van" : "volt"}`;
  }
  if (!found) { failed++; console.log("✗", course.id, why, `${Date.now() - t0}ms`); delete out[course.id]; continue; }
  const time = Math.max(found.run.a.time, found.run.b.time);
  out[course.id] = { time: +found.run.a.time.toFixed(1), par: Math.ceil(time * 1.45 + 5), legs: found.route.legs };
  console.log("✓", course.id, `auto ${found.run.a.time.toFixed(1)}s par ${out[course.id].par}s legs ${found.route.legs.length} (${Date.now() - t0}ms)`);
  writeFileSync(new URL("../src/routes.js", import.meta.url), `// Generated by scripts/solve.mjs: planned routes, measured autopilot times and par values. Do not edit.\nimport { unpackRoutes } from "./route_codec.js";\nexport const ROUTES = unpackRoutes(${JSON.stringify(packRoutes(out))});\n`);
}
console.log(failed ? `${failed} unsolved` : "all solved");
