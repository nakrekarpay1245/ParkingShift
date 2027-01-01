// The slot machine presents the host's roll and nothing else, and a skipped machine never makes a
// race time shorter: node tests/slot.mjs
import assert from "node:assert/strict";
import { SYMBOLS, REELS, FACES, SHOW, pickFaces, stopTimes, reelAt } from "../src/online/slot_logic.js";
import { ITEMS, KINDS, ODDS, clockCredit } from "../src/online/items.js";
import { Room, PROTO } from "../src/online/match.js";

let seed = 7;
const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// The odds are the host's, and unchanged.
assert.deepEqual(ODDS, { none: 0.5, ice: 0.18, oil: 0.17, spikes: 0.11, mine: 0.04 });

for (const reel of REELS) assert.deepEqual([...reel].sort(), [...SYMBOLS].sort(), "every reel carries every symbol once");
for (const kind of KINDS) assert.deepEqual(pickFaces(kind, rng), [kind, kind, kind], "a win is three of the item");

// A miss never shows three alike, and near misses come only as often as chance makes them.
const N = 60000,
  seen = new Map();
let pairs = 0;
for (let i = 0; i < N; i++) {
  const f = pickFaces(null, rng);
  assert.ok(new Set(f).size > 1, `a miss that looks like a win: ${f}`);
  if (f[0] === f[1]) pairs++;
  for (const [n, s] of f.entries()) seen.set(n + s, (seen.get(n + s) || 0) + 1);
}
// Of the 210 possible misses, 30 start with the same two symbols.
assert.ok(Math.abs(pairs / N - 30 / 210) < 0.006, `first two alike: ${pairs / N}`);
for (const [key, count] of seen) assert.ok(Math.abs(count / N - 1 / FACES) < 0.008, `${key}: ${count / N}`);
assert.equal(seen.size, 3 * FACES);

// Every reel comes to rest on the face it was given, without turning back on the way there.
for (let n = 0; n < 3; n++)
  for (const face of SYMBOLS)
    for (const stop of [0.35, ...SHOW.stops, 1.44]) {
      let last = -Infinity;
      for (let t = 0; t <= stop; t += 1 / 240) {
        const at = reelAt(n, face, t, stop);
        assert.ok(at >= last - 1e-9, `reel ${n} turned back at ${t}`);
        last = at;
      }
      const rest = reelAt(n, face, stop + 3, stop);
      assert.ok(Math.abs(rest - Math.round(rest)) < 1e-6);
      assert.equal(REELS[n][Math.round(rest) % FACES], face);
    }

// The whole show fits the pause the clock leaves out, the slowest case included.
const slowest = stopTimes(["ice", "ice", "oil"])[2] + SHOW.result + SHOW.fly + SHOW.flight;
assert.ok(slowest <= ITEMS.popupMs / 1000 - SHOW.leave, `the item lands at ${slowest}s`);

// A skipped machine: the part of the pause not used goes back on that player's time.
let now = 1000;
const room = new Room({ code: "ABCDE", build: "b", courseIds: ["a", "b", "c"], carIds: ["v"], now: () => now, rng });
const [a, b] = ["aaaaaaaa", "bbbbbbbb"].map((token) => room.join({ token, nick: token, build: "b", proto: PROTO }).player.id);
room.setSettings({ count: 3 });
room.start();
const at = (ms) => ((now = room.startAt + ms), now);
assert.ok(room.done(a, 0, at(10000)));
assert.ok(room.done(b, 0, at(10000)));
// Both really drive 10 s more; b skips 1800 ms of the pause, so b is on the road again that much sooner.
assert.ok(room.done(a, 1, at(20000 + ITEMS.popupMs), room.matchId, 0));
assert.ok(room.done(b, 1, at(20000 + ITEMS.popupMs - 1800), room.matchId, 1800));
const p = (id) => room.player(id);
assert.equal(p(a).done[1], p(b).done[1], "skipping is worth nothing on the clock");
assert.equal(p(b).unused, 1800);
assert.equal(p(a).done[1] - clockCredit(2, 3), 20000 + ITEMS.popupMs - 2 * ITEMS.popupMs);
// A silly number cannot take time off, nor add more than one pause.
assert.ok(room.done(a, 2, at(40000), room.matchId, -99999));
assert.equal(p(a).done[2], 40000);
assert.ok(room.done(b, 2, at(40000), room.matchId, 1e9));
assert.equal(p(b).done[2], 40000 + ITEMS.popupMs);

console.log("✓ slot machine: wins and misses, natural near misses, reels land true, skips do not buy time");
