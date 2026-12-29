// Static level audit: footprint fit, blocked start/goal, unreachable targets,
// gate deadlocks and near-duplicate courses. Run: node scripts/audit-levels.mjs
import { fileURLToPath } from "node:url";
import { courses, CARS, ORDER } from "../src/course.js";

const rectCorners = (x, z, h, w, l) => {
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [
    x + (rx * a * w) / 2 + (fx * b * l) / 2,
    z + (rz * a * w) / 2 + (fz * b * l) / 2,
  ]);
};
const overlap = (A, B) => {
  for (const P of [A, B])
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % 4];
      const nx = z2 - z1, nz = x1 - x2;
      const pa = A.map(([x, z]) => x * nx + z * nz), pb = B.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  return true;
};
const gateRect = (g) =>
  rectCorners(
    (g.x1 + g.x2) / 2, (g.z1 + g.z2) / 2, Math.atan2(g.x2 - g.x1, g.z2 - g.z1),
    0.34, Math.hypot(g.x2 - g.x1, g.z2 - g.z1),
  );
const solids = (c) => [
  ...(c.obstacles || []).map((o) => rectCorners(o.x, o.z, 0, o.w, o.round ? o.w : o.l)),
  ...(c.cones || []).map((o) => rectCorners(o.x, o.z, 0, 0.5, 0.5)),
  ...(c.parkedCars || []).map((p) => rectCorners(p.x, p.z, p.h || 0, p.width || 1.9, p.length || 4.4)),
];

export const startPose = (c) => ({
  x: c.startX || 0,
  z: c.startZ || 0,
  h: c.startH !== undefined ? c.startH : c.reverse ? 0 : Math.PI,
  y: c.startY || 0,
});

const is3D = (c) => Boolean(c.elevators || c.ramps || c.water || c.startY || c.decks);

// 2D flood fill with an inflated compact car. Gates open once their button is
// reachable, so a button locked behind its own gate is reported as a deadlock.
export function reachability(c, radius = 0.98, step = 0.4) {
  const b = c.box, W = Math.ceil((b.maxX - b.minX) / step), H = Math.ceil((b.maxZ - b.minZ) / step);
  const open = new Set();
  const circles = (c.cones || []).map((o) => [o.x, o.z, 0.27]);
  const boxes = [
    ...(c.obstacles || []).map((o) => ({ x: o.x, z: o.z, h: 0, w: o.w, l: o.round ? o.w : o.l })),
    ...(c.parkedCars || []).map((p) => ({ x: p.x, z: p.z, h: p.h || 0, w: p.width || 1.9, l: p.length || 4.4 })),
  ];
  const gateBoxes = (c.gates || []).map((g) => ({
    id: g.id,
    x: (g.x1 + g.x2) / 2, z: (g.z1 + g.z2) / 2, h: Math.atan2(g.x2 - g.x1, g.z2 - g.z1),
    w: 0.34, l: Math.hypot(g.x2 - g.x1, g.z2 - g.z1),
  }));
  const near = (x, z, o) => {
    const dx = x - o.x, dz = z - o.z, cs = Math.cos(o.h), sn = Math.sin(o.h);
    const lx = Math.abs(dx * cs - dz * sn), lz = Math.abs(dx * sn + dz * cs);
    return Math.hypot(Math.max(0, lx - o.w / 2), Math.max(0, lz - o.l / 2)) < radius;
  };
  const flood = () => {
    const seen = new Uint8Array(W * H);
    const s = startPose(c);
    const q = [[Math.floor((s.x - b.minX) / step), Math.floor((s.z - b.minZ) / step)]];
    while (q.length) {
      const [i, j] = q.pop();
      if (i < 0 || j < 0 || i >= W || j >= H || seen[j * W + i]) continue;
      const x = b.minX + (i + 0.5) * step, z = b.minZ + (j + 0.5) * step;
      if (circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < radius + r - 0.2)) continue;
      if (boxes.some((o) => near(x, z, o))) continue;
      if (gateBoxes.some((o) => !open.has(o.id) && near(x, z, o))) continue;
      seen[j * W + i] = 1;
      q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    return (p, r = 1) => {
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++)
          if (seen[j * W + i] && Math.hypot(b.minX + (i + 0.5) * step - p.x, b.minZ + (j + 0.5) * step - p.z) <= r)
            return true;
      return false;
    };
  };
  // Gates without a button are opened by objectives (balloons, coins...).
  const buttonTargets = new Set((c.buttons || []).map((x) => x.target));
  for (const g of c.gates || []) if (!buttonTargets.has(g.id)) open.add(g.id);
  let reach = flood();
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const bt of c.buttons || [])
      if (!open.has(bt.target) && reach(bt, bt.r)) {
        open.add(bt.target);
        changed = true;
      }
    if (!changed) break;
    reach = flood();
  }
  const problems = [];
  const want = (label, p, r) => {
    if (!reach(p, r)) problems.push(`unreachable ${label} at ${p.x},${p.z}`);
  };
  want("goal", c.goal, 1);
  for (const bt of c.buttons || []) want(`button ${bt.id}`, bt, bt.r);
  for (const [key, r] of [["coinPickups", 1.2], ["barrels", 1.6], ["photoZones", 2], ["valetPoints", 2]])
    for (const p of c[key] || []) want(key, p, p.r || r);
  if (c.chargeZone) want("chargeZone", c.chargeZone, c.chargeZone.r);
  if (c.washZone) want("washZone", c.washZone, 2);
  return problems;
}

export function auditCourse(c) {
  const problems = [];
  const big = {
    w: Math.max(...CARS.map((x) => x.width)),
    l: Math.max(...CARS.map((x) => x.length)),
  };
  const g = c.goal;
  if (g.width < big.w + 0.3 || g.length < big.l + 0.3) problems.push("goal too small for the largest car");
  const goalRect = rectCorners(g.x, g.z, g.h, g.width - 0.2, g.length - 0.2);
  const s = startPose(c);
  const startRect = rectCorners(s.x, s.z, s.h, big.w, big.l);
  if ((g.y || 0) < 0.5)
    for (const o of solids(c)) if (overlap(goalRect, o)) { problems.push("solid object inside goal"); break; }
  if (s.y < 0.5) {
    for (const o of solids(c)) if (overlap(startRect, o)) { problems.push("largest car spawns inside a solid"); break; }
    for (const gt of c.gates || [])
      if (overlap(startRect, gateRect(gt))) problems.push("largest car spawns inside a gate");
  }
  if (!is3D(c)) problems.push(...reachability(c));
  return problems;
}

// Geometry signature used to find courses that play the same.
export function similarity(a, b) {
  const items = (c) => [
    `goal:${Math.round(c.goal.x / 2)},${Math.round(c.goal.z / 3)}`,
    ...["obstacles", "cones", "parkedCars", "buttons", "coinPickups", "barrels", "traffic", "sweepers", "ramps", "elevators", "photoZones", "conveyors", "oilPatches", "bumps", "turntables", "ferries", "boostPads", "valetPoints"]
      .flatMap((k) => (c[k] || []).map((o) => `${k}:${Math.round((o.x ?? o.path?.[0].x ?? 0) / 2)},${Math.round((o.z ?? o.path?.[0].z ?? 0) / 2)}`)),
    ...["balloons", "cargo", "trailer", "ice", "weather", "noBrakes", "oneHit", "timeLimit", "fuelLimit", "vipSmooth", "washZone", "chargeZone", "reverse"]
      .filter((k) => c[k]).map((k) => `rule:${k}:${k === "weather" ? c[k] : ""}`),
    ...(c.plaza ? [] : c.segments.map((x, i) => `seg${i}:${x.join("/")}`)),
  ];
  const A = new Set(items(a)), B = new Set(items(b));
  let shared = 0;
  for (const x of A) if (B.has(x)) shared++;
  return shared / (A.size + B.size - shared);
}

export function duplicates(threshold = 0.75) {
  const out = [];
  for (let i = 0; i < courses.length; i++)
    for (let j = i + 1; j < courses.length; j++) {
      const s = similarity(courses[i], courses[j]);
      if (s >= threshold) out.push([i + 1, j + 1, +s.toFixed(2)]);
    }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  for (const c of courses) {
    const p = auditCourse(c);
    if (p.length) {
      bad++;
      console.log(`#${c.i + 1} ${c.name} [${c.mech}]: ${[...new Set(p)].join("; ")}`);
    }
  }
  console.log(`${courses.length} courses, ${bad} with findings, ${courses.filter(is3D).length} multi-level (reachability not checked)`);
  console.log("near-duplicates:", JSON.stringify(duplicates(0.65)));
  console.log("difficulty in play order:", ORDER.map((i) => courses[i].diff).join(""));
}
