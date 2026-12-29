// The world as six painted districts. Each course group gets its own place, ground, skyline and
// small stories. All static art is vertex-painted and merged into a handful of draw calls.
import * as T from "three";
import { Kit, C, inkMat, paintMat } from "./art.js";

export const DISTRICTS = {
  mahalle: { name: "MAHALLE PAZARI", sky: "#f3c9a8", ground: "#d9bb98", joint: "#b89676", pattern: "cobble", lot: "#746879", curb: ["#fff1d0", "#d9463e"], fence: "#3f7f78" },
  liman: { name: "ESKİ LİMAN", sky: "#a9d6e2", ground: "#b8b0b2", joint: "#928a96", pattern: "slab", lot: "#5f6680", curb: ["#fff1d0", "#2f5f9a"], fence: "#35587e" },
  sanayi: { name: "SANAYİ SİTESİ", sky: "#e9b98a", ground: "#a99291", joint: "#86727a", pattern: "slab", lot: "#696170", curb: ["#f7bd2c", "#453b52"], fence: "#8a5532" },
  lunapark: { name: "LUNAPARK", sky: "#b9a6dc", ground: "#8fbb78", joint: "#76a566", pattern: "confetti", lot: "#6d5d85", curb: ["#fff1d0", "#e0528c"], fence: "#e0528c" },
  sahil: { name: "SAHİL YOLU", sky: "#bfe6e4", ground: "#efd59c", joint: "#d9b87a", pattern: "sand", lot: "#857782", curb: ["#fff1d0", "#2f9e98"], fence: "#b9773f" },
  kar: { name: "KARLI TEPE", sky: "#cfdcf3", ground: "#e9eefb", joint: "#c4d0ea", pattern: "sand", lot: "#8098bd", curb: ["#ffffff", "#c8323f"], fence: "#8a5532" },
};

const BY_MECH = {
  classic: "mahalle", gate: "mahalle", cargo: "liman", constraint: "liman", weather: "liman", ramp: "sanayi",
  elevator: "sanayi", garage: "sanayi", blitz: "sanayi", balloon: "lunapark", special: "lunapark", trailer: "sahil", combo: "sahil",
};

export function districtFor(course) {
  let key = BY_MECH[course.mech] || "mahalle";
  if (course.mode === "drag" || course.mode === "stunt") key = "lunapark";
  if (course.mode === "city" || course.mode === "taxi") key = "mahalle";
  if (course.mode === "race") key = "sahil";
  if (course.ice) key = "kar";
  return { key, ...DISTRICTS[key] };
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function groundTexture(d, repeatX, repeatZ) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d"), r = rng(77);
  g.fillStyle = d.ground;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = g.fillStyle = d.joint;
  g.lineWidth = 3;
  g.lineCap = "round";
  if (d.pattern === "cobble") {
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 9; x++) {
        g.beginPath();
        g.roundRect(x * 32 + (y % 2) * 16 + 3, y * 32 + 3, 26 + r() * 3, 26 + r() * 3, 9);
        g.stroke();
      }
  } else if (d.pattern === "slab") {
    for (let i = 0; i <= 2; i++) {
      g.fillRect(i * 128 - 2, 0, 4, 256);
      g.fillRect(0, i * 128 - 2, 256, 4);
    }
    for (let i = 0; i < 26; i++) g.fillRect(r() * 250, r() * 250, 2 + r() * 12, 3);
  } else if (d.pattern === "confetti") {
    for (let i = 0; i < 130; i++) {
      g.fillStyle = i % 9 === 0 ? ["#fff1d0", "#f7bd2c", "#e0528c"][i % 3] : d.joint;
      const x = r() * 250, y = r() * 250;
      g.fillRect(x, y, 4, i % 9 ? 10 : 4);
    }
  } else {
    for (let i = 0; i < 150; i++) g.fillRect(r() * 250, r() * 250, 3, 3);
    for (let i = 0; i < 9; i++) {
      const x = r() * 220, y = r() * 230;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 14, y - 8, x + 30, y);
      g.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeatX, repeatZ);
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- props ----
const flat = 0; // square edges keep static props cheap
const WALLS = ["#f2a65a", "#8fd0c0", "#f4d58d", "#e98a84", "#a9b8e8", "#c9a0d8"];

function house(k, x, z, w, h, d, wall, roof, r) {
  k.box([x, h / 2 - 0.3, z], [w, h, d], wall, flat);
  k.add(new T.CylinderGeometry(1, 1, w + 0.3, 3, 1), roof, { at: [x, h + 0.22, z], rot: [0, 0, Math.PI / 2], scale: [1, 1, (d + 0.5) / 1.73], crease: 0.3 });
  k.box([x + w * 0.28, h + 0.75, z - d * 0.15], [0.38, 0.9, 0.38], C.woodDark, flat);
  const f = z + d / 2 + 0.02, cols = Math.max(2, Math.round(w / 1.4));
  for (let row = 0; row < (h > 4 ? 2 : 1); row++)
    for (let i = 0; i < cols; i++) {
      const wx = x - w / 2 + (w * (i + 0.5)) / cols, wy = 2.45 + row * 1.45;
      k.box([wx, wy, f], [0.7, 0.86, 0.06], C.cream, flat, { ink: false });
      k.box([wx, wy, f + 0.035], [0.54, 0.7, 0.02], r() < 0.3 ? C.lamp : C.glass, flat, { ink: false });
      if (r() < 0.4) k.box([wx, wy - 0.48, f + 0.14], [0.78, 0.14, 0.24], C.wood, flat).ball([wx - 0.18, wy - 0.34, f + 0.14], 0.14, C.leaf).ball([wx + 0.16, wy - 0.34, f + 0.14], 0.15, C.red);
    }
  k.box([x - w * 0.18, 0.55, f], [0.9, 1.7, 0.07], C.woodDark, flat);
  const stripe = r() < 0.5 ? C.red : C.teal;
  for (let i = 0; i < 6; i++) k.box([x - w / 2 + (w * (i + 0.5)) / 6, 1.6, f + 0.45], [w / 6, 0.09, 0.95], i % 2 ? C.cream : stripe, flat, { rot: [0.32, 0, 0] });
}
function tree(k, x, z, s, leaf = C.leaf) {
  k.cyl([x, 0.8 * s - 0.3, z], 0.17 * s, 1.6 * s, C.woodDark, "y", { seg: 7 });
  k.ball([x, 2.1 * s, z], 1.0 * s, leaf).ball([x - 0.65 * s, 1.75 * s, z + 0.2], 0.68 * s, leaf).ball([x + 0.6 * s, 1.8 * s, z - 0.15], 0.72 * s, leaf);
}
function pine(k, x, z, s) {
  k.cyl([x, 0.1, z], 0.18 * s, 0.8, C.woodDark, "y", { seg: 7 });
  for (let i = 0; i < 3; i++) {
    k.cyl([x, (0.8 + i * 0.72) * s, z], (1.15 - i * 0.28) * s, 0.95 * s, "#3f7868", "y", { r2: 0.1, seg: 8, crease: 0.4 });
    k.cyl([x, (1.14 + i * 0.72) * s, z], (0.48 - i * 0.1) * s, 0.34 * s, C.white, "y", { r2: 0.04, seg: 8, ink: false });
  }
}
function palm(k, x, z, s) {
  k.tube([[x, -0.3, z], [x + 0.15 * s, 1.2 * s, z], [x + 0.45 * s, 2.5 * s, z]], 0.15 * s, C.wood);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.ball([x + 0.45 * s + Math.cos(a) * 0.7 * s, 2.5 * s - 0.12, z + Math.sin(a) * 0.7 * s], 0.8 * s, C.leaf, [1, 0.14, 0.36], {});
  }
  k.ball([x + 0.45 * s, 2.45 * s, z], 0.22 * s, C.woodDark);
}
function crates(k, x, z, r, y = -0.3) {
  const fruit = [C.red, C.orange, C.leaf, C.yellow, C.plum][(r() * 5) | 0];
  k.box([x, y + 0.3, z], [0.8, 0.55, 0.7], C.wood, flat);
  k.box([x, y + 0.36, z], [0.83, 0.09, 0.73], C.woodDark, flat);
  for (let i = 0; i < 4; i++) k.ball([x + (i % 2 - 0.5) * 0.36, y + 0.62, z + (i > 1 ? 0.15 : -0.15)], 0.16, fruit, null, { seg: 8 });
}
function cat(k, x, y, z, color) {
  k.ball([x, y + 0.18, z], 0.2, color, [1, 0.85, 1.35]).ball([x, y + 0.45, z + 0.2], 0.15, color);
  for (const s of [-1, 1]) k.cyl([x + s * 0.08, y + 0.61, z + 0.2], 0.055, 0.12, color, "y", { r2: 0.005, seg: 4 }).ball([x + s * 0.05, y + 0.47, z + 0.34], 0.02, C.ink, null, { ink: false });
  k.tube([[x, y + 0.15, z - 0.24], [x + 0.2, y + 0.2, z - 0.4], [x + 0.22, y + 0.46, z - 0.42]], 0.04, color);
}
function person(k, x, z, shirt, y = -0.3) {
  k.cyl([x, y + 0.3, z], 0.17, 0.6, C.trim, "y", { seg: 8 }).cyl([x, y + 0.9, z], 0.26, 0.64, shirt, "y", { r2: 0.18, seg: 8 }).ball([x, y + 1.42, z], 0.22, C.skin).ball([x, y + 1.55, z - 0.04], 0.23, C.woodDark, [1, 0.7, 1]);
}
function umbrella(k, x, z, a, b) {
  k.cyl([x, 0.7, z], 0.04, 2.0, C.cream, "y", { seg: 6 });
  for (let i = 0; i < 8; i++) k.add(new T.ConeGeometry(1.15, 0.5, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? a : b, { at: [x, 1.78, z], crease: 0.2, ink: false });
  k.ball([x, 2.08, z], 0.09, a);
}
function bench(k, x, z, turn) {
  k.box([x, 0.18, z], turn ? [0.55, 0.1, 1.6] : [1.6, 0.1, 0.55], C.wood, flat);
  k.box([x + (turn ? 0.27 : 0), 0.5, z + (turn ? 0 : 0.27)], turn ? [0.08, 0.36, 1.6] : [1.6, 0.36, 0.08], C.wood, flat);
  for (const s of [-0.65, 0.65]) k.box([x + (turn ? 0 : s), -0.08, z + (turn ? s : 0)], [0.1, 0.44, 0.1], C.ink, flat);
}
function planter(k, x, z, r, flower) {
  k.cyl([x, -0.05, z], 0.42, 0.5, "#c8694c", "y", { r2: 0.54, seg: 10 }).ball([x, 0.36, z], 0.46, C.leaf, [1, 0.7, 1]);
  for (let i = 0; i < 5; i++) k.ball([x + (r() - 0.5) * 0.6, 0.62 + r() * 0.08, z + (r() - 0.5) * 0.6], 0.11, flower, null, { seg: 8, ink: false });
}
function bollard(k, x, z, color) {
  k.cyl([x, 0.02, z], 0.2, 0.64, C.ink, "y", { r2: 0.16, seg: 8 }).ball([x, 0.36, z], 0.22, color, [1, 0.6, 1]);
}
function drum(k, x, z, color, y = -0.3) {
  k.cyl([x, y + 0.45, z], 0.38, 0.9, color, "y", { seg: 12 });
  for (const h of [0.22, 0.68]) k.cyl([x, y + h, z], 0.4, 0.07, C.ink, "y", { seg: 12, ink: false });
}
function tyres(k, x, z, n) {
  for (let i = 0; i < n; i++) k.torus([x, -0.18 + i * 0.24, z], 0.34, 0.13, C.rubber, [Math.PI / 2, 0, 0]);
}
function container(k, x, z, len, color, y = -0.3, turn = false) {
  k.box([x, y + 1.2, z], turn ? [len, 2.4, 2.2] : [2.2, 2.4, len], color, 0.06);
  for (let t = -len / 2 + 0.35; t < len / 2 - 0.2; t += 0.5)
    k.box([x + (turn ? t : 0), y + 1.2, z + (turn ? 0 : t)], turn ? [0.14, 2.1, 2.27] : [2.27, 2.1, 0.14], color, flat, { ink: false });
}
function bunting(k, a, b) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.75);
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] - Math.sin(t * Math.PI) * 0.6, a[2] + (b[2] - a[2]) * t];
    k.bar(prev, p, 0.015, C.ink, { ink: false });
    const col = [C.red, C.yellow, C.teal, C.cream][i % 4];
    const f = [[p[0] - 0.22, p[1], p[2]], [p[0], p[1] - 0.45, p[2]], [p[0] + 0.22, p[1], p[2]]];
    k.plate(f, col).plate([...f].reverse(), col);
    prev = p;
  }
}
function boat(k, x, z, color) {
  k.loft([{ z: -1.7, y0: -0.2, y1: 0.35, w: 0.55, wt: 0.8 }, { z: 0.6, y0: -0.3, y1: 0.35, w: 0.7, wt: 0.95 }, { z: 1.9, y0: 0.1, y1: 0.55, w: 0.05, wt: 0.1 }].map((s) => ({ ...s })), color, { r: [0.2, 0.2] });
  k.parts[k.parts.length - 1].translate(x, 0, z);
  k.box([x, 0.62, z - 0.7], [1.0, 0.6, 0.9], C.cream, 0.1).cyl([x, 1.3, z + 0.3], 0.05, 1.9, C.woodDark, "y", { seg: 6 });
  k.plate([[x, 2.2, z + 0.34], [x, 0.9, z + 0.34], [x, 0.9, z + 1.5]], C.white).plate([[x, 2.2, z + 0.34], [x, 0.9, z + 1.5], [x, 0.9, z + 0.34]], C.white);
}
function gull(k, x, y, z) {
  k.ball([x, y, z], 0.14, C.white, [1, 0.8, 1.6]);
  for (const s of [-1, 1]) k.box([x + s * 0.28, y + 0.08, z], [0.44, 0.04, 0.18], C.white, flat, { rot: [0, 0, s * 0.35] });
  k.ball([x, y, z + 0.24], 0.05, C.orange);
}
function crane(k, x, z) {
  for (const s of [-1, 1]) k.bar([x + s * 1.4, -0.3, z], [x + s * 0.5, 5.6, z], 0.18, C.red);
  k.box([x, 5.8, z], [1.8, 0.8, 1.2], C.yellow, 0.1).bar([x, 6.1, z], [x + 5.2, 6.6, z + 0.6], 0.16, C.red).bar([x, 6.1, z], [x - 2, 6.2, z], 0.2, C.ink);
  k.bar([x + 4.7, 6.5, z + 0.55], [x + 4.7, 3.6, z + 0.55], 0.025, C.ink);
  container(k, x + 4.7, z + 0.55, 2.2, C.teal, 1.2, true);
}
function lighthouse(k, x, z) {
  for (let i = 0; i < 5; i++) k.cyl([x, 0.3 + i * 1.15, z], 1.15 - i * 0.12, 1.15, i % 2 ? C.red : C.white, "y", { r2: 1.03 - i * 0.12 });
  k.cyl([x, 5.85, z], 0.75, 0.12, C.ink).cyl([x, 6.3, z], 0.48, 0.8, C.lamp).cyl([x, 6.95, z], 0.75, 0.55, C.red, "y", { r2: 0.05 });
}
function shop(k, x, z, w, wall, r) {
  k.box([x, 1.4, z], [w, 3.4, 4], wall, flat).box([x, 3.25, z], [w + 0.2, 0.3, 4.2], C.trim, flat);
  k.box([x, 0.85, z + 2.02], [w * 0.7, 2.3, 0.06], C.ink, flat);
  const lift = 0.5 + r() * 1.3;
  k.box([x, 2.0 - lift / 2, z + 2.08], [w * 0.68, lift, 0.04], C.steel, flat);
  k.box([x, 2.6, z + 2.1], [w * 0.8, 0.55, 0.08], [C.red, C.teal, C.blue, C.yellow][(r() * 4) | 0], flat);
  for (let i = 0; i < 5; i++) k.box([x - w * 0.28 + i * w * 0.14, 2.6, z + 2.16], [w * 0.08, 0.22, 0.02], C.cream, flat, { ink: false });
  k.cyl([x + w * 0.3, 3.9, z - 0.8], 0.3, 1.0, C.steel).ball([x + w * 0.3, 4.75, z - 0.8], 0.35, C.white).ball([x + w * 0.42, 5.35, z - 1], 0.26, C.white);
}
function tent(k, x, z, rad, a) {
  k.cyl([x, 0.8, z], rad, 2.2, C.cream, "y", { seg: 10, crease: 0.3 });
  for (let i = 0; i < 10; i += 2) {
    const t = (i / 10) * Math.PI * 2;
    k.add(new T.CylinderGeometry(rad + 0.03, rad + 0.03, 2.2, 1, 1, true, t, Math.PI / 5), a, { at: [x, 0.8, z], ink: false, crease: 0.2 });
  }
  for (let i = 0; i < 10; i++) k.add(new T.ConeGeometry(rad * 1.18, 1.6, 1, 1, true, (i / 10) * Math.PI * 2, Math.PI / 5), i % 2 ? C.cream : a, { at: [x, 2.7, z], crease: 0.2, ink: false });
  k.bar([x, 3.4, z], [x, 4.2, z], 0.04, C.ink).box([x + 0.3, 4.05, z], [0.6, 0.3, 0.04], C.yellow, flat);
  k.box([x, 0.45, z + rad - 0.04], [rad * 0.55, 1.5, 0.12], C.plum, flat);
}
function ferris(k, x, z, R) {
  const cy = R + 0.7;
  k.torus([x, cy, z], R, 0.12, C.cream, [0, 0, 0]).torus([x, cy, z], R * 0.62, 0.07, C.cream, [0, 0, 0]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, px = x + Math.cos(a) * R, py = cy + Math.sin(a) * R;
    k.bar([x, cy, z], [px, py, z], 0.05, C.steel);
    const col = [C.red, C.yellow, C.teal, C.orange, C.blue][i % 5];
    k.box([px, py - 0.42, z + 0.1], [0.72, 0.5, 0.7], col, 0.18).box([px, py - 0.08, z + 0.1], [0.82, 0.1, 0.8], C.cream, flat);
  }
  k.cyl([x, cy, z], 0.4, 0.5, C.red, "z");
  for (const s of [-1, 1]) k.bar([x + s * R * 0.55, -0.3, z - 0.3], [x, cy, z - 0.3], 0.16, C.plum);
}
function snowman(k, x, z) {
  k.ball([x, 0.15, z], 0.55, C.white).ball([x, 0.85, z], 0.38, C.white).ball([x, 1.36, z], 0.27, C.white);
  k.cyl([x, 1.38, z + 0.36], 0.06, 0.3, C.orange, "z", { r2: 0.005 }).cyl([x, 1.66, z], 0.2, 0.3, C.ink).torus([x, 1.14, z], 0.27, 0.07, C.red, [Math.PI / 2, 0, 0]);
}
function lamp(k, x, z, toward, night) {
  k.cyl([x, -0.1, z], 0.2, 0.4, C.ink, "y", { seg: 8 }).cyl([x, 2.3, z], 0.07, 4.8, C.trim, "y", { seg: 7 });
  k.tube([[x, 4.6, z], [x + toward * 0.3, 5.0, z], [x + toward * 0.9, 4.95, z]], 0.06, C.trim);
  k.cyl([x + toward * 0.95, 4.8, z], 0.36, 0.28, C.trim, "y", { r2: 0.16, seg: 10 }).ball([x + toward * 0.95, 4.62, z], 0.2, night ? C.lamp : C.cream, [1, 0.6, 1], { ink: !night });
}

// --------------------------------------------------------------- layout ----
// Camera looks from +x/+z, so tall pieces live on the far (-z) and left (-x) sides.
export function buildSurroundings(scene, course, d, night) {
  const b = course.box, r = rng(900 + (course.i || 0));
  const ww = b.maxX - b.minX, dd = b.maxZ - b.minZ, cx = (b.minX + b.maxX) / 2;
  const far = new Kit(), left = new Kit(), near = new Kit();
  far.lo = left.lo = near.lo = true;
  const x0 = b.minX - 12, x1 = b.maxX + 12, fz = b.minZ - 7.2;
  const key = d.key;

  // Skyline.
  let x = x0, i = 0;
  while (x < x1) {
    const w = 3.6 + r() * 1.8, mid = x + w / 2;
    if (key === "mahalle" || key === "kar") {
      house(far, mid, fz - r() * 0.8, w - 0.15, 3.4 + r() * 2, 4, WALLS[(i * 5 + (r() * 2 | 0)) % 6], key === "kar" ? C.white : i % 3 ? "#c65440" : "#7a5274", r);
    } else if (key === "sanayi") {
      shop(far, mid, fz, w - 0.2, ["#d98c5f", "#8fa8b8", "#c9b28a", "#b76a63"][i % 4], r);
    } else if (key === "liman") {
      if (i % 4 === 2) crane(far, mid - 1, fz - 1.5);
      else if (i % 4 === 0) lighthouse(far, mid, fz - 1.5);
      else for (let j = 0; j < 1 + (r() * 2 | 0) + 1; j++) container(far, mid, fz + (j % 2) * 0.3, w - 0.1, [C.red, C.teal, C.yellow, C.blue, C.orange][(r() * 5) | 0], -0.3 + j * 2.42, true);
    } else if (key === "lunapark") {
      if (i % 5 === 1) ferris(far, mid + 1, fz - 1.5, 3.2);
      else if (i % 5 !== 2) tent(far, mid, fz, w * 0.46, [C.red, "#e0528c", C.teal, C.blue][i % 4]);
      bunting(far, [x, 3.6, fz + 2.6], [x + w, 3.6, fz + 2.6]);
      far.cyl([x, 1.6, fz + 2.6], 0.07, 4, C.cream, "y", { seg: 6 });
    } else {
      // Sahil: striped beach huts in front of the sea.
      const col = [C.teal, C.red, C.blue, C.orange][i % 4];
      far.box([mid, 0.8, fz + 0.5], [w * 0.62, 2.2, 2.2], C.cream, flat);
      for (let j = -1; j <= 1; j++) far.box([mid + j * w * 0.21, 0.8, fz + 1.62], [w * 0.1, 2.2, 0.06], col, flat, { ink: false });
      far.add(new T.CylinderGeometry(1, 1, w * 0.72, 3), col, { at: [mid, 2.3, fz + 0.5], rot: [0, 0, Math.PI / 2], scale: [0.9, 1, 1.5], crease: 0.3 });
      far.box([mid, 0.45, fz + 1.66], [0.7, 1.5, 0.06], C.woodDark, flat);
      if (i % 2) palm(far, x + 0.2, fz + 2.2, 1.2);
    }
    x += w;
    i++;
  }
  // Street furniture along the far kerb, each with a little story.
  for (let px = b.minX; px < b.maxX + 2; px += 3.4) {
    const z = b.minZ - 2.7, roll = r();
    if (key === "mahalle") {
      if (roll < 0.35) { umbrella(far, px, z, C.red, C.cream); far.cyl([px, 0.2, z], 0.45, 0.08, C.teal).cyl([px - 0.12, 0.33, z + 0.1], 0.07, 0.16, C.red); person(far, px - 0.75, z, C.blue, -0.55); person(far, px + 0.75, z, C.plum, -0.55); }
      else if (roll < 0.65) { crates(far, px, z, r); crates(far, px + 0.9, z, r); crates(far, px + 0.45, z, r, 0.3); person(far, px - 0.8, z, C.orange); }
      else { bench(far, px, z, false); cat(far, px + 0.4, 0.22, z, roll < 0.82 ? C.orange : C.trim); planter(far, px + 1.5, z, r, C.red); }
    } else if (key === "sanayi") {
      if (roll < 0.3) { tyres(far, px, z, 4); tyres(far, px + 0.9, z + 0.3, 2); }
      else if (roll < 0.55) { drum(far, px, z, C.blue); drum(far, px + 0.8, z - 0.2, C.red); drum(far, px + 0.4, z + 0.5, C.yellow); }
      else if (roll < 0.8) { person(far, px, z, C.blue); far.box([px + 0.9, 0.1, z], [0.9, 0.7, 0.5], C.red, flat).box([px + 0.9, 0.55, z], [0.7, 0.1, 0.4], C.steel, flat); }
      else cat(far, px, -0.3, z, C.cream);
    } else if (key === "liman") {
      if (roll < 0.4) { crates(far, px, z, r); crates(far, px + 0.9, z + 0.2, r); }
      else if (roll < 0.65) { bollard(far, px, z, C.yellow); gull(far, px, 0.65, z); far.torus([px + 0.9, -0.2, z], 0.4, 0.1, "#d9b97a", [Math.PI / 2, 0, 0]); }
      else { person(far, px, z, C.yellow); far.bar([px + 0.2, 0.6, z + 0.2], [px + 1.3, 1.4, z + 1.0], 0.02, C.woodDark); drum(far, px - 0.8, z, C.teal); }
    } else if (key === "lunapark") {
      if (roll < 0.35) { far.box([px, 0.3, z], [1.4, 1.1, 0.9], C.red, 0.12).box([px, 0.95, z], [1.2, 0.3, 0.7], C.yellow, 0.1); umbrella(far, px, z - 0.3, "#e0528c", C.cream); person(far, px + 1.1, z, C.teal); }
      else if (roll < 0.7) { person(far, px, z, C.yellow); far.bar([px + 0.2, 0.7, z], [px + 0.4, 1.9, z], 0.012, C.ink).ball([px + 0.42, 2.25, z], 0.34, [C.red, C.blue, "#e0528c"][(r() * 3) | 0], [1, 1.15, 1]); }
      else planter(far, px, z, r, C.yellow);
    } else if (key === "sahil") {
      if (roll < 0.45) { umbrella(far, px, z, C.orange, C.cream); far.box([px + 0.7, -0.18, z], [0.6, 0.12, 1.4], C.blue, flat); }
      else if (roll < 0.7) { far.ball([px, 0, z], 0.32, C.red).ball([px, 0.02, z], 0.325, C.cream, [1, 1, 0.35]); person(far, px + 0.9, z, "#e0528c"); }
      else bench(far, px, z, false);
    } else {
      if (roll < 0.35) snowman(far, px, z);
      else if (roll < 0.7) pine(far, px, z - 0.3, 0.8 + r() * 0.3);
      else { bench(far, px, z, false); far.box([px, 0.28, z - 0.04], [1.5, 0.1, 0.4], C.white, 0.05); }
    }
  }
  // Left flank: the district's "backyard".
  for (let z = b.minZ - 1; z < b.maxZ + 7; z += 4.6) {
    const px = b.minX - 4.2 - r() * 1.6, roll = r();
    if (key === "mahalle") {
      tree(left, px - 2.6, z, 1.1 + r() * 0.3, roll < 0.3 ? "#e59a4c" : C.leaf);
      if (roll < 0.5) { for (const s of [-1.6, 1.6]) left.cyl([px, 1.1, z + s], 0.06, 2.8, C.woodDark, "y", { seg: 6 }); left.bar([px, 2.4, z - 1.6], [px, 2.4, z + 1.6], 0.012, C.ink); for (let j = 0; j < 4; j++) left.box([px, 2.0 - (j % 2) * 0.1, z - 1.1 + j * 0.72], [0.04, 0.7, 0.5], [C.red, C.white, C.teal, C.yellow][j], flat); }
      else { crates(left, px + 1, z, r); planter(left, px + 1, z + 1.4, r, C.yellow); }
    } else if (key === "sanayi") {
      if (roll < 0.34) { container(left, px - 1, z, 3.8, C.teal); drum(left, px + 1, z + 1.4, C.orange); }
      else if (roll < 0.67) { for (const s of [-0.9, 0.9]) left.box([px + s, 0.6, z], [0.18, 1.8, 0.5], C.yellow, flat); left.box([px, 1.5, z], [1.5, 0.35, 2.6], C.red, 0.14).box([px, 1.9, z - 0.2], [1.35, 0.5, 1.3], C.red, 0.2); for (const sx of [-0.75, 0.75]) for (const sz of [-0.8, 0.8]) left.cyl([px + sx, 1.33, z + sz], 0.32, 0.22, C.rubber, "x"); person(left, px + 1.5, z + 0.6, C.blue); }
      else { tyres(left, px, z, 5); tyres(left, px + 0.9, z + 0.6, 3); tyres(left, px + 0.3, z + 1.4, 2); }
    } else if (key === "liman") {
      // Open water with boats.
      boat(left, b.minX - 9 - r() * 3, z, [C.red, C.teal, C.blue][(r() * 3) | 0]);
      bollard(left, b.minX - 2.6, z, C.yellow);
      if (roll < 0.5) gull(left, b.minX - 4 - roll * 6, 1.6 + roll * 2, z + 1);
      else crates(left, b.minX - 3.6, z + 1.8, r);
    } else if (key === "lunapark") {
      if (roll < 0.55) tent(left, px - 2, z, 1.5, [C.red, C.teal, "#e0528c"][(r() * 3) | 0]);
      else tree(left, px - 1, z, 1.1, "#e0869c");
      bunting(left, [px + 1.4, 3, z - 2.3], [px + 1.4, 3, z + 2.3]);
      left.cyl([px + 1.4, 1.3, z - 2.3], 0.06, 3.4, C.cream, "y", { seg: 6 });
    } else if (key === "sahil") {
      palm(left, px - 1, z, 1.1 + r() * 0.3);
      if (roll < 0.5) { umbrella(left, px + 0.6, z + 1.8, C.teal, C.cream); left.box([px + 0.6, -0.2, z + 2.6], [0.7, 0.1, 1.5], C.red, flat); }
      else boat(left, px - 4, z, C.cream);
    } else {
      pine(left, px - 1, z, 1.1 + r() * 0.5);
      if (roll < 0.5) pine(left, px + 0.8, z + 1.8, 0.8);
      else snowman(left, px + 0.6, z + 1.6);
    }
  }
  // Low dressing on the camera side so nothing ever hides the car.
  const low = (px, pz, turn) => {
    const roll = r();
    if (key === "mahalle") roll < 0.6 ? planter(near, px, pz, r, [C.red, C.yellow, "#e0528c"][(r() * 3) | 0]) : roll < 0.8 ? crates(near, px, pz, r) : (bench(near, px, pz, turn), cat(near, px, 0.22, pz, C.trim));
    else if (key === "sanayi") roll < 0.4 ? tyres(near, px, pz, 2) : roll < 0.7 ? drum(near, px, pz, [C.blue, C.red][(r() * 2) | 0]) : bollard(near, px, pz, C.yellow);
    else if (key === "liman") roll < 0.65 ? bollard(near, px, pz, C.yellow) : roll < 0.85 ? crates(near, px, pz, r) : (bollard(near, px, pz, C.red), gull(near, px, 0.65, pz));
    else if (key === "lunapark") roll < 0.5 ? planter(near, px, pz, r, C.yellow) : bollard(near, px, pz, [C.red, C.teal, "#e0528c"][(r() * 3) | 0]);
    else if (key === "sahil") roll < 0.5 ? planter(near, px, pz, r, C.orange) : roll < 0.75 ? bench(near, px, pz, turn) : (near.ball([px, -0.2, pz], 0.34, "#c9a589", [1.3, 0.6, 1]), near.ball([px + 0.5, -0.24, pz + 0.2], 0.2, "#b39486", [1, 0.6, 1]));
    else roll < 0.6 ? near.ball([px, -0.3, pz], 0.6, C.white, [1.2, 0.55, 1]) : bollard(near, px, pz, C.red);
  };
  for (let px = b.minX + 1; px < b.maxX + 1; px += 2 + r() * 1.3) low(px, b.maxZ + 1.5 + r() * 0.8, false);
  for (let pz = b.minZ + 1; pz < b.maxZ; pz += 2 + r() * 1.3) low(b.maxX + 1.5 + r() * 0.8, pz, true);
  // Second row: little scenes that tell what people are doing here.
  const vignette = (px, pz, n) => {
    if (key === "mahalle") {
      if (n % 3 === 0) { umbrella(near, px, pz, C.teal, C.cream); near.cyl([px, 0.15, pz], 0.5, 0.1, C.red).ball([px + 0.15, 0.3, pz], 0.1, C.cream); person(near, px - 0.8, pz, C.yellow, -0.6); person(near, px + 0.8, pz, C.red, -0.6); }
      else if (n % 3 === 1) { near.box([px, 0.35, pz], [2.0, 0.9, 1.0], C.wood, flat); for (let i = -1; i <= 1; i++) crates(near, px + i * 0.65, pz, r, 0.7); for (const s of [-1, 1]) near.cyl([px + s, 1.0, pz - 0.5], 0.05, 2.6, C.cream, "y", { seg: 6 }); for (let i = 0; i < 6; i++) near.box([px - 0.95 + i * 0.38, 2.2, pz - 0.2], [0.38, 0.1, 1.1], i % 2 ? C.cream : C.red, flat, { rot: [0.3, 0, 0] }); person(near, px + 1.5, pz, C.teal); }
      else { tree(near, px, pz, 0.75); bench(near, px + 1.4, pz, true); cat(near, px + 1.4, 0.22, pz, C.cream); }
    } else if (key === "liman") {
      if (n % 2) { boat(near, px, pz, C.orange); near.torus([px + 1.5, -0.2, pz + 0.4], 0.45, 0.11, "#d9b97a", [Math.PI / 2, 0, 0]); }
      else { container(near, px, pz, 2.8, n % 4 ? C.teal : C.red, -0.9, true); crates(near, px + 2, pz, r); gull(near, px, 1.7, pz); }
    } else if (key === "sanayi") {
      if (n % 2) { tyres(near, px - 0.8, pz, 4); tyres(near, px, pz + 0.3, 2); drum(near, px + 1, pz, C.red); person(near, px + 1.8, pz + 0.3, C.blue); }
      else { near.box([px, 0.2, pz], [2.4, 0.2, 1.2], C.woodDark, flat).box([px - 0.4, 0.6, pz], [1.0, 0.6, 0.8], C.steel, 0.14).cyl([px - 0.4, 1.05, pz], 0.2, 0.5, C.red, "x"); drum(near, px + 0.8, pz, C.blue, 0.2); cat(near, px + 1.7, -0.3, pz, C.orange); }
    } else if (key === "lunapark") {
      near.box([px, 0.3, pz], [1.6, 1.2, 1.0], n % 2 ? C.red : C.teal, 0.12); umbrella(near, px, pz - 0.2, C.yellow, "#e0528c"); person(near, px + 1.3, pz, C.blue); person(near, px + 1.9, pz + 0.4, "#e0528c", -0.55);
    } else if (key === "sahil") {
      umbrella(near, px, pz, n % 2 ? C.red : C.teal, C.cream); for (const s of [-0.8, 0.8]) near.box([px + s, -0.1, pz + 0.3], [0.62, 0.14, 1.5], C.yellow, flat, { rot: [-0.1, 0, 0] }); near.ball([px + 1.6, 0, pz], 0.3, C.blue);
    } else {
      snowman(near, px, pz); near.box([px + 1.3, -0.05, pz], [0.5, 0.12, 1.3], C.red, 0.04); pine(near, px - 1.6, pz, 0.7);
    }
  };
  let n = 0;
  for (let px = b.minX + 4; px < b.maxX; px += 6.5) vignette(px, b.maxZ + 4.4, n++);
  for (let pz = b.minZ + 4; pz < b.maxZ; pz += 6.5) vignette(b.maxX + 4.4, pz, n++);
  for (let pz = b.minZ; pz < b.maxZ + 6; pz += 7) {
    const px = b.maxX + 7 + r() * 3;
    if (key === "sahil") palm(near, px, pz, 1);
    else if (key === "kar") pine(near, px, pz, 1.1);
    else if (key === "liman" || key === "sanayi") container(near, px, pz, 3.6, [C.red, C.teal, C.blue][(r() * 3) | 0]);
    else tree(near, px, pz, 1.1);
  }
  for (const [px, pz, t] of [[b.minX - 1.8, b.minZ + 2.2, 1], [b.maxX + 1.4, b.minZ + 1.4, -1], [b.minX - 1.95, b.maxZ - 0.2, 1]]) lamp(far, px, pz, t, night);

  const group = new T.Group();
  for (const k of [far, left, near]) k.buildChunks(group, { line: 0.035 });
  scene.add(group);
  return { hz: fz };
}

// Roadside life beyond the guard rails of the circuits.
export function buildTrackside(scene, course) {
  const loop = course.race.loop, halfW = course.race.halfW || 8;
  const edge = (course.race.barrierR || halfW + 3.2) + 2.4;
  const k = new Kit(), r = rng(202 + (course.trackIndex || 0));
  k.lo = true;
  let run = 0;
  for (let i = 1; i < loop.length; i++) {
    const p = loop[i], q = loop[i - 1];
    run += Math.hypot(p.x - q.x, p.z - q.z);
    if (run < 6) continue;
    run = 0;
    for (const side of [-1, 1]) {
      const lat = side * (edge + r() * 4);
      const x = p.x + Math.cos(p.h) * lat, z = p.z - Math.sin(p.h) * lat;
      // Skip elevated sections and spots that would land on another stretch of road.
      if ((p.y || 0) > 0.4 || loop.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (edge - 0.5) ** 2)) continue;
      const roll = r();
      if (roll < 0.4) tree(k, x, z, 0.9 + r() * 0.5, r() < 0.15 ? "#e59a4c" : C.leaf);
      else if (roll < 0.52) palm(k, x, z, 1.1);
      else if (roll < 0.66) tent(k, x, z, 1.5, [C.red, C.teal, C.blue][(r() * 3) | 0]);
      else if (roll < 0.8) { umbrella(k, x, z, C.red, C.cream); person(k, x + 0.8, z, C.yellow); person(k, x - 0.8, z + 0.3, C.blue); }
      else if (roll < 0.9) { tyres(k, x, z, 3); tyres(k, x + 0.9, z, 2); }
      else house(k, x, z, 4, 3, 3.4, WALLS[(r() * 6) | 0], "#c65440", r);
    }
  }
  const group = new T.Group();
  k.buildChunks(group, { line: 0.05 }, 40);
  scene.add(group);
}

// Water sheet with painted wave dashes (harbour and seaside).
export function buildWater(scene, course, d) {
  if (d.key !== "liman" && d.key !== "sahil") return;
  const b = course.box, k = new Kit(), r = rng(31);
  const sheet = (x0, x1, z0, z1) => {
    k.box([(x0 + x1) / 2, -0.33, (z0 + z1) / 2], [x1 - x0, 0.1, z1 - z0], "#3f9fbe", flat, { ink: false });
    for (let i = 0; i < 60; i++) k.box([x0 + r() * (x1 - x0), -0.27, z0 + r() * (z1 - z0)], [0.5 + r(), 0.02, 0.1], i % 3 ? "#8fd2e0" : C.white, flat, { ink: false });
  };
  if (d.key === "liman") sheet(b.minX - 40, b.minX - 6.6, b.minZ - 4, b.maxZ + 30);
  sheet(b.minX - 40, b.maxX + 40, b.minZ - 40, b.minZ - 10.6);
  k.build(scene, { line: 0, grade: false, shadow: false });
}

// --------------------------------------------------------------- hazards ----
// A whole city block: painted walls, windows on the camera-facing sides, a lived-in roof.
function block(k, { x, z, w, l }, y, h, d, r) {
  const wall = WALLS[(r() * WALLS.length) | 0];
  k.box([x, y + 0.15, z], [w, 0.3, l], C.ink, flat);
  k.box([x, y + h / 2, z], [w - 0.06, h, l - 0.06], wall, flat);
  k.box([x, y + h + 0.1, z], [w, 0.24, l], C.cream, flat);
  k.box([x, y + h + 0.24, z], [w - 0.8, 0.08, l - 0.8], d.key === "kar" ? C.white : "#b8655a", flat);
  const floors = Math.max(1, Math.floor((h - 0.3) / 1.2));
  for (let f = 0; f < floors; f++) {
    const wy = y + 0.95 + f * 1.2;
    for (let u = -w / 2 + 1; u < w / 2 - 0.6; u += 1.7) k.box([x + u, wy, z + l / 2 - 0.02], [0.8, 0.72, 0.03], r() < 0.2 ? C.lamp : C.glass, flat, { ink: false });
    for (let u = -l / 2 + 1; u < l / 2 - 0.6; u += 1.7) k.box([x + w / 2 - 0.02, wy, z + u], [0.03, 0.72, 0.8], r() < 0.2 ? C.lamp : C.glass, flat, { ink: false });
  }
  for (let i = 0; i < Math.min(8, (w * l) / 14); i++) {
    const px = x + (r() - 0.5) * (w - 2), pz = z + (r() - 0.5) * (l - 2), top = y + h + 0.28;
    if (r() < 0.4) k.box([px, top + 0.25, pz], [0.9, 0.5, 0.7], C.steel, 0.1);
    else if (r() < 0.6) k.cyl([px, top + 0.45, pz], 0.45, 0.9, C.teal).cyl([px, top + 0.98, pz], 0.52, 0.16, C.cream);
    else k.cyl([px, top + 0.18, pz], 0.28, 0.36, "#c8694c").ball([px, top + 0.55, pz], 0.42, d.key === "kar" ? C.white : C.leaf);
  }
}
// Obstacles fill exactly their collision footprint (w × l), dressed for the district.
export function buildObstacles(scene, course, d, baseAt) {
  if (!(course.obstacles || []).length) return;
  const k = new Kit(), r = rng(555);
  k.lo = true;
  for (const ob of course.obstacles) {
    const y = baseAt(ob), h = ob.h || (ob.round ? 1.1 : 1.5), { x, z } = ob;
    if (ob.round) {
      const rad = ob.w / 2;
      k.cyl([x, y + 0.14, z], rad, 0.28, C.ink, "y", { seg: 20 });
      if (rad > 1.2) {
        k.cyl([x, y + 0.45, z], rad * 0.96, 0.5, C.cream, "y", { seg: 20 }).cyl([x, y + 0.72, z], rad * 0.84, 0.06, "#4fb6d0", "y", { seg: 20 });
        k.cyl([x, y + h * 0.7, z], rad * 0.18, h, C.cream, "y", { r2: rad * 0.12 }).cyl([x, y + h + 0.2, z], rad * 0.45, 0.16, C.cream, "y", { r2: rad * 0.52 }).ball([x, y + h + 0.5, z], rad * 0.2, "#8fd2e0");
      } else {
        for (let i = 0; i < 4; i++) k.cyl([x, y + 0.28 + ((i + 0.5) * (h - 0.28)) / 4, z], rad * (0.98 - i * 0.04), (h - 0.28) / 4, i % 2 ? C.cream : C.red, "y", { seg: 16 });
        k.ball([x, y + h, z], rad * 0.6, C.yellow, [1, 0.7, 1]);
      }
      continue;
    }
    const { w, l } = ob;
    if (Math.min(w, l) > 5 && h >= 2) {
      block(k, ob, y, h, d, r);
      continue;
    }
    // High-contrast kerb marks the true footprint.
    k.box([x, y + 0.11, z], [w, 0.22, l], C.ink, flat);
    const along = w >= l, len = along ? w : l, thick = along ? l : w;
    const n = Math.max(1, Math.round(len / Math.max(1.1, Math.min(2.4, thick * 1.6))));
    const seg = len / n;
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + seg * (i + 0.5), px = x + (along ? t : 0), pz = z + (along ? 0 : t);
      const sw = (along ? seg : w) - 0.06, sl = (along ? l : seg) - 0.06;
      const col = [C.red, C.teal, C.yellow, C.blue, C.orange][(i + (ob.w * 7 | 0)) % 5];
      const at = (dy) => [px, y + dy, pz];
      if (d.key === "liman" || d.key === "sanayi") {
        k.box(at(0.22 + (h - 0.22) / 2), [sw, h - 0.22, sl], col, 0.08);
        for (const e of [0.3, h - 0.12]) k.box(at(e), [sw + 0.04, 0.12, sl + 0.04], C.trim, flat);
        for (let j = -1; j <= 1; j++) k.box(at(h / 2 + 0.1), along ? [0.12, h - 0.6, sl + 0.02] : [sw + 0.02, h - 0.6, 0.12], C.cream, flat, { ink: false });
      } else if (d.key === "lunapark" || d.key === "sahil") {
        k.box(at(0.22 + (h - 0.22) / 2), [sw, h - 0.22, sl], C.cream, 0.14);
        k.box(at(h * 0.4), [sw + 0.03, h * 0.22, sl + 0.03], col, flat).box(at(h * 0.76), [sw + 0.03, h * 0.14, sl + 0.03], col, flat);
        k.ball(at(h + 0.08), Math.min(sw, sl, 0.6) * 0.36, col, [1, 0.7, 1]);
      } else {
        // Stone planter wall overflowing with greenery.
        k.box(at(0.2 + h * 0.3), [sw, h * 0.6, sl], d.key === "kar" ? "#a7a0b8" : "#d8905f", 0.08);
        k.box(at(0.2 + h * 0.62), [sw + 0.04, 0.12, sl + 0.04], C.cream, flat);
        const rad = Math.min(sw, sl) * 0.42, m = Math.max(1, Math.round(Math.max(sw, sl) / (rad * 1.5)));
        for (let j = 0; j < m; j++) {
          const u = ((j + 0.5) / m - 0.5) * (Math.max(sw, sl) - rad);
          const bx = px + (sw > sl ? u : 0), bz = pz + (sw > sl ? 0 : u);
          k.ball([bx, y + h * 0.82, bz], rad, d.key === "kar" ? C.white : C.leaf, [1, Math.min(1, (h * 0.4) / rad), 1]);
          if (d.key !== "kar") for (let f = 0; f < 3; f++) k.ball([bx + (r() - 0.5) * rad, y + h * 0.82 + Math.min(rad, h * 0.4) * 0.8, bz + (r() - 0.5) * rad], 0.1, f % 2 ? C.red : C.yellow, null, { seg: 8, ink: false });
        }
      }
    }
  }
  k.buildChunks(scene, { line: 0.035 });
}

// One toy cone, pivot at the ground so knocked cones wobble convincingly.
export function coneInstances(scene, count) {
  const k = new Kit();
  k.box([0, 0.045, 0], [0.56, 0.09, 0.56], C.ink, 0.04);
  k.cyl([0, 0.26, 0], 0.22, 0.34, "#ff7a2f", "y", { r2: 0.155, seg: 12 });
  k.cyl([0, 0.5, 0], 0.158, 0.16, C.white, "y", { r2: 0.122, seg: 12, ink: false });
  k.cyl([0, 0.67, 0], 0.124, 0.18, "#ff7a2f", "y", { r2: 0.085, seg: 12 });
  k.ball([0, 0.77, 0], 0.095, "#ff7a2f", [1, 0.8, 1]);
  const tmp = new T.Group();
  k.build(tmp, { line: 0, grade: false });
  const geo = tmp.children[0].geometry;
  const inst = new T.InstancedMesh(geo, paintMat(), Math.max(1, count));
  const ink = new T.InstancedMesh(geo, inkMat(0.026), Math.max(1, count));
  ink.instanceMatrix = inst.instanceMatrix;
  ink.userData.ink = true;
  for (const m of [inst, ink]) {
    m.frustumCulled = false;
    m.count = count;
    scene.add(m);
  }
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

export function barrelProp() {
  const k = new Kit(), g = new T.Group();
  k.cyl([0, 0, 0], 0.44, 1.05, C.blue, "y", { seg: 14 });
  for (const y of [-0.32, 0.32]) k.cyl([0, y, 0], 0.46, 0.09, C.cream, "y", { seg: 14 });
  k.cyl([0, 0.54, 0], 0.34, 0.04, C.ink, "y", { seg: 14 });
  k.build(g, { grade: false });
  return g;
}
