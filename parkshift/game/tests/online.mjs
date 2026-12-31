// Parking relay rules (no network): joining, drawing, finishing, drops and standings.
import assert from "node:assert/strict";
import { Room, readState, standings, readCode, makeCode, cleanNick, PROTO, TIMES } from "../src/online/match.js";
import { CARS, courses } from "../src/course.js";
import { autoRun } from "../src/autodrive.js";

let t = 1_000_000;
const room = () => new Room({ code: "ABCDE", build: "b1", courseIds: courses.map((c) => c.id), carIds: CARS.map((c) => c.id), now: () => t });
const hello = (n, more = {}) => ({ token: `token-000${n}`, nick: `P${n}`, build: "b1", proto: PROTO, ...more });

for (let i = 0; i < 200; i++) assert.equal(readCode(makeCode().toLowerCase()).length, 5);
assert.equal(readCode("ab cde"), "ABCDE");
for (const bad of ["", "ABCD", "ABCDEF", "ABCD0", "ABCDI", "abcdı"]) assert.equal(readCode(bad), "", bad);
assert.equal(cleanNick("  Işık\u0000  Ağa  "), "Işık Ağa");
assert.equal(cleanNick(""), "Oyuncu");
assert.equal([...cleanNick("x".repeat(40))].length, 12);

// Lobby: version, full room, duplicate names, minimum players.
let r = room();
assert.ok(r.join(hello(1)).ok);
assert.equal(r.start(), false, "one player cannot start");
assert.equal(r.join(hello(2, { build: "b2" })).reason, "version");
assert.equal(r.join(hello(2, { proto: PROTO + 1 })).reason, "version");
assert.equal(r.join(hello(2, { nick: "p1" })).player.nick, "p1 2");
for (let n = 3; n <= 8; n++) assert.ok(r.join(hello(n)).ok);
assert.equal(r.join(hello(9)).reason, "full");
assert.equal(r.join(hello(3)).again, true, "a known player gets their seat back in a full room");
r.leave(8);
assert.ok(r.join(hello(9)).ok);
r.drop(2);
t += TIMES.lobbyGrace + 1;
r.tick();
assert.equal(r.players.some((p) => p.id === 2), false, "lobby seat freed after grace");

// A friend who drops just as the host presses start keeps the seat.
r = room();
for (let n = 1; n <= 3; n++) r.join(hello(n));
r.drop(3);
t += 20000;
assert.ok(r.start());
assert.equal(r.players.length, 3);
t += TIMES.raceGrace - 1;
r.tick();
assert.equal(r.player(3).gone, false);
assert.ok(r.join(hello(3)).again);
// Snapshots from the host are typed before they reach the page.
const bad = readState({ phase: "<x>", count: "<img>", courses: ["<b>"], players: [{ id: "1", nick: "  a\u0000b  ", done: ["<i>"] }] });
assert.deepEqual([bad.phase, bad.count, bad.courses, bad.players[0].nick, bad.players[0].done], ["lobby", 0, ["b"], "a b", [0]]);

// Draw: campaign order, no repeats, same or own cars; ownership and unlocks play no part.
for (const rule of ["same", "diff"]) {
  r = room();
  for (let n = 1; n <= 4; n++) r.join(hello(n));
  r.setSettings({ count: 99, rule });
  assert.equal(r.count, courses.length);
  r.setSettings({ count: 12 });
  assert.ok(r.start());
  assert.equal(new Set(r.courses).size, 12);
  const order = r.courses.map((id) => courses.findIndex((c) => c.id === id));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  const [a, b] = r.players;
  assert.equal(a.cars.length, 12);
  if (rule === "same") for (const p of r.players) assert.deepEqual(p.cars, a.cars);
  else assert.notDeepEqual(a.cars, b.cars);
  assert.equal(r.join(hello(5)).reason, "running");
  assert.equal(r.setSettings({ count: 1 }), false);
}

// Race: order of finishing, repeats and skips, reconnecting, leaving, grace, rematch.
r = room();
for (let n = 1; n <= 4; n++) r.join(hello(n));
r.setSettings({ count: 2 });
r.start();
assert.equal(r.done(1, 0, t), false, "not during the countdown");
t = r.startAt + 10000;
assert.equal(r.done(1, 1, t), false, "no skipping");
assert.ok(r.done(2, 0, t - 2000));
assert.ok(r.done(1, 0, t));
assert.equal(r.done(1, 0, t), false, "no double count");
assert.equal(r.done(3, 0, t, r.matchId - 1), false, "stale match");
assert.deepEqual(standings(r.players, 2).map((p) => p.id), [2, 1, 3, 4]);
t += 5000;
assert.ok(r.done(1, 1, t));
assert.equal(r.player(1).done[1], 15000);
r.drop(2);
t += 3000;
assert.ok(r.join(hello(2)).again, "reconnect");
assert.ok(r.done(2, 1, t - 4000), "a finish made while offline keeps its own time");
assert.equal(r.player(2).done[1], 14000);
assert.equal(standings(r.players, 2)[0].id, 2);
r.leave(3);
assert.equal(r.phase, "race", "still waiting for player 4");
r.drop(4);
t += TIMES.raceGrace - 1;
r.tick();
assert.equal(r.phase, "race");
t += 2;
r.tick();
assert.equal(r.phase, "results");
assert.deepEqual(standings(r.players, 2).map((p) => p.id), [2, 1, 4, 3]);
assert.ok(r.toLobby());
assert.deepEqual(r.players.map((p) => p.id), [1, 2]);
assert.ok(r.start());
assert.equal(r.matchId, 2);
assert.ok(r.endRace());
assert.equal(r.phase, "results");
console.log("✓ relay rules: codes, lobby, draw, finishing, drops and rematch");

// A random car must never strand anyone: every car parks every course.
for (const c of courses) for (const car of CARS) assert.ok(autoRun(c, car, c.route).won, `${c.id} cannot be finished with ${car.id}`);
console.log(`✓ all ${CARS.length} cars finish all ${courses.length} courses (any relay draw is playable)`);
