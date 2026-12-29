// Camera rig for every view. All smoothing is applied to offsets *relative to the car*, so a fast car never
// drags behind its camera, and distance to the car does not change with speed unless we ask it to.
import * as T from "three";
import { clamp } from "./course.js";

const DEG = Math.PI / 180;
const ease = (rate, dt) => 1 - Math.exp(-dt * rate);
const UP = new T.Vector3(0, 1, 0);

export class CameraRig {
  constructor() {
    // Negative near: wide views of large maps reach behind the camera position.
    this.iso = new T.OrthographicCamera(-10, 10, 10, -10, -240, 480);
    this.hood = new T.PerspectiveCamera(66, 1.6, 0.15, 420);
    this.persp = new T.PerspectiveCamera(58, 1.6, 0.25, 460);
    this.opts = { dist: 1, height: 1, shake: 1, still: false };
    this.insets = null;
    this.width = this.height = 2;
    this.look = new T.Vector3();
    this.off = new T.Vector3(); // smoothed look point relative to the car (high views)
    this.goalLook = new T.Vector3();
    this.pos = new T.Vector3(); // smoothed camera offset (chase and top views)
    this.aim = new T.Vector3(); // smoothed aim offset
    this.tmpPos = new T.Vector3();
    this.tmpAim = new T.Vector3();
    this.isoOffset = new T.Vector3(18, 29, 26.5);
    this.reset();
  }
  reset() {
    this.snap = true;
    this.back = 0; // 0 driving forward, 1 reversing
    this.reversing = false;
    this.near = 0; // parking close-up blend
    this.settling = false;
  }

  /** Positions the camera for `mode` and returns it. */
  update(drive, course, car, carH, dt, mode, fx) {
    const snap = this.snap;
    this.snap = false;
    // Hysteresis: a car rocking around standstill must not flip the view.
    if (drive.v < -0.7) this.reversing = true;
    else if (drive.v > 0.5) this.reversing = false;
    const park = !course.mode || course.mode === "park";
    const k = snap ? 1 : ease(2.6, dt);
    this.back += ((this.reversing ? 1 : 0) - this.back) * k;
    this.near += ((park && drive.near ? 1 : 0) - this.near) * k;
    const st = { drive, course, car, carH, dt, snap, park, fx, len: car?.length || 4.2, speed: Math.min(1, Math.abs(drive.v) / 30) };
    this.topDown = mode === 4; // looks straight down: no sky to draw
    if (mode === 3) return this.hoodView(st);
    if (mode === 2) return this.chaseView(st);
    if (mode === 4) return this.topView(st);
    return this.highView(st, mode);
  }

  rumble(st, amount) {
    const { fx } = st;
    if (this.opts.still) return [0, 0];
    const fast = st.park ? 0 : Math.max(0, st.speed - 0.45) * 0.09 + (st.drive.nitroActive ? 0.05 : 0);
    const s = (fx.shake * 0.16 + fast * 0.35) * this.opts.shake * amount;
    return [Math.sin(fx.clock * 73) * s, Math.sin(fx.clock * 59) * s * 0.6];
  }

  // ---- 0: follow, 1: wide (whole course when parking, long lens in race and drag) ----
  highView(st, mode) {
    const { drive, course, dt, snap, fx } = st;
    const cam = this.iso;
    this.isoOffset.set(18, 29 * (0.55 + 0.45 * this.opts.height), 26.5);
    const whole = mode === 1 && st.park;
    const span = this.frame(st, mode, whole);
    const car = this.tmpPos.set(drive.x, drive.y * 0.85 + 0.6, drive.z);
    const f = snap ? 1 : ease(whole ? 4.8 : 4.2, dt);
    if (whole) {
      this.look.lerp(this.goalLook, f);
      this.off.copy(this.look).sub(car);
      this.settling = this.look.distanceToSquared(this.goalLook) > 0.0005;
    } else {
      const want = this.tmpAim.copy(this.goalLook).sub(car);
      if (snap) this.off.copy(want);
      else this.off.lerp(want, f);
      this.look.copy(car).add(this.off);
      this.settling = this.off.distanceToSquared(want) > 0.0005;
    }
    this.span = snap || !this.span ? span : this.span + (span - this.span) * ease(2.8, dt);
    this.settling ||= Math.abs(this.span - span) > 0.01;
    const s = (this.span * (1 + (this.opts.still ? 0 : fx.punch * 0.035))) / 2;
    const asp = this.width / this.height;
    cam.left = -s * asp;
    cam.right = s * asp;
    cam.top = s;
    cam.bottom = -s;
    cam.updateProjectionMatrix();
    const [sx] = this.rumble(st, 1);
    cam.position.copy(this.look).add(this.isoOffset);
    cam.position.x += sx;
    cam.lookAt(this.look.x + sx, this.look.y, this.look.z);
    cam.updateMatrixWorld();
    return cam;
  }

  /** Sets the look goal for the high views and returns the vertical span in world units.
   *  `insets` are the screen pixels covered by controls: {l, r, t, b}. */
  frame(st, mode, whole) {
    const { drive, course } = st;
    const W = this.width,
      H = this.height,
      ins = this.insets || { l: 0, r: 0, t: 0, b: 0 };
    const freeW = Math.max(W * 0.35, W - ins.l - ins.r),
      freeH = Math.max(H * 0.35, H - ins.t - ins.b),
      short = Math.min(freeW, freeH);
    const fwd = this.isoOffset.clone().negate().normalize(),
      right = fwd.clone().cross(UP).normalize(),
      up = right.clone().cross(fwd).normalize();
    const box = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
    const p = new T.Vector3();
    const add = (x, y, z, r) => {
      p.set(x, y, z);
      const u = p.dot(right),
        v = p.dot(up);
      box.u0 = Math.min(box.u0, u - r);
      box.u1 = Math.max(box.u1, u + r);
      box.v0 = Math.min(box.v0, v - r);
      box.v1 = Math.max(box.v1, v + r);
    };
    const car = new T.Vector3(drive.x, drive.y * 0.85 + 0.6, drive.z),
      carR = st.len * 0.6;
    let minSpan = 15.5,
      maxSpan = 34;
    if (whole) {
      const b = course.box;
      for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) add(x, 0, z, 0.6);
      maxSpan = Infinity;
    } else {
      add(car.x, car.y, car.z, carR);
      if (drive.trailer) add(drive.trailer.x, car.y, drive.trailer.z, 2);
      const dir = 1 - 2 * this.back;
      const fx = Math.sin(drive.h),
        fz = Math.cos(drive.h);
      if (st.park) {
        const goal = drive.activeTarget?.() || course.goal;
        const dx = goal.x - drive.x,
          dz = goal.z - drive.z,
          k = Math.min(1, 21 / Math.max(0.001, Math.hypot(dx, dz)));
        add(drive.x + dx * k, car.y, drive.z + dz * k, 3);
        add(drive.x + fx * 4.5 * dir, car.y, drive.z + fz * 4.5 * dir, 1.5);
        minSpan -= this.near * 2.5; // close in while parking
      } else {
        // Road ahead grows with speed, and so does the frame: that is the sense of speed from above.
        const ahead = (11 + st.speed * 14) * dir;
        add(drive.x + fx * ahead, car.y, drive.z + fz * ahead, 1);
        minSpan = 20 + st.speed * 7;
        maxSpan = 40;
        if (mode === 1) (minSpan *= 1.6), (maxSpan *= 1.6);
      }
    }
    const zoom = whole ? 1 : this.opts.dist;
    const need = Math.max((box.u1 - box.u0) / freeW, (box.v1 - box.v0) / freeH) * 1.06;
    const wpp = Math.min((maxSpan * zoom) / short, Math.max((minSpan * zoom) / short, need * Math.max(1, zoom)));
    let u = (box.u0 + box.u1) / 2,
      v = (box.v0 + box.v1) / 2;
    if (!whole) {
      // When everything cannot fit, the car wins.
      const du = Math.max(0, (freeW * wpp) / 2 - carR),
        dv = Math.max(0, (freeH * wpp) / 2 - carR);
      u = clamp(u, car.dot(right) - du, car.dot(right) + du);
      v = clamp(v, car.dot(up) - dv, car.dot(up) + dv);
    }
    const lookU = u - (ins.l + freeW / 2 - W / 2) * wpp,
      lookV = v + (ins.t + freeH / 2 - H / 2) * wpp;
    this.goalLook
      .copy(car)
      .addScaledVector(right, lookU - car.dot(right))
      .addScaledVector(up, lookV - car.dot(up));
    return H * wpp;
  }

  // ---- perspective helpers ----
  lens(cam, fov) {
    const W = this.width,
      H = this.height,
      ins = this.insets || { l: 0, r: 0, t: 0, b: 0 },
      asp = W / H;
    // Tall screens open up a little (the rig also backs off); ultrawide is capped so edges do not stretch.
    if (asp < 1) fov += Math.min(16, (1 - asp) * 26);
    fov = Math.min(fov, (2 * Math.atan(Math.tan(52 * DEG) / asp)) / DEG);
    cam.fov = fov;
    cam.aspect = asp;
    // Centre the picture in the area the controls leave free; on portrait keep the car well above the pedals.
    const lift = asp < 1 && ins.b > 60 ? ins.b * 0.18 : 0;
    cam.setViewOffset(W, H, (ins.r - ins.l) / 2, (ins.b - ins.t) / 2 + lift, W, H);
    cam.updateProjectionMatrix();
  }
  smooth(st, pos, aim, fov, posRate, aimRate) {
    const { dt, snap } = st;
    if (snap) {
      this.pos.copy(pos);
      this.aim.copy(aim);
      this.fov = fov;
    } else {
      this.pos.lerp(pos, ease(posRate, dt));
      this.aim.lerp(aim, ease(aimRate, dt));
      this.fov += (fov - this.fov) * ease(3.5, dt);
    }
    this.settling = !snap && (this.pos.distanceToSquared(pos) > 0.0005 || this.aim.distanceToSquared(aim) > 0.0005);
  }

  // ---- 2: chase ----
  chaseView(st) {
    const { drive, course, carH, dt, snap, park, fx } = st;
    // Heading is followed on a soft spring so steering reads, without the camera swinging.
    if (snap) this.yaw = drive.h;
    else this.yaw += Math.atan2(Math.sin(drive.h - this.yaw), Math.cos(drive.h - this.yaw)) * ease(park ? 4.2 : 6.5, dt);
    const trailer = Boolean(drive.trailer);
    const tall = Math.max(0, 1 - this.width / this.height);
    const r = this.back,
      n = this.near;
    const spd = st.speed;
    const dist = ((trailer ? 7.6 : 4.8) + st.len * 0.44 + (park ? 0 : spd * 0.9) + r * 1.6) * this.opts.dist * (1 + tall * 0.3);
    const up = (Math.max(3.25, carH * 1.55 + (trailer ? 1.15 : 0.5)) + r * 1.8 + n * 1.3 + (park ? 0 : -0.25 * spd)) * this.opts.height * (1 + tall * 0.25);
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const side = -drive.steering * 0.28;
    const pos = this.tmpPos.set(c * side - s * dist, up, -s * side - c * dist);
    // Reversing and parking look over the car rather than far down the road.
    const ahead = (trailer ? -0.35 : 2.8) * (1 - r) * (1 - n * 0.5) - r * 0.6 + (park ? 0 : spd * 5 * (1 - r));
    const steer = drive.steering * 0.72;
    const aim = this.tmpAim.set(s * ahead + c * steer, carH * 0.55 - (drive.slopePitch || 0) * 6.5, c * ahead - s * steer);
    const fov = 57 + (this.opts.still ? 0 : (park ? 0 : spd * 12) + (drive.nitroActive ? 9 : 0));
    this.clear(st, pos);
    this.smooth(st, pos, aim, fov, 9, 8);
    return this.place(st, this.persp, this.fov + (this.opts.still ? 0 : fx.punch * 4.5));
  }
  place(st, cam, fov) {
    const { drive } = st;
    const [sx, sy] = this.rumble(st, 1);
    this.lens(cam, fov);
    cam.position.set(drive.x + this.pos.x + sx, drive.y + this.pos.y + sy, drive.z + this.pos.z);
    cam.lookAt(drive.x + this.aim.x + sx * 0.5, drive.y + this.aim.y, drive.z + this.aim.z);
    cam.updateMatrixWorld();
    return cam;
  }
  /** Keeps the chase camera out of buildings, out of the scenery around the lot and under decks. */
  clear(st, off) {
    const { drive, course, park } = st;
    if (park) {
      const b = course.box,
        m = 2.5;
      const x = clamp(drive.x + off.x, b.minX - m, b.maxX + m),
        z = clamp(drive.z + off.z, b.minZ - m, b.maxZ + m);
      const lost = Math.hypot(off.x, off.z) - Math.hypot(x - drive.x, z - drive.z);
      if (lost > 0.01) {
        off.x = x - drive.x;
        off.z = z - drive.z;
        off.y += lost * 0.75;
      }
    }
    for (const ob of course.obstacles || []) {
      const h = (ob.h || (ob.round ? 1.1 : 1.5)) + 0.6;
      const hw = (ob.w || 1) / 2 + 0.5,
        hl = (ob.round ? ob.w || 1 : ob.l || 1) / 2 + 0.5;
      // Walk the sight line from the car; raise the camera until the line clears the block.
      for (let t = 0.2; t <= 1; t += 0.1) {
        if (Math.abs(drive.x + off.x * t - ob.x) < hw && Math.abs(drive.z + off.z * t - ob.z) < hl) {
          const need = 0.9 + (h - 0.9) / t;
          if (need > off.y) off.y = Math.min(need, 11);
        }
      }
    }
    for (const d of course.decks || []) {
      if (drive.y < d.y - 1.2 && drive.x > d.minX && drive.x < d.maxX && drive.z > d.minZ && drive.z < d.maxZ) off.y = Math.min(off.y, d.y - drive.y - 0.45);
    }
  }

  // ---- 3: hood ----
  hoodView(st) {
    const { drive, carH, len, fx } = st;
    const cam = this.hood;
    const fwd = len * 0.3;
    const s = Math.sin(drive.h),
      c = Math.cos(drive.h);
    const bounce = (drive.suspY || 0) * 0.5;
    const goal = 66 + (drive.nitroActive && !this.opts.still ? 8 : 0) + (st.park || this.opts.still ? 0 : st.speed * 8);
    this.hoodFov = st.snap || !this.hoodFov ? goal : this.hoodFov + (goal - this.hoodFov) * ease(8, st.dt);
    const [sx, sy] = this.rumble(st, 0.6);
    this.lens(cam, this.hoodFov + (this.opts.still ? 0 : fx.punch * 5));
    cam.position.set(drive.x + s * fwd + sx, drive.y + carH + 0.18 + bounce + sy, drive.z + c * fwd);
    const steer = drive.steering * 1.4;
    cam.lookAt(drive.x + s * 22 + c * steer, drive.y + 0.35 - (drive.slopePitch || 0) * 9, drive.z + c * 22 - s * steer);
    cam.updateMatrixWorld();
    this.settling = false;
    return cam;
  }

  // ---- 4: top-down parking view ----
  topView(st) {
    const { drive, course, park } = st;
    const trailer = drive.trailer;
    let mx = trailer ? (trailer.x - drive.x) * 0.5 : 0,
      mz = trailer ? (trailer.z - drive.z) * 0.5 : 0;
    if (park) {
      // Lean toward the bay as it comes into range, so both stay in frame.
      const g = drive.activeTarget?.() || course.goal;
      const dx = g.x - drive.x,
        dz = g.z - drive.z,
        d = Math.hypot(dx, dz);
      const w = 0.4 * clamp((16 - d) / 8, 0, 1);
      mx += dx * w;
      mz += dz * w;
    } else {
      const ahead = 3 + st.speed * 9;
      mx += Math.sin(drive.h) * ahead;
      mz += Math.cos(drive.h) * ahead;
    }
    const tall = Math.max(0, 1 - this.width / this.height);
    const h = ((trailer ? 15.2 : 10.6) + st.len * 0.72 + (park ? -this.near * 1.6 : st.speed * 7)) * this.opts.dist * (0.6 + 0.4 * this.opts.height) * (1 + tall * 0.18);
    const pos = this.tmpPos.set(mx, h, mz + 0.75);
    const aim = this.tmpAim.set(mx, 0.25, mz);
    this.smooth(st, pos, aim, 46, 5.5, 5.5);
    return this.place(st, this.persp, this.fov);
  }
}
