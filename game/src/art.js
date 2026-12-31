// PARKSHIFT art kit — "Ink & Enamel": enamel-toy shapes, three-tone cel shading, drawn ink line.
// Everything static is painted with vertex colours and merged, so one material serves a whole model.
import * as T from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const C = {
  ink: "#2a1d35",
  rubber: "#372f41",
  trim: "#453b52",
  steel: "#8d93a6",
  chrome: "#e6e4ea",
  cream: "#fff1d0",
  white: "#f7f4ea",
  glass: "#35587e",
  glint: "#a9d8ee",
  lamp: "#fff3b8",
  ruby: "#c8323f",
  amber: "#f4a024",
  blue: "#2f7fe0",
  wood: "#b9773f",
  woodDark: "#8a5532",
  leaf: "#4e9a62",
  red: "#d9463e",
  yellow: "#f7bd2c",
  orange: "#ee7b30",
  teal: "#2f9e98",
  plum: "#6b3f78",
  skin: "#e9a878",
};

let ramp;
function gradient() {
  if (ramp) return ramp;
  const d = new Uint8Array([105, 105, 165, 165, 232, 232, 255, 255].flatMap((v) => [v, v, v, 255]));
  ramp = new T.DataTexture(d, 8, 1);
  ramp.minFilter = ramp.magFilter = T.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

const cache = new Map();
const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};

// Vertex-coloured cel material with a hard painted highlight along rounded edges.
/** `instanced` gives InstancedMesh users their own copy: one material shared between instanced and ordinary
 *  meshes makes three.js re-derive the shader program every time it switches, every frame. */
export function paintMat(instanced = false) {
  return cached(instanced ? "paint-instanced" : "paint", () => {
    const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: gradient() });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float hl = step(0.972, dot(normal, normalize(vec3(-0.42, 0.66, 0.62))));
         outgoingLight += hl * (diffuseColor.rgb * 0.28 + 0.07);
         #include <opaque_fragment>`,
      );
    };
    return m;
  });
}

export function toon(color, extra = {}) {
  return cached("toon|" + color + JSON.stringify(extra), () => new T.MeshToonMaterial({ color, gradientMap: gradient(), ...extra }));
}

const inks = new Set();
export function setInkVisible(on) {
  for (const m of inks) m.visible = on;
}

// Inverted-hull ink line: back faces pushed out along smoothed normals.
export function inkMat(width = 0.028) {
  return cached("ink|" + width, () => {
    const m = new T.MeshBasicMaterial({ color: C.ink, side: T.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = "attribute vec3 aInk;\n" + s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n transformed += aInk * ${width.toFixed(4)};`,
      );
    };
    m.customProgramCacheKey = () => "ink" + width;
    inks.add(m);
    return m;
  });
}

function inkNormals(geo, on) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const out = new Float32Array(p.count * 3);
  if (on) {
    const sums = new Map(), keys = new Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const k = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
      keys[i] = k;
      let v = sums.get(k);
      if (!v) sums.set(k, (v = []));
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (!v.some((a) => a.x * nx + a.y * ny + a.z * nz > 0.985)) v.push(new T.Vector3(nx, ny, nz));
    }
    const dirs = new Map();
    for (const [k, v] of sums) {
      const s = v.reduce((a, b) => a.add(b), new T.Vector3());
      dirs.set(k, s.normalize());
    }
    for (let i = 0; i < p.count; i++) dirs.get(keys[i]).toArray(out, i * 3);
  }
  geo.setAttribute("aInk", new T.BufferAttribute(out, 3));
}

const tmpColor = new T.Color();
const UP = new T.Vector3(0, 1, 0);

// Rounded polygon: each corner [x,y,radius] becomes `seg` bezier steps.
function roundPoly(corners, seg) {
  const out = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = corners[(i + n - 1) % n], [px, py, r = 0] = corners[i], [bx, by] = corners[(i + 1) % n];
    const la = Math.hypot(ax - px, ay - py) || 1, lb = Math.hypot(bx - px, by - py) || 1;
    const da = Math.min(r, la * 0.48) / la, db = Math.min(r, lb * 0.48) / lb;
    const sx = px + (ax - px) * da, sy = py + (ay - py) * da, ex = px + (bx - px) * db, ey = py + (by - py) * db;
    for (let j = 0; j <= seg; j++) {
      const t = j / seg, u = 1 - t;
      out.push([u * u * sx + 2 * u * t * px + t * t * ex, u * u * sy + 2 * u * t * py + t * t * ey]);
    }
  }
  return out;
}

function triGeo(tris) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  return g;
}

// Loft rings of equal length (rings ordered back to front, points counter-clockwise seen from +z).
function loftGeo(rings) {
  const v = [];
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j], b = rings[j + 1];
    for (let k = 0; k < a.length; k++) {
      const n = (k + 1) % a.length;
      v.push(...a[k], ...a[n], ...b[n], ...a[k], ...b[n], ...b[k]);
    }
  }
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]]) {
    const c = [0, 0, 0];
    for (const p of ring) for (let i = 0; i < 3; i++) c[i] += p[i] / ring.length;
    for (let k = 0; k < ring.length; k++) {
      const n = (k + 1) % ring.length;
      v.push(...c, ...ring[flip ? n : k], ...ring[flip ? k : n]);
    }
  }
  return triGeo(v);
}

export class Kit {
  constructor() {
    this.parts = [];
  }
  // Add any geometry with a flat colour. `ink:false` keeps decals free of outlines.
  add(geo, color, { at, rot, scale, ink = true, crease = 0.7, quat } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.deleteAttribute("uv");
    g.clearGroups();
    if (scale) g.scale(...scale);
    if (quat) g.applyQuaternion(quat);
    if (rot) g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rot)));
    if (at) g.translate(...at);
    if (crease) {
      const c = toCreasedNormals(g, crease);
      if (c !== g) g.dispose();
      g = c;
    } else g.computeVertexNormals();
    tmpColor.set(color);
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) tmpColor.toArray(col, i);
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    inkNormals(g, ink);
    this.parts.push(g);
    return this;
  }
  box(at, size, color, r = 0.05, opts = {}) {
    const [w, h, d] = size;
    const rad = Math.min(r, w * 0.48, h * 0.48, d * 0.48);
    const g = rad > (Kit.lite ? 0.075 : 0.008) ? new RoundedBoxGeometry(w, h, d, rad > 0.12 ? 2 : 1, rad) : new T.BoxGeometry(w, h, d);
    return this.add(g, color, { ...opts, at });
  }
  cyl(at, r, len, color, axis = "y", { r2 = r, seg = r < 0.1 ? 8 : 14, ...opts } = {}) {
    const g = new T.CylinderGeometry(r2, r, len, this.lo || Kit.lite ? Math.min(seg, r < 0.2 ? 6 : Kit.lite ? 10 : 12) : seg);
    if (axis === "x") g.rotateZ(-Math.PI / 2);
    if (axis === "z") g.rotateX(Math.PI / 2);
    return this.add(g, color, { ...opts, at });
  }
  ball(at, r, color, scale, opts = {}) {
    return this.add(new T.SphereGeometry(r, this.lo || Kit.lite ? (r < 0.2 ? 6 : 8) : opts.seg ?? (r < 0.09 ? 8 : 12), this.lo || Kit.lite ? (r < 0.2 ? 4 : 6) : r < 0.09 ? 6 : 8), color, { ...opts, at, scale });
  }
  torus(at, r, tube, color, rot, arc = Math.PI * 2, opts = {}) {
    return this.add(new T.TorusGeometry(r, tube, 4, this.lo || Kit.lite ? 12 : 16, arc), color, { ...opts, at, rot });
  }
  // Straight round bar between two points.
  bar(a, b, r, color, opts = {}) {
    const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), len = d.length();
    const quat = new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    A.addScaledVector(d, 0.5);
    return this.add(new T.CylinderGeometry(r, r, len, this.lo || Kit.lite ? 5 : 8), color, { ...opts, quat, at: A.toArray() });
  }
  tube(points, r, color, opts = {}) {
    for (let i = 0; i < points.length - 1; i++) this.bar(points[i], points[i + 1], r, color, opts);
    for (let i = 1; i < points.length - 1; i++) this.ball(points[i], r, color, null, { ...opts, seg: 8 });
    return this;
  }
  // Side profile [[z,y],...] extruded across x from x0 to x1, with a soft bevel.
  prof(points, x0, x1, color, bevel = 0.04, opts = {}) {
    const b = Math.min(bevel, (x1 - x0) * 0.4);
    const s = new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)));
    const g = new T.ExtrudeGeometry(s, {
      depth: x1 - x0 - b * 2,
      bevelEnabled: b > 0.004,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: Kit.lite ? 1 : 2,
    });
    g.rotateY(-Math.PI / 2);
    g.translate(x1 - b, 0, 0);
    return this.add(g, color, opts);
  }
  // Flat convex decal; points counter-clockwise as seen by the viewer.
  plate(pts, color, opts = {}) {
    const v = [];
    for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]);
    return this.add(triGeo(v), color, { ink: false, crease: 0, ...opts });
  }
  // Lofted volume. sections: {z, y0, y1, w, wt}; r = [top radius, bottom radius].
  loft(sections, color, { r = [0.16, 0.08], seg = 3, ...opts } = {}) {
    const [rt, rb] = r;
    const rings = sections.map(({ z, y0, y1, w, wt = w }) =>
      roundPoly([[-w, y0, rb], [w, y0, rb], [wt, y1, rt], [-wt, y1, rt]], seg).map(([x, y]) => [x, y, z]));
    return this.add(loftGeo(rings), color, opts);
  }
  // Split a sprawling kit into square cells so off-screen scenery is culled.
  buildChunks(group, opts, size = 22) {
    const cells = new Map();
    for (const g of this.parts) {
      g.computeBoundingBox();
      const b = g.boundingBox;
      const key = Math.floor((b.min.x + b.max.x) / 2 / size) + "," + Math.floor((b.min.z + b.max.z) / 2 / size);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(g);
    }
    for (const parts of cells.values()) {
      this.parts = parts;
      this.build(group, opts);
    }
  }
  // Merge everything into one paint mesh plus its ink hull.
  build(group, { line = 0.028, grade = true, shadow = true } = {}) {
    if (!this.parts.length) return null;
    const geo = mergeGeometries(this.parts, false);
    this.parts.forEach((g) => g.dispose());
    this.parts = [];
    if (grade) {
      const p = geo.attributes.position, c = geo.attributes.color;
      for (let i = 0; i < p.count; i++) {
        const k = 0.8 + 0.22 * Math.min(1, Math.max(0, p.getY(i) / 1.1));
        c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
      }
    }
    const m = new T.Mesh(geo, paintMat());
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
    if (line) {
      const o = new T.Mesh(geo, inkMat(line));
      o.userData.ink = true;
      group.add(o);
    }
    return m;
  }
}

// Flat, poster-like light: no tone mapping so enamel colours stay exactly as painted.
export const TONE_MAPPING = T.NoToneMapping;
export const EXPOSURE = 1;
export const PREVIEW_BG = "#8d8494";

export const WEATHER_LIGHT = {
  clear: { sky: "#f4f1ff", ground: "#b28c8c", hemi: 1.45, sun: "#fff0d2", sunI: 1.95, fill: "#9fc4ff", fillI: 0.3 },
  rain: { sky: "#c4d2ee", ground: "#7a7590", hemi: 1.55, sun: "#dce6ff", sunI: 1.1, fill: "#8fb0ee", fillI: 0.3 },
  fog: { sky: "#f0e8f0", ground: "#a89aa8", hemi: 1.9, sun: "#fff0e0", sunI: 1.0, fill: "#c8d4ee", fillI: 0.25 },
  night: { sky: "#6f7fc4", ground: "#3a2b4c", hemi: 1.1, sun: "#9fb2ff", sunI: 0.9, fill: "#c56fae", fillI: 0.35 },
};

export function addWorldLights(scene, cx = 0, cz = 0, span = 30, weather = "clear") {
  const l = WEATHER_LIGHT[weather] || WEATHER_LIGHT.clear;
  scene.add(new T.HemisphereLight(l.sky, l.ground, l.hemi));
  const sun = new T.DirectionalLight(l.sun, l.sunI);
  sun.position.set(cx - 16, 34, cz + 9);
  sun.target.position.set(cx, 0, cz);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: 110 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.00027;
  const fill = new T.DirectionalLight(l.fill, l.fillI);
  fill.position.set(7, 6, -10);
  scene.add(sun, sun.target, fill);
  return sun;
}
