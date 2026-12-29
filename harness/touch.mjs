// Two-finger input and car-vs-button overlap on several phone sizes, every camera.
import { open, start } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low" });
for (const [w, h] of [[320, 568], [390, 844], [844, 390], [667, 320], [820, 1180]]) {
  const page = await make([w, h, 1]);
  await start(page, { i: 0, cam: 0, frames: 2 });
  const cdp = await page.context().newCDPSession(page);
  const at = (c) => page.$eval(`[data-touch="${c}"]`, (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, on: r.x >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.width >= 44 }; });
  const up = await at("up"), left = await at("left");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: up.x, y: up.y, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: up.x, y: up.y, id: 1 }, { x: left.x, y: left.y, id: 2 }] });
  await page.waitForTimeout(1500);
  const multi = await page.evaluate(() => { const d = globalThis.__t.S.drive; return { v: +d.v.toFixed(2), steer: +d.steering.toFixed(2), down: document.querySelectorAll("[data-touch].down").length }; });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const hidden = [];
  for (const [mode, cam] of [["park",0],["park",1],["park",2],["park",4],["race",0],["race",2],["race",4],["drag",0],["drag",2]]) {
    await start(page, { mode, cam, id: mode === "drag" ? "isinma" : undefined, frames: 30, v: 0 });
    const r = await page.evaluate((cam) => {
      const t = globalThis.__t, v = t.S.view, d = t.S.drive, rig = v.rig;
      const c = cam === 2 || cam === 4 ? rig.persp : rig.iso;
      const V = c.position.constructor, p = new V(d.x, d.y + 0.6, d.z).project(c);
      const x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight;
      const el = document.elementFromPoint(x, y);
      return { x: Math.round(x), y: Math.round(y), over: el?.closest("button")?.getAttribute("aria-label") || (x < 0 || y < 0 || x > innerWidth || y > innerHeight ? "offscreen" : "") };
    }, cam);
    if (r.over) hidden.push(`${mode}/${cam}: ${r.over} @${r.x},${r.y}`);
  }
  console.log(`${w}x${h}`, "pedals on screen:", up.on && left.on, "two fingers:", JSON.stringify(multi), "car hidden:", hidden.join("; ") || "none", page.errors.slice(0, 2).join());
  await page.context().close();
}
await browser.close();
