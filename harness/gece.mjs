import { open } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low", lowQuality: true });
const page = await make([640, 360, 0]);
for (const q of ["low", "medium"]) {
  console.log(q, await page.evaluate((q) => {
    const t = globalThis.__t, o = {};
    let t0 = performance.now();
    t.startCourseObj(t.makeRaceCourse("gece")); t.closeDialog?.(false); t.S.drive.status = "done";
    o.load = Math.round(performance.now() - t0);
    const v = t.S.view, gl = v.r.getContext(), px = new Uint8Array(4);
    v.setOptions({ quality: q });
    for (let i = 0; i < 3; i++) { t0 = performance.now(); v.idle = 0; v.render(t.S.drive, 0.05, 2); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); o["f" + i] = Math.round(performance.now() - t0); }
    o.calls = v.r.info.render.calls; o.tris = v.r.info.render.triangles; o.weather = t.S.drive.course.weather;
    return JSON.stringify(o);
  }, q));
}
console.log(page.errors.slice(0, 3));
await browser.close();
