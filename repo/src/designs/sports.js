// Everyday and motorsport cars. Every entry is its own silhouette.
import { C } from "./base.js";

export const sports = {
  // Volt RS — "the eager pup": raised eyes, toothy grin, a ducktail that wags upward.
  volt: {
    model: "volt", roof: 1.52,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "star" });
      v.shell([[-0.985, 0.92, 0.84, 0.76, 0.42], [-0.9, 1.14, 0.96, 0.84, 0.34], [-0.78, 0.98, 1, 0.84], [-0.5, 1.0, 1, 0.82],
        [-0.12, 0.9, 0.91, 0.8], [0.36, 0.9, 0.92, 0.8], [0.58, 0.96, 1, 0.82], [0.82, 0.9, 0.97, 0.78], [0.95, 0.87, 0.92, 0.76, 0.3], [0.98, 0.8, 0.86, 0.72, 0.34]]);
      v.flares(C.trim, { t: 0.06 });
      v.cab({ z: [-0.68, -0.4, 0.0, 0.34], y0: 0.9, y1: 1.5, wb: 0.84, wt: 0.62, roof: C.plum, pill: [-0.22] });
      v.pair((s) => v.ball([s * W * 0.54, 0.79, L - 0.15], 0.21, v.paint, [1, 1, 0.66]));
      v.head(W * 0.54, 0.77, L - 0.02, { r: 0.155, lid: v.paint });
      v.grille(0.46, L - 0.02, W * 0.92, 0.18, { teeth: 4 });
      v.bumper(L, 0.31, C.trim, { w: W * 1.7 });
      v.tail(W * 0.55, 0.86, -L + 0.02, { w: 0.42, h: 0.11 });
      v.bumper(-L, 0.4, C.trim, { w: W * 1.78 }).plateNo(-L, 0.62);
      v.exhaust(-W * 0.45, 0.3, -L, 0.1);
      v.topStripe(-0.34, -0.12, 0.36, 0.95, C.plum).topStripe(0.02, 0.12, 0.36, 0.95, C.plum);
      v.flank(-0.34, 0.34, 0.5, 0.1, C.plum, 0.92);
      v.mirrors(0.26, 0.98, C.plum, W - 0.06);
    },
  },

  // Serçe 124 — tiny upright saloon with a roof rack of holiday luggage.
  serce: {
    model: "retro", roof: 1.9,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "cap", rim: C.cream, whitewall: true, w: 0.22 });
      v.shell([[-0.97, 0.86, 0.86, 0.76, 0.4], [-0.82, 1.0, 0.94, 0.8], [-0.5, 1.02, 0.94, 0.8], [0.45, 1.0, 0.94, 0.8], [0.82, 0.93, 0.93, 0.76], [0.96, 0.82, 0.86, 0.7, 0.36]], v.paint, { r: [0.26, 0.1] });
      v.cab({ z: [-0.62, -0.5, 0.2, 0.42], y0: 0.98, y1: 1.62, wb: 0.86, wt: 0.72, roof: C.teal, pill: [-0.14], r: 0.26 });
      v.head(W * 0.6, 0.76, L - 0.03, { r: 0.14 });
      v.grille(0.6, L - 0.02, W * 0.6, 0.2, { bars: 3, color: C.trim });
      v.bumper(L, 0.44, C.chrome, { w: W * 1.86, h: 0.11 }).bumper(-L, 0.46, C.chrome, { w: W * 1.86, h: 0.11 });
      v.tail(W * 0.66, 0.76, -L + 0.04, { w: 0.16, h: 0.24 }).plateNo(-L, 0.66);
      v.exhaust(-W * 0.5, 0.34, -L, 0.05);
      v.flank(-0.9, 0.9, 0.82, 0.05, C.chrome, 0.93);
      v.pair((s) => v.tube([[s * 0.52, 1.6, 0.25], [s * 0.52, 1.7, 0.2], [s * 0.52, 1.7, -0.85], [s * 0.52, 1.6, -0.9]], 0.025, C.trim));
      v.box([0, 1.79, -0.55], [0.82, 0.16, 0.5], C.wood, 0.05).box([0, 1.79, -0.55], [0.84, 0.18, 0.07], C.woodDark, 0.02);
      v.cyl([0, 1.8, 0.0], 0.11, 1.1, C.red, "x").cyl([0, 1.8, 0.0], 0.115, 0.14, C.cream, "x");
      v.mirrors(0.36, 1.05, C.chrome, W - 0.06);
    },
  },

  // Şahin 1.6 — the neighbourhood show-off: ruler-flat, slammed rear, louvres and a red blade stripe.
  sahin: {
    model: "retro", roof: 1.46,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "wire", rim: C.chrome });
      v.shell([[-0.975, 0.98, 0.94, 0.9, 0.38], [-0.62, 0.99, 0.97, 0.92, 0.3], [-0.3, 0.95, 0.95, 0.9, 0.24], [0.45, 0.92, 0.95, 0.9, 0.22], [0.975, 0.86, 0.94, 0.88, 0.28]], v.paint, { r: [0.07, 0.04] });
      v.cab({ z: [-0.56, -0.38, 0.1, 0.32], y0: 0.93, y1: 1.43, wb: 0.86, wt: 0.68, pill: [-0.13], r: 0.07, sill: 0.05 });
      for (let i = 0; i < 4; i++) v.box([0, 1.06 + i * 0.09, v.Z(-0.555 + i * 0.047)], [W * 1.45 - i * 0.07, 0.035, 0.09], C.ink, 0.012);
      v.grille(0.66, L - 0.01, W * 1.72, 0.3, { bars: 1 });
      v.head(W * 0.74, 0.66, L - 0.01, { r: 0.1 }).head(W * 0.46, 0.66, L - 0.01, { r: 0.1 }).head(W * 0.74, 0.66, L - 0.005, { r: 0.1 });
      v.bumper(L, 0.4, C.chrome, { w: W * 1.96, h: 0.1 }).bumper(-L, 0.46, C.chrome, { w: W * 1.96, h: 0.1 });
      v.box([0, 0.24, L - 0.14], [W * 1.7, 0.1, 0.18], C.ink, 0.03);
      v.box([0, 0.74, -L + 0.03], [W * 1.76, 0.26, 0.04], C.ink, 0.02);
      v.tail(W * 0.62, 0.75, -L + 0.02, { w: 0.46, h: 0.2 }).plateNo(-L, 0.58);
      v.exhaust(W * 0.45, 0.3, -L, 0.085).exhaust(W * 0.68, 0.3, -L, 0.085);
      v.flank(-0.94, 0.94, 0.7, 0.07, C.red, 0.96).flank(-0.94, 0.94, 0.62, 0.025, C.red, 0.96);
      v.box([0, 1.02, -L + 0.1], [W * 1.8, 0.06, 0.16], C.ink, 0.02);
      v.mirrors(0.27, 1.0, C.ink, W - 0.06);
    },
  },

  // Taksim Taksi — broad-shouldered city veteran wearing an enormous roof lantern.
  taxi: {
    model: "taxi", roof: 1.66,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "steel", rim: C.chrome });
      v.shell([[-0.975, 0.9, 0.86, 0.76, 0.42], [-0.86, 1.08, 0.98, 0.82], [-0.52, 1.1, 1, 0.82], [-0.25, 0.98, 0.94, 0.84], [0.35, 0.98, 0.95, 0.84], [0.62, 1.04, 1, 0.82], [0.9, 0.94, 0.96, 0.78], [0.975, 0.82, 0.9, 0.74, 0.36]], v.paint, { r: [0.24, 0.08] });
      v.cab({ z: [-0.66, -0.47, 0.14, 0.38], y0: 1.0, y1: 1.62, wb: 0.86, wt: 0.7, pill: [-0.16], r: 0.2 });
      v.box([0, 1.73, -0.3], [0.95, 0.26, 0.34], C.cream, 0.11).box([0, 1.73, -0.3], [0.62, 0.1, 0.36], C.ink, 0.02);
      for (let i = 0; i < 4; i++) v.box([-0.21 + i * 0.14, 1.73, -0.115], [0.07, 0.08, 0.01], C.yellow, 0, { ink: false });
      for (let i = 0; i < 14; i++) v.flank(-0.42 + i * 0.06, -0.39 + i * 0.06, i % 2 ? 0.74 : 0.84, 0.1, C.ink, 0.975);
      v.head(W * 0.64, 0.74, L - 0.02, { r: 0.15 });
      v.grille(0.7, L - 0.01, W * 0.66, 0.28, { bars: 4, frame: C.chrome, color: C.trim });
      v.bumper(L, 0.44, C.trim).bumper(-L, 0.48, C.trim).plateNo(L, 0.46).plateNo(-L, 0.66);
      v.tail(W * 0.68, 0.9, -L + 0.04, { w: 0.22, h: 0.26 }).exhaust(-W * 0.5, 0.32, -L, 0.065);
      v.bar([W * 0.6, 1.1, -L + 0.6], [W * 0.66, 1.9, -L + 0.45], 0.012, C.ink);
      v.mirrors(0.33, 1.08, C.ink, W - 0.06);
    },
  },

  // Kıvılcım 84 — a door-stop wedge with its pop-up lamps wide awake.
  eski_spor: {
    model: "coupe_drift", roof: 1.36,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "turbo", rim: C.cream });
      v.shell([[-0.975, 1.0, 0.94, 0.86, 0.4], [-0.62, 1.02, 1, 0.84], [-0.2, 0.9, 0.95, 0.82, 0.25], [0.4, 0.78, 0.97, 0.84, 0.25], [0.78, 0.68, 0.97, 0.86], [0.98, 0.45, 0.9, 0.84, 0.24]], v.paint, { r: [0.09, 0.05] });
      v.cab({ z: [-0.78, -0.3, -0.02, 0.38], y0: 0.82, y1: 1.33, wb: 0.84, wt: 0.62, roof: C.ink, pill: [-0.3], r: 0.08, rear: false });
      for (let i = 0; i < 5; i++) v.box([0, 1.24 - i * 0.052, v.Z(-0.37 - i * 0.085)], [W * 1.12 + i * 0.07, 0.035, 0.12], C.ink, 0.01);
      v.pair((s) => v.box([s * W * 0.55, 0.77, v.Z(0.78)], [0.36, 0.2, 0.22], v.paint, 0.04));
      v.head(W * 0.55, 0.78, v.Z(0.78) + 0.13, { w: 0.27, h: 0.12 });
      v.box([0, 0.3, L - 0.11], [W * 1.9, 0.14, 0.22], C.ink, 0.05).box([0, 0.46, L - 0.04], [W * 1.2, 0.05, 0.04], C.ink, 0);
      v.box([0, 1.07, -L + 0.14], [W * 1.9, 0.14, 0.24], C.ink, 0.05);
      v.box([0, 0.8, -L + 0.03], [W * 1.8, 0.22, 0.04], C.ink, 0.02).tail(W * 0.6, 0.8, -L + 0.01, { w: 0.46, h: 0.14 });
      v.bumper(-L, 0.46, C.ink).plateNo(-L, 0.55).exhaust(-W * 0.55, 0.32, -L, 0.08);
      for (let i = 0; i < 3; i++) v.flank(-0.36 + i * 0.05, 0.36 - i * 0.02, 0.45 + i * 0.09, 0.04, i ? C.yellow : C.cream, 0.955);
      v.mirrors(0.27, 0.9, C.ink, W - 0.06);
    },
  },

  // Nova XR — stubby rally terrier: tall tail, roof snorkel, lamp pod on its nose.
  nova: {
    model: "nova", roof: 1.72,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "six", rim: C.cream, r: 0.43 });
      v.shell([[-0.97, 1.08, 0.92, 0.84, 0.42], [-0.8, 1.1, 1, 0.84], [0.25, 0.98, 0.93, 0.82], [0.62, 1.02, 1, 0.82], [0.95, 0.85, 0.9, 0.74, 0.34]], v.paint, { r: [0.2, 0.08] });
      v.flares(C.ink, { t: 0.08 });
      v.cab({ z: [-0.94, -0.84, 0.08, 0.38], y0: 1.02, y1: 1.62, wb: 0.86, wt: 0.68, roof: C.cream, pill: [-0.22, -0.64], r: 0.16 });
      v.box([0, 1.67, -0.05], [0.46, 0.13, 0.42], C.cream, 0.06).box([0, 1.67, 0.17], [0.34, 0.07, 0.03], C.ink, 0);
      v.head(W * 0.66, 0.82, L - 0.07, { r: 0.13 });
      v.grille(0.62, L - 0.06, W * 0.8, 0.22, { bars: 2 });
      v.bumper(L, 0.38, C.trim);
      v.pair((s) => { for (const x of [0.16, 0.42]) { v.cyl([s * x, 0.56, L - 0.06], 0.12, 0.1, C.ink, "z"); v.cyl([s * x, 0.56, L - 0.01], 0.09, 0.02, C.lamp, "z", { ink: false }); } });
      v.pair((s) => v.box([s * W * 0.76, 0.3, v.rz - 0.5], [0.34, 0.36, 0.05], C.red, 0.01));
      v.tail(W * 0.72, 0.92, -L + 0.05, { w: 0.18, h: 0.28 }).bumper(-L, 0.5).plateNo(-L, 0.72).exhaust(W * 0.3, 0.36, -L, 0.085);
      v.roundel(-0.05, 0.72, 0.24, C.cream, C.red);
      v.flank(-0.4, 0.45, 0.45, 0.09, C.red, 0.95);
      v.mirrors(0.3, 1.1, C.cream, W - 0.06);
    },
  },

  // Şehir Mini E — a happy egg on four corner wheels.
  compact_ev: {
    model: "nova", roof: 1.8,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "aero", rim: C.cream });
      v.shell([[-0.97, 0.78, 0.76, 0.64, 0.45], [-0.82, 1.02, 0.95, 0.76], [-0.3, 1.08, 1, 0.82], [0.4, 1.04, 0.99, 0.8], [0.8, 0.94, 0.93, 0.72], [0.97, 0.72, 0.74, 0.6, 0.4]], v.paint, { r: [0.34, 0.16] });
      v.cab({ z: [-0.88, -0.56, 0.12, 0.66], y0: 1.02, y1: 1.72, wb: 0.86, wt: 0.6, color: C.cream, pill: [-0.12], r: 0.34, post: 0.07 });
      v.head(W * 0.46, 0.76, L - 0.03, { r: 0.17 });
      v.box([0, 0.5, L - 0.05], [0.42, 0.06, 0.05], C.ink, 0.025).box([0, 0.55, L - 0.05], [0.56, 0.035, 0.04], C.ink, 0.01, { ink: false });
      v.bumper(L, 0.36, C.trim, { w: W * 1.4 }).bumper(-L, 0.45, C.trim, { w: W * 1.4 });
      v.tail(W * 0.48, 0.84, -L + 0.06, { round: 0.11 }).plateNo(-L, 0.62);
      v.bar([0, 1.7, -0.5], [0, 2.02, -0.64], 0.015, C.ink).ball([0, 2.03, -0.65], 0.07, C.orange);
      v.roundel(-0.32, 0.72, 0.13, C.cream, C.leaf);
      v.mirrors(0.48, 1.08, C.cream, W - 0.06);
    },
  },

  // Silvia Drift S15 — long low swoop, sticker bomb flanks and a wing you could serve tea on.
  drift_s15: {
    model: "coupe_drift", roof: 1.42,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "six", rim: C.plum, w: 0.34 });
      v.shell([[-0.96, 0.82, 0.86, 0.76, 0.4], [-0.78, 1.0, 1, 0.8, 0.26], [-0.45, 0.98, 1, 0.78, 0.24], [0.1, 0.84, 0.92, 0.78, 0.22], [0.6, 0.86, 0.99, 0.78, 0.24], [0.88, 0.7, 0.94, 0.74], [0.975, 0.52, 0.8, 0.66, 0.28]], v.paint, { r: [0.22, 0.07] });
      v.flares(v.paint, { t: 0.08 });
      v.cab({ z: [-0.7, -0.34, -0.04, 0.34], y0: 0.86, y1: 1.4, wb: 0.82, wt: 0.58, pill: [-0.28], r: 0.2 });
      v.head(W * 0.62, 0.66, L - 0.08, { w: 0.4, h: 0.1 });
      v.grille(0.4, L - 0.04, W * 1.3, 0.22, { bars: 1 });
      v.box([0, 0.2, L - 0.14], [W * 1.9, 0.08, 0.26], C.ink, 0.03);
      v.pair((s) => v.box([s * (W - 0.08), 0.24, 0], [0.14, 0.12, L * 0.9], C.ink, 0.04));
      v.tail(W * 0.52, 0.78, -L + 0.07, { round: 0.11 }).tail(W * 0.76, 0.78, -L + 0.07, { round: 0.09 }).tail(W * 0.52, 0.78, -L + 0.07, { round: 0.11 });
      v.bumper(-L, 0.42, C.ink).plateNo(-L, 0.55).exhaust(W * 0.5, 0.3, -L, 0.13);
      v.pair((s) => v.box([s * 0.42, 1.2, -L + 0.32], [0.06, 0.46, 0.14], C.ink, 0.02, { rot: [-0.2, 0, 0] }));
      v.box([0, 1.45, -L + 0.24], [W * 2, 0.07, 0.4], C.ink, 0.03, { rot: [0.12, 0, 0] });
      v.pair((s) => v.box([s * (W - 0.03), 1.44, -L + 0.26], [0.06, 0.26, 0.46], C.plum, 0.02));
      v.flank(-0.3, 0.2, 0.62, 0.2, C.plum, 0.945).flank(-0.12, 0.34, 0.48, 0.12, C.cream, 0.95).flank(-0.4, -0.2, 0.46, 0.14, C.teal, 0.945);
      v.topStripe(0.1, 0.34, 0.36, 0.95, C.plum);
      v.mirrors(0.27, 0.93, C.plum, W - 0.06);
    },
  },

  // Kuzey GT3 — flat and wide: splitter, hood nostrils, swan-neck wing, race number.
  coupe_track: {
    model: "coupe_drift", roof: 1.42,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "dish", rim: C.yellow, w: 0.34 });
      v.shell([[-0.95, 0.96, 0.94, 0.86, 0.34], [-0.6, 1.08, 1, 0.76, 0.22], [-0.2, 0.82, 0.86, 0.76, 0.2], [0.3, 0.8, 0.86, 0.76, 0.2], [0.6, 0.92, 1, 0.7, 0.22], [0.96, 0.62, 0.92, 0.66, 0.2]], v.paint, { r: [0.3, 0.05] });
      v.cab({ z: [-0.7, -0.36, -0.02, 0.36], y0: 0.82, y1: 1.38, wb: 0.72, wt: 0.54, roof: C.red, pill: [-0.3], r: 0.2 });
      v.box([0, 0.19, L - 0.2], [W * 2, 0.06, 0.4], C.ink, 0.02);
      v.head(W * 0.66, 0.66, L - 0.12, { r: 0.12 });
      v.grille(0.38, L - 0.07, W * 1.2, 0.24, { color: C.ink });
      v.pair((s) => v.box([s * 0.3, 0.8, v.Z(0.66)], [0.24, 0.05, 0.4], C.ink, 0.02, { rot: [0.16, s * 0.2, 0] }));
      v.tail(W * 0.55, 0.8, -L + 0.1, { w: 0.6, h: 0.07 });
      v.box([0, 0.3, -L + 0.14], [W * 1.7, 0.24, 0.2], C.ink, 0.02);
      for (let i = -2; i <= 2; i++) v.box([i * 0.27, 0.26, -L + 0.06], [0.04, 0.2, 0.14], C.trim, 0);
      v.exhaust(-0.14, 0.52, -L + 0.08, 0.075).exhaust(0.14, 0.52, -L + 0.08, 0.075);
      v.pair((s) => v.tube([[s * 0.36, 0.98, -L + 0.5], [s * 0.36, 1.62, -L + 0.4], [s * 0.36, 1.66, -L + 0.2]], 0.035, C.trim));
      v.box([0, 1.57, -L + 0.2], [W * 2, 0.06, 0.34], C.ink, 0.03, { rot: [0.1, 0, 0] });
      v.pair((s) => v.box([s * (W - 0.03), 1.55, -L + 0.2], [0.06, 0.3, 0.42], C.red, 0.02));
      v.roundel(-0.02, 0.6, 0.23, C.ink, C.cream);
      v.topStripe(-0.08, 0.08, 0.36, 0.94, C.red);
      v.flank(-0.4, 0.4, 0.3, 0.12, C.red, 0.87);
      v.mirrors(0.24, 0.92, C.red, W - 0.06);
    },
  },

  // Ralli WRC-4 — gravel fighter: double-decker wing, six lamps, mud flaps and gold wheels.
  wrc_rally: {
    model: "nova", roof: 1.78,
    build(v) {
      const { W, L } = v;
      v.tyres({ style: "star", rim: C.yellow, r: 0.45 });
      v.shell([[-0.95, 1.0, 0.86, 0.8, 0.5], [-0.7, 1.08, 0.92, 0.8, 0.36], [0.2, 0.96, 0.86, 0.78, 0.36], [0.66, 1.0, 0.92, 0.76, 0.36], [0.95, 0.78, 0.86, 0.7, 0.44]], v.paint, { r: [0.14, 0.06] });
      v.flares(C.plum, { t: 0.14, deep: 0.3 });
      v.cab({ z: [-0.92, -0.7, 0.04, 0.34], y0: 1.02, y1: 1.6, wb: 0.82, wt: 0.64, roof: C.cream, pill: [-0.26], r: 0.12 });
      v.box([0, 1.68, -0.15], [0.55, 0.16, 0.5], C.plum, 0.05).box([0, 1.68, 0.1], [0.42, 0.09, 0.03], C.ink, 0);
      v.head(W * 0.62, 0.8, L - 0.1, { w: 0.3, h: 0.14 });
      v.bumper(L, 0.48, C.ink, { w: W * 1.8, h: 0.24 });
      v.box([0, 0.74, L - 0.1], [1.24, 0.06, 0.1], C.trim, 0.02);
      for (const x of [-0.48, -0.16, 0.16, 0.48]) { v.cyl([x, 0.88, L - 0.09], 0.15, 0.13, C.ink, "z"); v.cyl([x, 0.88, L - 0.02], 0.115, 0.02, C.lamp, "z", { ink: false }); }
      v.pair((s) => { v.box([s * W * 0.74, 0.36, v.rz - 0.56], [0.36, 0.44, 0.05], C.plum, 0.01); v.box([s * W * 0.74, 0.36, v.fz - 0.56], [0.36, 0.4, 0.05], C.plum, 0.01); });
      v.tail(W * 0.66, 0.9, -L + 0.08, { w: 0.2, h: 0.2 }).bumper(-L, 0.56, C.ink).plateNo(-L, 0.72).exhaust(-W * 0.35, 0.44, -L, 0.11);
      v.pair((s) => v.box([s * 0.62, 1.52, -L + 0.36], [0.07, 0.5, 0.18], C.ink, 0.02));
      for (const [y, z] of [[1.82, -L + 0.22], [1.56, -L + 0.16]]) v.box([0, y, z], [W * 1.75, 0.06, 0.26], C.plum, 0.02, { rot: [0.22, 0, 0] });
      v.pair((s) => v.box([s * W * 0.88, 1.7, -L + 0.22], [0.06, 0.42, 0.38], C.cream, 0.02));
      v.roundel(-0.06, 0.72, 0.23, C.cream, C.plum);
      v.flank(-0.42, 0.45, 0.46, 0.14, C.plum, 0.88);
      v.topStripe(-0.3, 0.3, 0.36, 0.9, C.plum);
      v.mirrors(0.27, 1.1, C.plum, W - 0.06);
    },
  },
};
