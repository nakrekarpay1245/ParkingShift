// Friends' ghosts without a browser: wire formats, the host's relay, interpolation, replay, and whole
// host/client sessions over an in-memory transport.
import assert from "node:assert/strict";
import { GHOST, validPose, packPose, packRun, unpackRun, runChunks, Assembler, GhostRelay, LiveTrack, GhostBook, replayAt } from "../src/online/ghost.js";
import { Room, PROTO } from "../src/online/match.js";
import { hostSession, joinSession } from "../src/online/session.js";

assert.ok(PROTO >= 2, "the protocol changed, so the version did");

// ---- Live pose ----
const car = { x: 12.344, y: 0, z: -7.891, h: Math.PI * 5 }; // an unwrapped heading
const pose = packPose(3, 1, 42, 1234.6, car);
assert.deepEqual(pose.slice(0, 7), [3, 1, 42, 1235, 1234, 0, -789]);
assert.ok(validPose(pose) && Math.abs(pose[7]) <= 3142);
assert.ok(JSON.stringify({ t: "g", p: pose }).length < 70, "a pose is small");
for (const bad of [null, {}, "x", [], pose.slice(1), [...pose, 1], pose.with(4, 1.5), pose.with(4, 1e9), pose.with(1, 33), pose.with(0, "3"), pose.with(5, NaN), pose.with(7, Infinity)])
  assert.ok(!validPose(bad), `rejected: ${JSON.stringify(bad)}`);
assert.ok(validPose(packPose(1, 0, 1, NaN, { x: NaN, y: Infinity, z: -1e12, h: NaN })), "our own broken numbers never leave as such");

// ---- Recorded run ----
const samples = Array.from({ length: 1500 }, (_, i) => [i * 0.16, Math.sin(i / 20) * 40, 0, -i * 0.05, i / 30]);
const flat = packRun(samples, [1500 * 0.16, 1, 0, 2, 0.5]);
const back = unpackRun(flat);
assert.equal(back.length, 1501);
for (const i of [0, 700, 1499]) {
  assert.ok(Math.abs(back[i][1] - samples[i][1]) < 0.006 && Math.abs(back[i][3] - samples[i][3]) < 0.006);
  assert.ok(Math.abs(Math.sin(back[i][4]) - Math.sin(samples[i][4])) < 0.002);
}
const chunks = runChunks(1, 0, flat);
assert.equal(chunks.length, 8);
assert.ok(chunks.every((c) => JSON.stringify({ ...c, id: 8 }).length < 16300), "every piece fits PeerJS's JSON limit");
const worst = runChunks(1, 32, Array(GHOST.maxSamples * 5).fill(-200000));
assert.ok(worst.every((c) => JSON.stringify({ ...c, id: 1e6 }).length < 16300), "even the worst case");
for (const bad of [null, [], [1, 2, 3], [0, 0, 0, 0, 1.5], [0, 1e9, 0, 0, 0], [-1, 0, 0, 0, 0], [5, 0, 0, 0, 0, -1, 0, 0, 0, 0], "12345", Array((GHOST.maxSamples + 1) * 5).fill(0)])
  assert.equal(unpackRun(bad), null);
{
  const a = new Assembler();
  let out = null;
  for (const c of chunks) out = a.add(1, c);
  assert.deepEqual(out, flat);
  assert.equal(a.add(1, chunks[1]), null, "a middle piece alone is nothing");
  a.add(1, chunks[0]);
  assert.equal(a.add(1, chunks[2]), null, "a skipped piece is noticed");
  for (const bad of [null, {}, { ...chunks[0], n: 999 }, { ...chunks[0], i: -1 }, { ...chunks[0], d: ["a"] }, { ...chunks[0], d: Array(5000).fill(0) }, { ...chunks[0], k: 99 }])
    assert.equal(a.add(2, bad), null);
}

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

// ---- Replay ----
{
  const run = [[0, 0, 0, 0, 3.1], [10, 10, 0, 0, -3.1]];
  assert.equal(replayAt(run, 5).x, 5);
  assert.ok(Math.abs(Math.cos(replayAt(run, 5).h) + 1) < 1e-6, "turns the short way round");
  assert.equal(replayAt(run, 10.5).alpha, 1);
  assert.ok(replayAt(run, 11.6).alpha < 1);
  assert.equal(replayAt(run, 30), null, "it does not sit on the goal for ever");
}

// ---- Who is shown ----
{
  const book = new GhostBook();
  book.sync(1);
  const players = [
    { id: 1, nick: "Ben", on: true, left: false, done: [], cars: ["volt", "volt"] },
    { id: 2, nick: "Ece", on: true, left: false, done: [], cars: ["van", "volt"] },
  ];
  const see = (time, now, attempt = 1, k = 0) => book.ghosts({ players, me: 1, k, attempt, time, now });
  assert.deepEqual(see(0, 1000), [], "nothing heard yet");
  book.poses([[2, 1, 0, 7, 0, 100, 0, 0, 0]], 1000, 1);
  assert.deepEqual([see(1, 1010)[0].source, see(1, 1010)[0].carId], ["live", "van"]);
  book.poses([[1, 1, 0, 7, 0, 100, 0, 0, 0], [3, 2, 0, 7, 0, 100, 0, 0, 0], ["x"], null, [2, 1, 0, 7, 1e99, 0, 0, 0, 0]], 1020, 1);
  assert.equal(book.live.size, 1, "my own, another match's and broken poses are dropped");
  // She parks while I am under way: no jump to a replay in the middle of my attempt.
  players[1].done = [8000];
  const recording = packRun([[0, 0, 0, 0, 0], [8, 8, 0, 0, 0]]);
  for (const c of runChunks(1, 0, recording)) book.run({ ...c, id: 2 }, 1);
  assert.equal(see(2, 1100)[0].source, "live");
  // My retry: now it is a race against her recording, from my own start.
  assert.deepEqual([see(0, 1200, 2)[0].source, see(0, 1200, 2)[0].x], ["replay", 0]);
  assert.equal(see(4, 5200, 2)[0].x, 4);
  assert.equal(see(1, 5300, 3)[0].x, 1, "and again on the next one");
  players[1].left = true;
  assert.deepEqual(see(1, 5400, 3), [], "a leaver is gone");
  book.sync(2);
  assert.equal(book.runs.size + book.live.size, 0, "a rematch forgets everything");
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

  const recording = packRun([[0, 0, 0, 0, 0], [2, 2, 0, 0, 0]]);
  const sendRun = (id, k) => runChunks(room.matchId, k, recording).forEach((c) => relay.receive(id, c, room));
  sendRun(ids[0], 0);
  assert.equal(relay.runs.size, 0, "no recording of a course that is not parked");
  assert.ok(room.done(ids[0], 0, clock));
  sendRun(ids[0], 0);
  sendRun(ids[0], 0);
  assert.equal(relay.runs.size, 1);
  assert.equal(got.get(ids[0]).filter((m) => m.t === "run-ok").length, 2, "confirmed, also when repeated");
  relay.flush(room);
  assert.equal(got.get(ids[1]).filter((m) => m.t === "run" && m.id === ids[0]).length, 1, "passed on once");
  // A player who comes back gets what was recorded meanwhile.
  relay.remove(ids[2]);
  got.get(ids[2]).length = 0;
  relay.add(ids[2], { send: (m) => got.get(ids[2]).push(m) });
  relay.welcome(ids[2], room);
  relay.flush(room);
  assert.equal(got.get(ids[2]).filter((m) => m.t === "run").length, 1);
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
  assert.equal(relay.runs.size, 0, "a rematch starts empty");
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
const see = (s, k = 0, time = 0, attempt = 1) => s.ghosts.ghosts({ players: s.state.players, me: s.me, k, attempt, time, now: Date.now() });
const send = (s, x, k = 0) => s.sendPose(packPose(m, k, 1, s.now() - s.state.startAt, { x, y: 0, z: 0, h: 0 }));
for (const s of [host, one, two]) send(s, s.me);
await sleep(30);
for (const s of [host, one, two]) send(s, s.me);
await sleep(150);
for (const s of [host, one, two]) assert.deepEqual(see(s).map((g) => g.id).sort(), [1, 2, 3].filter((id) => id !== s.me), `${s.me} sees both others`);

// Bir parks offline: the finish and the recording both arrive after the reconnect.
cut.add(links[0].a).add("all"); // and no way back in for now
await sleep(450);
assert.equal(one.status, "reconnecting");
one.finish(0);
one.sendRun(0, packRun([[0, 0, 0, 0, 0], [1, 5, 0, 0, 0]]));
assert.ok(saved.runs[0], "kept until the host confirms it, even across a reload");
cut.delete("all");
await sleep(400);
assert.equal(one.status, "ok");
await sleep(300);
assert.equal(host.state.players[1].done.length, 1);
assert.deepEqual(saved.runs, {}, "confirmed");
for (const s of [host, two]) assert.equal(see(s, 0, 0.5, 9).find((g) => g.id === one.me).source, "replay");

// The host's own run, and a player who reconnects later still gets both.
host.finish(0);
host.sendRun(0, packRun([[0, 0, 0, 0, 0], [1, 9, 0, 0, 0]]));
await sleep(300);
const twoLink = links[1].a;
cut.add(twoLink).add("all");
await sleep(450);
assert.equal(two.status, "reconnecting");
two.ghosts.reset(m); // as after a reload
cut.delete("all");
await sleep(400);
assert.equal(two.status, "ok");
await sleep(300);
assert.deepEqual(see(two, 0, 0.5, 10).map((g) => [g.id, g.source]), [[1, "replay"], [2, "replay"]]);

host.leave();
one.leave();
two.leave();
console.log("✓ ghosts: validation, chunked runs, relay limits, interpolation, replay, reconnect and rematch");
process.exit(0);
