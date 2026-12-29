// Contact sheets of every level: top-down and follow camera side by side.
//   PLAYWRIGHT_DIR=/path node scripts/shots.mjs outDir
import { build } from "esbuild";
import { createRequire } from "node:module";
import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_DIR || root, "package.json"))("playwright");
const out = process.argv[2] || "shots";
await mkdir(out, { recursive: true });
const entry = `
import * as T from "three";
import * as S from "./scenery.js";
import { CARS, courses } from "./course.js";
import * as M from "./modes.js";
import { Drive } from "./drive.js";
const W = 400, H = 300;
const holder = document.createElement("div");
holder.style.cssText = "width:" + W + "px;height:" + H + "px";
document.body.append(holder);
const view = new S.View3D(holder);
const all = [...courses, ...M.RACE_TRACKS.map((t) => M.makeRaceCourse(t.id)), ...M.DRAG_RACES.map((r) => M.makeDragCourse(r.id))];
window.count = all.length;
window.sheet = (from, to) => {
  const c = document.createElement("canvas"); c.width = W * 4; c.height = H * Math.ceil((to - from) / 2);
  const g = c.getContext("2d");
  all.slice(from, to).forEach((course, n) => {
    const x = (n % 2) * W * 2, y = Math.floor(n / 2) * H;
    const drive = new Drive(course, CARS[0]);
    view.load(course, CARS[0], S.roadArt(course), {});
    view.resize(); view.resetCam = true; view.render(drive, 0.016, 0); view.resetCam = true; view.render(drive, 0.016, 0);
    g.drawImage(view.el, 0, 0, view.el.width, view.el.height, x + W, y, W, H);
    const b = course.box, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const landscape = !course.mode && (b.maxZ - b.minZ) > (b.maxX - b.minX) * 1.1;
    let w = (b.maxX - b.minX) + 4, h = (b.maxZ - b.minZ) + 4;
    const span = Math.max(landscape ? h : w, (landscape ? w : h) * W / H);
    const cam = new T.OrthographicCamera(-span / 2, span / 2, span * H / W / 2, -span * H / W / 2, 1, 900);
    cam.position.set(cx, 300, cz);
    cam.up.set(landscape ? 1 : 0, 0, landscape ? 0 : -1);
    cam.lookAt(cx, 0, cz);
    const fog = view.scene.fog; view.scene.fog = null;
    view.r.render(view.scene, cam);
    view.scene.fog = fog;
    g.drawImage(view.el, 0, 0, view.el.width, view.el.height, x, y, W, H);
    g.fillStyle = "#fff"; g.fillRect(x, y, 230, 20); g.fillStyle = "#000"; g.font = "bold 14px sans-serif";
    g.fillText((from + n + 1) + " " + course.name, x + 6, y + 15);
    g.fillRect(x + W * 2 - 1, y, 3, H);
  });
  return c.toDataURL("image/jpeg", 0.82);
};`;
const bundle = await build({ stdin: { contents: entry, resolveDir: path.join(root, "src"), loader: "js" }, bundle: true, format: "iife", write: false, tsconfigRaw: "{}" });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.setContent("<!doctype html><body></body>");
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const total = await page.evaluate(() => window.count);
for (let i = 0, n = 1; i < total; i += 8, n++) {
  const url = await page.evaluate(([a, b]) => window.sheet(a, b), [i, Math.min(total, i + 8)]);
  await writeFile(path.join(out, `sheet${n}.jpg`), Buffer.from(url.split(",")[1], "base64"));
}
console.log("levels", total, "errors", errors.slice(0, 5));
await browser.close();
