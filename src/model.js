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

function clearcoatMat(color) {
  const key = "cc|" + color;
  if (!materialCache.has(key)) {
    materialCache.set(
      key,
      new T.MeshPhysicalMaterial({
        color,
        metalness: 0.26,
        roughness: 0.24,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
        side: T.DoubleSide,
      }),
    );
  }
  return materialCache.get(key);
}

function emissiveMat(color, emissive, intensity = 0.85, rough = 0.18) {
  const key = "em|" + color + "|" + emissive + "|" + intensity + "|" + rough;
  if (!materialCache.has(key))
    materialCache.set(
      key,
      new T.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: intensity,
        roughness: rough,
      }),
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

function face(g, verts, mat) {
  let geo = new T.BufferGeometry(),
    v = [];
  for (let i = 1; i < verts.length - 1; i++)
    v.push(...verts[0], ...verts[i], ...verts[i + 1]);
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return mesh(g, geo, mat);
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

// Contoured 12-vertex automotive body loft with flared rocker, beltline shoulder & subtle hood crown.
function loft(g, rings, mat, crown = 0.022) {
  const r = rings.map(([z, w, bt, tp]) => {
    const midY = bt + (tp - bt) * 0.56;
    const ch = Math.min(0.085, (tp - bt) * 0.18);
    const inW = Math.min(0.09, w * 0.09);
    const rW = Math.min(0.055, w * 0.06);
    return [
      [-w + inW, bt, z],
      [w - inW, bt, z],
      [w, bt + ch, z],
      [w + 0.012, midY, z],
      [w - 0.012, tp - ch * 0.9, z],
      [w - rW * 1.4, tp, z],
      [0, tp + crown, z],
      [-w + rW * 1.4, tp, z],
      [-w + 0.012, tp - ch * 0.9, z],
      [-w - 0.012, midY, z],
      [-w, bt + ch, z],
    ];
  });
  const pts = r[0].length;
  for (let j = 0; j < r.length - 1; j++) {
    for (let k = 0; k < pts; k++) {
      let n = (k + 1) % pts;
      face(g, [r[j][k], r[j][n], r[j + 1][n], r[j + 1][k]], mat);
    }
  }
  face(g, [...r[0]].reverse(), mat);
  face(g, r[r.length - 1], mat);
}

function fenderArch(g, x, y, z, r, tube = 0.048, mat) {
  const arch = mesh(
    g,
    new T.TorusGeometry(r, tube, 7, 14, Math.PI * 0.94),
    mat,
    x,
    y,
    z,
  );
  arch.rotation.y = Math.PI / 2;
  arch.rotation.z = 0.09;
  return arch;
}

function addWheelWellFlares(body, spec, m, frontR, rearR, baseY = 0.34) {
  const w = spec.width / 2;
  const fz = spec.wheelbase * 0.5;
  const rz = -spec.wheelbase * 0.5;
  const archMat =
    spec.model === "gt" || spec.model === "hyper" || spec.model === "togg_t10f"
      ? m.paint
      : m.black;
  for (const s of [-1, 1]) {
    fenderArch(
      body,
      s * (w - 0.015),
      Math.max(baseY, (frontR || spec.wheelR || 0.36) + 0.02),
      fz,
      (frontR || spec.wheelR || 0.36) + 0.085,
      0.045,
      archMat,
    );
    fenderArch(
      body,
      s * (w - 0.015),
      Math.max(baseY, (rearR || spec.wheelR || 0.36) + 0.02),
      rz,
      (rearR || spec.wheelR || 0.36) + 0.085,
      0.045,
      archMat,
    );
  }
}

function addHeadlampCluster(body, m, { x, y, z, w = 0.34, h = 0.11, round = false, double = false }) {
  for (const s of [-1, 1]) {
    // Dark recessed bezel + parabolic chrome reflector bowl
    bevelBox(body, w + 0.04, h + 0.035, 0.055, s * x, y, z - 0.015, m.dark, 0.02, 0.01);
    box(body, w, h, 0.024, s * x, y, z + 0.004, m.chrome);
    if (round) {
      const count = double ? 2 : 1;
      for (let j = 0; j < count; j++) {
        const ox = double ? s * (x + (j - 0.5) * (w * 0.48)) : s * x;
        const rad = double ? h * 0.42 : h * 0.48;
        const ring = mesh(body, new T.TorusGeometry(rad * 1.05, 0.014, 6, 14), m.chrome, ox, y, z + 0.014);
        ring.castShadow = false;
        const bulb = cyl(body, rad * 0.88, rad * 0.88, 0.026, 14, ox, y, z + 0.016, m.lamps);
        bulb.rotation.x = Math.PI / 2;
      }
    } else {
      // Twin projector optics + thin brow light guide inside housing
      const px = double ? [-w * 0.24, w * 0.22] : [0];
      for (const ox of px) {
        const lens = cyl(body, h * 0.34, h * 0.34, 0.025, 12, s * x + ox, y - h * 0.05, z + 0.016, m.lamps);
        lens.rotation.x = Math.PI / 2;
      }
      box(body, w * 0.88, Math.max(0.02, h * 0.22), 0.024, s * x, y + h * 0.28, z + 0.017, m.lamps);
    }
    // Outer glass lens casing
    box(body, w + 0.02, h + 0.015, 0.012, s * x, y, z + 0.027, m.glint);
  }
}

function addTaillampCluster(body, m, { x, y, z, w = 0.38, h = 0.11 }) {
  for (const s of [-1, 1]) {
    box(body, w + 0.035, h + 0.03, 0.035, s * x, y, z + 0.008, m.dark);
    box(body, w * 0.92, h * 0.72, 0.025, s * x, y + h * 0.1, z - 0.008, m.ruby);
    box(body, w * 0.4, h * 0.26, 0.022, s * (x - w * 0.2), y - h * 0.28, z - 0.01, m.white);
  }
}

function addCockpitInterior(body, m, { baseY = 0.98, cf = 0.6, cb = -0.6, width = 1.35, centerWheel = false }) {
  // Floor tub & dash console visible beneath translucent tinted windows
  const zMid = (cf + cb) * 0.45;
  box(body, width, 0.05, Math.max(0.5, cf - cb - 0.12), 0, baseY - 0.18, zMid, m.dark);
  box(body, width * 0.92, 0.16, 0.28, 0, baseY - 0.02, cf - 0.22, m.dark);
  const swX = centerWheel ? 0 : -width * 0.26;
  const sw = cyl(body, 0.135, 0.135, 0.025, 14, swX, baseY + 0.09, cf - 0.36, m.black);
  sw.rotation.x = Math.PI / 3;
  const seatXs = centerWheel ? [0] : [-width * 0.27, width * 0.27];
  for (const sx of seatXs) {
    box(body, 0.36, 0.32, 0.1, sx, baseY + 0.08, cb + 0.36, m.seat);
    box(body, 0.22, 0.13, 0.08, sx, baseY + 0.29, cb + 0.34, m.seat);
  }
}

function addAutoTrim(body, spec, m, { baseY = 0.88, L = spec.length / 2, w = spec.width / 2, frontZ = L, rearZ = -L, rearY = 0.52 } = {}) {
  // License plates front & rear + chrome/black door handles + fuel cap
  box(body, 0.44, 0.11, 0.018, 0, 0.43, frontZ + 0.012, m.dark);
  box(body, 0.4, 0.085, 0.02, 0, 0.43, frontZ + 0.016, m.white);
  box(body, 0.44, 0.11, 0.018, 0, rearY, rearZ - 0.012, m.dark);
  box(body, 0.4, 0.085, 0.02, 0, rearY, rearZ - 0.016, m.white);
  for (const s of [-1, 1]) {
    box(body, 0.032, 0.028, 0.15, s * (w + 0.008), baseY - 0.09, 0.08, m.chrome);
    box(body, 0.032, 0.028, 0.15, s * (w + 0.008), baseY - 0.09, -0.58, m.chrome);
  }
  // Fuel filler lid on passenger rear quarter
  box(body, 0.018, 0.11, 0.13, w + 0.002, baseY - 0.1, -L * 0.62, m.dark);
}

function makePalette(spec) {
  const lightLvl = spec.lights ?? 1;
  const paint = clearcoatMat(spec.color || "#d89c3a"),
    dark = material("#20272a", 0.38, 0.36),
    rubber = material("#191d1e", 0.02, 0.92),
    black = material("#141919", 0.15, 0.54),
    chrome = material("#d5dddf", 0.88, 0.14),
    rim = material("#7b8b90", 0.68, 0.22),
    white = material("#e7ece8", 0.1, 0.35),
    stripe = material("#262d2c", 0.3, 0.34),
    amber =
      lightLvl === 0
        ? material("#8a6125", 0.1, 0.52)
        : emissiveMat("#f3af34", "#cc7a10", 0.52, 0.24),
    ruby =
      lightLvl === 0
        ? material("#4c2321", 0.1, 0.56)
        : emissiveMat("#b81f1e", "#8f1212", 0.68, 0.22),
    lamps =
      lightLvl === 0
        ? material("#5b6361", 0.1, 0.52)
        : emissiveMat(
            lightLvl >= 3 ? "#f6ffff" : "#f7ffef",
            lightLvl >= 3 ? "#c8f0ff" : "#ffe9b8",
            lightLvl >= 3 ? 1.4 : lightLvl >= 2 ? 1.15 : 0.9,
            0.12,
          ),
    blueLight =
      lightLvl === 0
        ? material("#2d4e73", 0.1, 0.48)
        : emissiveMat("#2d8eff", "#1b6fe8", 1.15, 0.15),
    redLight =
      lightLvl === 0
        ? material("#6d2a2a", 0.1, 0.48)
        : emissiveMat("#ff3636", "#d91616", 1.15, 0.15),
    steel = material("#848f92", 0.72, 0.28),
    seat = material("#24292c", 0.06, 0.76);

  const glassKey = "aglass|trans";
  if (!materialCache.has(glassKey)) {
    materialCache.set(
      glassKey,
      new T.MeshPhysicalMaterial({
        color: "#16262d",
        metalness: 0.14,
        roughness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.68,
        side: T.DoubleSide,
      }),
    );
  }
  const glass = materialCache.get(glassKey);

  const glintKey = "glint|lens";
  if (!materialCache.has(glintKey)) {
    materialCache.set(
      glintKey,
      new T.MeshStandardMaterial({
        color: "#b7ced6",
        metalness: 0.45,
        roughness: 0.12,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
  }
  const glint = materialCache.get(glintKey);

  stripe.side = T.DoubleSide;
  black.side = T.DoubleSide;
  return {
    paint,
    dark,
    rubber,
    black,
    glass,
    chrome,
    rim,
    white,
    stripe,
    amber,
    ruby,
    lamps,
    blueLight,
    redLight,
    glint,
    steel,
    seat,
  };
}

function addWheel(
  vehicle,
  wheels,
  {
    x,
    y,
    z,
    radius = 0.36,
    width = 0.21,
    side = 1,
    steerDir = 0,
    spinScale = 1,
    spokes = 7,
    lugged = false,
    rimColor = null,
    caliperColor = null,
    m,
  },
) {
  let parent = new T.Group(),
    wh = new T.Group();
  vehicle.add(parent);
  parent.add(wh);
  parent.position.set(x, y, z);
  // Plump rounded tire profile: main tread barrel + slightly beveled inner/outer sidewall shoulders
  let tire = cyl(wh, radius * 0.96, radius * 0.96, width * 0.84, 26, 0, 0, 0, m.rubber);
  tire.rotation.z = Math.PI / 2;
  let tireMid = cyl(wh, radius, radius, width * 0.62, 26, 0, 0, 0, m.rubber);
  tireMid.rotation.z = Math.PI / 2;
  if (lugged) {
    for (let i = 0; i < 14; i++) {
      let a = (i * 2 * Math.PI) / 14;
      let lug = box(
        wh,
        width * 0.9,
        radius * 0.13,
        radius * 0.15,
        0,
        Math.cos(a) * radius * 0.99,
        Math.sin(a) * radius * 0.99,
        m.rubber,
      );
      lug.rotation.x = -a;
    }
  }
  const rRim = radius * 0.67;
  // Inner solid drum so wheel never renders hollow through spokes
  let innerDrum = cyl(
    wh,
    rRim * 0.96,
    rRim * 0.96,
    width * 0.65,
    20,
    side * (width * 0.12),
    0,
    0,
    m.black,
  );
  innerDrum.rotation.z = Math.PI / 2;
  // Stepped chrome/alloy outer barrel lip
  let lip = cyl(
    wh,
    rRim,
    rRim * 1.03,
    width * 0.2,
    22,
    side * (width * 0.42),
    0,
    0,
    rimColor || m.chrome,
  );
  lip.rotation.z = Math.PI / 2;
  // Ventilated steel brake rotor inside
  let disk = cyl(
    wh,
    rRim * 0.82,
    rRim * 0.82,
    0.018,
    20,
    side * (width * 0.36),
    0,
    0,
    caliperColor ? m.steel : m.dark,
  );
  disk.rotation.z = Math.PI / 2;
  // Sculpted Y / paired directional spokes
  const spokeMat = rimColor || m.rim;
  for (let i = 0; i < spokes; i++) {
    let ang = (i * 2 * Math.PI) / spokes;
    let spoke = box(
      wh,
      0.026,
      rRim * 0.72,
      rRim * 0.135,
      side * (width * 0.47),
      Math.cos(ang) * rRim * 0.48,
      Math.sin(ang) * rRim * 0.48,
      spokeMat,
    );
    spoke.rotation.x = ang + 0.16;
  }
  // Center hub cap + 5 lug bolts
  let hub = cyl(
    wh,
    rRim * 0.27,
    rRim * 0.3,
    0.032,
    14,
    side * (width * 0.51),
    0,
    0,
    m.chrome,
  );
  hub.rotation.z = Math.PI / 2;
  for (let b = 0; b < 5; b++) {
    let ba = (b * Math.PI * 2) / 5;
    box(
      wh,
      0.016,
      0.022,
      0.022,
      side * (width * 0.525),
      Math.cos(ba) * rRim * 0.17,
      Math.sin(ba) * rRim * 0.17,
      m.steel,
    );
  }
  mergeStatic(wh);
  if (caliperColor) {
    box(
      parent,
      0.038,
      rRim * 0.44,
      rRim * 0.34,
      side * (width * 0.41),
      rRim * 0.35,
      steerDir >= 0 ? -rRim * 0.22 : rRim * 0.22,
      material(caliperColor, 0.42, 0.24),
    );
  }
  wheels.push({
    parent,
    wh,
    front: steerDir > 0,
    steerDir,
    spinScale,
  });
}

function addStandardWheels(vehicle, wheels, spec, m, opts = {}) {
  const w = spec.width / 2;
  const r = opts.radius ?? spec.wheelR ?? 0.36;
  const width = opts.width ?? 0.215;
  const inset = opts.inset ?? 0.055;
  const tier = spec.tier ?? 2;
  const spokes = opts.spokes ?? (tier >= 4 ? 10 : tier === 3 ? 8 : tier === 1 ? 5 : 7);
  const caliperColor =
    opts.caliperColor ??
    (tier >= 4 ? "#d4fa45" : tier === 3 ? "#e03a2f" : null);
  const axles = opts.sixWheels
    ? [
        { z: spec.wheelbase * 0.5, steerDir: spec.rearSteer ? 0 : 1 },
        { z: -spec.wheelbase * 0.35, steerDir: 0 },
        { z: -spec.wheelbase * 0.63, steerDir: spec.rearSteer ? -1 : 0 },
      ]
    : [
        { z: spec.wheelbase * 0.5, steerDir: spec.rearSteer ? 0 : 1 },
        { z: -spec.wheelbase * 0.5, steerDir: spec.rearSteer ? -1 : 0 },
      ];
  const customRim = spec.rimHex ? material(spec.rimHex, 0.68, 0.2) : null;
  for (const ax of axles) {
    for (const side of [-1, 1]) {
      addWheel(vehicle, wheels, {
        x: side * (w - inset),
        y: r,
        z: ax.z,
        radius: r,
        width,
        side,
        steerDir: ax.steerDir,
        spinScale: (spec.wheelR || r) / r,
        spokes,
        lugged: opts.lugged || false,
        rimColor: opts.rimColor || customRim || (tier === 1 ? m.rim : null),
        caliperColor,
        m,
      });
    }
  }
}

function addCabin(
  body,
  m,
  { cf, cb, rf, rb, bw, rw, baseY = 1.0, roofY = 1.44, roofMat, pillarR = 0.045, noInterior = false },
) {
  if (!noInterior) {
    addCockpitInterior(body, m, { baseY, cf, cb, width: bw * 1.65 });
  }
  const bfl = [-bw, baseY, cf],
    bfr = [bw, baseY, cf],
    bbl = [-bw, baseY, cb],
    bbr = [bw, baseY, cb];
  const tfl = [-rw, roofY, rf],
    tfr = [rw, roofY, rf],
    tbl = [-rw, roofY, rb],
    tbr = [rw, roofY, rb];
  face(body, [bfl, bfr, tfr, tfl], m.glass);
  face(body, [bbr, bbl, tbl, tbr], m.glass);
  face(body, [bfr, bbr, tbr, tfr], m.glass);
  face(body, [bbl, bfl, tfl, tbl], m.glass);
  // Subtle crowned roof cap
  const rc = roofMat || m.paint;
  const rm = (rf + rb) * 0.5;
  face(body, [tfl, tfr, [0, roofY + 0.032, rf - 0.04]], rc);
  face(body, [tfl, [0, roofY + 0.032, rf - 0.04], [0, roofY + 0.032, rb + 0.04], tbl], rc);
  face(body, [tfr, tbr, [0, roofY + 0.032, rb + 0.04], [0, roofY + 0.032, rf - 0.04]], rc);
  face(body, [tbl, [0, roofY + 0.032, rb + 0.04], tbr], rc);
  // Roof shark-fin antenna
  box(body, 0.036, 0.058, 0.13, 0, roofY + 0.042, rb + Math.min(0.28, Math.abs(rf - rb) * 0.3), m.black);

  // Windshield wipers resting cleanly on cowl
  for (const wx of [-bw * 0.25, bw * 0.2]) {
    beam(body, [wx - 0.16, baseY + 0.015, cf + 0.015], [wx + 0.18, baseY + 0.06, cf - 0.05], 0.012, m.black);
  }

  for (let side of [-1, 1]) {
    beam(body, [side * bw, baseY, cf], [side * rw, roofY, rf], pillarR, m.paint);
    beam(body, [side * bw, baseY, cb], [side * rw, roofY, rb], pillarR * 1.25, m.paint);
    beam(body, [side * bw, baseY + 0.01, cb], [side * bw, baseY + 0.01, cf], 0.02, m.chrome);
    beam(body, [side * rw, roofY + 0.005, rb], [side * rw, roofY + 0.005, rf], 0.03, m.paint);
    const midB = (cf + cb) * 0.48;
    const midT = (rf + rb) * 0.48;
    beam(body, [side * bw, baseY + 0.005, midB], [side * rw, roofY - 0.01, midT], 0.032, m.black);
    // Side mirrors with housing, arm, indicator slit & glass reflection
    beam(body, [side * (bw + 0.01), baseY + 0.02, cf - 0.12], [side * (bw + 0.13), baseY + 0.08, cf - 0.08], 0.026, m.black);
    bevelBox(body, 0.155, 0.095, 0.18, side * (bw + 0.15), baseY + 0.09, cf - 0.09, m.paint, 0.03, 0.015);
    box(body, 0.12, 0.065, 0.012, side * (bw + 0.15), baseY + 0.09, cf - 0.184, m.chrome);
    // Keep rm referenced cleanly
    void rm;
  }
  beam(body, tfl, tfr, 0.024, m.black);
  beam(body, tbl, tbr, 0.024, m.black);
}

function buildOriginalCar(body, spec, m) {
  const nova = spec.model === "nova",
    w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.045, w * 0.86, 0.37, 0.78],
    [-L + 0.24, w * 0.98, 0.32, 0.93],
    [-L * 0.58, w, 0.32, 1.0],
    [0.49, w, 0.32, 1.005],
    [L * 0.74, w * 0.99, 0.32, 0.94],
    [L - 0.16, w * 0.96, 0.34, 0.86],
    [L - 0.02, w * 0.87, 0.39, 0.81],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.34);
  bevelBox(body, spec.width * 0.91, 0.11, 0.21, 0, 0.325, L - 0.11, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.93, 0.115, 0.23, 0, 0.32, -L + 0.11, m.black, 0.03, 0.015);
  box(body, 1.12, 0.19, 0.07, 0, 0.48, L - 0.012, m.black);
  bevelBox(body, 0.78, 0.17, 0.068, 0, 0.735, L + 0.008, m.black, 0.025, 0.012);
  for (let k = 0; k < 3; k++) {
    box(body, 0.71, 0.014, 0.018, 0, 0.678 + k * 0.046, L + 0.049, m.chrome);
    box(body, 0.99, 0.013, 0.02, 0, 0.428 + k * 0.055, L + 0.026, m.rim);
  }
  addHeadlampCluster(body, m, {
    x: 0.59,
    y: 0.745,
    z: L + 0.005,
    w: 0.38,
    h: 0.12,
    round: nova,
    double: true,
  });
  addTaillampCluster(body, m, { x: 0.57, y: 0.74, z: -L - 0.004, w: 0.42, h: 0.12 });
  for (let side of [-1, 1]) {
    box(body, 0.32, 0.096, 0.056, side * 0.697, 0.477, L - 0.032, m.black);
    box(body, 0.135, 0.052, 0.024, side * 0.667, 0.476, L + 0.002, m.amber);
    box(body, 0.085, 0.104, spec.length * 0.51, side * w, 0.367, 0, m.black);
    box(body, 0.036, 0.068, 1.18, side * (w + 0.012), 0.78, -0.04, m.stripe);
  }
  addAutoTrim(body, spec, m, { baseY: 1.0, L, w, rearY: 0.68 });
  const cb = nova ? -L * 0.78 : -L * 0.65,
    cf = nova ? 0.68 : 0.66,
    rt = nova ? 1.51 : 1.405,
    rf = nova ? 0.33 : 0.084,
    rb = nova ? -L * 0.64 : -0.85,
    bw = w * 0.91,
    rw = w * 0.74;
  addCabin(body, m, { cf, cb, rf, rb, bw, rw, baseY: 1.005, roofY: rt, pillarR: 0.048 });
  function band(x1, x2, z1, y1, z2, y2, mat = m.stripe) {
    face(
      body,
      [
        [x1, y1 + 0.025, z1],
        [x2, y1 + 0.025, z1],
        [x2, y2 + 0.025, z2],
        [x1, y2 + 0.025, z2],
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
      band(cx - 0.124, cx + 0.124, rb, rt + 0.015, rf, rt + 0.015);
    }
  } else {
    for (let j = 3; j < rings.length - 1; j++) {
      let a = rings[j],
        b = rings[j + 1];
      band(-0.62, 0.62, a[0], a[3], b[0], b[3], m.black);
      band(0.32, 0.383, a[0], a[3] + 0.01, b[0], b[3] + 0.01, m.paint);
    }
  }
  let wz = nova ? cb - 0.075 : -L + 0.23,
    wy = nova ? rt - 0.01 : 1.21;
  for (let s of [-1, 1])
    box(body, 0.072, 0.256, 0.155, s * 0.55, wy - 0.105, wz, m.black);
  let wing = bevelBox(
    body,
    spec.width * 0.99,
    0.068,
    nova ? 0.205 : 0.28,
    0,
    wy + 0.036,
    wz,
    m.black,
    0.02,
    0.012,
  );
  wing.rotation.x = 0.095;
  for (let s of [-1, 1])
    box(body, 0.035, 0.134, 0.29, s * w * 0.97, wy + 0.047, wz, m.dark);
  for (let j = 0; j < 2; j++) {
    let pipe = cyl(body, 0.058, 0.058, 0.18, 12, -0.59 + j * 0.14, 0.31, -L + 0.035, m.chrome);
    pipe.rotation.x = Math.PI / 2;
  }
}

function buildToggT10X(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.06, w * 0.88, 0.44, 1.02],
    [-L + 0.28, w * 0.98, 0.38, 1.12],
    [-L * 0.55, w, 0.38, 1.15],
    [0.58, w, 0.38, 1.15],
    [L * 0.72, w * 0.99, 0.38, 1.07],
    [L - 0.16, w * 0.95, 0.41, 0.98],
    [L - 0.02, w * 0.86, 0.46, 0.92],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.42);
  bevelBox(body, spec.width * 0.92, 0.13, 0.22, 0, 0.38, L - 0.08, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.93, 0.14, 0.22, 0, 0.39, -L + 0.09, m.black, 0.03, 0.015);
  bevelBox(body, 0.96, 0.08, 0.06, 0, 0.37, L + 0.015, m.steel, 0.02, 0.01);
  bevelBox(body, 1.02, 0.09, 0.06, 0, 0.38, -L - 0.015, m.steel, 0.02, 0.01);
  // Signature TOGG illuminated tulip grille
  bevelBox(body, 0.96, 0.24, 0.06, 0, 0.76, L + 0.006, m.black, 0.03, 0.012);
  for (let i = -3; i <= 3; i++) {
    box(body, 0.026, 0.19, 0.024, i * 0.115, 0.76, L + 0.04, m.chrome);
  }
  box(body, 0.12, 0.1, 0.025, 0, 0.76, L + 0.045, m.lamps);
  addHeadlampCluster(body, m, { x: 0.66, y: 0.81, z: L - 0.01, w: 0.4, h: 0.1 });
  // Boomerang vertical DRL blades in lower bumper intakes
  for (let side of [-1, 1]) {
    box(body, 0.18, 0.18, 0.04, side * 0.77, 0.56, L - 0.02, m.dark);
    box(body, 0.12, 0.14, 0.025, side * 0.78, 0.56, L + 0.002, m.lamps);
    box(body, 0.07, 0.12, spec.length * 0.52, side * w, 0.4, 0, m.black);
  }
  // Full-width sculpted rear blade taillight bar
  box(body, spec.width * 0.88, 0.09, 0.04, 0, 0.98, -L - 0.005, m.dark);
  box(body, spec.width * 0.84, 0.052, 0.03, 0, 0.98, -L - 0.02, m.ruby);
  addAutoTrim(body, spec, m, { baseY: 1.14, L, w, rearY: 0.72 });
  addCabin(body, m, {
    cf: 0.74,
    cb: -L * 0.8,
    rf: 0.3,
    rb: -L * 0.7,
    bw: w * 0.92,
    rw: w * 0.78,
    baseY: 1.14,
    roofY: 1.66,
    roofMat: m.black,
    pillarR: 0.052,
  });
  for (let side of [-1, 1]) {
    beam(body, [side * w * 0.74, 1.71, -L * 0.66], [side * w * 0.74, 1.71, 0.22], 0.024, m.chrome);
  }
  bevelBox(body, spec.width * 0.74, 0.06, 0.22, 0, 1.65, -L * 0.74, m.paint, 0.02, 0.01);
}

function buildToggT10F(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.05, w * 0.86, 0.36, 0.88],
    [-L + 0.28, w * 0.97, 0.31, 0.99],
    [-L * 0.52, w, 0.31, 1.02],
    [0.56, w, 0.31, 1.02],
    [L * 0.72, w * 0.98, 0.31, 0.93],
    [L - 0.15, w * 0.94, 0.34, 0.83],
    [L - 0.02, w * 0.84, 0.39, 0.77],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.36);
  bevelBox(body, spec.width * 0.92, 0.09, 0.22, 0, 0.31, L - 0.08, m.black, 0.025, 0.012);
  bevelBox(body, spec.width * 0.93, 0.11, 0.24, 0, 0.32, -L + 0.09, m.black, 0.025, 0.012);
  bevelBox(body, 0.92, 0.17, 0.06, 0, 0.64, L + 0.005, m.black, 0.025, 0.012);
  for (let i = -3; i <= 3; i++) {
    box(body, 0.022, 0.13, 0.022, i * 0.11, 0.64, L + 0.036, m.chrome);
  }
  box(body, 0.1, 0.09, 0.024, 0, 0.64, L + 0.042, m.lamps);
  addHeadlampCluster(body, m, { x: 0.64, y: 0.7, z: L - 0.01, w: 0.36, h: 0.085 });
  for (let side of [-1, 1]) {
    box(body, 0.14, 0.19, 0.035, side * 0.77, 0.52, L - 0.015, m.dark);
    box(body, 0.075, 0.16, 0.022, side * 0.77, 0.52, L + 0.005, m.lamps);
    box(body, 0.06, 0.09, spec.length * 0.54, side * w, 0.34, 0, m.black);
  }
  box(body, spec.width * 0.86, 0.075, 0.04, 0, 0.89, -L - 0.005, m.dark);
  box(body, spec.width * 0.82, 0.048, 0.03, 0, 0.89, -L - 0.02, m.ruby);
  box(body, spec.width * 0.72, 0.045, 0.12, 0, 0.95, -L + 0.12, m.black);
  addAutoTrim(body, spec, m, { baseY: 1.01, L, w, rearY: 0.64 });
  addCabin(body, m, {
    cf: 0.72,
    cb: -L * 0.82,
    rf: 0.25,
    rb: -L * 0.45,
    bw: w * 0.9,
    rw: w * 0.74,
    baseY: 0.96,
    roofY: 1.44,
    roofMat: m.black,
    pillarR: 0.048,
  });
  // Sculpted fastback C-pillar body-color sail haunches sealing cabin to trunk shoulders
  for (const s of [-1, 1]) {
    face(
      body,
      [
        [s * w * 0.9, 0.96, -L * 0.82],
        [s * w * 0.9, 0.96, -L * 0.56],
        [s * w * 0.74, 1.44, -L * 0.45],
      ],
      m.paint,
    );
    face(
      body,
      [
        [s * w * 0.74, 1.44, -L * 0.45],
        [s * w * 0.9, 0.96, -L * 0.56],
        [s * w * 0.9, 0.96, -L * 0.82],
      ],
      m.paint,
    );
  }
}

function buildSupercar(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.04, w * 0.89, 0.3, 0.76],
    [-L + 0.3, w, 0.27, 0.88],
    [-0.5, w, 0.27, 0.91],
    [0.55, w, 0.27, 0.87],
    [L * 0.74, w * 0.97, 0.27, 0.77],
    [L - 0.14, w * 0.92, 0.28, 0.65],
    [L - 0.01, w * 0.82, 0.31, 0.58],
  ];
  loft(body, rings, m.paint, 0.018);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.34);
  bevelBox(body, spec.width * 0.98, 0.05, 0.34, 0, 0.25, L - 0.05, m.black, 0.02, 0.01);
  bevelBox(body, spec.width * 0.93, 0.12, 0.28, 0, 0.3, -L + 0.08, m.black, 0.025, 0.012);
  // Diffuser vertical aero strakes & hood aero extractor vent
  for (let d = -2; d <= 2; d++) {
    box(body, 0.03, 0.11, 0.22, d * 0.26, 0.28, -L + 0.02, m.dark);
  }
  box(body, 0.58, 0.03, 0.34, 0, 0.75, L * 0.58, m.dark);
  addHeadlampCluster(body, m, { x: 0.66, y: 0.64, z: L - 0.14, w: 0.32, h: 0.075, double: true });
  addTaillampCluster(body, m, { x: 0.58, y: 0.71, z: -L - 0.005, w: 0.44, h: 0.08 });
  for (let side of [-1, 1]) {
    box(body, 0.12, 0.06, spec.length * 0.56, side * (w + 0.02), 0.26, 0, m.black);
    // Side intake scoops with horizontal strakes
    box(body, 0.1, 0.36, 0.55, side * (w - 0.015), 0.66, -0.42, m.dark);
    box(body, 0.12, 0.03, 0.48, side * (w - 0.005), 0.66, -0.42, m.paint);
    for (let j = 0; j < 2; j++) {
      let ex = cyl(body, 0.055, 0.055, 0.16, 12, side * (0.28 + j * 0.15), 0.31, -L + 0.02, m.chrome);
      ex.rotation.x = Math.PI / 2;
    }
  }
  addCabin(body, m, {
    cf: 0.92,
    cb: -0.78,
    rf: 0.36,
    rb: -0.52,
    bw: w * 0.84,
    rw: w * 0.66,
    baseY: 0.88,
    roofY: 1.24,
    roofMat: m.black,
    pillarR: 0.042,
  });
  for (let k = 0; k < 4; k++) {
    box(body, 0.85, 0.025, 0.12, 0, 0.92 - k * 0.015, -0.92 - k * 0.2, m.dark);
  }
  for (let s of [-1, 1]) {
    box(body, 0.06, 0.32, 0.18, s * 0.52, 0.98, -L + 0.22, m.black);
    box(body, 0.04, 0.16, 0.34, s * w * 0.98, 1.15, -L + 0.2, m.paint);
  }
  let wing = bevelBox(body, spec.width * 1.02, 0.055, 0.3, 0, 1.14, -L + 0.2, m.black, 0.02, 0.01);
  wing.rotation.x = 0.11;
}

function buildRoadster(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.05, w * 0.86, 0.34, 0.82],
    [-L + 0.28, w * 0.98, 0.3, 0.93],
    [-0.55, w, 0.3, 0.96],
    [0.62, w, 0.3, 0.96],
    [L * 0.74, w * 0.97, 0.3, 0.88],
    [L - 0.14, w * 0.92, 0.32, 0.78],
    [L - 0.01, w * 0.82, 0.36, 0.72],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.34);
  bevelBox(body, 0.98, 0.16, 0.07, 0, 0.52, L + 0.005, m.black, 0.025, 0.01);
  addHeadlampCluster(body, m, { x: 0.62, y: 0.69, z: L - 0.01, w: 0.34, h: 0.1, round: true });
  addTaillampCluster(body, m, { x: 0.55, y: 0.74, z: -L - 0.005, w: 0.42, h: 0.09 });
  for (let side of [-1, 1]) {
    let pipe = cyl(body, 0.052, 0.052, 0.16, 12, side * 0.52, 0.32, -L + 0.02, m.chrome);
    pipe.rotation.x = Math.PI / 2;
  }
  addCockpitInterior(body, m, { baseY: 0.88, cf: 0.48, cb: -0.65, width: spec.width * 0.72 });
  for (let side of [-1, 1]) {
    beam(body, [side * 0.52, 0.95, -0.58], [side * 0.44, 1.28, -0.58], 0.032, m.chrome);
    beam(body, [side * 0.24, 0.95, -0.58], [side * 0.32, 1.28, -0.58], 0.032, m.chrome);
    beam(body, [side * 0.32, 1.28, -0.58], [side * 0.44, 1.28, -0.58], 0.032, m.chrome);
    // Door mirrors
    bevelBox(body, 0.14, 0.085, 0.16, side * (w * 0.88 + 0.12), 1.04, 0.42, m.paint, 0.025, 0.012);
    box(body, 0.11, 0.06, 0.01, side * (w * 0.88 + 0.12), 1.04, 0.34, m.chrome);
  }
  const bw = w * 0.86,
    rw = w * 0.78;
  face(body, [[-bw, 0.96, 0.55], [bw, 0.96, 0.55], [rw, 1.32, 0.18], [-rw, 1.32, 0.18]], m.glass);
  beam(body, [-bw, 0.96, 0.55], [-rw, 1.32, 0.18], 0.035, m.chrome);
  beam(body, [bw, 0.96, 0.55], [rw, 1.32, 0.18], 0.035, m.chrome);
  beam(body, [-rw, 1.32, 0.18], [rw, 1.32, 0.18], 0.028, m.chrome);
}

function buildMuscle(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.04, w * 0.92, 0.36, 0.9],
    [-L + 0.25, w * 0.99, 0.32, 1.0],
    [-L * 0.54, w, 0.32, 1.04],
    [0.54, w, 0.32, 1.04],
    [L * 0.76, w * 0.99, 0.32, 1.0],
    [L - 0.12, w * 0.96, 0.34, 0.94],
    [L - 0.01, w * 0.92, 0.38, 0.9],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.36);
  bevelBox(body, spec.width * 0.97, 0.12, 0.14, 0, 0.38, L + 0.02, m.chrome, 0.025, 0.015);
  bevelBox(body, spec.width * 0.97, 0.12, 0.14, 0, 0.38, -L - 0.02, m.chrome, 0.025, 0.015);
  box(body, spec.width * 0.86, 0.24, 0.07, 0, 0.72, L - 0.01, m.black);
  addHeadlampCluster(body, m, { x: 0.63, y: 0.72, z: L + 0.01, w: 0.38, h: 0.11, round: true, double: true });
  addTaillampCluster(body, m, { x: 0.56, y: 0.73, z: -L - 0.01, w: 0.42, h: 0.11 });
  for (let side of [-1, 1]) {
    let pipe = cyl(body, 0.06, 0.06, 0.16, 12, side * 0.56, 0.32, -L + 0.02, m.chrome);
    pipe.rotation.x = Math.PI / 2;
  }
  // Supercharger hood blower + triple intake butterflies
  bevelBox(body, 0.42, 0.16, 0.58, 0, 1.08, 1.24, m.chrome, 0.03, 0.015);
  box(body, 0.38, 0.12, 0.1, 0, 1.12, 1.54, m.ruby);
  for (let b = -1; b <= 1; b++) {
    cyl(body, 0.045, 0.045, 0.04, 10, b * 0.11, 1.12, 1.58, m.chrome).rotation.x = Math.PI / 2;
  }
  for (let s of [-1, 1]) {
    box(body, 0.16, 0.015, 1.28, s * 0.19, 1.028, 1.48, m.white);
    box(body, 0.16, 0.015, 0.72, s * 0.19, 1.01, -L + 0.46, m.white);
  }
  addAutoTrim(body, spec, m, { baseY: 1.03, L, w, rearY: 0.65 });
  addCabin(body, m, {
    cf: 0.58,
    cb: -L * 0.66,
    rf: 0.05,
    rb: -0.95,
    bw: w * 0.9,
    rw: w * 0.76,
    baseY: 1.03,
    roofY: 1.44,
    roofMat: m.paint,
    pillarR: 0.055,
  });
  let duck = bevelBox(body, spec.width * 0.9, 0.13, 0.16, 0, 0.99, -L + 0.12, m.black, 0.02, 0.01);
  duck.rotation.x = -0.3;
}

function buildSedanService(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2,
    isPolice = spec.model === "police",
    isTaxi = spec.model === "taxi",
    isLimo = spec.model === "limo";
  const bodyColor = isPolice ? m.black : m.paint;
  const rings = [
    [-L + 0.05, w * 0.88, 0.35, 0.85],
    [-L + 0.25, w * 0.98, 0.32, 0.96],
    [-L * 0.55, w, 0.32, 0.98],
    [0.58, w, 0.32, 0.99],
    [L * 0.76, w * 0.98, 0.32, 0.93],
    [L - 0.16, w * 0.95, 0.34, 0.86],
    [L - 0.02, w * 0.86, 0.38, 0.8],
  ];
  loft(body, rings, bodyColor);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.35);
  if (isPolice) {
    box(body, spec.width + 0.03, 0.52, spec.length * 0.42, 0, 0.69, 0, m.white);
    bevelBox(body, 0.92, 0.34, 0.12, 0, 0.58, L + 0.08, m.black, 0.02, 0.01);
    for (let s of [-1, 1]) {
      box(body, 0.08, 0.42, 0.16, s * 0.34, 0.62, L + 0.08, m.black);
      // Spotlight pods at A-pillar base
      cyl(body, 0.065, 0.065, 0.07, 12, s * (w - 0.02), 1.07, 0.76, m.chrome).rotation.x = Math.PI / 2;
      cyl(body, 0.052, 0.052, 0.02, 12, s * (w - 0.02), 1.07, 0.8, m.lamps).rotation.x = Math.PI / 2;
    }
  }
  if (isTaxi) {
    for (let side of [-1, 1]) {
      for (let k = 0; k < 10; k++) {
        box(body, 0.025, 0.09, 0.11, side * (w + 0.014), 0.74, -0.55 + k * 0.13, k % 2 ? m.white : m.black);
      }
    }
  }
  bevelBox(body, spec.width * 0.93, 0.12, 0.22, 0, 0.33, L - 0.09, m.black, 0.025, 0.012);
  bevelBox(body, spec.width * 0.93, 0.12, 0.22, 0, 0.33, -L + 0.09, m.black, 0.025, 0.012);
  bevelBox(body, 0.84, 0.18, 0.06, 0, 0.68, L + 0.006, isLimo ? m.chrome : m.black, 0.02, 0.01);
  addHeadlampCluster(body, m, { x: 0.62, y: 0.71, z: L - 0.01, w: 0.34, h: 0.12 });
  addTaillampCluster(body, m, { x: 0.56, y: 0.72, z: -L - 0.008, w: 0.38, h: 0.11 });
  addAutoTrim(body, spec, m, { baseY: 0.99, L, w, rearY: 0.62 });
  const cb = isLimo ? -L * 0.72 : -L * 0.66,
    cf = isLimo ? 1.15 : 0.72,
    rf = isLimo ? 0.72 : 0.2,
    rb = isLimo ? -L * 0.58 : -0.95;
  addCabin(body, m, {
    cf,
    cb,
    rf,
    rb,
    bw: w * 0.91,
    rw: w * 0.77,
    baseY: 0.99,
    roofY: 1.47,
    roofMat: isPolice ? m.white : bodyColor,
    pillarR: 0.048,
  });
  if (isLimo) {
    for (let side of [-1, 1]) {
      beam(body, [side * w * 0.91, 0.99, -0.45], [side * w * 0.77, 1.46, -0.45], 0.055, bodyColor);
      beam(body, [side * w * 0.91, 0.99, 0.45], [side * w * 0.77, 1.46, 0.45], 0.055, bodyColor);
    }
    box(body, 0.04, 0.07, 0.04, 0, 0.96, L - 0.14, m.chrome);
  }
  if (isTaxi) {
    bevelBox(body, 0.52, 0.16, 0.24, 0, 1.56, -0.22, m.amber, 0.03, 0.015);
    box(body, 0.34, 0.09, 0.25, 0, 1.56, -0.22, m.black);
  }
  if (isPolice) {
    bevelBox(body, 1.08, 0.12, 0.24, 0, 1.55, -0.25, m.black, 0.025, 0.01);
    box(body, 0.42, 0.13, 0.2, -0.28, 1.56, -0.25, m.redLight);
    box(body, 0.42, 0.13, 0.2, 0.28, 1.56, -0.25, m.blueLight);
    for (let s of [-1, 1])
      beam(body, [s * 0.5, 0.96, -L + 0.3], [s * 0.5, 1.68, -L + 0.25], 0.012, m.black);
  }
}

function buildForklift(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.92, 0.46, spec.length * 0.62, 0, 0.42, -0.32, m.paint, 0.06, 0.025);
  bevelBox(body, spec.width * 0.94, 0.58, 0.56, 0, 0.54, -L + 0.28, m.dark, 0.08, 0.03);
  for (let i = -2; i <= 2; i++) {
    box(body, 0.14, 0.12, 0.03, i * 0.22, 0.46, -L - 0.01, i % 2 ? m.amber : m.black);
  }
  // Operator cab, seat, control levers & steering
  box(body, spec.width * 0.84, 0.18, 0.85, 0, 0.68, -0.1, m.black);
  box(body, 0.46, 0.42, 0.12, 0, 1.02, -0.45, m.seat);
  box(body, 0.46, 0.12, 0.42, 0, 0.83, -0.25, m.seat);
  beam(body, [0, 0.72, 0.22], [0, 1.18, 0.05], 0.032, m.black);
  cyl(body, 0.15, 0.15, 0.03, 14, 0, 1.19, 0.04, m.black).rotation.x = Math.PI / 3;
  // Hydraulic control levers
  for (let l = 0; l < 2; l++) {
    beam(body, [0.18 + l * 0.06, 0.92, 0.16], [0.18 + l * 0.06, 1.12, 0.12], 0.012, m.chrome);
    cyl(body, 0.022, 0.022, 0.035, 8, 0.18 + l * 0.06, 1.13, 0.12, m.black);
  }
  const cw = w * 0.78;
  for (let side of [-1, 1]) {
    beam(body, [side * cw, 0.65, 0.32], [side * cw, 1.92, 0.15], 0.036, m.black);
    beam(body, [side * cw, 0.76, -0.78], [side * cw, 1.92, -0.7], 0.038, m.black);
    beam(body, [side * cw, 1.92, -0.7], [side * cw, 1.92, 0.15], 0.036, m.black);
    // Caged work lamps
    box(body, 0.12, 0.11, 0.08, side * cw, 1.55, 0.24, m.dark);
    box(body, 0.09, 0.08, 0.03, side * cw, 1.55, 0.28, m.lamps);
  }
  for (let k = 0; k < 5; k++) {
    box(body, cw * 2 + 0.04, 0.035, 0.06, 0, 1.94, -0.64 + k * 0.19, m.black);
  }
  cyl(body, 0.07, 0.085, 0.14, 12, 0, 2.02, -0.45, m.amber);
  // Twin-rail mast, tilt cylinders, load backrest & forged steel forks
  for (let side of [-1, 1]) {
    box(body, 0.09, 1.88, 0.11, side * 0.32, 1.08, 0.56, m.dark);
    beam(body, [side * 0.28, 0.68, 0.22], [side * 0.28, 0.78, 0.54], 0.03, m.chrome);
    box(body, 0.12, 0.58, 0.05, side * 0.24, 0.36, 0.66, m.steel);
    box(body, 0.12, 0.045, 0.96, side * 0.24, 0.09, 1.14, m.steel);
  }
  box(body, 0.88, 0.14, 0.07, 0, 0.54, 0.62, m.steel);
  box(body, 0.88, 0.42, 0.04, 0, 0.78, 0.62, m.dark);
  cyl(body, 0.045, 0.055, 1.28, 10, 0, 0.88, 0.54, m.chrome);
}

function buildTractor(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, 0.72, 0.42, spec.length * 0.82, 0, 0.56, 0, m.dark, 0.04, 0.02);
  bevelBox(body, 0.88, 0.36, 0.3, 0, 0.58, L - 0.12, m.dark, 0.03, 0.015);
  // Contoured tractor bonnet with side ventilation louver strips
  bevelBox(body, 0.92, 0.58, 1.65, 0, 1.05, 0.68, m.paint, 0.07, 0.03);
  bevelBox(body, 0.94, 0.09, 1.66, 0, 1.35, 0.68, m.paint, 0.05, 0.02);
  box(body, 0.82, 0.42, 0.06, 0, 1.02, 1.5, m.black);
  for (let side of [-1, 1]) {
    box(body, 0.03, 0.24, 0.78, side * 0.47, 1.08, 0.75, m.dark);
    let hl = cyl(body, 0.09, 0.09, 0.06, 14, side * 0.56, 1.0, 1.32, m.dark);
    hl.rotation.x = Math.PI / 2;
    let hlb = cyl(body, 0.074, 0.074, 0.03, 14, side * 0.56, 1.0, 1.35, m.lamps);
    hlb.rotation.x = Math.PI / 2;
    // Sweeping rear mudguard + curved arch over massive rear tractor tires
    bevelBox(body, 0.56, 0.08, 1.15, side * (w - 0.24), 1.34, -L * 0.48, m.paint, 0.03, 0.015);
    fenderArch(body, side * (w - 0.2), 0.68, -spec.wheelbase * 0.5, 0.75, 0.07, m.paint);
  }
  cyl(body, 0.048, 0.056, 1.15, 10, 0.52, 1.72, 0.95, m.black);
  cyl(body, 0.052, 0.052, 0.22, 10, 0.52, 2.32, 0.95, m.chrome);
  addCabin(body, m, {
    cf: -0.1,
    cb: -1.35,
    rf: -0.22,
    rb: -1.3,
    bw: 0.64,
    rw: 0.62,
    baseY: 1.32,
    roofY: 2.25,
    roofMat: m.white,
    pillarR: 0.044,
  });
  bevelBox(body, 1.34, 0.1, 1.24, 0, 2.28, -0.76, m.white, 0.04, 0.02);
  cyl(body, 0.075, 0.085, 0.14, 12, 0, 2.38, -0.76, m.amber);
  for (let side of [-1, 1]) {
    box(body, 0.14, 0.08, 0.06, side * 0.45, 2.26, -0.14, m.lamps);
    box(body, 0.16, 0.08, 0.04, side * 0.62, 1.36, -L + 0.15, m.ruby);
  }
}

function buildKart(body, spec, m) {
  const L = spec.length / 2;
  bevelBox(body, 0.72, 0.06, spec.length * 0.85, 0, 0.14, 0, m.dark, 0.02, 0.01);
  beam(body, [-0.52, 0.17, L - 0.06], [0.52, 0.17, L - 0.06], 0.032, m.chrome);
  bevelBox(body, 0.46, 0.18, 0.62, 0, 0.24, L - 0.34, m.paint, 0.05, 0.025);
  bevelBox(body, 0.34, 0.24, 0.05, 0, 0.38, L - 0.56, m.white, 0.03, 0.012);
  for (let side of [-1, 1]) {
    bevelBox(body, 0.24, 0.18, 0.92, side * 0.46, 0.22, 0.02, m.paint, 0.04, 0.02);
    beam(body, [side * 0.56, 0.17, -0.65], [side * 0.56, 0.17, 0.65], 0.025, m.chrome);
    // Front tie rods
    beam(body, [0, 0.24, L * 0.42], [side * 0.54, 0.22, spec.wheelbase * 0.5], 0.014, m.steel);
  }
  box(body, 0.42, 0.38, 0.1, 0, 0.38, -0.28, m.seat);
  box(body, 0.42, 0.08, 0.38, 0, 0.21, -0.1, m.seat);
  beam(body, [0, 0.2, 0.52], [0, 0.56, 0.22], 0.024, m.chrome);
  cyl(body, 0.14, 0.14, 0.025, 14, 0, 0.56, 0.2, m.black).rotation.x = Math.PI / 3;
  box(body, 0.36, 0.28, 0.34, 0.18, 0.32, -0.68, m.steel);
  cyl(body, 0.045, 0.055, 0.38, 10, -0.18, 0.34, -0.82, m.chrome).rotation.x = Math.PI / 2;
  bevelBox(body, spec.width * 0.82, 0.04, 0.2, 0, 0.58, -L + 0.1, m.paint, 0.015, 0.008);
  for (let s of [-1, 1]) box(body, 0.04, 0.3, 0.12, s * 0.34, 0.42, -L + 0.1, m.black);
}

function buildBuggy(body, spec, m) {
  const L = spec.length / 2;
  bevelBox(body, 0.96, 0.18, spec.length * 0.88, 0, 0.34, 0, m.dark, 0.04, 0.02);
  bevelBox(body, 0.98, 0.26, 1.05, 0, 0.58, L * 0.42, m.paint, 0.05, 0.025);
  // Long-travel suspension A-arms & coilover shocks
  for (let side of [-1, 1]) {
    beam(body, [side * 0.38, 0.36, spec.wheelbase * 0.5], [side * 0.82, 0.36, spec.wheelbase * 0.5], 0.025, m.steel);
    beam(body, [side * 0.34, 0.72, spec.wheelbase * 0.48], [side * 0.76, 0.38, spec.wheelbase * 0.5], 0.03, m.paint);
    beam(body, [side * 0.38, 0.36, -spec.wheelbase * 0.5], [side * 0.82, 0.36, -spec.wheelbase * 0.5], 0.025, m.steel);
  }
  addCockpitInterior(body, m, { baseY: 0.64, cf: 0.55, cb: -0.58, width: 0.96 });
  const cw = 0.62;
  for (let side of [-1, 1]) {
    beam(body, [side * cw, 0.55, 0.7], [side * cw * 0.85, 1.38, 0.18], 0.036, m.paint);
    beam(body, [side * cw * 0.85, 1.38, 0.18], [side * cw * 0.85, 1.38, -0.78], 0.036, m.paint);
    beam(body, [side * cw * 0.85, 1.38, -0.78], [side * cw, 0.58, -L + 0.2], 0.036, m.paint);
    beam(body, [side * cw, 0.52, -0.6], [side * cw, 0.52, 0.6], 0.032, m.black);
    let rl = cyl(body, 0.11, 0.11, 0.08, 14, side * 0.28, 0.75, L - 0.16, m.dark);
    rl.rotation.x = Math.PI / 2;
    let rlb = cyl(body, 0.09, 0.09, 0.03, 14, side * 0.28, 0.75, L - 0.12, m.lamps);
    rlb.rotation.x = Math.PI / 2;
  }
  beam(body, [-cw * 0.85, 1.38, 0.18], [cw * 0.85, 1.38, 0.18], 0.036, m.paint);
  beam(body, [-cw * 0.85, 1.38, -0.78], [cw * 0.85, 1.38, -0.78], 0.036, m.paint);
  box(body, 0.96, 0.08, 0.1, 0, 1.44, 0.18, m.lamps);
  box(body, 0.84, 0.38, 0.72, 0, 0.64, -L + 0.52, m.steel);
  let spare = cyl(body, 0.38, 0.38, 0.22, 18, 0, 1.05, -L + 0.36, m.rubber);
  spare.rotation.x = Math.PI / 2 - 0.35;
}

function buildPickup(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.42);
  bevelBox(body, spec.width * 0.95, 0.14, 0.24, 0, 0.44, L - 0.09, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.95, 0.14, 0.24, 0, 0.44, -L + 0.09, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.96, 0.58, spec.length * 0.54, 0, 0.84, L * 0.44, m.paint, 0.05, 0.025);
  box(body, spec.width * 0.94, 0.12, spec.length * 0.46, 0, 0.6, -L * 0.52, m.dark);
  bevelBox(body, 0.14, 0.52, spec.length * 0.46, -w + 0.1, 0.88, -L * 0.52, m.paint, 0.025, 0.012);
  bevelBox(body, 0.14, 0.52, spec.length * 0.46, w - 0.1, 0.88, -L * 0.52, m.paint, 0.025, 0.012);
  bevelBox(body, spec.width * 0.94, 0.52, 0.14, 0, 0.88, -L + 0.09, m.paint, 0.025, 0.012);
  bevelBox(body, 1.12, 0.34, 0.07, 0, 0.86, L + 0.005, m.black, 0.025, 0.01);
  for (let k = -1; k <= 1; k++) box(body, 0.96, 0.03, 0.02, 0, 0.86 + k * 0.09, L + 0.04, m.chrome);
  addHeadlampCluster(body, m, { x: 0.72, y: 0.9, z: L - 0.01, w: 0.34, h: 0.15 });
  addTaillampCluster(body, m, { x: 0.8, y: 0.88, z: -L - 0.005, w: 0.16, h: 0.24 });
  for (let side of [-1, 1]) {
    box(body, 0.16, 0.06, 1.85, side * (w + 0.03), 0.42, 0.2, m.dark);
  }
  addAutoTrim(body, spec, m, { baseY: 1.13, L, w, rearY: 0.75 });
  addCabin(body, m, {
    cf: 0.95,
    cb: -0.25,
    rf: 0.48,
    rb: -0.2,
    bw: w * 0.92,
    rw: w * 0.84,
    baseY: 1.13,
    roofY: 1.72,
    roofMat: m.paint,
    pillarR: 0.05,
  });
  for (let side of [-1, 1]) {
    beam(body, [side * (w - 0.14), 1.14, -0.35], [side * (w - 0.24), 1.78, -0.35], 0.04, m.black);
    beam(body, [side * (w - 0.24), 1.78, -0.35], [side * (w - 0.14), 1.14, -1.05], 0.036, m.black);
  }
  beam(body, [-(w - 0.24), 1.78, -0.35], [w - 0.24, 1.78, -0.35], 0.04, m.black);
  for (let i = -1; i <= 1; i++) {
    cyl(body, 0.09, 0.09, 0.08, 12, i * 0.36, 1.88, -0.33, m.lamps).rotation.x = Math.PI / 2;
  }
}

function buildVan(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.98, 1.48, spec.length * 0.72, 0, 1.15, -L * 0.26, m.paint, 0.08, 0.035);
  const rings = [
    [L * 0.08, w, 0.36, 1.14],
    [L * 0.65, w * 0.98, 0.36, 1.08],
    [L - 0.14, w * 0.95, 0.36, 0.94],
    [L - 0.02, w * 0.88, 0.38, 0.85],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.38);
  bevelBox(body, spec.width * 0.94, 0.16, 0.22, 0, 0.37, L - 0.09, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.96, 0.16, 0.22, 0, 0.37, -L + 0.09, m.black, 0.03, 0.015);
  box(body, 1.02, 0.22, 0.06, 0, 0.66, L + 0.005, m.black);
  addHeadlampCluster(body, m, { x: 0.72, y: 0.72, z: L - 0.01, w: 0.32, h: 0.14 });
  addTaillampCluster(body, m, { x: 0.82, y: 0.88, z: -L - 0.005, w: 0.18, h: 0.36 });
  for (let side of [-1, 1]) {
    box(body, 0.05, 0.14, spec.length * 0.64, side * w, 0.56, -0.3, m.black);
    box(body, 0.02, 0.03, spec.length * 0.35, side * (w + 0.005), 1.15, -0.55, m.dark);
  }
  addAutoTrim(body, spec, m, { baseY: 1.08, L, w, rearY: 0.62 });
  addCabin(body, m, {
    cf: L * 0.62,
    cb: L * 0.05,
    rf: L * 0.28,
    rb: L * 0.05,
    bw: w * 0.94,
    rw: w * 0.86,
    baseY: 1.08,
    roofY: 1.89,
    roofMat: m.paint,
    pillarR: 0.048,
  });
  for (let side of [-1, 1])
    beam(body, [side * (w * 0.7), 1.93, -L + 0.3], [side * (w * 0.7), 1.93, 0.3], 0.024, m.black);
  for (let z = -L + 0.4; z <= 0.25; z += 0.55)
    beam(body, [-w * 0.7, 1.93, z], [w * 0.7, 1.93, z], 0.02, m.black);
}

function buildAmbulance(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.98, 1.56, spec.length * 0.66, 0, 1.24, -L * 0.31, m.white, 0.08, 0.035);
  const rings = [
    [L * 0.02, w * 0.95, 0.38, 1.1],
    [L * 0.68, w * 0.94, 0.38, 1.05],
    [L - 0.14, w * 0.92, 0.38, 0.92],
    [L - 0.02, w * 0.86, 0.4, 0.85],
  ];
  loft(body, rings, m.white);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.4);
  for (let side of [-1, 1]) {
    box(body, 0.03, 0.16, spec.length * 0.65, side * w, 0.98, -L * 0.31, m.redLight);
    box(body, 0.03, 0.36, 0.12, side * w, 1.44, -L * 0.31, m.redLight);
    box(body, 0.03, 0.12, 0.36, side * w, 1.44, -L * 0.31, m.redLight);
  }
  addHeadlampCluster(body, m, { x: 0.72, y: 0.72, z: L - 0.01, w: 0.32, h: 0.14 });
  addTaillampCluster(body, m, { x: 0.84, y: 0.86, z: -L - 0.005, w: 0.18, h: 0.28 });
  bevelBox(body, spec.width * 0.96, 0.14, 0.26, 0, 0.38, -L + 0.06, m.steel, 0.025, 0.012);
  box(body, 1.04, 0.22, 0.06, 0, 0.66, L + 0.005, m.black);
  addCabin(body, m, {
    cf: L * 0.66,
    cb: L * 0.02,
    rf: L * 0.28,
    rb: L * 0.02,
    bw: w * 0.9,
    rw: w * 0.82,
    baseY: 1.06,
    roofY: 1.76,
    roofMat: m.white,
    pillarR: 0.048,
  });
  bevelBox(body, 1.15, 0.12, 0.22, 0, 2.08, L * 0.02, m.redLight, 0.025, 0.01);
  box(body, 0.42, 0.13, 0.23, 0, 2.08, L * 0.02, m.white);
  box(body, 0.35, 0.11, 0.12, -0.62, 2.07, -L + 0.1, m.redLight);
  box(body, 0.35, 0.11, 0.12, 0.62, 2.07, -L + 0.1, m.blueLight);
}

function buildTow(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.86, 0.26, spec.length * 0.92, 0, 0.56, 0, m.dark, 0.03, 0.015);
  bevelBox(body, spec.width * 0.92, 0.85, 1.85, 0, 1.04, L - 1.05, m.paint, 0.06, 0.025);
  box(body, 1.15, 0.32, 0.06, 0, 0.88, L - 0.12, m.chrome);
  addCabin(body, m, {
    cf: L - 0.45,
    cb: L - 1.88,
    rf: L - 0.72,
    rb: L - 1.84,
    bw: w * 0.88,
    rw: w * 0.82,
    baseY: 1.46,
    roofY: 2.08,
    roofMat: m.paint,
    pillarR: 0.05,
  });
  bevelBox(body, 1.24, 0.12, 0.22, 0, 2.15, L - 1.2, m.amber, 0.025, 0.01);
  bevelBox(body, spec.width * 0.94, 0.14, 3.2, 0, 0.82, -1.05, m.dark, 0.02, 0.01);
  addHeadlampCluster(body, m, { x: 0.72, y: 0.82, z: L - 0.12, w: 0.32, h: 0.15 });
  addTaillampCluster(body, m, { x: 0.76, y: 0.78, z: -L + 0.02, w: 0.22, h: 0.12 });
  for (let side of [-1, 1]) {
    bevelBox(body, 0.08, 0.18, 3.15, side * (w - 0.08), 0.94, -1.05, m.paint, 0.02, 0.01);
    beam(body, [side * 0.56, 0.9, 0.22], [side * 0.18, 1.82, -0.45], 0.055, m.paint);
    beam(body, [side * 0.56, 0.9, -0.35], [side * 0.18, 1.82, -0.45], 0.045, m.dark);
  }
  beam(body, [0, 1.8, -0.45], [0, 1.42, -1.95], 0.065, m.steel);
  // Hydraulic lift stinger & cable winch drum
  cyl(body, 0.14, 0.14, 0.55, 12, 0, 1.0, 0.15, m.black).rotation.z = Math.PI / 2;
  cyl(body, 0.08, 0.08, 0.52, 10, 0, 1.0, 0.15, m.steel).rotation.z = Math.PI / 2;
  box(body, 0.65, 0.09, 0.55, 0, 0.54, -L - 0.08, m.steel);
}

function buildTruck(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  box(body, spec.width * 0.84, 0.28, spec.length * 0.92, 0, 0.62, 0, m.dark);
  for (let side of [-1, 1]) {
    cyl(body, 0.2, 0.2, 0.95, 12, side * (w - 0.18), 0.58, 0.15, m.steel).rotation.x = Math.PI / 2;
  }
  bevelBox(body, spec.width * 0.94, 0.98, 1.65, 0, 1.18, L - 0.92, m.paint, 0.07, 0.03);
  bevelBox(body, spec.width * 0.96, 0.24, 0.2, 0, 0.58, L - 0.08, m.black, 0.03, 0.015);
  bevelBox(body, 1.26, 0.42, 0.07, 0, 1.05, L - 0.08, m.black, 0.025, 0.01);
  for (let k = 0; k < 4; k++)
    box(body, 1.16, 0.03, 0.02, 0, 0.9 + k * 0.095, L - 0.04, m.chrome);
  addHeadlampCluster(body, m, { x: 0.78, y: 0.8, z: L - 0.06, w: 0.32, h: 0.14 });
  addTaillampCluster(body, m, { x: 0.78, y: 0.72, z: -L + 0.05, w: 0.26, h: 0.14 });
  addCabin(body, m, {
    cf: L - 0.14,
    cb: L - 1.72,
    rf: L - 0.28,
    rb: L - 1.7,
    bw: w * 0.92,
    rw: w * 0.88,
    baseY: 1.66,
    roofY: 2.38,
    roofMat: m.paint,
    pillarR: 0.056,
  });
  bevelBox(body, spec.width * 0.96, 1.05, 3.55, 0, 1.32, -L + 1.85, m.steel, 0.04, 0.02);
  bevelBox(body, spec.width * 0.94, 0.12, 0.65, 0, 1.88, L - 1.95, m.steel, 0.03, 0.015);
  for (let z = -L + 0.35; z <= -0.15; z += 0.65) {
    box(body, spec.width * 1.0, 1.02, 0.1, 0, 1.32, z, m.dark);
  }
  cyl(body, 0.08, 0.08, 0.14, 12, 0, 2.46, L - 0.95, m.amber);
}

function buildFire(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.96, 1.75, spec.length * 0.94, 0, 1.36, 0, m.paint, 0.07, 0.03);
  box(body, spec.width * 0.98, 0.16, spec.length * 0.95, 0, 1.12, 0, m.white);
  addCockpitInterior(body, m, { baseY: 1.46, cf: L * 0.92, cb: L * 0.28, width: spec.width * 0.8 });
  face(
    body,
    [
      [-w * 0.86, 1.48, L * 0.95],
      [w * 0.86, 1.48, L * 0.95],
      [w * 0.84, 2.15, L * 0.86],
      [-w * 0.84, 2.15, L * 0.86],
    ],
    m.glass,
  );
  bevelBox(body, 1.32, 0.34, 0.07, 0, 0.98, L * 0.95, m.chrome, 0.025, 0.01);
  bevelBox(body, spec.width * 0.98, 0.22, 0.22, 0, 0.56, L * 0.91, m.chrome, 0.03, 0.015);
  addHeadlampCluster(body, m, { x: 0.78, y: 0.84, z: L * 0.95, w: 0.34, h: 0.15 });
  addTaillampCluster(body, m, { x: 0.86, y: 0.88, z: -L * 0.95, w: 0.2, h: 0.34 });
  for (let side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      box(body, 0.05, 0.92, 1.18, side * (w * 0.96), 1.24, -0.55 - j * 1.45, m.steel);
      box(body, 0.06, 0.04, 0.96, side * (w * 0.97), 0.82, -0.55 - j * 1.45, m.chrome);
    }
  }
  for (let side of [-1, 1])
    beam(body, [side * 0.35, 2.34, -L * 0.85], [side * 0.35, 2.34, 0.45], 0.03, m.chrome);
  for (let z = -L * 0.8; z <= 0.4; z += 0.36)
    beam(body, [-0.35, 2.34, z], [0.35, 2.34, z], 0.02, m.chrome);
  // Roof deck gun water cannon
  cyl(body, 0.09, 0.11, 0.24, 10, 0.55, 2.34, -0.25, m.chrome);
  beam(body, [0.55, 2.44, -0.25], [0.55, 2.48, 0.25], 0.045, m.redLight);
  bevelBox(body, 1.42, 0.14, 0.24, 0, 2.32, L * 0.72, m.blueLight, 0.025, 0.01);
  box(body, 0.42, 0.14, 0.25, 0, 2.32, L * 0.72, m.white);
  cyl(body, 0.09, 0.09, 0.16, 12, -0.75, 2.32, -L * 0.8, m.blueLight);
  cyl(body, 0.09, 0.09, 0.16, 12, 0.75, 2.32, -L * 0.8, m.redLight);
}

function buildBus(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.98, 0.96, spec.length * 0.96, 0, 0.92, 0, m.paint, 0.08, 0.03);
  addCockpitInterior(body, m, { baseY: 1.4, cf: L * 0.88, cb: -L * 0.75, width: spec.width * 0.78 });
  box(body, spec.width * 0.95, 0.88, spec.length * 0.92, 0, 1.82, 0, m.glass);
  bevelBox(body, spec.width * 0.97, 0.24, spec.length * 0.95, 0, 2.36, 0, m.white, 0.07, 0.03);
  for (let side of [-1, 1]) {
    for (let z = -L + 0.25; z <= L - 0.25; z += 1.05) {
      box(body, 0.07, 0.92, 0.12, side * (w * 0.95), 1.82, z, m.paint);
    }
    // Extended commercial side mirrors on forward boom arms
    beam(body, [side * (w * 0.94), 1.75, L * 0.92], [side * (w + 0.16), 1.72, L * 0.98], 0.02, m.black);
    bevelBox(body, 0.1, 0.26, 0.12, side * (w + 0.16), 1.66, L * 0.99, m.black, 0.02, 0.01);
  }
  addHeadlampCluster(body, m, { x: 0.76, y: 0.76, z: L * 0.96, w: 0.32, h: 0.14 });
  addTaillampCluster(body, m, { x: 0.84, y: 0.88, z: -L * 0.96, w: 0.2, h: 0.34 });
  box(body, 1.35, 0.16, 0.06, 0, 2.26, L * 0.95, m.black);
  box(body, 1.12, 0.09, 0.03, 0, 2.26, L * 0.97, m.amber);
  bevelBox(body, 1.15, 0.18, 0.95, 0, 2.55, 0.65, m.white, 0.05, 0.02);
  bevelBox(body, 1.15, 0.18, 0.95, 0, 2.55, -1.25, m.white, 0.05, 0.02);
}

function buildSemi(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  box(body, spec.width * 0.84, 0.28, spec.length * 0.94, 0, 0.64, 0, m.dark);
  bevelBox(body, spec.width * 0.94, 1.18, 2.15, 0, 1.32, L - 1.18, m.paint, 0.08, 0.035);
  bevelBox(body, spec.width * 0.98, 0.28, 0.24, 0, 0.6, L - 0.06, m.chrome, 0.03, 0.015);
  bevelBox(body, 1.24, 0.68, 0.08, 0, 1.24, L - 0.09, m.chrome, 0.03, 0.015);
  for (let k = 0; k < 5; k++)
    box(body, 1.06, 0.035, 0.03, 0, 0.98 + k * 0.13, L - 0.04, m.black);
  addHeadlampCluster(body, m, { x: 0.82, y: 0.9, z: L - 0.08, w: 0.36, h: 0.15, double: true });
  addTaillampCluster(body, m, { x: 0.82, y: 0.72, z: -L + 0.04, w: 0.24, h: 0.14 });
  addCabin(body, m, {
    cf: L - 0.2,
    cb: L - 2.15,
    rf: L - 0.42,
    rb: L - 2.12,
    bw: w * 0.92,
    rw: w * 0.88,
    baseY: 1.9,
    roofY: 2.56,
    roofMat: m.paint,
    pillarR: 0.058,
  });
  let fairing = bevelBox(body, spec.width * 0.88, 0.36, 1.25, 0, 2.66, L - 1.35, m.paint, 0.04, 0.02);
  fairing.rotation.x = 0.24;
  for (let side of [-1, 1]) {
    cyl(body, 0.065, 0.075, 2.1, 12, side * (w - 0.16), 1.88, L - 2.28, m.chrome);
    cyl(body, 0.24, 0.24, 1.1, 14, side * (w - 0.16), 0.62, 0.45, m.chrome).rotation.x = Math.PI / 2;
  }
  bevelBox(body, spec.width * 0.96, 1.82, 2.95, 0, 1.72, -L + 1.54, m.white, 0.05, 0.025);
  box(body, spec.width * 0.98, 0.18, 2.96, 0, 1.72, -L + 1.54, m.paint);
  for (let side of [-1, 1]) {
    box(body, 0.04, 1.62, 0.08, side * (w * 0.97), 1.72, -L + 0.12, m.steel);
  }
}

function buildRetroSedan(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.04, w * 0.9, 0.34, 0.85],
    [-L + 0.24, w * 0.97, 0.31, 0.94],
    [-L * 0.56, w, 0.31, 0.97],
    [0.54, w, 0.31, 0.97],
    [L * 0.72, w * 0.98, 0.31, 0.94],
    [L - 0.14, w * 0.95, 0.33, 0.88],
    [L - 0.02, w * 0.89, 0.36, 0.84],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.35);
  bevelBox(body, spec.width * 0.98, 0.1, 0.12, 0, 0.38, L + 0.03, m.chrome, 0.02, 0.012);
  bevelBox(body, spec.width * 0.98, 0.1, 0.12, 0, 0.38, -L - 0.03, m.chrome, 0.02, 0.012);
  box(body, spec.width * 0.76, 0.22, 0.05, 0, 0.68, L - 0.005, m.black);
  for (let k = 0; k < 2; k++)
    box(body, spec.width * 0.74, 0.02, 0.02, 0, 0.64 + k * 0.08, L + 0.025, m.chrome);
  addHeadlampCluster(body, m, { x: w * 0.66, y: 0.69, z: L + 0.006, w: 0.2, h: 0.16, round: true });
  addTaillampCluster(body, m, { x: w * 0.62, y: 0.7, z: -L - 0.008, w: 0.32, h: 0.11 });
  for (let side of [-1, 1]) {
    box(body, 0.02, 0.03, spec.length * 0.72, side * (w + 0.008), 0.74, 0, m.chrome);
    // Chrome bumper overriders
    box(body, 0.06, 0.18, 0.06, side * 0.45, 0.42, L + 0.08, m.chrome);
  }
  addAutoTrim(body, spec, m, { baseY: 0.97, L, w, rearY: 0.62 });
  addCabin(body, m, {
    cf: 0.68,
    cb: -L * 0.64,
    rf: 0.24,
    rb: -L * 0.46,
    bw: w * 0.9,
    rw: w * 0.78,
    baseY: 0.97,
    roofY: 1.44,
    roofMat: m.paint,
    pillarR: 0.042,
  });
}

function buildMinibus(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  bevelBox(body, spec.width * 0.96, 1.32, spec.length * 0.88, 0, 1.12, -0.06, m.paint, 0.07, 0.03);
  addCockpitInterior(body, m, { baseY: 1.24, cf: L * 0.6, cb: -L * 0.6, width: spec.width * 0.75 });
  box(body, spec.width * 0.95, 0.48, spec.length * 0.72, 0, 1.56, -0.22, m.glass);
  bevelBox(body, spec.width * 0.96, 0.22, spec.length * 0.82, 0, 1.88, -0.1, m.white, 0.06, 0.025);
  box(body, spec.width * 0.97, 0.14, spec.length * 0.89, 0, 0.96, -0.06, m.white);
  const rings = [
    [L * 0.22, w * 0.96, 0.36, 1.1],
    [L * 0.76, w * 0.95, 0.36, 1.02],
    [L - 0.12, w * 0.92, 0.38, 0.88],
    [L - 0.01, w * 0.84, 0.42, 0.8],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.36);
  bevelBox(body, spec.width * 0.94, 0.15, 0.2, 0, 0.38, L - 0.08, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.94, 0.15, 0.2, 0, 0.38, -L + 0.14, m.black, 0.03, 0.015);
  box(body, 0.96, 0.22, 0.05, 0, 0.64, L + 0.005, m.black);
  addHeadlampCluster(body, m, { x: 0.66, y: 0.66, z: L - 0.01, w: 0.28, h: 0.13 });
  addTaillampCluster(body, m, { x: 0.78, y: 0.84, z: -L + 0.06, w: 0.16, h: 0.34 });
  addCabin(body, m, {
    cf: L * 0.68,
    cb: L * 0.18,
    rf: L * 0.32,
    rb: L * 0.16,
    bw: w * 0.93,
    rw: w * 0.84,
    baseY: 1.04,
    roofY: 1.94,
    roofMat: m.white,
    pillarR: 0.046,
    noInterior: true,
  });
  box(body, 1.1, 0.16, 0.08, 0, 1.99, L * 0.34, m.black);
  box(body, 0.9, 0.08, 0.04, 0, 1.99, L * 0.37, m.amber);
}

function buildDriftCoupe(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.04, w * 0.88, 0.32, 0.82],
    [-L + 0.28, w * 0.98, 0.29, 0.93],
    [-L * 0.5, w, 0.29, 0.97],
    [0.56, w, 0.29, 0.96],
    [L * 0.74, w * 0.98, 0.29, 0.86],
    [L - 0.14, w * 0.93, 0.31, 0.74],
    [L - 0.01, w * 0.84, 0.34, 0.66],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.33);
  bevelBox(body, spec.width * 0.97, 0.06, 0.28, 0, 0.27, L - 0.07, m.black, 0.02, 0.01);
  bevelBox(body, spec.width * 0.93, 0.12, 0.24, 0, 0.3, -L + 0.08, m.black, 0.025, 0.01);
  box(body, 1.05, 0.18, 0.06, 0, 0.48, L - 0.01, m.black);
  addHeadlampCluster(body, m, { x: 0.64, y: 0.68, z: L - 0.05, w: 0.34, h: 0.085 });
  addTaillampCluster(body, m, { x: 0.58, y: 0.74, z: -L - 0.006, w: 0.42, h: 0.095 });
  for (let side of [-1, 1]) {
    box(body, 0.08, 0.07, spec.length * 0.54, side * w, 0.29, 0, m.black);
    let pipe = cyl(body, 0.058, 0.058, 0.18, 12, side * 0.52, 0.3, -L + 0.03, m.chrome);
    pipe.rotation.x = Math.PI / 2;
  }
  addAutoTrim(body, spec, m, { baseY: 0.95, L, w, rearY: 0.6 });
  addCabin(body, m, {
    cf: 0.74,
    cb: -L * 0.68,
    rf: 0.15,
    rb: -L * 0.44,
    bw: w * 0.89,
    rw: w * 0.72,
    baseY: 0.95,
    roofY: 1.34,
    roofMat: spec.tier >= 3 ? m.black : m.paint,
    pillarR: 0.044,
  });
  if (spec.tier >= 3) {
    for (let s of [-1, 1])
      box(body, 0.06, 0.26, 0.16, s * 0.54, 1.02, -L + 0.2, m.black);
    let wing = bevelBox(body, spec.width * 1.0, 0.055, 0.26, 0, 1.16, -L + 0.2, m.black, 0.02, 0.01);
    wing.rotation.x = 0.11;
  } else {
    let duck = bevelBox(body, spec.width * 0.9, 0.11, 0.15, 0, 0.9, -L + 0.12, m.black, 0.02, 0.01);
    duck.rotation.x = -0.34;
  }
}

function buildLuxSuv(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.05, w * 0.92, 0.44, 1.12],
    [-L + 0.26, w * 0.99, 0.4, 1.2],
    [-L * 0.5, w, 0.4, 1.22],
    [0.64, w, 0.4, 1.22],
    [L * 0.76, w * 0.99, 0.4, 1.18],
    [L - 0.14, w * 0.96, 0.42, 1.08],
    [L - 0.01, w * 0.9, 0.45, 1.02],
  ];
  loft(body, rings, m.paint);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.42);
  bevelBox(body, spec.width * 0.94, 0.15, 0.22, 0, 0.4, L - 0.09, m.black, 0.03, 0.015);
  bevelBox(body, spec.width * 0.94, 0.15, 0.22, 0, 0.4, -L + 0.1, m.black, 0.03, 0.015);
  box(body, 1.1, 0.34, 0.06, 0, 0.84, L + 0.005, m.black);
  for (let k = -3; k <= 3; k++)
    box(body, 0.03, 0.28, 0.025, k * 0.14, 0.84, L + 0.035, m.chrome);
  addHeadlampCluster(body, m, { x: 0.72, y: 0.86, z: L - 0.01, w: 0.36, h: 0.14 });
  addTaillampCluster(body, m, { x: 0.68, y: 0.92, z: -L - 0.008, w: 0.34, h: 0.12 });
  for (let side of [-1, 1]) {
    box(body, 0.14, 0.07, spec.length * 0.54, side * (w + 0.03), 0.41, 0, m.dark);
  }
  let spare = cyl(body, 0.36, 0.36, 0.22, 18, 0, 0.9, -L - 0.08, m.rubber);
  spare.rotation.x = Math.PI / 2;
  cyl(body, 0.25, 0.25, 0.235, 16, 0, 0.9, -L - 0.085, m.paint).rotation.x = Math.PI / 2;
  addAutoTrim(body, spec, m, { baseY: 1.2, L, w, rearY: 0.65 });
  addCabin(body, m, {
    cf: 0.78,
    cb: -L * 0.82,
    rf: 0.36,
    rb: -L * 0.76,
    bw: w * 0.93,
    rw: w * 0.84,
    baseY: 1.2,
    roofY: 1.82,
    roofMat: spec.tier >= 3 ? m.black : m.paint,
    pillarR: 0.055,
  });
  for (let side of [-1, 1])
    beam(body, [side * w * 0.76, 1.85, -L * 0.72], [side * w * 0.76, 1.85, 0.28], 0.026, m.chrome);
}

function buildHypercar(body, spec, m) {
  const w = spec.width / 2,
    L = spec.length / 2;
  const rings = [
    [-L + 0.04, w * 0.86, 0.27, 0.74],
    [-L + 0.3, w, 0.25, 0.86],
    [-0.45, w, 0.25, 0.88],
    [0.58, w, 0.25, 0.84],
    [L * 0.76, w * 0.96, 0.25, 0.7],
    [L - 0.14, w * 0.9, 0.26, 0.56],
    [L - 0.01, w * 0.78, 0.28, 0.48],
  ];
  loft(body, rings, m.paint, 0.015);
  addWheelWellFlares(body, spec, m, spec.wheelR, spec.wheelR, 0.31);
  bevelBox(body, spec.width * 0.99, 0.05, 0.36, 0, 0.23, L - 0.04, m.black, 0.02, 0.01);
  bevelBox(body, spec.width * 0.94, 0.14, 0.3, 0, 0.28, -L + 0.06, m.black, 0.02, 0.01);
  addHeadlampCluster(body, m, { x: 0.65, y: 0.54, z: L - 0.16, w: 0.36, h: 0.065, double: true });
  for (let side of [-1, 1]) {
    box(body, 0.14, 0.06, spec.length * 0.58, side * (w + 0.02), 0.24, 0, m.black);
    box(body, 0.09, 0.34, 0.62, side * (w - 0.015), 0.62, -0.45, m.dark);
    box(body, 0.11, 0.03, 0.52, side * (w - 0.005), 0.62, -0.45, m.chrome);
  }
  box(body, spec.width * 0.9, 0.07, 0.04, 0, 0.7, -L - 0.004, m.dark);
  box(body, spec.width * 0.86, 0.045, 0.03, 0, 0.7, -L - 0.018, m.ruby);
  addCabin(body, m, {
    cf: 0.98,
    cb: -0.78,
    rf: 0.38,
    rb: -0.52,
    bw: w * 0.8,
    rw: w * 0.58,
    baseY: 0.84,
    roofY: 1.18,
    roofMat: m.black,
    pillarR: 0.038,
  });
  box(body, 0.04, 0.26, 0.88, 0, 1.06, -L * 0.52, m.black);
  for (let s of [-1, 1]) {
    box(body, 0.05, 0.38, 0.16, s * 0.46, 0.98, -L + 0.26, m.black);
    box(body, 0.04, 0.18, 0.36, s * w * 0.99, 1.15, -L + 0.2, m.paint);
  }
  let wing = bevelBox(body, spec.width * 1.04, 0.05, 0.32, 0, 1.16, -L + 0.2, m.black, 0.02, 0.01);
  wing.rotation.x = 0.12;
}

// Lazy procedural radial-feathered ground splash texture (never touches DOM in pure Node imports)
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

function attachDynamicLights(body, spec) {
  const lightLvl = spec.lights ?? 1;
  const w = spec.width / 2;
  const L = spec.length / 2;
  const tailZ =
    spec.model === "forklift" || spec.model === "tractor"
      ? -L + 0.1
      : -L - 0.026;
  const tailY =
    spec.model === "semi" ||
    spec.model === "truck" ||
    spec.model === "fire" ||
    spec.model === "bus" ||
    spec.model === "suv_lux" ||
    spec.model === "togg_t10x"
      ? 0.9
      : spec.model === "tractor"
        ? 1.36
        : spec.model === "kart"
          ? 0.38
          : 0.72;
  const frontY =
    spec.model === "semi" ||
    spec.model === "truck" ||
    spec.model === "bus" ||
    spec.model === "fire" ||
    spec.model === "suv_lux" ||
    spec.model === "togg_t10x"
      ? 0.86
      : spec.model === "hyper" || spec.model === "gt"
        ? 0.58
        : spec.model === "kart"
          ? 0.3
          : 0.72;
  const frontZ =
    spec.model === "forklift"
      ? 0.34
      : spec.model === "tractor"
        ? 1.38
        : L + 0.02;

  const materials = [];
  const brakeMat = new T.MeshStandardMaterial({
    color: lightLvl === 0 ? "#6a1a1a" : "#9e1414",
    emissive: "#ff1f1f",
    emissiveIntensity: lightLvl === 0 ? 0.12 : 0.4,
    roughness: 0.25,
  });
  const revMat = new T.MeshStandardMaterial({
    color: "#c8d4ce",
    emissive: "#ffffff",
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });
  const turnLMat = new T.MeshStandardMaterial({
    color: "#c9851e",
    emissive: "#ff9d00",
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const turnRMat = new T.MeshStandardMaterial({
    color: "#c9851e",
    emissive: "#ff9d00",
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  materials.push(brakeMat, revMat, turnLMat, turnRMat);

  const brakeMeshes = [];
  const revMeshes = [];
  const lx = Math.max(0.32, w * 0.62);
  for (const s of [-1, 1]) {
    if (lightLvl > 0) {
      const bm = new T.Mesh(new T.BoxGeometry(0.28, 0.085, 0.025), brakeMat);
      bm.position.set(s * lx, tailY, tailZ);
      body.add(bm);
      brakeMeshes.push(bm);

      const rm = new T.Mesh(new T.BoxGeometry(0.11, 0.055, 0.026), revMat);
      rm.position.set(s * (lx - 0.17), tailY - 0.03, tailZ - 0.004);
      body.add(rm);
      revMeshes.push(rm);
    }

    const tMat = s > 0 ? turnLMat : turnRMat;
    const tRear = new T.Mesh(new T.BoxGeometry(0.11, 0.06, 0.028), tMat);
    tRear.position.set(s * Math.min(w - 0.08, lx + 0.18), tailY, tailZ - 0.003);
    const tFront = new T.Mesh(new T.BoxGeometry(0.11, 0.06, 0.028), tMat);
    tFront.position.set(s * Math.min(w - 0.08, lx + 0.18), frontY, frontZ + 0.004);
    body.add(tRear, tFront);
  }

  let beams = [];
  let beamMat = null;
  let drlMat = null;
  let lensGlowMat = null;
  if (lightLvl >= 1) {
    // Lens flare / headlamp diode core glow that dims when highBeam is toggled off
    lensGlowMat = new T.MeshStandardMaterial({
      color: lightLvl >= 3 ? "#effcff" : lightLvl >= 2 ? "#f6faff" : "#fff0c8",
      emissive: lightLvl >= 3 ? "#bfefff" : lightLvl >= 2 ? "#e4f2ff" : "#ffd88a",
      emissiveIntensity: lightLvl >= 3 ? 2.2 : lightLvl >= 2 ? 1.7 : 1.15,
      roughness: 0.1,
    });
    materials.push(lensGlowMat);
    const lensGeo = new T.SphereGeometry(0.058, 10, 8);
    for (const s of [-1, 1]) {
      const lm = new T.Mesh(lensGeo, lensGlowMat);
      lm.scale.set(1.25, 0.85, 0.35);
      lm.position.set(s * lx, frontY, frontZ + 0.015);
      body.add(lm);
    }
  }

  if (lightLvl >= 2) {
    // Soft procedurally-feathered volumetric ground scatter (complements real SpotLights!)
    const splashTex = getBeamSplashTexture();
    beamMat = new T.MeshBasicMaterial({
      color: lightLvl >= 3 ? "#dff5ff" : "#fff1c6",
      map: splashTex || null,
      transparent: true,
      opacity: lightLvl >= 3 ? 0.22 : 0.15,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    });
    materials.push(beamMat);
    const beamLen = lightLvl >= 3 ? 8.8 : 6.4;
    const beamW = lightLvl >= 3 ? 3.2 : 2.3;
    const beamGeo = new T.PlaneGeometry(beamW, beamLen);
    beamGeo.rotateX(-Math.PI / 2);
    for (const s of [-1, 1]) {
      const bm = new T.Mesh(beamGeo, beamMat);
      bm.position.set(s * lx * 0.92, 0.042, frontZ + beamLen * 0.48);
      bm.renderOrder = 2;
      body.add(bm);
      beams.push(bm);
    }

    if (lightLvl >= 3) {
      drlMat = new T.MeshStandardMaterial({
        color: "#e6fcff",
        emissive: "#a8ecff",
        emissiveIntensity: 1.3,
        roughness: 0.12,
      });
      materials.push(drlMat);
      const bar = new T.Mesh(
        new T.BoxGeometry(Math.max(0.7, spec.width * 0.56), 0.036, 0.03),
        drlMat,
      );
      bar.position.set(0, frontY + 0.06, frontZ - 0.01);
      body.add(bar);
    }
  }

  return {
    level: lightLvl,
    lx,
    frontY,
    frontZ,
    tailY,
    tailZ,
    brakeMat,
    revMat,
    turnLMat,
    turnRMat,
    beamMat,
    drlMat,
    lensGlowMat,
    beams,
    materials,
  };
}

export function carModel(spec) {
  const vehicle = new T.Group(),
    body = new T.Group();
  vehicle.rotation.order = "YXZ";
  body.rotation.order = "YXZ";
  vehicle.add(body);
  const m = makePalette(spec);

  switch (spec.model) {
    case "togg_t10x":
      buildToggT10X(body, spec, m);
      break;
    case "togg_t10f":
      buildToggT10F(body, spec, m);
      break;
    case "gt":
      buildSupercar(body, spec, m);
      break;
    case "roadster":
      buildRoadster(body, spec, m);
      break;
    case "muscle":
      buildMuscle(body, spec, m);
      break;
    case "taxi":
    case "police":
    case "limo":
      buildSedanService(body, spec, m);
      break;
    case "forklift":
      buildForklift(body, spec, m);
      break;
    case "tractor":
      buildTractor(body, spec, m);
      break;
    case "kart":
      buildKart(body, spec, m);
      break;
    case "buggy":
      buildBuggy(body, spec, m);
      break;
    case "pickup":
      buildPickup(body, spec, m);
      break;
    case "van":
      buildVan(body, spec, m);
      break;
    case "ambulance":
      buildAmbulance(body, spec, m);
      break;
    case "tow":
      buildTow(body, spec, m);
      break;
    case "truck":
      buildTruck(body, spec, m);
      break;
    case "fire":
      buildFire(body, spec, m);
      break;
    case "bus":
      buildBus(body, spec, m);
      break;
    case "semi":
      buildSemi(body, spec, m);
      break;
    case "retro":
      buildRetroSedan(body, spec, m);
      break;
    case "keivan":
      buildMinibus(body, spec, m);
      break;
    case "coupe_drift":
      buildDriftCoupe(body, spec, m);
      break;
    case "suv_lux":
      buildLuxSuv(body, spec, m);
      break;
    case "hyper":
      buildHypercar(body, spec, m);
      break;
    default:
      buildOriginalCar(body, spec, m);
      break;
  }

  if (
    spec.spoiler &&
    ![
      "kart",
      "forklift",
      "tractor",
      "truck",
      "semi",
      "bus",
      "fire",
      "tow",
      "van",
      "gt",
      "hyper",
    ].includes(spec.model)
  ) {
    const L = spec.length / 2;
    const isTallSuv = ["suv_lux", "togg_t10x", "pickup", "keivan", "ambulance"].includes(spec.model);
    const baseDeckY = isTallSuv ? 1.24 : 1.02;
    const wingMat = material("#202627", 0.45, 0.36);
    for (const s of [-1, 1]) {
      box(body, 0.04, 0.22, 0.12, s * (spec.width * 0.24), baseDeckY, -L + 0.24, wingMat);
      box(body, 0.03, 0.12, 0.24, s * (spec.width * 0.48), baseDeckY + 0.12, -L + 0.2, m.paint);
    }
    const blade = bevelBox(body, spec.width * 0.96, 0.04, 0.22, 0, baseDeckY + 0.12, -L + 0.2, wingMat, 0.015, 0.008);
    blade.rotation.x = 0.08;
  }

  mergeStatic(body);
  const lights = attachDynamicLights(body, spec);

  const customRim = spec.rimHex ? material(spec.rimHex, 0.68, 0.2) : null;
  const wheels = [];
  if (spec.model === "tractor") {
    const w = spec.width / 2;
    for (let side of [-1, 1]) {
      addWheel(vehicle, wheels, {
        x: side * (w - 0.14),
        y: 0.34,
        z: spec.wheelbase * 0.5,
        radius: 0.34,
        width: 0.24,
        side,
        steerDir: 1,
        spinScale: (spec.wheelR || 0.56) / 0.34,
        spokes: 5,
        lugged: true,
        rimColor: customRim || m.white,
        m,
      });
      addWheel(vehicle, wheels, {
        x: side * (w - 0.2),
        y: 0.66,
        z: -spec.wheelbase * 0.5,
        radius: 0.66,
        width: 0.42,
        side,
        steerDir: 0,
        spinScale: (spec.wheelR || 0.56) / 0.66,
        spokes: 6,
        lugged: true,
        rimColor: customRim || m.white,
        m,
      });
    }
  } else if (spec.model === "forklift") {
    const w = spec.width / 2;
    for (let side of [-1, 1]) {
      addWheel(vehicle, wheels, {
        x: side * (w - 0.08),
        y: 0.32,
        z: spec.wheelbase * 0.45,
        radius: 0.32,
        width: 0.22,
        side,
        steerDir: 0,
        spinScale: 1,
        spokes: 5,
        rimColor: customRim || m.dark,
        m,
      });
      addWheel(vehicle, wheels, {
        x: side * (w - 0.1),
        y: 0.25,
        z: -spec.wheelbase * 0.55,
        radius: 0.25,
        width: 0.18,
        side,
        steerDir: -1,
        spinScale: 0.3 / 0.25,
        spokes: 5,
        rimColor: m.dark,
        m,
      });
    }
  } else if (
    spec.model === "semi" ||
    spec.model === "truck" ||
    spec.model === "fire" ||
    spec.model === "tow"
  ) {
    addStandardWheels(vehicle, wheels, spec, m, {
      sixWheels: true,
      width: 0.28,
      inset: 0.1,
      spokes: 6,
      lugged: spec.model === "truck",
    });
  } else if (spec.model === "kart") {
    addStandardWheels(vehicle, wheels, spec, m, {
      radius: 0.22,
      width: 0.22,
      inset: 0.06,
      spokes: 5,
    });
  } else if (spec.model === "buggy" || spec.model === "pickup") {
    addStandardWheels(vehicle, wheels, spec, m, {
      width: 0.26,
      inset: 0.08,
      spokes: 6,
      lugged: true,
    });
  } else {
    addStandardWheels(vehicle, wheels, spec, m);
  }

  return { vehicle, body, wheels, lights };
}

export function roofHeight(spec) {
  switch (spec.model) {
    case "semi":
      return 2.75;
    case "bus":
    case "tractor":
    case "fire":
    case "truck":
      return 2.46;
    case "tow":
    case "ambulance":
      return 2.15;
    case "forklift":
    case "van":
    case "keivan":
      return 1.98;
    case "suv_lux":
      return 1.88;
    case "pickup":
      return 1.78;
    case "togg_t10x":
      return 1.7;
    case "buggy":
      return 1.46;
    case "coupe_drift":
      return 1.38;
    case "gt":
      return 1.26;
    case "hyper":
      return 1.22;
    case "roadster":
      return 1.3;
    case "kart":
      return 0.65;
    default:
      return 1.5;
  }
}

export function addRoofBasket(targetGroup, spec, count = 15) {
  const mountY = roofHeight(spec);
  const basketZ = spec.model === "tractor" ? -0.75 : -0.15;
  const basket = new T.Group();
  basket.position.set(0, mountY, basketZ);
  const frameMat = material("#2a3235", 0.45, 0.4);
  const woodMat = material("#9c7246", 0.05, 0.72);
  const railMat = material("#d89c3a", 0.25, 0.4);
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

  const melonSkin = material("#2f7d32", 0.05, 0.48);
  const melonStripe = material("#76c84d", 0.05, 0.52);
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
  const tw = spec.width || 1.95;
  const tl = spec.length || 3.4;
  const vehicle = new T.Group();
  const body = new T.Group();
  vehicle.rotation.order = "YXZ";
  body.rotation.order = "YXZ";
  vehicle.add(body);

  const steel = material("#3b4446", 0.55, 0.4);
  const chrome = material("#c9d2d4", 0.82, 0.18);
  const deck = material("#685038", 0.08, 0.72);
  const paint = clearcoatMat(spec.color || "#d89c3a");
  const stripe = material("#e8ecf0", 0.1, 0.5);

  bevelBox(body, tw, 0.14, tl, 0, 0.36, 0, steel, 0.025, 0.012);
  box(body, tw - 0.12, 0.06, tl - 0.12, 0, 0.45, 0, deck);
  for (const s of [-1, 1]) {
    bevelBox(body, 0.08, 0.46, tl, s * (tw * 0.5 - 0.04), 0.65, 0, paint, 0.02, 0.01);
    box(body, 0.09, 0.07, tl * 0.85, s * (tw * 0.5 - 0.03), 0.52, 0, stripe);
    for (let pz = -tl * 0.38; pz <= tl * 0.38; pz += tl * 0.38) {
      box(body, 0.1, 0.48, 0.07, s * (tw * 0.5 - 0.03), 0.65, pz, steel);
    }
    fenderArch(body, s * (tw * 0.5 + 0.01), 0.36, -tl * 0.14, 0.41, 0.055, steel);
  }
  bevelBox(body, tw, 0.46, 0.08, 0, 0.65, tl * 0.5 - 0.04, paint, 0.02, 0.01);
  bevelBox(body, tw, 0.34, 0.08, 0, 0.59, -tl * 0.5 + 0.04, paint, 0.02, 0.01);
  // Cargo crate + ratchet tie-down straps
  bevelBox(body, tw * 0.68, 0.55, tl * 0.52, 0, 0.75, -0.1, material("#9a734a", 0.05, 0.7), 0.03, 0.015);
  for (const sz of [-0.45, 0.25]) {
    box(body, tw * 0.71, 0.57, 0.05, 0, 0.75, sz, material("#d89c3a", 0.1, 0.6));
  }
  const tongueZ = tl * 0.5;
  beam(body, [-0.42, 0.35, tongueZ], [0, 0.38, tongueZ + 0.68], 0.045, steel);
  beam(body, [0.42, 0.35, tongueZ], [0, 0.38, tongueZ + 0.68], 0.045, steel);
  cyl(body, 0.09, 0.09, 0.08, 12, 0, 0.38, tongueZ + 0.68, chrome);
  // Retracted jockey jack wheel post on tongue
  cyl(body, 0.032, 0.032, 0.35, 8, 0.1, 0.5, tongueZ + 0.35, chrome);

  mergeStatic(body);

  const brakeMat = new T.MeshStandardMaterial({
    color: "#9e1414",
    emissive: "#ff1f1f",
    emissiveIntensity: 0.4,
    roughness: 0.22,
  });
  const turnLMat = new T.MeshStandardMaterial({
    color: "#c9851e",
    emissive: "#ff9d00",
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const turnRMat = new T.MeshStandardMaterial({
    color: "#c9851e",
    emissive: "#ff9d00",
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  for (const s of [-1, 1]) {
    const bm = new T.Mesh(new T.BoxGeometry(0.24, 0.08, 0.03), brakeMat);
    bm.position.set(s * (tw * 0.32), 0.44, -tl * 0.5 - 0.015);
    const tm = new T.Mesh(
      new T.BoxGeometry(0.11, 0.08, 0.03),
      s > 0 ? turnLMat : turnRMat,
    );
    tm.position.set(s * (tw * 0.44), 0.44, -tl * 0.5 - 0.015);
    body.add(bm, tm);
  }

  const wheels = [];
  const wPalette = makePalette({ ...spec, lights: 0 });
  for (const s of [-1, 1]) {
    addWheel(vehicle, wheels, {
      x: s * (tw * 0.5 + 0.02),
      y: 0.34,
      z: -tl * 0.14,
      radius: 0.34,
      width: 0.2,
      side: s,
      steerDir: 0,
      spinScale: 1,
      spokes: 5,
      rimColor: wPalette.white,
      m: wPalette,
    });
  }

  return {
    vehicle,
    body,
    wheels,
    lights: {
      brakeMat,
      turnLMat,
      turnRMat,
      materials: [brakeMat, turnLMat, turnRMat],
    },
  };
}

export function buildGhostCar(spec) {
  const mdl = carModel({ ...spec, lights: 0 });
  const ghostMat = new T.MeshBasicMaterial({
    color: "#b8ff52",
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  mdl.vehicle.traverse((o) => {
    if (o.isMesh) {
      o.material = ghostMat;
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return { ...mdl, ghostMat };
}
