import * as T from "three";
import {
  material,
  box,
  cyl,
  beam,
  mesh,
  mergeStatic,
  carModel,
} from "./model.js";
import { clamp } from "./course.js";
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const canvas = (w, h) => {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
function surfaceTex(c) {
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function roadArt(course) {
  const b = course.box,
    ww = b.maxX - b.minX,
    dd = b.maxZ - b.minZ,
    sc = Math.min(48, 1900 / Math.max(ww, dd));
  let c = canvas(Math.ceil(ww * sc), Math.ceil(dd * sc)),
    ctx = c.getContext("2d"),
    r = rng(412 + course.i),
    im = ctx.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      let j = (y * c.width + x) * 4;
      const t =
        (r() - 0.5) * 14 +
        Math.sin(x * 0.013 + y * 0.017) * 1.4 +
        Math.sin(x * 0.003 - y * 0.009) * 2;
      im.data[j] = 89 + t;
      im.data[j + 1] = 95 + t;
      im.data[j + 2] = 93 + t;
      im.data[j + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  ctx.setTransform(
    c.width / ww,
    0,
    0,
    c.height / dd,
    (-b.minX * c.width) / ww,
    (-b.minZ * c.height) / dd,
  );
  function path(points) {
    ctx.beginPath();
    points.forEach((p, j) => (j ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)));
  }
  // Aggregate, repair seams and old black arcs underneath the fresh paint.
  for (let i = 0; i < 25; i++) {
    let x = b.minX + r() * ww,
      z = b.minZ + r() * dd;
    ctx.beginPath();
    ctx.moveTo(x, z);
    for (let j = 0; j < 9; j++) {
      x += (r() - 0.45) * 0.9;
      z += (r() - 0.24) * 0.64;
      ctx.lineTo(x, z);
    }
    ctx.lineWidth = 0.016 + r() * 0.018;
    ctx.strokeStyle = "rgba(17,27,26,.29)";
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    let x = b.minX + r() * ww,
      z = b.minZ + r() * dd,
      radius = 2 + r() * 5,
      a = r() * 6,
      end = a + 0.4 + r();
    ctx.strokeStyle = "rgba(29,33,32,.16)";
    ctx.lineWidth = 0.17;
    for (let k of [0, 1.58]) {
      ctx.beginPath();
      ctx.arc(x, z, radius + k, a, end);
      ctx.stroke();
    }
  }
  let runway = [
    course.at(-3.5),
    ...course.path,
    course.at(course.distance + 3.6),
  ];
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  path(runway);
  ctx.strokeStyle = "rgba(34,41,42,.31)";
  ctx.lineWidth = course.half * 2 + 0.17;
  ctx.stroke();
  for (let side of [-1, 1]) {
    path(
      runway.map((p) => ({
        x: p.x + Math.cos(p.h) * course.half * side,
        z: p.z - Math.sin(p.h) * course.half * side,
      })),
    );
    ctx.lineWidth = 0.075;
    ctx.strokeStyle = "rgba(229,231,210,.61)";
    ctx.stroke();
  }
  // Exterior hatching, white edge lines and drain covers.
  ctx.strokeStyle = "#cec4a0";
  ctx.lineWidth = 0.11;
  ctx.strokeRect(b.minX + 0.44, b.minZ + 0.41, ww - 0.88, dd - 0.82);
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.minX + 0.62, b.minZ + 0.6, 1.2, dd - 1.2);
  ctx.clip();
  ctx.strokeStyle = "rgba(225,186,79,.58)";
  ctx.lineWidth = 0.24;
  for (let z = b.minZ - 2; z < b.maxZ + 1; z += 1.05) {
    ctx.beginPath();
    ctx.moveTo(b.minX + 0.49, z);
    ctx.lineTo(b.minX + 2.1, z + 1.6);
    ctx.stroke();
  }
  ctx.restore();
  for (let z = b.minZ + 3; z < b.maxZ - 1; z += 6.4) {
    ctx.fillStyle = "#363d3b";
    ctx.fillRect(b.maxX - 1.32, z, 0.54, 1.07);
    ctx.fillStyle = "#737a73";
    for (let j = 0; j < 9; j++)
      ctx.fillRect(b.maxX - 1.27, z + 0.05 + j * 0.115, 0.44, 0.034);
  }
  // Tiny guide chevrons face in the correct direction along each curve.
  for (let s = 3.5; s < course.distance - 4; s += 4.0) {
    let p = course.at(s);
    ctx.save();
    ctx.translate(p.x, p.z);
    ctx.rotate(-p.h);
    ctx.strokeStyle = "rgba(232,236,215,.75)";
    ctx.lineWidth = 0.115;
    ctx.beginPath();
    ctx.moveTo(-0.46, -0.37);
    ctx.lineTo(0, 0.15);
    ctx.lineTo(0.46, -0.37);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0, 2.85);
  ctx.fillStyle = "rgba(225,229,210,.75)";
  const ts = 0.26;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 18; i++)
      if ((i + j) % 2 === 0) ctx.fillRect((i - 9) * ts, j * ts, ts, ts);
  ctx.font = "bold .51px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("START  /  " + String(course.i + 1).padStart(2, "0"), 0, 1.2);
  ctx.restore();
  const g = course.goal;
  ctx.save();
  ctx.translate(g.x, g.z);
  ctx.rotate(Math.PI - g.h);
  ctx.fillStyle = "rgba(166,216,59,.29)";
  ctx.fillRect(-g.width / 2, -g.length / 2, g.width, g.length);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-g.width / 2, -g.length / 2, g.width, g.length);
  ctx.clip();
  ctx.strokeStyle = "rgba(209,248,100,.17)";
  ctx.lineWidth = 0.1;
  for (let t = -9; t < 9; t += 0.65) {
    ctx.beginPath();
    ctx.moveTo(-3, t);
    ctx.lineTo(3, t + 6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#d5fc61";
  ctx.lineWidth = 0.12;
  ctx.strokeRect(-g.width / 2, -g.length / 2, g.width, g.length);
  ctx.lineWidth = 0.21;
  for (let a of [-1, 1])
    for (let b of [-1, 1]) {
      let x = (a * g.width) / 2,
        z = (b * g.length) / 2;
      ctx.beginPath();
      ctx.moveTo(x - a * 0.62, z);
      ctx.lineTo(x, z);
      ctx.lineTo(x, z - b * 0.65);
      ctx.stroke();
    }
  ctx.fillStyle = "#d9f795";
  ctx.textAlign = "center";
  ctx.font = "bold 2.4px sans-serif";
  ctx.fillText("P", 0, 0.71);
  ctx.font = "bold .30px monospace";
  ctx.fillText("P A R K  /  " + String(course.i + 1).padStart(2, "0"), 0, 1.43);
  ctx.restore();
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = i % 2 ? "rgba(44,44,41,.13)" : "rgba(214,223,208,.08)";
    ctx.fillRect(
      b.minX + r() * ww,
      b.minZ + r() * dd,
      0.015 + r() * 0.035,
      0.014 + r() * 0.029,
    );
  }
  return c;
}
function signTexture(title, sub, dark = true) {
  let c = canvas(768, 184),
    p = c.getContext("2d");
  p.fillStyle = dark ? "#273235" : "#b9c1b8";
  p.fillRect(0, 0, 768, 184);
  p.fillStyle = "#c9ef5a";
  p.fillRect(20, 29, 10, 127);
  p.fillStyle = dark ? "#e5eadf" : "#293a3b";
  p.font = "italic bold 88px sans-serif";
  p.fillText(title, 48, 106);
  p.font = "bold 24px monospace";
  p.fillText(sub, 52, 149);
  return surfaceTex(c);
}
export class View3D {
  constructor(holder) {
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-label", "Üç boyutlu sürüş parkuru");
    const gl = this.el.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL 2 unavailable");
    this.r = new T.WebGLRenderer({
      canvas: this.el,
      context: gl,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    holder.append(this.el);
    this.holder = holder;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.r.toneMapping = T.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.08;
    this.cam = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 240);
    this.look = new T.Vector3();
    this.clock = 0;
    this.shake = 0;
    this.savedMaterials = [];
  }
  disposeLevel() {
    if (!this.scene) return;
    const geos = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.isInstancedMesh) o.dispose();
    });
    geos.forEach((g) => g.dispose());
    for (const m of this.savedMaterials) {
      m.map?.dispose();
      m.dispose();
    }
    this.savedMaterials = [];
    this.sun?.shadow?.map?.dispose();
    this.scene.clear();
  }
  load(course, car, art) {
    this.disposeLevel();
    this.course = course;
    this.scene = new T.Scene();
    const scene = this.scene,
      b = course.box,
      ww = b.maxX - b.minX,
      dd = b.maxZ - b.minZ,
      cx = (b.minX + b.maxX) / 2,
      cz = (b.minZ + b.maxZ) / 2;
    scene.background = new T.Color("#a4b6b4");
    scene.fog = new T.Fog("#a4b6b4", 60, 132);
    scene.add(new T.HemisphereLight("#eff8ff", "#9b9b7f", 1.85));
    this.sun = new T.DirectionalLight("#fff1d5", 3.12);
    this.sun.position.set(cx - 16, 34, cz + 9);
    this.sun.target.position.set(cx, 0, cz);
    scene.add(this.sun, this.sun.target);
    this.sun.castShadow = true;
    const span = Math.max(ww, dd) * 0.66 + 6;
    Object.assign(this.sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 0.1,
      far: 100,
    });
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.normalBias = 0.022;
    this.sun.shadow.bias = -0.00027;
    let cloud = new T.DirectionalLight("#c1e1f7", 0.52);
    cloud.position.set(7, 6, -10);
    scene.add(cloud);
    let staticG = new T.Group();
    scene.add(staticG);
    const charcoal = material("#394747"),
      steel = material("#8e9b96", 0.35, 0.48),
      cream = material("#a7ada4"),
      ochre = material("#cbab4a"),
      black = material("#414844"),
      cement = material("#929b92"),
      asphalt = material("#737c72"),
      blue = material("#4c656b"),
      fence = material("#5e706d", 0.33, 0.5);
    const slab = canvas(512, 512),
      sl = slab.getContext("2d"),
      rsl = rng(4801),
      pixels = sl.createImageData(512, 512);
    for (let j = 0; j < pixels.data.length; j += 4) {
      const q = (rsl() - 0.5) * 12;
      pixels.data[j] = 101 + q;
      pixels.data[j + 1] = 112 + q;
      pixels.data[j + 2] = 110 + q;
      pixels.data[j + 3] = 255;
    }
    sl.putImageData(pixels, 0, 0);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        sl.fillStyle = `rgba(32,42,42,${rsl() * 0.07})`;
        sl.fillRect(128 * i, 128 * j, 128, 128);
        sl.fillStyle = "#414c4a";
        sl.fillRect(128 * i, 128 * j, 0.9, 128);
        sl.fillRect(128 * i, 128 * j, 128, 0.9);
        sl.fillStyle = "#8a9185";
        sl.fillRect(128 * i + 1, 128 * j, 0.6, 128);
      }
    const tile = surfaceTex(slab);
    tile.wrapS = tile.wrapT = T.RepeatWrapping;
    tile.repeat.set(13, 13);
    const tiled = new T.MeshStandardMaterial({ map: tile, roughness: 0.97 });
    this.savedMaterials.push(tiled);
    const apron = mesh(
      scene,
      new T.PlaneGeometry(250, 250),
      tiled,
      cx,
      -0.301,
      cz,
    );
    apron.rotation.x = -Math.PI / 2;
    apron.castShadow = false;
    box(staticG, ww + 0.42, 0.32, dd + 0.42, cx, -0.18, cz, cement);
    const rm = new T.MeshStandardMaterial({
      map: surfaceTex(art),
      roughness: 0.97,
      metalness: 0.035,
    });
    this.savedMaterials.push(rm);
    let floor = mesh(scene, new T.PlaneGeometry(ww, dd), rm, cx, 0.007, cz);
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;
    // Rubber-and-concrete edging, safety rails, planters and warm industrial scenery.
    for (let side of [-1, 1]) {
      let x = side < 0 ? b.minX : b.maxX;
      for (let j = 0, n = Math.ceil(dd / 1.5); j < n; j++)
        box(
          staticG,
          0.29,
          0.205,
          dd / n - 0.012,
          x,
          0.078,
          b.minZ + ((j + 0.5) * dd) / n,
          (j + Math.max(0, side)) % 5 < 2 ? ochre : cream,
        );
      let z = side < 0 ? b.minZ : b.maxZ;
      for (let j = 0, n = Math.ceil(ww / 1.5); j < n; j++)
        box(
          staticG,
          ww / n - 0.012,
          0.205,
          0.29,
          b.minX + ((j + 0.5) * ww) / n,
          0.078,
          z,
          j % 5 < 2 ? ochre : cream,
        );
    }
    function rail(x1, z1, x2, z2) {
      let len = Math.hypot(x2 - x1, z2 - z1);
      let n = Math.ceil(len / 3.05);
      for (let i = 0; i <= n; i++) {
        let t = i / n;
        box(
          staticG,
          0.103,
          0.91,
          0.14,
          x1 + (x2 - x1) * t,
          0.32,
          z1 + (z2 - z1) * t,
          steel,
        );
      }
      for (let y of [0.35, 0.65])
        beam(staticG, [x1, y, z1], [x2, y, z2], 0.073, steel, 5);
    }
    rail(b.minX - 0.65, b.minZ - 1.0, b.maxX + 0.4, b.minZ - 1.0);
    rail(b.minX - 0.65, b.minZ - 1, b.minX - 0.65, b.maxZ - 0.35);
    function barrier(x, z, ang = 0) {
      let g = new T.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ang;
      staticG.add(g);
      box(g, 3.55, 0.23, 0.75, 0, 0.005, 0, cement);
      box(g, 3.43, 0.51, 0.52, 0, 0.37, 0, cream);
      for (let i = -2; i < 3; i++) {
        let st = box(g, 0.22, 0.45, 0.024, i * 0.62, 0.38, 0.268, ochre);
        st.rotation.z = -0.23;
      }
    }
    for (let x = b.minX + 1.6; x < b.maxX + 0.8; x += 4.3)
      barrier(x, b.maxZ + 2.1);
    for (let z = b.minZ + 2.3; z < b.maxZ; z += 4.5)
      barrier(b.maxX + 2.05, z, Math.PI / 2);
    // A low warehouse and roll-up doors beyond the far edge.
    let hz = b.minZ - 8.6,
      hw = Math.max(ww + 14, 28),
      hh = 4.55;
    box(staticG, hw, hh, 8.0, cx, hh / 2 - 0.34, hz, cement);
    box(staticG, hw + 0.5, 0.24, 8.38, cx, hh - 0.22, hz, charcoal);
    for (let i = -1; i <= 1; i++) {
      let x = cx + i * hw * 0.31;
      box(staticG, hw * 0.27, 3.4, 0.14, x, 1.54, hz + 4.09, charcoal);
      box(staticG, hw * 0.255, 3.13, 0.12, x, 1.5, hz + 4.18, blue);
      for (let j = 0; j < 14; j++)
        box(
          staticG,
          hw * 0.253,
          0.034,
          0.041,
          x,
          0.03 + j * 0.221,
          hz + 4.25,
          fence,
        );
      box(staticG, hw * 0.26, 0.103, 0.2, x, 3.45, hz + 4.18, ochre);
      for (let s of [-1, 1]) {
        cyl(
          staticG,
          0.095,
          0.115,
          0.86,
          8,
          x + s * hw * 0.145,
          0.19,
          hz + 4.83,
          ochre,
        );
        cyl(
          staticG,
          0.1,
          0.104,
          0.16,
          8,
          x + s * hw * 0.145,
          0.35,
          hz + 4.83,
          black,
        );
      }
    }
    for (let j = -hw / 2 + 0.9; j < hw / 2; j += 2.2)
      box(staticG, 0.052, 0.065, 8.24, cx + j, hh - 0.07, hz, steel);
    for (let j of [-1, 0, 1]) {
      let x = cx + j * hw * 0.27;
      box(staticG, 3.2, 0.21, 1.53, x, hh + 0.02, hz, cream);
      box(staticG, 3.04, 0.08, 1.37, x, hh + 0.165, hz, blue);
      for (let a of [-1, 1])
        box(staticG, 0.052, 0.09, 1.37, x + a * 0.51, hh + 0.2, hz, fence);
    }
    let signMat = new T.MeshStandardMaterial({
      map: signTexture(
        "PARKSHIFT",
        "DRIVING LAB  //  " + String(course.i + 1).padStart(2, "0"),
      ),
      roughness: 0.85,
    });
    this.savedMaterials.push(signMat);
    mesh(scene, new T.PlaneGeometry(6.25, 1.5), signMat, cx, 4.9, hz + 4.25);
    box(staticG, 6.45, 1.66, 0.14, cx, 4.9, hz + 4.17, charcoal);
    function container(x, z, len, col) {
      box(staticG, 2.35, 2.5, len, x, 1.02, z, col);
      for (let i = 0; i < len; i += 0.34) {
        box(staticG, 0.09, 2.35, 0.09, x + 1.19, 1.04, z - len / 2 + i, col);
        box(staticG, 0.09, 2.35, 0.09, x - 1.19, 1.04, z - len / 2 + i, col);
      }
      box(staticG, 2.44, 0.11, len + 0.1, x, 2.31, z, steel);
      for (let s of [-1, 1])
        box(
          staticG,
          0.065,
          2.25,
          0.12,
          x + s * 0.56,
          1.04,
          z + len / 2 + 0.032,
          steel,
        );
    }
    container(b.minX - 4.0, cz + 1.7, 6.7, blue);
    container(b.minX - 6.7, cz - 2.0, 6.7, material("#92745c"));
    const tiremat = material("#3a403c");
    for (let j = 0; j < 4; j++) {
      let x = b.maxX + 3.7,
        z = b.minZ + 1.2 + j * 1.02;
      for (let k = 0; k < 2 + (j % 2); k++) {
        let t = mesh(
          staticG,
          new T.TorusGeometry(0.365, 0.14, 7, 13),
          tiremat,
          x,
          k * 0.246 - 0.07,
          z,
        );
        t.rotation.x = Math.PI / 2;
      }
    }
    function mast(x, z, h) {
      box(staticG, 0.57, 0.29, 0.57, x, -0.06, z, cement);
      cyl(staticG, 0.066, 0.105, h, 7, x, h / 2 - 0.11, z, steel);
      beam(staticG, [x, h - 0.17, z], [x + 1.14, h + 0.08, z], 0.064, steel);
      box(staticG, 0.71, 0.135, 0.38, x + 1.16, h + 0.04, z, charcoal);
      box(staticG, 0.55, 0.039, 0.29, x + 1.16, h - 0.044, z, cream);
    }
    mast(b.minX - 1.8, b.minZ + 2.2, 6.2);
    mast(b.maxX + 1.4, b.minZ + 1.4, 6.2);
    mast(b.minX - 1.95, b.maxZ - 0.2, 6.2);
    // Distant tree crowns soften the skyline, not the playable boundaries.
    let rr = rng(670 + course.i);
    for (let i = 0; i < 14; i++) {
      let x = i < 8 ? b.minX - 11 - rr() * 8 : b.maxX + 8 + rr() * 6,
        z = b.minZ - 3 + rr() * (dd + 7),
        h = 2.7 + rr() * 1.5;
      cyl(staticG, 1.36, 1.4, 0.2, 8, x, -0.205, z, cement);
      cyl(staticG, 1.23, 1.26, 0.05, 8, x, -0.078, z, material("#657766"));
      cyl(staticG, 0.16, 0.26, h, 6, x, h / 2 - 0.35, z, material("#716957"));
      let g = mesh(
        staticG,
        new T.IcosahedronGeometry(1, 0),
        material(i % 2 ? "#687d65" : "#79896f"),
        x,
        h,
        z,
      );
      g.scale.set(1.7 + rr(), 1.8 + rr(), 1.65 + rr());
    }
    mergeStatic(staticG);
    this.coneParts = [];
    let n = course.cones.length,
      orange = material("#f58035", 0.06, 0.52),
      cw = material("#f3edd6", 0.1, 0.41),
      base = material("#514b3e");
    const parts = [
      [new T.BoxGeometry(0.57, 0.073, 0.57), base, 0.046],
      [new T.BoxGeometry(0.5, 0.075, 0.5), orange, 0.099],
      [new T.CylinderGeometry(0.035, 0.232, 0.72, 12), orange, 0.47],
      [new T.CylinderGeometry(0.103, 0.132, 0.11, 12), cw, 0.534],
      [new T.CylinderGeometry(0.167, 0.193, 0.099, 12), cw, 0.322],
    ];
    for (let [geo, mat, y] of parts) {
      let inst = new T.InstancedMesh(geo, mat, n);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      scene.add(inst);
      this.coneParts.push({ inst, y });
    }
    this.coneDummy = new T.Object3D();
    this.updateCones(null);
    this.car = carModel(car);
    scene.add(this.car.vehicle);
    let sh = canvas(128, 256),
      sp = sh.getContext("2d");
    sp.scale(128, 256);
    let gr = sp.createRadialGradient(0.5, 0.5, 0.18, 0.5, 0.5, 0.5);
    gr.addColorStop(0, "rgba(2,8,8,.62)");
    gr.addColorStop(0.55, "rgba(2,8,8,.44)");
    gr.addColorStop(1, "rgba(2,8,8,0)");
    sp.fillStyle = gr;
    sp.fillRect(0, 0, 1, 1);
    let sm = new T.MeshBasicMaterial({
      map: surfaceTex(sh),
      transparent: true,
      depthWrite: false,
    });
    this.savedMaterials.push(sm);
    this.blob = mesh(
      this.car.vehicle,
      new T.PlaneGeometry(car.width * 1.5, car.length * 1.3),
      sm,
      0,
      0.028,
      0,
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.castShadow = false;
    this.blob.receiveShadow = false;
    this.resetCam = true;
    this.shake = 0;
    this.resize();
  }
  updateCones(drive) {
    const d = this.coneDummy;
    for (let o of this.course.cones) {
      let t =
        drive && drive.hits.has(o.id) ? drive.time - drive.hits.get(o.id) : 2;
      let tilt = t < 0.7 ? Math.sin(t * 24) * Math.exp(-t * 5) * 0.44 : 0;
      for (let p of this.coneParts) {
        d.rotation.set(tilt, 0, tilt * 0.62);
        d.position.set(o.x - p.y * tilt * 0.58, p.y + 0.005, o.z + p.y * tilt);
        d.updateMatrix();
        p.inst.setMatrixAt(o.id, d.matrix);
      }
    }
    for (let p of this.coneParts) p.inst.instanceMatrix.needsUpdate = true;
  }
  resize() {
    const r = this.holder.getBoundingClientRect();
    this.width = Math.max(r.width, 2);
    this.height = Math.max(r.height, 2);
    this.r.setSize(this.width, this.height, false);
    this.aspect = this.width / this.height;
    this.resetCam = true;
  }
  render(drive, dt, overview) {
    if (!this.width || !this.scene) return;
    if (
      this.resetCam ||
      overview !== this.lastOverview ||
      Math.abs(drive.v) > 0.005 ||
      this.shake > 0.001 ||
      Math.abs((this.oldSteer || 0) - drive.steering) > 0.0001
    )
      this.idle = 0;
    else this.idle = (this.idle || 0) + dt;
    this.oldSteer = drive.steering;
    this.lastOverview = overview;
    if (this.idle > 2.8) return;
    const p = this.car;
    p.vehicle.position.set(drive.x, 0.03, drive.z);
    p.vehicle.rotation.y = drive.h;
    p.body.rotation.z = drive.roll;
    p.body.rotation.x = drive.pitch;
    for (let w of p.wheels) {
      w.parent.rotation.y = w.front ? drive.steering : 0;
      w.wh.rotation.x = drive.rotation;
    }
    this.updateCones(drive);
    let b = this.course.box,
      g = this.course.goal;
    const asp = this.aspect;
    let tx = drive.x + clamp((g.x - drive.x) * 0.26, -3.95, 3.95),
      tz = drive.z + clamp((g.z - drive.z) * 0.26, -3.95, 3.95);
    let targetSpan = asp > 1.2 ? 18.4 : Math.max(22.7, 16 / asp);
    if (overview) {
      tx = (b.minX + b.maxX) / 2;
      tz = (b.minZ + b.maxZ) / 2;
      let w = b.maxX - b.minX + 1.9,
        h = b.maxZ - b.minZ + 1.9;
      targetSpan =
        Math.max(
          (w * 0.827 + h * 0.561) / asp,
          (w * 0.561 + h * 0.827) * 0.777,
        ) * 1.09;
    }
    let f = this.resetCam ? 1 : 1 - Math.exp(-dt * 4.5);
    this.resetCam = false;
    this.look.lerp(new T.Vector3(tx, 0, tz), f);
    this.span =
      (this.span || targetSpan) + (targetSpan - (this.span || targetSpan)) * f;
    const s = this.span / 2;
    this.cam.left = -s * asp;
    this.cam.right = s * asp;
    this.cam.top = s;
    this.cam.bottom = -s;
    this.cam.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 2.7);
    this.clock += dt;
    this.cam.position.copy(this.look).add(new T.Vector3(18, 29, 26.5));
    this.cam.position.x += Math.sin(this.clock * 73) * this.shake * 0.18;
    this.cam.lookAt(this.look);
    this.cam.updateMatrixWorld();
    this.r.render(this.scene, this.cam);
  }
  hit() {
    this.shake = 1;
  }
}
// Canvas2D mode shares the exact collision model and artwork. No WebGL requirement.
export class View2D {
  constructor(holder) {
    this.holder = holder;
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-label", "Kuşbakışı sürüş parkuru");
    holder.append(this.el);
    this.ctx = this.el.getContext("2d");
  }
  load(course, car, art) {
    this.course = course;
    this.car = car;
    this.art = art;
    this.x = 0;
    this.z = 0;
    this.reset = true;
    this.resize();
  }
  resize() {
    let r = this.holder.getBoundingClientRect();
    this.w = Math.max(2, r.width);
    this.h = Math.max(2, r.height);
    this.dpr = Math.min(devicePixelRatio, 1.65);
    this.el.width = this.w * this.dpr;
    this.el.height = this.h * this.dpr;
    this.reset = true;
  }
  render(d, dt, overview) {
    let p = this.ctx,
      c = this.course,
      b = c.box,
      g = c.goal,
      w = b.maxX - b.minX,
      h = b.maxZ - b.minZ,
      s = overview
        ? Math.min(this.w / (w + 3), this.h / (h + 3))
        : Math.min(this.h / 21, this.w / 16.5);
    let tx = overview
        ? (b.minX + b.maxX) / 2
        : d.x + clamp((g.x - d.x) * 0.22, -3, 3),
      tz = overview
        ? (b.minZ + b.maxZ) / 2
        : d.z + clamp((g.z - d.z) * 0.22, -3, 3);
    let smooth = this.reset ? 1 : 1 - Math.exp(-dt * 4.5);
    this.reset = false;
    this.x += (tx - this.x) * smooth;
    this.z += (tz - this.z) * smooth;
    p.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    p.fillStyle = "#79827c";
    p.fillRect(0, 0, this.w, this.h);
    p.translate(this.w / 2, this.h / 2);
    p.scale(s, s);
    p.translate(-this.x, -this.z);
    p.fillStyle = "#c3c4b2";
    p.fillRect(b.minX - 0.26, b.minZ - 0.26, w + 0.52, h + 0.52);
    p.drawImage(this.art, b.minX, b.minZ, w, h);
    for (let o of c.cones) {
      p.fillStyle = "rgba(13,20,18,.26)";
      p.beginPath();
      p.ellipse(o.x + 0.16, o.z + 0.15, 0.37, 0.22, 0.44, 0, 6.3);
      p.fill();
      p.fillStyle = "#614d37";
      p.fillRect(o.x - 0.27, o.z - 0.25, 0.54, 0.5);
      p.fillStyle = "#f68c36";
      p.beginPath();
      p.arc(o.x, o.z - 0.012, 0.235, 0, 6.3);
      p.fill();
      p.fillStyle = "#fff1d1";
      p.beginPath();
      p.arc(o.x - 0.02, o.z - 0.048, 0.158, 0, 6.3);
      p.fill();
      p.fillStyle = "#ef893a";
      p.beginPath();
      p.arc(o.x - 0.032, o.z - 0.073, 0.081, 0, 6.3);
      p.fill();
    }
    p.save();
    p.translate(d.x, d.z);
    p.rotate(-d.h);
    let hw = this.car.width / 2,
      hl = this.car.length / 2;
    function rr(x, y, w, h, r, col) {
      p.fillStyle = col;
      p.beginPath();
      p.roundRect(x, y, w, h, r);
      p.fill();
    }
    rr(-hw + 0.1, -hl + 0.18, hw * 2, hl * 2, 0.24, "rgba(8,15,15,.43)");
    for (let side of [-1, 1])
      for (let e of [-1, 1])
        rr(side * hw - 0.09, e * hl * 0.57 - 0.31, 0.21, 0.62, 0.07, "#171c1c");
    rr(-hw, -hl, hw * 2, hl * 2, 0.23, this.car.color);
    rr(-hw * 0.89, -hl + 0.09, hw * 1.78, 0.11, 0.04, "#202828");
    rr(-0.58, hl - 0.106, 1.16, 0.105, 0.03, "#242b2a");
    for (let k of [-1, 1]) {
      rr(k * 0.22 - 0.11, -hl + 0.15, 0.22, hl * 2 - 0.3, 0.02, "#26302c");
      rr(k * hw * 0.73 - 0.14, hl - 0.221, 0.29, 0.125, 0.03, "#edffe8");
      rr(k * hw * 0.68 - 0.18, -hl + 0.108, 0.36, 0.08, 0.02, "#c74b37");
    }
    rr(-hw * 0.84, -hl * 0.59, hw * 1.68, hl * 0.98, 0.21, "#293d45");
    rr(-hw * 0.72, -hl * 0.4, hw * 1.44, hl * 0.49, 0.1, this.car.color);
    for (let k of [-1, 1])
      rr(k * 0.22 - 0.11, -hl * 0.395, 0.22, hl * 0.48, 0.012, "#29312f");
    rr(-hw * 0.94, -hl + 0.2, hw * 1.88, 0.18, 0.04, "#2a302c");
    p.restore();
  }
  hit() {}
}
export function createView(holder) {
  try {
    return new View3D(holder);
  } catch (e) {
    console.info("PARKSHIFT: 2B uyumluluk görünümü etkin.");
    holder.replaceChildren();
    return new View2D(holder);
  }
}
