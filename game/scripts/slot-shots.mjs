// Pictures of the slot machine at chosen instants, at phone and desktop sizes:
//   node scripts/slot-shots.mjs <out-dir> [background.png]
// The real module and stylesheet, on a clock this script turns by hand. Needs `npm run build` first
// (the fonts and styles are taken from the built page). FLAT=1 shows the version without WebGL.
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const out = process.argv[2] || "slot-shots";
await mkdir(out, { recursive: true });
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const game = await readFile("../src/game.html", "utf8");
const css = game.slice(game.indexOf("<style>") + 7, game.indexOf("</style>"));
const bg = process.argv[3] ? `url(data:image/png;base64,${(await readFile(process.argv[3])).toString("base64")}) center/cover` : "#7fb8a8";
const bundle = await build({
  stdin: { contents: `import * as slot from "./src/online/roll_popup.js"; window.slot = slot;`, resolveDir: ".", loader: "js" },
  bundle: true,
  format: "iife",
  write: false,
  tsconfigRaw: "{}",
});
const page_ = (kind) => `<!doctype html><html lang="tr" class="${kind}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head>
<body><div id="gameframe" class="game" style="position:fixed;inset:0;background:${bg}"><div class="hud"><div class="hud-br"><button class="item-slot" id="item-slot" hidden></button><div style="width:150px;height:96px"></div></div></div></div>
<script>${bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const SIZES = {
  phone: { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  wide: { viewport: { width: 780, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 760 } },
  small: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
};
const SHOTS = [
  ["spin", "ice", null, [450]],
  ["stopping", null, null, [1200]],
  ["win", "ice", "oil", [1620, 1960, 2300]],
  ["mine", "mine", null, [1750]],
  ["spikes", "spikes", null, [1750]],
  ["oil", "oil", null, [1750]],
  ["miss", null, "spikes", [1800]],
  ["still", "oil", null, [1900], { still: true }],
];
for (const [size, device] of Object.entries(SIZES)) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript((flat) => {
    window.clock = 1000;
    performance.now = () => window.clock;
    const later = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms) => (ms > 400 ? 0 : later(fn, ms));
    if (flat) window.PARKSHIFT_NO_WEBGL = true;
  }, Boolean(process.env.FLAT));
  // A real navigation: the clock above is only installed for one.
  await page.route("http://slot.test/", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: page_(size === "desktop" ? "is-keys" : "is-touch") }));
  await page.goto("http://slot.test/");
  await page.evaluate(() => document.fonts.ready);
  const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  for (const [name, item, had, times, options = {}] of SHOTS) {
    await page.evaluate(
      ([item, had, options]) => {
        window.slot.abortItemRoll();
        const real = document.querySelector("#item-slot");
        real.hidden = !had;
        real.innerHTML = window.slot.slotInner(had);
        window.slot.showItemRoll(item, { had, ...options });
      },
      [item, had, options],
    );
    // Seeded, so that a miss looks the same on every run.
    const born = await page.evaluate(() => window.clock);
    let now = 0;
    for (const t of times) {
      // Walk there, so that stops, the result and the flight happen in order.
      for (; now < t; now = Math.min(t, now + 120)) {
        await page.evaluate((at) => (window.clock = at), born + now);
        await frames();
      }
      await page.evaluate((at) => (window.clock = at), born + t);
      await page.addStyleTag({ content: ".item-roll, .item-roll * { animation-play-state: paused !important; animation-delay: -1s !important; } .item-roll .slot-old { animation-delay: -0.2s !important; } .item-roll .slot-rays { animation-delay: -3s !important; }" });
      await frames();
      await page.screenshot({ path: `${out}/${size}-${name}${times.length > 1 ? "-" + t : ""}.png` });
    }
  }
  await context.close();
}
await writeFile(`${out}/errors.txt`, errors.join("\n"));
console.log(errors.length ? errors.join("\n") : "no page errors");
await browser.close();
