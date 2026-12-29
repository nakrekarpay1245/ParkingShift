import { open, start } from "./h.mjs";
const { browser, make } = await open(null, { quality: "low" });
const page = await make([390,844,1]);
await start(page, { mode: "drag", id: "isinma", cam: 2, frames: 2 });
console.log(await page.evaluate(() => { const v = globalThis.__t.S.view; const by = {};
  v.scene.traverse((o) => { if (!o.isMesh) return; let p = o; while (p.parent && p.parent !== v.scene) p = p.parent; const k = v.scene.children.indexOf(p) + ":" + p.type + ":" + p.children.length; const g = o.geometry; by[k] ||= [0, 0]; by[k][0]++; by[k][1] += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
  return JSON.stringify(Object.entries(by).sort((a,b)=>b[1][1]-a[1][1]).slice(0,14)); }));
await browser.close();
