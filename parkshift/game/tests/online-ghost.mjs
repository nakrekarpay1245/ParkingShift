// Friends' ghosts without a browser: the wire format, the host's relay, interpolation, who is shown, and
// whole host/client sessions over an in-memory transport.
import assert from "node:assert/strict";
import * as ghost from "../src/online/ghost.js";
import { GHOST, validPose, packPose, GhostRelay, LiveTrack, GhostBook } from "../src/online/ghost.js";
import { Room, PROTO } from "../src/online/match.js";
import { hostSession, joinSession } from "../src/online/session.js";

assert.ok(PROTO >= 3, "the protocol changed, so the version did");
for (const gone of ["packRun", "unpackRun", "runChunks", "Assembler", "replayAt"]) assert.ok(!(gone in ghost), `no recorded runs any more: ${gone}`);
assert.equal(new Room({ code: "ABCDE", build: "x", courseIds: ["a"], carIds: ["volt"] }).join({ token: "an-old-client", build: "x", proto: 2 }).reason, "version", "an older client is turned away");

// ---- Live pose ----
const car = { x: 12.344, y: 0, z: -7.891, h: Math.PI * 5 }; // an unwrapped heading
const pose = packPose(3, 1, 42, 1234.6, car);
assert.deepEqual(pose.slice(0, 7), [3, 1, 42, 1235, 1234, 0, -789]);
assert.ok(validPose(pose) && Math.abs(pose[7]) <= 3142);
assert.ok(JSON.stringify({ t: "g", p: pose }).length < 70, "a pose is small");
for (const bad of [null, {}, "x", [], pose.slice(1), [...pose, 1], pose.with(4, 1.5), pose.with(4, 1e9), pose.with(1, 33), pose.with(0, "3"), pose.with(5, NaN), pose.with(7, Infinity)])
  assert.ok(!validPose(bad), `rejected: ${JSON.stringify(bad)}`);
assert.ok(validPose(packPose(1, 0, 1, NaN, { x: NaN, y: Infinity, z: -1e12, h: NaN })), "our own broken numbers never leave as such");

// ---- Live interpolation ----
{
  const t = new LiveTrack();
  const at = (ms, x, attempt = 1, k = 0) => [1, k, attempt, ms, x * 100, 0, 0, 0];
  // 8 Hz, 1 m per message, with up to 60 ms of jitter.
  for (let i = 0; i <= 16; i++) t.push(at(i * 125, i), 5000 + i * 125 + (i % 3) * 30);
  let last = -Infinity;
  for (let now = 7040; now < 7300; now += 16) {
    const p = t.sample(now);
    assert.ok(p.x >= last - 1e-9 && (last === -Infinity || p.x - last < 0.3), `smooth and forwards: ${last} -> ${p.x}`);
    assert.ok(p.x > 12 && p.x < 16, `a little behind the newest (16): ${p.x}`);
    last = p.x;
  }
  assert.equal(t.sample(7600).x, 16, "a gap holds the last pose");
  assert.ok(t.sample(7000 + GHOST.fadeAfter + 600).alpha < 1, "then fades");
  assert.equal(t.sample(7000 + GHOST.goneAfter + 200), null, "then goes");
  t.push(at(9000, 30), 14000);
  assert.equal(t.sample(14010).x, 30, "after a gap it appears where it is, without gliding");
  t.push(at(9100, 0, 2), 14100);
  assert.equal(t.sample(14110).x, 0, "a retry restarts at once");
  t.push(at(9000, 5, 2), 14120);
  assert.equal(t.sample(14130).x, 0, "an older pose is ignored");
  // A gap while moving: it waits, then catches up without a jump.
  const c = new LiveTrack();
  for (let i = 0; i <= 8; i++) c.push(at(i * 125, i), 1000 + i * 125);
  let prev = c.sample(2000).x;
  for (let now = 2016; now < 3500; now += 16) {
    if (now === 2800) for (let i = 9; i <= 20; i++) c.push(at(i * 125, i), now); // all at once
    const x = c.sample(now).x;
    assert.ok(x - prev < 0.6 && x - prev > -0.6, `no jump at ${now}: ${prev} -> ${x}`);
    prev = x;
  }
  // A burst after a stall must not run time backwards.
  const b = new LiveTrack();
  b.push(at(0, 0), 100);
  for (let i = 1; i <= 8; i++) b.push(at(i * 125, i), 1100 + i);
  assert.ok(b.sample(1120).x >= 0 && b.sample(1500).x <= 8);
}

// ---- Who is shown: only a friend on my own course number, where they are now ----
{
  const book = new GhostBook();
  book.sync(1);
  const players = [
    { id: 1, nick: "Ben", on: true, left: false, done: [], cars: ["volt", "volt", "volt"] },
    { id: 2, nick: "Ece", on: true, left: false, done: [], cars: ["van", "kart", "volt"] },
  ];
  const see = (k, now) => book.ghosts({ players, me: 1, k, now });
  const hear = (k, x, ms, now, attempt = 7) => book.poses([[2, 1, k, attempt, ms, x * 100, 0, 0, 0]], now, 1);
  assert.deepEqual(see(0, 1000), [], "nothing heard yet");
  hear(0, 1, 0, 1000);
  assert.deepEqual([see(0, 1010)[0].carId, see(0, 1010)[0].x], ["van", 1]);
  assert.deepEqual(see(1, 1010), [], "I am a course ahead: nothing");
  book.poses([[1, 1, 0, 7, 0, 100, 0, 0, 0], [3, 2, 0, 7, 0, 100, 0, 0, 0], ["x"], null, [2, 1, 0, 7, 1e99, 0, 0, 0, 0]], 1020, 1);
  assert.equal(book.live.size, 1, "my own, another match's and broken poses are dropped");
  // She parks: gone at once, before any pose from her next course has arrived.
  players[1].done = [8000];
  assert.deepEqual(see(0, 1030), [], "she moved on");
  assert.deepEqual(see(1, 1030), [], "I catch up: nothing to draw until she is heard on this course");
  hear(1, 4, 9000, 1100);
  assert.deepEqual([see(1, 1110)[0].carId, see(1, 1110)[0].x], ["kart", 4], "there she is, without gliding from the old course");
  // Her own pose says she is elsewhere although the host's count has not caught up: hidden too.
  players[1].done = [];
  assert.deepEqual(see(0, 1120), []);
  players[1].done = [8000];
  // Her retry restarts her at once.
  hear(1, 0, 9100, 1200, 8);
  assert.equal(see(1, 1210)[0].x, 0);
  players[1].on = false;
  assert.deepEqual(see(1, 1220), [], "disconnected");
  players[1].on = true;
  assert.equal(see(1, 1230).length, 1, "and back");
  assert.deepEqual(see(1, 1200 + GHOST.goneAfter), [], "silent for too long");
  players[1].left = true;
  assert.deepEqual(see(1, 1240), [], "a leaver is gone");
  book.sync(2);
  assert.equal(book.live.size, 0, "a rematch forgets everything");
}

// ---- The host's relay: who gets what, and what it refuses ----
{
  let clock = 100000;
  const room = new Room({ code: "ABCDE", build: "x", courseIds: ["a", "b"], carIds: ["volt"], now: () => clock, times: { countdown: 100, lobbyGrace: 1e4, raceGrace: 1e4 } });
  const ids = Array.from({ length: 8 }, (_, i) => room.join({ token: `token-${i}-xxxx`, nick: `P${i}`, build: "x", proto: PROTO }).player.id);
  room.count = 2;
  room.start();
  clock += 5000;
  const relay = new GhostRelay(() => clock),
    got = new Map(ids.map((id) => [id, []]));
  relay.sync(room);
  for (const id of ids) relay.add(id, { send: (m) => got.get(id).push(m) });
  const g = (k, x = 0) => ({ t: "g", p: [room.matchId, k, 1, 10, x, 0, 0, 0] });
  ids.forEach((id, i) => relay.receive(id, g(i < 6 ? 0 : 1), room));
  ids.forEach((id, i) => relay.receive(id, g(i < 6 ? 0 : 1, 5), room));
  relay.flush(room);
  const from = (id) => new Set(got.get(id).flatMap((m) => m.l.map((e) => e[0])));
  assert.equal(got.get(ids[0]).length, 1, "one bundle per flush");
  assert.equal(from(ids[0]).size, 5, "the others on my course");
  assert.deepEqual([...from(ids[6])], [ids[7]]);
  for (const list of got.values()) list.length = 0;
  for (let i = 0; i < 500; i++) relay.receive(ids[0], g(0), room);
  relay.flush(room);
  assert.ok(got.get(ids[1])[0].l.length <= 30, "a flood is cut short");
  for (const list of got.values()) list.length = 0;
  for (const bad of [{ t: "g" }, { t: "g", p: "x" }, g(7), { t: "g", p: g(0).p.with(0, 99) }]) relay.receive(ids[1], bad, room);
  relay.flush(room);
  assert.equal([...got.values()].flat().length, 0, "bad poses go nowhere");

  // Nothing but live poses is passed on, and whoever moves to another course stops receiving these.
  for (const msg of [{ t: "run", m: room.matchId, k: 0, i: 0, n: 1, d: [0, 0, 0, 0, 0] }, { t: "x" }]) relay.receive(ids[0], msg, room);
  relay.flush(room);
  assert.equal([...got.values()].flat().length, 0, "no recordings any more");
  relay.receive(ids[1], g(1), room);
  relay.receive(ids[0], g(0), room);
  relay.flush(room);
  assert.ok(!got.get(ids[1]).some((m) => m.l.some((e) => e[0] === ids[0])), "moved on: no more of the old course");
  relay.receive(ids[1], g(0), room);
  for (const list of got.values()) list.length = 0;
  // A congested link gets no poses until it drains.
  relay.add(ids[3], { send: (m) => got.get(ids[3]).push(m), buffered: 1e6 });
  relay.receive(ids[3], g(0), room);
  got.get(ids[3]).length = 0;
  relay.receive(ids[4], g(0), room);
  relay.flush(room);
  assert.equal(got.get(ids[3]).length, 0);
  room.endRace();
  room.toLobby();
  relay.sync(room);
  room.start();
  relay.sync(room);
  assert.ok([...relay.links.values()].every((l) => l.course === -1 && !l.poses.length), "a rematch starts empty");
}

// ---- Through real sessions ----
globalThis.PARKSHIFT_TIMES = { ping: 50, silence: 250, retry: 60, hostGrace: 2000, join: 500, countdown: 100, raceGrace: 5000 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let accept = null;
const cut = new Set(), // client ends whose link is silently dead
  links = [];
const transport = {
  listen: async (code, onLink) => ((accept = onLink), { wake() {}, close: () => (accept = null) }),
  connect: async () => {
    if (cut.has("all")) throw Object.assign(new Error(), { type: "timeout" });
    const make = () => ({ onData: () => {}, onClose: () => {}, closed: false }),
      a = make(),
      b = make(),
      line = { a };
    for (const [x, y] of [[a, b], [b, a]]) {
      x.send = (m) => !cut.has(a) && !x.closed && setTimeout(() => !y.closed && !cut.has(a) && y.onData(structuredClone(m)), 3);
      x.close = () => setTimeout(() => (x.closed = true), 10);
    }
    links.push(line);
    accept(b);
    return a;
  },
};
const common = { build: "x", transport, onChange() {} };
const host = hostSession({ ...common, nick: "Ev", courseIds: ["a", "b"], carIds: ["volt"] });
await host.ready;
let saved;
const one = joinSession({ ...common, code: host.code, nick: "Bir", onSave: (r) => (saved = r) });
await sleep(100);
const two = joinSession({ ...common, code: host.code, nick: "İki" });
await sleep(150);
host.setSettings({ count: 2 });
assert.ok(host.start());
await sleep(1300);
const m = host.state.matchId;
// Everyone keeps saying where they are, like the game does; `on` is each player's course number.
const on = new Map([host, one, two].map((s) => [s, 0]));
const talk = setInterval(() => {
  for (const [s, k] of on) s.sendPose(packPose(m, k, 1, s.now() - s.state.startAt, { x: s.me, y: 0, z: 0, h: 0 }));
}, 40);
const see = (s) => s.ghosts.ghosts({ players: s.state.players, me: s.me, k: on.get(s), now: Date.now() }).map((g) => g.id).sort();
const views = () => [see(host), see(one), see(two)];
const park = async (s) => {
  s.finish(on.get(s));
  on.set(s, on.get(s) + 1);
  await sleep(200);
};
await sleep(200);
assert.deepEqual(views(), [[2, 3], [1, 3], [1, 2]], "all on the first course: everyone sees both others");

await park(one);
assert.deepEqual(views(), [[3], [], [1]], "Bir moved on: gone for the others, and they for Bir");
await park(host);
assert.deepEqual(views(), [[2], [1], []], "the host catches up");

// Bir drops: gone. Back again: seen again, on the same course.
cut.add(links[0].a).add("all");
await sleep(450);
assert.equal(one.status, "reconnecting");
assert.deepEqual(see(host), []);
cut.delete("all");
await sleep(500);
assert.equal(one.status, "ok");
assert.deepEqual([see(host), see(one)], [[2], [1]]);

// İki parks while offline: the finish arrives after the reconnect, and only then are they together.
cut.add(links[1].a).add("all");
await sleep(450);
assert.equal(two.status, "reconnecting");
two.finish(0);
on.set(two, 1);
assert.deepEqual([see(host), see(one)], [[2], [1]]);
cut.delete("all");
await sleep(600);
assert.equal(host.state.players[2].done.length, 1);
assert.deepEqual(views(), [[2, 3], [1, 3], [1, 2]], "all on the second course");

clearInterval(talk);
host.leave();
one.leave();
two.leave();
console.log("✓ ghosts: validation, relay limits, interpolation, same course only, reconnect and rematch");
process.exit(0);
