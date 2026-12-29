// Vans, emergency units, trucks and buses.
import * as T from "three";
import { C } from "./base.js";

const six = (v, r = 0.46, o = {}) => {
  const wb = v.spec.wheelbase;
  v.tyres({ style: "steel", rim: C.cream, ...o, axles: [{ z: wb * 0.5, steer: 1, r, w: 0.34 }, { z: -wb * 0.31, steer: 0, r, w: 0.36 }, { z: -wb * 0.63, steer: 0, r, w: 0.36 }] });
};
const chassis = (v, y = 0.72, za = -0.97, zb = 0.9) => v.box([0, y, v.Z((za + zb) / 2)], [v.W * 1.1, 0.26, (zb - za) * v.L], C.ink, 0.04);
// Upright truck cab with its own face; z range given as zn.
function cabOver(v, za, zb, y1, color, { y0 = 0.66, roof, slope = 0.06 } = {}) {
  const { W, L } = v;
  const zm = v.Z((za + zb) / 2), d = (zb - za) * L;
  v.box([0, (y0 + 1.3) / 2, zm], [W * 1.96, 1.3 - y0 + 0.1, d], color, 0.14);
  v.cab({ z: [za, za + 0.01, zb - slope, zb - 0.01], y0: 1.34, y1, wb: 0.97, wt: 0.88, color, roof, pill: [], r: 0.24, sill: 0.08, band: 0.2, post: 0.09, rear: false });
}
function truckTail(v, y = 0.78) {
  v.bumper(-v.L, y - 0.18, C.trim, { h: 0.14 });
  v.tail(v.W * 0.7, y, -v.L + 0.04, { w: 0.3, h: 0.14 }).plateNo(-v.L, y - 0.18);
}
const cross = (v, x, y, z, s, color) => v.box([x, y, z], [0.024, s, s * 0.32], color, 0, { ink: false }).box([x, y, z], [0.024, s * 0.32, s], color, 0, { ink: false });
function ladder(v, x, y, za, zb) {
  v.pair((s) => v.bar([x + s * 0.2, y, za], [x + s * 0.2, y, zb], 0.035, C.chrome));
  for (let z = za + 0.15; z < zb; z += 0.28) v.bar([x - 0.2, y, z], [x + 0.2, y, z], 0.025, C.chrome);
}
function bigMirrors(v, z, y) {
  v.pair((s) => {
    v.tube([[s * (v.W - 0.06), y + 0.2, v.Z(z) - 0.08], [s * (v.W + 0.06), y + 0.2, v.Z(z) + 0.02], [s * (v.W + 0.06), y - 0.2, v.Z(z) + 0.02]], 0.025, C.ink);
    v.box([s * (v.W + 0.06), y - 0.05, v.Z(z) + 0.02], [0.12, 0.38, 0.1], C.ink, 0.04);
  });
}

export const heavy = {
  // Kargo Express — a loaf of bread with a nose, delivering parcels.
  van: {
    model: "van", roof: 2.3,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "cap", rim: C.cream, r: 0.42 });
      v.shell([[-0.975, 1.1, 0.96, 0.94, 0.42], [0.4, 1.1, 0.96, 0.94, 0.36], [0.72, 1.3, 1, 0.82, 0.36], [0.975, 0.98, 0.88, 0.74, 0.4]], v.paint, { r: [0.22, 0.08] });
      v.box([0, 1.62, v.Z(-0.36)], [W * 1.92, 1.22, L * 1.22], v.paint, 0.26);
      v.cab({ z: [0.24, 0.25, 0.42, 0.76], y0: 1.18, y1: 2.08, wb: 0.92, wt: 0.82, pill: [], r: 0.24, rear: false });
      v.head(W * 0.66, 0.86, L - 0.07, { r: 0.14 });
      v.grille(0.66, L - 0.06, W * 0.7, 0.2, { bars: 2 });
      v.bumper(L, 0.46, C.trim).bumper(-L, 0.48, C.trim);
      v.pair((s) => {
        const x = s * (W * 0.96 + 0.01), z = v.Z(-0.4);
        v.box([x, 1.62, z], [0.02, 0.62, 0.72], C.wood, 0, { ink: false });
        v.box([x + s * 0.012, 1.62, z], [0.012, 0.62, 0.13], C.cream, 0, { ink: false }).box([x + s * 0.012, 1.72, z], [0.014, 0.12, 0.72], C.red, 0, { ink: false });
      });
      v.flank(-0.95, 0.35, 1.06, 0.12, C.orange, 0.965);
      v.box([0, 1.55, v.Z(-0.975) - 0.004], [0.025, 1.0, 0.01], C.ink, 0, { ink: false });
      v.tail(W * 0.8, 1.04, -L + 0.06, { w: 0.14, h: 0.36 }).plateNo(-L, 0.72);
      bigMirrors(v, 0.66, 1.46);
    },
  },
  // Lojistik ProVan — long aero nose, high roof with spoiler and a ladder.
  modern_van: {
    model: "van", roof: 2.52,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "six", rim: C.chrome, r: 0.43 });
      v.shell([[-0.975, 1.2, 0.98, 0.96, 0.42], [0.36, 1.2, 0.98, 0.94, 0.34], [0.66, 1.16, 1, 0.8, 0.34], [0.975, 0.74, 0.86, 0.66, 0.38]], v.paint, { r: [0.26, 0.08] });
      v.box([0, 1.72, v.Z(-0.4)], [W * 1.94, 1.14, L * 1.15], v.paint, 0.12);
      v.cab({ z: [0.16, 0.17, 0.34, 0.82], y0: 1.12, y1: 2.28, wb: 0.92, wt: 0.78, pill: [0.34], r: 0.2, rear: false });
      v.prof([[-L + 0.1, 2.26], [1.0, 2.26], [0.55, 2.42], [-L + 0.14, 2.42]], -W + 0.1, W - 0.1, C.cream, 0.08);
      ladder(v, 0.4, 2.48, -2.3, 0.2);
      v.head(W * 0.56, 0.8, L - 0.08, { w: 0.42, h: 0.1 });
      v.grille(0.6, L - 0.07, W * 1.1, 0.16);
      v.bumper(L, 0.44, C.ink, { h: 0.2 }).bumper(-L, 0.48, C.ink);
      v.flank(-0.96, 0.4, 0.62, 0.22, C.ink, 0.99);
      for (let i = 0; i < 3; i++) v.flank(-0.7 + i * 0.16, -0.62 + i * 0.16, 1.5, 0.5, [C.cream, C.yellow, C.orange][i], 0.974);
      v.tail(W * 0.86, 1.34, -L + 0.06, { w: 0.1, h: 0.56 }).plateNo(-L, 0.74);
      bigMirrors(v, 0.62, 1.52);
    },
  },
  // Hatlı Minibüs — plump, chrome-grinned and piled high with everyone's bags.
  dolmus: {
    model: "keivan", roof: 2.32,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "cap", rim: C.chrome, r: 0.42, whitewall: true });
      v.shell([[-0.975, 1.1, 0.86, 0.84, 0.44], [-0.8, 1.2, 1, 0.98, 0.34], [0.8, 1.2, 1, 0.98, 0.34], [0.975, 1.06, 0.84, 0.82, 0.42]], v.paint, { r: [0.14, 0.14] });
      v.cab({ z: [-0.96, -0.88, 0.8, 0.95], y0: 1.18, y1: 2.14, wb: 0.96, wt: 0.82, color: C.cream, pill: [-0.55, -0.2, 0.15, 0.5], r: 0.42, sill: 0.04, band: 0.24, post: 0.08 });
      v.box([0, 1.94, v.Z(0.93) - 0.14], [0.8, 0.22, 0.1], C.yellow, 0.03);
      for (let i = 0; i < 4; i++) v.box([-0.24 + i * 0.16, 1.94, v.Z(0.93) - 0.08], [0.09, 0.09, 0.012], C.ink, 0, { ink: false });
      v.pair((s) => v.bar([s * 0.64, 2.22, -1.6], [s * 0.64, 2.22, 1.1], 0.028, C.ink));
      v.box([-0.2, 2.34, -1.2], [0.7, 0.24, 0.5], C.wood, 0.07).box([0.36, 2.32, -0.6], [0.45, 0.22, 0.4], C.red, 0.08).cyl([0, 2.32, 0.0], 0.14, 1.1, C.leaf, "x").box([-0.3, 2.3, 0.55], [0.46, 0.18, 0.5], C.plum, 0.07).cyl([0.3, 2.29, 0.55], 0.26, 0.14, C.rubber);
      v.head(W * 0.62, 0.86, L - 0.04, { r: 0.15 });
      v.grille(0.7, L - 0.04, W * 0.7, 0.3, { teeth: 7, frame: C.chrome });
      v.bumper(L, 0.44, C.chrome, { h: 0.13 }).bumper(-L, 0.46, C.chrome, { h: 0.13 });
      v.flank(-0.8, 0.8, 1.06, 0.1, C.cream, 1).flank(-0.8, 0.8, 0.92, 0.07, C.red, 1).flank(-0.8, 0.8, 0.83, 0.04, C.yellow, 1);
      v.tail(W * 0.66, 0.9, -L + 0.05, { round: 0.1 }).plateNo(-L, 0.68);
      bigMirrors(v, 0.88, 1.52);
    },
  },

  // Acil 112 — cab plus boxy clinic, red sash and cross.
  ambulance: {
    model: "ambulance", roof: 2.52,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "steel", rim: C.cream, r: 0.45 });
      v.shell([[-0.975, 0.92, 0.96, 0.94, 0.5], [0.34, 1.0, 0.94, 0.9, 0.44], [0.72, 1.3, 0.94, 0.78, 0.44], [0.975, 1.0, 0.82, 0.7, 0.48]], v.paint, { r: [0.2, 0.08] });
      v.cab({ z: [0.16, 0.18, 0.46, 0.74], y0: 1.22, y1: 2.08, wb: 0.86, wt: 0.74, pill: [], r: 0.2, rear: false });
      v.box([0, 1.62, v.Z(-0.42)], [W * 2, 1.54, L * 1.1], v.paint, 0.16);
      v.pair((s) => { const x = s * (W + 0.004); cross(v, x, 1.84, v.Z(-0.58), 0.62, C.red); v.box([x, 1.82, v.Z(-0.12)], [0.012, 0.48, 0.6], C.glass, 0, { ink: false }); v.box([x, 1.22, v.Z(-0.42)], [0.016, 0.22, L * 1.05], C.red, 0, { ink: false }); v.box([x, 1.02, v.Z(-0.42)], [0.016, 0.07, L * 1.05], C.orange, 0, { ink: false }); });
      v.box([0, 1.6, v.Z(-0.97) - 0.004], [0.025, 1.3, 0.012], C.ink, 0, { ink: false }).box([0, 1.22, v.Z(-0.97) - 0.006], [W * 1.9, 0.22, 0.012], C.red, 0, { ink: false });
      v.head(W * 0.6, 0.9, L - 0.07, { r: 0.13 });
      v.grille(0.74, L - 0.06, W * 0.66, 0.18, { bars: 2 });
      v.bumper(L, 0.54, C.red).bumper(-L, 0.54, C.trim);
      v.beacon(-0.5, 2.12, v.Z(0.38), "#e8334a", { w: 0.5, col: 0 }).beacon(0.5, 2.12, v.Z(0.38), "#2f86ff", { w: 0.5, col: 1 });
      v.beacon(-0.7, 2.38, -2.3, "#2f86ff", { w: 0.3, col: 1 }).beacon(0.7, 2.38, -2.3, "#e8334a", { w: 0.3, col: 0 });
      v.tail(W * 0.82, 0.88, -L + 0.05, { w: 0.18, h: 0.22 }).plateNo(-L, 0.72);
      bigMirrors(v, 0.66, 1.5);
    },
  },
  // Acil 112 Yoğun Bakım — aero ICU: over-cab fairing, dish, battenburg chequers.
  ambulance_pro: {
    model: "ambulance", roof: 2.74,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "six", rim: C.chrome, r: 0.45 });
      v.shell([[-0.975, 0.92, 0.96, 0.94, 0.5], [0.34, 1.0, 0.94, 0.9, 0.44], [0.68, 1.22, 0.96, 0.8, 0.44], [0.975, 0.86, 0.8, 0.66, 0.46]], v.paint, { r: [0.24, 0.08] });
      v.cab({ z: [0.16, 0.18, 0.4, 0.76], y0: 1.16, y1: 2.04, wb: 0.86, wt: 0.74, pill: [], r: 0.24, rear: false });
      v.prof([[-L + 0.08, 0.95], [0.5, 0.95], [0.5, 2.0], [1.5, 2.1], [0.7, 2.56], [-L + 0.16, 2.58]], -W, W, v.paint, 0.14);
      v.pair((s) => {
        const x = s * (W + 0.006);
        for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) v.box([x, 1.16 + j * 0.24, -L + 0.42 + i * 0.46], [0.014, 0.24, 0.46], (i + j) % 2 ? "#2c9a58" : "#f6d22c", 0, { ink: false });
        cross(v, x, 1.98, -1.5, 0.5, C.red);
      });
      v.cyl([0, 2.64, -1.9], 0.1, 0.12, C.ink).cyl([0, 2.78, -1.9], 0.44, 0.1, C.cream, "y", { r2: 0.3 }).ball([0, 2.86, -1.9], 0.07, C.red);
      v.head(W * 0.56, 0.76, L - 0.1, { w: 0.36, h: 0.1 });
      v.grille(0.6, L - 0.08, W * 0.9, 0.14);
      v.bumper(L, 0.5, "#2c9a58").bumper(-L, 0.54, C.trim);
      v.beacon(0, 2.62, 0.2, "#2f86ff", { w: 1.3, h: 0.1, col: 1 }).beacon(0, 2.64, -0.3, "#e8334a", { w: 0.9, h: 0.1, col: 0 });
      v.box([0, 1.7, -L + 0.07], [W * 1.4, 0.9, 0.02], C.glass, 0.01);
      v.tail(W * 0.8, 0.88, -L + 0.05, { w: 0.22, h: 0.18 }).plateNo(-L, 0.72);
      bigMirrors(v, 0.66, 1.46);
    },
  },

  // Kurtarıcı — tow rig with a raked yellow crane and a swinging hook.
  tow: {
    model: "tow", roof: 2.3,
    build(v) {
      const { W, L } = v;
      six(v, 0.47);
      chassis(v);
      cabOver(v, 0.34, 0.98, 2.18, v.paint, { roof: C.ink });
      v.head(W * 0.7, 0.98, L - 0.04, { r: 0.14 });
      v.grille(1.02, L - 0.03, W * 0.8, 0.36, { teeth: 6 });
      v.bumper(L, 0.62, C.ink, { h: 0.22 });
      v.box([0, 0.96, v.Z(-0.34)], [W * 1.9, 0.14, L * 1.26], C.steel, 0.04);
      v.pair((s) => {
        v.box([s * (W - 0.14), 1.14, v.Z(-0.5)], [0.26, 0.28, L * 0.9], v.paint, 0.08);
        for (let i = 0; i < 6; i++) v.box([s * (W - 0.005), 1.14, v.Z(-0.82) + i * 0.4], [0.012, 0.22, 0.12], C.ink, 0, { ink: false, rot: [0.5, 0, 0] });
      });
      v.cyl([0, 1.24, -0.45], 0.42, 0.42, C.ink).box([0, 1.5, -0.45], [0.7, 0.2, 0.7], v.paint, 0.06);
      v.bar([0, 1.5, -0.4], [0, 2.56, -2.25], 0.15, v.paint).bar([0, 2.56, -2.25], [0, 2.5, -2.72], 0.1, C.ink);
      v.bar([0, 1.05, -1.5], [0, 2.1, -1.5], 0.06, C.chrome);
      v.bar([0, 2.48, -2.7], [0, 1.6, -2.72], 0.02, C.ink).torus([0, 1.48, -2.72], 0.12, 0.04, C.steel, [0, Math.PI / 2, 0], Math.PI * 1.5);
      v.beacon(-0.45, 2.24, v.Z(0.6), C.amber, { w: 0.32, col: 0 }).beacon(0.45, 2.24, v.Z(0.6), C.amber, { w: 0.32, col: 1 });
      truckTail(v, 0.84);
      bigMirrors(v, 0.9, 1.6);
    },
  },
  // Titan Vinç — low cab, turret, and a telescopic boom stretched out over its own head.
  vinc: {
    model: "tow", roof: 2.72,
    build(v) {
      const { W, L } = v;
      six(v, 0.48, { style: "dish", rim: C.yellow });
      chassis(v, 0.74);
      v.box([0, 1.0, v.Z(-0.12)], [W * 1.96, 0.34, L * 1.6], v.paint, 0.08);
      v.cab({ z: [0.52, 0.54, 0.86, 0.985], y0: 1.02, y1: 1.98, wb: 0.96, wt: 0.82, roof: C.ink, pill: [], r: 0.2, sill: 0.1 });
      v.head(W * 0.66, 0.96, L - 0.02, { w: 0.3, h: 0.14 });
      v.bumper(L, 0.64, C.yellow, { h: 0.26 });
      for (let i = 0; i < 7; i++) v.box([-0.72 + i * 0.24, 0.64, L + 0.001], [0.09, 0.24, 0.008], C.ink, 0, { ink: false, rot: [0, 0, 0.5] });
      v.cyl([0, 1.3, -1.25], 0.62, 0.3, C.ink).box([-0.5, 1.86, -1.35], [0.7, 0.9, 1.0], v.paint, 0.16);
      v.box([-0.5, 2.0, -0.855], [0.52, 0.42, 0.02], C.glass, 0);
      v.box([0, 1.7, -2.3], [W * 1.7, 0.7, 0.75], C.ink, 0.16);
      v.bar([0.2, 1.9, -1.9], [0.2, 2.48, 1.2], 0.2, C.yellow).bar([0.2, 2.34, 0.4], [0.2, 2.6, L - 0.3], 0.14, C.cream);
      v.bar([0.2, 1.45, -0.9], [0.2, 2.1, -0.2], 0.09, C.chrome);
      v.bar([0.2, 2.56, L - 0.3], [0.2, 2.15, L - 0.28], 0.02, C.ink).box([0.2, 2.06, L - 0.28], [0.18, 0.2, 0.18], C.red, 0.06);
      v.pair((s) => { for (const z of [0.6, -2.55]) { v.box([s * (W - 0.12), 1.0, z], [0.24, 0.3, 0.24], C.yellow, 0.04); v.cyl([s * (W - 0.14), 0.7, z], 0.07, 0.4, C.chrome).cyl([s * (W - 0.16), 0.48, z], 0.16, 0.06, C.ink); } });
      v.beacon(-0.5, 2.34, -1.35, C.amber, { w: 0.2, d: 0.2 });
      truckTail(v, 0.92);
      bigMirrors(v, 0.95, 1.5);
    },
  },

  // Kaya 16T — cab-over tipper heaped with rubble.
  truck: {
    model: "truck", roof: 2.46,
    build(v) {
      const { W, L } = v;
      six(v, 0.52, { rim: C.yellow, lugged: true });
      chassis(v, 0.78);
      cabOver(v, 0.44, 0.985, 2.38, v.paint, { y0: 0.72, roof: C.cream });
      v.head(W * 0.72, 1.02, L - 0.02, { r: 0.13 });
      v.grille(1.1, L - 0.01, W * 0.82, 0.3, { bars: 3 });
      v.bumper(L, 0.7, C.ink, { h: 0.3 });
      v.box([0, 1.06, v.Z(-0.3)], [W * 1.9, 0.14, L * 1.3], C.trim, 0.03);
      v.pair((s) => {
        v.prof([[-L + 0.1, 1.12], [0.9, 1.12], [0.94, 2.0], [-L + 0.3, 1.82]], s * (W - 0.07) - 0.07, s * (W - 0.07) + 0.07, v.paint, 0.04);
        for (let i = 0; i < 4; i++) v.box([s * (W + 0.002), 1.48, -2.3 + i * 0.85], [0.03, 0.66, 0.12], C.ink, 0, { ink: false });
      });
      v.box([0, 1.56, 0.88], [W * 1.9, 0.94, 0.12], v.paint, 0.04).box([0, 1.46, -L + 0.2], [W * 1.9, 0.66, 0.12], v.paint, 0.04);
      v.box([0, 1.4, -1.0], [W * 1.74, 0.5, 3.5], "#9a8a86", 0.1);
      for (let i = 0; i < 22; i++) {
        const x = Math.sin(i * 7.7) * 0.68, z = -1.0 + Math.sin(i * 3.1) * 1.4;
        v.add(new T.IcosahedronGeometry(0.2 + (i % 4) * 0.055, 0), ["#b0a099", "#918286", "#c2ada0"][i % 3], { at: [x, 1.7 + (1 - Math.abs(x)) * 0.25, z], rot: [i, i * 2, 0], crease: 0.2 });
      }
      v.cyl([-W + 0.3, 2.0, 1.1], 0.09, 1.5, C.chrome);
      truckTail(v, 0.9);
      bigMirrors(v, 0.92, 1.7);
    },
  },
  // Beton Mikser — a tilted spiral drum wobbling behind a small cab.
  mikser: {
    model: "truck", roof: 2.8,
    build(v) {
      const { W, L } = v;
      six(v, 0.52, { rim: C.orange });
      chassis(v, 0.82);
      cabOver(v, 0.52, 0.985, 2.3, C.orange, { y0: 0.72, roof: C.ink });
      v.head(W * 0.72, 1.04, L - 0.02, { r: 0.13 });
      v.grille(1.06, L - 0.01, W * 0.7, 0.34, { teeth: 5 });
      v.bumper(L, 0.7, C.ink, { h: 0.3 });
      const tilt = -0.22, profile = [[0.34, -1.75], [0.72, -1.4], [1.05, -0.4], [1.08, 0.35], [0.82, 1.1], [0.5, 1.5]];
      const drum = (i, j, color) => {
        const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
        const g = new T.CylinderGeometry(r1, r0, y1 - y0, 3, 1, true, (j / 12) * Math.PI * 2 + i * 0.5, Math.PI / 6);
        g.translate(0, (y0 + y1) / 2, 0);
        g.rotateX(Math.PI / 2 + tilt);
        v.add(g, color, { at: [0, 1.92, -0.85], ink: true, crease: 1 });
      };
      for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < 12; j++) drum(i, j, j % 4 < 2 ? v.paint : C.red);
      v.box([0, 1.2, 0.35], [1.2, 0.6, 0.35], C.trim, 0.05).box([0, 1.15, -2.0], [1.3, 0.55, 0.3], C.trim, 0.05);
      v.prof([[-L + 0.04, 1.14], [-2.3, 1.72], [-2.3, 1.86], [-L + 0.04, 1.28]], -0.2, 0.2, C.steel, 0.03);
      v.cyl([0, 2.62, -2.1], 0.3, 0.4, C.steel, "y", { r2: 0.42 });
      v.pair((s) => v.box([s * (W - 0.14), 1.1, v.rz - 0.2], [0.28, 0.08, 2.1], C.ink, 0.02));
      truckTail(v, 0.86);
      bigMirrors(v, 0.94, 1.6);
    },
  },

  // Atlas V8 — long-nosed bruiser with chrome stacks and a sleeper hump.
  semi: {
    model: "semi", roof: 2.65,
    build(v) {
      const { W, L } = v;
      six(v, 0.53, { rim: C.chrome, style: "dish" });
      chassis(v, 0.82);
      v.shell([[0.28, 1.76, 0.62, 0.56, 0.95], [0.9, 1.6, 0.56, 0.48, 0.95]], v.paint, { arches: false, chassis: false, r: [0.22, 0.06] });
      v.pair((s) => v.flare(v.fz, v.paint, { r: 0.54, t: 0.18, deep: 0.55 }));
      v.cab({ z: [-0.1, -0.08, 0.16, 0.3], y0: 1.34, y1: 2.5, wb: 0.9, wt: 0.82, pill: [], r: 0.2, rear: false, sill: 0.2, band: 0.2 });
      v.box([0, 1.18, v.Z(0.09)], [W * 1.8, 0.56, L * 0.42], v.paint, 0.1);
      v.box([0, 1.78, v.Z(-0.32)], [W * 1.84, 1.74, L * 0.46], v.paint, 0.3);
      v.pair((s) => v.cyl([s * (W * 0.92 + 0.006), 2.04, v.Z(-0.32)], 0.19, 0.02, C.glass, "x", { ink: false }));
      v.grille(1.24, v.Z(0.9) + 0.09, 0.9, 0.72, { teeth: 9, frame: C.chrome });
      v.head(W * 0.74, 1.18, L - 0.12, { r: 0.14 });
      v.bumper(L, 0.72, C.chrome, { h: 0.34 });
      v.pair((s) => {
        v.cyl([s * (W - 0.14), 2.0, v.Z(-0.12)], 0.11, 2.3, C.chrome).cyl([s * (W - 0.14), 3.2, v.Z(-0.12)], 0.13, 0.14, C.ink);
        v.cyl([s * (W - 0.3), 0.82, v.Z(0.06)], 0.28, 1.0, C.chrome, "z");
      });
      v.flank(-0.54, -0.1, 1.5, 0.1, C.cream, 0.925).flank(-0.54, -0.1, 1.34, 0.06, C.yellow, 0.925);
      v.cyl([0, 1.04, -1.9], 0.55, 0.1, C.steel).box([0, 1.11, -2.0], [0.2, 0.05, 0.8], C.ink, 0);
      for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) v.ball([x, 2.56, v.Z(0.14)], 0.055, C.amber);
      truckTail(v, 0.94);
      bigMirrors(v, 0.34, 1.98);
    },
  },
  // Transkontinental V10 — a flat-faced land liner under one huge wind fairing.
  heavy_hauler: {
    model: "semi", roof: 3.3,
    build(v) {
      const { W, L } = v;
      six(v, 0.53, { rim: C.chrome, style: "aero" });
      chassis(v, 0.82);
      cabOver(v, 0.3, 0.985, 2.68, v.paint, { y0: 0.66, slope: 0.04 });
      v.box([0, 1.66, v.Z(0.08)], [W * 1.96, 1.9, L * 0.48], v.paint, 0.2);
      v.prof([[-0.5, 2.6], [L * 0.9, 2.68], [1.3, 3.02], [0.2, 3.28], [-0.5, 3.28]], -W + 0.08, W - 0.08, v.paint, 0.14);
      v.head(W * 0.7, 0.96, L - 0.02, { w: 0.34, h: 0.16 });
      v.grille(1.1, L - 0.02, W * 1.2, 0.34, { bars: 4, frame: C.chrome });
      v.bumper(L, 0.64, C.ink, { h: 0.34 });
      v.box([0, 2.72, v.Z(0.94)], [W * 1.7, 0.1, 0.24], C.ink, 0.04);
      v.pair((s) => {
        v.box([s * (W - 0.1), 0.76, -0.05], [0.18, 0.56, 1.0], v.paint, 0.08);
        const x = s * (W * 0.98 + 0.006);
        v.box([x, 1.96, v.Z(0.08)], [0.014, 0.42, 0.7], C.glass, 0, { ink: false });
        v.box([x, 1.34, v.Z(0.38)], [0.016, 0.1, L * 1.1], C.cream, 0, { ink: false }).box([x, 1.18, v.Z(0.38)], [0.016, 0.1, L * 1.1], C.yellow, 0, { ink: false });
      });
      v.cyl([0, 1.04, -1.95], 0.55, 0.1, C.steel);
      v.pair((s) => v.box([s * (W - 0.24), 1.18, v.rz - 0.5], [0.46, 0.1, 1.5], v.paint, 0.04));
      truckTail(v, 0.94);
      bigMirrors(v, 0.96, 1.9);
    },
  },

  // Alev İtfaiye — classic pumper: shutters, hose reel, a long ladder poking over the cab.
  fire: {
    model: "fire", roof: 2.7,
    build(v) {
      const { W, L } = v;
      six(v, 0.5, { rim: C.chrome });
      chassis(v, 0.78);
      cabOver(v, 0.34, 0.985, 2.34, v.paint, { y0: 0.7, roof: C.cream });
      v.head(W * 0.72, 1.04, L - 0.02, { r: 0.14 });
      v.grille(1.06, L - 0.01, W * 0.76, 0.34, { bars: 4, frame: C.chrome });
      v.bumper(L, 0.68, C.chrome, { h: 0.26 });
      v.box([0, 1.5, v.Z(-0.35)], [W * 1.96, 1.2, L * 1.24], v.paint, 0.1);
      v.pair((s) => {
        for (const [z, w] of [[-2.35, 0.7], [-1.45, 0.9], [-0.35, 0.9]]) {
          v.box([s * (W * 0.98 + 0.004), 1.52, z], [0.016, 0.82, w], C.steel, 0, { ink: false });
          for (let i = 0; i < 6; i++) v.box([s * (W * 0.98 + 0.014), 1.18 + i * 0.13, z], [0.008, 0.025, w - 0.04], C.trim, 0, { ink: false });
        }
        v.box([s * (W * 0.98 + 0.006), 1.0, v.Z(-0.35)], [0.02, 0.12, L * 1.2], C.cream, 0, { ink: false });
      });
      ladder(v, -0.3, 2.56, -2.9, 2.2);
      v.pair((s) => { for (const z of [-2.4, -0.2]) v.box([-0.3 + s * 0.2, 2.3, z], [0.07, 0.48, 0.07], C.ink, 0.01); });
      v.cyl([0.55, 2.34, -1.7], 0.28, 0.4, C.ink, "x").cyl([0.55, 2.34, -1.7], 0.2, 0.44, C.yellow, "x");
      v.beacon(-0.55, 2.42, v.Z(0.62), "#e8334a", { w: 0.42, col: 0 }).beacon(0.55, 2.42, v.Z(0.62), "#2f86ff", { w: 0.42, col: 1 });
      truckTail(v, 1.02);
      bigMirrors(v, 0.92, 1.7);
    },
  },
  // Alev Komuta X9 — airport crash tender: faceted glass prow and two water cannons.
  fire_command: {
    model: "fire", roof: 2.66,
    build(v) {
      const { W, L } = v;
      six(v, 0.55, { rim: C.ink, style: "six", lugged: true });
      v.shell([[-0.975, 2.14, 0.96, 0.8, 0.8], [0.26, 2.14, 0.98, 0.8, 0.6], [0.4, 1.3, 1, 0.92, 0.6], [0.92, 1.2, 1, 0.92, 0.62], [0.975, 0.98, 0.86, 0.78, 0.7]], v.paint, { r: [0.14, 0.08] });
      v.flares(C.ink, { t: 0.11, deep: 0.3 });
      v.cab({ z: [0.24, 0.28, 0.6, 0.93], y0: 1.2, y1: 2.42, wb: 0.96, wt: 0.72, color: C.ink, roof: v.paint, pill: [0.56], r: 0.1, sill: 0.04, band: 0.1, rear: false });
      v.head(W * 0.62, 1.0, L - 0.06, { w: 0.44, h: 0.11 });
      v.bumper(L, 0.72, C.ink, { h: 0.24 });
      v.cyl([0, 0.82, L - 0.12], 0.14, 0.22, C.red, "z").cyl([0, 0.82, L - 0.005], 0.08, 0.01, C.ink, "z");
      v.cyl([0, 2.5, -0.1], 0.26, 0.2, C.ink).bar([0, 2.62, -0.2], [0, 2.82, 0.85], 0.12, C.red).bar([0, 2.82, 0.85], [0, 2.86, 1.1], 0.16, C.chrome);
      v.pair((s) => {
        const x = s * (W * 0.98 + 0.006);
        v.box([x, 1.42, -1.25], [0.016, 0.28, 2.8], C.red, 0, { ink: false });
        for (let i = 0; i < 6; i++) v.box([x + s * 0.008, 1.42, -2.4 + i * 0.46], [0.008, 0.28, 0.16], C.cream, 0, { ink: false, rot: [0.6, 0, 0] });
        v.cyl([s * 0.6, 2.24, -2.0], 0.14, 1.4, C.chrome, "z");
      });
      v.beacon(-0.6, 2.46, v.Z(0.42), "#e8334a", { w: 0.36, col: 0 }).beacon(0.6, 2.46, v.Z(0.42), C.amber, { w: 0.36, col: 1 });
      truckTail(v, 1.1);
      bigMirrors(v, 0.84, 1.7);
    },
  },

  // Metropol 24 — stubby city midibus: all windows, roof cooler, friendly face.
  bus: {
    model: "bus", roof: 2.82,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "steel", rim: C.cream, r: 0.48 });
      v.shell([[-0.975, 1.2, 0.98, 0.98, 0.45], [0.95, 1.2, 0.98, 0.98, 0.4], [0.985, 1.12, 0.92, 0.92, 0.44]], v.paint, { r: [0.08, 0.14] });
      v.cab({ z: [-0.975, -0.955, 0.93, 0.975], y0: 1.18, y1: 2.56, wb: 0.98, wt: 0.92, color: C.cream, pill: [-0.62, -0.28, 0.06, 0.4, 0.68], r: 0.34, sill: 0.04, band: 0.34, post: 0.07 });
      v.flank(-0.94, 0.9, 2.34, 0.16, v.paint, 0.945);
      v.box([0, 2.34, v.Z(0.945) - 0.04], [1.1, 0.22, 0.08], C.ink, 0.03);
      for (let i = 0; i < 6; i++) v.box([-0.4 + i * 0.16, 2.34, v.Z(0.945) + 0.002], [0.09, 0.11, 0.008], C.amber, 0, { ink: false });
      v.box([0, 2.64, -0.9], [1.5, 0.22, 1.9], C.steel, 0.1);
      for (let i = 0; i < 6; i++) v.box([0, 2.76, -1.6 + i * 0.28], [1.2, 0.03, 0.1], C.ink, 0);
      v.head(W * 0.7, 0.86, L - 0.02, { r: 0.15 });
      v.box([0, 0.72, L - 0.05], [0.9, 0.09, 0.05], C.ink, 0.04);
      v.bumper(L, 0.5, C.ink).bumper(-L, 0.5, C.ink);
      v.pair((s) => { const x = s * (W * 0.98 + 0.006); for (const z of [1.55, -0.4]) { v.box([x, 1.16, z], [0.016, 1.3, 0.84], C.ink, 0, { ink: false }); for (const d of [-0.2, 0.2]) v.box([x + s * 0.008, 1.22, z + d], [0.008, 1.1, 0.33], C.glass, 0, { ink: false }); } });
      v.flank(-0.95, 0.9, 0.92, 0.1, C.yellow, 0.985);
      v.tail(W * 0.74, 0.92, -L + 0.04, { w: 0.22, h: 0.3 }).plateNo(-L, 0.72);
      bigMirrors(v, 0.95, 1.8);
    },
  },
  // Ekspres Koç 40 — intercity coach: raked nose, swept livery, insect-antenna mirrors.
  tour_bus: {
    model: "bus", roof: 3.0,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "aero", rim: C.chrome, r: 0.5 });
      v.shell([[-0.975, 1.66, 0.96, 0.96, 0.5], [0.7, 1.66, 0.98, 0.96, 0.38], [0.985, 1.2, 0.84, 0.82, 0.42]], v.paint, { r: [0.1, 0.16] });
      v.cab({ z: [-0.975, -0.93, 0.7, 0.975], y0: 1.34, y1: 2.82, wb: 0.96, wt: 0.82, color: C.cream, roof: v.paint, pill: [-0.55, -0.15, 0.25, 0.6], r: 0.34, sill: 0.36, band: 0.26, post: 0.07, glass: "#4f7fb0" });
      v.box([0, 2.88, -0.4], [1.3, 0.18, 2.6], C.cream, 0.08);
      v.head(W * 0.62, 0.86, L - 0.02, { w: 0.36, h: 0.12 });
      v.grille(0.66, L - 0.02, 0.8, 0.12, { color: C.ink });
      v.bumper(L, 0.48, C.ink).bumper(-L, 0.55, C.ink);
      v.pair((s) => {
        const x = s * (W * 0.975 + 0.008);
        const swoosh = (y, h, c) => { const q = [[x, y, 2.6], [x, y + 0.5, -2.95], [x, y + 0.5 + h, -2.95], [x, y + h, 2.6]]; v.plate(s > 0 ? q : q.reverse(), c); };
        swoosh(0.72, 0.2, C.cream); swoosh(0.98, 0.1, C.yellow);
        for (const z of [-0.55, 0.3, 1.0]) v.box([x, 0.7, z], [0.012, 0.42, 0.66], C.trim, 0, { ink: false });
        v.tube([[s * (W - 0.2), 2.6, L - 0.62], [s * (W - 0.02), 2.62, L - 0.14], [s * (W + 0.02), 2.12, L - 0.08]], 0.045, C.ink).box([s * (W + 0.02), 2.0, L - 0.08], [0.14, 0.34, 0.1], C.ink, 0.06);
      });
      v.tail(W * 0.78, 1.2, -L + 0.04, { w: 0.14, h: 0.6 }).plateNo(-L, 0.82);
    },
  },
};
