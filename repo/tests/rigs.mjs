// Synthetic test rigs: one small course per engine mechanic. They are not game content.
import { buildLevel } from "../src/course.js";

const PI = Math.PI;
const def = (id, x = {}) => ({ id: "rig-" + id, name: id, diff: 1, box: [-20, 20, -44, 8], goal: [0, -28, 180], ...x });
const wall = (x, z, w, l) => ({ x, z, w, l, h: 1.5 });
const deck = (minX, maxX, minZ, maxZ, y, entranceSide = "south") => ({ minX, maxX, minZ, maxZ, y, rails: false, entranceSide });
const gate = { id: "g1", x1: -6, z1: -14, x2: 6, z2: -14 };
const button = (x = {}) => ({ id: "b1", x: 7, z: -6, r: 1.7, target: "g1", ...x });
const trailer = { length: 4.6, width: 2.05, wheelbase: 3.3, color: "#4e8fb0" };
const RIGS = {
  classic: { box: [-9, 9, -34, 8], goal: [0, -15, 180, 3.95, 7.25], cones: Array.from({ length: 14 }, (_, k) => ({ x: k % 2 ? 3.6 : -3.6, z: 2 - Math.floor(k / 2) * 3.5 })) },
  reverse: { reverse: true },
  plaza: { box: [-20, 20, -44, 8] },
  gate: { buttons: [button()], gates: [gate] },
  timed: { buttons: [button({ timer: 18 })], gates: [{ ...gate, timer: true }] },
  hold: { buttons: [button({ hold: 0.9 })], gates: [gate] },
  lift: { goal: [12, -12, 90], goalY: 3.2, elevators: [{ id: "e1", x: 0, z: -12, w: 6, l: 6.4, fromY: 0, toY: 3.2, rotateDeg: -90 }], decks: [deck(3.2, 19, -17, -7, 3.2, "west")] },
  "lift-down": { startY: 3.2, elevators: [{ id: "e1", x: 0, z: -12, w: 6, l: 6.4, fromY: 3.2, toY: 0 }] },
  traffic: { traffic: [{ id: "t1", model: "retro", color: "#888888", speed: 7, path: [{ x: -15, z: -12 }, { x: 15, z: -12 }] }] },
  ramp: { goal: [0, -24, 180, 4.2, 7.4], goalY: 2, ramps: [{ id: "r1", x: 0, z: -15.4, w: 6, l: 6.2, fromY: 0, toY: 2, dir: -1 }], decks: [deck(-7, 7, -31, -18.5, 2)] },
  gap: { startY: 1.6, goal: [0, -30, 180, 4.2, 7.6], goalY: 1.6, decks: [deck(-6, 6, -12, 6, 1.6), deck(-6, 6, -40, -15, 1.6)] },
  cargo: { cargo: { count: 15, minKeep: 10 } },
  "cargo-bumps": { cargo: { count: 15, minKeep: 10 }, bumps: [-8, -16, -24].map((z) => ({ x: 0, z, w: 14, l: 0.9, h: 0.18 })) },
  "cargo-pickup": { cargo: { count: 15, minKeep: 10, startsEmpty: true, pickup: { x: 6, z: -10, r: 2.2 } } },
  balloons: { balloons: { target: 3 } },
  "balloons-gate": { balloons: { target: 4, opensGate: "g1" }, gates: [{ id: "g1", x1: -18, z1: -24, x2: 18, z2: -24 }], goal: [0, -34, 180] },
  wash: { washZone: { x: 8, z: -10, w: 4.6, l: 6 } },
  charge: { chargeZone: { x: -8, z: -10, r: 2.2, hold: 1.6 } },
  conveyor: { conveyors: [{ x: 0, z: -10, w: 6, l: 6, fx: 2.5, fz: 0 }] },
  ferry: { water: { minZ: -22, maxZ: -10 }, ferries: [{ id: "f1", x1: -6, z1: -16, x2: 6, z2: -16, w: 6, l: 12, speed: 2 }] },
  turntable: { turntables: [{ x: 0, z: -10, r: 3, omega: 0.8 }] },
  barrels: { barrels: [{ x: 5, z: -8 }, { x: -5, z: -14 }] },
  photo: { photoZones: [{ x: 5, z: -8, r: 2 }, { x: -5, z: -14, r: 2 }] },
  ice: { ice: true },
  storm: { weather: "night_rain", timeLimit: 85, coinPickups: [{ x: 6, z: -6 }, { x: -6, z: -6 }, { x: 0, z: -20 }], sweepers: [{ x: -8, z: -30, len: 5, speed: 1 }, { x: 8, z: -30, len: 5, speed: 1 }], boostPads: [{ x: 0, z: -34 }], balloons: { target: 3 }, washZone: { x: 12, z: -10, w: 4.6, l: 6 } },
  trailer: { box: [-18, 18, -48, 8], goal: [0, -31.5, 180, 5, 14.2], trailer },
  "trailer-heavy": { box: [-22, 22, -60, 8], goal: [0, -40, 180, 5.4, 16], trailer },
  valet: { goal: [8, -34, 180, 4.4, 7.6], valetPoints: [{ id: "v1", label: "1", x: -9, z: -10, r: 2.2 }, { id: "v2", label: "2", x: 9, z: -18, r: 2.2 }], washZone: { x: 0, z: -34, w: 4.6, l: 5.8 }, repairZone: { x: -9, z: -26, w: 4.6, l: 6.2 } },
  parked: { parked: [{ x: -6, z: -10, h: PI, model: "retro" }, { x: 6, z: -10, h: PI, model: "retro" }] },
  "no-brakes": { noBrakes: true, coinPickups: [] },
  fuel: { fuelLimit: 6 },
  vip: { vipSmooth: true, bumps: [{ x: 0, z: -8, w: 14, l: 0.9, h: 0.18 }] },
  blitz: { timeLimit: 28, washZone: { x: 8, z: -10, w: 4.6, l: 6 } },
  "one-hit": { oneHit: true, parked: [{ x: 6, z: -12, h: PI, model: "retro" }] },
  boost: { boostPads: [{ x: 0, z: -10, w: 3.4, l: 4, dirZ: -1, power: 13.5 }] },
  oil: { oil: [{ x: 0, z: -10, r: 2.4 }] },
  sweeper: { sweepers: [{ x: 0, z: -14, len: 6, width: 0.45, speed: 1.6 }] },
  combo: { balloons: { target: 5, opensGate: "g0" }, coinPickups: [{ x: -9, z: -6 }, { x: -6, z: -14 }], buttons: [button({ target: "g1" })], gates: [{ id: "g0", x1: -19, z1: -30, x2: -9, z2: -30 }, { ...gate, z1: -36, z2: -36 }] },
};
const cache = {};
export const rig = (id) => {
  if (!RIGS[id]) throw new Error("unknown rig " + id);
  return (cache[id] ??= buildLevel(def(id, RIGS[id]), 0));
};
