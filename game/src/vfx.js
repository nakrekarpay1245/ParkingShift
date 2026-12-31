// Pooled particles (sparks, confetti, dust, spray, snow), reward rings and the live parking-bay marker.
// Everything is preallocated; update() does not allocate.
import * as T from "three";

const MAX = 260;
const PUFFS = 96;
const FLAKES = 150;
const CONFETTI = ["#d5fc54", "#ff6f91", "#58d4ff", "#ffd94a", "#f4f7ee"];

export class Effects {
  constructor(scene, course, quality = "high") {
    this.budget = quality === "low" ? 0.4 : 1;
    this.pool = Array.from({ length: MAX }, () => ({ life: 0 }));
    this.head = 0;
    this.alive = 0;
    this.dummy = new T.Object3D();
    this.color = new T.Color();
    this.mesh = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshBasicMaterial({ toneMapped: false }),
      MAX,
    );
    this.mesh.frustumCulled = false;
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < MAX; i++) {
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.set("#ffffff"));
    }
    scene.add(this.mesh);

    // Soft round puffs for dust, snow and water kicked up by the wheels. Kept small and thin
    // so they never cover the car or the bay.
    this.puffPool = Array.from({ length: PUFFS }, () => ({ life: 0 }));
    this.puffHead = 0;
    this.puffAlive = 0;
    this.puffs = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.5, 1),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }),
      PUFFS,
    );
    this.puffs.frustumCulled = false;
    for (let i = 0; i < PUFFS; i++) {
      this.puffs.setMatrixAt(i, this.dummy.matrix);
      this.puffs.setColorAt(i, this.color.set("#ffffff"));
    }
    scene.add(this.puffs);

    this.rings = [0, 1, 2].map(() => {
      const ring = new T.Mesh(
        new T.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false }),
      );
      ring.visible = false;
      ring.userData = { age: 0, life: 0, size: 1 };
      scene.add(ring);
      return ring;
    });

    // Falling snow follows the car on snowy courses.
    this.flakes = null;
    if (course.ice) {
      this.flakes = new T.InstancedMesh(
        new T.OctahedronGeometry(0.085, 0),
        new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85, depthWrite: false }),
        Math.round(FLAKES * this.budget),
      );
      this.flakes.frustumCulled = false;
      this.flakeSeeds = Array.from({ length: this.flakes.count }, () => [Math.random() * 30, Math.random() * 9, Math.random() * 30, 0.8 + Math.random()]);
      scene.add(this.flakes);
    }
    this.acc = 0;
    this.was = { airborne: false, nitro: false };

    // Flat chevron that points at the current target while it is far away.
    const shape = new T.Shape();
    [[0, 0.8], [0.75, -0.25], [0.34, -0.25], [0, 0.22], [-0.34, -0.25], [-0.75, -0.25]].forEach(
      ([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)),
    );
    this.arrow = new T.Mesh(
      new T.ShapeGeometry(shape).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({
        color: "#d5fc54",
        side: T.DoubleSide,
        forceSinglePass: true,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
        toneMapped: false,
      }),
    );
    this.arrow.renderOrder = 5;
    this.arrow.visible = false;
    scene.add(this.arrow);

    this.marker = null;
    const g = course.goal;
    if (g && (course.mode || "park") === "park") {
      const marker = new T.Group();
      const mat = new T.MeshBasicMaterial({
        color: "#d5fc54",
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      });
      const bar = (x, z, w, l) => {
        const m = new T.Mesh(new T.BoxGeometry(w, 0.04, l), mat);
        m.position.set(x, 0, z);
        marker.add(m);
      };
      bar(-g.width / 2, 0, 0.16, g.length);
      bar(g.width / 2, 0, 0.16, g.length);
      bar(0, -g.length / 2, g.width, 0.16);
      bar(0, g.length / 2, g.width, 0.16);
      const fill = new T.Mesh(
        new T.PlaneGeometry(g.width - 0.3, g.length - 0.3).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: "#d5fc54",
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      marker.add(fill);
      marker.position.set(g.x, (g.y || 0) + 0.075, g.z);
      marker.rotation.y = g.h;
      marker.visible = false;
      scene.add(marker);
      this.marker = marker;
      this.markerMat = mat;
      this.fill = fill;
    }
  }

  spawn(p) {
    const slot = this.pool[this.head];
    if (slot.life <= 0) this.alive++;
    Object.assign(slot, p, { age: 0, index: this.head });
    this.mesh.setColorAt(this.head, this.color.set(p.color));
    this.mesh.instanceColor.needsUpdate = true;
    this.head = (this.head + 1) % MAX;
  }

  puff(x, y, z, vx, vy, vz, size, life, color) {
    const p = this.puffPool[this.puffHead];
    if (p.life <= 0) this.puffAlive++;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.size = size; p.life = life; p.age = 0; p.index = this.puffHead;
    this.puffs.setColorAt(this.puffHead, this.color.set(color));
    this.puffs.instanceColor.needsUpdate = true;
    this.puffHead = (this.puffHead + 1) % PUFFS;
  }

  ring(x, y, z, size, life, color, delay = 0) {
    const ring = this.rings.find((r) => !r.visible) || this.rings[0];
    Object.assign(ring.userData, { age: -delay, life, size });
    ring.position.set(x, y + 0.12, z);
    ring.material.color.set(color);
    ring.material.opacity = 0;
    ring.visible = true;
  }

  /** The bay lights up: two expanding rings and a fountain of stars-coloured sparkles. */
  success(x, y, z) {
    this.ring(x, y, z, 6, 0.8, "#d5fc54");
    this.ring(x, y, z, 9, 1.0, "#ffd94a", 0.18);
    const n = Math.round(36 * this.budget);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.spawn({
        x: x + Math.cos(a) * 2.2, y: y + 0.2, z: z + Math.sin(a) * 2.2,
        vx: Math.cos(a) * 1.2, vy: 4 + Math.random() * 4, vz: Math.sin(a) * 1.2,
        life: 0.7 + Math.random() * 0.4, gravity: 8, spin: 9, spark: false,
        color: i % 2 ? "#fff6b0" : "#ffd94a",
      });
    }
  }

  /** Wheel spray, dust, snow and nitro embers, from the car's own state. Returns a camera kick. */
  drive(d, dt, { wet, snow, still }) {
    let kick = 0;
    const was = this.was;
    if (was.airborne && !d.airborne) {
      kick = 0.8;
      this.ring(d.x, d.y, d.z, 3.6, 0.45, "#f3e6c8");
    }
    if (d.nitroActive && !was.nitro) kick = 1;
    was.airborne = d.airborne;
    was.nitro = d.nitroActive;

    if (this.flakes) {
      const t = (this.snowClock = (this.snowClock || 0) + (still ? 0 : dt));
      const o = this.dummy;
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      this.flakeSeeds.forEach(([sx, sy, sz, speed], i) => {
        // Wrap around the car so the same few flakes fill any course.
        const wrap = (v, c) => c + ((((v - c) % 30) + 45) % 30) - 15;
        o.position.set(wrap(sx + Math.sin(t * 0.7 + i) * 0.5, d.x), d.y + 9 - ((sy + t * speed * 1.6) % 9), wrap(sz + t * 0.6, d.z));
        o.updateMatrix();
        this.flakes.setMatrixAt(i, o.matrix);
      });
      this.flakes.instanceMatrix.needsUpdate = true;
    }

    this.acc += dt;
    if (this.acc < 0.045 / this.budget || d.airborne) return kick;
    this.acc = 0;
    const speed = Math.abs(d.v);
    const drift = d.driftIntensity || 0;
    const launch = d.drag ? (d.drag.me.launch === "spin" && d.drag.me.t < 1.4) || (d.drag.me.rev > 0.8 && d.countdown > 0) : false;
    const fx = Math.sin(d.h),
      fz = Math.cos(d.h);
    const half = d.car.width * 0.42,
      back = -d.car.wheelbase * 0.55;
    for (const side of [-1, 1]) {
      const p = d.worldPoint(side * half, back);
      const jx = (Math.random() - 0.5) * 0.8,
        jz = (Math.random() - 0.5) * 0.8;
      if (wet && speed > 4) {
        for (let k = 0; k < 2; k++)
          this.spawn({
            x: p.x, y: d.y + 0.15, z: p.z,
            vx: -fx * d.v * 0.18 + jx * 2, vy: 1.4 + Math.random() * Math.min(3, speed * 0.16), vz: -fz * d.v * 0.18 + jz * 2,
            life: 0.22 + Math.random() * 0.18, gravity: 14, spin: 0, spark: true, color: "#d8efff",
          });
        if (speed > 8) this.puff(p.x, d.y + 0.3, p.z, jx - fx * d.v * 0.12, 1.1, jz - fz * d.v * 0.12, 0.5 + Math.min(0.55, speed * 0.02), 0.38, "#e4f4ff");
      } else if (snow && speed > 1.5) {
        this.puff(p.x, d.y + 0.18, p.z, jx - fx * d.v * 0.1, 0.9 + drift, jz - fz * d.v * 0.1, 0.35 + Math.min(0.5, speed * 0.03) + drift * 0.3, 0.5, "#ffffff");
      } else if (!wet && (drift > 0.3 || launch || (d.braking && speed > 7))) {
        this.puff(p.x, d.y + 0.14, p.z, jx, 0.55, jz, 0.4 + drift * 0.4, 0.55, "#e6d3ae");
      }
    }
    if (d.nitroActive) {
      const p = d.worldPoint(0, -d.car.length * 0.52);
      this.spawn({
        x: p.x, y: d.y + 0.45, z: p.z,
        vx: -fx * 5 + (Math.random() - 0.5) * 3, vy: Math.random() * 1.5, vz: -fz * 5 + (Math.random() - 0.5) * 3,
        life: 0.2 + Math.random() * 0.15, gravity: 4, spin: 0, spark: true, color: Math.random() < 0.5 ? "#8fe6ff" : "#ffd27a",
      });
    }
    return kick;
  }

  sparks(x, y, z, strength = 1) {
    const n = Math.round((14 + 22 * Math.min(1, strength)) * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 5 * (0.5 + Math.min(1, strength));
      this.spawn({
        x, y: y + 0.45, z,
        vx: Math.cos(a) * s, vy: 1.5 + Math.random() * 4, vz: Math.sin(a) * s,
        life: 0.25 + Math.random() * 0.35, gravity: 16, spin: 0, spark: true,
        color: Math.random() < 0.5 ? "#ffd27a" : "#ff8a2a",
      });
    }
  }

  confetti(x, y, z) {
    const n = Math.round(150 * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 5;
      this.spawn({
        x, y: y + 1.6, z,
        vx: Math.cos(a) * s, vy: 5 + Math.random() * 7, vz: Math.sin(a) * s,
        life: 1.8 + Math.random() * 1.1, gravity: 7.5, spin: 4 + Math.random() * 10, spark: false,
        color: CONFETTI[i % CONFETTI.length],
      });
    }
  }

  // state: null hides the marker, otherwise { inside, angleOk, speedOk, park }.
  bay(state, clock) {
    const m = this.marker;
    if (!m) return;
    m.visible = Boolean(state);
    if (!state) return;
    const good = state.inside === 4 && state.angleOk;
    const hex = good ? "#7dff6a" : state.inside >= 2 ? "#ffc441" : "#d5fc54";
    this.markerMat.color.set(hex);
    this.fill.material.color.set(hex);
    this.fill.scale.set(1, 1, Math.max(0.001, state.park));
    this.fill.visible = state.park > 0;
    this.markerMat.opacity = good ? 1 : 0.65 + 0.25 * Math.sin(clock * 5);
  }

  guide(from, target, clock) {
    const dx = target ? target.x - from.x : 0;
    const dz = target ? target.z - from.z : 0;
    const dist = Math.hypot(dx, dz);
    this.arrow.visible = dist > 11;
    if (!this.arrow.visible) return;
    const r = 4.2 + 0.25 * Math.sin(clock * 5);
    this.arrow.position.set(from.x + (dx / dist) * r, from.y + 0.14, from.z + (dz / dist) * r);
    this.arrow.rotation.y = Math.atan2(dx, dz);
  }

  get active() {
    return this.alive > 0 || this.puffAlive > 0 || Boolean(this.flakes) || this.rings.some((r) => r.visible);
  }

  update(dt) {
    // Empty pools are not drawn at all.
    this.mesh.visible = this.alive > 0;
    this.puffs.visible = this.puffAlive > 0;
    for (const ring of this.rings) {
      if (!ring.visible) continue;
      const u = ring.userData;
      u.age += dt;
      const k = u.age / u.life;
      if (k >= 1) ring.visible = false;
      else if (k > 0) {
        const s = 0.5 + u.size * (1 - (1 - k) * (1 - k)) * 0.55;
        ring.scale.set(s, 1, s);
        ring.material.opacity = 0.85 * (1 - k);
      }
    }
    if (this.puffAlive) {
      const o = this.dummy;
      for (const p of this.puffPool) {
        if (p.life <= 0) continue;
        p.age += dt;
        let s = 0;
        if (p.age >= p.life) {
          p.life = 0;
          this.puffAlive--;
        } else {
          const k = p.age / p.life;
          s = p.size * (0.45 + k) * (1 - k * k);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vy *= Math.exp(-2.5 * dt);
        }
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, 0, 0);
        o.scale.set(s, s * 0.75, s);
        o.updateMatrix();
        this.puffs.setMatrixAt(p.index, o.matrix);
      }
      this.puffs.instanceMatrix.needsUpdate = true;
    }
    if (!this.alive) return;
    const d = this.dummy;
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.life = 0;
        this.alive--;
        d.scale.set(0, 0, 0);
        d.updateMatrix();
        this.mesh.setMatrixAt(p.index, d.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      const drag = Math.exp(-(p.spark ? 1.5 : 2.2) * dt);
      p.vx *= drag;
      p.vz *= drag;
      if (!p.spark) p.vy *= Math.exp(-1.2 * dt);
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      d.position.set(p.x, p.y, p.z);
      const fade = Math.min(1, (p.life - p.age) * 4);
      if (p.spark) {
        d.rotation.set(-Math.atan2(p.vy, Math.hypot(p.vx, p.vz)), Math.atan2(p.vx, p.vz), 0, "YXZ");
        d.scale.set(0.06 * fade, 0.06 * fade, 0.34 * fade);
      } else {
        d.rotation.set(p.age * p.spin, p.age * p.spin * 0.6, p.age * 2);
        d.scale.set(0.22 * fade, 0.03, 0.13 * fade);
      }
      d.updateMatrix();
      this.mesh.setMatrixAt(p.index, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
