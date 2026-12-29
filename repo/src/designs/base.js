// Shared vehicle vocabulary used by every design. Coordinates: x/y in metres, "zn" is z as a
// fraction of half-length (-1 rear … 1 front) so every design respects its collision footprint.
import { Kit, C } from "../art.js";

const lerp = (a, b, t) => a + (b - a) * t;

export class V extends Kit {
  constructor(spec) {
    super();
    this.spec = spec;
    this.W = spec.width / 2;
    this.L = spec.length / 2;
    this.fz = spec.wheelbase / 2;
    this.rz = -spec.wheelbase / 2;
    this.paint = spec.color || C.yellow;
    this.lamps = {};
    this.bars = [];
    this.keys = null;
    const r = (spec.wheelR || 0.36) * 1.14;
    this.wheels = {
      r, w: Math.min(0.32, r * 0.74), style: "cap", rim: C.cream,
      axles: [
        { z: this.fz, steer: spec.rearSteer ? 0 : 1 },
        { z: this.rz, steer: spec.rearSteer ? -1 : 0 },
      ],
    };
  }
  Z(zn) { return zn * this.L; }
  X(wn) { return wn * this.W; }
  // Set wheel look; call before shell() so arches fit.
  tyres(o) { Object.assign(this.wheels, o); return this; }

  // Linear interpolation of the body keys at zn.
  at(zn) {
    const k = this.keys;
    let i = 0;
    while (i < k.length - 2 && zn > k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1], t = Math.min(1, Math.max(0, (zn - a[0]) / (b[0] - a[0] || 1)));
    return { top: lerp(a[1], b[1], t), w: lerp(a[2], b[2], t), wt: lerp(a[3], b[3], t), bot: lerp(a[4], b[4], t) };
  }

  // Main body. keys: [zn, yTop, halfWidth=1, topHalfWidth, yBottom] back → front. Wheel arches are cut in.
  shell(keys, color = this.paint, { arches = true, r = [0.17, 0.07], gap = 0.07, chassis = true, main = true, ink } = {}) {
    const full = keys.map(([z, top, w = 1, wt = w * 0.9, bot = 0.3]) => [z, top, w, wt, bot]);
    const prev = this.keys;
    this.keys = full;
    const zs = new Set(full.map((k) => k[0]));
    const holes = [];
    if (arches)
      for (const ax of this.wheels.axles) {
        const rad = (ax.r || this.wheels.r) + gap, cy = ax.r || this.wheels.r;
        holes.push({ z: ax.z, rad, cy });
        for (let i = 0; i <= 10; i++) {
          const zn = (ax.z + Math.cos((i / 10) * Math.PI) * rad * 0.999) / this.L;
          if (zn > full[0][0] && zn < full[full.length - 1][0]) zs.add(zn);
        }
      }
    const sections = [...zs].sort((a, b) => a - b).map((zn) => {
      const s = this.at(zn), z = this.Z(zn);
      let y0 = s.bot;
      for (const h of holes) {
        const d = Math.abs(z - h.z);
        if (d < h.rad) y0 = Math.max(y0, h.cy + Math.sqrt(h.rad * h.rad - d * d));
      }
      return { z, y0: Math.min(y0, s.top - 0.08), y1: s.top, w: this.X(s.w), wt: this.X(s.wt) };
    });
    this.loft(sections, color, { r, ink });
    if (!main) this.keys = prev;
    if (arches && chassis) {
      const inner = this.W - this.wheels.w - 0.05;
      const top = this.wheels.r * 1.5;
      this.box([0, (top + 0.2) / 2, 0], [inner * 2, top - 0.2, this.L * 1.7], C.trim, 0.06);
    }
    return this;
  }

  // Fender eyebrow around a wheel.
  flare(z, color, { t = 0.09, r = this.wheels.r, deep = 0.2, out = 0, from = 0.04, to = 0.96 } = {}) {
    const pts = [], R = r + 0.06, n = 9;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * lerp(from, to, i / n);
      pts.push([z + Math.cos(a) * (R + t), r + Math.sin(a) * (R + t)]);
    }
    for (let i = n; i >= 0; i--) {
      const a = Math.PI * lerp(from, to, i / n);
      pts.push([z + Math.cos(a) * R, r + Math.sin(a) * R]);
    }
    const x = this.W + out;
    this.prof(pts, x - deep, x, color, 0.03);
    this.prof(pts, -x, -x + deep, color, 0.03);
    return this;
  }
  flares(color, o) {
    for (const a of this.wheels.axles) this.flare(a.z, color, { ...o, r: a.r || this.wheels.r });
    return this;
  }

  // Mirrored helper.
  pair(fn) { fn(1); fn(-1); return this; }

  // Glasshouse with drawn windows. z: [rearBase, roofRear, roofFront, frontBase] as zn.
  cab({ z, y0, y1, wb = 0.86, wt = 0.66, color = this.paint, roof, pill = [], glass = C.glass, sill = 0.07,
        band = 0.1, post = 0.08, side = true, front = true, rear = true, r = 0.14, glint = true }) {
    const [zr, tr, tf, zf] = z.map((v) => this.Z(v));
    const H = y1 - y0;
    const wx = (y) => this.X(lerp(wb, wt, (y - y0) / H));
    const sec = (zz, yt) => ({ z: zz, y0: y0 - 0.12, y1: yt, w: this.X(wb), wt: wx(yt) });
    this.loft([sec(zr, y0 + 0.01), sec(tr, y1), sec(tf, y1), sec(zf, y0 + 0.01)], color, { r: [r, 0.02] });
    if (roof) {
      const w = this.X(wt);
      this.loft([
        { z: tr - 0.02, y0: y1 - 0.05, y1: y1 + 0.015, w: w + 0.02, wt: w - 0.02 },
        { z: tf + 0.02, y0: y1 - 0.05, y1: y1 + 0.015, w: w + 0.02, wt: w - 0.02 },
      ], roof, { r: [Math.min(r, 0.1), 0.02] });
    }
    const yb = y0 + sill, yt = y1 - band;
    const front_ = (y) => lerp(zf, tf, (y - y0) / H);
    const back_ = (y) => lerp(zr, tr, (y - y0) / H);
    if (side) {
      const cuts = pill.map((p) => this.Z(p)).sort((a, b) => a - b);
      for (let i = 0; i <= cuts.length; i++) {
        const lo = (y) => (i ? cuts[i - 1] + post / 2 : back_(y) + post);
        const hi = (y) => (i < cuts.length ? cuts[i] - post / 2 : front_(y) - post);
        this.pair((s) => {
          const x = (y, e = 0.014) => s * (wx(y) + e);
          const q = [[x(yb), yb, hi(yb)], [x(yb), yb, lo(yb)], [x(yt), yt, lo(yt)], [x(yt), yt, hi(yt)]];
          this.plate(s > 0 ? q : q.reverse(), glass);
          if (glint && i === cuts.length) {
            const len = hi(yt) - lo(yt);
            if (len > 0.25) {
              const g = [[x(yb, 0.022), yb, hi(yt) - 0.04], [x(yb, 0.022), yb, hi(yt) - 0.16],
                [x(yt, 0.022), yt, hi(yt) - 0.34], [x(yt, 0.022), yt, hi(yt) - 0.22]];
              this.plate(s > 0 ? g : g.reverse(), C.glint);
            }
          }
        });
      }
    }
    const pane = (za, zt, dir) => {
      const dz = Math.abs(zt - za), len = Math.hypot(dz, H);
      const P = (u, y, e = 0.016) => {
        const t = (y - y0) / H;
        return [u * (wx(y) - post), y + (dz / len) * e, lerp(za, zt, t) + dir * (H / len) * e];
      };
      this.plate([P(-dir, yb), P(dir, yb), P(dir, yt), P(-dir, yt)], glass);
      if (glint) {
        this.plate([P(-0.68 * dir, yb, 0.024), P(-0.42 * dir, yb, 0.024), P(-0.08 * dir, yt, 0.024), P(-0.34 * dir, yt, 0.024)], C.glint);
        this.plate([P(-0.3 * dir, yb, 0.024), P(-0.2 * dir, yb, 0.024), P(0.14 * dir, yt, 0.024), P(0.04 * dir, yt, 0.024)], C.glint);
      }
    };
    if (front) pane(zf, tf, 1);
    if (rear) pane(zr, tr, -1);
    return this;
  }

  // ---- faces -------------------------------------------------------------
  head(x, y, z, { r = 0.13, w, h, rim = C.chrome, lid, lens = C.lamp } = {}) {
    this.pair((s) => {
      if (w) {
        this.box([s * x, y, z - 0.03], [w + 0.06, h + 0.06, 0.07], C.ink, Math.min(w, h) * 0.4, { ink: false });
        this.box([s * x, y, z - 0.01], [w, h, 0.05], lens, Math.min(w, h) * 0.4, { ink: false });
      } else {
        this.cyl([s * x, y, z - 0.035], r * 1.2, 0.08, rim, "z");
        this.cyl([s * x, y, z - 0.005], r * 0.92, 0.05, lens, "z", { ink: false });
        this.ball([s * (x - r * 0.25), y - r * 0.05, z + 0.018], r * 0.36, C.ink, [1, 1.15, 0.25], { ink: false });
        this.ball([s * (x - r * 0.36), y + r * 0.14, z + 0.03], r * 0.11, C.white, [1, 1, 0.3], { ink: false });
        if (lid) this.box([s * x, y + r * 0.86, z + 0.005], [r * 2.5, r * 0.6, 0.08], lid, 0.03, { rot: [0, 0, s * 0.18] });
      }
    });
    this.lamps.front = { x, y, z: z + 0.012, r: w ? Math.min(w, h) * 0.42 : r * 0.9, w, h };
    return this;
  }
  tail(x, y, z, { w = 0.3, h = 0.12, round } = {}) {
    this.pair((s) => {
      if (round) this.cyl([s * x, y, z + 0.02], round, 0.07, C.ruby, "z");
      else this.box([s * x, y, z + 0.02], [w, h, 0.07], C.ruby, Math.min(w, h) * 0.35);
    });
    this.lamps.rear = { x, y, z: z - 0.022, w: round ? round * 1.3 : w * 0.8, h: round ? round * 1.3 : h * 0.7, round };
    return this;
  }
  grille(y, z, w, h, { color = C.ink, bars = 0, teeth = 0, frame } = {}) {
    if (frame) this.box([0, y, z - 0.04], [w + 0.08, h + 0.08, 0.07], frame, h * 0.4);
    this.box([0, y, z - 0.025], [w, h, 0.07], color, Math.min(h * 0.45, 0.12), { ink: !frame });
    for (let i = 1; i <= bars; i++) this.box([0, y - h / 2 + (h * i) / (bars + 1), z + 0.012], [w * 0.9, 0.022, 0.016], C.chrome, 0, { ink: false });
    for (let i = 0; i < teeth; i++) this.box([-w / 2 + (w * (i + 0.5)) / teeth, y, z + 0.012], [0.035, h * 0.82, 0.018], C.chrome, 0, { ink: false });
    return this;
  }
  bumper(z, y, color = C.trim, { w = this.W * 2, h = 0.16, d = 0.2 } = {}) {
    return this.box([0, y, z > 0 ? z - d / 2 : z + d / 2], [w, h, d], color, h * 0.45);
  }
  plateNo(z, y) {
    const dir = z > 0 ? 1 : -1;
    this.box([0, y, z - dir * 0.012], [0.46, 0.13, 0.024], C.cream, 0.02);
    this.box([-0.19, y, z + dir * 0.002], [0.055, 0.1, 0.006], C.blue, 0, { ink: false });
    for (let i = 0; i < 4; i++) this.box([-0.09 + i * 0.075, y, z + dir * 0.002], [0.045, 0.06, 0.006], C.ink, 0, { ink: false });
    return this;
  }
  mirrors(z, y, color = this.paint, x = this.W) {
    return this.pair((s) => {
      this.bar([s * (x - 0.2), y - 0.04, this.Z(z)], [s * (x + 0.04), y + 0.04, this.Z(z) - 0.02], 0.028, C.trim);
      this.box([s * (x + 0.07), y + 0.07, this.Z(z) - 0.03], [0.18, 0.13, 0.11], color, 0.05);
    });
  }
  // Strip that follows the top of the body between two zn.
  topStripe(x0, x1, za, zb, color) {
    const zs = [za, ...this.keys.map((k) => k[0]).filter((z) => z > za && z < zb), zb];
    for (let i = 0; i < zs.length - 1; i++) {
      const a = zs[i], b = zs[i + 1], ya = this.at(a).top + 0.012, yb = this.at(b).top + 0.012;
      this.plate([[x0, ya, this.Z(a)], [x0, yb, this.Z(b)], [x1, yb, this.Z(b)], [x1, ya, this.Z(a)]], color);
    }
    return this;
  }
  // Band painted on both flanks (zn range).
  flank(za, zb, y, h, color, wn) {
    const zm = (za + zb) / 2;
    const x = this.X(wn ?? (this.keys ? this.at(zm).w : 1));
    return this.pair((s) => this.box([s * (x + 0.002), y, this.Z(zm)], [0.02, h, (zb - za) * this.L], color, 0, { ink: false }));
  }
  // Text-free emblem: a disc on both doors.
  roundel(zn, y, r, color, inner) {
    const x = this.X(this.at(zn).w);
    return this.pair((s) => {
      this.cyl([s * (x + 0.004), y, this.Z(zn)], r, 0.02, color, "x", { ink: false, seg: 18 });
      if (inner) this.cyl([s * (x + 0.014), y, this.Z(zn)], r * 0.55, 0.014, inner, "x", { ink: false, seg: 6 });
    });
  }
  exhaust(x, y, z, r = 0.07) {
    this.cyl([x, y, z + 0.11], r, 0.22, C.chrome, "z");
    this.cyl([x, y, z - 0.002], r * 0.66, 0.012, C.ink, "z", { ink: false });
    return this;
  }
  // Little vinyl-figure driver.
  driver(x, y, z, shirt = C.teal, helmet = C.cream, scarf) {
    this.box([x, y + 0.17, z], [0.36, 0.36, 0.24], shirt, 0.11);
    this.ball([x, y + 0.5, z + 0.02], 0.17, C.skin);
    this.ball([x, y + 0.56, z - 0.01], 0.19, helmet, [1, 0.86, 1]);
    this.pair((s) => this.ball([x + s * 0.06, y + 0.49, z + 0.175], 0.026, C.ink, null, { ink: false, seg: 8 }));
    if (scarf) {
      this.box([x, y + 0.34, z], [0.3, 0.09, 0.28], scarf, 0.04);
      this.box([x + 0.06, y + 0.37, z - 0.28], [0.12, 0.07, 0.36], scarf, 0.03, { rot: [0.25, 0.2, 0] });
    }
    return this;
  }
  // Rooftop warning lamps that the game can flash. `col` picks the flash phase (0/1).
  beacon(x, y, z, color, { w = 0.3, h = 0.14, d = 0.22, col = 0 } = {}) {
    this.box([x, y + 0.02, z], [w + 0.04, 0.05, d + 0.04], C.trim, 0.02);
    this.bars.push({ x, y: y + h / 2 + 0.04, z, w, h, d, color, col });
    return this;
  }
}

export { C };
