// Electric family, patrol cars, open tops, muscle, limousines and supercars.
import { C } from "./base.js";

// Full-width light "smile" shared by the electric family.
function evFace(v, y, z, w = 0.36) {
  const { W } = v;
  v.box([0, y, z - 0.03], [W * 1.66, 0.16, 0.06], C.ink, 0.07);
  v.head(W * 0.58, y, z, { w, h: 0.085, lens: C.lamp });
  v.box([0, y + 0.012, z + 0.004], [W * 0.55, 0.025, 0.012], C.glint, 0, { ink: false });
}
function evTail(v, y, z) {
  v.box([0, y, z + 0.035], [v.W * 1.7, 0.1, 0.05], C.ink, 0.04);
  v.tail(v.W * 0.56, y, z + 0.008, { w: 0.5, h: 0.06 });
}

function suv(v, roofColor) {
  const { W, L } = v;
  v.shell([[-0.96, 1.08, 0.92, 0.84, 0.46], [-0.75, 1.16, 1, 0.86, 0.36], [0.2, 1.06, 0.95, 0.84, 0.36], [0.62, 1.1, 1, 0.82, 0.36], [0.9, 0.99, 0.95, 0.76, 0.38], [0.975, 0.86, 0.88, 0.7, 0.44]], v.paint, { r: [0.24, 0.1] });
  v.cab({ z: [-0.93, -0.76, 0.06, 0.42], y0: 1.08, y1: 1.72, wb: 0.86, wt: 0.66, roof: roofColor, pill: [-0.2, -0.6], r: 0.22 });
  evFace(v, 0.82, L - 0.02);
  v.grille(0.56, L - 0.03, W * 0.8, 0.14, { color: C.ink });
  v.bumper(L, 0.4, C.trim, { w: W * 1.76 }).bumper(-L, 0.48, C.trim, { w: W * 1.76 });
  evTail(v, 0.98, -L + 0.02);
  v.plateNo(-L, 0.72).mirrors(0.3, 1.18, roofColor, W - 0.06);
  v.pair((s) => v.box([s * (W - 0.06), 0.4, 0], [0.12, 0.16, L * 0.8], C.trim, 0.05));
}

function fastback(v, roofColor) {
  const { W, L } = v;
  v.shell([[-0.96, 0.98, 0.88, 0.8, 0.42], [-0.72, 1.08, 1, 0.76], [-0.3, 0.92, 0.93, 0.76, 0.28], [0.25, 0.9, 0.93, 0.76, 0.28], [0.62, 0.94, 1, 0.76], [0.9, 0.78, 0.94, 0.72], [0.975, 0.66, 0.84, 0.66, 0.36]], v.paint, { r: [0.28, 0.09] });
  v.cab({ z: [-0.88, -0.36, 0.02, 0.46], y0: 0.94, y1: 1.48, wb: 0.84, wt: 0.6, roof: roofColor, pill: [-0.18], r: 0.26 });
  evFace(v, 0.62, L - 0.03);
  v.bumper(L, 0.34, C.trim, { w: W * 1.74 }).bumper(-L, 0.42, C.trim, { w: W * 1.74 });
  evTail(v, 0.86, -L + 0.03);
  v.plateNo(-L, 0.62).mirrors(0.34, 1.0, roofColor, W - 0.06);
}

function patrol(v, bar) {
  v.beacon(-0.32, bar, -0.2, "#e8334a", { w: 0.52, col: 0 }).beacon(0.32, bar, -0.2, "#2f86ff", { w: 0.52, col: 1 });
  v.box([0, bar + 0.09, -0.2], [0.16, 0.12, 0.24], C.cream, 0.03);
}

function openScreen(v, y0, zBase, w) {
  const a = v.Z(zBase), b = a - 0.24, y1 = y0 + 0.38;
  v.pair((s) => v.bar([s * w, y0, a], [s * w * 0.9, y1, b], 0.035, C.chrome));
  v.bar([-w * 0.9, y1, b], [w * 0.9, y1, b], 0.035, C.chrome);
  v.plate([[-w, y0, a], [w, y0, a], [w * 0.9, y1 - 0.02, b], [-w * 0.9, y1 - 0.02, b]], C.glass);
  v.plate([[w, y0, a], [-w, y0, a], [-w * 0.9, y1 - 0.02, b], [w * 0.9, y1 - 0.02, b]], C.glass);
  v.plate([[-0.5, y0, a + 0.008], [-0.3, y0, a + 0.008], [-0.05, y1 - 0.02, b + 0.008], [-0.25, y1 - 0.02, b + 0.008]], C.glint);
}

export const grand = {
  togg_t10x: {
    model: "togg_t10x", roof: 1.76,
    build(v) { v.tyres({ style: "aero" }); suv(v, C.ink); v.flank(-0.3, 0.3, 0.98, 0.03, C.cream, 0.96); v.bar([0, 1.73, -1.3], [0, 1.9, -1.55], 0.04, C.ink); },
  },
  togg_t10f: {
    model: "togg_t10f", roof: 1.5,
    build(v) { v.tyres({ style: "aero" }); fastback(v, C.ink); v.flank(-0.3, 0.3, 0.78, 0.03, C.cream, 0.93); },
  },
  togg_t10x_lr: {
    model: "togg_t10x", roof: 2.08,
    build(v) {
      v.tyres({ style: "six", rim: C.chrome, r: 0.47 });
      suv(v, C.ink);
      v.flares(C.ink, { t: 0.09 });
      v.pair((s) => v.bar([s * 0.5, 1.75, 0.0], [s * 0.5, 1.75, -1.4], 0.035, C.chrome));
      v.box([0, 1.93, -0.7], [0.94, 0.3, 1.45], C.orange, 0.14).box([0, 1.94, -0.7], [0.96, 0.05, 1.47], C.ink, 0.01);
      v.flank(-0.36, 0.36, 0.62, 0.08, C.orange, 0.96);
    },
  },
  togg_t10f_awd: {
    model: "togg_t10f", roof: 1.56,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "turbo", rim: C.chrome, w: 0.33 });
      fastback(v, C.red);
      v.box([0, 1.12, -L + 0.18], [W * 1.76, 0.1, 0.3], C.red, 0.04, { rot: [-0.3, 0, 0] });
      v.prof([[-1.35, 1.34], [-0.72, 1.5], [-1.28, 1.7]], -0.035, 0.035, C.red, 0.01);
      v.flank(-0.4, 0.42, 0.4, 0.1, C.red, 0.93).topStripe(-0.12, 0.12, 0.48, 0.95, C.red);
      v.exhaust(-0.5, 0.3, -L, 0.08).exhaust(0.5, 0.3, -L, 0.08);
    },
  },
  togg_t10f_gt: {
    model: "togg_t10f", roof: 1.52,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "aero", rim: C.ink, w: 0.34 });
      fastback(v, C.ink);
      v.box([0, 0.2, L - 0.2], [W * 2, 0.06, 0.4], C.ink, 0.02);
      v.pair((s) => { v.box([s * 0.6, 1.26, -L + 0.3], [0.08, 0.5, 0.2], C.ink, 0.02); v.box([s * (W - 0.03), 1.55, -L + 0.22], [0.06, 0.3, 0.44], C.ink, 0.02); v.box([s * (W - 0.04), 0.3, 0], [0.08, 0.14, L * 0.95], C.ink, 0.03); });
      v.box([0, 1.56, -L + 0.22], [W * 1.94, 0.08, 0.36], v.paint, 0.03, { rot: [0.12, 0, 0] });
      v.topStripe(-0.36, -0.2, 0.48, 0.95, C.ink).topStripe(0.2, 0.36, 0.48, 0.95, C.ink);
      v.roundel(-0.02, 0.6, 0.2, C.ink, C.cream);
    },
  },
  // Concept: a glass bubble on a skateboard, with a lidar "thinking cap".
  togg_t8x: {
    model: "togg_t10x", roof: 1.98,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "aero", rim: C.glint, r: 0.48 });
      v.shell([[-0.96, 0.92, 0.82, 0.72, 0.46], [-0.7, 1.12, 1, 0.82, 0.34], [-0.2, 0.86, 0.9, 0.82, 0.34], [0.3, 0.86, 0.9, 0.82, 0.34], [0.7, 1.1, 1, 0.82, 0.34], [0.96, 0.82, 0.8, 0.66, 0.46]], v.paint, { r: [0.3, 0.14] });
      v.flares(C.cream, { t: 0.08 });
      v.cab({ z: [-0.82, -0.48, 0.18, 0.68], y0: 0.9, y1: 1.8, wb: 0.84, wt: 0.56, color: C.cream, pill: [-0.1], r: 0.42, sill: 0.14, band: 0.08, post: 0.05 });
      v.cyl([0, 1.84, -0.35], 0.24, 0.08, C.trim).cyl([0, 1.93, -0.35], 0.17, 0.14, C.ink, "y", { r2: 0.13 });
      v.torus([0, 1.92, -0.35], 0.17, 0.018, C.glint, [Math.PI / 2, 0, 0]);
      evFace(v, 0.66, L - 0.04, 0.2);
      v.bumper(L, 0.44, C.trim, { w: W * 1.5 }).bumper(-L, 0.48, C.trim, { w: W * 1.5 });
      evTail(v, 0.78, -L + 0.06);
      v.flank(-0.34, 0.34, 0.58, 0.05, C.glint, 0.91);
    },
  },

  // Ekip 01 — black and white patrol saloon with an eager push bar.
  police: {
    model: "police", roof: 1.66,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "dish", rim: C.chrome });
      v.shell([[-0.96, 0.94, 0.9, 0.82, 0.4], [-0.75, 1.04, 0.98, 0.84], [0.3, 0.98, 0.96, 0.84], [0.66, 1.0, 0.98, 0.82], [0.95, 0.86, 0.94, 0.76, 0.34]], v.paint, { r: [0.18, 0.07] });
      v.cab({ z: [-0.64, -0.46, 0.12, 0.38], y0: 0.98, y1: 1.56, wb: 0.86, wt: 0.68, roof: C.ink, pill: [-0.14], r: 0.18 });
      v.flank(-0.3, 0.32, 0.66, 0.62, C.ink, 0.975).flank(-0.95, 0.95, 0.9, 0.05, C.blue, 0.985);
      v.roundel(0.0, 0.7, 0.19, C.cream, C.blue);
      v.topStripe(-W * 0.8, W * 0.8, 0.42, 0.94, C.ink);
      patrol(v, 1.58);
      v.head(W * 0.66, 0.7, L - 0.07, { w: 0.34, h: 0.13 });
      v.grille(0.68, L - 0.07, W * 0.62, 0.2, { bars: 3 });
      v.bumper(L - 0.06, 0.42, C.trim);
      v.pair((s) => v.tube([[s * 0.42, 0.34, L - 0.1], [s * 0.42, 0.86, L - 0.03]], 0.04, C.ink));
      v.bar([-0.62, 0.58, L - 0.03], [0.62, 0.58, L - 0.03], 0.04, C.ink);
      v.tail(W * 0.64, 0.82, -L + 0.06, { w: 0.34, h: 0.16 }).bumper(-L, 0.46).plateNo(-L, 0.64).exhaust(-W * 0.5, 0.32, -L, 0.07);
      v.bar([W * 0.4, 1.02, -L + 0.45], [W * 0.46, 2.05, -L + 0.3], 0.012, C.ink);
      v.mirrors(0.31, 1.06, C.ink, W - 0.06);
    },
  },
  // Kobra İnterceptor — a black brute with a ram bar, spot lamps and a yellow fang stripe.
  police_interceptor: {
    model: "police", roof: 1.46,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "steel", rim: C.trim, r: 0.44, w: 0.34 });
      v.shell([[-0.96, 1.0, 0.92, 0.82, 0.4], [-0.6, 1.14, 1, 0.82, 0.3], [-0.1, 0.98, 0.94, 0.82, 0.24], [0.5, 1.0, 0.96, 0.82, 0.24], [0.92, 0.9, 0.98, 0.86, 0.28], [0.95, 0.82, 0.95, 0.84, 0.34]], v.paint, { r: [0.1, 0.05] });
      v.cab({ z: [-0.72, -0.44, 0.0, 0.26], y0: 1.02, y1: 1.4, wb: 0.84, wt: 0.66, pill: [-0.2], r: 0.08, sill: 0.04, band: 0.07 });
      v.box([0, 1.06, v.Z(0.58)], [0.66, 0.2, 0.8], v.paint, 0.07).box([0, 1.07, v.Z(0.58) + 0.4], [0.5, 0.1, 0.03], C.red, 0);
      patrol(v, 1.4);
      v.head(W * 0.7, 0.72, L - 0.11, { w: 0.28, h: 0.07 });
      v.grille(0.66, L - 0.1, W * 0.9, 0.24, { teeth: 6 });
      v.pair((s) => v.tube([[s * 0.55, 0.3, L - 0.16], [s * 0.55, 0.92, L - 0.04], [s * 0.82, 0.86, L - 0.12]], 0.05, C.chrome));
      v.bar([-0.55, 0.5, L - 0.05], [0.55, 0.5, L - 0.05], 0.05, C.chrome).bar([-0.55, 0.84, L - 0.04], [0.55, 0.84, L - 0.04], 0.05, C.chrome);
      v.pair((s) => { v.cyl([s * (W - 0.12), 1.14, v.Z(0.24)], 0.09, 0.14, C.chrome, "z"); v.cyl([s * (W - 0.12), 1.14, v.Z(0.24) + 0.08], 0.065, 0.02, C.lamp, "z", { ink: false }); });
      v.tail(W * 0.55, 0.9, -L + 0.06, { w: 0.55, h: 0.09 }).bumper(-L, 0.46, C.ink).plateNo(-L, 0.66);
      v.exhaust(-W * 0.5, 0.32, -L, 0.11).exhaust(W * 0.5, 0.32, -L, 0.11);
      v.box([0, 1.18, -L + 0.14], [W * 1.8, 0.12, 0.2], C.ink, 0.04);
      v.flank(-0.95, 0.9, 0.52, 0.09, C.yellow, 0.95).flank(-0.6, -0.4, 0.66, 0.2, C.cream, 0.975);
    },
  },

  // Bora Spyder — round-bottomed open tourer; the driver's scarf says it all.
  roadster: {
    model: "roadster", roof: 1.45,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "wire", rim: C.chrome, whitewall: true });
      v.shell([[-0.96, 0.62, 0.68, 0.56, 0.42], [-0.72, 0.98, 0.98, 0.7], [-0.45, 0.94, 0.98, 0.7], [-0.15, 0.78, 0.9, 0.78, 0.26], [0.1, 0.82, 0.9, 0.76, 0.26], [0.56, 0.92, 0.98, 0.66], [0.86, 0.78, 0.92, 0.62], [0.97, 0.6, 0.66, 0.5, 0.36]], v.paint, { r: [0.34, 0.1] });
      v.box([0, 0.83, -0.33], [W * 1.28, 0.05, 1.05], C.woodDark, 0.02);
      v.box([0, 1.0, -0.82], [W * 1.3, 0.3, 0.2], C.woodDark, 0.08);
      v.driver(-0.34, 0.8, -0.45, C.cream, C.ink, C.yellow);
      openScreen(v, 0.92, 0.18, W * 0.7);
      v.pair((s) => v.ball([s * W * 0.6, 0.78, v.Z(0.84)], 0.19, v.paint, [1, 1, 1.2]));
      v.head(W * 0.6, 0.79, v.Z(0.84) + 0.25, { r: 0.13 });
      v.grille(0.55, L - 0.05, 0.56, 0.2, { bars: 3, frame: C.chrome });
      v.bumper(L, 0.36, C.chrome, { w: W * 1.2, h: 0.09 }).bumper(-L, 0.44, C.chrome, { w: W * 1.2, h: 0.09 });
      v.tail(W * 0.42, 0.74, -L + 0.08, { round: 0.085 }).plateNo(-L, 0.58).exhaust(-W * 0.4, 0.3, -L, 0.07).exhaust(-W * 0.18, 0.3, -L, 0.07);
      v.topStripe(-0.13, 0.13, 0.3, 0.95, C.cream).topStripe(-0.13, 0.13, -0.96, -0.62, C.cream);
      v.mirrors(0.16, 0.96, C.chrome, W - 0.06);
    },
  },
  // Vortex Spider S — mid-engined dart with twin headrest humps and gaping side intakes.
  spider_rs: {
    model: "roadster", roof: 1.34,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "star", rim: C.ink, w: 0.34 });
      v.shell([[-0.96, 0.92, 0.92, 0.82, 0.34], [-0.6, 1.0, 1, 0.82, 0.22], [-0.22, 0.72, 0.82, 0.76, 0.22], [0.24, 0.7, 0.82, 0.74, 0.22], [0.6, 0.86, 1, 0.6, 0.22], [0.97, 0.4, 0.74, 0.56, 0.24]], v.paint, { r: [0.2, 0.05] });
      v.box([0, 0.74, 0.02], [W * 1.24, 0.05, 1.0], C.ink, 0.02);
      v.driver(-0.32, 0.7, -0.08, C.ink, C.red);
      openScreen(v, 0.8, 0.3, W * 0.62);
      v.pair((s) => v.prof([[-1.55, 0.95], [-0.55, 0.95], [-0.62, 1.3], [-0.85, 1.32]], s * 0.34 - 0.2, s * 0.34 + 0.2, v.paint, 0.07));
      v.pair((s) => v.box([s * (W - 0.08), 0.6, -0.5], [0.14, 0.34, 0.42], C.ink, 0.06));
      for (let i = 0; i < 4; i++) v.box([0, 1.02, -1.0 - i * 0.2], [0.34, 0.05, 0.09], C.ink, 0.01);
      v.head(W * 0.58, 0.55, L - 0.2, { w: 0.3, h: 0.09 });
      v.box([0, 0.2, L - 0.14], [W * 1.94, 0.07, 0.28], C.ink, 0.02).grille(0.33, L - 0.04, W * 0.8, 0.12);
      v.tail(W * 0.6, 0.76, -L + 0.08, { w: 0.5, h: 0.07 }).box([0, 0.36, -L + 0.14], [W * 1.7, 0.2, 0.2], C.ink, 0.03);
      v.exhaust(-0.12, 0.6, -L + 0.06, 0.09).exhaust(0.12, 0.6, -L + 0.06, 0.09).plateNo(-L, 0.42);
      v.box([0, 1.1, -L + 0.14], [W * 1.9, 0.05, 0.22], C.ink, 0.02).pair((s) => v.box([s * 0.5, 1.0, -L + 0.14], [0.06, 0.16, 0.1], C.ink, 0.01));
      v.flank(-0.2, 0.3, 0.34, 0.1, C.ink, 0.82).topStripe(-0.06, 0.06, 0.4, 0.96, C.ink);
      v.mirrors(0.3, 0.86, C.ink, W - 0.06);
    },
  },

  // Fırtına V8 — all bonnet and rear tyre, with a blower bursting through the hood.
  muscle: {
    model: "muscle", roof: 1.46,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "six", rim: C.chrome, axles: [{ z: fz, steer: 1, r: 0.39, w: 0.28 }, { z: rz, steer: 0, r: 0.49, w: 0.42 }] });
      v.shell([[-0.975, 1.12, 0.94, 0.86, 0.5], [-0.62, 1.2, 1, 0.84, 0.34], [-0.3, 1.02, 0.92, 0.84, 0.26], [0.2, 0.94, 0.92, 0.84, 0.22], [0.96, 0.86, 0.94, 0.84, 0.28]], v.paint, { r: [0.14, 0.05] });
      v.cab({ z: [-0.74, -0.52, -0.16, 0.08], y0: 1.02, y1: 1.45, wb: 0.82, wt: 0.64, pill: [-0.4], r: 0.12, sill: 0.04, band: 0.07 });
      v.box([0, 1.02, v.Z(0.5)], [0.52, 0.24, 0.62], C.chrome, 0.05);
      v.box([0, 1.21, v.Z(0.5)], [0.66, 0.2, 0.42], C.trim, 0.08);
      for (const x of [-0.18, 0, 0.18]) v.cyl([x, 1.22, v.Z(0.5) + 0.22], 0.08, 0.04, C.ink, "z");
      v.box([0, 0.68, L - 0.06], [W * 1.78, 0.34, 0.06], C.ink, 0.06);
      v.head(W * 0.72, 0.68, L - 0.02, { r: 0.11 }).head(W * 0.46, 0.68, L - 0.02, { r: 0.11 }).head(W * 0.72, 0.68, L - 0.015, { r: 0.11 });
      v.bumper(L, 0.4, C.chrome, { w: W * 1.96, h: 0.14 }).bumper(-L, 0.56, C.chrome, { w: W * 1.96, h: 0.14 });
      v.tail(W * 0.6, 0.9, -L + 0.02, { w: 0.5, h: 0.14 }).plateNo(-L, 0.74);
      v.pair((s) => { v.cyl([s * (W - 0.1), 0.3, 0.05], 0.09, L * 0.8, C.chrome, "z"); });
      v.topStripe(-0.34, -0.1, 0.1, 0.95, C.cream).topStripe(0.1, 0.34, 0.1, 0.95, C.cream).topStripe(-0.34, -0.1, -0.97, -0.74, C.cream).topStripe(0.1, 0.34, -0.97, -0.74, C.cream);
      v.mirrors(0.06, 1.08, C.chrome, W - 0.06);
    },
  },

  // Asil V12 — endlessly long protocol car with fender flags.
  limo: {
    model: "limo", roof: 1.66,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "cap", rim: C.chrome, whitewall: true });
      v.shell([[-0.975, 0.92, 0.88, 0.8, 0.42], [-0.82, 1.06, 0.98, 0.84], [0.45, 1.02, 0.96, 0.84], [0.72, 1.04, 0.98, 0.78], [0.975, 0.9, 0.9, 0.74, 0.34]], v.paint, { r: [0.2, 0.08] });
      v.cab({ z: [-0.76, -0.66, 0.32, 0.46], y0: 1.02, y1: 1.6, wb: 0.86, wt: 0.72, pill: [-0.42, -0.14, 0.14], r: 0.18, post: 0.16 });
      v.flank(-0.95, 0.95, 0.72, 0.06, C.chrome, 0.975);
      v.head(W * 0.68, 0.76, L - 0.06, { w: 0.3, h: 0.16 });
      v.grille(0.72, L - 0.03, 0.62, 0.4, { teeth: 7, frame: C.chrome });
      v.ball([0, 1.05, L - 0.12], 0.06, C.yellow);
      v.bumper(L, 0.4, C.chrome).bumper(-L, 0.46, C.chrome).plateNo(-L, 0.64);
      v.tail(W * 0.76, 0.86, -L + 0.06, { w: 0.14, h: 0.34 }).exhaust(-W * 0.5, 0.3, -L, 0.08);
      v.pair((s) => { v.bar([s * (W - 0.12), 0.95, L - 0.35], [s * (W - 0.12), 1.45, L - 0.4], 0.018, C.chrome); v.box([s * (W - 0.12), 1.36, L - 0.54], [0.03, 0.2, 0.28], C.red, 0.005); v.ball([s * (W - 0.12), 1.36, L - 0.54], 0.045, C.cream, [0.6, 1, 1]); });
      v.mirrors(0.4, 1.08, C.chrome, W - 0.06);
    },
  },
  // Asil Sovereign V12 — two-tone landau with a raised royal cabin and curtained windows.
  vip_maybach: {
    model: "limo", roof: 1.94,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "dish", rim: C.chrome, r: 0.45 });
      v.shell([[-0.975, 0.96, 0.9, 0.8, 0.42], [-0.76, 1.18, 1, 0.82], [-0.2, 0.96, 0.94, 0.82], [0.4, 0.98, 0.94, 0.8], [0.7, 1.06, 1, 0.7], [0.975, 0.88, 0.86, 0.66, 0.34]], v.paint, { r: [0.3, 0.1] });
      v.cab({ z: [0.0, 0.08, 0.3, 0.46], y0: 0.98, y1: 1.6, wb: 0.84, wt: 0.68, pill: [], r: 0.14, rear: false });
      v.cab({ z: [-0.72, -0.62, -0.04, 0.02], y0: 1.02, y1: 1.88, wb: 0.9, wt: 0.74, color: C.cream, pill: [-0.33], r: 0.28, front: false, sill: 0.18, band: 0.16, post: 0.14 });
      v.pair((s) => { for (const z of [-0.9, -0.3]) v.box([s * (W * 0.8), 1.5, z], [0.05, 0.3, 0.12], C.red, 0.02); });
      v.flank(-0.95, 0.95, 0.62, 0.34, C.cream, 0.95).flank(-0.95, 0.95, 0.82, 0.045, C.yellow, 0.955);
      v.head(W * 0.66, 0.74, L - 0.06, { r: 0.13 }).head(W * 0.42, 0.66, L - 0.06, { r: 0.085 }).head(W * 0.66, 0.74, L - 0.055, { r: 0.13 });
      v.grille(0.74, L - 0.04, 0.5, 0.48, { teeth: 6, frame: C.yellow });
      v.ball([0, 1.1, L - 0.14], 0.08, C.yellow, [0.7, 1.3, 1]);
      v.bumper(L, 0.4, C.chrome).bumper(-L, 0.46, C.chrome).plateNo(-L, 0.66);
      v.tail(W * 0.72, 0.9, -L + 0.06, { round: 0.11 }).exhaust(-W * 0.5, 0.3, -L, 0.08).exhaust(W * 0.5, 0.3, -L, 0.08);
      v.mirrors(0.38, 1.04, C.yellow, W - 0.06);
    },
  },

  // Apex GT-R — cab-forward hunter with a shark fin.
  gt: {
    model: "gt", roof: 1.34,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "turbo", rim: C.cream, w: 0.35 });
      v.shell([[-0.96, 0.96, 0.96, 0.88, 0.36], [-0.56, 1.02, 1, 0.74, 0.22], [-0.1, 0.76, 0.86, 0.7, 0.2], [0.34, 0.74, 0.88, 0.68, 0.2], [0.58, 0.88, 1, 0.56, 0.22], [0.9, 0.56, 0.9, 0.5, 0.2], [0.975, 0.36, 0.7, 0.46, 0.22]], v.paint, { r: [0.36, 0.05] });
      v.cab({ z: [-0.62, -0.18, 0.14, 0.62], y0: 0.76, y1: 1.3, wb: 0.66, wt: 0.44, color: C.ink, roof: v.paint, pill: [-0.12], r: 0.26 });
      v.prof([[-2.15, 0.95], [-0.5, 1.22], [-1.75, 1.52], [-2.15, 1.5]], -0.04, 0.04, v.paint, 0.012);
      v.head(W * 0.62, 0.5, L - 0.2, { w: 0.34, h: 0.065 });
      v.box([0, 0.18, L - 0.16], [W * 1.94, 0.07, 0.3], C.ink, 0.02).grille(0.3, L - 0.05, 0.8, 0.12);
      v.pair((s) => v.box([s * (W - 0.09), 0.56, -0.55], [0.16, 0.3, 0.6], C.ink, 0.07));
      v.tail(W * 0.55, 0.82, -L + 0.08, { w: 0.62, h: 0.06 }).box([0, 0.36, -L + 0.16], [W * 1.8, 0.26, 0.22], C.ink, 0.03);
      v.exhaust(-0.16, 0.54, -L + 0.06, 0.11).exhaust(0.16, 0.54, -L + 0.06, 0.11).plateNo(-L, 0.38);
      v.box([0, 1.18, -L + 0.14], [W * 1.96, 0.06, 0.28], C.ink, 0.03).pair((s) => v.box([s * (W - 0.1), 1.04, -L + 0.16], [0.07, 0.3, 0.18], C.ink, 0.02));
      v.topStripe(-0.3, -0.18, 0.62, 0.95, C.cream).flank(-0.3, 0.34, 0.34, 0.07, C.cream, 0.87);
      v.mirrors(0.36, 0.86, C.ink, W - 0.06);
    },
  },
  // Şimşek V10 — lightning wedge: huge angular intakes and a glass window onto the engine.
  simsek_v10: {
    model: "hyper", roof: 1.28,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "star", rim: C.ink, w: 0.36 });
      v.shell([[-0.95, 1.04, 0.98, 0.9, 0.36], [-0.5, 1.02, 1, 0.82, 0.22], [0.0, 0.82, 0.94, 0.8, 0.2], [0.55, 0.72, 0.98, 0.82, 0.2], [0.97, 0.34, 0.86, 0.76, 0.2]], v.paint, { r: [0.05, 0.03] });
      v.cab({ z: [-0.5, -0.2, 0.06, 0.6], y0: 0.74, y1: 1.24, wb: 0.72, wt: 0.5, roof: C.ink, pill: [-0.14], r: 0.05, rear: false, band: 0.06 });
      v.box([0, 1.08, -1.45], [0.9, 0.08, 0.9], C.ink, 0.02);
      for (let i = 0; i < 4; i++) v.box([0, 1.15, -1.75 + i * 0.2], [0.78 - i * 0.04, 0.035, 0.07], C.chrome, 0.01);
      v.pair((s) => v.prof([[-1.05, 0.4], [-0.2, 0.42], [-0.72, 0.96], [-1.05, 0.92]], s * (W - 0.08) - 0.08, s * (W - 0.08) + 0.08, C.ink, 0.03));
      v.pair((s) => v.plate(s > 0 ? [[0.3, 0.7, L - 0.62], [0.8, 0.62, L - 0.5], [0.74, 0.67, L - 0.68]] : [[-0.8, 0.62, L - 0.5], [-0.3, 0.7, L - 0.62], [-0.74, 0.67, L - 0.68]], C.ink));
      v.head(W * 0.6, 0.45, L - 0.09, { w: 0.34, h: 0.06 });
      v.box([0, 0.18, L - 0.16], [W * 2, 0.07, 0.3], C.ink, 0.01);
      v.box([0, 0.8, -L + 0.14], [W * 1.84, 0.26, 0.06], C.ink, 0.01).tail(W * 0.58, 0.82, -L + 0.09, { w: 0.5, h: 0.07 });
      v.box([0, 0.36, -L + 0.18], [W * 1.8, 0.28, 0.24], C.ink, 0.02).exhaust(-0.18, 0.56, -L + 0.08, 0.1).exhaust(0.18, 0.56, -L + 0.08, 0.1).plateNo(-L, 0.38);
      v.box([0, 1.12, -L + 0.2], [W * 1.9, 0.07, 0.26], C.ink, 0.01, { rot: [-0.2, 0, 0] });
      v.topStripe(-0.05, 0.05, 0.6, 0.96, C.ink).flank(-0.2, 0.36, 0.32, 0.1, C.ink, 0.96);
      v.mirrors(0.36, 0.82, C.ink, W - 0.06);
    },
  },
  // Zirve LM-9 — endurance prototype: teardrop canopy between tall pontoons, full-length fin.
  zirve_hyper: {
    model: "hyper", roof: 1.3,
    build(v) {
      const { W, L, fz, rz } = v;
      v.tyres({ style: "dish", rim: C.cream, w: 0.36 });
      v.shell([[-0.96, 0.62, 0.8, 0.72, 0.3], [-0.3, 0.6, 0.62, 0.56, 0.2], [0.4, 0.58, 0.6, 0.5, 0.2], [0.97, 0.3, 0.6, 0.44, 0.2]], v.paint, { r: [0.14, 0.05] });
      v.pair((s) => {
        for (const az of [fz, rz]) {
          const pts = [];
          for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push([az + Math.cos(a) * 0.74, 0.3 + Math.sin(a) * 0.72]); }
          for (let i = 8; i >= 2; i--) { const a = (i / 10) * Math.PI; pts.push([az + Math.cos(a) * 0.52, 0.41 + Math.sin(a) * 0.5]); }
          v.prof(pts, s * (W - 0.21) - 0.21, s * (W - 0.21) + 0.21, v.paint, 0.09);
        }
        v.box([s * (W - 0.2), 0.45, 0], [0.38, 0.3, 1.3], v.paint, 0.12);
      });
      v.cab({ z: [-0.55, -0.12, 0.18, 0.62], y0: 0.58, y1: 1.24, wb: 0.56, wt: 0.34, color: C.cream, pill: [-0.1], r: 0.28, sill: 0.14 });
      v.prof([[-2.2, 0.6], [-0.35, 1.18], [-1.9, 1.52], [-2.2, 1.5]], -0.035, 0.035, C.red, 0.01);
      v.head(W - 0.22, 0.66, fz + 0.62, { w: 0.2, h: 0.13 });
      v.box([0, 0.19, L - 0.18], [W * 2, 0.07, 0.34], C.ink, 0.01);
      v.box([0, 1.1, -L + 0.18], [W * 1.98, 0.06, 0.3], C.ink, 0.02).pair((s) => v.box([s * (W - 0.04), 0.96, -L + 0.2], [0.07, 0.42, 0.4], C.red, 0.02));
      v.tail(W - 0.2, 0.72, -L + 0.14, { w: 0.14, h: 0.28 }).exhaust(0, 0.5, -L + 0.06, 0.13).plateNo(-L, 0.3);
      v.roundel(-0.02, 0.45, 0.2, C.cream, C.red);
      v.topStripe(-0.14, 0.14, 0.62, 0.95, C.cream);
      v.mirrors(0.3, 0.98, C.red, W - 0.2);
    },
  },
  // Fantom EV-X — a floating pebble: faired-in wheels, one dark canopy, glowing seams.
  fantom_apex: {
    model: "hyper", roof: 1.34,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "aero", rim: C.ink, w: 0.3 });
      v.shell([[-0.97, 0.5, 0.6, 0.4, 0.34], [-0.62, 1.02, 1, 0.66, 0.22], [-0.2, 0.84, 0.96, 0.7, 0.2], [0.3, 0.8, 0.96, 0.66, 0.2], [0.6, 0.92, 1, 0.56, 0.22], [0.98, 0.34, 0.56, 0.3, 0.24]], v.paint, { r: [0.42, 0.12], gap: 0.02 });
      v.cab({ z: [-0.72, -0.24, 0.1, 0.72], y0: 0.76, y1: 1.3, wb: 0.64, wt: 0.3, color: C.ink, glass: "#4a78a8", pill: [], r: 0.3, post: 0.04 });
      v.flank(-0.74, -0.42, 0.58, 0.44, C.ink, 0.985);
      v.pair((s) => v.box([s * (W + 0.004), 0.82, -1.33], [0.012, 0.035, 0.62], "#6ff2ff", 0, { ink: false }));
      v.flank(-0.34, 0.34, 0.46, 0.035, "#6ff2ff", 0.975);
      v.head(W * 0.3, 0.46, L - 0.1, { w: 0.34, h: 0.05 });
      v.topStripe(-0.03, 0.03, 0.72, 0.97, "#6ff2ff");
      v.tail(W * 0.3, 0.56, -L + 0.06, { w: 0.5, h: 0.06 });
      v.box([0, 0.19, -L + 0.24], [W * 1.3, 0.1, 0.4], C.ink, 0.03);
      v.pair((s) => v.prof([[-2.2, 0.5], [-1.5, 0.95], [-2.2, 1.18]], s * (W - 0.14) - 0.035, s * (W - 0.14) + 0.035, C.ink, 0.01));
    },
  },
};
