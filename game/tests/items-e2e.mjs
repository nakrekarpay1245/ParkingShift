// Items and traps with four real headless browsers over WebRTC: npm run build && node tests/items-e2e.mjs
// SHOTS=dir keeps screenshots. A local PeerJS broker replaces the public one. The host's item draw is
// fixed so that each player wins a different item; everything else is what a player does.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PeerServer } from "peer";
import { courses } from "../src/course.js";
import { zoneProblem } from "../src/online/items.js";

const SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const html = await readFile(new URL("../../src/game.html", import.meta.url));
const web = createServer((req, res) => res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html));
await new Promise((r) => web.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${web.address().port}/`;
const brokerPort = 8500 + Math.floor(Math.random() * 400);
PeerServer({ port: brokerPort, path: "/" });
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
});

const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GIVE = { Ada: "ice", Bora: "oil", Cem: "spikes", Derya: "mine" };

async function player(name, device, url = URL_) {
  const context = await browser.newContext(device);
  await context.addInitScript(
    ([broker, give]) => {
      let a = 11;
      Math.random = () => (a = (a * 48271) % 2147483647) / 2147483647;
      globalThis.PARKSHIFT_BROKER = broker;
      globalThis.PARKSHIFT_TEST = { auto: false, speed: 1 };
      // Traps last 15 s in the game (tests/items.mjs checks that); software-rendered pages need longer.
      globalThis.PARKSHIFT_TIMES = { trapLife: 180000, rollWait: 30000 }; // a stalled software-rendered host answers late
      globalThis.PARKSHIFT_ROLL = ({ player, k }) => (k === 0 ? give[player.nick] : null);
    },
    [{ host: "127.0.0.1", port: brokerPort, path: "/", secure: false, config: { iceServers: [] } }, GIVE],
  );
  const page = await context.newPage();
  page.who = name;
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/WebSocket|ERR_INTERNET|Could not connect to peer/.test(m.text()) && errors.push(`${name}: ${m.text()}`));
  await page.goto(url);
  return page;
}
const shot = async (page, name) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png` }));
const until = async (page, what, fn, arg, timeout = 40000) => {
  try {
    await page.waitForFunction(fn, arg, { timeout, polling: 60 });
  } catch {
    const state = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 300), traps: PARKSHIFT_TEST.traps, effects: PARKSHIFT_TEST.effects, held: PARKSHIFT_TEST.held }));
    throw new Error(`${page.who}: ${what}. ${JSON.stringify(state)}`);
  }
};
const test = (page) => page.evaluate(() => ({ ...PARKSHIFT_TEST, drive: undefined, project: undefined }));
const car = (page) => page.evaluate(() => { const d = PARKSHIFT_TEST.drive(); return { x: d.x, z: d.z, h: d.h, time: d.time, health: d.health, course: d.course.id }; });
const teleport = (page, at) =>
  page.evaluate((at) => {
    const d = PARKSHIFT_TEST.drive();
    Object.assign(d, { x: at.x, z: at.z, h: at.h, v: 0, vx: 0, vz: 0, vLat: 0 });
  }, at);
const onCourse = (page, k) =>
  until(page, `course ${k} never came`, (k) => PARKSHIFT_TEST.drive()?.status === "run" && document.querySelector("#relay-board li.me em")?.textContent === `${k}/3` && Date.now() >= PARKSHIFT_TEST.startsAt, k, 120000);
const autodrive = (page, on = true) => page.evaluate((on) => Object.assign(PARKSHIFT_TEST, { auto: on, speed: on ? 5 : 1 }), on);
const word = (page) => page.evaluate(() => document.querySelector(".trap-word")?.textContent || "");

try {
  const ada = await player("Ada", { viewport: { width: 1000, height: 620 } });
  await ada.click('[data-nav="online"]');
  await ada.fill("#relay-nick", "Ada");
  await ada.click('[data-relay="host"]');
  await ada.waitForSelector("#relay-link");
  const link = await ada.inputValue("#relay-link");
  const join = async (name, device) => {
    const page = await player(name, device, link);
    await page.waitForSelector("#relay-nick");
    await page.fill("#relay-nick", name);
    await page.press("#relay-nick", "Enter");
    return page;
  };
  const bora = await join("Bora", { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const cem = await join("Cem", { viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true });
  const derya = await join("Derya", { viewport: { width: 640, height: 480 } });
  const all = [ada, bora, cem, derya];
  await until(ada, "four players", () => /Oyuncular 4\/8/.test(document.body.innerText));
  await ada.click('[data-relay="start"]');
  for (const p of all) await onCourse(p, 1);

  // ---- Winning: course 1 is parked, each sees their own result, nobody else's ----
  // Read in the page itself, the instant the popup comes and goes: software rendering is slow.
  for (const p of all)
    await p.evaluate(() => {
      const seen = (window.popups = []);
      const clock = () => document.querySelector("#relay-board li.head span")?.textContent;
      new MutationObserver((records) => {
        // The reels spin first: what counts is what the window says by the end.
        for (const r of records) {
          for (const n of r.addedNodes) if (n.classList?.contains("item-roll")) seen.push({ at: Number(n.dataset.opened), from: clock(), canvas: Boolean(n.querySelector("canvas")) });
          for (const n of r.removedNodes) if (n.classList?.contains("item-roll")) Object.assign(seen.at(-1), { text: n.querySelector(".slot-banner").textContent, won: n.classList.contains("won"), ms: performance.now() - seen.at(-1).at, to: clock() });
        }
      }).observe(document.body, { childList: true, subtree: true });
    });
  for (const p of all) await autodrive(p);
  await Promise.all(
    all.map(async (p) => {
      // Read from the record: a slow page can miss the window itself between two looks.
      await until(p, "no item popup", () => window.popups.length, null, 180000);
      if (p === ada) await shot(p, "01-popup");
      await until(p, "the popup never closed", () => window.popups[0]?.ms, null, 60000);
      await autodrive(p, false);
      const [popup, ...more] = await p.evaluate(() => window.popups);
      assert.equal(more.length, 0);
      assert.ok(popup.won, `${p.who}: shown as a win`);
      assert.ok(popup.canvas, `${p.who}: the 3D machine`);
      assert.match(popup.text, new RegExp({ ice: "Buz", oil: "Yağ", spikes: "Çivi", mine: "Mayın" }[GIVE[p.who]]), `${p.who} sees their own item`);
      assert.equal(popup.to, popup.from, `${p.who}: the match clock stands during the popup`);
      assert.ok(popup.ms >= 2300, `${p.who}: nobody skipped, yet the window was up ${Math.round(popup.ms)} ms`);
    }),
  );
  for (const p of all) {
    await onCourse(p, 2);
    await until(p, "the item is not in the HUD", (item) => PARKSHIFT_TEST.held === item && !document.querySelector("#item-slot").hidden, GIVE[p.who]);
  }
  await shot(bora, "02-hud-phone");
  await shot(cem, "02-hud-wide");
  console.log("✓ parking a course wins an item, shown to its winner only; the clock waits for the popup");

  // One WebGL context per page for the machine, made during the first countdown.
  for (const p of all) assert.equal((await test(p)).slotContexts, 1, `${p.who}: one slot context`);

  // Four places on the course's own route, well apart.
  const id = (await car(ada)).course,
    course = courses.find((c) => c.id === id),
    spots = [];
  for (const leg of course.route.legs)
    for (let i = 0; i < leg.p.length; i += 3) {
      const at = { x: leg.p[i], z: leg.p[i + 1], h: leg.p[i + 2] };
      if (!zoneProblem(course, at.x, 0, at.z) && spots.every((s) => Math.hypot(s.x - at.x, s.z - at.z) > 4.5)) spots.push(at);
    }
  // Short routes have little room: add free ground close beside them, so that no two traps overlap.
  for (const leg of course.route.legs)
    for (let i = 0; i < leg.p.length && spots.length < 4; i += 3)
      for (const dx of [-4, 4, -6, 6]) {
        const at = { x: leg.p[i] + dx, z: leg.p[i + 1], h: leg.p[i + 2] };
        if (spots.length < 4 && at.x > course.box.minX + 2 && at.x < course.box.maxX - 2 && !zoneProblem(course, at.x, 0, at.z) && spots.every((s) => Math.hypot(s.x - at.x, s.z - at.z) > 5.5)) spots.push(at);
      }
  console.log(`  ${id}: ${spots.length} spots`);
  assert.ok(spots.length >= 2, `${id}: ${spots.length} spots`);
  const spot = (n) => spots[n % spots.length];
  const home = { x: course.startX, z: course.startZ, h: course.startH };
  /** A few metres short of a trap, to look at it. */
  const short = (s) => ({ x: s.x - Math.sin(s.h) * 10, z: s.z - Math.cos(s.h) * 10, h: s.h });

  // ---- Refused on the start area: the item stays ----
  await ada.keyboard.press("KeyE");
  await until(ada, "no refusal", () => /Start alanına tuzak kurulamaz/.test(document.querySelector("#toast").textContent));
  assert.equal((await test(ada)).held, "ice");
  await teleport(ada, { x: course.goal.x, z: course.goal.z, h: course.goal.h });
  await sleep(200);
  await ada.keyboard.press("KeyE");
  await until(ada, "no refusal at the bay", () => /Park yerine tuzak kurulamaz/.test(document.querySelector("#toast").textContent));
  assert.equal((await test(ada)).held, "ice");
  await teleport(ada, home);
  console.log("✓ no traps on the start area or the parking bay, and the item is kept");

  /** `owner` lays their trap at `at` with `press`; everybody on the course sees it with its owner. */
  async function lay(owner, kind, at, press) {
    await until(owner, "an earlier effect never wore off", () => PARKSHIFT_TEST.effects.ice + PARKSHIFT_TEST.effects.oil + PARKSHIFT_TEST.effects.flat === 0, null, 60000);
    await teleport(owner, at);
    await sleep(250);
    await press(owner);
    for (const p of all) await until(p, `the ${kind} never appeared`, (kind) => PARKSHIFT_TEST.traps?.some((t) => t.kind === kind), kind);
    const views = await Promise.all(all.map(async (p) => (await test(p)).traps.find((t) => t.kind === kind)));
    assert.equal(new Set(views.map((t) => `${t.id},${t.x},${t.z},${t.color}`)).size, 1, "one trap, one place, one colour");
    assert.deepEqual(views.map((t) => t.own), all.map((p) => p === owner));
    assert.equal((await test(owner)).held, null);
    await sleep(900);
    const mine = (await test(owner)).effects;
    assert.ok(!mine[{ ice: "ice", oil: "oil", spikes: "flat", mine: "blown" }[kind]], `${owner.who} stands on their own ${kind}: nothing happens`);
    await teleport(owner, home);
    return views[0];
  }
  const press = (key) => (p) => p.keyboard.press(key);
  const tapSlot = async (p) => {
    const box = await p.locator("#item-slot").boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const hit = async (page, at, key) => {
    await teleport(page, at);
    await until(page, `${key} did not take hold`, (key) => PARKSHIFT_TEST.effects?.[key], key);
  };
  const look = async (viewer, kind, at) => {
    await teleport(viewer, short(at));
    await sleep(900);
    await shot(viewer, `10-${kind}-ground-${viewer.who}`);
    await viewer.keyboard.press("Digit3"); // the close chase camera
    await sleep(1500);
    await shot(viewer, `10-${kind}-near-${viewer.who}`);
    await viewer.keyboard.press("Digit1");
    await teleport(viewer, home);
  };

  // ---- Ice ----
  const ice = await lay(ada, "ice", spot(0), press("KeyE"));
  await look(bora, "ice", spot(0));
  await hit(bora, spot(0), "ice");
  assert.equal(await word(bora), "BUUUZ!");
  await sleep(250);
  await shot(bora, "11-ice-hit");
  assert.equal((await test(bora)).traps.find((t) => t.id === ice.id).spent, true);
  await until(ada, "the owner hears of it", () => /Bora buza bastı! \(senin tuzağın\)/.test(document.querySelector("#toast").textContent));
  await teleport(bora, home);
  await until(bora, "the ice never wears off", () => PARKSHIFT_TEST.effects.ice === 0, null, 60000);
  await teleport(bora, spot(0));
  await sleep(1200);
  assert.equal((await test(bora)).effects.ice, 0, "each trap hits a player once");
  await teleport(bora, home);
  console.log("✓ ice: seen by all, slows the others once, never its owner");

  // ---- Oil, laid with the touch button ----
  await lay(bora, "oil", spot(1), tapSlot);
  await look(cem, "oil", spot(1));
  await hit(cem, spot(1), "oil");
  assert.equal(await word(cem), "VIJJJ!");
  await shot(cem, "11-oil-hit");
  await sleep(1500);
  assert.ok((await test(cem)).effects.oil > 2.5, "loose for as long as the car stays in it");
  await teleport(cem, home);
  await until(cem, "the oil never wears off", () => PARKSHIFT_TEST.effects.oil === 0, null, 60000);
  console.log("✓ oil: the touch button lays it; loose while in it and a little after");

  // ---- Spikes ----
  await lay(cem, "spikes", spot(2), tapSlot);
  await look(derya, "spikes", spot(2));
  // A little beside the strip, so that it is clearly one side's tyre.
  await hit(derya, { ...spot(2), x: spot(2).x + Math.cos(spot(2).h) * 0.5, z: spot(2).z - Math.sin(spot(2).h) * 0.5 }, "flat");
  assert.equal((await test(derya)).effects.side, -1, "the trap lay on the car's right");
  assert.equal(await word(derya), "PAT!");
  await sleep(300);
  await shot(derya, "11-spikes-hit");
  assert.match(await derya.locator("#trap-status").innerText(), /Patlak: sağ/);
  await teleport(derya, home);
  console.log("✓ spikes: a tyre bursts on the side of the strip and is shown");

  // ---- Mine: thrown up, then the same course from the start, the clock still running ----
  const laid = Date.now();
  await lay(derya, "mine", spot(3), press("KeyQ"));
  await look(ada, "mine", spot(3));
  const clockBefore = await ada.evaluate(() => document.querySelector("#relay-board li.head span").textContent);
  await teleport(ada, spot(3));
  await until(ada, "no explosion", () => PARKSHIFT_TEST.effects?.blown);
  await shot(ada, "11-mine-boom");
  await sleep(350);
  await shot(ada, "11-mine-flying");
  await until(ada, "never restarted", () => PARKSHIFT_TEST.drive()?.status === "run" && !PARKSHIFT_TEST.drive().blown && Math.hypot(PARKSHIFT_TEST.drive().x, PARKSHIFT_TEST.drive().z) < 1);
  assert.equal((await car(ada)).course, id, "the same course");
  assert.equal((await test(ada)).held, null);
  assert.equal(await ada.evaluate(() => document.querySelector("#relay-board li.me em").textContent), "2/3");
  assert.ok((await ada.evaluate(() => document.querySelector("#relay-board li.head span").textContent)) > clockBefore, "the time is lost");
  await teleport(ada, spot(3));
  await sleep(1200);
  assert.equal((await test(ada)).effects.blown, false, "one mine, one explosion");
  await teleport(ada, home);
  console.log("✓ mine: the car goes up and restarts the course; the time is lost");

  // ---- A reload keeps the trap in place and does not hit twice; when its time is up it is gone ----
  const mine = (await test(derya)).traps.find((t) => t.kind === "mine");
  assert.ok(mine, "the mine is still there for the others");
  await bora.reload();
  await onCourse(bora, 2);
  console.log(`  reloaded ${Math.round((Date.now() - laid) / 1000)} s after the mine was laid`);
  await until(bora, "a reload loses the trap", (id) => PARKSHIFT_TEST.traps?.some((t) => t.id === id), mine.id, 60000);
  await shot(bora, "12-after-reload");
  await until(derya, "the friends are gone", () => PARKSHIFT_TEST.ghosts?.length === 3);
  await until(derya, "the mine outlives its time", (id) => !PARKSHIFT_TEST.traps.some((t) => t.id === id), mine.id, 200000);
  for (const p of all) await until(p, "traps left behind", () => PARKSHIFT_TEST.traps.length === 0, null, 200000);
  console.log("✓ a reload still sees the living trap, ghosts keep working, traps vanish when their time is up");

  // ---- Every course still finishes, and a rematch starts clean ----
  // Course 2 spins and misses (a key or a tap cuts it short for Ada and Cem; the timing of a skip is
  // checked on a controlled clock in slot-browser.mjs).
  for (const [p, how] of [[ada, "key"], [cem, "tap"]])
    await p.evaluate((how) => {
      const record = (window.skipped = {});
      new MutationObserver(() => {
        const up = document.querySelector(".item-roll");
        if (up && !record.banner) setTimeout(() => (how === "key" ? dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true })) : up.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))), 400);
        if (up) record.banner = up.querySelector(".slot-banner");
        else if (record.banner) record.text ||= record.banner.textContent;
      }).observe(document.body, { childList: true, subtree: true });
    }, how);
  for (const p of all) {
    await p.keyboard.press("KeyR");
    await autodrive(p);
  }
  for (const p of all) await until(p, "never finished", () => /Yarış bitti|Son durum|Rövanş|Sonuç/i.test(document.body.innerText), null, 300000);
  await shot(ada, "13-results");
  for (const p of [ada, cem]) {
    assert.match((await p.evaluate(() => window.skipped.text)) || "", /Boş!/, `${p.who}: the miss was still shown`);
    assert.equal((await test(p)).slotContexts, 1, `${p.who}: the same context for the second spin`);
  }
  console.log("✓ a second spin misses, cut short by a key or a tap, on the same WebGL context");
  await ada.click('[data-relay="rematch"]');
  await until(ada, "no lobby", () => /Oyuncular 4\/8/.test(document.body.innerText));
  await ada.click('[data-relay="start"]');
  for (const p of all) {
    await autodrive(p, false);
    await onCourse(p, 1);
    const t = await test(p);
    assert.deepEqual([t.held, t.traps.length, await p.locator("#item-slot").isHidden()], [null, 0, true]);
  }
  console.log("✓ the match finishes; the rematch starts with empty hands and a clean road");
  assert.deepEqual(errors, []);
  console.log("✓ items end-to-end passed");
} catch (e) {
  console.error(e);
  console.error(errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit();
}
