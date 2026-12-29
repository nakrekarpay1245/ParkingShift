// Contact-sheet renderer for vehicles, trailers and in-game world views.
//   node scripts/preview.mjs cars  out.png [id,id,...]
//   node scripts/preview.mjs world out.png [spec,spec,...]   spec = courseIndex[:camMode] | drag | stunt | city | taxi | race[:track]
// Needs Playwright + Chromium outside the project: set PLAYWRIGHT_DIR to a folder whose node_modules has `playwright`.
import { build } from "esbuild";
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(path.join(process.env.PLAYWRIGHT_DIR || root, "package.json"));
const { chromium } = require("playwright");
const [mode = "cars", out = "sheet.png", list = ""] = process.argv.slice(2);

const entry = `
import * as T from "three";
import * as M from "./model.js";
import * as S from "./scenery.js";
import { CARS } from "./cars.js";
import { courses } from "./course.js";
import * as Modes from "./modes.js";
import { Drive } from "./drive.js";

const sheet = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

window.cars = async (ids) => {
  const list = ids.length ? ids.map((id) => id.startsWith("trailer") ? { id, name: id } : id.startsWith("ghost-") ? { ...CARS.find((c) => c.id === id.slice(6)), ghost: true } : id.endsWith("!mod") ? { ...CARS.find((c) => c.id === id.slice(0, -4)), spoiler: true, rimHex: "#e8334a", color: "#2f6fe0", lights: 3 } : CARS.find((c) => c.id === id)) : CARS;
  const W = 340, H = 240, perRow = 2;
  const out = sheet(W * 3 * perRow, H * Math.ceil(list.length / perRow)), g = out.getContext("2d");
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.toneMapping = S.TONE_MAPPING ?? T.ACESFilmicToneMapping;
  r.toneMappingExposure = S.EXPOSURE ?? 1.08;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(S.PREVIEW_BG ?? "#8f9a94");
  if (S.addWorldLights) S.addWorldLights(scene, 0, 0, 7);
  else {
    scene.add(new T.HemisphereLight("#eff8ff", "#9b9b7f", 1.85));
    const sun = new T.DirectionalLight("#fff1d5", 3.12);
    sun.position.set(-16, 34, 9); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 110 });
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun, sun.target);
    const fill = new T.DirectionalLight("#c1e1f7", 0.52); fill.position.set(7, 6, -10); scene.add(fill);
  }
  const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: S.PREVIEW_BG ?? "#8f9a94", roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const stats = [];
  let n = 0;
  for (const spec of list) {
    const mdl = spec.id.startsWith("trailer")
      ? M.buildTrailerModel({ width: 1.95, length: 3.4, color: "#d89c3a", type: spec.id.split("-")[1] })
      : spec.ghost ? M.buildGhostCar(spec) : M.carModel({ ...spec });
    scene.add(mdl.vehicle);
    const L = Math.max(spec.length || 4, 3.4), tall = M.roofHeight && spec.model ? M.roofHeight(spec) : 1.5;
    const x0 = (n % perRow) * W * 3, y0 = Math.floor(n / perRow) * H;
    for (let v = 0; v < 3; v++) {
      let cam;
      mdl.vehicle.rotation.y = v === 0 ? Math.PI * 0.86 : 0;
      const target = new T.Vector3(0, tall * 0.42, 0);
      if (v === 0) {
        const s = 2.8, a = W / H;
        cam = new T.OrthographicCamera(-s * a, s * a, s, -s, 0.1, 200);
        cam.position.set(18, 29, 26.5).add(target);
      } else if (v === 1) {
        cam = new T.PerspectiveCamera(28, W / H, 0.1, 200);
        const d = Math.max(L, tall * 1.8) * 1.95;
        cam.position.set(d * 0.62, tall * 0.5 + d * 0.3, d * 0.72);
      } else {
        const a = W / H, s = Math.max(L * 0.58 / a, tall * 0.7);
        cam = new T.OrthographicCamera(-s * a, s * a, s, -s, 0.1, 200);
        cam.position.set(30, target.y + 1.2, 0);
      }
      cam.lookAt(target);
      r.render(scene, cam);
      g.drawImage(r.domElement, x0 + v * W, y0);
      if (v === 0) {
        r.shadowMap.autoUpdate = true;
        floor.visible = false; r.render(scene, cam); floor.visible = true;
        const box = new T.Box3();
        mdl.vehicle.rotation.y = 0; mdl.vehicle.updateMatrixWorld(true);
        mdl.vehicle.traverse((o) => o.isMesh && o.renderOrder !== 2 && !o.userData.ink && box.expandByObject(o));
        const over = spec.width ? Math.max(-box.min.x, box.max.x) - spec.width / 2 : 0;
        const overL = spec.length ? Math.max(-box.min.z, box.max.z) - spec.length / 2 : 0;
        mdl.vehicle.rotation.y = Math.PI * 0.86;
        stats.push({ id: spec.id, tris: r.info.render.triangles, calls: r.info.render.calls, over: +over.toFixed(2), overL: +overL.toFixed(2) });
      }
    }
    g.fillStyle = "#101418"; g.font = "bold 15px sans-serif";
    g.fillText(spec.id + "  " + (spec.name || ""), x0 + 8, y0 + 18);
    g.strokeStyle = "#101418"; g.lineWidth = 2; g.strokeRect(x0, y0, W * 3, H);
    scene.remove(mdl.vehicle);
    n++;
  }
  return { url: out.toDataURL("image/png"), stats };
};

window.world = async (specs) => {
  const W = 960, H = 600, cols = specs.length > 1 ? 2 : 1;
  const out = sheet(W * cols, H * Math.ceil(specs.length / cols)), g = out.getContext("2d");
  const holder = document.createElement("div");
  holder.style.cssText = "width:" + W + "px;height:" + H + "px";
  document.body.append(holder);
  const view = new S.View3D(holder);
  view.r.shadowMap.enabled = true;
  const stats = [];
  let n = 0;
  for (const s of specs) {
    const [key, arg, carId, extra] = s.split(":");
    let course, camMode = Number(arg || 0), car = CARS.find((c) => c.id === carId) || CARS[0];
    if (key === "drag") course = Modes.makeDragCourse("clear", 22);
    else if (key === "stunt") course = Modes.makeStuntCourse("clear");
    else if (key === "city") course = Modes.makeCityCourse("clear");
    else if (key === "taxi") course = Modes.makeDeliveryCourse("taxi", "clear");
    else if (key === "race") { course = Modes.makeRaceCourse(Modes.RACE_TRACKS[Number(arg || 0)].id); camMode = 0; }
    else course = courses[Number(key)];
    if (!course) continue;
    const drive = new Drive(course, car, () => {}, {});
    view.load(course, car, S.roadArt(course), {});
    if (extra === "ghost") { view.setGhost([1, 2]); view.dynGhost.vehicle.position.set(drive.x + 3, 0, drive.z - 3); view.dynGhost.vehicle.visible = true; }
    drive.highBeam = car.lights > 0; drive.braking = extra === "brake";
    view.resize();
    view.resetCam = true;
    view.render(drive, 0.016, camMode);
    view.idle = 0; view.resetCam = true;
    view.r.info.autoReset = true;
    view.render(drive, 0.016, camMode);
    g.drawImage(view.el, 0, 0, view.el.width, view.el.height, (n % cols) * W, Math.floor(n / cols) * H, W, H);
    stats.push({ id: s + " " + course.name, tris: view.r.info.render.triangles, calls: view.r.info.render.calls });
    g.fillStyle = "#fff"; g.fillRect((n % cols) * W, Math.floor(n / cols) * H, 460, 24);
    g.fillStyle = "#000"; g.font = "bold 15px sans-serif";
    g.fillText(s + "  " + course.name, (n % cols) * W + 8, Math.floor(n / cols) * H + 17);
    n++;
  }
  return { url: out.toDataURL("image/png"), stats };
};
`;

const bundle = await build({
  stdin: { contents: entry, resolveDir: path.join(root, "src"), loader: "js" },
  bundle: true, format: "iife", write: false, tsconfigRaw: "{}",
});
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.setContent("<!doctype html><body></body>");
await page.addScriptTag({ content: bundle.outputFiles[0].text });
try {
  const res = await page.evaluate(([mode, ids]) => window[mode](ids), [mode, list ? list.split(",") : []]);
  await writeFile(out, Buffer.from(res.url.split(",")[1], "base64"));
  await writeFile(out.replace(/\.png$/, ".json"), JSON.stringify(res.stats));
  const sum = (k) => res.stats.reduce((a, s) => a + s[k], 0);
  console.log(out, "n=" + res.stats.length, "avgTris=" + Math.round(sum("tris") / res.stats.length), "avgCalls=" + Math.round(sum("calls") / res.stats.length));
  for (const s of res.stats) if (s.over > 0.14 || s.overL > 0.06) console.log("  FOOTPRINT", s.id, "w+" + s.over, "l+" + s.overL);
  if (mode === "world") for (const s of res.stats) console.log(" ", s.id, s.tris, s.calls);
} finally {
  if (errors.length) console.log("ERRORS:", errors.slice(0, 8).join("\n"));
  await browser.close();
}
