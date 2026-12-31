// Repeatable performance baseline (docs/PERF.md).
//   PLAYWRIGHT_DIR=/path node scripts/bench.mjs [out.json] [--scan] [--only=menu,park] [--sizes=phone]
// The game is rebuilt from src/ with a debug handle appended; the shipped src/game.html is not touched.
// --scan renders every course once and reports the heaviest one per mode (used to pick HEAVIEST below).
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import path from "node:path";
import os from "node:os";

const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_DIR || root, "package.json"))("playwright");
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1]?.split(",");
const out = args.find((a) => !a.startsWith("--"));

const HEAVIEST = { park: "dik-park", race: "zirve", drag: "baron" };
const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, cpu: 4, quality: "medium" },
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, cpu: 2, quality: "high" },
};
const SECONDS = 20, WARMUP = 2500, MAX_FRAMES = 400;

async function page() {
  const r = await build({
    entryPoints: [path.join(root, "src/app.js")], bundle: true, minify: true, format: "iife", target: "es2020", write: false, tsconfigRaw: "{}",
    plugins: [{ name: "hook", setup(b) {
      b.onLoad({ filter: /src[\\/]app\.js$/ }, async (a) => ({ loader: "js", contents: (await readFile(a.path, "utf8")) +
        "\nglobalThis.__ps={S,startCourseObj,go,makeRaceCourse,makeDragCourse,courses,RACE_TRACKS,DRAG_RACES};" }));
    } }],
  });
  // Same document as the shipped file, with only the game script swapped.
  const html = await readFile(path.join(root, "../src/game.html"), "utf8");
  const at = html.lastIndexOf("<script>");
  const file = path.join(os.tmpdir(), "parkshift-bench.html");
  await writeFile(file, html.slice(0, at) + "<script>" + r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") + "</script></body></html>");
  return "file://" + file;
}

/** Runs before the game: counts GL work and times every animation-frame callback. */
function probe(settings) {
  const P = (globalThis.__probe = { noDraw: Boolean(settings.noDraw), calls: 0, tris: 0, script: 0, buffers: new Map(), textures: 0 });
  const G = WebGL2RenderingContext.prototype;
  // Report an ordinary GPU name: under software GL the game takes a throttled fallback path that no device runs.
  const getParameter = G.getParameter;
  G.getParameter = function (id) { return id === 0x9246 ? "Benchmark GPU" : getParameter.call(this, id); };
  const wrap = (name, fn) => { const f = G[name]; G[name] = function (...a) { fn.call(this, a); if (P.noDraw && name.startsWith("draw")) return; return f.apply(this, a); }; };
  const tri = (mode, n, inst = 1) => { P.calls++; if (mode === 4) P.tris += (n / 3) * inst; else if (mode > 4) P.tris += (n - 2) * inst; };
  wrap("drawArrays", (a) => tri(a[0], a[2]));
  wrap("drawElements", (a) => tri(a[0], a[1]));
  wrap("drawArraysInstanced", (a) => tri(a[0], a[2], a[3]));
  wrap("drawElementsInstanced", (a) => tri(a[0], a[1], a[4]));
  const bound = new WeakMap();
  wrap("bindBuffer", function (a) { let m = bound.get(this); if (!m) bound.set(this, (m = {})); m[a[0]] = a[1]; });
  wrap("bufferData", function (a) { const b = bound.get(this)?.[a[0]]; if (b) P.buffers.set(b, typeof a[1] === "number" ? a[1] : a[1]?.byteLength || 0); });
  wrap("deleteBuffer", (a) => P.buffers.delete(a[0]));
  wrap("createTexture", () => P.textures++);
  wrap("deleteTexture", () => P.textures--);
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (cb) => raf((t) => { const t0 = performance.now(); try { cb(t); } finally { P.script += performance.now() - t0; } });
  if (!localStorage.getItem("parkshift.career.v1"))
    localStorage.setItem("parkshift.career.v1", JSON.stringify({ version: 2, freeplay: true, simRev: 2, settings: { ...settings, noDraw: undefined } }));
}

/** Frame times over a fixed window, measured on a second rAF chain so it works for every screen. */
const sample = ([seconds, max]) => new Promise((done) => {
  const P = globalThis.__probe, dts = [];
  let last = 0, t0 = 0, base, seen = 0, drawn = 0;
  const tick = (now) => {
    if (!last) { t0 = now; base = [P.calls, P.tris, P.script]; }
    else { dts.push(now - last); if (P.calls !== seen) drawn++; }
    seen = P.calls;
    last = now;
    if (now - t0 < seconds * 1000 && dts.length < max) return requestAnimationFrame(tick);
    const sorted = [...dts].sort((a, b) => b - a), worst = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 100)));
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    done({ frames: dts.length, avgMs: +avg(dts).toFixed(1), worst1Ms: +avg(worst).toFixed(1),
      scriptMs: +((P.script - base[2]) / dts.length).toFixed(1),
      drawnFrames: drawn, drawCalls: Math.round((P.calls - base[0]) / (drawn || 1)), triangles: Math.round((P.tris - base[1]) / (drawn || 1)) });
  };
  requestAnimationFrame(tick);
});

async function memory(p, cdp) {
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  const gl = await p.evaluate(() => {
    const P = globalThis.__probe;
    let bytes = 0;
    for (const n of P.buffers.values()) bytes += n;
    return { bufferMB: +(bytes / 1048576).toFixed(1), textures: P.textures };
  });
  return { heapMB: +(usedSize / 1048576).toFixed(1), ...gl };
}

const enter = (p, scene) => p.evaluate(([scene, heavy]) => {
  const t = globalThis.__ps;
  if (scene === "menu") return t.go("home");
  if (scene === "garage") return t.go("garage");
  const c = scene === "park" ? { ...t.courses.find((c) => c.id === heavy.park), demo: false }
    : scene === "race" ? t.makeRaceCourse(heavy.race) : t.makeDragCourse(heavy.drag);
  t.startCourseObj(c);
}, [scene, HEAVIEST]);

const url = await page();
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
async function open(size, noDraw = false) {
  const { cpu, quality, ...opts } = SIZES[size];
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(probe, { quality, muted: false, reducedMotion: false, noDraw });
  const p = await ctx.newPage();
  p.setDefaultTimeout(240000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const t0 = Date.now();
  await p.goto(url);
  await p.waitForSelector("#root .screen");
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return { p, cdp, ctx, errors, loadMs: Date.now() - t0 };
}

if (args.includes("--scan")) {
  const { p, cdp } = await open("desktop");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const rows = await p.evaluate(async () => {
    const t = globalThis.__ps, P = globalThis.__probe, rows = [];
    const list = [...t.courses.map((c) => ["park", c.id, () => ({ ...c, demo: false })]),
      ...t.RACE_TRACKS.map((r) => ["race", r.id, () => t.makeRaceCourse(r.id)]),
      ...t.DRAG_RACES.map((r) => ["drag", r.id, () => t.makeDragCourse(r.id)])];
    for (const [mode, id, make] of list) {
      t.startCourseObj(make());
      t.S.drive.status = "done";
      P.calls = P.tris = 0;
      t.S.view.render(t.S.drive, 1 / 60, 0);
      rows.push({ mode, id, calls: P.calls, tris: Math.round(P.tris) });
      await new Promise((r) => setTimeout(r));
    }
    return rows;
  });
  for (const m of ["park", "race", "drag"]) console.log(m, JSON.stringify(rows.filter((r) => r.mode === m).sort((a, b) => b.tris - a.tris).slice(0, 3)));
  await browser.close();
  process.exit(0);
}

const result = { date: new Date().toISOString().slice(0, 10), machine: `${os.cpus()[0].model} ×${os.cpus().length}, SwiftShader (no GPU)`, heaviest: HEAVIEST, files: {}, sizes: {} };
const size = async (f) => { try { const b = await readFile(path.join(root, "..", f)); return { kB: +(b.length / 1024).toFixed(0), gzipKB: +(gzipSync(b).length / 1024).toFixed(0) }; } catch { return null; } };
for (const f of ["src/game.html", "dist/index.html"]) result.files[f] = await size(f);

async function run(name, scene, noDraw, seconds) {
  const o = await open(name, noDraw); // a fresh page per scene and pass: no carry-over, no queued GPU work
  await enter(o.p, scene);
  await o.p.waitForTimeout(WARMUP);
  if (!["menu", "garage"].includes(scene)) await o.p.keyboard.down("ArrowUp");
  return { ...o, frames: await o.p.evaluate(sample, [seconds, MAX_FRAMES]) };
}

for (const name of flag("sizes") || Object.keys(SIZES)) {
  // Load: navigation to a painted menu, draws dropped so it times the game and not SwiftShader.
  const loads = [];
  for (let i = 0; i < 3; i++) { const o = await open(name, true); loads.push(o.loadMs); await o.ctx.close(); }
  const s = (result.sizes[name] = { ...SIZES[name], loadMs: loads.sort((a, b) => a - b)[1], scenes: {} });
  for (const scene of flag("only") || ["menu", "garage", "park", "race", "drag"]) {
    const gpu = await run(name, scene, false, SECONDS);
    const mem = await memory(gpu.p, gpu.cdp);
    await gpu.ctx.close();
    const cpu = await run(name, scene, true, 8);
    await cpu.ctx.close();
    const errors = [...gpu.errors, ...cpu.errors];
    s.scenes[scene] = { ...gpu.frames, cpuFrameMs: cpu.frames.scriptMs, noDrawAvgMs: cpu.frames.avgMs, noDrawWorst1Ms: cpu.frames.worst1Ms, ...mem, ...(errors.length ? { errors } : {}) };
    console.log(name, scene, JSON.stringify(s.scenes[scene]));
  }
  console.log(name, "load", s.loadMs, "ms");
}
await browser.close();
if (out) { await mkdir(path.dirname(path.resolve(out)), { recursive: true }); await writeFile(out, JSON.stringify(result, null, 1) + "\n"); }
