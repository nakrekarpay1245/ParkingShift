// Cheaper ink hulls (docs/PERF.md). A hull shares its paint mesh's vertices but gets its own index:
// hidden triangles with no ink width are left out, and the outlines of tiny parts are put last so the
// medium and low tiers can skip them with a draw range.
import * as T from "three";

const TINY = 0.45; // metres, largest side of a connected part

function trim(geo) {
  const pos = geo.attributes.position, ink = geo.attributes.aInk, index = geo.index;
  const count = index ? index.count : pos.count;
  const at = index ? (i) => index.array[i] : (i) => i;
  const n = pos.count, parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const join = (a, b) => (parent[find(a)] = find(b));
  // Weld coincident corners so that one solid is one part.
  const first = new Map(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const key = (Math.round(pos.getX(i) * 200) * 73856093) + "," + (Math.round(pos.getY(i) * 200) * 19349663 + Math.round(pos.getZ(i) * 200));
    const seen = first.get(key);
    weld[i] = seen ?? i;
    if (seen === undefined) first.set(key, i);
    else join(i, seen);
  }
  for (let i = 0; i < count; i += 3) (join(at(i), at(i + 1)), join(at(i + 1), at(i + 2)));
  // A zero-width triangle is only invisible on a closed solid. On flat or open shapes (flags, decals, tent
  // skirts) it is part of the picture, so those are kept exactly as they were.
  const faces = new Map(), edges = new Map(), open = new Uint8Array(n);
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const faceKey = (i) => [weld[at(i)], weld[at(i + 1)], weld[at(i + 2)]].sort((a, b) => a - b).join();
  const edgeKey = (a, b) => (weld[a] < weld[b] ? weld[a] * n + weld[b] : weld[b] * n + weld[a]);
  for (let i = 0; i < count; i += 3) {
    bump(faces, faceKey(i));
    for (let j = 0; j < 3; j++) bump(edges, edgeKey(at(i + j), at(i + ((j + 1) % 3))));
  }
  for (let i = 0; i < count; i += 3)
    for (let j = 0; j < 3; j++) if (edges.get(edgeKey(at(i + j), at(i + ((j + 1) % 3)))) === 1) open[find(at(i))] = 1;
  const box = new Float32Array(n * 6).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const r = find(i) * 6, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    box[r] = Math.min(box[r], x), box[r + 1] = Math.min(box[r + 1], y), box[r + 2] = Math.min(box[r + 2], z);
    // maxima are stored negated so one fill value serves both
    box[r + 3] = Math.min(box[r + 3], -x), box[r + 4] = Math.min(box[r + 4], -y), box[r + 5] = Math.min(box[r + 5], -z);
  }
  const big = [], tiny = [];
  const bare = (v) => ink.getX(v) === 0 && ink.getY(v) === 0 && ink.getZ(v) === 0;
  for (let i = 0; i < count; i += 3) {
    const a = at(i), b = at(i + 1), c = at(i + 2);
    if (bare(a) && bare(b) && bare(c) && !open[find(a)] && faces.get(faceKey(i)) < 2) continue;
    const r = find(a) * 6;
    const size = Math.max(-box[r + 3] - box[r], -box[r + 4] - box[r + 1], -box[r + 5] - box[r + 2]);
    (size < TINY ? tiny : big).push(a, b, c);
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", pos);
  out.setAttribute("aInk", ink);
  if (geo.attributes.normal) out.setAttribute("normal", geo.attributes.normal);
  out.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(big.concat(tiny)) : new Uint16Array(big.concat(tiny)), 1));
  geo.boundingBox || geo.computeBoundingBox();
  geo.boundingSphere || geo.computeBoundingSphere();
  out.boundingBox = geo.boundingBox.clone();
  out.boundingSphere = geo.boundingSphere.clone();
  out.userData = { big: big.length, all: big.length + tiny.length };
  return out;
}

/** Returns the trimmed hull geometries, for setHullDetail. */
export function trimHulls(scene) {
  const made = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.aInk || o.material.side !== T.BackSide) return;
    let hull = made.get(o.geometry);
    if (!hull) made.set(o.geometry, (hull = trim(o.geometry)));
    o.geometry = hull;
  });
  return [...made.values()];
}

export function setHullDetail(hulls, full) {
  for (const g of hulls) g.setDrawRange(0, full ? g.userData.all : g.userData.big);
}
