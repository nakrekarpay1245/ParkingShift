// Load every level, race and drag and render every camera; report errors and pick the unusual courses.
import { open, start } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low", lowQuality: true });
const page = await make([390, 844, 1]);
const res = await page.evaluate(async () => {
  const t = globalThis.__t, bad = [], special = {};
  const tracks = ["", "", "", "", ""];
  const race0 = t.makeRaceCourse();
  const list = [...t.courses.map((c, i) => [`park${i}`, () => ({ ...c, demo: false, route: null })])];
  const RT = [], DR = [];
  t.courses.forEach((c, i) => { for (const k of ["decks", "ramps", "elevators", "trailer", "water"]) if (c[k] && (c[k].length ?? 1) && !(k in special)) special[k] = i; });
  list.push(["race", () => race0]);
  for (const id of ["isinma","kalkis","kurye","uzun","kralice","nitro","islak","yokus","goz","baron"]) list.push([id, () => t.makeDragCourse(id)]);
  const seen = new Set();
  for (const [name, make] of list) {
    try {
      t.startCourseObj(make()); t.closeDialog?.(false); t.S.drive.status = "done";
      for (let cam = 0; cam < 5; cam++) { t.S.view.idle = 0; t.S.view.render(t.S.drive, 0.05, cam); }
    } catch (e) { bad.push(name + ": " + e.message); }
    await new Promise((r) => setTimeout(r, 0));
  }
  return { loaded: list.length, bad, special };
});
console.log(JSON.stringify(res), "errors", page.errors.slice(0, 5));
await browser.close();
