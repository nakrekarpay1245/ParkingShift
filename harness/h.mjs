// Test-only harness (not part of the game): builds the real app with a debug handle, then screenshots / measures it.
//   node harness/h.mjs shots spec.json outDir      node harness/h.mjs perf out.json [quality]
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
const ROOT = path.resolve(process.env.PS_ROOT || "repo/repo");
const req = createRequire(path.join(ROOT, "package.json"));
const { build } = req("esbuild");
const { chromium } = createRequire("/tmp/pw/package.json")("playwright");

async function bundle() {
  const r = await build({
    entryPoints: [path.join(ROOT, "src/app.js")], bundle: true, format: "iife", write: false, tsconfigRaw: "{}", target: "es2022",
    plugins: [{ name: "hook", setup(b) {
      b.onLoad({ filter: /src[\\/]app\.js$/ }, async (a) => ({ loader: "js", contents: (await readFile(a.path, "utf8")) +
        "\nglobalThis.__t={S,startCourseObj,go,setCamMode,makeRaceCourse,makeDragCourse,courses,closeDialog,drawPage};" }));
    } }],
  });
  const html = await readFile(path.join(ROOT, "PARKSHIFT.html"), "utf8");
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const src = await readFile(path.join(ROOT, "src/style.css"), "utf8");
  const fonts = css.match(/@font-face\{[^}]*\}/g)?.join("") || "";
  const body = html.match(/<body>([\s\S]*?)<script/)[1];
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${fonts}${src}</style></head><body>${body}<script>${r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}

export async function open(size, settings = {}) {
  const html = await bundle();
  const file = `/tmp/pw/app.html`;
  await writeFile(file, html);
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const make = async ([w, h, touch]) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 1 });
    await ctx.addInitScript((settings) => {
      const W = (globalThis.__gl = { calls: 0 });
      for (const n of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
        const f = WebGL2RenderingContext.prototype[n];
        WebGL2RenderingContext.prototype[n] = function (...a) { W.calls++; return f.apply(this, a); };
      }
      if (!localStorage.getItem("parkshift.career.v1")) localStorage.setItem("parkshift.career.v1", JSON.stringify({ version: 2, settings: { muted: true, unlockAll: true, ...settings } }));
    }, settings);
    const page = await ctx.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
    await page.goto("file://" + file, { timeout: 120000 });
    await page.waitForTimeout(500);
    return page;
  };
  return { browser, make };
}

// spec: {mode:"park"|"race"|"drag", i|id, district, weather, ice, cam, v (speed), t (seconds settled)}
export async function start(page, s) {
  await page.evaluate((s) => {
    const t = globalThis.__t;
    let c = s.mode === "race" ? t.makeRaceCourse(s.id) : s.mode === "drag" ? t.makeDragCourse(s.id) : { ...t.courses[s.i || 0], demo: false, route: null };
    if (s.district) c = { ...c, district: s.district, ice: s.district === "kar" };
    if (s.weather) c = { ...c, weather: s.weather };
    t.startCourseObj(c);
    t.closeDialog?.(false);
    document.querySelectorAll("#coach,.coach,.intro,#intro").forEach((e) => (e.hidden = true));
    t.S.save.settings.cameraMode = s.cam || 0;
  }, s);
  await page.evaluate((s) => {
    const t = globalThis.__t, d = t.S.drive, v = t.S.view;
    d.countdown = 0;
    d.status = "done"; // only our frames are drawn
    if (s.v) d.v = s.v;
    if (s.h !== undefined) d.h = s.h;
    // settle particles and camera
    for (let i = 0; i < (s.frames || 40); i++) { v.idle = 0; v.render(d, 0.05, s.cam || 0); }
  }, s);
  await page.waitForTimeout(150);
}

const PHONE = [390, 844, 1], LAND = [844, 390, 1], DESK = [1280, 720, 0], WIDE = [1720, 720, 0];
export const SIZES = { p: PHONE, l: LAND, d: DESK, w: WIDE };

if (process.argv[1].endsWith("h.mjs")) {
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === "shots") {
    const specs = JSON.parse(await readFile(a, "utf8"));
    await mkdir(b, { recursive: true });
    const { browser, make } = await open(null, c ? { quality: c, lowQuality: c === "low" } : { quality: "high" });
    const pages = {};
    for (const s of specs) {
      const k = s.size || "d";
      pages[k] ||= await make(SIZES[k]);
      const page = pages[k];
      if (s.menu) await page.evaluate((m) => globalThis.__t.go(m), s.menu), await page.waitForTimeout(1200);
      else await start(page, s);
      await page.screenshot({ path: `${b}/${s.name}.png`, timeout: 60000 });
      if (page.errors.length) console.log(s.name, page.errors.splice(0).slice(0, 3));
    }
    await browser.close();
  } else if (cmd === "perf") {
    const quality = b || "low";
    const { browser, make } = await open(null, { quality, lowQuality: quality === "low" });
    const page = await make(PHONE);
    const out = {};
    out.menu = await page.evaluate(async () => {
      const g = globalThis.__gl;
      await new Promise((r) => setTimeout(r, 800));
      g.calls = 0; let n = 0; const t0 = performance.now();
      await new Promise((r) => { const f = () => (++n < 40 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); });
      return { ms: +((performance.now() - t0) / n).toFixed(1), calls: +(g.calls / n).toFixed(1) };
    });
    const list = { park: { mode: "park", i: 0 }, parkNightRain: { mode: "park", i: 0, weather: "night_rain" }, race: { mode: "race", id: null }, drag: { mode: "drag", id: "isinma" } };
    const raceId = "sahil";
    for (const [name, s] of Object.entries(list)) {
      for (const cam of [0, 2]) {
        const spec = { ...s, cam, v: s.mode === "park" ? 2 : 20, frames: 4 };
        if (s.mode === "race") spec.id = await page.evaluate(() => globalThis.__t.makeRaceCourse().trackId);
        await start(page, spec);
        out[name + "_cam" + cam] = await page.evaluate((cam) => {
          const t = globalThis.__t, d = t.S.drive, v = t.S.view, g = globalThis.__gl, px = new Uint8Array(4);
          const gl = v.r.getContext(), times = [];
          g.calls = 0;
          for (let i = 0; i < 24; i++) {
            const t0 = performance.now();
            v.idle = 0; v.render(d, 1 / 60, cam);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            times.push(performance.now() - t0);
          }
          times.sort((a, b) => a - b);
          return { ms: +times[12].toFixed(1), calls: +(g.calls / 24).toFixed(0), tris: v.r.info.render.triangles };
        }, cam);
      }
    }
    await writeFile(a, JSON.stringify(out, null, 1));
    console.log(JSON.stringify(out), page.errors.slice(0, 3));
    await browser.close();
  }
}
