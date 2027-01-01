// The four traps as the game draws them, with no car in the way: node scripts/trap-shots.mjs out-dir
// Settled (ground.png), in the middle of their drop (drop.png) and bursting (burst.png).
import { mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const out = process.argv[2] || "shots";
await mkdir(out, { recursive: true });
const here = fileURLToPath(new URL("..", import.meta.url));
const source = `
import * as T from "three";
import { addWorldLights } from "./src/art.js";
import { TrapView } from "./src/online/trap_view.js";
import { carModel } from "./src/model.js";
import { CARS } from "./src/cars.js";
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(1200, 520);
renderer.toneMapping = T.NoToneMapping;
document.body.style.margin = 0;
const holder = document.body.appendChild(document.createElement("div"));
holder.style.position = "relative";
holder.append(renderer.domElement);
const camera = new T.PerspectiveCamera(36, 1200 / 520, 0.1, 100);
camera.position.set(0, 11, 12);
camera.lookAt(0, 0, -0.4);
const kinds = ["ice", "oil", "spikes", "mine"], colors = ["#ff3d55", "#2477ff", "#f08c00", "#9b3df0"];
window.draw = (age, burst) => {
  const scene = new T.Scene();
  scene.background = new T.Color("#746879");
  addWorldLights(scene, 0, 0, 20);
  const view = { scene, el: renderer.domElement, screenPoint: (x, y, z) => { const p = new T.Vector3(x, y, z).project(camera); return { x: ((p.x + 1) / 2) * 1200, y: ((1 - p.y) / 2) * 520 }; } };
  const traps = new TrapView();
  const list = kinds.map((kind, i) => ({ id: i + 1, kind, x: -7.2 + i * 4.8, y: 0, z: 0, h: 0, color: colors[i], who: "Oyuncu", own: false, spent: false, left: 11000, life: 15000, age }));
  traps.update(view, list, 0.016);
  if (burst) {
    for (const t of list) traps.burst(t.kind, t.x, 0, t.z);
    for (let i = 0; i < 14; i++) traps.update(view, list, 0.016);
  }
  renderer.render(scene, camera);
};
/** A family car with its rear left tyre burst, seen from behind and to the left. */
window.flat = () => {
  const scene = new T.Scene();
  scene.background = new T.Color("#746879");
  addWorldLights(scene, 0, 0, 20);
  const car = carModel(CARS[0]);
  scene.add(car.vehicle);
  const eye = new T.PerspectiveCamera(36, 1200 / 520, 0.1, 100);
  eye.position.set(6.5, 3.2, -5);
  eye.lookAt(0, 0.6, 0);
  const traps = new TrapView(), view = { scene, car, el: renderer.domElement };
  traps.attach(view);
  traps.tyre(view, 1);
  renderer.render(scene, eye);
};
`;
const bundle = await build({ stdin: { contents: source, resolveDir: here }, bundle: true, write: false, format: "iife" });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 520 } });
page.on("pageerror", (e) => console.error(e.message));
await page.setContent(`<style>.trap-tags{position:absolute;inset:0}.trap-tag{position:absolute;left:0;top:0;margin-left:-55px;font:800 14px system-ui;color:#fff;padding:2px 8px;border-radius:9px;display:flex;gap:4px;align-items:center}.trap-tag svg{width:20px;height:20px}</style><body></body>`);
await page.addScriptTag({ content: bundle.outputFiles[0].text });
for (const [name, age, burst] of [["ground", 5000, false], ["drop", 170, false], ["burst", 5000, true]]) {
  await page.evaluate(([age, burst]) => {
    document.querySelectorAll(".trap-tags").forEach((el) => el.remove());
    window.draw(age, burst);
  }, [age, burst]);
  await writeFile(`${out}/${name}.png`, await page.screenshot());
}
await page.evaluate(() => {
  document.querySelectorAll(".trap-tags").forEach((el) => el.remove());
  window.flat();
});
await writeFile(`${out}/flat.png`, await page.screenshot());
await browser.close();
console.log("trap pictures in", out);
