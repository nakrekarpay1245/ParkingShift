// Deterministic screenshots plus draw calls / triangles for every mode (docs/PERF.md).
//   PLAYWRIGHT_DIR=/path node scripts/perfshot.mjs outDir [--only=drag-high,menu-high] [--stats]
//   PLAYWRIGHT_DIR=/path node scripts/perfshot.mjs --diff dirA dirB
// The clock and Math.random are replaced, so two builds that draw the same thing give the same pixels.
// --stats draws nothing into the screenshot file: counts only, much faster.
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_DIR || root, "package.json"))("playwright");
const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const statsOnly = args.includes("--stats");
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

if (args[0] === "--diff") {
  const [, a, b] = args;
  const p = await browser.newPage();
  for (const f of (await readdir(a)).filter((f) => f.endsWith(".png")).sort()) {
    const load = async (d) => "data:image/png;base64," + (await readFile(path.join(d, f))).toString("base64");
    let other;
    try { other = await load(b); } catch { continue; }
    const r = await p.evaluate(async ([x, y]) => {
      const px = async (u) => {
        const i = new Image(); i.src = u; await i.decode();
        const c = new OffscreenCanvas(i.width, i.height).getContext("2d");
        c.drawImage(i, 0, 0);
        return c.getImageData(0, 0, i.width, i.height).data;
      };
      const A = await px(x), B = await px(y);
      let n = 0, sum = 0;
      for (let i = 0; i < A.length; i += 4) {
        const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
        sum += d;
        if (d > 12) n++;
      }
      return { changed: +((100 * n) / (A.length / 4)).toFixed(3), mean: +(sum / (A.length / 4)).toFixed(3) };
    }, [await load(a), other]);
    console.log(f.padEnd(24), `pixels off by >12/255: ${r.changed}%  mean ${r.mean}`);
  }
  await browser.close();
  process.exit(0);
}

const out = args.find((a) => !a.startsWith("--")) || "shots-out";
await mkdir(out, { recursive: true });
const r = await build({
  entryPoints: [path.join(root, "src/app.js")], bundle: true, minify: true, format: "iife", target: "es2020", write: false, tsconfigRaw: "{}",
  plugins: [{ name: "hook", setup(b) {
    b.onLoad({ filter: /src[\\/]app\.js$/ }, async (a) => ({ loader: "js", contents: (await readFile(a.path, "utf8")) +
      "\nglobalThis.__ps={S,startCourseObj,go,makeRaceCourse,makeDragCourse,courses};" }));
  } }],
});
const html = await readFile(path.join(root, "../src/game.html"), "utf8");
const start = html.lastIndexOf("<script>") + 8, end = html.lastIndexOf("</script>");
const file = path.join(out, "page.html");
await writeFile(file, html.slice(0, start) + r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") + html.slice(end));

function probe(quality) {
  const P = (globalThis.__probe = { calls: 0, tris: 0, programs: 0 });
  const G = WebGL2RenderingContext.prototype;
  const gp = G.getParameter;
  G.getParameter = function (id) { return id === 0x9246 ? "Benchmark GPU" : gp.call(this, id); };
  const wrap = (name, fn) => { const f = G[name]; G[name] = function (...a) { fn(a); return f.apply(this, a); }; };
  const tri = (mode, n, inst = 1) => { P.calls++; if (mode === 4) P.tris += (n / 3) * inst; else if (mode > 4) P.tris += (n - 2) * inst; };
  wrap("drawArrays", (a) => tri(a[0], a[2]));
  wrap("drawElements", (a) => tri(a[0], a[1]));
  wrap("drawArraysInstanced", (a) => tri(a[0], a[2], a[3]));
  wrap("drawElementsInstanced", (a) => tri(a[0], a[1], a[4]));
  wrap("linkProgram", () => P.programs++);
  let seed = 1;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let now = 1000, queue = [], id = 0;
  performance.now = () => now;
  globalThis.requestAnimationFrame = (cb) => (queue.push([++id, cb]), id);
  globalThis.cancelAnimationFrame = (n) => (queue = queue.filter((q) => q[0] !== n));
  globalThis.__step = (ms) => { now += ms; const q = queue; queue = []; for (const [, cb] of q) cb(now); };
  localStorage.setItem("parkshift.career.v1", JSON.stringify({ version: 2, freeplay: true, simRev: 2, settings: { quality, lowQuality: quality === "low", muted: true, reducedMotion: false } }));
}

const SCENES = [
  ["menu", "high"], ["garage", "high"], ["park", "high"], ["race", "high"], ["drag", "high"],
  ["park", "medium"], ["race", "medium"], ["drag", "medium"], ["park", "low"], ["race", "low"], ["drag", "low"],
  ["nightrain", "high"], ["snow", "high"], ["racetop", "high"], ["menu", "low"],
  ["dragrun", "high"], ["racerun", "high"], ["parkrun", "high"],
];
const stats = {};
for (const [scene, quality] of SCENES) {
  const name = `${scene}-${quality}`;
  if (only && !only.includes(name)) continue;
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
  await ctx.addInitScript(probe, quality);
  const p = await ctx.newPage();
  p.setDefaultTimeout(240000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await p.goto("file://" + path.resolve(file));
  await p.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
  const res = await p.evaluate(async ([scene]) => {
    const t = globalThis.__ps, P = globalThis.__probe;
    await document.fonts.ready;
    const wait = () => new Promise((r) => setTimeout(r, 30));
    if (scene === "menu") t.go("home");
    else if (scene === "garage") t.go("garage");
    else {
      if (scene === "racetop") t.S.save.settings.cameraMode = 2;
      const park = (id, extra) => ({ ...t.courses.find((c) => c.id === id), demo: false, ...extra });
      const c = scene === "park" ? park("dik-park") : scene === "nightrain" ? park("dik-park", { weather: "night_rain" })
        : scene === "snow" ? park("dik-park", { ice: true }) : scene === "parkrun" ? park("dik-park") : scene.startsWith("drag") ? t.makeDragCourse("baron") : t.makeRaceCourse("zirve");
      t.startCourseObj(c);
    }
    for (let i = 0; i < 5; i++) { globalThis.__step(100); await wait(); }
    if (scene.endsWith("run")) {
      dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp", key: "ArrowUp", bubbles: true }));
      for (let i = 0; i < (scene === "parkrun" ? 14 : 55); i++) { globalThis.__step(100); await wait(); }
    }
    // Count one frame that is certainly drawn, then force another so a full picture is on screen.
    if (t.S.view && scene !== "menu" && scene !== "garage") t.S.view.idle = 0;
    P.calls = P.tris = 0;
    globalThis.__step(100);
    return { calls: P.calls, tris: Math.round(P.tris), programs: P.programs };
  }, [scene]);
  await p.waitForTimeout(200);
  if (!statsOnly) await p.screenshot({ path: path.join(out, name + ".png") });
  stats[name] = { ...res, ...(errors.length ? { errors: errors.slice(0, 4) } : {}) };
  console.log(name, JSON.stringify(stats[name]));
  await ctx.close();
}
await writeFile(path.join(out, "stats.json"), JSON.stringify(stats, null, 1));
await browser.close();
