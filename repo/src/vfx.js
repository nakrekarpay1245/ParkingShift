// Pooled impact sparks, success confetti and the live parking-bay marker.
// Everything is preallocated; update() does not allocate.
import * as T from "three";

const MAX = 220;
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
    if (g && (course.mode || "park") === "park" && !course.isTestTrack) {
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
    return this.alive > 0;
  }

  update(dt) {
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
