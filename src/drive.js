import { clamp } from "./course.js";
const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export class Drive {
  constructor(course, car, onEvent = () => {}) {
    this.course = course;
    this.car = car;
    this.onEvent = onEvent;
    this.x = 0;
    this.z = 0;
    this.h = course.reverse ? 0 : Math.PI;
    this.v = 0;
    this.steering = 0;
    this.roll = 0;
    this.pitch = 0;
    this.rotation = 0;
    this.health = 5;
    this.time = 0;
    this.park = 0;
    this.cooldown = 0;
    this.status = "run";
    this.near = false;
    this.inside = false;
    this.aligned = false;
    this.lastDir = 0;
    this.moved = false;
    this.braking = false;
    this.contacts = new Set();
    this.hits = new Map();
  }
  localPoint(px, pz) {
    const dx = px - this.x,
      dz = pz - this.z,
      c = Math.cos(this.h),
      s = Math.sin(this.h);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  corners() {
    const hw = this.car.width * 0.49,
      hl = this.car.length * 0.49,
      c = Math.cos(this.h),
      s = Math.sin(this.h);
    return [
      [-hw, -hl],
      [hw, -hl],
      [-hw, hl],
      [hw, hl],
    ].map(([x, z]) => ({
      x: this.x + x * c + z * s,
      z: this.z - x * s + z * c,
    }));
  }
  step(dt, keys) {
    if (this.status !== "run") return;
    const car = this.car,
      oldX = this.x,
      oldZ = this.z,
      oldH = this.h,
      oldV = this.v;
    if (keys.up || keys.down || this.moved) {
      this.moved = true;
      this.time += dt;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    let axis = (keys.up ? 1 : 0) - (keys.down ? 1 : 0),
      wheel = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    this.braking = keys.brake || Boolean(axis && this.v * axis < -0.1);
    if (keys.brake) this.v = approach(this.v, 0, car.brake * 1.55 * dt);
    else if (axis) {
      let rate =
        this.v * axis < 0 ? car.brake : axis > 0 ? car.accel : car.accel * 0.77;
      this.v = approach(this.v, axis > 0 ? car.top : -car.reverse, rate * dt);
    } else this.v = approach(this.v, 0, (2.8 + 0.27 * Math.abs(this.v)) * dt);
    this.steering = approach(
      this.steering,
      wheel * car.steer * (1 - (0.23 * Math.abs(this.v)) / car.top),
      dt * (wheel ? 2.85 : 3.6),
    );
    this.h += ((this.v * Math.tan(this.steering)) / car.wheelbase) * dt;
    this.x += Math.sin(this.h) * this.v * dt;
    this.z += Math.cos(this.h) * this.v * dt;
    this.rotation += (this.v * dt) / 0.36;
    if (Math.abs(this.v) > 0.08) this.lastDir = Math.sign(this.v);
    this.roll +=
      (-this.steering * this.v * 0.006 - this.roll) * Math.min(1, dt * 7);
    this.pitch +=
      (clamp((this.v - oldV) / dt, -15, 15) * 0.003 - this.pitch) *
      Math.min(1, dt * 5);
    const now = new Set();
    let hit = null;
    for (let o of this.course.cones) {
      if (Math.abs(this.x - o.x) > 3.1 || Math.abs(this.z - o.z) > 3.1)
        continue;
      let q = this.localPoint(o.x, o.z),
        dx = q.x - clamp(q.x, -car.width * 0.47, car.width * 0.47),
        dz = q.z - clamp(q.z, -car.length * 0.485, car.length * 0.485);
      if (dx * dx + dz * dz < o.r * o.r) {
        now.add(o.id);
        if (hit === null) hit = o.id;
      }
    }
    let corners = this.corners(),
      b = this.course.box;
    if (
      corners.some(
        (p) => p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ,
      )
    ) {
      now.add("wall");
      hit = "wall";
    }
    if (hit !== null) {
      const impact = Math.abs(this.v);
      this.x = oldX;
      this.z = oldZ;
      this.h = oldH;
      this.v = 0;
      if (!this.contacts.has(hit) && this.cooldown <= 0 && impact > 0.32) {
        this.health--;
        this.cooldown = 1.25;
        this.v = -Math.sign(oldV || axis) * Math.min(1.6, 0.8 + impact * 0.13);
        this.hits.set(hit, this.time);
        this.onEvent("hit", { id: hit });
        if (this.health <= 0) {
          this.status = "lost";
          this.onEvent("finish", { win: false, stars: 0, reward: 15 });
          return;
        }
      }
    }
    this.contacts = now;
    const g = this.course.goal,
      cc = Math.cos(g.h),
      ss = Math.sin(g.h);
    this.near = Math.hypot(this.x - g.x, this.z - g.z) < 5.7;
    this.aligned = Math.abs(Math.sin(this.h - g.h)) < 0.41;
    this.inside =
      this.near &&
      this.corners().every((p) => {
        let dx = p.x - g.x,
          dz = p.z - g.z;
        return (
          Math.abs(dx * cc - dz * ss) <= g.width / 2 + 0.02 &&
          Math.abs(dx * ss + dz * cc) <= g.length / 2 + 0.02
        );
      });
    const ready =
      this.inside &&
      this.aligned &&
      (!this.course.reverse || this.lastDir < 0) &&
      Math.abs(this.v) < 0.28;
    this.park = ready ? Math.min(1, this.park + dt / 1.05) : 0;
    if (this.park >= 1) {
      this.v = 0;
      this.status = "won";
      let stars = this.health === 5 ? 3 : this.health >= 3 ? 2 : 1;
      this.onEvent("finish", {
        win: true,
        stars,
        reward: 55 + stars * 30 + this.course.i * 12,
      });
    }
  }
  get prompt() {
    if (this.park > 0) return "Konum doğrulanıyor…";
    if (this.inside && this.aligned) {
      if (this.course.reverse && this.lastDir >= 0)
        return "Hedefe geri viteste gir.";
      return "Fren yap ve hareketsiz kal.";
    }
    if (this.near) return "Aracın tamamını çizgilerin içine hizala.";
    if (this.course.reverse) return "Geri viteste yeşil alana yanaş.";
    return this.moved
      ? "Yeşil park alanına ilerle."
      : "Yeşil alana ilerle ve içinde dur.";
  }
}
