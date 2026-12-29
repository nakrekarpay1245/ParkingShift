// Follows a planned route by pressing the same five inputs a player has, through the real Drive physics.
// Used by the completion tests and by the in-game demonstration ghost.
import { Drive } from "./drive.js";
import { raceTopSpeed, RACE_NITRO_TOP } from "./race_handling.js";

export const DT = 1 / 90;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** route = { legs: [{ d: 1|-1, p: [x,z,h, ...], wait?: seconds, lift?: true, btn?: seconds }] } */
export function makeDriver(route) {
  let leg = 0, idx = 0, waited = 0, stopped = false;
  return (d) => {
    const keys = { up: false, down: false, left: false, right: false, brake: false };
    const L = route.legs[leg];
    const hold = () => { keys.brake = true; return keys; };
    if (!L) return hold();
    const n = L.p.length / 3;
    const speed = Math.abs(d.v);
    if (stopped) {
      // Between legs: wait out timed pauses, hold buttons and turntables.
      if (speed > 0.15) return hold();
      waited += DT;
      if (L.lift && d.elevators.some((e) => e.state !== "done")) return hold();
      if (waited < (L.wait || 0)) return hold();
      stopped = false; waited = 0; leg++; idx = 0;
      return hold();
    }
    const at = (i) => [L.p[i * 3], L.p[i * 3 + 1], L.p[i * 3 + 2]];
    const dist = (i) => Math.hypot(L.p[i * 3] - d.x, L.p[i * 3 + 1] - d.z);
    while (idx + 1 < n && dist(idx + 1) <= dist(idx) + 0.02) idx++;
    let rem = 0;
    for (let i = idx; i + 1 < n; i++) rem += Math.hypot(L.p[i * 3 + 3] - L.p[i * 3], L.p[i * 3 + 4] - L.p[i * 3 + 1]);
    const end = at(n - 1);
    const along = ((end[0] - d.x) * Math.sin(end[2]) + (end[1] - d.z) * Math.cos(end[2])) * L.d;
    if (idx >= n - 3) rem = Math.max(0, along);
    if (rem < (leg === route.legs.length - 1 ? 0.1 : 0.16)) { stopped = true; return hold(); }

    // Pure pursuit: aim a short distance ahead, extending the last pose when the leg runs out.
    const look = d.course.ice ? 2.2 : 1.7;
    let j = idx;
    while (j + 1 < n && dist(j) < look) j++;
    let [tx, tz, th] = at(j);
    if (j === n - 1 && dist(j) < look) {
      const extra = look - dist(j);
      tx += Math.sin(th) * extra * L.d;
      tz += Math.cos(th) * extra * L.d;
    }
    const heading = d.h + (L.d < 0 ? Math.PI : 0);
    const err = wrap(Math.atan2(tx - d.x, tz - d.z) - heading);
    const reachLen = Math.max(0.9, Math.hypot(tx - d.x, tz - d.z));
    const want = Math.atan((2 * d.car.wheelbase * Math.sin(err)) / reachLen) * L.d * (d.course.ice ? 1.2 : 1);
    const target = Math.max(-d.car.steer, Math.min(d.car.steer, want));
    if (target > d.steering + 0.025) keys.left = true;
    else if (target < d.steering - 0.025) keys.right = true;

    const slow = d.course.ice ? 0.6 : 1;
    const vmax = Math.min((L.d < 0 ? 2.2 : 3.1) * slow, 0.35 + Math.sqrt(2 * 1.6 * slow * rem), Math.abs(want) > 0.35 ? 2.2 * slow : 9);
    const v = d.v * L.d;
    const fwd = L.d > 0 ? "up" : "down", back = L.d > 0 ? "down" : "up";
    if (v < -0.2) keys.brake = true;
    else if (v < vmax) keys[fwd] = true;
    else if (v > vmax + 0.5) keys[back] = true;
    return keys;
  };
}

/** Run a whole course headlessly. Returns the finish event, contacts and ghost samples. */
export function autoRun(course, car, route, limit = 150) {
  let result = null, hits = 0;
  const d = new Drive(course, car, (type, e) => {
    if (type === "finish") result = e;
    if (type === "hit") hits++;
  });
  const driver = makeDriver(route);
  for (let i = 0; i < limit / DT && d.status === "run"; i++) d.step(DT, driver(d));
  return { drive: d, result, hits, time: d.time, won: d.status === "won", samples: d.ghostSamples };
}

/** A clean racing driver: follows the centre line, brakes for corners, passes on the freer side. */
export function raceDriver(d, { nitro = true } = {}) {
  const track = d.course.race.compiled, q = track.queryXZ(d.x, d.z, d.splineIdx);
  const speed = Math.abs(d.v);
  const ahead = track.sampleAtS(q.s + 8 + speed * 0.4);
  const decel = d.car.brake * 1.1;
  let limit = 999;
  for (let s = 0; s < 70; s += 5) {
    const c = track.sampleAtS(q.s + s).curvature;
    if (c > 0.008) limit = Math.min(limit, Math.sqrt((17 * (d.car.grip || 1)) / c + 2 * decel * Math.max(0, s - 6)));
  }
  let lat = 0;
  for (const r of d.traffic) {
    let gap = (r.splineS - q.s) % track.loopLength;
    if (gap < -track.loopLength / 2) gap += track.loopLength;
    if (gap > 0 && gap < 22 && Math.abs(r.curLat - lat) < 3) lat = r.curLat > 0 ? r.curLat - 4 : r.curLat + 4;
  }
  const tx = ahead.x + Math.cos(ahead.h) * lat, tz = ahead.z - Math.sin(ahead.h) * lat;
  const err = wrap(Math.atan2(tx - d.x, tz - d.z) - d.h);
  const want = Math.atan((2 * d.car.wheelbase * Math.sin(err)) / Math.max(4, Math.hypot(tx - d.x, tz - d.z)));
  const keys = { up: d.v < limit, down: d.v > limit + 1.5, left: false, right: false, brake: false, nitroHold: false };
  if (want > d.steering + 0.02) keys.left = true;
  else if (want < d.steering - 0.02) keys.right = true;
  keys.nitroHold = nitro && limit > raceTopSpeed(d.car.top) * RACE_NITRO_TOP + 6 && Math.abs(err) < 0.08;
  return keys;
}

export function autoRace(course, car, opts, limit = 400) {
  let result = null, hits = 0;
  const d = new Drive(course, car, (type, e) => {
    if (type === "finish") result = e;
    if (type === "hit") hits++;
  });
  for (let i = 0; i < limit / DT && d.status === "run"; i++) d.step(DT, raceDriver(d, opts));
  return { drive: d, result, hits, time: d.time };
}
