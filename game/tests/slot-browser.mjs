// The slot machine window in a real browser, on a clock the test turns by hand: node tests/slot-browser.mjs
// Timing, skipping, the reduced-motion and no-WebGL versions, and one context for every spin.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { ITEMS } from "../src/online/items.js";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const bundle = await build({
  stdin: { contents: `import * as slot from "./src/online/roll_popup.js"; window.slot = slot;`, resolveDir: ".", loader: "js" },
  bundle: true,
  format: "iife",
  write: false,
  tsconfigRaw: "{}",
});
const css = await readFile("src/style.css", "utf8");
const html = `<!doctype html><meta charset="utf-8"><style>${css}</style>
<div id="gameframe" style="position:fixed;inset:0"><button id="under" style="position:absolute;inset:0"></button><button class="item-slot" id="item-slot" hidden style="position:absolute;right:10px;bottom:10px"></button></div>
<script>${bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function open(flat = false) {
  const page = await browser.newPage({ viewport: { width: 390, height: 700 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript((flat) => {
    window.clock = 1000;
    performance.now = () => window.clock;
    const later = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms) => (ms > 400 ? 0 : later(fn, ms)); // the window's own backstop
    window.PARKSHIFT_TEST = {};
    if (flat) window.PARKSHIFT_NO_WEBGL = true;
  }, flat);
  await page.route("http://slot.test/", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: html }));
  await page.goto("http://slot.test/");
  await page.evaluate(() => {
    window.clicks = 0;
    document.querySelector("#under").addEventListener("click", () => window.clicks++);
  });
  return page;
}
const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const show = async (page, item, options = {}) => {
  await page.evaluate(
    ([item, options]) => {
      window.result = null;
      window.sounds = [];
      window.slot.showItemRoll(item, { ...options, sound: { fx: (name) => window.sounds.push(name) } }).then((ms) => (window.result = ms));
    },
    [item, options],
  );
  await frames(page);
};
const to = async (page, ms, born) => {
  await page.evaluate((at) => (window.clock = at), born + ms);
  await frames(page);
};
const now = (page) => page.evaluate(() => window.clock);
const state = (page) =>
  page.evaluate(() => {
    const el = document.querySelector(".item-roll");
    return {
      up: Boolean(el),
      won: el?.classList.contains("won"),
      none: el?.classList.contains("none"),
      text: el?.querySelector(".slot-banner").textContent,
      canvas: el?.querySelectorAll("canvas").length,
      flat: Boolean(el?.querySelector(".slot-flat")),
      flyer: Boolean(el?.querySelector(".slot-flyer")),
      result: window.result,
      held: document.querySelector("#item-slot").textContent,
      sounds: window.sounds,
    };
  });

try {
  for (const flat of [false, true]) {
    const page = await open(flat);
    // The whole show: spinning, three stops, the win, the flight, gone at popupMs.
    let born = await now(page);
    await show(page, "oil");
    let s = await state(page);
    assert.equal(s.canvas, flat ? 0 : 1);
    assert.equal(s.flat, flat);
    assert.ok(!s.won && !s.none, "nothing is given away while the reels turn");
    assert.doesNotMatch(s.text, /Yağ/);
    for (const t of [500, 800, 1100, 1600]) await to(page, t, born);
    s = await state(page);
    assert.ok(s.won);
    assert.match(s.text, /Yağ!/);
    for (const t of [1800, 2000]) await to(page, t, born);
    assert.ok((await state(page)).flyer, "the item is in the air");
    for (const t of [2300, ITEMS.popupMs]) await to(page, t, born);
    s = await state(page);
    assert.ok(!s.up);
    assert.equal(s.result, ITEMS.popupMs);
    assert.match(s.held, /Yağ/, "the item is in the HUD");
    for (const name of ["slotSpin", "slotTick", "slotStop", "itemWin", "slotFly", "slotLand"]) assert.ok(s.sounds.includes(name), `sound ${name}`);
    assert.equal(s.sounds.filter((n) => n === "slotStop").length, 3);

    // A key: the reels drop at once, the result shows, and the window is gone within 0.75 s.
    born = await now(page);
    await show(page, null, { had: "oil" });
    await page.keyboard.press("w");
    assert.ok((await state(page)).up, "the first moments ignore a key still being pressed");
    await to(page, 500, born);
    await page.keyboard.press("w");
    await frames(page);
    s = await state(page);
    assert.ok(s.none);
    assert.match(s.text, /Boş!.*Yağ sende kalıyor/);
    assert.ok(s.sounds.includes("itemNone"));
    await to(page, 1250, born);
    s = await state(page);
    assert.ok(!s.up);
    assert.ok(s.result >= 1200 && s.result < 1400, `resolved with the time it was up: ${s.result}`);

    // Two taps: straight back to driving, and no click falls through to what is underneath.
    born = await now(page);
    await show(page, "mine", { had: "oil" });
    await to(page, 400, born);
    await page.touchscreen.tap(195, 600);
    await frames(page);
    s = await state(page);
    assert.match(s.text, /Mayın!.*Yağ yerine geçti/);
    assert.ok(s.sounds.includes("slotMine"));
    await page.touchscreen.tap(195, 600);
    await frames(page);
    s = await state(page);
    assert.ok(!s.up);
    assert.ok(s.result < 500);
    assert.match(s.held, /Mayın/);
    assert.equal(await page.evaluate(() => window.clicks), 0);

    // Reduced motion: no flight, the item is simply there.
    born = await now(page);
    await show(page, "ice", { still: true });
    for (const t of [900, 1500, 1800]) await to(page, t, born);
    s = await state(page);
    assert.ok(s.up && s.won && !s.flyer);
    await to(page, ITEMS.popupMs, born);

    // Cut off by the end of a match.
    await show(page, "spikes");
    await page.evaluate(() => window.slot.abortItemRoll());
    await frames(page);
    assert.ok(!(await state(page)).up);

    assert.equal(await page.evaluate(() => window.PARKSHIFT_TEST.slotContexts || 0), flat ? 0 : 1, "one context for every spin");
    // Leaving the room frees it; the next room makes one anew.
    await page.evaluate(() => window.slot.disposeItemRoll());
    await show(page, "ice");
    assert.equal(await page.evaluate(() => window.PARKSHIFT_TEST.slotContexts || 0), flat ? 0 : 2);
    await page.close();
    console.log(`✓ ${flat ? "without WebGL" : "3D machine"}: the show, the sounds, key and tap skips, reduced motion, one context`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
