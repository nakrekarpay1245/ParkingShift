// Weather fades in: sample fog / light / particle strength over the first seconds, and reduced motion.
import { open, start } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low", lowQuality: true });
const page = await make([640, 360, 0]);
console.log(await page.evaluate(() => {
  const t = globalThis.__t, out = [];
  for (const still of [false, true]) {
    t.S.save.settings.reducedMotion = still;
    t.startCourseObj({ ...t.courses[0], demo: false, route: null, weather: "rain" }); t.closeDialog?.(false); t.S.drive.status = "done";
    const v = t.S.view;
    v.setOptions(t.S.save.settings);
    for (let i = 0; i <= 5; i++) { const w = v.weatherFx; out.push([still ? "reduced" : "full", w.k.toFixed(2), v.scene.fog.near.toFixed(0), v.lights.sun.intensity.toFixed(2), w.systems[0].geometry.instanceCount].join()); v.idle = 0; v.render(t.S.drive, 0.5, 2); }
  }
  return out.join(" | ");
}), page.errors.slice(0, 3));
await browser.close();
