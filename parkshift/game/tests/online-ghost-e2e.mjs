// Friends' ghosts in real headless browsers over WebRTC: npm run build && node tests/online-ghost-e2e.mjs
// SHOTS=dir keeps screenshots. A local PeerJS broker replaces the public one.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PeerServer } from "peer";

const SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const html = await readFile(new URL("../../src/game.html", import.meta.url));
const web = createServer((req, res) => res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html));
await new Promise((r) => web.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${web.address().port}/`;
const brokerPort = 9500 + Math.floor(Math.random() * 400);
PeerServer({ port: brokerPort, path: "/" });
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
});

const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESKTOP = { viewport: { width: 960, height: 600 } };
const PHONE = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true };
const WIDE = { viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true };
const TINY = { viewport: { width: 320, height: 480 } };

async function player(name, device, url = URL_, seed = 0) {
  const context = await browser.newContext({ reducedMotion: "reduce", ...device });
  // The host draws courses and cars with Math.random: seeded, so a run can be repeated.
  if (seed)
    await context.addInitScript((seed) => {
      let a = seed;
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }, seed);
  await context.addInitScript((broker) => {
    globalThis.PARKSHIFT_BROKER = broker;
    globalThis.PARKSHIFT_TEST = { auto: false, speed: 1 };
  }, { host: "127.0.0.1", port: brokerPort, path: "/", secure: false, config: { iceServers: [] } });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/WebSocket|ERR_INTERNET|Could not connect to peer/.test(m.text()) && errors.push(`${name}: ${m.text()}`));
  await page.goto(url);
  page.who = name;
  return page;
}
const tap = (page, selector) => page.locator(selector).first().click({ timeout: 30000 });
const until = (page, what, fn, arg, timeout = 60000) =>
  page.waitForFunction(fn, arg, { timeout, polling: 50 }).catch(async () => {
    throw new Error(`${page.who}: ${what}. ${await page.evaluate(() => JSON.stringify({ g: PARKSHIFT_TEST.ghosts, t: PARKSHIFT_TEST.drive()?.time, s: document.body.innerText.slice(0, 200) }))}`);
  });
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const driving = (page) => until(page, "not driving", () => PARKSHIFT_TEST.drive()?.status === "run" && document.querySelector("#relay-board li"));
const go = (page) => until(page, "countdown", () => Date.now() >= PARKSHIFT_TEST.startsAt);
const autodrive = (page, on = true, speed = 1) => page.evaluate(([on, speed]) => Object.assign(PARKSHIFT_TEST, { auto: on, speed: on ? speed : 1 }), [on, speed]);
const me = (page) =>
  page.evaluate(() => {
    const d = PARKSHIFT_TEST.drive();
    return { car: d.car.id, width: d.car.width, scale: d.car.scale || 1, x: d.x, z: d.z, time: d.time, course: d.course.id };
  });
const ghosts = (page) => page.evaluate(() => PARKSHIFT_TEST.ghosts || []);
const ghostOf = (page, nick) => ghosts(page).then((list) => list.find((g) => g.nick === nick));
/** Visible name tags lying over the middle of my car or of the goal. */
const covering = (page) =>
  page.evaluate(() => {
    const d = PARKSHIFT_TEST.drive(),
      points = [[d.x, d.y + 0.8, d.z], [d.course.goal.x, d.course.goal.y, d.course.goal.z]].map((p) => PARKSHIFT_TEST.project(...p)).filter(Boolean);
    return [...document.querySelectorAll(".ghost-tag")]
      .filter((tag) => Number(tag.style.opacity) > 0)
      .map((tag) => tag.getBoundingClientRect())
      .filter((box) => points.some((p) => p.x > box.left && p.x < box.right && p.y > box.top && p.y < box.bottom)).length;
  });
const seesAll = (page, n) =>
  until(page, `${n} ghosts`, (n) => PARKSHIFT_TEST.ghosts?.length === n && PARKSHIFT_TEST.ghostMeshes === n && document.querySelectorAll(".ghost-tag").length === n, n);
/** Every frame: my own pose and the ghosts as drawn, on the machine's shared clock. */
const record = (page) =>
  page.evaluate(() => {
    const out = (window.trail = []);
    const tick = () => {
      const d = PARKSHIFT_TEST.drive();
      if (d && window.trail === out) {
        out.push({ at: Date.now(), ghostAt: PARKSHIFT_TEST.ghostAt, x: d.x, z: d.z, time: d.time, ghosts: PARKSHIFT_TEST.ghosts || [] });
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });
const trail = (page) => page.evaluate(() => window.trail);
const interpolate = (list, key, t) => {
  const i = list.findIndex((s) => s[key] >= t);
  if (i <= 0) return null;
  const a = list[i - 1], b = list[i], u = (t - a[key]) / (b[key] - a[key] || 1);
  return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
};

async function room(host, guests) {
  await tap(host, '[data-nav="online"]');
  await host.fill("#relay-nick", host.who);
  await tap(host, '[data-relay="host"]');
  await host.waitForSelector("#relay-link");
  const link = await host.inputValue("#relay-link");
  const pages = [host];
  for (const [name, device] of guests) {
    const page = await player(name, device, link);
    await page.fill("#relay-nick", name);
    await page.press("#relay-nick", "Enter");
    pages.push(page);
  }
  await until(host, "lobby", (n) => document.body.innerText.includes(`${n}/8`), pages.length);
  await tap(host, '[data-relay="rule"][data-value="diff"]');
  return pages;
}

try {
  const SEED = Number(process.env.SEED || 7);
  const everyone = await room(await player("Ayşe", DESKTOP, URL_, SEED), [["Işıl", PHONE], ["Görkem", WIDE]]);
  const [host, phone, wide] = everyone;
  await tap(host, '[data-relay="start"]');
  await Promise.all(everyone.map(driving));
  await Promise.all(everyone.map((p) => seesAll(p, 2)));
  for (const page of everyone) {
    const list = await ghosts(page);
    assert.equal(new Set(list.map((g) => g.color)).size, 2, "own colours");
    for (const other of everyone.filter((p) => p !== page)) {
      const g = list.find((x) => x.nick === other.who),
        real = await me(other);
      assert.equal(g.carId, real.car, "the car they drive");
      assert.ok(Math.abs(g.width - real.width) < 1e-6 && g.width <= 2.0601, "at its Park size");
      assert.ok(g.opacity < 0.08, `faded while on top of my car: ${g.opacity}`);
    }
  }
  for (const page of everyone) assert.equal(await covering(page), 0, "no name tag over my car or the goal");
  await Promise.all(everyone.map(go));
  await shot(phone, "01-start-faded");
  console.log("✓ start: everyone sees two ghosts with the right car, size, name and colour, faded on their own car");

  // ---- Live ----
  await Promise.all([record(host), record(phone)]);
  await autodrive(host);
  await until(host, "drive", () => PARKSHIFT_TEST.drive().time > 3.5);
  await until(phone, "ghost away", () => PARKSHIFT_TEST.ghosts.some((g) => g.opacity > 0.15 && g.tag));
  await shot(phone, "02-live-phone");
  await shot(wide, "02-live-wide");
  await sleep(1500);
  await autodrive(host, false);
  await sleep(1500);
  {
    const real = await trail(host),
      seen = (await trail(phone))
        .filter((s, i, all) => s.ghostAt !== all[i - 1]?.ghostAt) // each drawing once, at the time it was made
        .map((s) => ({ at: s.ghostAt, g: s.ghosts.find((g) => g.nick === "Ayşe") }))
        .filter((s) => s.g);
    const moving = seen.filter((s) => {
      const a = interpolate(real, "at", s.at - 500), b = interpolate(real, "at", s.at - 300);
      return a && b && Math.hypot(a.x - b.x, a.z - b.z) > 0.05;
    });
    assert.ok(moving.length > 15, `enough frames while moving: ${moving.length}`);
    let best = { lag: 0, error: Infinity };
    for (let lag = 0; lag <= 1200; lag += 20) {
      const d = moving.map((s) => [s, interpolate(real, "at", s.at - lag)]).filter((x) => x[1]).map(([s, p]) => Math.hypot(s.g.x - p.x, s.g.z - p.z));
      const error = d.reduce((a, b) => a + b, 0) / d.length;
      if (error < best.error) best = { lag, error };
    }
    // No frame-to-frame jump beyond what the car itself can do in that time.
    let jump = 0;
    for (let i = 1; i < seen.length; i++) {
      const dt = (seen[i].at - seen[i - 1].at) / 1000;
      jump = Math.max(jump, Math.hypot(seen[i].g.x - seen[i - 1].g.x, seen[i].g.z - seen[i - 1].g.z) - 14 * dt);
    }
    console.log(`  live: lag ${best.lag} ms, mean error ${best.error.toFixed(2)} m, worst excess step ${jump.toFixed(2)} m, ${moving.length} frames`);
    assert.ok(best.lag >= 150 && best.lag <= 900 && best.error < 0.4 && jump < 0.6, "live ghost follows smoothly");
  }
  console.log("✓ live: the ghost follows the friend smoothly, a little behind");

  const far = await ghostOf(phone, "Ayşe");
  await tap(host, '[data-action="pause"]');
  await sleep(3200);
  let g = await ghostOf(phone, "Ayşe");
  const still = await me(host);
  assert.ok(g && g.alpha === 1 && Math.hypot(g.x - still.x, g.z - still.z) < 0.15, `a paused friend stays where they are: ${JSON.stringify({ g, far, still, all: await ghosts(phone), board: await phone.locator("#relay-board").innerText() })}`);
  await tap(host, '#modal [data-action="retry"]');
  await until(phone, "ghost restarts", () => PARKSHIFT_TEST.ghosts.some((g) => g.nick === "Ayşe" && Math.hypot(g.x - PARKSHIFT_TEST.drive().x, g.z - PARKSHIFT_TEST.drive().z) < 0.1), null, 5000);
  console.log("✓ pause keeps the ghost; the friend's retry restarts it at the start");

  // ---- A locked screen: every script of that page stops ----
  const cdp = await wide.context().newCDPSession(wide);
  await cdp.send("Debugger.enable");
  await cdp.send("Debugger.pause");
  await until(phone, "frozen friend fades", () => !PARKSHIFT_TEST.ghosts.some((g) => g.nick === "Görkem"), null, 8000);
  assert.ok(await ghostOf(phone, "Ayşe"), "the others stay");
  await cdp.send("Debugger.resume");
  await cdp.send("Debugger.disable");
  await until(phone, "friend returns", () => PARKSHIFT_TEST.ghosts.some((g) => g.nick === "Görkem"), null, 15000);
  console.log("✓ locked screen: ghost fades out and comes back");

  // ---- The recorded run ----
  await record(host);
  await autodrive(host);
  await until(host, "course 2", (id) => PARKSHIFT_TEST.drive().course.id !== id, (await me(host)).course, 120000);
  await autodrive(host, false);
  // Only the first course: the car may have rolled on the next one before the driver let go.
  const driven = await trail(host),
    next = driven.findIndex((s, i) => i && s.time < driven[i - 1].time);
  const recorded = driven.slice(0, next < 0 ? undefined : next).filter((s, i, all) => i && s.time > all[i - 1].time && all[i - 1].time > 0);
  assert.ok((await me(phone)).time === 0);
  await until(phone, "replay at my start", () => PARKSHIFT_TEST.ghosts.some((g) => g.nick === "Ayşe" && g.source === "replay"), null, 10000);
  await record(phone);
  await autodrive(phone);
  await until(phone, "drive", () => PARKSHIFT_TEST.drive().time > 1.2);
  await autodrive(phone, false); // I hang back; her recording drives on ahead
  await until(phone, "recording ahead of me", () => PARKSHIFT_TEST.ghosts.some((g) => g.nick === "Ayşe" && g.source === "replay" && g.opacity > 0.15 && g.tag), null, 30000);
  await shot(phone, "03-replay-phone");
  await until(phone, "drive on", () => PARKSHIFT_TEST.drive().time > 6);
  {
    const d = (await trail(phone))
      .map((s) => [s, s.ghosts.find((g) => g.nick === "Ayşe")])
      .filter(([s, g]) => g?.source === "replay" && s.time > 0.5 && s.time < recorded.at(-1).time)
      .map(([s, g]) => {
        // drawn one frame after it was computed
        const p = interpolate(recorded, "time", s.time);
        return p ? Math.hypot(g.x - p.x, g.z - p.z) : 0;
      });
    const error = d.reduce((a, b) => a + b, 0) / d.length;
    console.log(`  replay: mean error ${error.toFixed(2)} m over ${d.length} frames`);
    assert.ok(d.length > 15 && error < 0.6, "replay runs on my clock");
  }
  await tap(phone, '[data-action="pause"]');
  await tap(phone, '#modal [data-action="retry"]');
  await until(phone, "replay restarts", () => PARKSHIFT_TEST.drive().time === 0 && PARKSHIFT_TEST.ghosts.some((g) => g.nick === "Ayşe" && g.source === "replay" && Math.hypot(g.x - PARKSHIFT_TEST.drive().x, g.z - PARKSHIFT_TEST.drive().z) < 1.5), null, 8000);
  console.log("✓ finished friend: recorded run replays from my own start, again after my retry");

  // ---- The switch ----
  const toggle = async () => {
    await tap(phone, '[data-action="pause"]');
    await tap(phone, '#modal [data-action="settings"]');
    const sw = phone.locator('[data-switch="friendGhosts"], [data-value="friendGhosts"], button.toggle:has-text("Online hayalet")').first();
    const was = await sw.getAttribute("aria-checked");
    await sw.click();
    assert.notEqual(await sw.getAttribute("aria-checked"), was);
    await shot(phone, "04-settings");
    // Back out of the settings and the pause sheet.
    for (let i = 0; i < 4 && (await phone.locator("#overlay").isVisible()); i++) {
      await phone.keyboard.press("Escape");
      await sleep(600);
    }
    assert.ok(!(await phone.locator("#overlay").isVisible()), "driving again");
    return was === "true";
  };
  assert.equal(await toggle(), true, "on by default");
  await until(phone, "ghosts off", () => PARKSHIFT_TEST.ghosts.length === 0 && !document.querySelector(".ghost-tag"), null, 8000);
  await shot(phone, "05-ghosts-off");
  assert.equal(await toggle(), false);
  await seesAll(phone, 2);
  console.log("✓ switch: on by default, off removes ghosts and tags, on brings them back");

  await wide.reload();
  await driving(wide);
  await until(wide, "recording re-sent after a reload", () => PARKSHIFT_TEST.ghosts?.some((g) => g.nick === "Ayşe" && g.source === "replay"), null, 30000);
  await seesAll(wide, 2);
  console.log("✓ reload mid-race: ghosts and recordings are back");

  // ---- To the finish ----
  for (const p of everyone) await autodrive(p, true, 5);
  await Promise.all(everyone.map((p) => until(p, "results", () => /Rövanş|Sonuç/i.test(document.body.innerText), null, 240000)));
  for (const p of everyone) assert.equal(await p.locator(".ghost-tag").count(), 0);
  await shot(host, "06-results");
  for (const p of everyone) await autodrive(p, false);
  await tap(host, '[data-relay="rematch"]');
  await until(host, "lobby again", () => document.querySelector('[data-relay="start"]'));
  await sleep(300);
  await tap(host, '[data-relay="start"]');
  await Promise.all(everyone.map(driving));
  await Promise.all(everyone.map((p) => seesAll(p, 2)));
  for (const p of everyone) assert.ok((await ghosts(p)).every((g) => g.source === "live"), "no recording from the last match");
  await Promise.all(everyone.map(go));
  await tap(wide, '[data-action="pause"]');
  await tap(wide, '#modal [data-relay="askLeave"]');
  await tap(wide, '#modal [data-relay="leave"]');
  await Promise.all([host, phone].map((p) => seesAll(p, 1)));
  console.log("✓ full match, then rematch with fresh ghosts; a leaver's ghost disappears");
  for (const p of everyone) await p.context().close();

  // ---- Eight players ----
  const eight = await room(await player("Bir", DESKTOP, URL_, SEED + 1), ["İki", "Üç", "Dört", "Beş", "Altı", "Yedi", "Sekiz"].map((n, i) => [n, i ? TINY : PHONE]));
  await tap(eight[0], '[data-relay="start"]');
  await Promise.all(eight.map(driving));
  await Promise.all(eight.map((p) => seesAll(p, 7)));
  await Promise.all(eight.map(go));
  // Spread them out: each drives for a different length of time.
  for (const p of eight.slice(1)) await autodrive(p);
  await Promise.all(eight.slice(1).map((p, i) => until(p, "spread", (t) => PARKSHIFT_TEST.drive().time > t, 1 + i * 0.7, 120000).then(() => autodrive(p, false))));
  for (const p of eight) await seesAll(p, 7);
  // Wait for the cars to come to rest and the news to arrive: eight software-rendered pages are slow.
  let big,
    off = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    await sleep(1000);
    big = await ghosts(eight[0]);
    off = [];
    for (const other of eight.slice(1)) {
      const g = big.find((x) => x.nick === other.who),
        real = await me(other);
      if (g) assert.ok(g.carId === real.car && Math.abs(g.width - real.width) < 1e-6);
      const d = g ? Math.hypot(g.x - real.x, g.z - real.z) : Infinity;
      if (!(d < 0.3)) off.push([other.who, d, real.time, g?.source]);
    }
    if (!off.length) break;
  }
  const fps = await eight[0].evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(); const tick = () => (performance.now() - t < 3000 ? (n++, requestAnimationFrame(tick)) : done(n / 3)); tick(); }));
  console.log(`  eight pages on software rendering: host runs at ${fps.toFixed(1)} fps`);
  assert.deepEqual(off, [], "every ghost stands where its car is");
  assert.equal(new Set(big.map((g) => g.color)).size, 7);
  const tagged = await ghosts(eight[0]);
  console.log(`  name tags placed: ${tagged.filter((g) => g.tag).length}/7`);
  assert.ok(tagged.filter((g) => g.tag).length >= 6, "names stay readable in a crowd");
  assert.equal(await covering(eight[0]), 0);
  await shot(eight[0], "07-eight-desktop");
  await shot(eight[1], "08-eight-phone");
  const cost = await eight[0].evaluate(async () => {
    const all = [];
    for (let i = 0; i < 60; i++) await new Promise((r) => requestAnimationFrame(() => (all.push(PARKSHIFT_TEST.ghostCost), r())));
    return all.sort((a, b) => a - b)[30];
  });
  console.log(`✓ eight players: seven ghosts each, in place; ghost work per frame ${cost.toFixed(2)} ms (median, host)`);
  assert.ok(cost < 8);
  assert.deepEqual(errors, []);
  console.log("✓ ghost end-to-end passed");
} catch (e) {
  console.error(e, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit();
}
