// Hybrid A* over (x, z, heading) with the largest car allowed on park courses.
// A route that exists proves the passages are wide enough and the goal is reachable.
import { PARK_LIMIT } from "../src/levels.js";

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const KAPPA = 0.172; // tightest curvature asked of the driver (R = 5.8 m)

function corners(x, z, h, w, l) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = fz, rz = -fx;
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + rx * (w / 2) * a + fx * (l / 2) * b, z + rz * (w / 2) * a + fz * (l / 2) * b]);
}
function overlap(a, b) {
  for (const poly of [a, b])
    for (let i = 0; i < 4; i++) {
      const nx = poly[(i + 1) % 4][1] - poly[i][1], nz = poly[i][0] - poly[(i + 1) % 4][0];
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const p of a) { const v = p[0] * nx + p[1] * nz; if (v < a0) a0 = v; if (v > a1) a1 = v; }
      for (const p of b) { const v = p[0] * nx + p[1] * nz; if (v < b0) b0 = v; if (v > b1) b1 = v; }
      if (a1 <= b0 || b1 <= a0) return false;
    }
  return true;
}

/** Static solids of a course as rectangles {c: corners, x, z, r} and circles. */
export function solids(course, openGates = new Set()) {
  const rects = [], circles = [];
  const add = (x, z, h, w, l) => rects.push({ c: corners(x, z, h, w, l), x, z, r: Math.hypot(w, l) / 2 });
  for (const o of [...(course.obstacles || []), ...(course.planWalls || [])]) add(o.x, o.z, 0, o.w, o.l);
  for (const p of course.parkedCars || []) add(p.x, p.z, p.h, p.width || 1.9, p.length || 4.5);
  for (const g of course.gates || []) {
    if (openGates.has(g.id)) continue;
    const dx = g.x2 - g.x1, dz = g.z2 - g.z1;
    add((g.x1 + g.x2) / 2, (g.z1 + g.z2) / 2, Math.atan2(dx, dz), 0.5, Math.hypot(dx, dz));
  }
  for (const c of course.cones || []) circles.push({ x: c.x, z: c.z, r: c.r || 0.27 });
  return { rects, circles, box: course.box };
}

export function collides(world, x, z, h, margin, size = PARK_LIMIT) {
  const w = size.width + margin * 2, l = size.length + margin * 2, r = Math.hypot(w, l) / 2;
  const me = corners(x, z, h, w, l);
  const b = world.box;
  for (const [px, pz] of me) if (px < b.minX || px > b.maxX || pz < b.minZ || pz > b.maxZ) return true;
  const fx = Math.sin(h), fz = Math.cos(h);
  for (const c of world.circles) {
    const dx = c.x - x, dz = c.z - z;
    if (Math.abs(dx * fz - dz * fx) < w / 2 + c.r && Math.abs(dx * fx + dz * fz) < l / 2 + c.r) return true;
  }
  for (const o of world.rects) if (Math.hypot(o.x - x, o.z - z) < o.r + r && overlap(me, o.c)) return true;
  return false;
}

/** 2-D distance field to the target, used as the heuristic. */
function field(world, tx, tz, radius) {
  const C = 0.6, b = world.box, W = Math.ceil((b.maxX - b.minX) / C) + 1, H = Math.ceil((b.maxZ - b.minZ) / C) + 1;
  const free = new Uint8Array(W * H), dist = new Float64Array(W * H).fill(1e6);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = b.minX + i * C, z = b.minZ + j * C;
      free[j * W + i] = collides(world, x, z, 0, 0, { width: radius * 2, length: radius * 2 }) ? 0 : 1;
    }
  const s = Math.round((tz - b.minZ) / C) * W + Math.round((tx - b.minX) / C);
  dist[s] = 0;
  const q = [s];
  for (let k = 0; k < q.length; k++) {
    const c = q[k], i = c % W, j = (c / W) | 0;
    for (const [di, dj, cost] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, -1, 1.41], [1, -1, 1.41], [-1, 1, 1.41]]) {
      const a = i + di, e = j + dj, n = e * W + a;
      if (a < 0 || e < 0 || a >= W || e >= H || !free[n]) continue;
      if (dist[c] + cost * C < dist[n] - 1e-9) { dist[n] = dist[c] + cost * C; q.push(n); }
    }
  }
  return (x, z) => {
    const v = dist[Math.round((z - b.minZ) / C) * W + Math.round((x - b.minX) / C)];
    return v === undefined || v >= 1e6 ? Math.hypot(x - tx, z - tz) * 1.5 : v;
  };
}

class Heap {
  a = [];
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= n.f) break; a[i] = a[p]; i = p; } a[i] = n; }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].f < a[c].f) c++; if (a[c].f >= last.f) break; a[i] = a[c]; i = c; } a[i] = last; }
    return top;
  }
}

/**
 * from {x,z,h}; to {x,z,h?,posTol,hTol,either?, reverseEnd?}. Returns [{d, p:[x,z,h...]}] or null.
 */
export function plan(world, from, to, { margin = 0.24, kappa = KAPPA, forwardOnly = false, reverseOnly = false, maxNodes = 400000 } = {}) {
  const h2 = field(world, to.x, to.z, 1.0);
  const open = new Heap(), seen = new Map();
  const STEP = 0.7, SUB = 4;
  const key = (n) => `${Math.round(n.x / 0.35)},${Math.round(n.z / 0.35)},${Math.round(wrap(n.h) / (Math.PI / 36))},${n.d}`;
  open.push({ x: from.x, z: from.z, h: from.h, d: 0, k: 0, g: 0, f: h2(from.x, from.z), parent: null, pts: [] });
  const dirs = forwardOnly ? [1] : reverseOnly ? [-1] : [1, -1];
  let count = 0;
  while (open.a.length && count++ < maxNodes) {
    const n = open.pop();
    const dp = Math.hypot(n.x - to.x, n.z - to.z);
    if (n.parent && dp < to.posTol) {
      let ok = to.h === undefined;
      if (!ok) {
        let e = Math.abs(wrap(n.h - to.h));
        if (to.either) e = Math.min(e, Math.PI - e);
        // Lateral offset matters more than how deep the car stops in the bay.
        const lat = Math.abs((n.x - to.x) * Math.cos(to.h) - (n.z - to.z) * Math.sin(to.h));
        ok = e < to.hTol && lat < (to.latTol ?? to.posTol) && (!to.reverseEnd || n.d === -1);
      }
      if (ok) return unwind(n, from);
    }
    const k0 = key(n);
    if (n.parent && seen.get(k0) < n.g - 1e-6) continue;
    for (const d of dirs)
      for (const s of [-1, -0.5, 0, 0.5, 1]) {
        let { x, z, h } = n;
        const pts = [];
        let bad = false;
        const near = Math.hypot(x - to.x, z - to.z) < 3;
        const len = near ? STEP / 2 : STEP;
        for (let i = 0; i < SUB && !bad; i++) {
          const ds = (len / SUB) * d, dh = s * kappa * ds;
          x += Math.sin(h + dh / 2) * ds;
          z += Math.cos(h + dh / 2) * ds;
          h += dh;
          pts.push(x, z, h);
          if (i % 2 === 1 && collides(world, x, z, h, margin)) bad = true;
        }
        if (bad) continue;
        const g = n.g + len * (d < 0 ? 1.15 : 1) + (n.d && n.d !== d ? 4 : 0) + Math.abs(s - n.k) * 0.15 + Math.abs(s) * 0.05;
        const next = { x, z, h, d, k: s, g, parent: n, pts };
        const kk = key(next);
        if (seen.has(kk) && seen.get(kk) <= g) continue;
        seen.set(kk, g);
        next.f = g + h2(x, z) * 1.6 + (to.h !== undefined && dp < 8 ? Math.abs(wrap(h - to.h)) * (to.either ? 0 : 1.2) : 0);
        open.push(next);
      }
  }
  return null;
}

function unwind(node, from) {
  const chain = [];
  for (let n = node; n.parent; n = n.parent) chain.push(n);
  chain.reverse();
  const legs = [];
  let prev = [from.x, from.z, from.h];
  for (const n of chain) {
    let leg = legs[legs.length - 1];
    if (!leg || leg.d !== n.d) legs.push((leg = { d: n.d, p: [...prev] }));
    leg.p.push(...n.pts);
    prev = n.pts.slice(-3);
  }
  for (const l of legs) l.p = l.p.map((v) => Math.round(v * 1000) / 1000);
  return { legs, end: { x: node.x, z: node.z, h: node.h } };
}
