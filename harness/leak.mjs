import { open } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low", lowQuality: true });
const page = await make([390, 844, 1]);
console.log(await page.evaluate(async () => {
  const t = globalThis.__t, out = [];
  const spec = [["clear"], ["night_rain"], ["fog"], ["rain"], ["night"]];
  for (let round = 0; round < 4; round++) {
    for (const [w] of spec) {
      t.startCourseObj({ ...t.courses[0], demo: false, route: null, weather: w }); t.closeDialog?.(false); t.S.drive.status = "done";
      for (const cam of [0, 2]) { t.S.view.idle = 0; t.S.view.render(t.S.drive, 0.05, cam); }
      await new Promise((r) => setTimeout(r, 0));
    }
    const m = t.S.view.r.info.memory;
    out.push(`round ${round}: geometries ${m.geometries} textures ${m.textures} programs ${t.S.view.r.info.programs.length}`);
  }
  return out.join(" | ");
}), page.errors.slice(0, 3));
await browser.close();
