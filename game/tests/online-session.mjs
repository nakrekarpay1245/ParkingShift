// Host and client sessions over an in-memory transport: join, finish, silent drop, reconnect, goodbye.
import assert from "node:assert/strict";
import { hostSession, joinSession } from "../src/online/session.js";

globalThis.PARKSHIFT_TIMES = { ping: 50, silence: 250, retry: 60, hostGrace: 700, join: 500, countdown: 100, raceGrace: 5000 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let accept = null,
  cut = false;
const ends = [];
function pair() {
  const make = () => ({ onData: () => {}, onClose: () => {}, closed: false });
  const a = make(), b = make();
  for (const [x, y] of [[a, b], [b, a]]) {
    x.send = (m) => !cut && !x.closed && setTimeout(() => !y.closed && !cut && y.onData(structuredClone(m)), 3);
    x.close = () => setTimeout(() => (x.closed = true), 10);
  }
  ends.push(a, b);
  return [a, b];
}
const transport = {
  listen: async (code, onLink) => ((accept = onLink), { wake() {}, close: () => (accept = null) }),
  connect: async () => {
    if (cut || !accept) throw Object.assign(new Error(), { type: accept ? "timeout" : "not-found" });
    const [a, b] = pair();
    accept(b);
    return a;
  },
};
const common = { build: "x", transport, onChange() {} };
const host = hostSession({ ...common, nick: "Ev", courseIds: ["a", "b", "c"], carIds: ["volt"] });
await host.ready;
let saved;
const guest = joinSession({ ...common, code: host.code, nick: "Konuk", onSave: (r) => (saved = r) });
await sleep(150);
assert.equal(guest.status, "ok");
assert.equal(host.state.players.length, 2);
host.setSettings({ count: 2 });
assert.ok(host.start());
await sleep(1300);
assert.equal(guest.state.phase, "race");
assert.ok(Math.abs(guest.now() - host.now()) < 30, "clocks agree");

cut = true; // both directions go silent without a close event
await sleep(450);
assert.equal(guest.status, "reconnecting");
assert.equal(host.state.players[1].on, false);
guest.finish(0); // parked while offline
assert.equal(guest.parked(), 1);
const parkedAt = guest.now() - guest.state.startAt;
await sleep(150);
cut = false;
await sleep(300);
assert.equal(guest.status, "ok");
assert.equal(host.state.players[1].on, true);
assert.equal(host.state.players[1].done.length, 1, "the offline finish arrives");
assert.ok(Math.abs(host.state.players[1].done[0] - parkedAt) < 60, "with the time it was made");

// A reloaded page takes its own seat back.
const again = joinSession({ ...common, code: host.code, nick: "Konuk", saved });
await sleep(200);
assert.equal(again.me, guest.me);
assert.equal(guest.reason, "replaced");
assert.equal(host.state.players.length, 2);

// A skipped slot machine: the unused pause travels with the next finish.
await sleep(1100);
const before = again.now() - again.state.startAt;
again.finish(1, 700);
await sleep(150);
assert.equal(again.skipped(), 700);
assert.equal(host.skipped(), 0);
assert.ok(Math.abs(host.state.players[1].done[1] - before - 700) < 80, "the host adds what was skipped");

host.leave();
await sleep(100);
assert.equal(again.reason, "host-left");

const lost = joinSession({ ...common, code: "ABCDE", nick: "x" });
await sleep(50);
assert.equal(lost.reason, "not-found");

const h2 = hostSession({ ...common, nick: "Ev", courseIds: ["a"], carIds: ["volt"] });
await h2.ready;
const g2 = joinSession({ ...common, code: h2.code, nick: "K" });
await sleep(150);
cut = true; // the host vanishes without a goodbye
await sleep(1500);
assert.equal(g2.status, "closed");
assert.equal(g2.reason, "lost");
h2.leave();
console.log("✓ relay sessions: join, clock, silent drop, offline finish, reload, host gone");
process.exit(0);
