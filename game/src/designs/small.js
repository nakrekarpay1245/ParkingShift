// Small fry and off-roaders: karts, forklifts, trike, buggy, pickups, 4x4s and tractors.
import { C } from "./base.js";

function fruit(v, x, y, z, color) {
  for (let i = 0; i < 5; i++) v.ball([x + [-0.13, 0.13, -0.11, 0.12, 0][i], y + (i === 4 ? 0.13 : 0), z + [-0.11, -0.09, 0.12, 0.11, 0][i]], 0.13, color);
}
function crate(v, x, y, z, color, w = 0.5) {
  v.box([x, y, z], [w, 0.28, w], C.wood, 0.02).box([x, y + 0.02, z], [w + 0.02, 0.05, w + 0.02], C.woodDark, 0);
  fruit(v, x, y + 0.2, z, color);
}
function cage(v, x, y0, y1, za, zb, color, r = 0.04) {
  v.pair((s) => v.tube([[s * x, y0, za], [s * x * 0.86, y1, za + 0.22], [s * x * 0.86, y1, zb - 0.28], [s * x, y0, zb]], r, color));
  v.bar([-x * 0.86, y1, za + 0.22], [x * 0.86, y1, za + 0.22], r, color).bar([-x * 0.86, y1, zb - 0.28], [x * 0.86, y1, zb - 0.28], r, color);
}

export const small = {
  // Apex Kart 250 — mostly helmet.
  kart: {
    model: "kart", roof: 1.2,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "steel", rim: C.cream, axles: [{ z: fz, steer: 1, r: 0.24, w: 0.22 }, { z: rz, steer: 0, r: 0.3, w: 0.32 }] });
      v.box([0, 0.2, 0], [0.8, 0.08, L * 1.75], C.trim, 0.03);
      v.pair((s) => v.box([s * (W - 0.24), 0.3, -0.02], [0.34, 0.24, 0.72], v.paint, 0.12));
      v.prof([[0.4, 0.2], [L - 0.02, 0.2], [L - 0.06, 0.3], [0.5, 0.54]], -0.27, 0.27, v.paint, 0.08);
      v.head(0.14, 0.36, L - 0.02, { r: 0.07 });
      v.box([0, 0.24, L - 0.09], [W * 1.7, 0.1, 0.16], C.cream, 0.05);
      v.box([0, 0.48, -0.56], [0.46, 0.46, 0.14], C.ink, 0.07);
      v.driver(0, 0.3, -0.34, v.paint, C.cream);
      v.box([0, 0.86, -0.34], [0.06, 0.1, 0.4], v.paint, 0.02);
      v.bar([0, 0.3, 0.42], [0, 0.66, 0.12], 0.03, C.ink).torus([0, 0.68, 0.11], 0.13, 0.03, C.ink, [-0.6, 0, 0]);
      v.box([0.26, 0.4, -0.86], [0.3, 0.3, 0.34], C.steel, 0.06).cyl([0.26, 0.6, -0.86], 0.1, 0.12, C.ink);
      v.exhaust(-0.24, 0.34, -L, 0.07).tail(0.36, 0.3, -L + 0.06, { w: 0.14, h: 0.08 });
      v.bar([-W * 0.7, 0.22, -L + 0.05], [W * 0.7, 0.22, -L + 0.05], 0.045, C.ink);
    },
  },
  // Formula Kart 600 — a pocket single-seater: needle nose, two wings, airbox.
  kart_pro: {
    model: "kart", roof: 1.34,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "six", rim: C.ink, axles: [{ z: fz, steer: 1, r: 0.25, w: 0.24 }, { z: rz, steer: 0, r: 0.34, w: 0.36 }] });
      v.shell([[-0.8, 0.7, 0.22, 0.14, 0.2], [-0.2, 0.54, 0.44, 0.34, 0.14], [0.2, 0.5, 0.36, 0.26, 0.14], [0.96, 0.28, 0.14, 0.1, 0.18]], v.paint, { arches: false, r: [0.12, 0.04] });
      v.box([0, 0.17, L - 0.14], [W * 1.96, 0.06, 0.26], C.ink, 0.02).pair((s) => v.box([s * (W - 0.03), 0.25, L - 0.14], [0.06, 0.2, 0.28], v.paint, 0.02));
      v.head(0.1, 0.32, L - 0.03, { w: 0.09, h: 0.05 });
      v.driver(0, 0.34, -0.14, C.ink, v.paint);
      v.box([0, 0.92, -0.48], [0.26, 0.4, 0.34], v.paint, 0.1).box([0, 1.02, -0.3], [0.14, 0.12, 0.02], C.ink, 0);
      v.pair((s) => v.bar([s * 0.2, 0.3, -0.9], [s * 0.3, 0.98, -L + 0.14], 0.03, C.ink));
      v.box([0, 1.02, -L + 0.14], [W * 1.6, 0.06, 0.28], C.ink, 0.02, { rot: [0.2, 0, 0] }).pair((s) => v.box([s * W * 0.82, 1.0, -L + 0.14], [0.05, 0.26, 0.32], v.paint, 0.02));
      v.topStripe(-0.07, 0.07, 0.18, 0.95, C.cream);
      v.tail(0.14, 0.4, -L + 0.08, { w: 0.1, h: 0.12 }).exhaust(-0.3, 0.5, -L + 0.1, 0.06);
    },
  },

  // Lifter F4 — a stubborn little ox: round counterweight rump, two tall horns.
  forklift: {
    model: "forklift", roof: 2.16,
    build(v) {
      const { W, L, fz } = v;
      v.tyres({ style: "steel", rim: C.cream, axles: [{ z: fz * 0.9, steer: 0, r: 0.36, w: 0.26 }, { z: -v.spec.wheelbase * 0.55, steer: -1, r: 0.28, w: 0.2 }] });
      v.shell([[-0.99, 0.9, 0.74, 0.62, 0.3], [-0.82, 1.14, 1, 0.86, 0.26], [-0.34, 1.14, 1, 0.9, 0.26], [-0.28, 0.66, 1, 0.96, 0.26], [0.34, 0.66, 1, 0.96, 0.26]], v.paint, { r: [0.22, 0.1] });
      for (let i = 0; i < 6; i++) v.box([-0.45 + i * 0.18, 0.5, -L + 0.01], [0.09, 0.2, 0.02], C.ink, 0, { rot: [0, 0, 0.5], ink: false });
      cage(v, W - 0.13, 0.66, 2.1, -0.72, 0.42, C.trim, 0.045);
      v.driver(0, 0.78, -0.36, C.blue, C.yellow);
      v.box([0, 0.74, -0.42], [0.5, 0.16, 0.42], C.ink, 0.06);
      v.torus([0, 1.08, 0.06], 0.15, 0.03, C.ink, [-0.9, 0, 0]).bar([0, 0.66, 0.2], [0, 1.08, 0.06], 0.035, C.ink);
      const mz = L - 0.68;
      v.pair((s) => v.box([s * 0.36, 1.2, mz], [0.11, 2.1, 0.12], C.ink, 0.03));
      for (const y of [0.42, 1.3, 2.18]) v.box([0, y, mz], [0.84, 0.09, 0.08], C.steel, 0.02);
      v.pair((s) => { v.box([s * 0.3, 0.45, mz + 0.1], [0.13, 0.7, 0.07], C.steel, 0.02); v.box([s * 0.3, 0.13, L - 0.3], [0.13, 0.07, 0.6], C.steel, 0.02); });
      v.head(0.52, 1.62, mz + 0.12, { r: 0.1 });
      v.tail(W * 0.6, 0.86, -L + 0.07, { w: 0.18, h: 0.14 });
      v.beacon(0, 2.14, -0.3, C.amber, { w: 0.18, d: 0.18 });
    },
  },
  // Lifter Pro X8 — glassed-in electric lifter carrying a fragile crate.
  forklift_pro: {
    model: "forklift", roof: 2.2,
    build(v) {
      const { W, L, fz } = v;
      v.tyres({ style: "aero", rim: C.cream, axles: [{ z: fz * 0.9, steer: 0, r: 0.35, w: 0.26 }, { z: -v.spec.wheelbase * 0.55, steer: -1, r: 0.29, w: 0.2 }] });
      v.shell([[-0.99, 0.8, 0.7, 0.56, 0.34], [-0.8, 1.06, 1, 0.8, 0.26], [0.3, 0.86, 1, 0.9, 0.24]], v.paint, { r: [0.3, 0.14] });
      v.cab({ z: [-0.74, -0.64, 0.04, 0.22], y0: 0.92, y1: 2.14, wb: 0.86, wt: 0.72, color: C.cream, pill: [], r: 0.26, sill: 0.1, band: 0.16 });
      v.flank(-0.7, 0.24, 0.6, 0.1, C.cream, 1);
      const mz = L - 0.66;
      v.pair((s) => v.box([s * 0.4, 1.1, mz], [0.09, 1.9, 0.11], C.ink, 0.03));
      v.box([0, 2.02, mz], [0.88, 0.09, 0.08], C.ink, 0.02);
      v.pair((s) => v.box([s * 0.3, 0.19, L - 0.3], [0.13, 0.07, 0.6], C.steel, 0.02));
      v.box([0, 0.57, L - 0.34], [0.84, 0.66, 0.54], C.wood, 0.03).box([0, 0.57, L - 0.34], [0.86, 0.1, 0.56], C.woodDark, 0);
      v.box([0, 0.66, L - 0.055], [0.2, 0.26, 0.012], C.red, 0, { ink: false });
      v.head(0.48, 1.0, v.Z(0.3) + 0.02, { w: 0.16, h: 0.08 });
      v.tail(W * 0.55, 0.72, -L + 0.06, { w: 0.18, h: 0.1 });
      v.beacon(0, 2.16, -0.45, C.amber, { w: 0.2, d: 0.2 });
    },
  },

  // Pazar Trike — three wheels, a striped market awning and a bed full of produce.
  kurye_trike: {
    model: "buggy", roof: 2.05,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "steel", rim: C.cream, axles: [{ z: fz, steer: 1, r: 0.34, w: 0.22, single: true }, { z: rz, steer: 0, r: 0.34, w: 0.26 }] });
      v.box([0, 0.5, -0.15], [0.44, 0.14, L * 1.4], C.trim, 0.05);
      v.box([0, 0.73, -0.82], [W * 2, 0.08, 1.4], C.woodDark, 0.02);
      v.pair((s) => v.box([s * (W - 0.05), 0.89, -0.82], [0.08, 0.26, 1.42], v.paint, 0.03));
      v.box([0, 0.89, -L + 0.08], [W * 1.9, 0.26, 0.08], v.paint, 0.03);
      crate(v, -0.34, 0.92, -1.14, C.red);
      crate(v, 0.34, 0.92, -1.14, C.orange);
      crate(v, -0.34, 0.92, -0.56, C.leaf);
      crate(v, 0.34, 0.92, -0.56, C.yellow);
      v.prof([[0.55, 0.5], [1.28, 0.66], [1.16, 1.24], [0.8, 1.18]], -0.34, 0.34, v.paint, 0.14);
      v.head(0.001, 0.98, 1.31, { r: 0.15 });
      v.box([0, 0.76, fz], [0.3, 0.07, 0.74], v.paint, 0.03, { rot: [0.05, 0, 0] });
      v.driver(0, 0.78, 0.18, C.red, C.cream);
      v.box([0, 0.72, 0.16], [0.4, 0.14, 0.4], C.ink, 0.06);
      v.bar([-0.42, 1.2, 0.72], [0.42, 1.2, 0.72], 0.035, C.ink).pair((s) => v.ball([s * 0.45, 1.2, 0.72], 0.06, C.ink));
      v.pair((s) => v.tube([[s * 0.52, 0.8, -0.1], [s * 0.52, 1.92, 0.0]], 0.025, C.steel).tube([[s * 0.4, 1.0, 0.88], [s * 0.52, 1.92, 0.76]], 0.025, C.steel));
      for (let i = 0; i < 6; i++) v.box([-0.5 + i * 0.2, 1.96, 0.38], [0.2, 0.09, 0.94], i % 2 ? C.cream : C.red, 0.03);
      v.tail(W * 0.72, 0.89, -L + 0.03, { w: 0.18, h: 0.12 }).plateNo(-L + 0.02, 0.62);
    },
  },

  // Kumul Buggy — all rear tyre and roll cage, with a pennant on a whip aerial.
  buggy: {
    model: "buggy", roof: 1.75,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "steel", rim: C.cream, lugged: true, axles: [{ z: fz, steer: 1, r: 0.37, w: 0.28 }, { z: rz, steer: 0, r: 0.5, w: 0.42 }] });
      v.box([0, 0.44, 0], [0.96, 0.18, L * 1.6], C.trim, 0.06);
      v.prof([[0.35, 0.44], [1.66, 0.52], [1.62, 0.7], [0.5, 1.02]], -0.44, 0.44, v.paint, 0.16);
      v.pair((s) => { v.box([s * (W - 0.18), 0.88, fz], [0.34, 0.09, 0.72], v.paint, 0.04); v.box([s * (W - 0.52), 0.6, -0.15], [0.14, 0.3, 1.0], v.paint, 0.06); });
      v.head(0.3, 0.86, L - 0.42, { r: 0.14 });
      v.bar([-0.55, 0.5, L - 0.07], [0.55, 0.5, L - 0.07], 0.06, C.chrome).pair((s) => v.bar([s * 0.4, 0.5, L - 0.07], [s * 0.34, 0.52, 1.3], 0.04, C.chrome));
      cage(v, 0.64, 0.5, 1.7, -1.2, 0.8, v.paint, 0.055);
      v.driver(-0.24, 0.6, -0.18, C.teal, C.cream, C.red);
      v.box([0, 0.78, -1.15], [0.6, 0.42, 0.5], C.steel, 0.08);
      for (let i = 0; i < 4; i++) v.box([0, 1.03, -1.34 + i * 0.13], [0.5, 0.05, 0.06], C.ink, 0.01);
      v.pair((s) => v.tube([[s * 0.2, 0.9, -1.35], [s * 0.3, 1.2, -L + 0.14]], 0.06, C.chrome));
      v.bar([0.55, 0.9, -1.15], [0.66, 2.35, -1.38], 0.014, C.ink);
      v.prof([[-1.38, 2.36], [-1.36, 2.1], [-1.74, 2.2]], 0.65, 0.68, C.red, 0.006);
      v.cyl([0, 1.62, -0.56], 0.3, 0.2, C.rubber).cyl([0, 1.73, -0.56], 0.13, 0.04, C.cream);
      v.tail(0.4, 0.66, -L + 0.14, { round: 0.09 });
    },
  },

  // Poyraz P2 — a grandfatherly 1950s pickup, bulbous fenders, melons behind wooden stakes.
  anadol_k: {
    model: "pickup", roof: 1.86,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "cap", rim: C.cream, r: 0.42 });
      v.box([0, 0.55, 0], [1.2, 0.3, L * 1.7], C.trim, 0.06);
      v.shell([[0.12, 1.24, 0.66, 0.56, 0.55], [0.72, 1.16, 0.56, 0.46, 0.55], [0.95, 0.96, 0.42, 0.34, 0.55]], v.paint, { r: [0.3, 0.1], arches: false });
      v.pair((s) => {
        for (const az of [fz, rz]) {
          const pts = [];
          for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push([az + Math.cos(a) * 0.66, 0.42 + Math.sin(a) * 0.62]); }
          for (let i = 10; i >= 0; i--) { const a = (i / 10) * Math.PI; pts.push([az + Math.cos(a) * 0.49, 0.42 + Math.sin(a) * 0.48]); }
          v.prof(pts, s * (W - 0.18) - 0.18, s * (W - 0.18) + 0.18, C.cream, 0.08);
        }
        v.box([s * (W - 0.2), 0.48, 0.02], [0.34, 0.09, 0.9], C.ink, 0.03);
      });
      v.cab({ z: [-0.26, -0.18, 0.12, 0.26], y0: 1.02, y1: 1.82, wb: 0.84, wt: 0.68, roof: C.cream, pill: [], r: 0.3, sill: 0.22 });
      v.box([0, 0.9, v.Z(0.02)], [W * 1.66, 0.56, 1.2], v.paint, 0.1);
      v.head(W * 0.68, 0.94, L - 0.24, { r: 0.15 });
      v.grille(0.82, L - 0.08, 0.56, 0.42, { bars: 5, frame: C.chrome });
      v.bumper(L, 0.52, C.chrome, { h: 0.12 }).bumper(-L, 0.55, C.ink, { h: 0.12 });
      v.box([0, 0.74, -1.38], [W * 1.3, 0.1, 1.45], C.woodDark, 0.02);
      v.pair((s) => {
        for (let i = 0; i < 4; i++) v.box([s * (W - 0.34), 1.02, -0.74 - i * 0.44], [0.08, 0.58, 0.09], C.woodDark, 0.02);
        for (const y of [0.92, 1.2]) v.box([s * (W - 0.32), y, -1.4], [0.06, 0.14, 1.42], C.wood, 0.02);
      });
      v.box([0, 0.98, -L + 0.1], [W * 1.35, 0.4, 0.07], C.wood, 0.02);
      for (let i = 0; i < 11; i++) v.ball([-0.3 + (i % 3) * 0.3, 0.94 + (i > 5 ? 0.2 : 0), -1.0 - Math.floor((i % 6) / 3) * 0.42 - (i % 3) * 0.14], 0.2, i % 4 ? "#3f8f4e" : "#8fce5a", [1, 0.9, 1.15]);
      v.tail(W * 0.6, 0.8, -L + 0.04, { round: 0.09 }).plateNo(-L, 0.58);
      v.mirrors(0.18, 1.3, C.chrome, W - 0.06);
    },
  },

  // Toros 4x4 — mountain goat: bull bar, lamp hoop, spare wheel strapped in the bed.
  pickup: {
    model: "pickup", roof: 1.98,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "six", rim: C.cream, lugged: true, r: 0.5, w: 0.36 });
      v.shell([[-0.95, 0.9, 1, 0.96, 0.62], [-0.3, 0.9, 1, 0.96, 0.5], [-0.28, 1.22, 0.98, 0.9, 0.5], [0.34, 1.2, 0.98, 0.9, 0.5], [0.7, 1.28, 1, 0.8, 0.5], [0.93, 1.1, 0.94, 0.8, 0.56]], v.paint, { r: [0.14, 0.08] });
      v.flares(C.ink, { t: 0.13, deep: 0.26 });
      v.cab({ z: [-0.28, -0.24, 0.18, 0.38], y0: 1.18, y1: 1.92, wb: 0.86, wt: 0.72, pill: [0.0], r: 0.14 });
      v.box([0, 0.93, v.Z(-0.63)], [W * 1.6, 0.05, L * 0.62], C.ink, 0.01);
      v.pair((s) => v.box([s * (W - 0.07), 1.06, v.Z(-0.63)], [0.13, 0.34, L * 0.66], v.paint, 0.05));
      v.box([0, 1.06, -L + 0.14], [W * 1.9, 0.34, 0.1], v.paint, 0.04);
      v.cyl([0, 1.14, -1.55], 0.42, 0.26, C.rubber).cyl([0, 1.28, -1.55], 0.2, 0.05, C.cream);
      v.pair((s) => v.tube([[s * 0.82, 1.15, -0.92], [s * 0.7, 2.05, -0.72]], 0.055, C.ink));
      v.bar([-0.7, 2.05, -0.72], [0.7, 2.05, -0.72], 0.055, C.ink);
      for (const x of [-0.45, -0.15, 0.15, 0.45]) { v.cyl([x, 2.15, -0.72], 0.11, 0.12, C.ink, "z"); v.cyl([x, 2.15, -0.65], 0.085, 0.02, C.lamp, "z", { ink: false }); }
      v.head(W * 0.66, 0.96, L - 0.13, { r: 0.13 });
      v.grille(0.94, L - 0.14, W * 0.76, 0.26, { teeth: 5 });
      v.bumper(L, 0.66, C.trim, { h: 0.2 }).bumper(-L, 0.7, C.trim);
      v.pair((s) => v.tube([[s * 0.4, 0.56, L - 0.08], [s * 0.45, 1.16, L - 0.05]], 0.05, C.chrome));
      v.bar([-0.7, 1.12, L - 0.05], [0.7, 1.12, L - 0.05], 0.045, C.chrome);
      v.tail(W * 0.82, 1.08, -L + 0.08, { w: 0.14, h: 0.26 }).plateNo(-L, 0.94);
      v.mirrors(0.3, 1.34, C.ink, W - 0.06);
    },
  },

  // Kanyon 4x4 — expedition box: snorkel, tent roll, jerry cans, spare on the back door.
  safari_4x4: {
    model: "suv_lux", roof: 2.02,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "steel", rim: C.cream, lugged: true, r: 0.5, w: 0.34 });
      v.shell([[-0.88, 1.24, 0.96, 0.92, 0.55], [0.36, 1.2, 0.95, 0.9, 0.48], [0.9, 1.16, 0.92, 0.84, 0.55]], v.paint, { r: [0.08, 0.05] });
      v.flares(C.ink, { t: 0.12, deep: 0.3, from: 0.1, to: 0.9 });
      v.cab({ z: [-0.88, -0.87, 0.28, 0.38], y0: 1.2, y1: 1.94, wb: 0.9, wt: 0.82, roof: C.cream, pill: [-0.56, -0.16], r: 0.08, post: 0.1 });
      v.head(W * 0.66, 0.98, L - 0.21, { r: 0.13 });
      v.grille(0.94, L - 0.22, W * 0.72, 0.3, { bars: 3 });
      v.bumper(L, 0.66, C.ink, { h: 0.2 }).bumper(-L + 0.1, 0.68, C.ink);
      v.box([0, 0.68, L - 0.04], [0.34, 0.2, 0.08], C.steel, 0.04);
      v.tube([[W - 0.04, 1.0, 1.15], [W - 0.04, 1.24, 0.98], [W - 0.1, 2.14, 0.7]], 0.065, C.ink).box([W - 0.1, 2.16, 0.74], [0.17, 0.16, 0.18], C.ink, 0.05);
      v.pair((s) => v.bar([s * 0.74, 2.04, 0.45], [s * 0.74, 2.04, -1.9], 0.03, C.ink));
      for (const z of [0.45, -0.3, -1.1, -1.9]) v.bar([-0.74, 2.04, z], [0.74, 2.04, z], 0.028, C.ink);
      v.cyl([0, 2.2, 0.08], 0.17, 1.3, C.orange, "x").cyl([0, 2.2, 0.08], 0.18, 0.1, C.ink, "x");
      v.box([-0.35, 2.19, -0.75], [0.55, 0.26, 0.8], C.wood, 0.05).box([0.38, 2.22, -0.95], [0.3, 0.32, 0.5], C.red, 0.07).box([0.38, 2.22, -0.45], [0.3, 0.32, 0.36], C.leaf, 0.07);
      v.cyl([0.2, 1.22, -L + 0.19], 0.43, 0.22, C.rubber, "z").cyl([0.2, 1.22, -L + 0.09], 0.2, 0.05, C.cream, "z");
      v.tail(W * 0.8, 1.04, -L + 0.2, { w: 0.14, h: 0.3 }).plateNo(-L + 0.04, 0.68);
      v.flank(-0.3, 0.32, 0.86, 0.14, C.cream, 0.958);
      v.mirrors(0.34, 1.32, C.ink, W - 0.06);
    },
  },

  // Bozkurt Prestige — a rolling vault: slab sides, letterbox windows, grille like a bank door.
  lux_suv: {
    model: "suv_lux", roof: 1.94,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "dish", rim: C.chrome, r: 0.5, w: 0.38 });
      v.shell([[-0.95, 1.38, 0.98, 0.94, 0.5], [0.3, 1.34, 0.97, 0.94, 0.42], [0.93, 1.3, 1, 0.92, 0.5]], v.paint, { r: [0.1, 0.06] });
      v.flares(v.paint, { t: 0.1, deep: 0.24 });
      v.cab({ z: [-0.93, -0.89, 0.18, 0.36], y0: 1.34, y1: 1.9, wb: 0.9, wt: 0.8, pill: [-0.55, -0.16], r: 0.1, sill: 0.1, band: 0.13, post: 0.18 });
      v.grille(1.0, L - 0.11, 0.8, 0.58, { teeth: 8, frame: C.chrome });
      v.head(W * 0.74, 1.14, L - 0.12, { w: 0.3, h: 0.12 });
      v.bumper(L, 0.62, C.ink, { h: 0.26 }).bumper(-L, 0.66, C.ink, { h: 0.24 });
      v.pair((s) => v.box([s * (W - 0.1), 0.44, 0], [0.2, 0.09, L * 0.95], C.chrome, 0.04));
      v.tail(W * 0.82, 1.18, -L + 0.1, { w: 0.13, h: 0.4 }).plateNo(-L, 0.9);
      v.flank(-0.92, 0.92, 1.24, 0.05, C.chrome, 0.985);
      v.beacon(-0.5, 1.92, 0.15, "#2f86ff", { w: 0.14, h: 0.1, d: 0.14, col: 1 });
      v.mirrors(0.28, 1.44, C.chrome, W - 0.06);
    },
  },

  // Başak T90 — the village workhorse: huge lugged rears, tin canopy, puffing stack.
  tractor: {
    model: "tractor", roof: 2.46,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "dish", rim: C.yellow, lugged: true, axles: [{ z: fz, steer: 1, r: 0.4, w: 0.28 }, { z: rz, steer: 0, r: 0.72, w: 0.48 }] });
      v.box([0, 0.66, 0.1], [0.66, 0.4, L * 1.5], C.trim, 0.08);
      v.prof([[0.05, 0.78], [1.9, 0.78], [1.86, 1.3], [1.5, 1.46], [0.05, 1.5]], -0.4, 0.4, v.paint, 0.15);
      v.pair((s) => { for (let i = 0; i < 5; i++) v.box([s * 0.4, 1.02, 0.55 + i * 0.22], [0.02, 0.34, 0.07], C.ink, 0, { ink: false }); });
      v.head(0.19, 1.22, 1.96, { r: 0.13 });
      v.grille(0.95, 1.94, 0.6, 0.28, { bars: 3 });
      v.box([0, 0.55, 1.88], [0.8, 0.3, 0.26], C.ink, 0.06);
      v.pair((s) => v.flare(rz, v.paint, { r: 0.74, t: 0.14, deep: 0.46, from: 0.14, to: 0.86 }));
      v.cyl([0.28, 1.95, 0.62], 0.075, 1.0, C.ink).cyl([0.28, 2.5, 0.62], 0.11, 0.14, C.ink).ball([0.33, 2.76, 0.54], 0.13, C.white).ball([0.44, 2.94, 0.4], 0.09, C.white);
      v.box([0, 0.95, -0.75], [0.8, 0.14, 0.9], C.trim, 0.04);
      v.driver(0, 1.12, -0.86, C.red, C.wood);
      v.box([0, 1.1, -0.95], [0.5, 0.16, 0.5], C.ink, 0.06);
      v.torus([0, 1.66, -0.3], 0.18, 0.035, C.ink, [-1, 0, 0]).bar([0, 1.4, -0.05], [0, 1.66, -0.3], 0.035, C.ink);
      v.pair((s) => { v.bar([s * 0.55, 1.0, -0.05], [s * 0.58, 2.38, -0.2], 0.04, C.ink); v.bar([s * 0.55, 1.4, -1.45], [s * 0.58, 2.38, -1.35], 0.04, C.ink); });
      v.box([0, 2.44, -0.76], [1.4, 0.14, 1.5], C.cream, 0.07).box([0, 2.53, -0.76], [1.0, 0.07, 1.1], C.red, 0.03);
      v.tail(W * 0.7, 1.55, -L + 0.5, { w: 0.14, h: 0.12 });
      v.beacon(0.45, 2.56, -0.2, C.amber, { w: 0.14, d: 0.14 });
    },
  },
  // Toprak 4x2 — site brute: glass cab, front loader bucket, counterweight.
  traktor_ag: {
    model: "tractor", roof: 2.62,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "steel", rim: C.cream, lugged: true, axles: [{ z: fz * 0.86, steer: 1, r: 0.48, w: 0.34 }, { z: rz, steer: 0, r: 0.7, w: 0.48 }] });
      v.box([0, 0.72, -0.1], [0.8, 0.44, L * 1.55], C.ink, 0.08);
      v.box([0, 1.22, 0.62], [0.9, 0.6, 1.1], v.paint, 0.16);
      v.cab({ z: [-0.78, -0.72, -0.04, 0.02], y0: 1.34, y1: 2.54, wb: 0.66, wt: 0.6, roof: C.yellow, pill: [-0.4], r: 0.14, sill: 0.04, band: 0.12 });
      v.box([0, 1.2, -0.8], [1.2, 0.36, 1.45], v.paint, 0.1);
      v.pair((s) => v.flare(rz, C.ink, { r: 0.72, t: 0.12, deep: 0.48, from: 0.1, to: 0.9 }));
      v.pair((s) => v.tube([[s * 0.56, 1.3, 0.1], [s * 0.66, 1.62, 1.0], [s * 0.66, 0.66, L - 0.4]], 0.07, C.yellow));
      v.prof([[L - 0.46, 0.3], [L - 0.01, 0.24], [L - 0.06, 0.38], [L - 0.34, 0.8], [L - 0.48, 0.78]], -W + 0.06, W - 0.06, C.yellow, 0.04);
      for (let i = 0; i < 7; i++) v.box([-0.72 + i * 0.24, 0.26, L - 0.06], [0.08, 0.06, 0.12], C.steel, 0);
      v.head(0.28, 1.34, 1.2, { r: 0.11 });
      v.cyl([-0.36, 2.0, 0.34], 0.07, 1.1, C.ink).cyl([-0.36, 2.6, 0.34], 0.1, 0.14, C.ink);
      v.box([0, 0.9, -L + 0.2], [1.3, 0.5, 0.3], C.yellow, 0.08);
      for (let i = 0; i < 5; i++) v.box([-0.48 + i * 0.24, 0.9, -L + 0.045], [0.09, 0.4, 0.012], C.ink, 0, { ink: false, rot: [0, 0, 0.5] });
      v.tail(W * 0.5, 1.2, -L + 0.45, { w: 0.14, h: 0.14 });
      v.beacon(0, 2.62, -0.7, C.amber, { w: 0.2, d: 0.2 });
    },
  },
};
