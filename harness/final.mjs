// The delivered dist/index.html: loads offline, game runs inside the shell, no errors.
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire("/tmp/pw/package.json")("playwright");
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, offline: true });
const p = await ctx.newPage(), errors = [];
p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await p.goto("file://" + path.resolve("dist/index.html"), { timeout: 60000 });
await p.waitForTimeout(2000);
const f = p.frameLocator("iframe");
await f.locator(".play").first().tap({ timeout: 30000, force: true });
await p.waitForTimeout(8000);
console.log("classes", await f.locator("html").getAttribute("class"), "pedals", await f.locator("[data-touch=up]").isVisible());
await p.screenshot({ path: "harness/final.png", timeout: 90000 });
console.log("errors", errors.slice(0, 4));
await b.close();
