// Settings popup: screenshots, clicking the new chips, persistence, reduced motion, tier switching.
import { open, start } from "./h.mjs";
const { browser, make } = await open(null, {});
for (const [name, size] of [["p", [360, 740, 1]], ["d", [1280, 720, 0]]]) {
  const page = await make(size);
  await page.click('[data-action="settings"]');
  await page.waitForTimeout(700);
  await page.click('[data-pick="camDist"][data-value="1.25"]');
  await page.click('[data-pick="cameraMode"][data-value="2"]');
  await page.click('[data-pick="quality"][data-value="medium"]');
  await page.$eval('[data-pick="quality"]', (e) => e.scrollIntoView({ block: "end" }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `/tmp/pw/set_${name}.png` });
  console.log(await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("parkshift.career.v1")).settings)));
  await page.reload();
  await page.waitForTimeout(800);
  console.log("after reload", await page.evaluate(() => { const s = globalThis.__t.S.save.settings; return [s.cameraMode, s.camDist, s.quality].join(); }));
  await start(page, { i: 0, cam: 2, weather: "rain", frames: 3 });
  console.log(await page.evaluate(() => {
    const t = globalThis.__t, v = t.S.view, d = t.S.drive, out = [];
    for (const q of ["low", "high", "medium", "auto"]) { v.setOptions({ quality: q, reducedMotion: q === "medium" }); v.render(d, 0.016, 2); out.push(`${q}->${v.tier.name}`); }
    for (let cam = 0; cam < 5; cam++) v.render(d, 0.016, cam);
    // second level load with reduced motion, then leave
    v.load(t.courses[0], d.car, v.r.domElement && document.createElement("canvas"), {});
    return out.join(" ");
  }).catch((e) => e.message.slice(0, 200)));
  console.log("errors", page.errors.slice(0, 3));
  await page.context().close();
}
await browser.close();
