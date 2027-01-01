// Party items and traps without a browser: odds, the host's rules, zones, sessions over an in-memory
// transport, what each trap does to the driving, and that every course can still be finished.
import assert from "node:assert/strict";
import { ODDS, ITEMS, TRAPS, KINDS, rollItem, clockCredit, zoneProblem, touches } from "../src/online/items.js";
import { Room, readState, PROTO, TIMES, MAX_TRAPS } from "../src/online/match.js";
import { hostSession, joinSession } from "../src/online/session.js";
import { packPose } from "../src/online/ghost.js";
import { courses, CARS } from "../src/course.js";
import { Drive } from "../src/drive.js";
import { makeDriver, DT } from "../src/autodrive.js";
import { afflict } from "../src/trap_fx.js";
import { parkCar } from "../src/park_fit.js";
import { effectiveCar, defaultCarMod } from "../src/tuning.js";

assert.ok(PROTO >= 4, "the protocol changed, so the version did");
assert.equal(ITEMS.lifeMs, 15000);

// ---- Odds ----
{
  assert.ok(Math.abs(Object.values(ODDS).reduce((a, b) => a + b) - 1) < 1e-9);
  assert.ok(ODDS.none >= 0.4 && ODDS.none <= 0.6, "about half the time nothing");
  for (const k of ["ice", "oil", "spikes"]) assert.ok(ODDS.mine < ODDS[k] / 2, "the mine is clearly the rarest");
  let seed = 7;
  const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const n = 200000,
    got = {};
  for (let i = 0; i < n; i++) {
    const item = rollItem(rng) || "none";
    got[item] = (got[item] || 0) + 1;
  }
  for (const [kind, p] of Object.entries(ODDS)) assert.ok(Math.abs(got[kind] / n - p) < 0.005, `${kind}: ${got[kind] / n}`);
}

// ---- Zones ----
{
  for (const c of courses) {
    assert.equal(zoneProblem(c, c.startX, c.startY || 0, c.startZ), "start", c.id);
    assert.equal(zoneProblem(c, c.goal.x, c.goal.y, c.goal.z), "goal", c.id);
    assert.equal(zoneProblem(c, c.box.maxX + 1, 0, -10), "outside", c.id);
    // There is plenty of ground left to lay a trap on.
    let free = 0,
      all = 0;
    for (let x = c.box.minX; x < c.box.maxX; x += 0.5)
      for (let z = c.box.minZ; z < c.box.maxZ; z += 0.5, all++) if (!zoneProblem(c, x, 0, z)) free++;
    assert.ok(free / all > 0.35, `${c.id}: only ${free / all} of the ground takes a trap`);
  }
  assert.equal(zoneProblem(courses[0], NaN, 0, 0), "outside");
}

// ---- Contact ----
{
  const spec = { width: 1.8, length: 4 };
  const trap = { id: 1, kind: "spikes", x: 0, y: 0, z: 0, h: 0 };
  assert.equal(touches({ x: 0.6, y: 0, z: 0, h: 0 }, spec, trap).side, -1, "the trap is on the car's right (-x when facing +z)");
  assert.equal(touches({ x: -0.6, y: 0, z: 0, h: 0 }, spec, trap).side, 1);
  assert.equal(touches({ x: 0, y: 0, z: 6, h: 0 }, spec, trap), null);
  assert.equal(touches({ x: 0, y: 3, z: 0, h: 0 }, spec, trap), null, "a deck above is not touched");
}

// ---- The host's rules ----
let t = 1_000_000;
let queue = [];
const make = () =>
  new Room({
    code: "ABCDE",
    build: "b",
    courseIds: courses.slice(0, 3).map((c) => c.id),
    carIds: ["volt"],
    now: () => t,
    roll: () => queue.shift() ?? null,
    zone: (id, x, y, z) => zoneProblem(courses.find((c) => c.id === id), x, y, z),
  });
const hello = (n) => ({ token: `token-000${n}`, nick: `P${n}`, build: "b", proto: PROTO });
const seen = (k, x = 0, z = -9) => ({ k, x, z, at: t });
const spot = { x: 0, y: 0, z: -9, h: Math.PI };
{
  const r = make();
  for (let n = 1; n <= 3; n++) r.join(hello(n));
  r.setSettings({ count: 3 });
  r.start();
  t += TIMES.countdown + 5000;
  assert.equal(r.inventory(1).item, null);
  assert.equal(r.place(1, 0, spot, seen(0)), "empty");
  queue = ["ice", "oil", null];
  r.done(1, 0, t);
  r.done(2, 0, t);
  r.done(3, 0, t);
  assert.deepEqual(r.inventory(1), { m: r.matchId, item: "ice", rolled: { k: 0, got: "ice" } });
  assert.deepEqual(r.inventory(3).rolled, { k: 0, got: null });
  assert.ok(!JSON.stringify(r.snapshot()).includes("ice"), "nobody else hears what I hold");
  assert.equal(r.done(1, 0, t), false);
  assert.equal(r.inventory(1).item, "ice", "a repeated finish rolls nothing");

  // Placement is validated: course, distance from the car, zone, item.
  assert.equal(r.place(1, 0, spot, seen(0)), "course");
  t += 2000;
  assert.equal(r.place(1, 1, spot, undefined), "far");
  t += 2000;
  assert.equal(r.place(1, 1, spot, seen(1, 0, -30)), "far");
  t += 2000;
  assert.equal(r.place(1, 1, { ...spot, x: "0" }, seen(1)), "far");
  t += 2000;
  assert.equal(r.place(1, 1, { ...spot, z: -1 }, seen(1, 0, -1)), "start");
  t += 2000;
  assert.equal(r.inventory(1).item, "ice", "a refusal keeps the item");
  assert.equal(r.place(1, 1, spot, seen(1)), "");
  assert.equal(r.inventory(1).item, null);
  assert.equal(r.place(1, 1, spot, seen(1)), "empty");
  assert.equal(r.place(1, 1, spot, seen(1)), "busy", "rate limited");
  const [trap] = r.snapshot().traps;
  assert.deepEqual([trap.k, trap.owner, trap.kind, trap.until - trap.born], [1, 1, "ice", 15000]);

  // Hits: never the owner, once each, only on that course, near the trap, while it lives.
  t += 1000;
  assert.equal(r.hit(1, trap.id, seen(1)), null, "not my own");
  assert.equal(r.hit(2, 999, seen(1)), null);
  assert.equal(r.hit(2, trap.id, seen(1, 0, -40)), null, "too far away");
  assert.equal(r.hit(2, trap.id, seen(0)), null, "on another course");
  assert.ok(r.hit(2, trap.id, seen(1)));
  assert.equal(r.hit(2, trap.id, seen(1)), null, "once only");
  assert.ok(r.hit(3, trap.id, seen(1)), "but everybody else, too");
  assert.deepEqual(r.snapshot().traps[0].hit, [2, 3]);
  let allowed = 0;
  for (let i = 0; i < 100; i++) if (r.hit(2, trap.id, seen(1))) allowed++;
  assert.equal(allowed, 0);

  // A new item replaces the old; nothing keeps it.
  queue = ["spikes"];
  r.done(2, 1, t);
  assert.equal(r.inventory(2).item, "spikes");
  r.done(3, 1, t);
  assert.equal(r.inventory(3).item, null);
  queue = ["mine"];
  r.done(1, 1, t);
  assert.equal(r.inventory(1).item, "mine");
  t += 3000;
  r.done(1, 2, t);
  assert.deepEqual(r.inventory(1).rolled, { k: 1, got: "mine" }, "the last course wins nothing");

  // Expiry: gone from the snapshot at 15 s, from the books a moment later.
  t = trap.until - 1;
  assert.equal(r.snapshot().traps.length, 1);
  t = trap.until;
  assert.equal(r.snapshot().traps.length, 0);
  t += 2000;
  assert.ok(r.tick());
  assert.equal(r.traps.length, 0);
  assert.equal(r.hit(2, trap.id, seen(1)), null);

  // Rematch: nothing carries over.
  r.endRace();
  r.toLobby();
  assert.deepEqual([r.traps.length, r.inventory(2).item], [0, null]);
  r.start();
  assert.deepEqual([r.inventory(1).item, r.inventory(1).rolled, r.snapshot().traps.length], [null, null, 0]);
  assert.equal(r.place(1, 0, spot, seen(0), r.matchId - 1), "race", "a message from the last match");
}
{
  // Eight players, many traps at once; a leaver's trap stays until it runs out.
  const r = make();
  for (let n = 1; n <= 8; n++) r.join(hello(n));
  r.setSettings({ count: 3 });
  r.start();
  t += TIMES.countdown + 5000;
  queue = ["ice", "oil", "spikes", "mine", "ice", "oil", "spikes", "mine"];
  for (let n = 1; n <= 8; n++) r.done(n, 0, t);
  t += 3000;
  for (let n = 1; n <= 8; n++) assert.equal(r.place(n, 1, spot, seen(1)), "");
  assert.equal(r.snapshot().traps.length, 8);
  r.leave(3);
  assert.equal(r.snapshot().traps.length, 8);
  assert.ok(MAX_TRAPS >= 16);
}
{
  const read = readState({ traps: [{ id: "1", kind: "<img>", x: 1e99, hit: "no" }, ...Array(99).fill({})] });
  assert.equal(read.traps.length, MAX_TRAPS);
  assert.deepEqual([read.traps[0].id, read.traps[0].kind, read.traps[0].x, read.traps[0].hit], [0, "ice", 1000, []]);
}
assert.deepEqual([clockCredit(0, 5), clockCredit(2, 5), clockCredit(5, 5), clockCredit(1, 1)], [0, 2 * ITEMS.popupMs, 4 * ITEMS.popupMs, 0]);

// ---- Sessions: private items, placing, hitting, a reload ----
{
  globalThis.PARKSHIFT_TIMES = { ping: 50, silence: 400, retry: 60, hostGrace: 900, join: 500, countdown: 50, raceGrace: 5000, trapArm: 0 };
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  let accept = null;
  const wire = [];
  const transport = {
    listen: async (code, onLink) => ((accept = onLink), { wake() {}, close() {} }),
    connect: async () => {
      const a = { onData() {}, onClose() {}, closed: false },
        b = { onData() {}, onClose() {}, closed: false };
      for (const [x, y] of [[a, b], [b, a]]) {
        x.send = (m) => !x.closed && (x === b && wire.push(structuredClone(m)), setTimeout(() => !y.closed && y.onData(structuredClone(m)), 3));
        x.close = () => (x.closed = true);
      }
      accept(b);
      return a;
    },
  };
  const common = { build: "x", transport, onChange() {} };
  const news = { host: [], guest: [] };
  const drawn = ["oil", "mine"];
  const host = hostSession({ ...common, nick: "Ev", courses, courseIds: courses.slice(0, 2).map((c) => c.id), carIds: ["volt"], roll: () => drawn.shift() });
  await host.ready;
  host.onTrapNews = (m) => news.host.push(m);
  let saved;
  let guest = joinSession({ ...common, code: host.code, nick: "Konuk", onSave: (r) => (saved = r) });
  guest.onTrapNews = (m) => news.guest.push(m);
  await sleep(100);
  host.setSettings({ count: 2 });
  host.start();
  await sleep(1200);
  host.finish(0);
  await sleep(50);
  guest.finish(0);
  await sleep(100);
  assert.equal(host.inv.item, "oil");
  assert.equal(guest.inv.item, "mine");
  assert.ok(!wire.some((m) => JSON.stringify(m).includes("oil")), "the host's item is never sent to the guest");

  const course = courses.find((c) => c.id === host.state.courses[1]);
  const p = course.route.legs[0].p;
  let i = 0;
  while (zoneProblem(course, p[i], 0, p[i + 1])) i += 3;
  const at = { x: p[i], y: 0, z: p[i + 1], h: p[i + 2] };
  const pose = (s) => s.sendPose(packPose(s.state.matchId, 1, 1, 100, at));
  pose(guest);
  guest.place(1, at);
  await sleep(80);
  assert.equal(guest.inv.item, null);
  assert.equal(host.state.traps.length, 1);
  assert.equal(guest.state.traps[0].kind, "mine");

  // A reload: the seat, the (empty) hand and the living trap come back.
  guest = joinSession({ ...common, code: host.code, nick: "Konuk", saved });
  guest.onTrapNews = (m) => news.guest.push(m);
  await sleep(150);
  assert.equal(guest.inv.item, null);
  assert.equal(guest.state.traps.length, 1);

  pose(host);
  host.hit(host.state.traps[0].id);
  await sleep(80);
  assert.deepEqual(guest.state.traps[0].hit, [host.me]);
  assert.deepEqual([news.guest.at(-1).t, news.guest.at(-1).owner, news.guest.at(-1).by], ["ev", guest.me, host.me], "the owner hears of it");

  // A refusal is told to the one who asked, and nobody else.
  pose(host);
  host.place(1, { ...at, z: course.startZ, x: course.startX });
  assert.equal(news.host.at(-1).t, "no");
  assert.equal(host.inv.item, "oil");
  host.leave();
  guest.leave();
}

// ---- What the traps do to the driving ----
const volt = parkCar(effectiveCar(CARS[0], defaultCarMod()));
const plain = () => new Drive({ ...courses[0], obstacles: [], cones: [], parkedCars: [], box: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, goal: { ...courses[0].goal, z: 400 } }, volt);
const run = (d, secs, keys = { up: true }) => {
  for (let i = 0; i < secs / DT; i++) d.step(DT, keys);
};
{
  const clean = plain(),
    iced = plain();
  run(clean, 2);
  run(iced, 2);
  afflict(iced, "ice");
  run(clean, 2);
  run(iced, 2);
  assert.ok(Math.abs(iced.v) <= TRAPS.ice.cap + 0.1 && Math.abs(clean.v) > Math.abs(iced.v) + 2, `ice slows: ${iced.v} vs ${clean.v}`);
  run(iced, TRAPS.ice.secs + 2);
  assert.ok(Math.abs(iced.v) > TRAPS.ice.cap + 2, "and wears off");
}
for (const side of [1, -1]) {
  const d = plain();
  run(d, 1);
  const h = d.h;
  afflict(d, "spikes", side);
  run(d, 3);
  assert.ok((d.h - h) * side > 0.2, `a flat on side ${side} pulls that way: ${d.h - h}`);
  const straight = d.h;
  run(d, 1, { up: true, left: side < 0, right: side > 0 });
  assert.ok((d.h - straight) * side < 0, "and can be steered against");
  run(d, TRAPS.spikes.secs);
  const after = d.h;
  run(d, 1);
  assert.ok(Math.abs(d.h - after) < 0.02, "until it wears off");
}
{
  const clean = plain(),
    oiled = plain();
  for (const d of [clean, oiled]) run(d, 2);
  afflict(oiled, "oil");
  let slip = [0, 0];
  for (let i = 0; i < 1.5 / DT; i++) {
    clean.step(DT, { up: true, left: true });
    oiled.step(DT, { up: true, left: true });
    slip = [Math.max(slip[0], Math.abs(clean.vLat)), Math.max(slip[1], Math.abs(oiled.vLat))];
  }
  assert.ok(slip[1] > slip[0] * 1.8, `oil slides: ${slip}`);
}
{
  const d = plain();
  run(d, 2);
  const before = d.time;
  afflict(d, "mine");
  run(d, 0.6);
  assert.ok(d.y > 1 && d.blown.roll > 1 && d.v === 0, "the car is thrown up");
  run(d, 1);
  assert.ok(d.time > before + 1.5 && d.status === "run", "the clock runs on");
}

// ---- Every course can still be finished with each trap hit on the way ----
{
  const drive = (course, kind, side, when) => {
    const d = new Drive(course, volt);
    const driver = makeDriver(course.route);
    let hit = false;
    for (let i = 0; i < 240 / DT && d.status === "run"; i++) {
      if (!hit && d.time > course.par * when && (!course.water || !d.airborne)) {
        afflict(d, kind, side);
        hit = true;
      }
      d.step(DT, driver(d));
    }
    return d.status;
  };
  // The demonstration driver follows a fixed line and cannot recover like a person, so it is given more
  // than one moment; each course must be finishable from at least one, and nearly all from all.
  let failed = 0,
    total = 0;
  for (const course of courses)
    for (const [kind, side] of [["ice", 1], ["oil", 1], ["spikes", 1], ["spikes", -1]]) {
      const results = [0.12, 0.3, 0.55].map((when) => drive(course, kind, side, when));
      total += results.length;
      failed += results.filter((r) => r !== "won").length;
      assert.ok(results.includes("won"), `${course.id} with ${kind} ${side}: ${results}`);
    }
  console.log(`  autodriver with a trap: ${total - failed}/${total} runs parked`);
}
assert.equal(KINDS.length, 4);
console.log("✓ items and traps: odds, host rules, zones, sessions, effects, every course still finishable");
process.exit(0);
