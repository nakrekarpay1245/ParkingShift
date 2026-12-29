import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, C, toon, inkMat } from "./art.js";
import { V } from "./designs/base.js";
import { wheelKit } from "./designs/wheels.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { DESIGNS } from "./designs/index.js";

const materialCache = new Map();
export function material(color, metal = 0, rough = 0.75) {
  const key = color + "|" + metal + "|" + rough;
  if (!materialCache.has(key))
    materialCache.set(
      key,
      new T.MeshStandardMaterial({ color, metalness: metal, roughness: rough }),
    );
  return materialCache.get(key);
}

export function mesh(g, geo, mat, x = 0, y = 0, z = 0) {
  let m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = true;
  g.add(m);
  return m;
}

export function box(g, w, h, d, x, y, z, mat) {
  return mesh(g, new T.BoxGeometry(w, h, d), mat, x, y, z);
}

export function bevelBox(g, w, h, d, x, y, z, mat, r = 0.04, bev = 0.025) {
  const cr = Math.min(r, w * 0.28, h * 0.28);
  const b = Math.min(bev, cr * 0.85, d * 0.18);
  const hw = Math.max(0.01, w * 0.5 - b);
  const hh = Math.max(0.01, h * 0.5 - b);
  const rad = Math.min(cr, hw * 0.85, hh * 0.85);
  const s = new T.Shape();
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  const geo = new T.ExtrudeGeometry(s, {
    depth: Math.max(0.02, d - b * 2),
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.center();
  return mesh(g, geo, mat, x, y, z);
}

export function cyl(g, rt, rb, h, n, x, y, z, mat) {
  return mesh(g, new T.CylinderGeometry(rt, rb, h, n), mat, x, y, z);
}

export function beam(g, a, b, r, mat, segments = 6) {
  let av = new T.Vector3(...a),
    bv = new T.Vector3(...b),
    d = bv.clone().sub(av);
  let len = d.length();
  if (len < 1e-4) return null;
  let m = mesh(g, new T.CylinderGeometry(r, r, len, segments), mat);
  m.position.copy(av).add(bv).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return m;
}

// Coalesce static geometry by material. The wheels remain independently animated.
export function mergeStatic(group) {
  group.updateWorldMatrix(true, true);
  let inv = new T.Matrix4().copy(group.matrixWorld).invert(),
    by = new Map(),
    old = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    let geom = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone();
    geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    geom.deleteAttribute("uv");
    geom.deleteAttribute("uv1");
    geom.attributes.aInk?.applyNormalMatrix(new T.Matrix3().getNormalMatrix(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    geom.clearGroups();
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(geom);
    old.push(o);
  });
  old.forEach((o) => {
    o.removeFromParent();
    o.geometry.dispose();
  });
  for (const [m, list] of by) {
    const geo = mergeGeometries(list, false);
    if (geo) mesh(group, geo, m);
    list.forEach((g) => g.dispose());
  }
}

let _beamSplashTex = null;
function getBeamSplashTexture() {
  if (_beamSplashTex || typeof document === "undefined") return _beamSplashTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 256);
  // Soft forward cone gradient fading cleanly to transparent at far, near & side borders
  const gradV = ctx.createLinearGradient(0, 256, 0, 0);
  gradV.addColorStop(0.0, "rgba(255,255,255,0.0)");
  gradV.addColorStop(0.08, "rgba(255,255,255,0.55)");
  gradV.addColorStop(0.45, "rgba(255,255,255,0.28)");
  gradV.addColorStop(0.85, "rgba(255,255,255,0.06)");
  gradV.addColorStop(1.0, "rgba(255,255,255,0.0)");
  ctx.fillStyle = gradV;
  ctx.fillRect(0, 0, 128, 256);

  const maskH = ctx.createRadialGradient(64, 150, 12, 64, 120, 74);
  maskH.addColorStop(0.0, "rgba(255,255,255,1)");
  maskH.addColorStop(0.65, "rgba(255,255,255,0.45)");
  maskH.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = maskH;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = "source-over";

  _beamSplashTex = new T.CanvasTexture(c);
  _beamSplashTex.colorSpace = T.SRGBColorSpace;
  return _beamSplashTex;
}

function glow(color, emissive, intensity) {
  return new T.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.3 });
}

// One mesh per animated material: left and right copies are merged.
function lampMesh(body, mat, geos) {
  const geo = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
  if (geos.length > 1) geos.forEach((g) => g.dispose());
  const m = new T.Mesh(geo, mat);
  body.add(m);
  return m;
}
const disc = (r, d, x, y, z) => new T.CylinderGeometry(r, r, d, 14).rotateX(Math.PI / 2).translate(x, y, z);
const slab = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);

function attachDynamicLights(body, spec, v) {
  const level = spec.lights ?? 1;
  const W = spec.width / 2, L = spec.length / 2;
  const f = v.lamps.front || { x: W * 0.6, y: 0.7, z: L - 0.01, r: 0.1 };
  const r = v.lamps.rear || { x: W * 0.62, y: 0.75, z: -L + 0.01, w: 0.22, h: 0.09 };
  const brakeMat = glow(level === 0 ? "#8a2230" : "#c22436", "#ff2233", level === 0 ? 0.12 : 0.4);
  const revMat = glow("#f1eee2", "#ffffff", 0);
  const turnLMat = glow("#e8951f", "#ff9d00", 0);
  const turnRMat = glow("#e8951f", "#ff9d00", 0);
  const materials = [brakeMat, revMat, turnLMat, turnRMat];
  const round = r.round;
  const tailGeo = (s) => round ? disc(round * 0.66, 0.02, s * r.x, r.y, r.z) : slab(r.w, r.h, 0.02, s * r.x, r.y, r.z);
  lampMesh(body, brakeMat, [tailGeo(1), tailGeo(-1)]);
  const rx = Math.max(0.12, r.x - (round || r.w / 2) - 0.09);
  lampMesh(body, revMat, [1, -1].map((s) => slab(0.09, 0.06, 0.03, s * rx, r.y, r.z + 0.006)));
  const tx = Math.min(W - 0.09, Math.max(r.x, f.x) + 0.02);
  for (const s of [-1, 1])
    lampMesh(body, s > 0 ? turnLMat : turnRMat, [
      slab(0.13, 0.055, 0.04, s * tx, r.y - (round || r.h / 2) - 0.055, r.z + 0.014),
      slab(0.14, 0.055, 0.04, s * Math.min(W - 0.09, f.x + 0.03), f.y - (f.h ? f.h / 2 : f.r * 1.2) - 0.05, f.z - 0.025),
    ]);

  let beamMat = null, drlMat = null, lensGlowMat = null;
  const beams = [];
  if (level >= 1) {
    lensGlowMat = glow(level >= 2 ? "#f4f9ff" : "#fff0c8", level >= 2 ? "#dceeff" : "#ffd88a", level >= 3 ? 2.2 : level >= 2 ? 1.7 : 1.15);
    materials.push(lensGlowMat);
    lampMesh(body, lensGlowMat, [1, -1].map((s) => disc(f.r * 0.42, 0.014, s * f.x, f.y, f.z + 0.022)));
  }
  if (level >= 2) {
    beamMat = new T.MeshBasicMaterial({
      color: level >= 3 ? "#dff5ff" : "#fff1c6", map: getBeamSplashTexture() || null, transparent: true,
      opacity: level >= 3 ? 0.22 : 0.15, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    });
    materials.push(beamMat);
    const len = level >= 3 ? 8.8 : 6.4, bw = level >= 3 ? 3.2 : 2.3;
    const geos = [1, -1].map((s) => new T.PlaneGeometry(bw, len).rotateX(-Math.PI / 2).translate(s * f.x * 0.92, 0.042, f.z + len * 0.48));
    const bm = lampMesh(body, beamMat, geos);
    bm.renderOrder = 2;
    beams.push(bm);
    if (level >= 3) {
      drlMat = glow("#e6fcff", "#a8ecff", 1.3);
      materials.push(drlMat);
      const brow = f.h ? f.h / 2 + 0.035 : f.r * 1.42;
      lampMesh(body, drlMat, [1, -1].map((s) => slab(f.w || f.r * 1.8, 0.028, 0.03, s * f.x, f.y + brow, f.z - 0.015)));
    }
  }

  // Flashing roof beacons (two phases).
  const barMats = [];
  if (v.bars.length) {
    for (const col of [0, 1]) {
      const list = v.bars.filter((b) => b.col === col);
      if (!list.length) continue;
      const mat = glow(list[0].color, list[0].color, 0.45);
      materials.push(mat);
      barMats.push(mat);
      lampMesh(body, mat, list.map((b) => new RoundedBoxGeometry(b.w, b.h, b.d, 2, Math.min(b.h, b.w) * 0.4).translate(b.x, b.y, b.z)));
    }
  }

  return {
    level, lx: f.x, frontY: f.y, frontZ: f.z, tailY: r.y, tailZ: r.z, barMats,
    brakeMat, revMat, turnLMat, turnRMat, beamMat, drlMat, lensGlowMat, beams, materials,
  };
}

function designFor(spec) {
  const own = DESIGNS[spec.id];
  if (own && own.model === spec.model) return own;
  return Object.values(DESIGNS).find((d) => d.model === spec.model) || DESIGNS.volt;
}

function addWheels(vehicle, spec, v) {
  const cfg = v.wheels, W = spec.width / 2, wheels = [], built = new Map();
  const rim = spec.rimHex || cfg.rim;
  for (const ax of cfg.axles) {
    const r = ax.r || cfg.r, w = ax.w || cfg.w;
    const x = ax.x ?? W - w / 2 - 0.035;
    const sides = ax.single ? [0] : [-1, 1];
    for (const side of sides) {
      const parent = new T.Group(), wh = new T.Group();
      vehicle.add(parent);
      parent.add(wh);
      parent.position.set(side * x, r, ax.z);
      const flip = new T.Group();
      if (side < 0) flip.rotation.y = Math.PI;
      wh.add(flip);
      const key = r + "|" + w;
      const prior = built.get(key);
      if (prior) for (const m of prior.children) flip.add(m.clone());
      else {
        wheelKit({ ...cfg, r, w, rim }).build(flip, { line: 0.022, grade: false });
        built.set(key, flip);
      }
      wheels.push({ parent, wh, front: ax.steer > 0, steerDir: ax.steer, spinScale: (spec.wheelR || r) / r });
    }
  }
  return wheels;
}

// The garage wing mounts itself on whatever the rear of the car happens to be.
function addSpoiler(v) {
  let deck = 0.4;
  for (const g of v.parts) {
    const p = g.attributes.position;
    g.computeBoundingBox();
    if (g.boundingBox.max.x - g.boundingBox.min.x < 0.5) continue; // ignore aerials and thin trim
    for (let i = 0; i < p.count; i++)
      if (p.getZ(i) < -v.L + 0.6 && Math.abs(p.getX(i)) < v.W * 0.7) deck = Math.max(deck, p.getY(i));
  }
  const z = -v.L + 0.26;
  v.pair((s) => v.box([s * v.W * 0.5, deck + 0.02, z + 0.03], [0.07, 0.4, 0.14], C.trim, 0.02));
  v.box([0, deck + 0.25, z], [v.W * 1.9, 0.07, 0.34], C.trim, 0.03, { rot: [0.1, 0, 0] });
  v.pair((s) => v.box([s * v.W * 0.94, deck + 0.24, z], [0.06, 0.22, 0.4], v.paint, 0.03));
}

export function carModel(spec) {
  const vehicle = new T.Group(), body = new T.Group();
  vehicle.rotation.order = "YXZ";
  body.rotation.order = "YXZ";
  vehicle.add(body);
  const v = new V(spec);
  const design = designFor(spec);
  design.build(v);
  if (spec.spoiler) addSpoiler(v);
  v.build(body);
  const lights = attachDynamicLights(body, spec, v);
  const wheels = addWheels(vehicle, spec, v);
  return { vehicle, body, wheels, lights };
}

export function roofHeight(spec) {
  return designFor({ id: spec.id, model: spec.model }).roof;
}

export function addRoofBasket(targetGroup, spec, count = 15) {
  const mountY = roofHeight(spec);
  const basketZ = spec.model === "tractor" ? -0.75 : -0.15;
  const basket = new T.Group();
  basket.position.set(0, mountY, basketZ);
  const frameMat = toon(C.trim);
  const woodMat = toon(C.wood);
  const railMat = toon(C.yellow);
  const bw = Math.min(1.06, spec.width * 0.62);
  const bl = Math.min(1.42, spec.length * 0.42);
  box(basket, bw, 0.05, bl, 0, 0.025, 0, woodMat);
  for (const s of [-1, 1]) {
    box(basket, 0.045, 0.22, bl, s * (bw / 2), 0.13, 0, frameMat);
    box(basket, 0.05, 0.04, bl + 0.04, s * (bw / 2), 0.24, 0, railMat);
  }
  for (const e of [-1, 1]) {
    box(basket, bw, 0.22, 0.045, 0, 0.13, e * (bl / 2), frameMat);
    box(basket, bw + 0.04, 0.04, 0.05, 0, 0.24, e * (bl / 2), railMat);
  }

  const melonSkin = toon("#3f8f4e");
  const melonStripe = toon("#8fce5a");
  const melonGeo = new T.SphereGeometry(0.115, 10, 8);
  const stripeGeo = new T.TorusGeometry(0.108, 0.014, 5, 10);
  const melons = [];
  for (let idx = 0; idx < count; idx++) {
    const col = idx % 3,
      row = Math.floor(idx / 3);
    const ox = (col - 1) * (bw * 0.28);
    const oz = (row - 2) * (bl * 0.185);
    const g = new T.Group();
    g.position.set(ox, 0.16, oz);
    const sMesh = new T.Mesh(melonGeo, melonSkin);
    sMesh.scale.set(1, 0.92, 1.15);
    sMesh.castShadow = true;
    const stMesh = new T.Mesh(stripeGeo, melonStripe);
    stMesh.rotation.y = Math.PI / 2;
    g.add(sMesh, stMesh);
    basket.add(g);
    melons.push({ group: g, ox, oy: 0.16, oz });
  }
  targetGroup.add(basket);
  return { basket, melons, mountY, basketZ, bw, bl };
}

export function buildTrailerModel(spec) {
  const tw = spec.width || 1.95, tl = spec.length || 3.4;
  const vehicle = new T.Group(), body = new T.Group();
  vehicle.rotation.order = "YXZ";
  body.rotation.order = "YXZ";
  vehicle.add(body);
  const k = new Kit();
  const paint = spec.color || C.orange, hw = tw / 2, hl = tl / 2;
  k.box([0, 0.42, 0], [tw - 0.1, 0.16, tl], C.woodDark, 0.04);
  for (let i = 0; i < 6; i++) k.box([-hw + 0.2 + (i * (tw - 0.4)) / 5, 0.51, 0], [(tw - 0.4) / 5 - 0.04, 0.03, tl - 0.12], C.wood, 0, { ink: false });
  for (const s of [-1, 1]) {
    k.box([s * (hw - 0.06), 0.66, 0], [0.12, 0.34, tl], paint, 0.05);
    k.box([s * (hw - 0.04), 0.7, -tl * 0.14], [0.2, 0.12, 0.86], C.trim, 0.06);
  }
  k.box([0, 0.66, hl - 0.05], [tw, 0.34, 0.1], paint, 0.04);
  k.box([0, 0.6, -hl + 0.05], [tw, 0.24, 0.1], paint, 0.04);
  // Market cargo: crates, melons and a tied-down tarp bundle.
  for (const [x, z] of [[-0.3, -0.55], [0.3, -0.55], [-0.05, -0.05]]) {
    k.box([x * tw * 0.8, 0.72, z * hl], [tw * 0.32, 0.38, tl * 0.2], C.wood, 0.03);
    for (let i = 0; i < 4; i++) k.ball([x * tw * 0.8 + (i % 2 - 0.5) * 0.26, 0.94, z * hl + (i > 1 ? 0.16 : -0.16)], 0.14, i % 3 ? C.leaf : C.orange);
  }
  k.box([0, 0.78, hl * 0.5], [tw * 0.66, 0.46, tl * 0.3], C.teal, 0.18);
  k.box([0, 0.78, hl * 0.5], [tw * 0.68, 0.48, 0.07], C.cream, 0.02);
  k.bar([-0.42, 0.38, hl], [0, 0.38, hl + 0.68], 0.05, C.trim);
  k.bar([0.42, 0.38, hl], [0, 0.38, hl + 0.68], 0.05, C.trim);
  k.ball([0, 0.4, hl + 0.68], 0.1, C.chrome);
  k.cyl([0.1, 0.48, hl + 0.35], 0.035, 0.35, C.chrome);
  for (const s of [-1, 1]) k.box([s * tw * 0.32, 0.45, -hl - 0.005], [0.28, 0.14, 0.03], C.ink, 0.02);
  k.build(body);
  const brakeMat = glow("#b01c2c", "#ff2233", 0.4), turnLMat = glow("#e8951f", "#ff9d00", 0), turnRMat = glow("#e8951f", "#ff9d00", 0);
  lampMesh(body, brakeMat, [1, -1].map((s) => slab(0.14, 0.09, 0.03, s * tw * 0.3, 0.45, -hl - 0.025)));
  for (const s of [-1, 1]) lampMesh(body, s > 0 ? turnLMat : turnRMat, [slab(0.1, 0.09, 0.03, s * tw * 0.4, 0.45, -hl - 0.025)]);
  const v = new V({ ...spec, width: tw + 0.24, length: tl, wheelbase: tl * 0.28, wheelR: 0.3 });
  v.wheels.axles = [{ z: -tl * 0.14, steer: 0 }];
  const wheels = addWheels(vehicle, { width: tw + 0.24, wheelR: 0.34 }, v);
  return { vehicle, body, wheels, lights: { brakeMat, turnLMat, turnRMat, materials: [brakeMat, turnLMat, turnRMat] } };
}

export function buildGhostCar(spec) {
  const mdl = carModel({ ...spec, lights: 0 });
  const ghostMat = new T.MeshBasicMaterial({ color: "#b8ff52", transparent: true, opacity: 0.28, depthWrite: false });
  mdl.vehicle.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.ink) o.visible = false;
    o.material = ghostMat;
    o.castShadow = false;
    o.receiveShadow = false;
  });
  return { ...mdl, ghostMat };
}
