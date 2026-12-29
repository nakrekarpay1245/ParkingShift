import * as T from "three";
import { Effects } from "./vfx.js";
import { parkingState } from "./assist.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  material,
  box,
  cyl,
  beam,
  mesh,
  mergeStatic,
  carModel,
  roofHeight,
  addRoofBasket,
  buildTrailerModel,
  buildGhostCar,
} from "./model.js";
import { CARS, clamp } from "./course.js";

const isSoftwareGl = (() => {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();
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
      im.data[j] = (course.ice ? 128 : 89) + t;
      im.data[j + 1] = (course.ice ? 156 : 95) + t;
      im.data[j + 2] = (course.ice ? 176 : 93) + t;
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
  if (!course.plaza) {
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
  } else if (course.mode === "race" && course.race?.loop) {
    // Grass/gravel track apron and continuous circuit racing ribbon
    ctx.fillStyle = "#3f4c3d";
    ctx.fillRect(b.minX, b.minZ, ww, dd);
    const loopPts = [...course.race.loop, course.race.loop[0]];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    path(loopPts);
    ctx.strokeStyle = "#b84336";
    ctx.lineWidth = 14.6;
    ctx.stroke();
    path(loopPts);
    ctx.strokeStyle = "#e8ece0";
    ctx.lineWidth = 13.4;
    ctx.stroke();
    path(loopPts);
    ctx.strokeStyle = "#3b4244";
    ctx.lineWidth = 12.6;
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([2.2, 2.2]);
    ctx.strokeStyle = "rgba(236,240,224,.38)";
    ctx.lineWidth = 0.16;
    path(loopPts);
    ctx.stroke();
    ctx.restore();
    // Checkered Start / Finish line at pts[0]
    const p0 = course.race.loop[0];
    ctx.save();
    ctx.translate(p0.x, p0.z);
    ctx.rotate(-p0.h);
    const hw = Math.min(6.5, (course.race.halfW || 8.0) - 0.8);
    const cellW = (hw * 2) / 20;
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? "#f0f4e8" : "#1c2224";
        ctx.fillRect(-hw + i * cellW, -0.6 + j * 0.6, cellW, 0.6);
      }
    }
    ctx.restore();
  } else if (course.mode === "drag" && course.drag) {
    // Twin-lane quarter-km drag strip with launch pads and distance ticks
    ctx.fillStyle = "#343b3d";
    ctx.fillRect(-8.5, b.minZ + 2, 17, dd - 4);
    ctx.strokeStyle = "rgba(240,244,228,.75)";
    ctx.lineWidth = 0.24;
    ctx.strokeRect(-8.2, course.drag.finishZ - 4, 16.4, Math.abs(course.drag.finishZ) + 10);
    ctx.strokeStyle = "#f2c144";
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, course.drag.finishZ - 4);
    ctx.stroke();
    // Rubberized launch burn-out boxes
    ctx.fillStyle = "rgba(15,18,18,.55)";
    ctx.fillRect(-5.0, -3.5, 3.6, 6.2);
    ctx.fillRect(1.4, -3.5, 3.6, 6.2);
    // Distance lines every 60m
    ctx.fillStyle = "rgba(235,240,224,.65)";
    ctx.font = "bold 1.15px monospace";
    ctx.textAlign = "center";
    for (const dm of [60, 120, 180]) {
      ctx.fillRect(-8.0, -dm, 16.0, 0.22);
      ctx.fillText(`${dm}M`, 0, -dm + 1.8);
    }
    // Checkered drag finish
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? "#f2f5eb" : "#1a1f21";
        ctx.fillRect(-8.0 + i * 0.62, course.drag.finishZ - 0.6 + j * 0.6, 0.62, 0.6);
      }
    }
  } else if ((course.mode === "city" || course.mode === "taxi") && course.city) {
    // Sidewalk city block bases and wide 14m dark asphalt avenues with yellow dividers & crosswalks
    ctx.fillStyle = "#485250";
    ctx.fillRect(b.minX, b.minZ, ww, dd);
    const avX = course.city.avenuesX || [-36, 0, 36];
    const avZ = course.city.avenuesZ || [-72, -36, 0];
    ctx.fillStyle = "#343b3d";
    for (const x of avX) ctx.fillRect(x - 7, b.minZ, 14, dd);
    for (const z of avZ) ctx.fillRect(b.minX, z - 7, ww, 14);
    ctx.strokeStyle = "rgba(242,196,75,.68)";
    ctx.lineWidth = 0.16;
    ctx.setLineDash([1.6, 1.4]);
    for (const x of avX) {
      ctx.beginPath();
      ctx.moveTo(x, b.minZ + 2);
      ctx.lineTo(x, b.maxZ - 2);
      ctx.stroke();
    }
    for (const z of avZ) {
      ctx.beginPath();
      ctx.moveTo(b.minX + 2, z);
      ctx.lineTo(b.maxX - 2, z);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Crosswalks at each avenue intersection
    ctx.fillStyle = "rgba(232,236,225,.65)";
    for (const x of avX) {
      for (const z of avZ) {
        for (let k = -5; k <= 5; k += 1.25) {
          ctx.fillRect(x + k - 0.3, z - 8.2, 0.6, 1.4);
          ctx.fillRect(x + k - 0.3, z + 6.8, 0.6, 1.4);
        }
      }
    }
  } else {
    // Plaza floor dashed grid markings (X and Z axes for large campus spatial orientation)
    ctx.strokeStyle = "rgba(229,231,210,.14)";
    ctx.lineWidth = 0.07;
    ctx.setLineDash([0.6, 0.8]);
    for (let gx = Math.ceil(b.minX / 8) * 8; gx < b.maxX; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, b.minZ + 1.2);
      ctx.lineTo(gx, b.maxZ - 1.2);
      ctx.stroke();
    }
    for (let gz = Math.ceil(b.minZ / 10) * 10; gz < b.maxZ; gz += 10) {
      ctx.beginPath();
      ctx.moveTo(b.minX + 1.2, gz);
      ctx.lineTo(b.maxX - 1.2, gz);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (course.mode === "stunt") {
      ctx.strokeStyle = "rgba(213,252,97,.32)";
      ctx.lineWidth = 0.24;
      ctx.beginPath();
      ctx.arc(24, -36, 7.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, -36, 4.4, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  if (!course.startY && (!course.mode || course.mode === "park")) {
    ctx.save();
    ctx.translate(0, 2.85);
    ctx.fillStyle = "rgba(225,229,210,.75)";
    const ts = 0.26;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 18; i++)
        if ((i + j) % 2 === 0) ctx.fillRect((i - 9) * ts, j * ts, ts, ts);
    ctx.font = "bold .51px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("START  /  " + String(Math.max(1, course.num || course.i + 1)).padStart(2, "0"), 0, 1.2);
    ctx.restore();
  }
  const g = course.goal;
  if ((g.y || 0) <= 0.1 && (!course.mode || course.mode === "park")) {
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
      for (let bb of [-1, 1]) {
        let x = (a * g.width) / 2,
          z = (bb * g.length) / 2;
        ctx.beginPath();
        ctx.moveTo(x - a * 0.62, z);
        ctx.lineTo(x, z);
        ctx.lineTo(x, z - bb * 0.65);
        ctx.stroke();
      }
    ctx.fillStyle = "#d9f795";
    ctx.textAlign = "center";
    ctx.font = "bold 2.4px sans-serif";
    ctx.fillText("P", 0, 0.71);
    ctx.font = "bold .30px monospace";
    ctx.fillText("P A R K  /  " + String(Math.max(1, course.num || course.i + 1)).padStart(2, "0"), 0, 1.43);
    ctx.restore();
  }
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

function attachNitroFlames(carMdl, carSpec, savedMaterials, withLight = false) {
  const L = carSpec?.lights;
  const tailZ = L?.tailZ ?? -(carSpec?.length || 4.2) * 0.49;
  const ex = Math.min(0.46, ((carSpec?.width || 1.85) * 0.22));
  const ey = Math.max(0.24, (L?.tailY || 0.44) - 0.19);
  const group = new T.Group();
  group.position.set(0, ey, tailZ - 0.04);
  group.visible = false;

  const outerGeo = new T.ConeGeometry(0.145, 0.96, 10);
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0, 0, -0.48);
  const innerGeo = new T.ConeGeometry(0.075, 0.56, 8);
  innerGeo.rotateX(-Math.PI / 2);
  innerGeo.translate(0, 0, -0.28);

  const outerMat = new T.MeshBasicMaterial({
    color: "#29a8ff",
    transparent: true,
    opacity: 0.72,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const innerMat = new T.MeshBasicMaterial({
    color: "#eefaff",
    transparent: true,
    opacity: 0.94,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  savedMaterials.push(outerMat, innerMat);

  const pairs = [];
  for (const sx of [-ex, ex]) {
    const out = new T.Mesh(outerGeo, outerMat);
    out.position.set(sx, 0, 0);
    const inn = new T.Mesh(innerGeo, innerMat);
    inn.position.set(sx, 0, 0);
    group.add(out, inn);
    pairs.push({ out, inn });
  }
  let light = null;
  if (withLight) {
    light = new T.PointLight("#32a8ff", 0, 11.5, 1.55);
    light.castShadow = false;
    light.position.set(0, 0.14, -0.58);
    group.add(light);
  }
  carMdl.body.add(group);
  carMdl.nitroFx = { group, pairs, light };
  return carMdl.nitroFx;
}

function buildRaceTrack3D(scene, course, savedMaterials, material, isNight, dynRaceLights) {
  const pts = course.race.loop;
  const n = pts.length;
  const halfW = course.race.halfW || 8.0;
  const barrierR = course.race.barrierR || halfW + 3.2;
  const loopLen = course.race.loopLength || 400;
  const b = course.box;
  const ww = b.maxX - b.minX;
  const dd = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;

  const biome = course.biome || course.race?.biome || "gp";

  // Biome-themed ground canvas floor
  const grassC = canvas(256, 256);
  const gctx = grassC.getContext("2d");
  const grng = rng(731 + (course.trackIndex || 1));
  const groundHex = isNight
    ? biome === "viaduct"
      ? "#131922"
      : biome === "canyon"
        ? "#2a201a"
        : "#1a2420"
    : biome === "canyon"
      ? "#7c573c"
      : biome === "city"
        ? "#292f34"
        : biome === "coastal"
          ? "#536e48"
          : "#394d38";
  gctx.fillStyle = groundHex;
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    gctx.fillStyle = grng() > 0.5 ? "rgba(255,255,255,0.045)" : "rgba(10,14,12,0.09)";
    gctx.fillRect(grng() * 256, grng() * 256, 2 + grng() * 5, 2 + grng() * 5);
  }
  const grassTex = surfaceTex(grassC);
  grassTex.wrapS = grassTex.wrapT = T.RepeatWrapping;
  grassTex.repeat.set(Math.ceil((ww + 180) / 14), Math.ceil((dd + 180) / 14));
  const grassMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: grassTex,
    roughness: 0.96,
    metalness: 0.02,
  });
  savedMaterials.push(grassMat);
  const meadow = mesh(
    scene,
    new T.PlaneGeometry(ww + 200, dd + 200),
    grassMat,
    cx,
    -0.08,
    cz,
  );
  meadow.rotation.x = -Math.PI / 2;
  meadow.castShadow = false;
  meadow.receiveShadow = true;

  // Coastal track: turquoise sea & sandy shoreline on east bay
  if (biome === "coastal") {
    const sandM = material(isNight ? "#4d473b" : "#c7b184", 0.03, 0.94);
    const seaM = material(isNight ? "#0d293a" : "#1e6f8c", 0.25, 0.35);
    const sandPlane = mesh(scene, new T.PlaneGeometry(90, dd + 200), sandM, b.maxX + 18, -0.05, cz);
    sandPlane.rotation.x = -Math.PI / 2;
    const seaPlane = mesh(scene, new T.PlaneGeometry(180, dd + 240), seaM, b.maxX + 98, -0.03, cz);
    seaPlane.rotation.x = -Math.PI / 2;
  }

  // High-contrast racing asphalt CanvasTexture (edge kerbs, white borders, dashed centerline)
  const roadC = canvas(512, 256);
  const rctx = roadC.getContext("2d");
  rctx.fillStyle = "#32383b";
  rctx.fillRect(0, 0, 512, 256);
  const rrng = rng(912 + (course.trackIndex || 1));
  for (let i = 0; i < 2400; i++) {
    rctx.fillStyle = rrng() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.09)";
    rctx.fillRect(rrng() * 512, rrng() * 256, 2, 2);
  }
  const kerbCol = biome === "viaduct" ? "#2d9dff" : "#cf3e34";
  for (let y = 0; y < 256; y += 64) {
    rctx.fillStyle = y % 128 === 0 ? kerbCol : "#ebefe6";
    rctx.fillRect(0, y, 22, 64);
    rctx.fillRect(490, y, 22, 64);
  }
  rctx.fillStyle = "#eef2e8";
  rctx.fillRect(24, 0, 8, 256);
  rctx.fillRect(480, 0, 8, 256);
  rctx.fillStyle = "rgba(18,22,24,0.22)";
  rctx.fillRect(148, 0, 52, 256);
  rctx.fillRect(312, 0, 52, 256);
  rctx.fillStyle = "rgba(240,244,230,0.55)";
  rctx.fillRect(253, 18, 6, 92);
  rctx.fillRect(253, 146, 6, 92);

  const roadTex = surfaceTex(roadC);
  roadTex.wrapS = T.ClampToEdgeWrapping;
  roadTex.wrapT = T.RepeatWrapping;
  const roadMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: roadTex,
    roughness: 0.88,
    metalness: 0.04,
    side: T.DoubleSide,
  });
  savedMaterials.push(roadMat);

  // Extruded Spline Asphalt Ribbon
  const edgeHalf = halfW + 0.55;
  const roadPos = [];
  const roadUv = [];
  const roadIdx = [];
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    const sCoord = i === n ? loopLen : p.s;
    const rx = Math.cos(p.h);
    const rz = -Math.sin(p.h);
    roadPos.push(
      p.x - rx * edgeHalf,
      p.y + 0.03,
      p.z - rz * edgeHalf,
      p.x + rx * edgeHalf,
      p.y + 0.03,
      p.z + rz * edgeHalf,
    );
    const vUv = sCoord / 9.0;
    roadUv.push(0, vUv, 1, vUv);
    if (i < n) {
      const a = i * 2;
      const b0 = a + 1;
      const c = a + 2;
      const d = a + 3;
      roadIdx.push(a, b0, c, b0, d, c);
    }
  }
  const roadGeo = new T.BufferGeometry();
  roadGeo.setAttribute("position", new T.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute("uv", new T.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  const roadMesh = new T.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.castShadow = false;
  scene.add(roadMesh);

  // Extruded Shoulder & Altitude-Graded Cliff/Hill Embankment Skirts
  const bermPos = [];
  const bermCol = [];
  const bermIdx = [];
  const offsets = [edgeHalf - 0.1, halfW + 1.8, halfW + 5.8, halfW + 11.8];
  const yMult = [1.0, 0.98, 0.46, 0.0];
  const yBias = [0.015, -0.01, -0.08, -0.22];
  const lowCols = isNight
    ? ["#3e4347", "#2b372f", "#223027", groundHex].map((hx) => new T.Color(hx))
    : ["#656b66", "#546349", "#46583e", groundHex].map((hx) => new T.Color(hx));
  const cliffCols = isNight
    ? ["#474f59", "#373e47", "#2a3038", groundHex].map((hx) => new T.Color(hx))
    : biome === "canyon"
      ? ["#8b7968", "#9f6c4a", "#815137", groundHex].map((hx) => new T.Color(hx))
      : ["#798084", "#6b6e68", "#585c57", groundHex].map((hx) => new T.Color(hx));
  const tmpColor = new T.Color();

  let vertBase = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const rx = Math.cos(p.h) * side;
      const rz = -Math.sin(p.h) * side;
      const rockMix = clamp((p.y - 1.2) / 5.0, 0, 1);
      for (let k = 0; k < 4; k++) {
        const lat = offsets[k];
        bermPos.push(
          p.x + rx * lat,
          Math.max(-0.24, p.y * yMult[k] + yBias[k]),
          p.z + rz * lat,
        );
        tmpColor.copy(lowCols[k]).lerp(cliffCols[k], rockMix);
        bermCol.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
      if (i < n) {
        for (let k = 0; k < 3; k++) {
          const i0 = vertBase + i * 4 + k;
          const i1 = i0 + 1;
          const j0 = i0 + 4;
          const j1 = j0 + 1;
          bermIdx.push(i0, i1, j0, i1, j1, j0);
        }
      }
    }
    vertBase += (n + 1) * 4;
  }
  const bermGeo = new T.BufferGeometry();
  bermGeo.setAttribute("position", new T.Float32BufferAttribute(bermPos, 3));
  bermGeo.setAttribute("color", new T.Float32BufferAttribute(bermCol, 3));
  bermGeo.setIndex(bermIdx);
  bermGeo.computeVertexNormals();
  const bermMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  savedMaterials.push(bermMat);
  const bermMesh = new T.Mesh(bermGeo, bermMat);
  bermMesh.receiveShadow = true;
  bermMesh.castShadow = false;
  scene.add(bermMesh);

  // Concrete Viaduct Bridge Piers & Crossbeams along all elevated segments (p.y > 1.8m)
  const pierSamples = [];
  for (let sCur = 0; sCur < loopLen - 2; sCur += 10.5) {
    const sp = course.race.compiled.sampleAtS(sCur);
    if (sp.y > 1.8) pierSamples.push(sp);
  }
  if (pierSamples.length) {
    const pierMat = material(isNight ? "#48525c" : "#7b8386", 0.08, 0.86);
    const capMat = material(isNight ? "#353f47" : "#5e676a", 0.12, 0.8);
    const colInst = new T.InstancedMesh(new T.BoxGeometry(1.15, 1, 1.15), pierMat, pierSamples.length * 2);
    const capInst = new T.InstancedMesh(new T.BoxGeometry(halfW * 2.1, 0.65, 1.25), capMat, pierSamples.length);
    const pDummy = new T.Object3D();
    for (let i = 0; i < pierSamples.length; i++) {
      const sp = pierSamples[i];
      const hCol = Math.max(0.5, sp.y - 0.15);
      pDummy.position.set(sp.x, sp.y - 0.36, sp.z);
      pDummy.rotation.set(0, sp.h, 0);
      pDummy.scale.set(1, 1, 1);
      pDummy.updateMatrix();
      capInst.setMatrixAt(i, pDummy.matrix);
      for (const sx of [-1, 1]) {
        const px = sp.x + Math.cos(sp.h) * sx * (halfW * 0.72);
        const pz = sp.z - Math.sin(sp.h) * sx * (halfW * 0.72);
        pDummy.position.set(px, hCol * 0.5 - 0.1, pz);
        pDummy.rotation.set(0, sp.h, 0);
        pDummy.scale.set(1, hCol, 1);
        pDummy.updateMatrix();
        colInst.setMatrixAt(i * 2 + (sx > 0 ? 1 : 0), pDummy.matrix);
      }
    }
    capInst.instanceMatrix.needsUpdate = true;
    colInst.instanceMatrix.needsUpdate = true;
    capInst.frustumCulled = false;
    colInst.frustumCulled = false;
    scene.add(capInst, colInst);
  }

  // Checkered Start / Finish Line & NFS Illuminated Gantry at pts[0]
  const p0 = pts[0];
  const gantry = new T.Group();
  gantry.position.set(p0.x, p0.y, p0.z);
  gantry.rotation.y = p0.h;
  const lineW = halfW * 2;
  const checkGeo = new T.PlaneGeometry(lineW / 18, 0.72);
  const whiteM = material("#eef2e8", 0.04, 0.7);
  const darkM = material("#191e20", 0.04, 0.7);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 18; i++) {
      const sq = new T.Mesh(checkGeo, (i + j) % 2 === 0 ? whiteM : darkM);
      sq.rotation.x = -Math.PI / 2;
      sq.position.set(-lineW * 0.5 + (i + 0.5) * (lineW / 18), 0.048, -0.36 + j * 0.72);
      gantry.add(sq);
    }
  }
  const towerM = material("#323c3f", 0.35, 0.5);
  const accentM = material("#d5fc61", 0.1, 0.4);
  for (const sx of [-1, 1]) {
    box(gantry, 0.52, 5.8, 0.58, sx * (halfW + 1.05), 2.9, 0, towerM);
    box(gantry, 0.62, 0.35, 0.68, sx * (halfW + 1.05), 0.25, 0, accentM);
  }
  box(gantry, lineW + 2.8, 1.05, 0.62, 0, 5.65, 0, towerM);
  box(gantry, lineW + 2.4, 0.22, 0.68, 0, 6.22, 0, accentM);

  const gantryBulbs = [];
  const bulbCols = ["#ff3535", "#ffb028", "#ffb028", "#6eff42"];
  const bGeo = new T.SphereGeometry(0.28, 12, 10);
  for (let i = 0; i < 4; i++) {
    const bMat = new T.MeshStandardMaterial({
      color: "#1b2021",
      emissive: bulbCols[i],
      emissiveIntensity: 0.1,
    });
    savedMaterials.push(bMat);
    const bm = new T.Mesh(bGeo, bMat);
    bm.position.set(-1.26 + i * 0.84, 5.65, -0.36);
    gantry.add(bm);
    gantryBulbs.push(bMat);
  }
  dynRaceLights.bulbs = gantryBulbs;
  scene.add(gantry);

  // Summit Ridge Arch Gantry at track's highest elevation point (when maxY >= 3.0m)
  const peakPt = pts.reduce((best, p) => (p.y > best.y ? p : best), pts[0]);
  if (peakPt.y >= 3.0) {
    const summit = new T.Group();
    summit.position.set(peakPt.x, peakPt.y, peakPt.z);
    summit.rotation.y = peakPt.h;
    const archMat = material("#263138", 0.3, 0.5);
    const amberMat = new T.MeshStandardMaterial({
      color: "#ff8c38",
      emissive: "#ff6b2b",
      emissiveIntensity: 0.75,
    });
    savedMaterials.push(amberMat);
    for (const sx of [-1, 1]) {
      box(summit, 0.45, 5.4, 0.45, sx * (halfW + 1.1), 2.7, 0, archMat);
    }
    box(summit, lineW + 2.6, 0.72, 0.52, 0, 5.45, 0, archMat);
    box(summit, lineW + 2.0, 0.22, 0.56, 0, 5.9, 0, amberMat);
    scene.add(summit);
  }

  // Instanced Armco Guardrails along outer track boundaries (~3.8m spacing)
  const railPosts = [];
  const railSegs = [];
  const stepDist = 3.8;
  for (let sCur = 0; sCur < loopLen - 1.5; sCur += stepDist) {
    const a = course.race.compiled.sampleAtS(sCur);
    const bPt = course.race.compiled.sampleAtS(sCur + stepDist);
    for (const side of [-1, 1]) {
      const lat = side * (barrierR - 0.1);
      const ax = a.x + Math.cos(a.h) * lat;
      const az = a.z - Math.sin(a.h) * lat;
      const bx = bPt.x + Math.cos(bPt.h) * lat;
      const bz = bPt.z - Math.sin(bPt.h) * lat;
      const dx = bx - ax;
      const dz = bz - az;
      const dy = bPt.y - a.y;
      const segL = Math.max(0.5, Math.hypot(dx, dz, dy));
      railPosts.push({ x: ax, y: a.y, z: az, h: a.h });
      railSegs.push({
        x: (ax + bx) * 0.5,
        y: (a.y + bPt.y) * 0.5 + 0.52,
        z: (az + bz) * 0.5,
        h: Math.atan2(dx, dz),
        pitch: -Math.atan2(dy, Math.max(0.1, Math.hypot(dx, dz))),
        len: segL + 0.08,
        stripe: Math.floor(sCur / stepDist) % 4 === 0,
        elevated: a.y > 2.2 || Math.abs(dy) > 0.28,
      });
    }
  }
  const postMat = material("#556064", 0.35, 0.5);
  const railMat = material("#d8deda", 0.25, 0.45);
  const postInst = new T.InstancedMesh(new T.BoxGeometry(0.14, 0.82, 0.14), postMat, railPosts.length);
  const railInst = new T.InstancedMesh(new T.BoxGeometry(0.12, 0.34, 1), railMat, railSegs.length);
  const dummy = new T.Object3D();
  const cSilver = new T.Color("#cfd6d2");
  const cRed = new T.Color("#d9483b");
  const cAmber = new T.Color("#f09a2b");
  for (let i = 0; i < railPosts.length; i++) {
    const rp = railPosts[i];
    dummy.position.set(rp.x, rp.y + 0.38, rp.z);
    dummy.rotation.set(0, rp.h, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < railSegs.length; i++) {
    const rs = railSegs[i];
    dummy.position.set(rs.x, rs.y, rs.z);
    dummy.rotation.set(rs.pitch, rs.h, 0, "YXZ");
    dummy.scale.set(1, 1, rs.len);
    dummy.updateMatrix();
    railInst.setMatrixAt(i, dummy.matrix);
    railInst.setColorAt(i, rs.stripe ? (rs.elevated ? cAmber : cRed) : cSilver);
  }
  postInst.instanceMatrix.needsUpdate = true;
  railInst.instanceMatrix.needsUpdate = true;
  if (railInst.instanceColor) railInst.instanceColor.needsUpdate = true;
  postInst.frustumCulled = false;
  railInst.frustumCulled = false;
  scene.add(postInst, railInst);

  // Trackside stadium floodlight towers
  const towerPts = [];
  for (let s = 24; s < loopLen - 18; s += 42) {
    const sm = course.race.compiled.sampleAtS(s);
    const side = Math.floor(s / 42) % 2 === 0 ? -1 : 1;
    const px = sm.x + Math.cos(sm.h) * side * (barrierR + 3.0);
    const pz = sm.z - Math.sin(sm.h) * side * (barrierR + 3.0);
    const q = course.terrainAt(px, pz);
    if (q.absLat >= barrierR + 2.4) {
      towerPts.push({ x: px, y: q.y, z: pz, h: sm.h + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) });
    }
  }
  if (towerPts.length) {
    const tMast = new T.InstancedMesh(new T.CylinderGeometry(0.11, 0.17, 6.6, 8), postMat, towerPts.length);
    const headMat = material(isNight ? "#fff2c6" : "#ced8d6", 0.1, 0.2);
    const tHead = new T.InstancedMesh(new T.BoxGeometry(0.45, 0.25, 1.35), headMat, towerPts.length);
    for (let i = 0; i < towerPts.length; i++) {
      const tp = towerPts[i];
      dummy.position.set(tp.x, tp.y + 3.2, tp.z);
      dummy.rotation.set(0, tp.h, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tMast.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tp.x, tp.y + 6.5, tp.z);
      dummy.updateMatrix();
      tHead.setMatrixAt(i, dummy.matrix);
    }
    tMast.instanceMatrix.needsUpdate = true;
    tHead.instanceMatrix.needsUpdate = true;
    tMast.frustumCulled = false;
    tHead.frustumCulled = false;
    scene.add(tMast, tHead);
  }

  // Track-specific outer scenery props (City towers, Canyon mesas, Coastal palms, GP trees)
  const propList = [];
  const trRng = rng(1409 + (course.trackIndex || 1));
  for (let i = 0; i < 200 && propList.length < 76; i++) {
    const tx = b.minX - 24 + trRng() * (ww + 48);
    const tz = b.minZ - 24 + trRng() * (dd + 48);
    const tq = course.terrainAt(tx, tz);
    if (tq.absLat > barrierR + 12.5) {
      propList.push({ x: tx, y: Math.max(-0.08, tq.y), z: tz, s: 0.85 + trRng() * 0.9 });
    }
  }
  if (propList.length) {
    if (biome === "city" || biome === "viaduct") {
      const bldgM = material("#ffffff", 0.2, 0.65);
      const bInst = new T.InstancedMesh(new T.BoxGeometry(7, 1, 7), bldgM, propList.length);
      const cA = new T.Color(isNight ? "#1e2733" : "#3a4552");
      const cB = new T.Color(isNight ? "#263342" : "#4b5766");
      for (let i = 0; i < propList.length; i++) {
        const pr = propList[i];
        const bh = 10 + pr.s * 22;
        dummy.position.set(pr.x, pr.y + bh * 0.5, pr.z);
        dummy.rotation.set(0, ((i % 4) * Math.PI) / 4, 0);
        dummy.scale.set(0.8 + (i % 3) * 0.35, bh, 0.8 + ((i + 1) % 3) * 0.35);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
        bInst.setColorAt(i, i % 2 ? cA : cB);
      }
      bInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
      bInst.frustumCulled = false;
      scene.add(bInst);
    } else if (biome === "canyon") {
      const rockM = material("#ffffff", 0.04, 0.9);
      const rInst = new T.InstancedMesh(new T.DodecahedronGeometry(3.2, 0), rockM, propList.length);
      const cR1 = new T.Color(isNight ? "#4f3224" : "#9c5e3f");
      const cR2 = new T.Color(isNight ? "#402a20" : "#844e34");
      for (let i = 0; i < propList.length; i++) {
        const pr = propList[i];
        dummy.position.set(pr.x, pr.y + pr.s * 2.2, pr.z);
        dummy.rotation.set(pr.s * 0.4, pr.s * 2.1, 0);
        dummy.scale.set(pr.s * 1.4, pr.s * (1.2 + (i % 3) * 0.5), pr.s * 1.3);
        dummy.updateMatrix();
        rInst.setMatrixAt(i, dummy.matrix);
        rInst.setColorAt(i, i % 2 ? cR1 : cR2);
      }
      rInst.instanceMatrix.needsUpdate = true;
      if (rInst.instanceColor) rInst.instanceColor.needsUpdate = true;
      rInst.frustumCulled = false;
      scene.add(rInst);
    } else {
      const trunkM = material("#685a46", 0.05, 0.85);
      const leafM = material("#ffffff", 0.05, 0.8);
      const trInst = new T.InstancedMesh(new T.CylinderGeometry(0.18, 0.28, 2.4, 6), trunkM, propList.length);
      const lfInst = new T.InstancedMesh(new T.IcosahedronGeometry(1.5, 0), leafM, propList.length);
      const cLeafA = new T.Color(isNight ? "#243b2e" : biome === "coastal" ? "#568249" : "#4b694a");
      const cLeafB = new T.Color(isNight ? "#2e4836" : biome === "coastal" ? "#6c9653" : "#617c56");
      for (let i = 0; i < propList.length; i++) {
        const pr = propList[i];
        dummy.position.set(pr.x, pr.y + 1.1 * pr.s, pr.z);
        dummy.rotation.set(0, pr.s * 3.1, 0);
        dummy.scale.setScalar(pr.s);
        dummy.updateMatrix();
        trInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(pr.x, pr.y + 3.0 * pr.s, pr.z);
        dummy.scale.set(pr.s * 1.15, pr.s * (biome === "coastal" ? 0.95 : 1.45), pr.s * 1.15);
        dummy.updateMatrix();
        lfInst.setMatrixAt(i, dummy.matrix);
        lfInst.setColorAt(i, i % 2 ? cLeafA : cLeafB);
      }
      trInst.instanceMatrix.needsUpdate = true;
      lfInst.instanceMatrix.needsUpdate = true;
      if (lfInst.instanceColor) lfInst.instanceColor.needsUpdate = true;
      trInst.frustumCulled = false;
      lfInst.frustumCulled = false;
      scene.add(trInst, lfInst);
    }
  }
}
export class View3D {
  constructor(holder) {
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-label", "Üç boyutlu sürüş parkuru");
    const gl = this.el.getContext("webgl2", {
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL 2 unavailable");
    this.r = new T.WebGLRenderer({
      canvas: this.el,
      context: gl,
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: "high-performance",
    });
    holder.append(this.el);
    this.holder = holder;
    this.r.setPixelRatio(isSoftwareGl ? 1 : Math.min(devicePixelRatio, 1.65));
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.shadowMap.enabled = !isSoftwareGl;
    this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.r.toneMapping = T.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.08;
    // Negative near: wide views of large maps reach behind the camera position.
    this.cam = new T.OrthographicCamera(-10, 10, 10, -10, -240, 480);
    this.hoodCam = new T.PerspectiveCamera(66, 1.6, 0.15, 420);
    this.perspCam = new T.PerspectiveCamera(58, 1.6, 0.25, 460);
    this.backupCam = new T.PerspectiveCamera(72, 16 / 9, 0.2, 55);
    this.backupRT = null;
    this._backupBuf = null;
    this._backupTmp = null;
    this._backupTimer = 0;
    this.look = new T.Vector3();
    this._camPos = new T.Vector3();
    this._camLook = new T.Vector3();
    this._camGoalPos = new T.Vector3();
    this._camGoalLook = new T.Vector3();
    this._camOffset = new T.Vector3(18, 29, 26.5);
    this._smokeTireColor = new T.Color();
    this._smokeEngColor = new T.Color("#3b4042");
    this._camSettling = false;
    this.lastCamMode = -1;
    this.clock = 0;
    this.shake = 0;
    this.savedMaterials = [];
    this.carLights = null;
    this.quality = "high";
    this.reducedMotion = false;
    this.fx = null;
  }
  setOptions({ lowQuality = false, reducedMotion = false } = {}) {
    const quality = lowQuality ? "low" : "high";
    this.reducedMotion = reducedMotion;
    if (quality === this.quality) return;
    this.quality = quality;
    const low = quality === "low" || isSoftwareGl;
    this.r.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.65));
    this.r.shadowMap.enabled = !low;
    this.scene?.traverse((o) => {
      for (const m of [].concat(o.material || [])) m.needsUpdate = true;
    });
    if (this.width) this.r.setSize(this.width, this.height, false);
    this.idle = 0;
    this.resetCam = true;
  }
  celebrate(x, y, z) {
    if (!this.reducedMotion) this.fx?.confetti(x, y, z);
    this.idle = 0;
  }
  disposeLevel() {
    if (!this.scene) return;
    const geos = new Set();
    const mats = new Set(this.savedMaterials);
    this.scene.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      for (const m of [].concat(o.material || [])) mats.add(m);
      if (o.isInstancedMesh) o.dispose();
    });
    geos.forEach((g) => g.dispose());
    // Disposing a shared material is safe: three re-uploads it on next use.
    for (const m of mats) {
      m.map?.dispose();
      m.dispose();
    }
    this.fx = null;
    this.savedMaterials = [];
    this.carLights = null;
    this.headLightPool = null;
    this.sun?.shadow?.map?.dispose();
    this.scene.clear();
  }
  setGhost(samples) {
    this.ghostSamples = Array.isArray(samples) && samples.length > 1 ? samples : null;
    if (this.dynGhost) {
      this.dynGhost.vehicle.visible = Boolean(this.ghostSamples);
    }
  }
  load(course, car, art, opts = {}) {
    this.disposeLevel();
    this.course = course;
    this.carSpec = car;
    this.scene = new T.Scene();
    const weather = course.weather || "clear";
    const isNight = weather === "night" || weather === "night_rain";
    const isRain = weather === "rain" || weather === "night_rain";
    const isFog = weather === "fog";
    this.weather = weather;
    const scene = this.scene,
      b = course.box,
      ww = b.maxX - b.minX,
      dd = b.maxZ - b.minZ,
      cx = (b.minX + b.maxX) / 2,
      cz = (b.minZ + b.maxZ) / 2;
    const largeMap = Math.max(ww, dd) > 70;
    this.sunFollow = largeMap;
    const bgHex = isNight ? "#0e151c" : isFog ? "#b4c0be" : isRain ? "#6f8086" : "#a4b6b4";
    scene.background = new T.Color(bgHex);
    scene.fog = isFog
      ? new T.Fog(bgHex, 14, 42)
      : isNight
        ? new T.Fog(bgHex, 36, largeMap ? 160 : 98)
        : isRain
          ? new T.Fog(bgHex, 42, largeMap ? 165 : 108)
          : new T.Fog(bgHex, largeMap ? 95 : 60, largeMap ? 260 : 132);
    scene.add(
      new T.HemisphereLight(
        isNight ? "#5d7ba1" : "#eff8ff",
        isNight ? "#272d30" : "#9b9b7f",
        isNight ? 0.62 : isFog ? 1.58 : isRain ? 1.32 : 1.85,
      ),
    );
    this.sun = new T.DirectionalLight(
      isNight ? "#9ab6e0" : "#fff1d5",
      isNight ? 0.92 : isFog ? 2.15 : isRain ? 2.02 : 3.12,
    );
    this.sun.position.set(cx - 16, 34, cz + 9);
    this.sun.target.position.set(cx, 0, cz);
    scene.add(this.sun, this.sun.target);
    this.sun.castShadow = true;
    const span = largeMap ? 38 : Math.max(ww, dd) * 0.66 + 6;
    Object.assign(this.sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 0.1,
      far: 110,
    });
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.normalBias = 0.022;
    this.sun.shadow.bias = -0.00027;
    let cloud = new T.DirectionalLight(
      isNight ? "#3f5978" : "#c1e1f7",
      isNight ? 0.34 : 0.52,
    );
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
    const isSplineRace = Boolean(course.mode === "race" && course.race?.loop);
    this.dynRaceLights = { bulbs: [] };

    if (isSplineRace) {
      buildRaceTrack3D(scene, course, this.savedMaterials, material, isNight, this.dynRaceLights);
    } else {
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
      const apronW = Math.max(250, ww + 90);
      const apronD = Math.max(250, dd + 90);
      const apron = mesh(
        scene,
        new T.PlaneGeometry(apronW, apronD),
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
          "DRIVING LAB  //  " + String(course.num || course.i + 1).padStart(2, "0"),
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
      const lampPoolMat = isNight
        ? new T.MeshBasicMaterial({
            color: "#ffd980",
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
          })
        : null;
      if (lampPoolMat) this.savedMaterials.push(lampPoolMat);
      function mast(x, z, h) {
        box(staticG, 0.57, 0.29, 0.57, x, -0.06, z, cement);
        cyl(staticG, 0.066, 0.105, h, 7, x, h / 2 - 0.11, z, steel);
        beam(staticG, [x, h - 0.17, z], [x + 1.14, h + 0.08, z], 0.064, steel);
        box(staticG, 0.71, 0.135, 0.38, x + 1.16, h + 0.04, z, charcoal);
        box(staticG, 0.55, 0.039, 0.29, x + 1.16, h - 0.044, z, isNight ? material("#ffe7a3", 0, 0.3) : cream);
        if (lampPoolMat) {
          const pool = mesh(scene, new T.CircleGeometry(4.4, 20), lampPoolMat, x + 1.16, 0.035, z);
          pool.rotation.x = -Math.PI / 2;
          pool.castShadow = false;
        }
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
    }

    // Static obstacles & elevated architecture & water/ramps
    const archG = new T.Group();
    scene.add(archG);
    for (const ob of course.obstacles || []) {
      const col = material(ob.color || "#5c6767", 0.15, 0.7);
      const baseY = isSplineRace && course.terrainAt ? course.terrainAt(ob.x, ob.z).y : 0;
      if (ob.round) {
        cyl(archG, ob.w / 2, ob.w / 2 + 0.1, ob.h || 1.1, 18, ob.x, baseY + (ob.h || 1.1) / 2, ob.z, col);
        cyl(archG, ob.w / 2 + 0.14, ob.w / 2 + 0.14, 0.18, 18, ob.x, baseY + 0.09, ob.z, ochre);
      } else {
        box(archG, ob.w, ob.h || 1.5, ob.l, ob.x, baseY + (ob.h || 1.5) / 2, ob.z, col);
        box(archG, ob.w + 0.06, 0.14, ob.l + 0.06, ob.x, baseY + (ob.h || 1.5) - 0.1, ob.z, charcoal);
      }
    }
    if (course.water) {
      const wt = course.water;
      const waterMat = new T.MeshStandardMaterial({
        color: "#2a718c",
        roughness: 0.25,
        metalness: 0.15,
      });
      this.savedMaterials.push(waterMat);
      mesh(
        archG,
        new T.BoxGeometry(ww - 0.4, 0.26, wt.maxZ - wt.minZ),
        waterMat,
        cx,
        -0.1,
        (wt.minZ + wt.maxZ) / 2,
      );
    }
    for (const dk of course.decks || []) {
      const dw = dk.maxX - dk.minX,
        dl = dk.maxZ - dk.minZ,
        dcx = (dk.minX + dk.maxX) / 2,
        dcz = (dk.minZ + dk.maxZ) / 2;
      box(archG, dw, 0.28, dl, dcx, dk.y - 0.14, dcz, cement);
      box(archG, dw - 0.1, 0.04, dl - 0.1, dcx, dk.y - 0.01, dcz, asphalt);
      for (const sx of [dk.minX + 0.4, dk.maxX - 0.4])
        for (const sz of [dk.minZ + 0.4, dk.maxZ - 0.4])
          cyl(archG, 0.18, 0.22, dk.y, 8, sx, dk.y / 2 - 0.1, sz, charcoal);
      if (dk.rails) {
        const es = dk.entranceSide || "south";
        if (es !== "west") {
          box(archG, 0.14, 0.55, dl, dk.minX + 0.07, dk.y + 0.27, dcz, ochre);
        }
        if (es !== "east") {
          box(archG, 0.14, 0.55, dl, dk.maxX - 0.07, dk.y + 0.27, dcz, ochre);
        }
        if (es !== "north" && es !== "bothZ") {
          box(archG, dw, 0.55, 0.14, dcx, dk.y + 0.27, dk.minZ + 0.07, ochre);
        }
        if (es !== "south" && es !== "bothZ") {
          box(archG, dw, 0.55, 0.14, dcx, dk.y + 0.27, dk.maxZ - 0.07, ochre);
        }
      }
    }
    for (const rp of course.ramps || []) {
      const dy = rp.toY - rp.fromY;
      const len = Math.hypot(rp.l, dy);
      const ang = Math.atan2(dy, rp.l);
      const rg = new T.Group();
      rg.position.set(rp.x, (rp.fromY + rp.toY) / 2 - 0.09, rp.z);
      rg.rotation.x = ang;
      box(rg, rp.w, 0.18, len, 0, 0, 0, charcoal);
      box(rg, rp.w - 0.3, 0.04, len - 0.1, 0, 0.09, 0, ochre);
      for (const s of [-1, 1]) {
        box(rg, 0.14, 0.28, len, s * (rp.w / 2 - 0.08), 0.14, 0, material("#e67e22"));
      }
      archG.add(rg);
    }
    for (const bm of course.bumps || []) {
      box(archG, bm.w, 0.12, bm.l, bm.x, 0.06, bm.z, ochre);
      for (let bx = -bm.w / 2 + 0.5; bx < bm.w / 2; bx += 1.0)
        box(archG, 0.45, 0.135, bm.l + 0.02, bm.x + bx, 0.065, bm.z, charcoal);
    }
    if (course.cargo?.pickup) {
      const pk = course.cargo.pickup;
      cyl(archG, pk.r, pk.r, 0.04, 24, pk.x, 0.02, pk.z, ochre);
      box(archG, 0.9, 0.6, 0.9, pk.x - 1.6, 0.3, pk.z, material("#8c5e35"));
    }
    for (const op of course.oilPatches || []) {
      const rOp = op.r || 2.4;
      const oilMat = new T.MeshStandardMaterial({
        color: "#151922",
        roughness: 0.09,
        metalness: 0.55,
      });
      this.savedMaterials.push(oilMat);
      const disc = mesh(archG, new T.CircleGeometry(rOp, 24), oilMat, op.x, 0.015, op.z);
      disc.rotation.x = -Math.PI / 2;
      disc.castShadow = false;
      const sheenMat = new T.MeshBasicMaterial({
        color: "#5278a8",
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      this.savedMaterials.push(sheenMat);
      const sheen = mesh(archG, new T.RingGeometry(rOp * 0.42, rOp * 0.72, 20), sheenMat, op.x, 0.018, op.z);
      sheen.rotation.x = -Math.PI / 2;
    }
    for (const bp of course.boostPads || []) {
      const bw = bp.w || 3.4,
        bl = bp.l || 4.0;
      const ang = Math.atan2(bp.dirX ?? 0, bp.dirZ ?? -1);
      const bpg = new T.Group();
      bpg.position.set(bp.x, 0.02, bp.z);
      bpg.rotation.y = ang;
      box(bpg, bw, 0.04, bl, 0, 0, 0, charcoal);
      const padMat = new T.MeshBasicMaterial({ color: "#b6ff3b" });
      this.savedMaterials.push(padMat);
      for (const zOff of [-bl * 0.26, 0, bl * 0.26]) {
        const chevL = box(bpg, bw * 0.36, 0.05, 0.24, -bw * 0.16, 0.01, zOff - 0.14, padMat);
        chevL.rotation.y = -0.45;
        const chevR = box(bpg, bw * 0.36, 0.05, 0.24, bw * 0.16, 0.01, zOff - 0.14, padMat);
        chevR.rotation.y = 0.45;
      }
      archG.add(bpg);
    }
    mergeStatic(archG);

    // Static Dr. Parking neighbor cars
    for (const pc of course.parkedCars || []) {
      const spec =
        CARS.find((c) => c.model === pc.model) || {
          ...CARS[1],
          model: pc.model || "nova",
          color: pc.color || "#788591",
        };
      const mdl = carModel({ ...spec, color: pc.color || spec.color, lights: 0 });
      mdl.vehicle.position.set(pc.x, 0.02, pc.z);
      mdl.vehicle.rotation.y = pc.h ?? 0;
      scene.add(mdl.vehicle);
      if (mdl.lights?.materials) this.savedMaterials.push(...mdl.lights.materials);
    }

    // Elevated / dynamic goal overlay frame (only in parking / test track modes)
    const g = course.goal;
    const showGoalPad = !course.mode || course.mode === "park";
    this.goalPadMat = null;
    this.goalGroup = null;
    if (showGoalPad) {
      this.goalPadMat = new T.MeshBasicMaterial({
        color: "#d5fc61",
        transparent: true,
        opacity: 0.45,
        side: T.DoubleSide,
      });
      this.savedMaterials.push(this.goalPadMat);
      this.goalGroup = new T.Group();
      this.goalGroup.position.set(g.x, (g.y || 0) + 0.025, g.z);
      this.goalGroup.rotation.y = g.h;
      const gPlane = new T.Mesh(new T.PlaneGeometry(g.width, g.length), this.goalPadMat);
      gPlane.rotation.x = -Math.PI / 2;
      this.goalGroup.add(gPlane);
      for (const s of [-1, 1]) {
        box(this.goalGroup, 0.14, 0.06, g.length, s * (g.width / 2), 0.02, 0, this.goalPadMat);
        box(this.goalGroup, g.width, 0.06, 0.14, 0, 0.02, s * (g.length / 2), this.goalPadMat);
      }
      scene.add(this.goalGroup);
    }

    // Mode-specific 3D world props (Race Checkpoints, Drag Tree & Finish Gantry, Stunt Rings, Delivery Beacon)
    this.dynRaceCp = null;
    if (course.race) {
      const cpGrp = new T.Group();
      const gateHalf = (course.race.halfW || 6.5) + 0.35;
      const ringMat = new T.MeshBasicMaterial({
        color: "#d5fc61",
        transparent: true,
        opacity: 0.78,
        side: T.DoubleSide,
      });
      const colMat = new T.MeshBasicMaterial({
        color: "#d5fc61",
        transparent: true,
        opacity: 0.2,
        side: T.DoubleSide,
        depthWrite: false,
      });
      this.savedMaterials.push(ringMat, colMat);
      const strip = new T.Mesh(new T.PlaneGeometry(gateHalf * 2, 1.35), ringMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.y = 0.06;
      const bar = new T.Mesh(new T.BoxGeometry(gateHalf * 2 + 0.6, 0.42, 0.32), ringMat);
      bar.position.y = 4.65;
      cpGrp.add(strip, bar);
      for (const sx of [-1, 1]) {
        const pMesh = new T.Mesh(new T.BoxGeometry(0.36, 4.75, 0.36), colMat);
        pMesh.position.set(sx * gateHalf, 2.38, 0);
        cpGrp.add(pMesh);
      }
      scene.add(cpGrp);
      if (!isSplineRace) {
        box(scene, 0.45, 5.2, 0.45, -7.2, 2.6, 0, charcoal);
        box(scene, 0.45, 5.2, 0.45, 7.2, 2.6, 0, charcoal);
        box(scene, 15.0, 0.9, 0.45, 0, 5.2, 0, ochre);
      }
      this.dynRaceCp = { cpGrp, ringMat, colMat };
    }

    this.dynDragTree = null;
    if (course.drag) {
      const treeGrp = new T.Group();
      treeGrp.position.set(0, 0, -2.8);
      box(treeGrp, 0.38, 5.4, 0.38, -8.4, 2.7, 0, charcoal);
      box(treeGrp, 0.38, 5.4, 0.38, 8.4, 2.7, 0, charcoal);
      box(treeGrp, 17.4, 0.85, 0.42, 0, 5.4, 0, charcoal);
      const bulbs = [];
      const bulbCols = ["#ff3838", "#ffb328", "#ffb328", "#65ff42"];
      for (let i = 0; i < 4; i++) {
        const bMat = new T.MeshStandardMaterial({
          color: "#1b2021",
          emissive: bulbCols[i],
          emissiveIntensity: 0.08,
        });
        this.savedMaterials.push(bMat);
        const bm = new T.Mesh(new T.SphereGeometry(0.32, 12, 10), bMat);
        bm.position.set(-1.35 + i * 0.9, 5.38, 0.25);
        treeGrp.add(bm);
        bulbs.push(bMat);
      }
      scene.add(treeGrp);
      // Finish gantry at drag.finishZ
      const fz = course.drag.finishZ;
      box(scene, 0.45, 5.5, 0.45, -8.4, 2.75, fz, charcoal);
      box(scene, 0.45, 5.5, 0.45, 8.4, 2.75, fz, charcoal);
      box(scene, 17.4, 0.95, 0.45, 0, 5.5, fz, ochre);
      this.dynDragTree = { bulbs };
    }

    this.dynStuntRings = [];
    if (course.stunt?.rings) {
      for (const rg of course.stunt.rings) {
        const rMat = new T.MeshStandardMaterial({
          color: "#d5fc61",
          emissive: "#a4e629",
          emissiveIntensity: 0.65,
          roughness: 0.35,
        });
        this.savedMaterials.push(rMat);
        const torus = new T.Mesh(new T.TorusGeometry(rg.r, 0.22, 10, 28), rMat);
        torus.position.set(rg.x, rg.y, rg.z);
        scene.add(torus);
        this.dynStuntRings.push({ id: rg.id, torus, rMat });
      }
    }

    this.dynDeliveryBeacon = null;
    if (course.delivery) {
      const bg = new T.Group();
      const bMat = new T.MeshBasicMaterial({
        color: "#4fe0e8",
        transparent: true,
        opacity: 0.72,
        side: T.DoubleSide,
      });
      const cylMat = new T.MeshBasicMaterial({
        color: "#4fe0e8",
        transparent: true,
        opacity: 0.2,
        side: T.DoubleSide,
        depthWrite: false,
      });
      this.savedMaterials.push(bMat, cylMat);
      const ring = new T.Mesh(new T.RingGeometry(2.6, 3.4, 28), bMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      const beamCyl = new T.Mesh(new T.CylinderGeometry(2.8, 2.8, 7.5, 24, 1, true), cylMat);
      beamCyl.position.y = 3.75;
      bg.add(ring, beamCyl);
      scene.add(bg);
      this.dynDeliveryBeacon = { bg, bMat, cylMat };
    }

    // Dynamic world props collections
    this.dynButtons = (course.buttons || []).map((b) => {
      const gr = new T.Group();
      gr.position.set(b.x, 0.01, b.z);
      cyl(gr, b.r, b.r + 0.12, 0.07, 20, 0, 0.035, 0, charcoal);
      const mat = new T.MeshStandardMaterial({
        color: b.color || "#f5c542",
        emissive: b.color || "#f5c542",
        emissiveIntensity: 0.35,
      });
      this.savedMaterials.push(mat);
      const cap = cyl(gr, b.r * 0.72, b.r * 0.76, 0.11, 18, 0, 0.09, 0, mat);
      scene.add(gr);
      return { id: b.id, cap, mat };
    });

    this.dynGates = (course.gates || []).map((gt) => {
      const gr = new T.Group();
      const dx = gt.x2 - gt.x1,
        dz = gt.z2 - gt.z1,
        len = Math.hypot(dx, dz),
        ang = Math.atan2(dx, dz);
      cyl(gr, 0.2, 0.24, 1.35, 10, gt.x1, 0.675, gt.z1, charcoal);
      cyl(gr, 0.2, 0.24, 1.35, 10, gt.x2, 0.675, gt.z2, charcoal);
      const pivot = new T.Group();
      pivot.position.set(gt.x1, 1.05, gt.z1);
      pivot.rotation.y = ang;
      const arm = new T.Group();
      const armMat = material(gt.color || "#f5a623", 0.2, 0.4);
      box(arm, 0.18, 0.22, len, 0, 0, len / 2, armMat);
      for (let k = 0.8; k < len - 0.4; k += 1.4)
        box(arm, 0.2, 0.24, 0.45, 0, 0, k, cream);
      pivot.add(arm);
      gr.add(pivot);
      scene.add(gr);
      return { id: gt.id, pivot, arm };
    });

    this.dynElevators = (course.elevators || []).map((el) => {
      const minY = Math.min(el.fromY, el.toY),
        maxY = Math.max(el.fromY, el.toY);
      for (const sx of [-el.w / 2 - 0.15, el.w / 2 + 0.15])
        for (const sz of [-el.l / 2 + 0.4, el.l / 2 - 0.4])
          cyl(scene, 0.12, 0.12, maxY - minY + 1.6, 8, el.x + sx, minY + (maxY - minY + 1.6) / 2, el.z + sz, charcoal);
      const plat = new T.Group();
      plat.position.set(el.x, el.fromY, el.z);
      box(plat, el.w, 0.22, el.l, 0, -0.11, 0, ochre);
      box(plat, el.w - 0.36, 0.04, el.l - 0.36, 0, 0.01, 0, asphalt);
      for (const sx of [-1, 1]) {
        box(plat, 0.12, 0.42, el.l, sx * (el.w / 2 - 0.06), 0.21, 0, charcoal);
      }
      scene.add(plat);
      return { id: el.id, plat };
    });

    this.dynFerries = (course.ferries || []).map((f) => {
      const fg = new T.Group();
      fg.position.set(f.x1, 0.12, f.z1);
      box(fg, f.w, 0.28, f.l, 0, -0.05, 0, material("#8a6842"));
      box(fg, f.w - 0.4, 0.06, f.l - 0.4, 0, 0.11, 0, asphalt);
      for (const s of [-1, 1])
        box(fg, 0.18, 0.45, f.l, s * (f.w / 2 - 0.1), 0.24, 0, ochre);
      scene.add(fg);
      return { id: f.id, fg };
    });

    this.dynConveyors = (course.conveyors || []).map((cv) => {
      const cg = new T.Group();
      cg.position.set(cv.x, 0.03, cv.z);
      box(cg, cv.w, 0.05, cv.l, 0, 0, 0, material("#243138"));
      const stripes = [];
      for (let x = -cv.w / 2 + 0.8; x < cv.w / 2; x += 1.5) {
        const st = box(cg, 0.28, 0.06, cv.l - 0.4, x, 0.01, 0, material("#58d4ff"));
        stripes.push(st);
      }
      scene.add(cg);
      return { cv, stripes };
    });

    this.dynTurntables = (course.turntables || []).map((tt) => {
      const tg = new T.Group();
      tg.position.set(tt.x, 0.02, tt.z);
      cyl(tg, tt.r, tt.r + 0.15, 0.06, 36, 0, 0, 0, charcoal);
      cyl(tg, tt.r - 0.25, tt.r - 0.25, 0.07, 36, 0, 0.01, 0, asphalt);
      for (let a = 0; a < 4; a++) {
        const bar = box(tg, tt.r * 1.9, 0.075, 0.18, 0, 0.015, 0, ochre);
        bar.rotation.y = (a * Math.PI) / 4;
      }
      scene.add(tg);
      return { tg };
    });

    this.dynWash = null;
    if (course.washZone) {
      const wz = course.washZone;
      const wg = new T.Group();
      wg.position.set(wz.x, 0, wz.z);
      box(wg, wz.w, 0.04, wz.l, 0, 0.02, 0, material("#3c92bd"));
      box(wg, wz.w + 2.4, 0.35, 0.65, 0, 2.75, 0, material("#3c92bd"));
      const rollers = [];
      for (const s of [-1, 1]) {
        const rl = cyl(wg, 0.42, 0.42, 2.2, 12, s * 1.65, 1.3, 0, material("#64d6ff"));
        rollers.push(rl);
      }
      scene.add(wg);
      this.dynWash = { rollers };
    }

    this.dynCharge = null;
    if (course.chargeZone) {
      const cz = course.chargeZone;
      const cg = new T.Group();
      cg.position.set(cz.x, 0.02, cz.z);
      const ringMat = new T.MeshBasicMaterial({ color: "#4de88a", side: T.DoubleSide });
      this.savedMaterials.push(ringMat);
      const ring = new T.Mesh(new T.RingGeometry(cz.r * 0.72, cz.r, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      cg.add(ring);
      scene.add(cg);
      this.dynCharge = { ringMat };
    }

    this.dynPhotos = (course.photoZones || []).map((pz) => {
      const pg = new T.Group();
      pg.position.set(pz.x, 0.02, pz.z);
      const mat = new T.MeshBasicMaterial({ color: "#ffe270", side: T.DoubleSide });
      this.savedMaterials.push(mat);
      const ring = new T.Mesh(new T.RingGeometry(pz.r * 0.7, pz.r, 24), mat);
      ring.rotation.x = -Math.PI / 2;
      pg.add(ring);
      scene.add(pg);
      return { id: pz.id, mat };
    });

    this.dynBarrels = (course.barrels || []).map((br) => {
      const meshB = cyl(scene, 0.44, 0.44, 1.05, 14, br.x, 0.54, br.z, material("#48a2c7", 0.45, 0.35));
      return { id: br.id, mesh: meshB };
    });

    this.dynTraffic = (course.traffic || []).map((t) => {
      const spec =
        CARS.find((c) => c.model === t.model) || {
          ...CARS[0],
          model: t.model || "taxi",
          color: t.color || "#f2c12e",
        };
      const mdl = carModel({ ...spec, color: t.color || spec.color });
      if (t.isRacer) {
        attachNitroFlames(mdl, spec, this.savedMaterials, false);
      }
      mdl.vehicle.position.set(t.x ?? t.path[0].x, (t.y || 0) + 0.03, t.z ?? t.path[0].z);
      scene.add(mdl.vehicle);
      return { id: t.id, mdl };
    });

    this.dynSweepers = (course.sweepers || []).map((sw, idx) => {
      const len = sw.len || 5.5;
      const w = sw.width || 0.42;
      const sg = new T.Group();
      sg.position.set(sw.x, 0.52, sw.z);
      cyl(scene, 0.34, 0.4, 1.1, 10, sw.x, 0.55, sw.z, charcoal);
      box(sg, w, 0.36, len, 0, 0, 0, material("#f07c29", 0.15, 0.45));
      for (let zOff = -len * 0.42; zOff <= len * 0.42; zOff += 1.0) {
        box(sg, w + 0.03, 0.38, 0.34, 0, 0, zOff, ochre);
      }
      scene.add(sg);
      return { id: idx, sg };
    });

    this.dynCoins = (course.coinPickups || []).map((cp, idx) => {
      const mat = new T.MeshStandardMaterial({
        color: "#ffd94a",
        emissive: "#e8a81c",
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.65,
      });
      this.savedMaterials.push(mat);
      const torus = new T.Mesh(new T.TorusGeometry(0.68, 0.14, 10, 24), mat);
      torus.position.set(cp.x, 0.92, cp.z);
      torus.castShadow = true;
      scene.add(torus);
      return { id: cp.id || `coin_${idx}`, torus };
    });

    this.dynBalloons = [];
    if (course.balloons) {
      const bSphereGeo = new T.SphereGeometry(0.95, 14, 12);
      const bCrateGeo = new T.BoxGeometry(0.45, 0.4, 0.45);
      const bShadowGeo = new T.CircleGeometry(1.05, 18);
      const crateMat = material("#9c7246");
      const shadowMat = new T.MeshBasicMaterial({
        color: "#0b1111",
        transparent: true,
        opacity: 0.38,
      });
      this.savedMaterials.push(shadowMat);
      for (let i = 0; i < (course.balloons.maxActive || 3); i++) {
        const bg = new T.Group();
        const bMat = new T.MeshStandardMaterial({ color: "#ff5c7c", roughness: 0.35 });
        this.savedMaterials.push(bMat);
        const sph = new T.Mesh(bSphereGeo, bMat);
        sph.position.y = 0.75;
        sph.castShadow = true;
        const crt = new T.Mesh(bCrateGeo, crateMat);
        crt.position.y = -0.55;
        bg.add(sph, crt);
        bg.visible = false;
        const shMesh = new T.Mesh(bShadowGeo, shadowMat);
        shMesh.rotation.x = -Math.PI / 2;
        shMesh.position.y = 0.035;
        shMesh.visible = false;
        scene.add(bg, shMesh);
        this.dynBalloons.push({ bg, bMat, shMesh });
      }
    }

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
      let inst = new T.InstancedMesh(geo, mat, Math.max(1, n));
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = n;
      scene.add(inst);
      this.coneParts.push({ inst, y });
    }
    this.coneDummy = new T.Object3D();
    this.updateCones(null);
    this.car = carModel(car);
    attachNitroFlames(this.car, car, this.savedMaterials, course.mode === "race");
    if (this.car.lights?.materials) {
      this.savedMaterials.push(...this.car.lights.materials);
    }

    // Valet waypoints + repair station + articulated trailer + ghost car + rain
    this.dynValet = (course.valetPoints || []).map((vp) => {
      const vg = new T.Group();
      vg.position.set(vp.x, (vp.y || 0) + 0.03, vp.z);
      const rMat = new T.MeshBasicMaterial({ color: "#5ce1e6", side: T.DoubleSide, transparent: true, opacity: 0.75 });
      this.savedMaterials.push(rMat);
      const ring = new T.Mesh(new T.RingGeometry(vp.r * 0.72, vp.r, 28), rMat);
      ring.rotation.x = -Math.PI / 2;
      vg.add(ring);
      scene.add(vg);
      return { id: vp.id, vg, rMat };
    });

    this.dynRepair = null;
    if (course.repairZone) {
      const rz = course.repairZone;
      const rad = rz.r || Math.min(rz.w || 4.6, rz.l || 5.8) * 0.52;
      const rg = new T.Group();
      rg.position.set(rz.x, 0.03, rz.z);
      const rMat = new T.MeshBasicMaterial({ color: "#58e88b", side: T.DoubleSide, transparent: true, opacity: 0.72 });
      this.savedMaterials.push(rMat);
      const ring = new T.Mesh(new T.RingGeometry(rad * 0.74, rad, 28), rMat);
      ring.rotation.x = -Math.PI / 2;
      const cross1 = new T.Mesh(new T.PlaneGeometry(1.1, 0.28), rMat);
      cross1.rotation.x = -Math.PI / 2;
      cross1.position.y = 0.01;
      const cross2 = new T.Mesh(new T.PlaneGeometry(0.28, 1.1), rMat);
      cross2.rotation.x = -Math.PI / 2;
      cross2.position.y = 0.01;
      rg.add(ring, cross1, cross2);
      scene.add(rg);
      this.dynRepair = { rg, rMat };
    }

    this.dynTrailer = null;
    if (course.trailer) {
      this.dynTrailer = buildTrailerModel(course.trailer);
      if (this.dynTrailer.lights?.materials) {
        this.savedMaterials.push(...this.dynTrailer.lights.materials);
      }
      scene.add(this.dynTrailer.vehicle);
    }

    this.dynGhost = buildGhostCar(car);
    this.savedMaterials.push(this.dynGhost.ghostMat);
    this.dynGhost.vehicle.visible = false;
    scene.add(this.dynGhost.vehicle);
    this.ghostSamples = Array.isArray(opts.ghost) && opts.ghost.length > 1 ? opts.ghost : null;

    this.isNight = isNight;
    this.isFog = isFog;
    this.isRain = isRain;
    this.isLowLight = isNight || isFog || isRain;
    this.headLightPool = null;
    this.carLights = { spots: [], rear: null, strobe: null, model: car.model };
    const L = this.car.lights;
    const lv = car.lights || 0;
    if (lv >= 1 && L) {
      const spotCol = lv >= 3 ? "#eff9ff" : lv >= 2 ? "#f8fbff" : "#ffe7aa";
      const spotDist = lv >= 3 ? 44 : lv >= 2 ? 34 : 26;
      const spotAngle = lv >= 3 ? 0.64 : lv >= 2 ? 0.56 : 0.5;
      for (const s of [-1, 1]) {
        const spot = new T.SpotLight(spotCol, 0, spotDist, spotAngle, 0.68, 1.18);
        spot.castShadow = false;
        spot.position.set(s * L.lx, L.frontY, L.frontZ + 0.08);
        spot.target.position.set(s * L.lx * 0.42, Math.max(0.06, L.frontY - 0.36), L.frontZ + 17);
        this.car.vehicle.add(spot, spot.target);
        this.carLights.spots.push(spot);
      }
      this.headLightPool = this.carLights.spots[0] || null;
    }
    if (lv >= 1 && L) {
      const rearPt = new T.PointLight("#ff2626", 0, 8.0, 1.55);
      rearPt.castShadow = false;
      rearPt.position.set(0, L.tailY + 0.08, L.tailZ - 0.32);
      rearPt.visible = false;
      this.car.vehicle.add(rearPt);
      this.carLights.rear = rearPt;
    }
    if (["police", "ambulance", "fire", "tow", "forklift"].includes(car.model)) {
      const strobe = new T.PointLight("#ff3030", 0, 11.5, 1.65);
      strobe.castShadow = false;
      strobe.position.set(0, roofHeight(car) + 0.34, 0);
      strobe.visible = false;
      this.car.vehicle.add(strobe);
      this.carLights.strobe = strobe;
    }

    this.rainMesh = null;
    this.rainDrops = [];
    if (isRain) {
      const rainCount = isSoftwareGl ? 90 : 180;
      const rainGeo = new T.BoxGeometry(0.025, 0.85, 0.025);
      const rainMat = new T.MeshBasicMaterial({
        color: "#b8d6e8",
        transparent: true,
        opacity: 0.42,
      });
      this.savedMaterials.push(rainMat);
      this.rainMesh = new T.InstancedMesh(rainGeo, rainMat, rainCount);
      this.rainMesh.frustumCulled = false;
      scene.add(this.rainMesh);
      const rRand = rng(901 + course.i);
      for (let i = 0; i < rainCount; i++) {
        this.rainDrops.push({
          ox: (rRand() - 0.5) * 32,
          oz: (rRand() - 0.5) * 32,
          y: rRand() * 14,
          spd: 14 + rRand() * 6,
        });
      }
    }

    this.roofCargo = null;
    this.spilledMelons = [];
    if (course.cargo) {
      this.roofCargo = addRoofBasket(this.car.body, car, course.cargo.count);
      const melonSkin = material("#2f7d32", 0.05, 0.48);
      const mGeo = new T.SphereGeometry(0.125, 10, 8);
      for (let i = 0; i < course.cargo.count; i++) {
        const m = new T.Mesh(mGeo, melonSkin);
        m.castShadow = true;
        m.visible = false;
        scene.add(m);
        this.spilledMelons.push(m);
      }
    }
    scene.add(this.car.vehicle);

    // Pre-allocated InstancedMesh pool for dynamic tire skidmarks
    this.maxSkids = 900;
    const skidGeo = new T.PlaneGeometry(0.24, 1);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new T.MeshBasicMaterial({
      color: course.ice ? "#a4c8db" : "#111514",
      transparent: true,
      opacity: course.ice ? 0.34 : 0.46,
      depthWrite: false,
    });
    this.savedMaterials.push(skidMat);
    this.skidMesh = new T.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.count = 0;
    this.skidMesh.frustumCulled = false;
    scene.add(this.skidMesh);
    this.skidHead = 0;
    this.skidCount = 0;
    this.prevWheelPos = [null, null, null, null];

    // Pre-allocated InstancedMesh pool for tire & engine damage smoke particles
    this.maxSmoke = 120;
    const smokeGeo = new T.IcosahedronGeometry(0.32, 1);
    const smokeMat = new T.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.savedMaterials.push(smokeMat);
    this.smokeMesh = new T.InstancedMesh(smokeGeo, smokeMat, this.maxSmoke);
    this.smokeMesh.count = 0;
    this.smokeMesh.frustumCulled = false;
    scene.add(this.smokeMesh);
    this.smokePuffs = [];
    this.smokeSpawnAcc = 0;
    this.fxDummy = new T.Object3D();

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
  render(drive, dt, camMode = 0) {
    if (!this.width || !this.scene) return;
    if (!this.fx) this.fx = new Effects(this.scene, this.course, this.quality);
    const mode = typeof camMode === "number" ? camMode : camMode ? 1 : 0;
    const modeChanged = mode !== this.lastCamMode;
    const hasAnimatedWorld = Boolean(
      this.dynTraffic.length ||
        this.dynSweepers.length ||
        this.dynCoins.length ||
        this.dynBalloons.length ||
        this.dynFerries.length ||
        this.dynConveyors.length ||
        this.dynTurntables.length ||
        this.dynWash ||
        this.dynRaceCp ||
        this.dynDragTree ||
        this.dynStuntRings.length ||
        this.dynDeliveryBeacon ||
        drive.countdown > 0 ||
        this.rainMesh ||
        this.carLights?.strobe ||
        drive.turnSignal ||
        drive.hazard ||
        drive.health <= 3 ||
        (this.ghostSamples && drive.moved) ||
        drive.elevators.some((e) => e.state === "moving") ||
        drive.gates.some((g) => g.open > 0 && g.open < 1),
    );
    if (
      hasAnimatedWorld ||
      this.resetCam ||
      this._camSettling ||
      this.smokePuffs.length > 0 ||
      (drive.driftIntensity || 0) > 0.05 ||
      modeChanged ||
      Math.abs(drive.v) > 0.005 ||
      Boolean(drive.nitroActive) ||
      Math.abs(drive.suspVy || 0) > 0.01 ||
      Boolean(drive.cargo?.items.some((it) => it.spilled && (Math.abs(it.vx) > 0.04 || Math.abs(it.vy) > 0.04 || Math.abs(it.vz) > 0.04))) ||
      this.shake > 0.001 ||
      this.fx.active ||
      drive.near ||
      Math.abs((this.oldSteer || 0) - drive.steering) > 0.0001
    )
      this.idle = 0;
    else this.idle = (this.idle || 0) + dt;
    this.oldSteer = drive.steering;
    this.lastCamMode = mode;
    if (this.idle > 2.8) return;
    this.clock += dt;
    this.fx.update(dt);
    this.fx.bay(
      drive.near && drive.status === "run" && drive.mode === "park"
        ? { ...parkingState(drive), park: drive.park }
        : null,
      this.reducedMotion ? 0 : this.clock,
    );
    this.fx.guide(
      drive,
      drive.mode === "park" && !drive.isEndless && drive.status === "run"
        ? drive.activeTarget?.() || this.course.goal
        : null,
      this.reducedMotion ? 0 : this.clock,
    );
    if (this.sunFollow && this.sun) {
      this.sun.position.set(drive.x - 16, 34, drive.z + 9);
      this.sun.target.position.set(drive.x, 0, drive.z);
    }
    const p = this.car;
    p.vehicle.position.set(drive.x, drive.y + 0.02 + (drive.suspY || 0), drive.z);
    p.vehicle.rotation.y = drive.h;
    p.vehicle.rotation.x = drive.slopePitch || 0;
    p.vehicle.rotation.z = drive.terrainRoll || 0;
    p.body.rotation.z = drive.roll;
    p.body.rotation.x = drive.pitch;
    if (p.nitroFx) {
      const on = Boolean(drive.nitroActive);
      p.nitroFx.group.visible = on;
      if (on) {
        const pulse = 0.86 + Math.sin(this.clock * 66) * 0.28;
        const flareW = 1.0 + Math.cos(this.clock * 54) * 0.16;
        for (const pr of p.nitroFx.pairs) {
          pr.out.scale.set(flareW, flareW, pulse * 1.18);
          pr.inn.scale.set(1, 1, pulse * 1.05);
        }
        if (p.nitroFx.light) {
          p.nitroFx.light.intensity = (this.isNight ? 7.5 : 4.2) * pulse;
        }
      } else if (p.nitroFx.light) {
        p.nitroFx.light.intensity = 0;
      }
    }
    for (let w of p.wheels) {
      const dir = w.steerDir !== undefined ? w.steerDir : w.front ? 1 : 0;
      w.parent.rotation.y = dir * drive.steering;
      w.wh.rotation.x = drive.rotation * (w.spinScale || 1);
    }
    const blinkOn = Math.floor((drive.blinkTimer || this.clock) * 2.4) % 2 === 0;
    const reversing = drive.v < -0.15;
    if (p.lights) {
      const L = p.lights;
      L.brakeMat.emissiveIntensity = drive.braking ? (L.level === 0 ? 1.3 : 2.8) : L.level === 0 ? 0.12 : 0.46;
      L.revMat.emissiveIntensity = reversing ? 2.6 : 0.0;
      if (L.turnLMat) L.turnLMat.emissiveIntensity = (drive.turnSignal > 0 || drive.hazard) && blinkOn ? 2.9 : 0;
      if (L.turnRMat) L.turnRMat.emissiveIntensity = (drive.turnSignal < 0 || drive.hazard) && blinkOn ? 2.9 : 0;
      if (L.lensGlowMat) {
        L.lensGlowMat.emissiveIntensity = drive.highBeam
          ? (L.level >= 3 ? 2.6 : L.level >= 2 ? 2.0 : 1.4)
          : 0.22;
      }
      if (L.beamMat) {
        L.beamMat.opacity = !drive.highBeam
          ? 0.0
          : this.isNight
            ? (L.level >= 3 ? (drive.creepMode ? 0.36 : 0.29) : 0.22)
            : (L.level >= 3 ? 0.17 : 0.12);
      }
      if (L.drlMat) {
        L.drlMat.emissiveIntensity = drive.highBeam ? 1.55 : 0.45;
      }
    }
    if (this.carLights) {
      const lv = p.lights?.level || 0;
      const beamOn = Boolean(drive.highBeam) && lv >= 1;
      const wMult = this.isNight ? 1.65 : this.isFog ? 1.35 : this.isRain ? 1.15 : 0.55;
      const baseI = lv >= 3 ? (drive.creepMode ? 48 : 42) : lv >= 2 ? 34 : 24;
      for (const sp of this.carLights.spots) {
        sp.visible = beamOn;
        sp.intensity = beamOn ? baseI * wMult : 0;
      }
      const rearPt = this.carLights.rear;
      if (rearPt) {
        if (reversing) {
          rearPt.visible = true;
          rearPt.color.set("#eef7ff");
          rearPt.distance = 9.0;
          rearPt.intensity = this.isNight ? 6.4 : this.isLowLight ? 4.4 : 2.1;
        } else if (drive.braking) {
          rearPt.visible = true;
          rearPt.color.set("#ff2424");
          rearPt.distance = 7.2;
          rearPt.intensity = this.isNight ? 5.2 : this.isLowLight ? 3.5 : 1.7;
        } else if (beamOn && this.isLowLight) {
          rearPt.visible = true;
          rearPt.color.set("#d91c1c");
          rearPt.distance = 5.4;
          rearPt.intensity = this.isNight ? 1.8 : 1.0;
        } else {
          rearPt.visible = false;
          rearPt.intensity = 0;
        }
      }
      const strobe = this.carLights.strobe;
      if (strobe) {
        const phase = Math.floor(this.clock * 7.2) % 4;
        const mName = this.carLights.model;
        if (mName === "police") {
          strobe.visible = phase === 0 || phase === 2;
          strobe.color.set(phase === 0 ? "#ff2636" : "#268bff");
          strobe.intensity = this.isNight ? 7.5 : 3.2;
        } else if (mName === "ambulance" || mName === "fire") {
          strobe.visible = phase === 0 || phase === 2;
          strobe.color.set(phase === 0 ? "#ff2e2e" : mName === "ambulance" ? "#3c9dff" : "#ffb42b");
          strobe.intensity = this.isNight ? 7.2 : 3.0;
        } else {
          // tow / forklift amber warning beacon
          strobe.visible = phase % 2 === 0;
          strobe.color.set("#ffaa22");
          strobe.intensity = this.isNight ? 5.4 : 2.2;
        }
      }
    }
    this.updateCones(drive);

    // Emit dynamic tire skidmarks & tire + engine smoke particles
    if (this.skidMesh && drive.wheelPhysics) {
      let skidDirty = false;
      const fd = this.fxDummy;
      for (let i = 0; i < 4; i++) {
        const wp = drive.wheelPhysics[i];
        if (!wp || wp.skid <= 0.22) {
          this.prevWheelPos[i] = null;
          continue;
        }
        const prev = this.prevWheelPos[i];
        if (!prev) {
          this.prevWheelPos[i] = { x: wp.x, y: wp.y, z: wp.z };
          continue;
        }
        const dx = wp.x - prev.x;
        const dz = wp.z - prev.z;
        const segLen = Math.hypot(dx, dz);
        if (segLen >= 0.09) {
          if (segLen <= 2.4) {
            fd.position.set(
              (prev.x + wp.x) * 0.5,
              Math.max(prev.y, wp.y) + 0.018,
              (prev.z + wp.z) * 0.5,
            );
            fd.rotation.set(0, Math.atan2(dx, dz), 0);
            fd.scale.set(0.85 + wp.skid * 0.55, 1, segLen * 1.18);
            fd.updateMatrix();
            this.skidMesh.setMatrixAt(this.skidHead, fd.matrix);
            this.skidHead = (this.skidHead + 1) % this.maxSkids;
            if (this.skidCount < this.maxSkids) this.skidCount++;
            skidDirty = true;
          }
          this.prevWheelPos[i] = { x: wp.x, y: wp.y, z: wp.z };
        }
      }
      if (skidDirty) {
        this.skidMesh.count = this.skidCount;
        this.skidMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.smokeMesh && drive.wheelPhysics) {
      this.smokeSpawnAcc += dt;
      if (this.smokeSpawnAcc >= 0.038) {
        this.smokeSpawnAcc = 0;
        for (let i = 0; i < 4; i++) {
          const wp = drive.wheelPhysics[i];
          if (!wp || wp.smoke <= 0.24) continue;
          if (this.smokePuffs.length >= this.maxSmoke) this.smokePuffs.shift();
          const ang = (this.clock * 17.3 + i * 2.1) % (Math.PI * 2);
          this.smokePuffs.push({
            x: wp.x + Math.cos(ang) * 0.12,
            y: wp.y + 0.16,
            z: wp.z + Math.sin(ang) * 0.12,
            vx: -drive.vx * 0.12 + Math.cos(ang) * 0.42,
            vy: 0.72 + wp.smoke * 0.65,
            vz: -drive.vz * 0.12 + Math.sin(ang) * 0.42,
            age: 0,
            life: 0.58 + wp.smoke * 0.34,
            s0: 0.55 + wp.smoke * 0.5,
            dark: false,
          });
        }
        // Engine damage smoke when vehicle health <= 3
        if (drive.health <= 3) {
          if (this.smokePuffs.length >= this.maxSmoke) this.smokePuffs.shift();
          const hp = drive.worldPoint(0, (drive.car.length || 4.2) * 0.34);
          const dmgScale = (4 - drive.health) * 0.25;
          this.smokePuffs.push({
            x: hp.x + (Math.sin(this.clock * 19) * 0.1),
            y: drive.y + 0.92,
            z: hp.z + (Math.cos(this.clock * 23) * 0.1),
            vx: -drive.vx * 0.08 + Math.sin(this.clock * 7) * 0.25,
            vy: 0.95 + dmgScale * 0.6,
            vz: -drive.vz * 0.08 + Math.cos(this.clock * 5) * 0.25,
            age: 0,
            life: 0.75 + dmgScale * 0.25,
            s0: 0.45 + dmgScale * 0.35,
            dark: true,
          });
        }
      }
      const fd = this.fxDummy;
      this._smokeTireColor.set(this.course.ice ? "#e5f6ff" : "#dce3de");
      const tireTint = this._smokeTireColor;
      const engTint = this._smokeEngColor;
      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const pf = this.smokePuffs[i];
        pf.age += dt;
        if (pf.age >= pf.life) {
          this.smokePuffs.splice(i, 1);
          continue;
        }
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.z += pf.vz * dt;
        pf.vx *= Math.exp(-2.1 * dt);
        pf.vz *= Math.exp(-2.1 * dt);
        const u = pf.age / pf.life;
        const grow = u < 0.6 ? 0.55 + u * 2.1 : 1.81 * (1 - (u - 0.6) / 0.4);
        const sc = Math.max(0.02, pf.s0 * grow);
        fd.position.set(pf.x, pf.y, pf.z);
        fd.rotation.set(pf.age * 1.4, pf.age * 0.9, 0);
        fd.scale.setScalar(sc);
        fd.updateMatrix();
        this.smokeMesh.setMatrixAt(i, fd.matrix);
        this.smokeMesh.setColorAt(i, pf.dark ? engTint : tireTint);
      }
      this.smokeMesh.count = this.smokePuffs.length;
      if (this.smokePuffs.length > 0 || this.smokeMesh.count === 0) {
        this.smokeMesh.instanceMatrix.needsUpdate = true;
        if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;
      }
    }

    // Rain streaks animation
    if (this.rainMesh && this.rainDrops.length) {
      const fd = this.fxDummy;
      for (let i = 0; i < this.rainDrops.length; i++) {
        const rd = this.rainDrops[i];
        rd.y -= rd.spd * dt;
        if (rd.y < 0) rd.y += 14;
        fd.position.set(drive.x + rd.ox, rd.y, drive.z + rd.oz);
        fd.rotation.set(0.12, 0, -0.06);
        fd.scale.set(1, 1, 1);
        fd.updateMatrix();
        this.rainMesh.setMatrixAt(i, fd.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Sync goal pad active vs passive visual
    if (this.goalPadMat) {
      this.goalPadMat.color.set(drive.goalActive ? "#d5fc61" : "#c79a44");
      this.goalPadMat.opacity = drive.goalActive ? 0.55 : 0.26;
    }

    // Valet checkpoints & repair zone
    const nextVp = drive.valetPoints?.find((v) => !v.done);
    for (const dv of this.dynValet || []) {
      const st = drive.valetPoints.find((v) => v.id === dv.id);
      if (!st) continue;
      if (st.done) {
        dv.rMat.color.set("#8cff66");
        dv.rMat.opacity = 0.22;
      } else if (nextVp && nextVp.id === dv.id) {
        dv.rMat.color.set("#5ce1e6");
        dv.rMat.opacity = 0.72 + Math.sin(this.clock * 4) * 0.18;
      } else {
        dv.rMat.color.set("#7da1a4");
        dv.rMat.opacity = 0.32;
      }
    }
    if (this.dynRepair) {
      this.dynRepair.rMat.opacity = drive.health < 5 ? 0.75 + Math.sin(this.clock * 5) * 0.2 : 0.3;
    }

    // Articulated Trailer
    if (this.dynTrailer && drive.trailer) {
      const tr = drive.trailer;
      this.dynTrailer.vehicle.position.set(tr.x, tr.y + 0.02, tr.z);
      this.dynTrailer.vehicle.rotation.y = tr.h;
      for (const w of this.dynTrailer.wheels) {
        w.wh.rotation.x = tr.rot;
      }
      const tl = this.dynTrailer.lights;
      if (tl) {
        tl.brakeMat.emissiveIntensity = drive.braking ? 2.6 : 0.4;
        tl.turnLMat.emissiveIntensity = (drive.turnSignal > 0 || drive.hazard) && blinkOn ? 2.8 : 0;
        tl.turnRMat.emissiveIntensity = (drive.turnSignal < 0 || drive.hazard) && blinkOn ? 2.8 : 0;
      }
    }

    // Ghost replay interpolation
    if (this.dynGhost && this.ghostSamples && this.ghostSamples.length > 1 && drive.moved) {
      this.dynGhost.vehicle.visible = true;
      const samples = this.ghostSamples;
      const tNow = drive.time;
      let idx = 0;
      while (idx < samples.length - 1 && samples[idx + 1][0] < tNow) idx++;
      const a = samples[idx];
      const bSample = samples[Math.min(idx + 1, samples.length - 1)];
      const spanT = Math.max(0.001, bSample[0] - a[0]);
      const u = clamp((tNow - a[0]) / spanT, 0, 1);
      const gx = a[1] + (bSample[1] - a[1]) * u;
      const gy = a[2] + (bSample[2] - a[2]) * u;
      const gz = a[3] + (bSample[3] - a[3]) * u;
      const dh = Math.atan2(Math.sin(bSample[4] - a[4]), Math.cos(bSample[4] - a[4]));
      this.dynGhost.vehicle.position.set(gx, gy + 0.02, gz);
      this.dynGhost.vehicle.rotation.y = a[4] + dh * u;
    } else if (this.dynGhost) {
      this.dynGhost.vehicle.visible = false;
    }

    // Sync dynamic world elements
    for (const db of this.dynButtons) {
      const st = drive.buttons.find((b) => b.id === db.id);
      if (!st) continue;
      db.cap.position.y = st.pressed ? 0.045 : 0.09;
      db.mat.color.set(st.pressed ? "#87f558" : st.color || "#f5c542");
      db.mat.emissive.set(st.pressed ? "#87f558" : st.color || "#f5c542");
    }
    for (const dg of this.dynGates) {
      const st = drive.gates.find((g) => g.id === dg.id);
      if (st) dg.arm.rotation.x = -st.open * Math.PI * 0.46;
    }
    for (const de of this.dynElevators) {
      const st = drive.elevators.find((e) => e.id === de.id);
      if (st) {
        de.plat.position.y = st.y;
        de.plat.rotation.y = st.rot;
      }
    }
    for (const df of this.dynFerries) {
      const st = drive.ferries.find((f) => f.id === df.id);
      if (st) df.fg.position.set(st.x, 0.12, st.z);
    }
    for (const dtItem of this.dynTraffic) {
      const st = drive.traffic.find((t) => t.id === dtItem.id);
      if (st) {
        dtItem.mdl.vehicle.position.set(st.x, (st.y || 0) + 0.02, st.z);
        dtItem.mdl.vehicle.rotation.y = st.h;
        dtItem.mdl.vehicle.rotation.x = st.slopePitch || 0;
        dtItem.mdl.body.rotation.x = st.pitch || 0;
        dtItem.mdl.body.rotation.z = st.roll || 0;
        if (dtItem.mdl.nitroFx) {
          const nOn = Boolean(st.nitroActive);
          dtItem.mdl.nitroFx.group.visible = nOn;
          if (nOn) {
            const pScale = 0.84 + Math.sin(this.clock * 62 + dtItem.id.length) * 0.26;
            for (const pr of dtItem.mdl.nitroFx.pairs) {
              pr.out.scale.set(1, 1, pScale);
              pr.inn.scale.set(1, 1, pScale);
            }
          }
        }
        if (st.driftIntensity > 0.36 && this.smokeMesh && this.smokePuffs.length < this.maxSmoke && this.smokeSpawnAcc === 0) {
          const rOff = -1.6;
          this.smokePuffs.push({
            x: st.x + Math.sin(st.h) * rOff,
            y: (st.y || 0) + 0.16,
            z: st.z + Math.cos(st.h) * rOff,
            vx: -(st.vx || 0) * 0.1,
            vy: 0.65,
            vz: -(st.vz || 0) * 0.1,
            age: 0,
            life: 0.45,
            s0: 0.55,
            dark: false,
          });
        }
        for (const w of dtItem.mdl.wheels) {
          const dir = w.steerDir !== undefined ? w.steerDir : w.front ? 1 : 0;
          w.parent.rotation.y = dir * (st.steer || 0);
          w.wh.rotation.x = (st.wheelRot || 0) * (w.spinScale || 1);
        }
        const tl = dtItem.mdl.lights;
        if (tl) {
          tl.brakeMat.emissiveIntensity = st.braking ? 2.6 : 0.42;
          if (tl.turnLMat) tl.turnLMat.emissiveIntensity = st.signal > 0 && blinkOn ? 2.6 : 0;
          if (tl.turnRMat) tl.turnRMat.emissiveIntensity = st.signal < 0 && blinkOn ? 2.6 : 0;
        }
      }
    }
    for (const dcv of this.dynConveyors) {
      const shift = (this.clock * 1.4 * Math.sign(dcv.cv.fx || 1)) % 1.5;
      for (let i = 0; i < dcv.stripes.length; i++) {
        const baseX = -dcv.cv.w / 2 + 0.8 + i * 1.5;
        let x = baseX + shift;
        if (x > dcv.cv.w / 2 - 0.3) x -= dcv.cv.w - 0.6;
        if (x < -dcv.cv.w / 2 + 0.3) x += dcv.cv.w - 0.6;
        dcv.stripes[i].position.x = x;
      }
    }
    for (let i = 0; i < this.dynTurntables.length; i++) {
      const tt = this.course.turntables[i];
      this.dynTurntables[i].tg.rotation.y += (tt.omega || 0) * dt;
    }
    if (this.dynWash) {
      for (let i = 0; i < this.dynWash.rollers.length; i++) {
        this.dynWash.rollers[i].rotation.y += (i === 0 ? 4 : -4) * dt;
      }
    }
    if (this.dynCharge) {
      this.dynCharge.ringMat.color.set(drive.chargeDone ? "#b9ff5c" : "#4de88a");
    }
    for (const dp of this.dynPhotos) {
      const st = drive.photoZones.find((z) => z.id === dp.id);
      if (st) dp.mat.color.set(st.done ? "#8cff66" : "#ffe270");
    }
    for (const db of this.dynBarrels) {
      const st = drive.barrels.find((b) => b.id === db.id);
      if (st) db.mesh.visible = !st.collected;
    }
    for (const dsw of this.dynSweepers || []) {
      const st = drive.sweepers[dsw.id];
      if (st) {
        dsw.sg.position.set(st.cx, 0.52, st.cz);
        dsw.sg.rotation.y = st.h;
      }
    }
    for (const dc of this.dynCoins || []) {
      const st = drive.coinPickups.find((cp) => cp.id === dc.id);
      if (st) {
        dc.torus.visible = !st.collected;
        if (!st.collected) {
          dc.torus.rotation.y = this.clock * 2.4;
          dc.torus.position.y = 0.88 + Math.sin(this.clock * 3.2) * 0.1;
        }
      }
    }
    if (this.roofCargo && drive.cargo) {
      for (let i = 0; i < this.roofCargo.melons.length; i++) {
        const it = drive.cargo.items[i];
        const mGrp = this.roofCargo.melons[i].group;
        mGrp.visible = Boolean(it?.active);
        if (it?.active) {
          mGrp.position.set(it.lx, it.ly, it.lz);
          mGrp.rotation.set(it.rx || 0, 0, it.rz || 0);
        }
        if (this.spilledMelons[i]) {
          this.spilledMelons[i].visible = Boolean(it?.spilled);
          if (it?.spilled) {
            this.spilledMelons[i].position.set(it.wx, it.wy, it.wz);
            this.spilledMelons[i].rotation.set(it.rx || 0, 0, it.rz || 0);
          }
        }
      }
    }
    if (this.dynBalloons.length && drive.balloons) {
      for (let i = 0; i < this.dynBalloons.length; i++) {
        const pool = this.dynBalloons[i];
        const it = drive.balloons.items[i];
        if (!it) {
          pool.bg.visible = false;
          pool.shMesh.visible = false;
          continue;
        }
        pool.bg.visible = true;
        pool.shMesh.visible = true;
        const bob = Math.sin(this.clock * 2.6 + it.phase) * 0.16;
        pool.bg.position.set(it.x, it.y + bob, it.z);
        pool.bMat.color.set(it.color);
        pool.shMesh.position.set(it.x, 0.035, it.z);
      }
    }

    // Sync Simulation Hub dynamic visuals (Race checkpoint, Start Gantry lights, Drag lights, Stunt rings, Delivery beacon)
    if (this.dynRaceCp && drive.race) {
      const cp = drive.race.checkpoints[drive.race.cpIndex];
      if (cp) {
        this.dynRaceCp.cpGrp.position.set(cp.x, cp.y || 0, cp.z);
        this.dynRaceCp.cpGrp.rotation.y = cp.h || 0;
        const col = cp.isFinish ? "#ffbe3b" : "#38d9ff";
        this.dynRaceCp.ringMat.color.set(col);
        this.dynRaceCp.colMat.color.set(col);
        this.dynRaceCp.ringMat.opacity = 0.65 + Math.sin(this.clock * 5) * 0.2;
      }
    }
    if (this.dynRaceLights?.bulbs?.length && drive.race) {
      const cd = drive.countdown;
      const litIdx = cd > 2.0 ? 0 : cd > 1.0 ? 1 : cd > 0 ? 2 : 3;
      this.dynRaceLights.bulbs.forEach((bMat, i) => {
        bMat.emissiveIntensity = i === litIdx ? 3.2 : i < litIdx && litIdx < 3 ? 0.65 : 0.08;
      });
    }
    if (this.dynDragTree && drive.drag) {
      const cd = drive.countdown;
      const litIdx = cd > 2.0 ? 0 : cd > 1.0 ? 1 : cd > 0 ? 2 : 3;
      this.dynDragTree.bulbs.forEach((bMat, i) => {
        bMat.emissiveIntensity = i === litIdx ? 3.2 : i < litIdx && litIdx < 3 ? 0.6 : 0.06;
      });
    }
    if (this.dynStuntRings.length && drive.stunt) {
      for (const sr of this.dynStuntRings) {
        const st = drive.stunt.rings.find((r) => r.id === sr.id);
        if (!st) continue;
        sr.torus.rotation.y = this.clock * 0.9;
        const ready = st.cooldown <= 0;
        sr.rMat.emissiveIntensity = ready ? 0.65 + Math.sin(this.clock * 4) * 0.22 : 0.08;
        sr.rMat.color.set(ready ? "#d5fc61" : "#4b5450");
      }
    }
    if (this.dynDeliveryBeacon && drive.delivery) {
      const tgt = drive.activeTarget();
      if (tgt) {
        this.dynDeliveryBeacon.bg.visible = true;
        this.dynDeliveryBeacon.bg.position.set(tgt.x, 0, tgt.z);
        this.dynDeliveryBeacon.bMat.color.set(tgt.color || "#4fe0e8");
        this.dynDeliveryBeacon.cylMat.color.set(tgt.color || "#4fe0e8");
        this.dynDeliveryBeacon.bMat.opacity = 0.65 + Math.sin(this.clock * 5) * 0.2;
      } else {
        this.dynDeliveryBeacon.bg.visible = false;
      }
    }

    if (this.blob) {
      this.blob.position.y = Math.min(0.028, drive.groundY - drive.y + 0.028);
    }

    const asp = this.aspect;
    this.shake = Math.max(0, this.shake - dt * 2.7);
    const snapCam = this.resetCam || modeChanged;
    this.resetCam = false;
    const carLen = this.carSpec?.length || 4.2;
    const carW = this.carSpec?.width || 1.9;
    const carH = roofHeight(this.carSpec || { model: "volt" });
    const hasTrailer = Boolean(drive.trailer);

    // Mode 3: Kaput / Sürücü POV
    if (mode === 3) {
      const camPt = drive.worldPoint(0, carLen * 0.17);
      const lookPt = drive.worldPoint(drive.steering * 1.4, 22);
      const hoodY = drive.y + carH * 0.88 + (drive.suspY || 0) * 0.5;
      const goalHoodFov = 66 + (drive.nitroActive ? 8 : 0);
      this.hoodCam.fov += (goalHoodFov - this.hoodCam.fov) * (1 - Math.exp(-dt * 8));
      this.hoodCam.aspect = asp;
      this.hoodCam.updateProjectionMatrix();
      this.hoodCam.position.set(camPt.x, hoodY, camPt.z);
      this.hoodCam.lookAt(lookPt.x, drive.y + 0.55 - (drive.slopePitch || 0) * 9, lookPt.z);
      this._camSettling = false;
      this.r.render(this.scene, this.hoodCam);
      return;
    }

    // Mode 2 (3D Arka Takip), Mode 4 (Tepe / Dik Park), Mode 5 (Tampon & Çapraz)
    if (mode === 2 || mode === 4 || mode === 5) {
      let targetFov = 58;
      if (mode === 2) {
        const spd = Math.min(1, Math.abs(drive.v) / 22);
        targetFov = 57 + spd * 8 + (drive.nitroActive ? 9 : 0);
        const backDist = (hasTrailer ? 7.6 : 4.8) + carLen * 0.44 + spd * 1.25;
        const camY = drive.y + Math.max(3.25, carH * 1.55 + (hasTrailer ? 1.15 : 0.5));
        const posPt = drive.worldPoint(-drive.steering * 0.28, -backDist);
        const lookPt = drive.worldPoint(drive.steering * 0.72, (hasTrailer ? -0.35 : 2.8) + drive.v * 0.18);
        this._camGoalPos.set(posPt.x, camY, posPt.z);
        this._camGoalLook.set(lookPt.x, drive.y + carH * 0.55 - (drive.slopePitch || 0) * 6.5, lookPt.z);
      } else if (mode === 4) {
        targetFov = 46;
        const midX = hasTrailer ? (drive.x + drive.trailer.x) * 0.5 : drive.x;
        const midZ = hasTrailer ? (drive.z + drive.trailer.z) * 0.5 : drive.z;
        const topH = (hasTrailer ? 15.2 : 10.6) + carLen * 0.72;
        this._camGoalPos.set(midX, drive.y + topH, midZ + 0.75);
        this._camGoalLook.set(midX, drive.y + 0.25, midZ);
      } else {
        targetFov = 60;
        const posPt = drive.worldPoint(carW * 0.5 + 1.35, -(carLen * 0.5 + 1.85));
        const lookPt = drive.worldPoint(-carW * 0.22, carLen * 0.5 + 4.8);
        this._camGoalPos.set(posPt.x, drive.y + Math.max(1.22, carH * 0.66), posPt.z);
        this._camGoalLook.set(lookPt.x, drive.y + 0.46, lookPt.z);
      }

      const fPos = snapCam ? 1 : 1 - Math.exp(-dt * (mode === 4 ? 7.5 : 5.6));
      const fLook = snapCam ? 1 : 1 - Math.exp(-dt * 7.8);
      if (snapCam) {
        this._camPos.copy(this._camGoalPos);
        this._camLook.copy(this._camGoalLook);
        this.perspCam.fov = targetFov;
      } else {
        this._camPos.lerp(this._camGoalPos, fPos);
        this._camLook.lerp(this._camGoalLook, fLook);
        this.perspCam.fov += (targetFov - this.perspCam.fov) * fPos;
      }
      this._camSettling =
        !snapCam &&
        (this._camPos.distanceToSquared(this._camGoalPos) > 0.0005 ||
          this._camLook.distanceToSquared(this._camGoalLook) > 0.0005);

      this.perspCam.aspect = asp;
      this.perspCam.updateProjectionMatrix();
      this.perspCam.position.copy(this._camPos);
      this.perspCam.position.x += Math.sin(this.clock * 73) * this.shake * 0.14;
      this.perspCam.lookAt(this._camLook);
      this.perspCam.updateMatrixWorld();
      this.r.render(this.scene, this.perspCam);
      return;
    }

    // Mode 0 (İzometrik Takip) & Mode 1 (Geniş Kuşbakışı)
    let b = this.course.box,
      g = this.course.goal;
    const isHubMode = Boolean(this.course.mode && this.course.mode !== "park");
    let tx = isHubMode
        ? drive.x + Math.sin(drive.h) * 3.8
        : drive.x + clamp((g.x - drive.x) * 0.26, -3.95, 3.95),
      tz = isHubMode
        ? drive.z + Math.cos(drive.h) * 3.8
        : drive.z + clamp((g.z - drive.z) * 0.26, -3.95, 3.95),
      ty = drive.y * 0.85;
    let targetSpan = asp > 1.2 ? (isHubMode ? 22.0 : 18.4) : Math.max(22.7, 16 / asp);
    if (mode === 1) {
      tx = (b.minX + b.maxX) / 2;
      tz = (b.minZ + b.maxZ) / 2;
      ty = 0;
      let w = b.maxX - b.minX + 1.9,
        h = b.maxZ - b.minZ + 1.9;
      targetSpan =
        Math.max(
          (w * 0.827 + h * 0.561) / asp,
          (w * 0.561 + h * 0.827) * 0.777,
        ) * 1.09;
    }
    let f = snapCam ? 1 : 1 - Math.exp(-dt * 4.8);
    this._camGoalLook.set(tx, ty, tz);
    this.look.lerp(this._camGoalLook, f);
    this.span =
      (this.span || targetSpan) + (targetSpan - (this.span || targetSpan)) * f;
    this._camSettling = !snapCam && (this.look.distanceToSquared(this._camGoalLook) > 0.0005 || Math.abs(this.span - targetSpan) > 0.01);
    const s = this.span / 2;
    this.cam.left = -s * asp;
    this.cam.right = s * asp;
    this.cam.top = s;
    this.cam.bottom = -s;
    this.cam.updateProjectionMatrix();
    this.cam.position.copy(this.look).add(this._camOffset);
    this.cam.position.x += Math.sin(this.clock * 73) * this.shake * 0.18;
    this.cam.lookAt(this.look);
    this.cam.updateMatrixWorld();
    this.r.render(this.scene, this.cam);
  }
  renderBackupCam(canvasEl, drive, dt = 0.016) {
    if (!canvasEl || !this.scene || !this.r) return;
    this._backupTimer = (this._backupTimer || 0) + dt;
    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;
    const w = canvasEl.width;
    const h = canvasEl.height;
    if (this._backupTimer >= 0.085) {
      this._backupTimer = 0;
      if (!this.backupRT) {
        this.backupRT = new T.WebGLRenderTarget(w, h);
        this._backupBuf = new Uint8Array(w * h * 4);
        this._backupTmp = document.createElement("canvas");
        this._backupTmp.width = w;
        this._backupTmp.height = h;
      }
      const carLen = this.carSpec?.length || 4.2;
      const rearPt = drive.worldPoint(0, -carLen * 0.5 - 0.12);
      const lookPt = drive.worldPoint(0, -carLen * 0.5 - 8.5);
      this.backupCam.aspect = w / h;
      this.backupCam.updateProjectionMatrix();
      this.backupCam.position.set(rearPt.x, drive.y + 1.1, rearPt.z);
      this.backupCam.lookAt(lookPt.x, drive.y + 0.15, lookPt.z);
      const prevShadow = this.r.shadowMap.enabled;
      this.r.shadowMap.enabled = false;
      this.r.setRenderTarget(this.backupRT);
      this.r.render(this.scene, this.backupCam);
      this.r.readRenderTargetPixels(this.backupRT, 0, 0, w, h, this._backupBuf);
      this.r.setRenderTarget(null);
      this.r.shadowMap.enabled = prevShadow;

      const tctx = this._backupTmp.getContext("2d");
      const imgData = tctx.createImageData(w, h);
      imgData.data.set(this._backupBuf);
      tctx.putImageData(imgData, 0, 0);
      ctx.save();
      ctx.translate(0, h);
      ctx.scale(1, -1);
      ctx.drawImage(this._backupTmp, 0, 0, w, h);
      ctx.restore();
    }
    // Steering-reactive reverse parking guide lines
    const steerBend = clamp((drive.steering || 0) * 34, -28, 28);
    ctx.save();
    ctx.lineWidth = 2;
    const segments = [
      [h - 4, h - 24, "#ff574d"],
      [h - 24, h - 48, "#f5c542"],
      [h - 48, h - 72, "#7df274"],
    ];
    for (const [y0, y1, col] of segments) {
      const f0 = (h - y0) / 72;
      const f1 = (h - y1) / 72;
      for (const s of [-1, 1]) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + s * (38 - f0 * 14) + f0 * f0 * steerBend, y0);
        ctx.lineTo(w * 0.5 + s * (38 - f1 * 14) + f1 * f1 * steerBend, y1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  hit(impact) {
    this.shake = this.reducedMotion ? 0 : 1;
    this.idle = 0;
    if (impact?.x !== undefined)
      this.fx?.sparks(impact.x, impact.y, impact.z, (impact.speed || 1) / 6);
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
  setGhost() {}
  load(course, car, art) {
    this.course = course;
    this.car = car;
    this.art = art;
    this.x = 0;
    this.z = 0;
    this.skids = [];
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
  renderBackupCam(canvasEl, d) {
    const ctx = canvasEl?.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#162022";
    ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
    ctx.strokeStyle = "#7df274";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 12, canvasEl.width - 36, canvasEl.height - 20);
  }
  render(d, dt, camMode = 0) {
    const overview = camMode === 1 || camMode === true;
    const tight = camMode === 4;
    let p = this.ctx,
      c = this.course,
      b = c.box,
      g = c.goal,
      w = b.maxX - b.minX,
      h = b.maxZ - b.minZ,
      s = overview
        ? Math.min(this.w / (w + 3), this.h / (h + 3))
        : tight
          ? Math.min(this.h / 13.5, this.w / 11)
          : Math.min(this.h / 21, this.w / 16.5);
    const isHubMode2D = Boolean(c.mode && c.mode !== "park");
    let tx = overview
        ? (b.minX + b.maxX) / 2
        : isHubMode2D
          ? d.x + Math.sin(d.h) * 3.2
          : d.x + clamp((g.x - d.x) * 0.22, -3, 3),
      tz = overview
        ? (b.minZ + b.maxZ) / 2
        : isHubMode2D
          ? d.z + Math.cos(d.h) * 3.2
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
    if (c.water) {
      p.fillStyle = "#2b738e";
      p.fillRect(b.minX, c.water.minZ, w, c.water.maxZ - c.water.minZ);
    }
    for (const dk of c.decks || []) {
      p.fillStyle = "rgba(155,168,162,.65)";
      p.fillRect(dk.minX, dk.minZ, dk.maxX - dk.minX, dk.maxZ - dk.minZ);
      p.strokeStyle = "#cbab4a";
      p.lineWidth = 0.2;
      p.strokeRect(dk.minX, dk.minZ, dk.maxX - dk.minX, dk.maxZ - dk.minZ);
    }
    for (const rp of c.ramps || []) {
      p.fillStyle = "#cbab4a";
      p.fillRect(rp.x - rp.w / 2, rp.z - rp.l / 2, rp.w, rp.l);
    }
    for (const el of d.elevators || []) {
      p.save();
      p.translate(el.x, el.z);
      p.rotate(-el.rot);
      p.fillStyle = el.state === "done" ? "#77b863" : "#e5b83b";
      p.fillRect(-el.w / 2, -el.l / 2, el.w, el.l);
      p.restore();
    }
    for (const f of d.ferries || []) {
      p.fillStyle = "#c99f54";
      p.fillRect(f.x - f.w / 2, f.z - f.l / 2, f.w, f.l);
    }
    for (const ob of c.obstacles || []) {
      p.fillStyle = ob.color || "#515b5b";
      if (ob.round) {
        p.beginPath();
        p.arc(ob.x, ob.z, ob.w / 2, 0, Math.PI * 2);
        p.fill();
      } else {
        p.fillRect(ob.x - ob.w / 2, ob.z - ob.l / 2, ob.w, ob.l);
      }
    }
    for (const bt of d.buttons || []) {
      p.fillStyle = bt.pressed ? "#87f558" : bt.color || "#f5c542";
      p.beginPath();
      p.arc(bt.x, bt.z, bt.r, 0, Math.PI * 2);
      p.fill();
    }
    for (const gt of d.gates || []) {
      if (gt.open >= 0.8) continue;
      p.strokeStyle = gt.color || "#f5a623";
      p.lineWidth = 0.38;
      p.beginPath();
      p.moveTo(gt.x1, gt.z1);
      p.lineTo(gt.x2, gt.z2);
      p.stroke();
    }
    if (d.balloons) {
      for (const bl of d.balloons.items) {
        p.fillStyle = "rgba(0,0,0,.32)";
        p.beginPath();
        p.arc(bl.x, bl.z, 0.9, 0, Math.PI * 2);
        p.fill();
        p.fillStyle = bl.color;
        p.beginPath();
        p.arc(bl.x, bl.z - bl.y * 0.15, 0.78, 0, Math.PI * 2);
        p.fill();
      }
    }
    for (const op of c.oilPatches || []) {
      p.fillStyle = "rgba(18,22,30,.75)";
      p.beginPath();
      p.arc(op.x, op.z, op.r || 2.4, 0, Math.PI * 2);
      p.fill();
    }
    for (const bp of c.boostPads || []) {
      p.fillStyle = "rgba(182,255,59,.45)";
      p.fillRect(bp.x - (bp.w || 3.4) / 2, bp.z - (bp.l || 4) / 2, bp.w || 3.4, bp.l || 4);
    }
    for (const pc of d.parkedCars || []) {
      p.save();
      p.translate(pc.x, pc.z);
      p.rotate(-pc.h);
      p.fillStyle = pc.color || "#6f7b85";
      p.fillRect(-pc.width / 2, -pc.length / 2, pc.width, pc.length);
      p.fillStyle = "#223036";
      p.fillRect(-pc.width * 0.36, -pc.length * 0.25, pc.width * 0.72, pc.length * 0.45);
      p.restore();
    }
    for (const sw of d.sweepers || []) {
      p.save();
      p.translate(sw.cx, sw.cz);
      p.rotate(-sw.h);
      p.fillStyle = "#f07c29";
      p.fillRect(-sw.width / 2, -sw.len / 2, sw.width, sw.len);
      p.restore();
    }
    for (const tr of d.traffic || []) {
      p.save();
      p.translate(tr.x, tr.z);
      p.rotate(-tr.h);
      p.fillStyle = tr.color || "#e07a38";
      p.fillRect(-tr.width / 2, -tr.length / 2, tr.width, tr.length);
      p.restore();
    }
    for (const br of d.barrels || []) {
      if (br.collected) continue;
      p.fillStyle = "#52b1d8";
      p.beginPath();
      p.arc(br.x, br.z, 0.55, 0, Math.PI * 2);
      p.fill();
    }
    for (const cp of d.coinPickups || []) {
      if (cp.collected) continue;
      p.fillStyle = "#ffd94a";
      p.beginPath();
      p.arc(cp.x, cp.z, 0.72, 0, Math.PI * 2);
      p.fill();
    }
    for (const vp of d.valetPoints || []) {
      p.strokeStyle = vp.done ? "#8cff66" : "#5ce1e6";
      p.lineWidth = 0.22;
      p.beginPath();
      p.arc(vp.x, vp.z, vp.r, 0, Math.PI * 2);
      p.stroke();
    }
    if (d.repairZone) {
      const rad = d.repairZone.r || Math.min(d.repairZone.w || 4.6, d.repairZone.l || 5.8) * 0.52;
      p.strokeStyle = "#58e88b";
      p.lineWidth = 0.25;
      p.beginPath();
      p.arc(d.repairZone.x, d.repairZone.z, rad, 0, Math.PI * 2);
      p.stroke();
    }
    if (d.race) {
      const cp = d.race.checkpoints[d.race.cpIndex];
      if (cp) {
        p.strokeStyle = cp.isFinish ? "#ffbe3b" : "#d5fc61";
        p.lineWidth = 0.45;
        p.beginPath();
        p.arc(cp.x, cp.z, cp.r * 0.6, 0, Math.PI * 2);
        p.stroke();
      }
    }
    if (d.stunt) {
      for (const rg of d.stunt.rings) {
        p.strokeStyle = rg.cooldown > 0 ? "#4e5652" : "#d5fc61";
        p.lineWidth = 0.35;
        p.beginPath();
        p.arc(rg.x, rg.z, rg.r, 0, Math.PI * 2);
        p.stroke();
      }
    }
    if (d.delivery) {
      const tgt = d.activeTarget();
      if (tgt) {
        p.strokeStyle = tgt.color || "#4fe0e8";
        p.lineWidth = 0.45;
        p.beginPath();
        p.arc(tgt.x, tgt.z, tgt.r || 3.4, 0, Math.PI * 2);
        p.stroke();
      }
    }
    if (d.trailer) {
      p.save();
      p.translate(d.trailer.x, d.trailer.z);
      p.rotate(-d.trailer.h);
      p.fillStyle = d.trailer.color || "#d89c3a";
      p.fillRect(-d.trailer.width / 2, -d.trailer.length / 2, d.trailer.width, d.trailer.length);
      p.restore();
    }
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
    if (this.skids && d.wheelPhysics) {
      for (let i = 0; i < 4; i++) {
        const wp = d.wheelPhysics[i];
        if (wp && wp.skid > 0.24) {
          this.skids.push([wp.x, wp.z]);
          if (this.skids.length > 260) this.skids.shift();
        }
      }
      if (this.skids.length) {
        p.fillStyle = "rgba(18,22,20,.38)";
        for (const [sx, sz] of this.skids) {
          p.fillRect(sx - 0.11, sz - 0.11, 0.22, 0.22);
        }
      }
    }
    p.save();
    p.translate(d.x, d.z);
    p.rotate(-d.h);
    let hw = this.car.width / 2,
      hl = this.car.length / 2,
      mod = this.car.model || "volt";
    if ((this.car.lights ?? 1) >= 2) {
      p.fillStyle =
        (this.car.lights ?? 1) >= 3
          ? "rgba(225,248,255,.22)"
          : "rgba(255,242,190,.16)";
      for (const s of [-1, 1]) {
        p.beginPath();
        p.moveTo(s * hw * 0.55, hl);
        p.lineTo(s * hw * 0.55 - 0.65, hl + 4.8);
        p.lineTo(s * hw * 0.55 + 0.65, hl + 4.8);
        p.closePath();
        p.fill();
      }
    }
    function rr(x, y, w, h, r, col) {
      p.fillStyle = col;
      p.beginPath();
      p.roundRect(x, y, w, h, r);
      p.fill();
    }
    rr(-hw + 0.1, -hl + 0.18, hw * 2, hl * 2, 0.24, "rgba(8,15,15,.43)");
    if (mod === "tractor") {
      for (let side of [-1, 1]) {
        rr(side * hw - 0.14, hl * 0.45 - 0.28, 0.24, 0.56, 0.06, "#171c1c");
        rr(side * hw - 0.22, -hl * 0.55 - 0.55, 0.4, 1.1, 0.1, "#171c1c");
      }
    } else {
      for (let side of [-1, 1])
        for (let e of [-1, 1])
          rr(side * hw - 0.09, e * hl * 0.57 - 0.31, 0.21, 0.62, 0.07, "#171c1c");
    }
    if (mod === "forklift") {
      rr(-hw, -hl, hw * 2, hl * 1.45, 0.2, this.car.color);
      rr(-hw * 0.72, -hl + 0.08, hw * 1.44, 0.42, 0.08, "#222929");
      for (let s of [-1, 1])
        rr(s * 0.24 - 0.06, hl * 0.35, 0.12, hl * 0.65, 0.02, "#8f989a");
      rr(-0.1, -0.1, 0.2, 0.2, 0.1, "#f2b233");
    } else if (mod === "semi" || mod === "truck" || mod === "tow" || mod === "fire") {
      rr(-hw, -hl, hw * 2, hl * 2, 0.16, this.car.color);
      rr(-hw * 0.92, -hl + 0.1, hw * 1.84, hl * 1.15, 0.08, mod === "semi" ? "#dfe6e2" : mod === "fire" ? "#d1342c" : "#3a4242");
      rr(-hw * 0.88, hl * 0.25, hw * 1.76, hl * 0.66, 0.12, "#293d45");
      rr(-hw * 0.8, hl * 0.32, hw * 1.6, hl * 0.44, 0.08, this.car.color);
      if (mod === "fire") rr(-0.18, -hl + 0.2, 0.36, hl * 1.3, 0.03, "#bcc5c7");
      if (mod === "tow") rr(-0.45, hl * 0.25, 0.9, 0.14, 0.04, "#f4b932");
    } else {
      rr(-hw, -hl, hw * 2, hl * 2, 0.23, this.car.color);
      rr(-hw * 0.89, -hl + 0.09, hw * 1.78, 0.11, 0.04, "#202828");
      rr(-0.58, hl - 0.106, 1.16, 0.105, 0.03, "#242b2a");
      for (let k of [-1, 1]) {
        rr(k * hw * 0.73 - 0.14, hl - 0.221, 0.29, 0.125, 0.03, "#edffe8");
        rr(k * hw * 0.68 - 0.18, -hl + 0.108, 0.36, 0.08, 0.02, "#c74b37");
      }
      if (mod !== "kart") {
        rr(-hw * 0.84, -hl * 0.59, hw * 1.68, hl * 0.98, 0.21, "#293d45");
        if (mod !== "roadster" && mod !== "buggy") {
          rr(
            -hw * 0.72,
            -hl * 0.4,
            hw * 1.44,
            hl * 0.49,
            0.1,
            mod === "togg_t10x" || mod === "togg_t10f" ? "#1b2427" : this.car.color,
          );
        }
      }
      if (mod === "police") {
        rr(-0.52, -0.25, 0.52, 0.18, 0.04, "#ff3b3b");
        rr(0, -0.25, 0.52, 0.18, 0.04, "#3594ff");
      } else if (mod === "taxi") {
        rr(-0.24, -0.22, 0.48, 0.18, 0.04, "#f2b830");
      } else if (mod === "ambulance") {
        rr(-0.55, -0.05, 1.1, 0.18, 0.04, "#ff3b3b");
      }
    }
    p.restore();
  }
  hit() {}
  setOptions() {}
  celebrate() {}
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

export class GaragePreview {
  constructor(holder) {
    this.holder = holder;
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-hidden", "true");
    const gl = this.el.getContext("webgl2", {
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL 2 unavailable");
    this.r = new T.WebGLRenderer({
      canvas: this.el,
      context: gl,
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    holder.append(this.el);
    this.r.setPixelRatio(isSoftwareGl ? 1 : Math.min(devicePixelRatio, 1.75));
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.toneMapping = T.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.12;
    this.r.shadowMap.enabled = !isSoftwareGl;
    this.r.shadowMap.type = T.PCFSoftShadowMap;

    this.scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(this.r);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.scene.add(new T.HemisphereLight("#d8ecff", "#1c2224", 1.25));
    const key = new T.DirectionalLight("#fff2da", 2.8);
    key.position.set(5.5, 8.5, 6);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      Object.assign(key.shadow.camera, {
        left: -5,
        right: 5,
        top: 5,
        bottom: -5,
        near: 1,
        far: 24,
      });
      key.shadow.bias = -0.0004;
    }
    const rim = new T.DirectionalLight("#a8e85c", 1.15);
    rim.position.set(-6, 4.5, -5.5);
    this.scene.add(key, rim);

    // Studio turntable plinth
    this.plinth = new T.Group();
    const baseGeo = new T.CylinderGeometry(3.45, 3.65, 0.18, 48);
    const baseMat = new T.MeshStandardMaterial({
      color: "#1b2022",
      metalness: 0.35,
      roughness: 0.55,
    });
    const baseMesh = new T.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.09;
    baseMesh.receiveShadow = true;
    const ringGeo = new T.RingGeometry(3.3, 3.4, 64);
    const ringMat = new T.MeshBasicMaterial({
      color: "#d3fa53",
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const ringMesh = new T.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.004;
    this.plinth.add(baseMesh, ringMesh);
    this.scene.add(this.plinth);

    this.cam = new T.PerspectiveCamera(34, 1.6, 0.1, 60);
    this.pivot = new T.Group();
    this.scene.add(this.pivot);
    this.angle = 0.65;
    this.frameId = 0;
    this.disposed = false;
    this.currentId = "";
    this.resize();
  }

  attach(holder) {
    if (this.holder !== holder) {
      this.holder = holder;
      holder.append(this.el);
      this.resize();
    }
  }

  clearCar() {
    if (this.model?.lights?.materials) {
      for (const m of this.model.lights.materials) {
        m.map?.dispose();
        m.dispose();
      }
    }
    this.model = null;
    while (this.pivot.children.length) {
      const child = this.pivot.children[0];
      child.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      this.pivot.remove(child);
    }
  }

  show(car) {
    if (this.disposed) return;
    const modKey = `${car.id}|${car.color}|${car.rimHex || ""}|${Boolean(car.spoiler)}|${car.lights}|${car.tier}`;
    if (this.currentId !== modKey) {
      this.currentId = modKey;
      this.clearCar();
      this.model = carModel(car);
      const lv = car.lights || 0;
      const L = this.model.lights;
      if (lv >= 1 && L) {
        const spotCol = lv >= 3 ? "#eff9ff" : lv >= 2 ? "#f8fbff" : "#ffe7aa";
        const spotI = lv >= 3 ? 18 : lv >= 2 ? 13 : 8.5;
        for (const s of [-1, 1]) {
          const spot = new T.SpotLight(spotCol, spotI, 12, lv >= 3 ? 0.56 : 0.45, 0.65, 1.3);
          spot.castShadow = false;
          spot.position.set(s * L.lx, L.frontY, L.frontZ + 0.06);
          spot.target.position.set(s * L.lx * 0.85, 0.02, L.frontZ + 5.2);
          this.model.vehicle.add(spot, spot.target);
        }
        if (L.lensGlowMat) L.lensGlowMat.emissiveIntensity = lv >= 3 ? 2.4 : 1.7;
        if (L.drlMat) L.drlMat.emissiveIntensity = 1.6;
        if (L.brakeMat) L.brakeMat.emissiveIntensity = 0.85;
        if (L.beamMat) L.beamMat.opacity = lv >= 3 ? 0.2 : 0.14;
      }
      this.pivot.add(this.model.vehicle);
      const isTall = [
        "semi",
        "bus",
        "fire",
        "truck",
        "van",
        "keivan",
        "suv_lux",
        "ambulance",
        "forklift",
        "tractor",
      ].includes(car.model);
      const span = Math.max(car.length, car.width * 1.6, isTall ? 5.2 : 0);
      this.camDist = Math.max(5.8, span * (isTall ? 1.62 : 1.48));
      this.camHeight = Math.max(2.15, span * (isTall ? 0.54 : 0.44));
      this.lookY = isTall ? 1.12 : 0.65;
    }
    this.start();
  }

  resize() {
    if (!this.holder || this.disposed) return;
    const r = this.holder.getBoundingClientRect();
    const w = Math.max(r.width, 2);
    const h = Math.max(r.height, 2);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  renderOnce() {
    if (this.disposed) return;
    this.pivot.rotation.y = this.angle;
    this.plinth.rotation.y = this.angle;
    const dist = this.camDist || 7.2;
    const portrait = this.cam.aspect < 1.05;
    const shiftX = this.cam.aspect > 1.35 ? -1.45 : portrait ? 0 : -0.45;
    const targetY = (this.lookY || 0.68) - (portrait ? 0.65 : 0);
    this.cam.position.set(
      shiftX + 0.5,
      (this.camHeight || 2.35) + (portrait ? 0.45 : 0),
      dist * (portrait ? 1.28 : 1),
    );
    this.cam.lookAt(shiftX, targetY, 0);
    this.r.render(this.scene, this.cam);
  }

  start() {
    if (this.frameId || this.disposed) return;
    let last = performance.now();
    const tick = (now) => {
      this.frameId = 0;
      if (this.disposed) return;
      const dt = Math.min(0.08, Math.max(0.005, (now - last) / 1000));
      last = now;
      this.angle += dt * 0.36;
      this.renderOnce();
      if (isSoftwareGl) {
        this.frameId = window.setTimeout(() => {
          if (!this.disposed) this.frameId = requestAnimationFrame(tick);
        }, 380);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.renderOnce();
    if (isSoftwareGl) {
      this.frameId = window.setTimeout(() => {
        if (!this.disposed) this.frameId = requestAnimationFrame(tick);
      }, 380);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  stop() {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.frameId = 0;
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.clearCar();
    this.plinth.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this.envRT?.dispose();
    this.scene.clear();
    this.r.dispose();
    this.el.remove();
  }
}

export class GaragePreview2D {
  constructor(holder) {
    this.holder = holder;
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-hidden", "true");
    holder.append(this.el);
    this.ctx = this.el.getContext("2d");
  }
  attach(holder) {
    if (this.holder !== holder) {
      this.holder = holder;
      holder.append(this.el);
      this.resize();
    }
  }
  resize() {
    const r = this.holder.getBoundingClientRect();
    this.w = Math.max(2, r.width);
    this.h = Math.max(2, r.height);
    this.dpr = Math.min(devicePixelRatio, 1.5);
    this.el.width = this.w * this.dpr;
    this.el.height = this.h * this.dpr;
    if (this.car) this.show(this.car);
  }
  show(car) {
    this.car = car;
    const p = this.ctx;
    if (!p || !this.w) return;
    p.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    p.clearRect(0, 0, this.w, this.h);
    const cx = this.w * 0.68,
      cy = this.h * 0.54,
      scale = Math.min(this.w, this.h) * 0.11;
    p.save();
    p.translate(cx, cy);
    p.rotate(-0.48);
    p.scale(scale, scale);
    const hw = car.width / 2,
      hl = car.length / 2;
    p.fillStyle = "rgba(0,0,0,0.45)";
    p.beginPath();
    p.ellipse(0.15, 0.2, hw * 1.4, hl * 1.15, 0, 0, Math.PI * 2);
    p.fill();
    p.fillStyle = car.color;
    p.beginPath();
    p.roundRect(-hw, -hl, hw * 2, hl * 2, 0.25);
    p.fill();
    p.fillStyle = "#22343a";
    p.beginPath();
    p.roundRect(-hw * 0.8, -hl * 0.55, hw * 1.6, hl * 0.95, 0.16);
    p.fill();
    p.restore();
  }
  stop() {}
  dispose() {
    this.el.remove();
  }
}

export function createGaragePreview(holder) {
  try {
    return new GaragePreview(holder);
  } catch {
    holder.replaceChildren();
    return new GaragePreview2D(holder);
  }
}
