// Whole relay matches in real headless browsers over WebRTC: npm run build && npm run test:online
// A local PeerJS broker replaces the public one (set PARKSHIFT_PUBLIC=1 to use the public broker).
// The demonstration driver presses the pedals; everything else is what a player does.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PeerServer } from "peer";
import { CARS } from "../src/cars.js";

const PUBLIC = Boolean(process.env.PARKSHIFT_PUBLIC);
const SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const html = await readFile(new URL("../../src/game.html", import.meta.url));
// "/shell" frames the game the way the repository root does (src/App.tsx).
const shell = `<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe style="width:100vw;height:100vh;border:0"></iframe><script>document.querySelector("iframe").srcdoc = ${JSON.stringify(String(html)).replace(/</g, "\\u003c")}</script>`;
const web = createServer((req, res) => res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(req.url.startsWith("/shell") ? shell : html));
await new Promise((r) => web.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${web.address().port}/`;
const brokerPort = 9000 + Math.floor(Math.random() * 500);
const broker = PUBLIC ? null : PeerServer({ port: brokerPort, path: "/" });
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
});

const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESKTOP = { viewport: { width: 1100, height: 640 } };
const PHONE = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true };
const WIDE = { viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true };
const SMALL = { viewport: { width: 360, height: 640 } };

async function player(name, device = SMALL, { build, url = URL_, tuned } = {}) {
  const context = await browser.newContext({ reducedMotion: "reduce", ...device });
  if (tuned)
    await context.addInitScript((mods) => localStorage.getItem("parkshift.career.v1") ?? localStorage.setItem("parkshift.career.v1", JSON.stringify({ version: 2, mods })), Object.fromEntries(CARS.map((c) => [c.id, { engine: 3, brake: 3, tire: 3, tech: 3 }])));
  await context.addInitScript(
    ([brokerConfig, build]) => {
      globalThis.PARKSHIFT_BROKER = brokerConfig;
      if (build) globalThis.PARKSHIFT_BUILD = build;
      globalThis.PARKSHIFT_TIMES = { hostGrace: 12000 };
      globalThis.PARKSHIFT_TEST = { auto: false, speed: 1 };
    },
    [PUBLIC ? null : { host: "127.0.0.1", port: brokerPort, path: "/", secure: false, config: { iceServers: [] } }, build],
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/WebSocket|ERR_INTERNET|Could not connect to peer/.test(m.text()) && errors.push(`${name}: ${m.text()}`));
  await page.goto(url);
  page.who = name;
  return page;
}
const text = (page) => page.locator("body").innerText();
const see = (page, what, timeout = 30000) =>
  page.waitForFunction((s) => new RegExp(s, "i").test(document.body.innerText), what, { timeout, polling: 100 }).catch(async () => {
    throw new Error(`${page.who} never showed /${what}/. Screen: ${(await text(page)).slice(0, 500)}`);
  });
const tap = (page, selector) => page.locator(selector).first().click({ timeout: 30000 });
const career = (page) => page.evaluate(() => localStorage.getItem("parkshift.career.v1"));
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const carId = (page) => page.evaluate(() => PARKSHIFT_TEST.drive()?.car.id);
const driving = (page) =>
  page.waitForFunction(() => PARKSHIFT_TEST.drive()?.status === "run" && document.querySelector("#relay-board li"), null, { timeout: 40000 });
// The instant each device's countdown runs out, on its own clock; resolves once it has passed.
const raceStarted = async (page) => {
  const after = page.lastStart ? page.lastStart + 2000 : 0;
  await page.waitForFunction((after) => PARKSHIFT_TEST.startsAt > after && Date.now() >= PARKSHIFT_TEST.startsAt, after, { timeout: 60000, polling: 100 });
  return (page.lastStart = await page.evaluate(() => PARKSHIFT_TEST.startsAt));
};
const autodrive = (page, on = true) => page.evaluate((on) => Object.assign(PARKSHIFT_TEST, { auto: on, speed: on ? 5 : 1 }), on);
const courseNo = (page, k, total) => page.waitForFunction((s) => document.querySelector("#relay-board li.me em")?.textContent === s, `${k}/${total}`, { timeout: 90000 });

/** The board must never lie over the car or the goal; returns how often it was in view. */
const watchBoard = (page) =>
  page.evaluate(() => {
    const seen = (window.boardWatch = { frames: 0, visible: 0, covered: 0 });
    const tick = () => {
      const board = document.querySelector("#relay-board"),
        d = PARKSHIFT_TEST.drive();
      if (board?.firstElementChild && d) {
        seen.frames++;
        if (!board.classList.contains("tuck")) {
          seen.visible++;
          const box = board.firstElementChild.getBoundingClientRect();
          // The centre of the car and of the goal, projected by hand-off to the renderer.
          for (const p of [[d.x, d.y + 0.8, d.z], [d.course.goal.x, d.course.goal.y, d.course.goal.z]]) {
            const s = PARKSHIFT_TEST.project(...p);
            if (s && s.x > box.left && s.x < box.right && s.y > box.top && s.y < box.bottom) seen.covered++;
          }
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

async function hostRoom(nick, device) {
  const page = await player(nick, device);
  await tap(page, '[data-nav="online"]');
  await page.fill("#relay-nick", nick);
  await tap(page, '[data-relay="host"]');
  await see(page, "Oyuncular 1/8");
  const code = (await page.locator(".relay-code").innerText()).trim();
  assert.match(code, /^[A-HJKMNP-Z2-9]{5}$/);
  return { page, code, link: await page.inputValue("#relay-link") };
}
async function hostInShell() {
  const page = await player("Kabuk sahibi", SMALL, { url: `${URL_}shell` });
  const frame = page.frameLocator("iframe");
  await frame.locator('[data-nav="online"]').click();
  await frame.locator('[data-relay="host"]').click();
  await frame.locator("#relay-link").waitFor();
  return { page, frame, code: (await frame.locator(".relay-code").innerText()).trim(), link: await frame.locator("#relay-link").inputValue() };
}
async function joinByLink(link, nick, device, options = {}) {
  const page = await player(nick, device, { url: link, ...options });
  await page.waitForSelector("#relay-nick");
  assert.equal(await page.inputValue("#relay-code"), link.split("oda=")[1], "the link goes straight to joining");
  await page.fill("#relay-nick", nick);
  await page.press("#relay-nick", "Enter");
  return page;
}

try {
  // ---- Offline: everything but the online mode works with no network at all ----
  {
    const context = await browser.newContext({ reducedMotion: "reduce", ...DESKTOP });
    const requests = [];
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(`offline: ${e.message}`));
    await page.goto(new URL("../../src/game.html", import.meta.url).href);
    page.on("request", (r) => !/^(data|blob|file):/.test(r.url()) && requests.push(r.url()));
    page.on("websocket", (w) => requests.push(w.url()));
    await context.setOffline(true);
    page.who = "offline";
    await tap(page, '[data-action="start"]');
    await page.waitForSelector("#gameframe canvas");
    await tap(page, '[data-action="pause"]');
    await tap(page, '[data-action="quit"]');
    await tap(page, '[data-nav="online"]');
    await tap(page, '[data-relay="host"]');
    await see(page, "internet ister");
    assert.deepEqual(requests, [], "nothing leaves the device until a room is opened");
    await context.close();
    console.log("✓ offline: the game plays, nothing is requested, online says it needs a network");
  }

  // ---- A whole match: three players, a lock, a reload, a failed course, a leaver ----
  const { page: host, code, link } = await hostRoom("Ayşe", DESKTOP);
  assert.equal(link, `${URL_}#oda=${code}`);
  // Işıl's career has every upgrade on every car: online cars must be stock all the same.
  const isil = await joinByLink(link, "Işıl", PHONE, { tuned: true });
  const gorkem = await joinByLink(link, "Görkem", WIDE);
  for (const p of [host, isil, gorkem]) await see(p, "Oyuncular 3/8");
  await see(isil, "Görkem");
  const everyone = [host, isil, gorkem];
  const before = await Promise.all(everyone.map(career));

  const wrong = await player("yanlış");
  await tap(wrong, '[data-nav="online"]');
  await wrong.fill("#relay-code", code === "ZZZZZ" ? "YYYYY" : "ZZZZZ");
  await tap(wrong, '[data-relay="join"]');
  await see(wrong, "Oda bulunamadı");
  await wrong.context().close();
  const old = await joinByLink(link, "Eski", SMALL, { build: "old-build-000" });
  await see(old, "sürümleri farklı");
  await old.context().close();
  console.log("✓ lobby: link join, three players, wrong code, different version");

  await tap(host, '[data-relay="count"][data-value="-1"]');
  await tap(host, '[data-relay="rule"][data-value="diff"]');
  await see(isil, "herkese ayrı");
  await shot(host, "lobby-desktop");
  await shot(isil, "lobby-phone");
  await tap(host, '[data-relay="start"]');
  const starts = await Promise.all(everyone.map(raceStarted));
  assert.ok(Math.max(...starts) - Math.min(...starts) < 300, `countdowns drift: ${starts}`);
  await Promise.all(everyone.map(driving));
  const cars = await Promise.all(everyone.map(carId));
  assert.ok(new Set(cars).size > 1, `different cars: ${cars}`);
  const names = await Promise.all(everyone.map((p) => p.locator("#gameframe").getAttribute("aria-label")));
  assert.equal(new Set(names).size, 1, "same first course for all");
  await sleep(1000);
  await shot(host, "race-desktop");
  await shot(isil, "race-phone");
  await shot(gorkem, "race-wide");

  // With a full room of eight the board still clears every button and control (rows are cloned to fill it).
  for (const [p, size] of [[isil, "phone"], [gorkem, "wide phone"], [isil, "small phone"], [gorkem, "short wide phone"]]) {
    const before = p.viewportSize();
    if (size === "small phone") await p.setViewportSize({ width: 360, height: 640 });
    if (size === "short wide phone") await p.setViewportSize({ width: 667, height: 335 });
    await sleep(300);
    const clashes = await p.evaluate(() => {
      const list = document.querySelector("#relay-board ol"),
        kept = [...list.children];
      while (list.children.length < 9) list.append(kept[1].cloneNode(true));
      dispatchEvent(new Event("resize")); // the game measures the board again, as when a course loads
      const a = list.getBoundingClientRect(),
        out = [...document.querySelectorAll(".hud button, .hud .badge, .hud .nose")]
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return b.width && !el.closest("[hidden]") && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top;
          })
          .map((el) => el.getAttribute("aria-label") || el.textContent);
      if (a.left < 0 || a.right > innerWidth) out.push("off screen");
      return out;
    });
    await shot(p, `eight-${size.replaceAll(" ", "-")}`);
    await p.evaluate(() => {
      const list = document.querySelector("#relay-board ol");
      while (list.children.length > 4) list.lastChild.remove();
    });
    await p.setViewportSize(before);
    assert.deepEqual(clashes, [], `eight players on a ${size}`);
  }
  assert.equal(await isil.locator("#intro:not([hidden])").count(), 0, "no lesson cards in a race");
  await tap(isil, '[data-action="pause"]');
  await isil.evaluate(() => document.querySelector("#modal [data-relay='askLeave']").click());
  await see(isil, "Yarıştan ayrılırsın");
  await isil.keyboard.press("Escape");
  await see(isil, "süre durmaz");
  await tap(isil, '[data-action="resume"]');

  assert.equal(await host.evaluate(() => PARKSHIFT_TEST.drive().time), 0, "nobody's course has begun by itself");

  const late = await joinByLink(link, "Geç", SMALL);
  await see(late, "yarış sürüyor");
  await late.context().close();

  // A failed course starts again by itself; R / the retry button also work; the clock keeps running.
  await isil.evaluate(() => {
    window.firstDrive = PARKSHIFT_TEST.drive();
    window.firstDrive.timeLimit = -1;
  });
  await see(isil, "baştan");
  await isil.waitForFunction(() => PARKSHIFT_TEST.drive() !== window.firstDrive && PARKSHIFT_TEST.drive().status === "run");
  await isil.evaluate(() => (window.firstDrive = PARKSHIFT_TEST.drive()));
  await tap(isil, '.hud [data-action="retry"]');
  assert.ok(await isil.evaluate(() => PARKSHIFT_TEST.drive() !== window.firstDrive));
  assert.equal(await isil.locator("#relay-board li.me em").innerText(), "1/2");
  await tap(isil, '[data-action="pause"]');
  await see(isil, "süre durmaz");
  await tap(isil, '[data-action="resume"]');
  console.log("✓ race: synchronised countdown, own random cars, same courses, late join refused, fail and retry");

  // Screen lock: the page's JavaScript stops, the host notices, and the player comes back.
  const cdp = await gorkem.context().newCDPSession(gorkem);
  await cdp.send("Debugger.enable");
  await cdp.send("Debugger.pause");
  await host.waitForFunction(() => [...document.querySelectorAll("#relay-board li.off")].some((li) => li.textContent.includes("Görkem")), null, { timeout: 30000 });
  await cdp.send("Debugger.resume");
  await cdp.send("Debugger.disable");
  await host.waitForFunction(() => !document.querySelector("#relay-board li.off"), null, { timeout: 30000 });
  console.log("✓ screen lock: shown as away, then back");

  await watchBoard(host);
  await autodrive(host);
  await courseNo(host, 2, 2);
  await courseNo(isil, 1, 2); // hosts progress does not move anyone else
  await isil.waitForFunction(() => /Ayşe\s*2\/2/.test(document.querySelector("#relay-board").textContent.replace(/\n/g, " ")), null, { timeout: 30000 });
  await see(host, "Diğerleri bekleniyor", 120000);
  await autodrive(host, false);
  assert.match(await text(host), /Yarışı bitir/i);
  const watched = await host.evaluate(() => window.boardWatch);
  console.log("  board on desktop:", JSON.stringify(watched));
  assert.ok(watched.visible > watched.frames * 0.5 && watched.covered === 0, "board stays clear of car and goal");
  console.log("✓ finishing moves on to the next course; the first finisher waits with live standings");

  // A reload (the browser dropped the tab) takes the same seat back, at the same course.
  await autodrive(isil);
  await courseNo(isil, 2, 2);
  await autodrive(isil, false);
  await isil.reload();
  await driving(isil);
  await courseNo(isil, 2, 2);
  assert.equal(await isil.locator("#relay-board ol li").count(), 4, "no duplicate seat");
  await watchBoard(isil);
  await autodrive(isil);
  await see(isil, "Diğerleri bekleniyor", 120000);
  const phone = await isil.evaluate(() => window.boardWatch);
  console.log("  board on phone:", JSON.stringify(phone));
  assert.ok(phone.visible > phone.frames * 0.5 && phone.covered === 0, "board stays clear of car and goal");
  console.log("✓ reload mid-race: same seat, same course");

  await tap(gorkem, '[data-action="pause"]');
  await tap(gorkem, '[data-relay="askLeave"]');
  await tap(gorkem, '#modal [data-relay="leave"]');
  for (const p of [host, isil]) {
    await see(p, "Sonuçlar");
    const rows = await p.locator(".relay-list.ranks li").allInnerTexts();
    assert.equal(rows.length, 3);
    assert.match(rows[0], /Ayşe/);
    assert.match(rows[1], /Işıl/);
    assert.match(rows[2], /Görkem[\s\S]*ayrıldı/);
  }
  await see(host, "Kazandın");
  await see(isil, "Kazanan: Ayşe");
  await shot(host, "results-desktop");
  await shot(isil, "results-phone");
  assert.deepEqual(await Promise.all(everyone.map(career)), before, "online results leave the career save alone");
  console.log("✓ leaver ranked last, final standings on every device, career saves untouched");

  // ---- Rematch, full room, same-car rule, host ends the race, host leaves ----
  await tap(host, '[data-relay="rematch"]');
  await see(isil, "Oyuncular 2/8");
  const crowd = [];
  for (let n = 3; n <= 8; n++) crowd.push(await joinByLink(link, `Konuk ${n}`, SMALL));
  await see(host, "Oyuncular 8/8");
  const ninth = await joinByLink(link, "Dokuz", SMALL);
  await see(ninth, "Oda dolu");
  await ninth.context().close();
  await shot(host, "lobby-full");
  for (const p of crowd.slice(1)) await p.context().close(); // closed tabs: their seats free up or are waited out
  await tap(crowd[0], '[data-relay="back"]');
  await tap(crowd[0], '#modal [data-relay="leave"]');
  await see(host, "Oyuncular 2/8", 60000);
  console.log("✓ full room refused at 8; seats free up again");

  await tap(host, '[data-relay="rule"][data-value="same"]');
  await tap(host, '[data-relay="start"]');
  await Promise.all([host, isil].map(raceStarted));
  await Promise.all([host, isil].map(driving));
  const spec = (p) => p.evaluate(() => JSON.stringify(PARKSHIFT_TEST.drive().car));
  assert.equal(await spec(host), await spec(isil), "same car, same stock stats, whatever each career owns");
  await tap(host, '[data-action="pause"]');
  await tap(host, '[data-action="resume"]');
  await autodrive(isil);
  await see(isil, "Diğerleri bekleniyor", 120000);
  await see(isil, "Diğerleri bekleniyor");
  await autodrive(host, false);
  await tap(host, '[data-action="pause"]');
  await tap(host, '[data-relay="askLeave"]');
  await see(host, "herkes için kapanır");
  await tap(host, '#modal [data-relay="stay"]');
  await tap(host, '#modal [data-action="resume"]');
  await autodrive(host);
  await see(host, "Sonuçlar", 120000);
  await see(isil, "Kazandın");
  await tap(host, '[data-relay="rematch"]');
  await see(isil, "Oyuncular 2/8");
  // The phone reopens the invite in a new tab: same seat, mid-race. Then the host stops waiting.
  await tap(host, '[data-relay="start"]');
  await Promise.all([host, isil].map(driving));
  await raceStarted(host);
  const phoneContext = isil.context();
  await isil.close();
  await sleep(6500);
  const reopened = await phoneContext.newPage();
  reopened.who = "Işıl (new tab)";
  reopened.on("pageerror", (e) => errors.push(`reopened: ${e.message}`));
  await reopened.goto(link);
  await driving(reopened);
  assert.equal(await reopened.locator("#relay-board ol li").count(), 3, "the old seat, not a new one");
  await autodrive(host);
  await see(host, "Diğerleri bekleniyor", 120000);
  await tap(host, '[data-relay="end"]');
  for (const p of [host, reopened]) await see(p, "Sonuçlar");
  await see(reopened, "0/2 parkur");
  await autodrive(host, false);
  console.log("✓ new tab takes its seat back; the host can end a race that is still running");
  await tap(host, '[data-relay="rematch"]');
  await see(reopened, "Oyuncular 2/8");
  await tap(host, '[data-relay="back"]');
  await tap(host, '#modal [data-relay="leave"]');
  await see(reopened, "Oda sahibi ayrıldı");
  console.log("✓ rematch, same-car rule, second match, host leaves the lobby");

  // ---- The repository's shell (game in a srcdoc iframe): the link is the page's own address ----
  {
    const room = await hostInShell();
    assert.equal(room.link, `${URL_}shell#oda=${room.code}`);
    const guest = await player("Kabuk", SMALL, { url: room.link });
    const frame = guest.frameLocator("iframe");
    await frame.locator("#relay-nick").fill("Kabuk");
    await frame.locator('[data-relay="join"]').click();
    await room.frame.locator("text=Oyuncular 2/8").waitFor();
    await guest.context().close();
    await room.page.context().close();
    console.log("✓ inside the shell page: share link and link join work");
  }

  // ---- Host leaves or vanishes mid-race ----
  for (const vanish of [false, true]) {
    const room = await hostRoom("Kurucu", SMALL);
    const guest = await joinByLink(room.link, "Misafir", SMALL);
    await see(room.page, "Oyuncular 2/8");
    await tap(room.page, '[data-relay="start"]');
    await driving(guest);
    await raceStarted(guest);
    if (vanish) {
      await room.page.context().close(); // no goodbye: battery died, app killed
      await see(guest, "bağlantı koptu|Oda sahibi ayrıldı", 60000);
    } else {
      await tap(room.page, '[data-action="pause"]');
      await tap(room.page, '[data-relay="askLeave"]');
      await tap(room.page, '#modal [data-relay="leave"]');
      await see(guest, "Oda sahibi ayrıldı");
    }
    await see(guest, "Son durum");
    await guest.context().close();
    if (!vanish) await room.page.context().close();
  }
  console.log("✓ host leaving and host vanishing mid-race end the match with standings");

  assert.deepEqual(errors, [], "no page errors");
  console.log("✓ online end-to-end passed");
} catch (e) {
  console.error(errors);
  throw e;
} finally {
  await browser.close();
  web.close();
  setTimeout(() => process.exit(process.exitCode ?? 0), 200).unref?.();
}
process.exit(0);
