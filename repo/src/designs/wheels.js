// Chunky toy wheels. Built facing +x; mirrored for the left side.
import * as T from "three";
import { Kit, C } from "../art.js";

export function wheelKit({ r, w, style, rim, lugged, whitewall }) {
  const k = new Kit();
  const hw = w / 2;
  const tyre = new T.LatheGeometry(
    [[0.6, -1], [0.9, -1], [0.985, -0.76], [1, -0.4], [1, 0.4], [0.985, 0.76], [0.9, 1], [0.6, 1]]
      .map(([a, b]) => new T.Vector2(a * r, b * hw)),
    18,
  );
  tyre.rotateZ(-Math.PI / 2);
  k.add(tyre, C.rubber);
  if (lugged)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.box([0, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95], [w * 1.02, r * 0.16, r * 0.24], C.rubber, 0.02, { rot: [a, 0, 0] });
    }
  const R = r * (lugged ? 0.56 : 0.66);
  const face = hw + 0.004;
  const disc = (rad, x, color, len = 0.03, seg = 16, o) => k.cyl([x, 0, 0], rad, len, color, "x", { seg, ...o });
  if (whitewall) disc(r * 0.8, face - 0.018, C.white, 0.03, 18, { ink: false });
  const spoke = (n, width, color, x, { from = 0.18, to = 0.94, skew = 0 } = {}) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, m = (R * (from + to)) / 2;
      k.box([x, Math.cos(a) * m, Math.sin(a) * m], [0.035, R * (to - from), width], color, 0.012, { rot: [a + skew, 0, 0], ink: false });
    }
  };
  const dots = (n, rad, size, color, x) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      k.cyl([x, Math.cos(a) * rad, Math.sin(a) * rad], size, 0.014, color, "x", { seg: 8, ink: false });
    }
  };
  const dark = ["star", "six", "wire", "turbo"].includes(style);
  disc(R, face - 0.008, dark ? C.ink : rim, 0.032, 16, { ink: false });
  k.torus([face + 0.008, 0, 0], R * 0.95, R * 0.09, rim, [0, Math.PI / 2, 0], Math.PI * 2, { ink: false });
  if (style === "cap") {
    dots(8, R * 0.7, R * 0.1, C.trim, face + 0.012);
    k.ball([face, 0, 0], R * 0.46, C.chrome, [0.42, 1, 1], { ink: false });
  } else if (style === "star") {
    spoke(5, R * 0.34, rim, face + 0.014);
    disc(R * 0.24, face + 0.03, C.chrome);
  } else if (style === "six") {
    spoke(6, R * 0.2, rim, face + 0.014);
    disc(R * 0.3, face + 0.028, rim);
    disc(R * 0.1, face + 0.048, C.ink, 0.02, 8);
  } else if (style === "wire") {
    spoke(14, R * 0.07, rim, face + 0.014);
    disc(R * 0.22, face + 0.03, C.chrome);
  } else if (style === "turbo") {
    spoke(9, R * 0.22, rim, face + 0.014, { from: 0.34, skew: 0.5 });
    disc(R * 0.4, face + 0.022, rim);
    disc(R * 0.14, face + 0.04, C.chrome);
  } else if (style === "dish") {
    disc(R * 0.62, face + 0.006, C.trim);
    disc(R * 0.32, face + 0.024, rim);
    dots(5, R * 0.46, R * 0.07, C.chrome, face + 0.024);
  } else if (style === "aero") {
    for (let i = 0; i < 3; i++)
      k.torus([face + 0.014, 0, 0], R * 0.58, R * 0.12, C.ink, [(i / 3) * Math.PI * 2, Math.PI / 2, 0], Math.PI * 0.4, { ink: false });
    disc(R * 0.18, face + 0.02, C.chrome);
  } else if (style === "steel") {
    dots(6, R * 0.58, R * 0.14, C.ink, face + 0.01);
    disc(R * 0.3, face + 0.026, rim);
    dots(5, R * 0.18, R * 0.04, C.ink, face + 0.044);
  }
  return k;
}
