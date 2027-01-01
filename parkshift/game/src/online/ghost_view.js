// Draws friends' ghosts over the course: one merged, translucent mesh and one name tag each.
// Purely visual: the physics never sees them, and they write no depth, so they cannot hide anything.
import * as T from "three";
import { buildGhostCar, roofHeight } from "../model.js";
import { esc } from "../state.js";
import { GHOST } from "./ghost.js";

export const GHOST_COLORS = ["#ff3d55", "#2477ff", "#f08c00", "#9b3df0", "#00995a", "#f0379f", "#008fa8", "#8a5324"];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const overlaps = (a, b) => Boolean(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);

/**
 * How solid a ghost is, 0..1: nearly gone on top of my car or the goal, full a couple of car lengths away.
 */
export function proximity(ghost, car, goal, length) {
  const near = (p, full) => clamp01((Math.hypot(ghost.x - p.x, ghost.z - p.z) - length * 0.4) / (length * (full - 0.4)));
  const same = (p) => Math.abs((ghost.y || 0) - (p.y || 0)) < 2; // another deck is not close
  return 0.12 + 0.88 * Math.min(same(car) ? near(car, 1.2) : 1, same(goal) ? near(goal, 1) : 1);
}

// Places to try for a name tag, in tag widths and heights from "right above the ghost", nearest first.
const SPOTS = [];
for (let row = -6; row <= 10; row++) for (let side = -3; side <= 3; side++) SPOTS.push([side, row]);
SPOTS.sort((a, b) => Math.hypot(a[0] * 2.4, a[1]) - Math.hypot(b[0] * 2.4, b[1]) || b[1] - a[1]);

/**
 * Where a name tag of w × h goes: above its ghost, or else the nearest free place. Never over my car,
 * the goal or another tag; null if there is no room.
 */
export function tagSpot(at, w, h, taken) {
  for (const [side, row] of SPOTS) {
    const left = at.x - w / 2 + side * (w + 4),
      top = at.y - h - row * (h + 2),
      box = { left, right: left + w, top, bottom: top + h };
    if (!taken.some((other) => overlaps(other, box))) return box;
  }
  return null;
}

/** Every visible part of a car model as one position-only geometry, in the car's own space. */
function bake(spec) {
  const model = buildGhostCar(spec),
    out = [],
    v = new T.Vector3(),
    matrix = new T.Matrix4(),
    built = new Set();
  model.vehicle.updateMatrixWorld(true);
  model.vehicle.traverseVisible((o) => {
    if (!o.isMesh) return;
    const position = o.geometry.getAttribute("position"),
      index = o.geometry.index;
    built.add(o.geometry);
    for (let n = 0; n < (o.isInstancedMesh ? o.count : 1); n++) {
      matrix.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        const local = new T.Matrix4();
        o.getMatrixAt(n, local);
        matrix.multiply(local);
      }
      const flip = matrix.determinant() < 0, // a mirrored part would turn inside out
        count = index ? index.count : position.count;
      for (let i = 0; i < count; i++) {
        const j = flip && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i;
        v.fromBufferAttribute(position, index ? index.getX(j) : j).applyMatrix4(matrix);
        out.push(v.x, v.y, v.z);
      }
    }
  });
  for (const g of built) g.dispose();
  model.ghostMat.dispose();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(out, 3));
  return geometry;
}

export class FriendGhosts {
  constructor() {
    this.view = null;
    this.scene = null;
    this.items = new Map(); // player id -> { carId, mesh, tag }
    this.shapes = new Map(); // car id -> geometry, shared by equal cars
    this.layer = null;
    this.signature = "";
  }

  /** Frees everything; call on every course change. */
  clear() {
    for (const item of this.items.values()) this.drop(item);
    this.items.clear();
    for (const g of this.shapes.values()) g.dispose();
    this.shapes.clear();
    this.layer?.remove();
    this.layer = null;
    if (this.view) {
      this.view.ghostsBusy = Boolean(this.signature); // one more picture without them
      this.view.ghosts2d = [];
    }
    this.signature = "";
    this.view = this.scene = null;
  }
  drop(item) {
    item.mesh?.removeFromParent();
    item.mesh?.material.dispose();
    item.tag?.remove();
  }

  /**
   * `list`: ghosts with id, index, nick, car (as driven), x, y, z, h, alpha.
   * `keepClear`: screen boxes of my car and the goal.
   */
  update(view, drive, list, keepClear) {
    if (view !== this.view || (view.scene || null) !== this.scene) {
      this.clear();
      this.view = view;
      this.scene = view.scene || null;
    }
    const ids = new Set(list.map((g) => g.id));
    for (const [id, item] of this.items)
      if (!ids.has(id)) {
        this.drop(item);
        this.items.delete(id);
      }
    const goal = drive.course.goal,
      shown = list.map((g) => ({
        ...g,
        color: GHOST_COLORS[g.index % GHOST_COLORS.length],
        opacity: GHOST.opacity * g.alpha * proximity(g, drive, goal, (drive.car.length + g.car.length) / 2),
      }));
    if (!this.scene) {
      view.ghosts2d = shown; // the flat fallback view draws them itself
      return shown;
    }
    this.draw3d(view, drive, shown, keepClear);
    const signature = shown.map((g) => `${g.id}:${g.x.toFixed(2)},${g.z.toFixed(2)},${g.h.toFixed(2)},${g.opacity.toFixed(2)}`).join();
    view.ghostsBusy = signature !== this.signature; // a resting camera must still redraw moving ghosts
    this.signature = signature;
    return shown;
  }

  draw3d(view, drive, shown, keepClear) {
    let baked = false;
    if (!this.layer?.isConnected) {
      this.layer?.remove();
      this.layer = document.createElement("div");
      this.layer.className = "ghost-tags";
      this.layer.setAttribute("aria-hidden", "true");
      view.el.parentElement?.append(this.layer);
      for (const item of this.items.values()) item.tag = null;
    }
    const origin = this.layer.getBoundingClientRect(),
      eye = view.lastCam?.position,
      mine = eye ? Math.hypot(eye.x - drive.x, eye.y - drive.y, eye.z - drive.z) : 0,
      placed = [];
    for (const g of shown) {
      let item = this.items.get(g.id);
      if (!item) this.items.set(g.id, (item = { carId: "", mesh: null, tag: null }));
      if (item.carId !== g.car.id) {
        let shape = this.shapes.get(g.car.id);
        if (!shape) {
          if (baked) continue; // one new model per frame is enough for a phone
          this.shapes.set(g.car.id, (shape = bake(g.car)));
          baked = true;
        }
        if (!item.mesh) {
          item.mesh = new T.Mesh(shape, new T.MeshBasicMaterial({ color: g.color, transparent: true, depthWrite: false }));
          item.mesh.renderOrder = 3;
          item.mesh.name = "friend-ghost";
          this.scene.add(item.mesh);
        }
        item.mesh.geometry = shape;
        item.carId = g.car.id;
      }
      item.mesh.position.set(g.x, g.y + 0.02, g.z);
      item.mesh.rotation.y = g.h;

      // A ghost standing between the camera and my car is thinned out as well.
      const length = g.car.length / 2,
        ends = [-1, 1].map((s) => view.screenPoint(g.x + Math.sin(g.h) * length * s, g.y + 0.6, g.z + Math.cos(g.h) * length * s)).filter(Boolean);
      if (ends.length === 2 && eye && Math.hypot(eye.x - g.x, eye.y - g.y, eye.z - g.z) < mine) {
        const box = { left: Math.min(ends[0].x, ends[1].x), right: Math.max(ends[0].x, ends[1].x), top: Math.min(ends[0].y, ends[1].y), bottom: Math.max(ends[0].y, ends[1].y) };
        if (overlaps(box, keepClear[0])) g.opacity = Math.min(g.opacity, 0.1 * g.alpha);
      }
      item.mesh.material.opacity = g.opacity;

      if (!item.tag) {
        item.tag = document.createElement("span");
        item.tag.className = "ghost-tag";
        item.tag.innerHTML = esc(g.nick);
        item.tag.style.background = g.color;
        this.layer.append(item.tag);
      }
      const at = view.screenPoint(g.x, g.y + roofHeight(g.car) + 0.55, g.z);
      g.tag = false;
      if (at) {
        item.size ||= { w: item.tag.offsetWidth, h: item.tag.offsetHeight };
        const { w, h } = item.size;
        const box = tagSpot(at, w, h, [...keepClear, ...placed]);
        if (box) {
          placed.push(box);
          g.tag = true;
          g.box = box;
          item.tag.style.transform = `translate(${Math.round(box.left - origin.left)}px, ${Math.round(box.top - origin.top)}px)`;
        }
      }
      item.tag.style.opacity = g.tag ? (g.alpha * (0.45 + 0.5 * clamp01(g.opacity / GHOST.opacity))).toFixed(2) : "0";
    }
  }
}
