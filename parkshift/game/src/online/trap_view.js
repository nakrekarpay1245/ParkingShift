// Draws the traps on a course: painted toy models with ink lines, a drop animation, a ring in the
// owner's colour that empties as the trap runs out, a name tag, the bursts when a car hits one and the
// flat tyre. Purely visual; contact is worked out in items.js.
import * as T from "three";
import { Kit } from "../art.js";
import { esc } from "../state.js";
import { icon } from "../icons.js";
import { TRAPS, ITEMS } from "./items.js";

const INK = "#2a1d35";
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const back = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; // overshoots, then settles
const SEGMENTS = 48;

/** Each trap's painted model, built once and shared. Local +x is across the road it was laid on. */
const BUILD = {
  ice(kit) {
    const R = TRAPS.ice.radius;
    kit.cyl([0, 0.035, 0], R * 0.88, 0.07, "#7fcdf2", "y", { seg: 9 });
    kit.cyl([-0.15, 0.078, 0.1], R * 0.66, 0.03, "#c4edff", "y", { seg: 8, ink: false });
    for (const [x, z, w, turn] of [[-0.7, -0.4, 1.1, 0.6], [0.5, 0.35, 0.7, 0.6], [0.1, -0.9, 0.5, 0.6], [-0.3, 0.9, 0.35, 0.6]])
      kit.box([x, 0.098, z], [w, 0.012, 0.11], "#ffffff", 0, { rot: [0, turn, 0], ink: false });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3,
        h = 0.3 + ((i * 7) % 4) * 0.11,
        r = R * (0.78 + ((i * 5) % 3) * 0.06);
      kit.add(new T.ConeGeometry(0.14 + (i % 2) * 0.05, h, 5), i % 3 ? "#d9f5ff" : "#8fd6f7", { at: [Math.cos(a) * r, h / 2, Math.sin(a) * r], crease: 0.3 });
    }
  },
  oil(kit) {
    const R = TRAPS.oil.radius;
    for (const [x, z, r, y] of [[0, 0, 0.66, 0.05], [0.75, 0.35, 0.4, 0.046], [-0.7, -0.35, 0.44, 0.042], [-0.35, 0.72, 0.34, 0.038], [0.55, -0.68, 0.3, 0.034], [1.05, -0.2, 0.17, 0.03], [-1.1, 0.35, 0.15, 0.03]])
      kit.cyl([x * R * 0.72, y / 2, z * R * 0.72], r * R * 0.8, y, "#231a30", "y", { seg: 14 });
    // The rainbow sheen.
    for (const [x, z, w, c] of [[-0.35, -0.3, 0.9, "#7b55b8"], [-0.2, -0.08, 0.6, "#2f9e98"], [0.6, 0.45, 0.45, "#c9508f"], [0.45, 0.62, 0.3, "#f7bd2c"]])
      kit.box([x, 0.056, z], [w, 0.01, 0.13], c, 0.005, { rot: [0, 0.5, 0], ink: false });
    // The tipped drum it came out of, open end towards the puddle.
    const x = R * 0.66, z = -R * 0.46, turn = [0, 0.65, Math.PI / 2];
    const along = (d) => [x + Math.cos(0.65) * d, 0.3, z - Math.sin(0.65) * d];
    for (const [d, r, len, color] of [[0, 0.3, 0.74, "#d8432f"], [-0.22, 0.325, 0.07, INK], [0.22, 0.325, 0.07, INK], [0, 0.315, 0.16, "#f7bd2c"], [-0.375, 0.22, 0.02, "#0f0a16"]])
      kit.add(new T.CylinderGeometry(r, r, len, 14), color, { at: along(d), rot: turn, crease: 0.5 });
  },
  spikes(kit) {
    const w = TRAPS.spikes.radius * 2.1;
    kit.box([0, 0.045, 0], [w, 0.09, 0.85], "#453b52", 0.04);
    for (let i = 0; i < 9; i++)
      for (const z of [-0.2, 0.2]) {
        const x = -w / 2 + 0.28 + (i + (z > 0 ? 0.25 : -0.05)) * ((w - 0.6) / 8.2);
        kit.add(new T.ConeGeometry(0.095, 0.4, 6), "#e4e8f4", { at: [x, 0.28, z], rot: [z * 1.2, 0, 0], crease: 0.4 });
      }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) kit.box([s * (w / 2 + 0.07), 0.08, -0.3 + i * 0.2], [0.2, 0.15, 0.2], i % 2 ? INK : "#f7bd2c", 0.02);
  },
  mine(kit) {
    kit.cyl([0, 0.11, 0], 0.62, 0.2, "#5b566e", "y", { r2: 0.5, seg: 16 });
    kit.cyl([0, 0.24, 0], 0.42, 0.08, "#453b52", "y", { seg: 14 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      kit.cyl([Math.cos(a) * 0.58, 0.2, Math.sin(a) * 0.58], 0.075, 0.2, "#f7bd2c", "y", { r2: 0.04, seg: 6 });
    }
    kit.ball([0, 0.3, 0], 0.2, "#d8432f", [1, 0.9, 1], { seg: 12 });
  },
};

/** Where the model is during its drop, u = 0..1. */
const DROP = {
  ice(g, u) {
    const fall = clamp01(u / 0.55);
    g.position.y += 3.2 * (1 - fall * fall);
    const spread = u < 0.55 ? 0.3 : 0.3 + 0.7 * back(clamp01((u - 0.55) / 0.45));
    g.scale.set(spread, u < 0.55 ? 1.5 : Math.max(1, 1.5 - (u - 0.55) * 3), spread);
    g.rotation.y += (1 - fall) * 3;
  },
  oil(g, u) {
    const fall = clamp01(u / 0.4);
    g.position.y += 2.4 * (1 - fall * fall);
    const spread = u < 0.4 ? 0.3 : 0.3 + 0.7 * back(clamp01((u - 0.4) / 0.6));
    g.scale.set(spread, u < 0.4 ? 1.6 : 1, spread);
  },
  spikes(g, u) {
    g.position.y += 1.2 * (1 - clamp01(u / 0.3));
    g.scale.set(u < 0.3 ? 0.08 : Math.max(0.08, back(clamp01((u - 0.3) / 0.7))), 1, 1);
  },
  mine(g, u) {
    g.position.y += Math.abs(Math.cos(u * Math.PI * 2.5)) * 2.6 * (1 - u) ** 2;
    g.rotation.y += (1 - u) * 5;
  },
};

// Always in the see-through pass, so that renderOrder alone decides what lies on top.
const flatMat = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, toneMapped: false });
const ringGeo = (inner, outer) => new T.RingGeometry(inner, outer, SEGMENTS, 1).rotateX(-Math.PI / 2);

const BURSTS = {
  // [colours, pieces, outward speed, upward speed, size, seconds, gravity]
  ice: [["#ffffff", "#bfe9ff", "#7fcdf2"], 34, 4, 5, 0.17, 1.1, 11],
  oil: [["#231a30", "#33264a", "#7b55b8"], 30, 3.6, 4.2, 0.2, 1, 12],
  spikes: [["#2a1d35", "#453b52", "#ffffff", "#f7bd2c"], 26, 4.5, 4, 0.15, 0.9, 10],
  mine: [["#ffd94a", "#f7901e", "#d8432f", "#ffd94a", "#5b566e", "#2a1d35"], 90, 7, 9, 0.46, 1.5, 9],
};
const POOL = 150;

export class TrapView {
  constructor() {
    this.models = new Map(); // kind -> template group
    this.items = new Map(); // trap id -> meshes and tag
    this.view = this.scene = this.group = this.layer = null;
    this.bits = [];
    this.waves = [];
    this.flat = null; // the squashed wheel
    this.clock = 0;
  }

  template(kind) {
    let group = this.models.get(kind);
    if (!group) {
      const kit = new Kit();
      BUILD[kind](kit);
      group = new T.Group();
      kit.build(group, { line: 0.035, grade: false, shadow: false });
      this.models.set(kind, group);
    }
    return group;
  }

  /** Attaches to the view's current scene; a new course means a new scene. */
  attach(view) {
    const scene = view.scene || null;
    if (view === this.view && scene === this.scene && this.layer?.isConnected) return;
    this.clear();
    this.view = view;
    this.scene = scene;
    this.layer = document.createElement("div");
    this.layer.className = "ghost-tags trap-tags";
    view.el.parentElement?.append(this.layer);
    if (!scene) return;
    this.group = new T.Group();
    this.group.name = "traps";
    scene.add(this.group);
    const bit = new T.IcosahedronGeometry(0.5, 0);
    this.pool = new T.InstancedMesh(bit, new T.MeshBasicMaterial({ toneMapped: false }), POOL);
    this.pool.frustumCulled = false;
    this.dummy = new T.Object3D();
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < POOL; i++) {
      this.pool.setMatrixAt(i, this.dummy.matrix);
      this.pool.setColorAt(i, new T.Color("#ffffff"));
    }
    this.head = 0;
    this.group.add(this.pool);
  }

  clear() {
    for (const item of this.items.values()) this.drop(item);
    this.items.clear();
    for (const w of this.waves) w.mesh.material.dispose();
    this.waves = [];
    this.bits = [];
    this.pool?.dispose();
    this.pool?.geometry.dispose();
    this.pool?.material.dispose();
    this.group?.removeFromParent();
    this.layer?.remove();
    if (this.view) {
      this.view.trapsBusy = false;
      this.view.traps2d = [];
    }
    this.flat = null;
    this.view = this.scene = this.group = this.layer = this.pool = null;
  }

  drop(item) {
    item.root?.removeFromParent();
    for (const m of item.materials || []) m.dispose();
    for (const g of item.geometries || []) g.dispose();
    item.tag?.remove();
  }

  make(trap) {
    const R = TRAPS[trap.kind].radius,
      root = new T.Group(),
      model = this.template(trap.kind).clone();
    // The mine is small, but it must not be missed.
    const size = trap.kind === "mine" ? 1.35 : 1;
    root.name = "trap-" + trap.kind;
    root.position.set(trap.x, trap.y, trap.z);
    const geometries = [ringGeo(R + 0.08, R + 0.34), ringGeo(R, R + 0.42), new T.CircleGeometry(R, 32).rotateX(-Math.PI / 2)];
    const materials = [flatMat(trap.color), flatMat(INK, 0.6), flatMat(trap.color, 0.2)];
    const [ring, edge, fill] = geometries.map((g, i) => new T.Mesh(g, materials[i]));
    edge.position.y = 0.02;
    fill.position.y = 0.025;
    ring.position.y = 0.032;
    edge.renderOrder = 1;
    fill.renderOrder = 2;
    ring.renderOrder = 3;
    root.add(edge, fill, ring);
    model.rotation.y = trap.h;
    root.add(model);
    let lamp = null;
    if (trap.kind === "mine") {
      const g = new T.SphereGeometry(0.13, 10, 8),
        m = new T.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false });
      lamp = new T.Mesh(g, m);
      lamp.position.y = 0.56;
      geometries.push(g);
      materials.push(m);
      model.add(lamp);
    }
    this.group.add(root);
    return { root, model, size, ring, fill, lamp, materials, geometries, tag: null };
  }

  /**
   * `list`: the traps of my course, each with color, who (owner's name), own, spent (it can no longer
   * hit me), left and age (ms).
   */
  update(view, list, dt) {
    this.attach(view);
    this.clock += dt;
    view.trapsBusy = list.length > 0 || this.bits.length > 0 || this.waves.length > 0;
    if (!this.scene) {
      view.traps2d = list.map((t) => ({ ...t, radius: TRAPS[t.kind].radius }));
      return;
    }
    for (const [id, item] of this.items)
      if (!list.some((t) => t.id === id)) {
        this.drop(item);
        this.items.delete(id);
      }
    const origin = this.layer.getBoundingClientRect();
    for (const trap of list) {
      let item = this.items.get(trap.id);
      if (!item) this.items.set(trap.id, (item = this.make(trap)));
      const u = clamp01(trap.age / ITEMS.armMs),
        gone = clamp01(trap.left / 350), // shrinks away at the very end
        { model, ring, fill, lamp } = item;
      model.position.set(0, 0.04, 0);
      model.scale.set(1, 1, 1);
      model.rotation.set(0, trap.h, 0);
      if (u < 1) DROP[trap.kind](model, u);
      model.scale.multiplyScalar(item.size);
      item.root.scale.setScalar(0.25 + 0.75 * gone);
      // A mine that went off under my car is gone for me.
      model.visible = !(trap.spent && trap.kind === "mine");
      ring.geometry.setDrawRange(0, Math.ceil(clamp01(trap.left / trap.life) * SEGMENTS) * 6);
      const hurry = trap.left < 3000 && Math.sin(this.clock * 16) < 0;
      ring.visible = !hurry;
      fill.material.opacity = trap.spent ? 0.06 : 0.16 + 0.1 * Math.sin(this.clock * 6);
      if (lamp) lamp.visible = Math.sin(this.clock * (trap.left < 3000 ? 22 : 9)) > -0.2;
      this.label(item, trap, origin);
    }
    this.animate(dt);
  }

  label(item, trap, origin) {
    const secs = Math.ceil(trap.left / 1000),
      name = trap.own ? "Senin" : trap.who,
      key = `${name}|${secs}|${trap.spent}`;
    if (!item.tag) {
      item.tag = document.createElement("span");
      item.tag.className = "ghost-tag trap-tag";
      item.tag.style.background = trap.color;
      this.layer.append(item.tag);
    }
    if (item.key !== key) {
      item.key = key;
      item.tag.innerHTML = `${icon(TRAPS[trap.kind].icon, 20)}<span>${esc(name)}</span><b>${trap.spent ? "✓" : secs}</b>`;
    }
    const at = this.view.screenPoint?.(trap.x, trap.y + 2.7, trap.z);
    item.tag.hidden = !at;
    if (at) item.tag.style.translate = `${Math.round(at.x - origin.left)}px ${Math.round(at.y - origin.top)}px`;
  }

  /** Pieces flying from a hit; a mine also sends out a ring. */
  burst(kind, x, y, z, still = false) {
    if (!this.group) return;
    const [colors, count, out, up, size, life, gravity] = BURSTS[kind],
      color = new T.Color();
    for (let n = 0; n < (still ? Math.ceil(count / 3) : count); n++) {
      const a = Math.random() * Math.PI * 2,
        s = out * (0.25 + Math.random() * 0.75),
        i = this.head++ % POOL;
      this.bits = this.bits.filter((b) => b.i !== i);
      this.bits.push({ i, x, y: y + 0.35, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.3 + Math.random() * 0.8), size: size * (0.5 + Math.random()), age: 0, life: life * (0.6 + Math.random() * 0.4), gravity });
      this.pool.setColorAt(i, color.set(colors[n % colors.length]));
    }
    this.pool.instanceColor.needsUpdate = true;
    for (const [tint, reach] of kind === "mine" ? [["#ffd94a", 7], ["#ff7a2a", 4.5]] : [["#ffffff", 3]]) {
      const mesh = new T.Mesh((this.waveGeo ||= ringGeo(0.72, 1)), flatMat(tint, 0.9));
      mesh.position.set(x, y + 0.08, z);
      mesh.renderOrder = 4;
      this.group.add(mesh);
      this.waves.push({ mesh, age: 0, life: kind === "mine" ? 0.75 : 0.45, reach });
    }
    this.view.trapsBusy = true;
  }

  animate(dt) {
    for (const b of this.bits) {
      b.age += dt;
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.y < 0.05 && b.vy < 0) {
        b.y = 0.05;
        b.vy = b.vx = b.vz = 0;
      }
      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(b.age * 7, b.age * 5, 0);
      this.dummy.scale.setScalar(b.age < b.life ? b.size * (1 - (b.age / b.life) ** 3) : 0);
      this.dummy.updateMatrix();
      this.pool.setMatrixAt(b.i, this.dummy.matrix);
    }
    if (this.bits.length) this.pool.instanceMatrix.needsUpdate = true;
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const w of this.waves) {
      w.age += dt;
      const u = clamp01(w.age / w.life);
      w.mesh.scale.setScalar(0.3 + w.reach * u);
      w.mesh.material.opacity = 0.9 * (1 - u);
      if (u >= 1) {
        w.mesh.removeFromParent();
        w.mesh.material.dispose();
      }
    }
    this.waves = this.waves.filter((w) => w.age < w.life);
  }

  /** Squashes the burst tyre of my car (side +1 left, -1 right), or puts it right again (0). */
  tyre(view, side) {
    const wheels = view.car?.wheels;
    if (this.flat && (this.flat.side !== side || this.flat.wheels !== wheels)) {
      const { wheel, y } = this.flat;
      wheel.parent.scale.set(1, 1, 1);
      wheel.parent.position.y = y;
      this.flat.rim.removeFromParent();
      this.flat.rim.geometry.dispose();
      this.flat.rim.material.dispose();
      this.flat = null;
    }
    if (!side || this.flat || !wheels) return;
    // Local +x is the car's left. The rear tyre: it is the one a chasing camera sees.
    const own = wheels.filter((w) => w.parent.position.x * side > 0.1).sort((a, b) => a.parent.position.z - b.parent.position.z),
      wheel = own[0];
    if (!wheel) return;
    const y = wheel.parent.position.y;
    wheel.parent.scale.set(1.25, 0.6, 1.2);
    wheel.parent.position.y = y * 0.6;
    // The squashed rubber spreading out on the road, with a red warning rim.
    const rim = new T.Mesh(new T.RingGeometry(0.4, 0.85, 20).rotateX(-Math.PI / 2), flatMat("#d8432f", 0.85));
    rim.position.set(wheel.parent.position.x * 1.12, 0.03, wheel.parent.position.z);
    wheel.parent.parent.add(rim);
    this.flat = { side, wheels, wheel, y, rim };
  }
}
