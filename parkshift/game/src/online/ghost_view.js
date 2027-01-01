// Draws friends' ghosts over the course: the friend's own car, paint and details included, a little
// see-through, with a soft glow in their colour around its outline, and a name tag. Purely visual: the
// physics never sees them.
//
// One ghost is the car baked into a single geometry and drawn a few times, all after the rest of the world:
//   1. depth only, so that only the nearest surface of the car is ever blended (nothing shows through it),
//      marking the pixels it covers in the stencil buffer;
//   2. the car with its own colours;
//   3. slightly swollen copies in the player's colour, only where no mark is: the glow outside the outline.
import * as T from "three";
import { carModel, roofHeight } from "../model.js";
import { paintMat } from "../art.js";
import { drawCar2D } from "../scenery.js";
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
  return 0.1 + 0.9 * Math.min(same(car) ? near(car, 1.2) : 1, same(goal) ? near(goal, 1) : 1);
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

// What is drawn at each graphics level. `glow`: [pixels beyond the car, opacity], innermost first.
const SOFT = [[2, 1], [4.2, 0.6], [7, 0.3], [10.5, 0.13]];
export const LOOKS = {
  high: { simple: false, ink: true, glow: SOFT },
  medium: { simple: true, ink: true, glow: SOFT },
  low: { simple: true, ink: false, glow: [[2.4, 0.95], [6, 0.35]] },
};

/** Per corner, the direction that leads out of the shape: the mean of the faces meeting there. */
function outward(position) {
  const count = position.length / 3,
    out = new Float32Array(position.length),
    corners = new Map(),
    keys = new Array(count),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let i = 0; i < count; i += 3) {
    a.fromArray(position, i * 3);
    b.fromArray(position, i * 3 + 3);
    c.fromArray(position, i * 3 + 6);
    const n = c.sub(b).cross(a.sub(b)).normalize();
    for (let j = i; j < i + 3; j++) {
      const key = (keys[j] = `${Math.round(position[j * 3] * 400)},${Math.round(position[j * 3 + 1] * 400)},${Math.round(position[j * 3 + 2] * 400)}`);
      let faces = corners.get(key);
      if (!faces) corners.set(key, (faces = []));
      // Many triangles of one flat side count once.
      if (!faces.some((f) => f.dot(n) > 0.985)) faces.push(n.clone());
    }
  }
  for (const [key, faces] of corners) corners.set(key, faces.reduce((sum, f) => sum.add(f), new T.Vector3()).normalize());
  for (let i = 0; i < count; i++) corners.get(keys[i]).toArray(out, i * 3);
  return out;
}

/**
 * A car model as one geometry in the car's own space, each part keeping its colour. `shell` shares the
 * buffers but stops before the ink lines: it is what the glow is swollen from, by `swell` metres (the ink).
 */
export function bake(spec, look) {
  const model = carModel({ ...spec, lights: 0 }, look.simple),
    position = [],
    normal = [],
    color = [],
    v = new T.Vector3(),
    built = new Set(),
    materials = new Set(model.lights?.materials);
  let swell = 0,
    solid = 0;
  model.vehicle.updateMatrixWorld(true);
  const add = (o, ink) => {
    const g = o.geometry,
      m = o.material,
      p = g.getAttribute("position"),
      n = g.getAttribute("normal"),
      paint = m.vertexColors ? g.getAttribute("color") : null,
      push = ink ? g.getAttribute("aInk") : null,
      width = push ? Number(/ink([\d.]+)/.exec(m.customProgramCacheKey())?.[1] || 0) : 0,
      normals = new T.Matrix3().getNormalMatrix(o.matrixWorld),
      // The ink hull shows its back faces: turned round it can share the car's front-facing material.
      flip = o.matrixWorld.determinant() < 0 !== ink,
      count = g.index ? g.index.count : p.count,
      base = m.color.clone();
    if (m.emissive) base.add(m.emissive.clone().multiplyScalar(Math.min(1, m.emissiveIntensity) * 0.5));
    swell = Math.max(swell, width);
    for (let i = 0; i < count; i++) {
      const j = flip && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i,
        at = g.index ? g.index.getX(j) : j;
      v.fromBufferAttribute(p, at);
      if (push) v.set(v.x + push.getX(at) * width, v.y + push.getY(at) * width, v.z + push.getZ(at) * width);
      v.applyMatrix4(o.matrixWorld);
      position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, at).applyMatrix3(normals).normalize();
      if (ink) v.negate();
      normal.push(v.x, v.y, v.z);
      if (paint) color.push(base.r * paint.getX(at), base.g * paint.getY(at), base.b * paint.getZ(at));
      else color.push(base.r, base.g, base.b);
    }
  };
  const parts = [];
  model.vehicle.traverse((o) => o.isMesh && (built.add(o.geometry), parts.push(o)));
  for (const o of parts) if (!o.userData.ink) add(o, false);
  solid = position.length / 3;
  if (look.ink) for (const o of parts) if (o.userData.ink) add(o, true);
  for (const g of built) g.dispose();
  for (const m of materials) m.dispose(); // the lamps' own; paint and ink are shared with the game

  const geometry = new T.BufferGeometry(),
    shell = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  geometry.computeBoundingSphere();
  const out = new Float32Array(position.length);
  out.set(outward(geometry.getAttribute("position").array.subarray(0, solid * 3)));
  shell.setAttribute("position", geometry.getAttribute("position"));
  shell.setAttribute("aOut", new T.BufferAttribute(out, 3));
  shell.setDrawRange(0, solid);
  shell.boundingSphere = geometry.boundingSphere;
  return { geometry, shell, swell: look.ink ? swell : 0, dispose: () => (geometry.dispose(), shell.dispose()) };
}

const GLOW_VERTEX = `
attribute vec3 aOut;
uniform float width;
uniform float swell;
uniform vec2 viewport;
void main() {
  vec4 eye = modelViewMatrix * vec4(position + aOut * swell, 1.0);
  vec4 clip = projectionMatrix * eye;
  vec4 away = projectionMatrix * vec4(normalMatrix * aOut, 0.0);
  vec2 dir = (away.xy * clip.w - clip.xy * away.w) * viewport;
  float len = length(dir);
  if (len > 1e-6) clip.xy += dir / len * width * 2.0 / viewport * clip.w;
  // Tested a little nearer than it is, or the road under the tyres would cut the glow off.
  vec4 near = projectionMatrix * vec4(eye.xy, eye.z + 0.6, 1.0);
  clip.z = near.z / near.w * clip.w;
  gl_Position = clip;
}`;
const GLOW_FRAGMENT = `
uniform vec3 color;
uniform float opacity;
void main() {
  gl_FragColor = vec4(color, opacity);
  #include <colorspace_fragment>
}`;

const VIEWPORT = new T.Vector4();

/** The meshes of one ghost. `mark` (1..8) is its own stencil value. */
function assemble(shape, look, tint, mark) {
  const group = new T.Group();
  group.name = "friend-ghost";
  const materials = [];
  const add = (geometry, material, order) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.renderOrder = order;
    materials.push(material);
    group.add(mesh);
    return mesh;
  };
  const marks = (func) => ({ stencilWrite: true, stencilRef: mark, stencilFunc: func, stencilZPass: T.ReplaceStencilOp });
  // The mark goes on the whole outline, also where something is in front of it (ZFail): the glow of a car
  // that is partly hidden must never fill its inside.
  const depth = { colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  add(shape.geometry, new T.MeshBasicMaterial({ ...depth, ...marks(T.AlwaysStencilFunc), stencilZFail: T.ReplaceStencilOp }), 0);
  // The very shading of the real car.
  const paint = paintMat(),
    body = new T.MeshToonMaterial({ vertexColors: true, gradientMap: paint.gradientMap, transparent: true, depthWrite: false });
  body.onBeforeCompile = paint.onBeforeCompile;
  body.customProgramCacheKey = paint.customProgramCacheKey;
  add(shape.geometry, body, 1);
  const color = new T.Color(tint).lerp(new T.Color("#ffffff"), 0.08);
  const glow = look.glow.map(([width, strength], i) => {
    const material = new T.ShaderMaterial({
      uniforms: { color: { value: color }, opacity: { value: strength }, width: { value: width }, swell: { value: shape.swell }, viewport: { value: new T.Vector2(1, 1) } },
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
      ...marks(T.NotEqualStencilFunc),
    });
    const mesh = add(shape.shell, material, 2 + i);
    // Widths are in screen pixels, also in the reversing camera's smaller picture.
    mesh.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(VIEWPORT);
      material.uniforms.viewport.value.set(VIEWPORT.z, VIEWPORT.w);
      material.uniforms.width.value = width * (renderer.getRenderTarget() ? 1 : renderer.getPixelRatio());
      material.uniformsNeedUpdate = true;
    };
    return { material, strength };
  });
  return {
    group,
    /** `opacity` of the car; `fade` 0..1 thins the glow with it. */
    fade(opacity, fade) {
      body.opacity = opacity;
      for (const { material, strength } of glow) material.uniforms.opacity.value = strength * fade;
    },
    dispose() {
      group.removeFromParent();
      for (const m of materials) m.dispose();
    },
  };
}

const PPM = 40, // sprite pixels per metre
  PAD = 0.8; // metres around the car for its glow
/** The flat view's ghost: the car as that view draws it, and separately the glow around its outline. */
function sprite(car, tint) {
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = Math.ceil((car.width + 2 * PAD) * PPM);
    c.height = Math.ceil((car.length + 2 * PAD) * PPM);
    return c;
  };
  const picture = canvas(),
    glow = canvas(),
    p = picture.getContext("2d"),
    q = glow.getContext("2d");
  p.translate(picture.width / 2, picture.height / 2);
  p.scale(PPM, PPM);
  drawCar2D(p, car, false);
  q.shadowColor = tint;
  q.shadowBlur = PPM * 0.4;
  for (let i = 0; i < 3; i++) q.drawImage(picture, 0, 0);
  q.shadowBlur = 2;
  for (let i = 0; i < 12; i++) q.drawImage(picture, Math.cos((i * Math.PI) / 6) * 3, Math.sin((i * Math.PI) / 6) * 3);
  // Cut the car itself out: the glow is outside the outline only.
  q.shadowColor = "transparent";
  q.globalCompositeOperation = "destination-out";
  q.drawImage(picture, 0, 0);
  return { car: picture, glow, ppm: PPM, width: picture.width, height: picture.height };
}

export class FriendGhosts {
  constructor() {
    this.view = null;
    this.scene = null;
    this.items = new Map(); // player id -> { key, model, tag }
    this.shapes = new Map(); // car and level -> baked geometry, shared by equal cars
    this.sprites = new Map(); // flat view: car and colour -> pictures
    this.layer = null;
    this.signature = "";
  }

  /** Frees everything; call on every course change. */
  clear() {
    for (const item of this.items.values()) this.drop(item);
    this.items.clear();
    for (const shape of this.shapes.values()) shape.dispose();
    this.shapes.clear();
    this.sprites.clear();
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
    item.model?.dispose();
    item.tag?.remove();
  }

  /**
   * `list`: ghosts with id, index, nick, car (effective spec), x, y, z, h, alpha. `keepClear`: screen boxes
   * of my car and the goal. Returns what is drawn, each with `opacity`, `color` and `tag` (name visible).
   */
  update(view, drive, list, keepClear) {
    const scene = view.scene || null;
    if (view !== this.view || scene !== this.scene) this.clear();
    this.view = view;
    this.scene = scene;
    const shown = list.map((g) => ({
      ...g,
      color: GHOST_COLORS[g.index % GHOST_COLORS.length],
      opacity: GHOST.opacity * g.alpha * proximity(g, drive, drive.course.goal, g.car.length),
    }));
    // Standing ghosts need no new picture: the view may keep skipping frames.
    const signature = shown.map((g) => `${g.id}:${g.car.id}:${g.x.toFixed(2)},${g.z.toFixed(2)},${g.h.toFixed(2)},${g.opacity.toFixed(2)}`).join("|");
    view.ghostsBusy = signature !== this.signature;
    this.signature = signature;

    for (const [id, item] of this.items)
      if (!shown.some((g) => g.id === id)) {
        this.drop(item);
        this.items.delete(id);
      }
    if (scene) this.draw3d(view, drive, shown, keepClear.filter(Boolean));
    else
      view.ghosts2d = shown.map((g) => {
        const key = `${g.car.id}|${g.color}`;
        if (!this.sprites.has(key)) this.sprites.set(key, sprite(g.car, g.color));
        return { ...g, fade: g.opacity / GHOST.opacity, sprite: this.sprites.get(key) };
      });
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
      away = (p) => (eye ? Math.hypot(eye.x - p.x, eye.y - p.y, eye.z - p.z) : 0),
      mine = away(drive),
      level = LOOKS[view.tier?.name] ? view.tier.name : "medium",
      look = LOOKS[level],
      placed = [];
    // The farthest ghost first, so that a nearer one is blended over it.
    const rank = new Map([...shown].sort((a, b) => away(b) - away(a)).map((g, i) => [g.id, i]));
    for (const g of shown) {
      let item = this.items.get(g.id);
      if (!item) this.items.set(g.id, (item = { key: "", model: null, tag: null }));
      const key = `${g.car.id}|${level}`;
      if (item.key !== key) {
        let shape = this.shapes.get(key);
        if (!shape && !baked) {
          this.shapes.set(key, (shape = bake(g.car, look)));
          baked = true; // one new model per frame is enough for a phone
        }
        if (shape) {
          item.model?.dispose();
          item.model = assemble(shape, look, g.color, g.index + 1);
          this.scene.add(item.model.group);
          item.key = key;
        } else {
          view.ghostsBusy = true; // its turn comes with the next picture
          this.signature = "";
        }
      }
      if (!item.model) continue;
      const { group } = item.model;
      group.position.set(g.x, g.y + 0.02, g.z);
      group.rotation.y = g.h;
      group.renderOrder = 10 + rank.get(g.id); // after everything else that is see-through

      // A ghost standing between the camera and my car is thinned out as well.
      const length = g.car.length / 2,
        ends = [-1, 1].map((s) => view.screenPoint(g.x + Math.sin(g.h) * length * s, g.y + 0.6, g.z + Math.cos(g.h) * length * s)).filter(Boolean);
      if (ends.length === 2 && eye && away(g) < mine) {
        const box = { left: Math.min(ends[0].x, ends[1].x), right: Math.max(ends[0].x, ends[1].x), top: Math.min(ends[0].y, ends[1].y), bottom: Math.max(ends[0].y, ends[1].y) };
        if (overlaps(box, keepClear[0])) g.opacity = Math.min(g.opacity, 0.1 * g.alpha);
      }
      item.model.fade(g.opacity, g.opacity / GHOST.opacity);

      if (!item.tag) {
        item.tag = document.createElement("span");
        item.tag.className = "ghost-tag";
        item.tag.innerHTML = esc(g.nick);
        item.tag.style.background = g.color;
        item.tag.style.boxShadow = `0 0 9px ${g.color}`;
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
