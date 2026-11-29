import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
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
export function cyl(g, rt, rb, h, n, x, y, z, mat) {
  return mesh(g, new T.CylinderGeometry(rt, rb, h, n), mat, x, y, z);
}
export function beam(g, a, b, r, mat, segments = 5) {
  let av = new T.Vector3(...a),
    bv = new T.Vector3(...b),
    d = bv.clone().sub(av);
  let m = mesh(g, new T.CylinderGeometry(r, r, d.length(), segments), mat);
  m.position.copy(av).add(bv).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return m;
}
function face(g, verts, mat) {
  let geo = new T.BufferGeometry(),
    v = [];
  for (let i = 1; i < verts.length - 1; i++)
    v.push(...verts[0], ...verts[i], ...verts[i + 1]);
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const m = mesh(g, geo, mat);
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
function loft(g, rings, mat) {
  let r = rings.map(([z, w, bt, tp]) => [
    [-w + 0.08, bt, z],
    [w - 0.08, bt, z],
    [w, bt + 0.065, z],
    [w, tp - 0.065, z],
    [w - 0.075, tp, z],
    [-w + 0.075, tp, z],
    [-w, tp - 0.065, z],
    [-w, bt + 0.065, z],
  ]);
  for (let j = 0; j < r.length - 1; j++)
    for (let k = 0; k < 8; k++) {
      let n = (k + 1) % 8;
      face(g, [r[j][k], r[j][n], r[j + 1][n], r[j + 1][k]], mat);
    }
  face(g, [...r[0]].reverse(), mat);
  face(g, r[r.length - 1], mat);
}
export function carModel(spec) {
  const vehicle = new T.Group(),
    body = new T.Group();
  vehicle.add(body);
  const nova = spec.id === "nova",
    w = spec.width / 2,
    L = spec.length / 2;
  const paint = material(spec.color, 0.29, 0.28),
    dark = material("#20272a", 0.34, 0.35),
    rubber = material("#202223", 0.02, 0.92),
    black = material("#151a1a", 0.12, 0.55),
    glass = material("#253941", 0.15, 0.46),
    chrome = material("#b5bec0", 0.67, 0.23),
    rim = material("#657479", 0.58, 0.27),
    white = material("#d4e5dd", 0.1, 0.32),
    stripe = material("#272d2c", 0.28, 0.33),
    amber = material("#e7a531", 0.12, 0.34),
    ruby = material("#8c1716", 0.19, 0.35);
  glass.side = T.DoubleSide;
  paint.side = T.DoubleSide;
  stripe.side = T.DoubleSide;
  black.side = T.DoubleSide;
  const rings = [
    [-L + 0.045, w * 0.86, 0.37, 0.78],
    [-L + 0.24, w * 0.98, 0.32, 0.93],
    [-L * 0.58, w, 0.32, 1.0],
    [0.49, w, 0.32, 1.005],
    [L * 0.74, w * 0.99, 0.32, 0.94],
    [L - 0.16, w * 0.96, 0.34, 0.86],
    [L - 0.02, w * 0.87, 0.39, 0.81],
  ];
  loft(body, rings, paint);
  // Trim, bumper intakes, grille slats and individual headlamps.
  box(body, spec.width * 0.91, 0.1, 0.26, 0, 0.325, L - 0.1, black);
  box(body, spec.width * 0.93, 0.105, 0.26, 0, 0.32, -L + 0.11, black);
  box(body, 1.12, 0.19, 0.07, 0, 0.48, L - 0.018, black);
  box(body, 0.75, 0.17, 0.074, 0, 0.735, L + 0.005, black);
  for (let k = 0; k < 3; k++) {
    box(body, 0.71, 0.014, 0.018, 0, 0.678 + k * 0.046, L + 0.049, dark);
    box(body, 0.99, 0.013, 0.02, 0, 0.428 + k * 0.055, L + 0.026, rim);
  }
  const lamps = new T.MeshStandardMaterial({
    color: "#f4fff2",
    emissive: "#dfefcc",
    emissiveIntensity: 0.7,
    roughness: 0.15,
  });
  for (let side of [-1, 1]) {
    box(body, 0.43, 0.19, 0.069, side * 0.594, 0.737, L - 0.01, dark);
    box(body, 0.32, 0.096, 0.056, side * 0.697, 0.477, L - 0.035, black);
    if (nova) {
      for (let j = 0; j < 2; j++) {
        let lamp = cyl(
          body,
          0.085,
          0.085,
          0.044,
          14,
          side * (0.495 + j * 0.185),
          0.742,
          L + 0.046,
          lamps,
        );
        lamp.rotation.x = Math.PI / 2;
      }
    } else {
      for (let j = 0; j < 2; j++)
        box(
          body,
          0.148,
          0.088,
          0.019,
          side * (0.504 + j * 0.176),
          0.754,
          L + 0.035,
          lamps,
        );
      box(body, 0.033, 0.084, 0.022, side * 0.786, 0.746, L + 0.029, amber);
    }
    box(body, 0.135, 0.058, 0.024, side * 0.667, 0.476, L + 0.001, amber);
    box(body, 0.085, 0.104, spec.length * 0.51, side * w, 0.367, 0, black);
    box(body, 0.036, 0.073, 1.18, side * (w + 0.011), 0.78, -0.04, stripe);
    box(body, 0.042, 0.046, 0.189, side * (w + 0.027), 0.918, -0.4, dark);
    box(body, 0.46, 0.205, 0.042, side * 0.566, 0.735, -L + 0.015, black);
    box(body, 0.389, 0.104, 0.026, side * 0.57, 0.748, -L - 0.011, ruby);
    box(body, 0.09, 0.056, 0.032, side * 0.438, 0.73, -L - 0.024, white);
    for (let j = 0; j < 3; j++)
      box(
        body,
        0.025,
        0.062,
        0.05,
        side * (w + 0.009),
        0.77,
        L * 0.46 + j * 0.079,
        dark,
      );
  }
  box(body, 0.46, 0.13, 0.025, 0, 0.677, -L - 0.002, chrome);
  box(body, 0.32, 0.035, 0.016, 0, 0.68, -L - 0.02, black);
  const cb = nova ? -L * 0.78 : -L * 0.65,
    cf = nova ? 0.68 : 0.66,
    rt = nova ? 1.51 : 1.405,
    rf = nova ? 0.33 : 0.084,
    rb = nova ? -L * 0.64 : -0.85,
    bw = w * 0.91,
    rw = w * 0.74;
  // Upright cabin with bevelled roof, dark glazing and real A/B/C pillars.
  const bfl = [-bw, 1.005, cf],
    bfr = [bw, 1.005, cf],
    bbl = [-bw, 1.002, cb],
    bbr = [bw, 1.002, cb];
  const tfl = [-rw, rt, rf],
    tfr = [rw, rt, rf],
    tbl = [-rw, rt, rb],
    tbr = [rw, rt, rb];
  face(body, [bfl, bfr, tfr, tfl], glass);
  face(body, [bbr, bbl, tbl, tbr], glass);
  face(body, [bfr, bbr, tbr, tfr], glass);
  face(body, [bbl, bfl, tfl, tbl], glass);
  face(body, [tfl, tfr, tbr, tbl], paint);
  for (let side of [-1, 1]) {
    beam(body, [side * bw, 1.005, cf], [side * rw, rt, rf], 0.048, paint);
    beam(
      body,
      [side * bw, 1.002, cb],
      [side * rw, rt, rb],
      nova ? 0.066 : 0.077,
      paint,
    );
    beam(body, [side * bw, 1.015, cb], [side * bw, 1.015, cf], 0.022, chrome);
    beam(
      body,
      [side * rw, rt + 0.005, rb],
      [side * rw, rt + 0.005, rf],
      0.034,
      paint,
    );
    beam(
      body,
      [side * bw, 1.01, nova ? -0.56 : -0.45],
      [side * rw, rt - 0.012, nova ? -0.61 : -0.53],
      0.035,
      black,
    );
    beam(
      body,
      [side * (w - 0.05), 1.03, cf - 0.13],
      [side * (w + 0.094), 1.09, cf - 0.077],
      0.035,
      black,
    );
    box(
      body,
      0.189,
      0.116,
      0.238,
      side * (w + 0.112),
      1.101,
      cf - 0.087,
      paint,
    );
    box(body, 0.155, 0.08, 0.011, side * (w + 0.112), 1.104, cf - 0.21, chrome);
  }
  const rearUV = (u, t) => [
    (bw + (rw - bw) * t) * u,
    1.008 + (rt - 1.002) * t + 0.006,
    cb + (rb - cb) * t - 0.009,
  ];
  for (let j = 1; j < 6; j++)
    beam(
      body,
      rearUV(-0.89, j / 7),
      rearUV(0.89, j / 7),
      0.0055,
      material("#405053", 0.15, 0.65),
      4,
    );
  beam(body, tfl, tfr, 0.025, black);
  beam(body, tbl, tbr, 0.024, black);
  const glint = material("#536a70", 0.35, 0.26);
  glint.side = T.DoubleSide;
  const wind = (u, t) => [
    (bw + (rw - bw) * t) * u,
    1.007 + (rt - 1.007) * t + 0.004,
    cf + (rf - cf) * t + 0.006,
  ];
  face(
    body,
    [
      wind(-0.91, 0.16),
      wind(-0.67, 0.16),
      wind(-0.27, 0.92),
      wind(-0.51, 0.92),
    ],
    glint,
  );
  beam(body, wind(-0.73, 0.09), wind(-0.07, 0.19), 0.014, black);
  beam(body, wind(0.13, 0.09), wind(0.71, 0.2), 0.014, black);
  function band(x1, x2, z1, y1, z2, y2, mat = stripe) {
    mat.side = T.DoubleSide;
    face(
      body,
      [
        [x1, y1 + 0.008, z1],
        [x2, y1 + 0.008, z1],
        [x2, y2 + 0.008, z2],
        [x1, y2 + 0.008, z2],
      ],
      mat,
    );
  }
  if (!nova) {
    for (let s of [-1, 1]) {
      let cx = s * 0.2;
      for (let j = 0; j < rings.length - 1; j++) {
        let a = rings[j],
          b = rings[j + 1];
        if (a[0] >= 0.48 || b[0] <= cb + 0.13)
          band(cx - 0.124, cx + 0.124, a[0], a[3], b[0], b[3]);
      }
      band(cx - 0.124, cx + 0.124, rb, rt, rf, rt);
    }
  } else {
    for (let j = 3; j < rings.length - 1; j++) {
      let a = rings[j],
        b = rings[j + 1];
      band(-0.66, 0.66, a[0], a[3], b[0], b[3], black);
      band(0.32, 0.383, a[0], a[3] + 0.012, b[0], b[3] + 0.012, paint);
    }
  }
  // Rear aero, exhaust tips, and wheel assemblies with seven split spokes.
  let wz = nova ? cb - 0.075 : -L + 0.23,
    wy = nova ? rt - 0.01 : 1.21;
  for (let s of [-1, 1])
    box(body, 0.072, 0.256, 0.155, s * 0.55, wy - 0.105, wz, black);
  let wing = box(
    body,
    spec.width * 0.99,
    0.069,
    nova ? 0.205 : 0.28,
    0,
    wy + 0.036,
    wz,
    black,
  );
  wing.rotation.x = 0.095;
  for (let s of [-1, 1])
    box(body, 0.035, 0.134, 0.29, s * w * 0.97, wy + 0.047, wz, dark);
  for (let j = 0; j < 2; j++) {
    let pipe = cyl(
      body,
      0.058,
      0.058,
      0.18,
      12,
      -0.59 + j * 0.14,
      0.31,
      -L + 0.035,
      chrome,
    );
    pipe.rotation.x = Math.PI / 2;
    let opening = cyl(
      body,
      0.043,
      0.043,
      0.012,
      12,
      -0.59 + j * 0.14,
      0.31,
      -L - 0.065,
      black,
    );
    opening.rotation.x = Math.PI / 2;
  }
  mergeStatic(body);
  const wheels = [];
  for (let front of [false, true])
    for (let side of [-1, 1]) {
      let parent = new T.Group(),
        wh = new T.Group();
      vehicle.add(parent);
      parent.add(wh);
      let zr = ((front ? 1 : -1) * spec.wheelbase) / 2;
      parent.position.set(side * (w - 0.054), 0.365, zr);
      let tire = cyl(wh, 0.364, 0.364, 0.212, 24, 0, 0, 0, rubber);
      tire.rotation.z = Math.PI / 2;
      let lip = cyl(wh, 0.259, 0.265, 0.047, 24, side * 0.105, 0, 0, chrome);
      lip.rotation.z = Math.PI / 2;
      let disk = cyl(wh, 0.224, 0.224, 0.014, 20, side * 0.134, 0, 0, black);
      disk.rotation.z = Math.PI / 2;
      for (let i = 0; i < 7; i++) {
        let ang = (i * 2 * Math.PI) / 7;
        let spoke = box(
          wh,
          0.03,
          0.19,
          0.042,
          side * 0.149,
          Math.cos(ang) * 0.127,
          Math.sin(ang) * 0.127,
          rim,
        );
        spoke.rotation.x = ang + 0.16;
      }
      let hub = cyl(wh, 0.077, 0.077, 0.028, 12, side * 0.164, 0, 0, chrome);
      hub.rotation.z = Math.PI / 2;
      mergeStatic(wh);
      wheels.push({ parent, wh, front });
    }
  return { vehicle, body, wheels };
}
