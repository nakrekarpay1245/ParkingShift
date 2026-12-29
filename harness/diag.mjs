import { open, start } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low", lowQuality: true });
const page = await make([390, 844, 1]);
await start(page, { mode: "park", i: 0, cam: 2, v: 2, frames: 4 });
console.log(await page.evaluate(() => {
  const t = globalThis.__t, v = t.S.view, d = t.S.drive, gl = v.r.getContext(), px = new Uint8Array(4);
  t.S.drive.status = "done"; // stop the game loop so only we render
  const time = () => { const a = []; for (let i = 0; i < 20; i++) { const t0 = performance.now(); v.idle = 0; v.render(d, 1 / 60, 2); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t0); } return +a.sort((x, y) => x - y)[10].toFixed(1); };
  const o = { size: [v.el.width, v.el.height], tier: v.tier.name, all: time() };
  const draw = v.draw.bind(v);
  v.draw = (c) => { v.sky.visible = false; draw(c); }; o.noSky = time();
  const sky = v.sky; v.scene.remove(sky); v.sky = null; v.draw = draw; o.removed = time();
  return JSON.stringify(o);
}));
await browser.close();
