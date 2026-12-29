// Drag racing: rev for the launch, shift in the green band, save the nitro for a high gear.
// On the start line the throttle (gas, Space or either right pedal) raises the revs and letting go drops them.
// Player and rival run through the same function; a rival only differs in its car figures and habits.

import { MEASURED } from "./measured.js";

export const GEARS = [0.3, 0.48, 0.66, 0.83, 1.0];
const PULL = [1.25, 1.02, 0.84, 0.7, 0.58];
export const LAUNCH = 0.68; // centre of the green rev band
export const SHIFT_PERFECT = [0.86, 0.95];
export const SHIFT_GOOD = 0.76;
export const REV_UP = 0.6; // rev per second while held on the start line
export const REV_DOWN = 0.55; // and while released
export const REV_CALM = 0.5; // inside the green band the needle moves at this share of the speed
export const SHIFT_GRACE = 0.8; // s after the green in which a tap is still "revving", not a gear change

/** [low, high] of the green launch band; the gauge draws exactly this. */
export const launchZone = (race) => [LAUNCH - race.window, LAUNCH + race.window];
export const inLaunchZone = (rev, race) => rev >= launchZone(race)[0] && rev <= launchZone(race)[1];

export function stepRev(rev, held, race, dt) {
  const rate = (held ? REV_UP : -REV_DOWN) * (inLaunchZone(rev, race) ? REV_CALM : 1);
  return Math.max(0, Math.min(1, rev + rate * dt));
}
// Time stretch of the whole drag: acceleration is this many times weaker and every physics timer this much
// longer, so needle, gears and shift windows play out in slow enough motion to hit by hand.
export const DRAG_SLOW = 5.2;

export const DRAG_RACES = [
  { id: "isinma", name: "Isınma Turu", dist: 500, window: 0.2, lesson: "Vites: ibre yeşildeyken geç.", idea: "Geniş yeşil bant, yavaş rakip.", diff: 1,
    rival: { name: "Emekli Nuri", line: "Acelem yok evladım.", model: "retro", color: "#4e8fb0", accel: 4.44, top: 9.33, reaction: 0.9, rev: 0.45, shifts: [0.99, 0.99, 0.99, 0.99] } },
  { id: "kalkis", name: "Kalkış Dersi", dist: 340, window: 0.15, lesson: "Kalkış: devri yeşilde tut.", idea: "Kısa mesafe, her şey kalkışta.", diff: 1,
    rival: { name: "Çaycı Selim", line: "Çaylar soğumadan dönerim.", model: "nova", color: "#e07a3f", accel: 5.11, top: 10.92, reaction: 0.45, rev: 0.84, shifts: [0.9, 0.9, 0.9, 0.9] } },
  { id: "kurye", name: "Kurye Ece", dist: 700, window: 0.15, lesson: "Hızlı çıkan rakip sonradan yakalanır.", idea: "Yıldırım kalkış, zayıf üst vites.", diff: 2,
    rival: { name: "Kurye Ece", line: "Paket bekliyor!", model: "buggy", color: "#d8432f", accel: 5.56, top: 8.92, reaction: 0.2, rev: 0.68, shifts: [0.9, 0.9, 0.78, 0.74] } },
  { id: "uzun", name: "Uzun Düzlük", dist: 1100, window: 0.15, lesson: "Uzun yarışta her vites sayılır.", idea: "Ağır başlayan, sonu güçlü rakip.", diff: 2,
    rival: { name: "Kamyoncu Rıza", line: "Ben ısınınca görürsün.", model: "pickup", color: "#1f7a76", accel: 3.93, top: 10.84, reaction: 0.55, rev: 0.55, shifts: [0.93, 0.93, 0.93, 0.93] } },
  { id: "kralice", name: "Panayır Kraliçesi", dist: 800, window: 0.14, milestone: true, lesson: "Kusursuz sürüş şart.", idea: "Bölüm sonu: her vitesi temiz atan rakip.", diff: 3,
    rival: { name: "Kraliçe Nazlı", line: "Lunaparkın tacı bende.", model: "roadster", color: "#6b3f78", accel: 6.21, top: 11.98, reaction: 0.3, rev: 0.7, shifts: [0.9, 0.9, 0.91, 0.9] } },
  { id: "nitro", name: "Nitro Şişesi", dist: 950, window: 0.14, nitro: 1, lesson: "Nitro: 3. vitesten sonra bas.", idea: "Tek şişe; erken basan patinaj çeker.", diff: 3,
    rival: { name: "Tüpçü Kerem", line: "Gazı ben satarım!", model: "muscle", color: "#f08a24", accel: 6.28, top: 11.97, reaction: 0.35, rev: 0.66, shifts: [0.9, 0.92, 0.9, 0.9], nitroGear: 2 } },
  { id: "islak", name: "Islak Asfalt", dist: 700, window: 0.12, weather: "rain", nitro: 1, lesson: "Yağmurda yeşil bant daralır.", idea: "Kalkışta patinaj tehlikesi.", diff: 3,
    rival: { name: "Yağmurcu Derya", line: "Şemsiyeye gerek yok.", model: "drift_s15", color: "#38a3f1", accel: 6.53, top: 12.25, reaction: 0.3, rev: 0.69, shifts: [0.91, 0.9, 0.9, 0.88], nitroGear: 4 } },
  { id: "yokus", name: "Sanayi Yokuşu", dist: 750, window: 0.14, slope: 1.6, nitro: 1, lesson: "Yokuşta erken vites boğar.", idea: "Yerçekimi karşıda; geç vites.", diff: 4,
    rival: { name: "Dağcı Mert", line: "Yokuş benim evim.", model: "safari_4x4", color: "#2d9e6b", accel: 7.1, top: 11.77, reaction: 0.32, rev: 0.67, shifts: [0.93, 0.93, 0.92, 0.93], nitroGear: 3 } },
  { id: "goz", name: "Göz Kırpma", dist: 240, window: 0.12, lesson: "Saf refleks ve kalkış.", idea: "Kısacık mesafe; vites hatası affedilmez.", diff: 4,
    rival: { name: "Şimşek Ayla", line: "Gözünü kırpma.", model: "kart", color: "#f7bd2c", accel: 6.94, top: 11.28, reaction: 0.16, rev: 0.7, shifts: [0.9, 0.9, 0.9, 0.9] } },
  { id: "baron", name: "Gece Baronu", dist: 1400, window: 0.125, weather: "night", nitro: 2, milestone: true, lesson: "Kalkış, vites ve iki nitro.", idea: "Final: uzun gece düellosu.", diff: 5,
    rival: { name: "Baron", line: "Gece bana aittir.", model: "hyper", color: "#2a1d35", accel: 7.73, top: 14.16, reaction: 0.25, rev: 0.69, shifts: [0.91, 0.91, 0.91, 0.91], nitroGear: 3 } },
];

for (const r of DRAG_RACES) r.par = MEASURED.drag[r.id] ?? 99;

export function newRunner() {
  return { v: 0, x: 0, gear: 0, rev: 0, rpm: 0, cut: 0, boost: 1, boostT: 0, nitroT: 0, nitro: 0, spin: 0, launch: null, lastShift: null, perfect: 0, bad: 0, t: 0, finish: null };
}

/** Advance one runner. input = { gas, shift (edge), nitro (edge) }; go = lights are green. */
export function stepRunner(s, input, car, race, go, dt) {
  const events = [];
  if (!go) {
    s.rev = stepRev(s.rev, input.gas, race, dt);
    s.rpm = s.rev;
    return events;
  }
  if (!s.launch) {
    const off = s.rev - LAUNCH;
    s.launch = inLaunchZone(s.rev, race) ? "perfect" : off > 0 ? "spin" : "bog";
    if (s.launch === "perfect") { s.boost = 1.35; s.boostT = 1.3 * DRAG_SLOW; }
    else if (s.launch === "spin") { s.boost = 0.4; s.boostT = (0.5 + off * 2.6) * DRAG_SLOW; }
    else { s.boost = 0.6; s.boostT = (0.4 - off * 1.5) * DRAG_SLOW; }
    events.push(s.launch);
  }
  if (s.finish !== null) return events;
  s.t += dt;
  const V = car.top * 2.8;
  if (input.shift && s.t >= SHIFT_GRACE && s.gear < GEARS.length - 1 && s.cut <= 0) {
    const r = s.rpm;
    s.lastShift = r >= SHIFT_PERFECT[0] && r <= SHIFT_PERFECT[1] ? "perfect" : r >= SHIFT_GOOD ? "good" : "early";
    if (s.lastShift === "perfect") { s.boost = 1.22; s.boostT = 0.7 * DRAG_SLOW; s.perfect++; }
    if (s.lastShift === "early") { s.boost = 0.55; s.boostT = (0.3 + (SHIFT_GOOD - r)) * DRAG_SLOW; s.bad++; }
    s.gear++;
    s.cut = 0.14 * DRAG_SLOW;
    events.push(s.lastShift);
  }
  if (input.nitro && s.nitro > 0 && s.nitroT <= 0) {
    s.nitro--;
    s.nitroT = 1.8 * DRAG_SLOW;
    events.push("nitro");
    // Too much power for a low gear: the tyres give up.
    if (s.gear < 2) { s.boost = 0.3; s.boostT = 1.4 * DRAG_SLOW; events.push("spin"); }
  }
  s.cut = Math.max(0, s.cut - dt);
  s.boostT = Math.max(0, s.boostT - dt);
  s.nitroT = Math.max(0, s.nitroT - dt);
  const gearTop = V * GEARS[s.gear] * (s.nitroT > 0 ? 1.08 : 1);
  s.rpm = Math.min(1, s.v / gearTop);
  const r = s.rpm;
  const torque = s.gear === 0 && r < 0.5 ? 0.85 : r < 0.35 ? 0.3 : r < 0.7 ? 0.3 + ((r - 0.35) / 0.35) * 0.7 : r < 0.95 ? 1 : r < 0.999 ? 0.7 : 0;
  let a = car.accel * 2.1 * PULL[s.gear] * torque * (s.boostT > 0 ? s.boost : 1) * (s.nitroT > 0 ? 1.5 : 1);
  if (s.cut > 0) a = 0;
  a -= (race.slope || 0) + 0.0011 * s.v * s.v;
  s.spin = s.boostT > 0 && s.boost < 0.5 ? 1 : 0;
  s.v = Math.max(0, Math.min(s.v + (a / DRAG_SLOW) * dt, gearTop));
  s.x += s.v * dt;
  s.rev = r;
  if (s.x >= race.dist) { s.finish = s.t - (s.x - race.dist) / Math.max(1, s.v); events.push("finish"); }
  return events;
}

/** A rival's "hands": fixed habits, no knowledge of the player. */
export function rivalInput(s, rival, countdown, time) {
  const gas = countdown > 0 ? s.rev < rival.rev : time >= rival.reaction;
  const shift = countdown <= 0 && s.gear < 4 && s.cut <= 0 && s.rpm >= Math.min(0.995, rival.shifts[s.gear]);
  const nitro = countdown <= 0 && rival.nitroGear !== undefined && s.gear >= rival.nitroGear && s.nitro > 0 && s.nitroT <= 0 && s.cut <= 0;
  return { gas, shift, nitro };
}

/** A tidy driver, used to prove a race winnable and to set its par time. */
export function proInput(s, race, countdown) {
  return {
    gas: countdown > 0 ? s.rev < LAUNCH : true,
    shift: countdown <= 0 && s.gear < 4 && s.cut <= 0 && s.rpm >= 0.9,
    nitro: countdown <= 0 && s.gear >= 2 && s.nitro > 0 && s.nitroT <= 0 && s.cut <= 0,
  };
}

export const dragStars = (won, time, par, launch) => (!won ? 0 : 1 + (time <= par ? 1 + (launch === "perfect" ? 1 : 0) : 0));

export function makeDragCourse(id = DRAG_RACES[0].id) {
  const race = typeof id === "object" ? id : DRAG_RACES.find((r) => r.id === id) || DRAG_RACES[0];
  const n = DRAG_RACES.indexOf(race);
  const L = race.dist;
  const path = [{ x: -3.2, z: 0, h: Math.PI, d: 0 }, { x: -3.2, z: -L, h: Math.PI, d: L }];
  const cones = [];
  for (let z = 30; z < L; z += 30) cones.push({ x: -11.3, z: -z, r: 0.27, id: cones.length }, { x: 11.3, z: -z, r: 0.27, id: cones.length });
  return {
    i: -100 - n,
    mode: "drag",
    dragId: race.id,
    name: race.name,
    diff: race.diff,
    mech: "special",
    district: ["panayir", "lunapark", "lunapark", "sahil", "lunapark", "sanayi", "sahil", "sanayi", "lunapark", "lunapark"][n].replace("panayir", "lunapark"),
    plaza: true,
    weather: race.weather || "clear",
    half: 5.5,
    startX: -3.2,
    startZ: 0,
    startH: Math.PI,
    path,
    segments: [[L]],
    at: (s) => ({ x: -3.2, z: -Math.max(0, Math.min(L, s)), h: Math.PI, d: s }),
    distance: L,
    reverse: false,
    hint: race.lesson,
    goal: { x: 0, z: -L, h: Math.PI, width: 16, length: 6, y: 0 },
    box: { minX: -14, maxX: 14, minZ: -L - 45, maxZ: 14 },
    cones,
    obstacles: [
      { x: -12.6, z: -L / 2, w: 1.2, l: L + 20, h: 1.1, color: "#6b5b73" },
      { x: 12.6, z: -L / 2, w: 1.2, l: L + 20, h: 1.1, color: "#6b5b73" },
    ],
    ramps: [],
    decks: [],
    bumps: [],
    traffic: [{ id: "drag_rival", model: race.rival.model, color: race.rival.color, name: race.rival.name, speed: 0, manual: true, loop: false, path: [{ x: 3.2, z: 0 }, { x: 3.2, z: -L - 30 }] }],
    race: null,
    drag: { race, finishZ: -L, distance: L },
  };
}

/** Drive.step for drag courses. Keys: up = gas, brake/shift = gear up, nitro = bottle. */
export function stepDrag(d, dt, keys) {
  const dg = d.drag, race = dg.race;
  if (d.countdown > 0) {
    const prev = Math.ceil(d.countdown);
    d.countdown = Math.max(0, d.countdown - dt);
    if (Math.ceil(d.countdown) < prev) d.onEvent("sfx", { kind: d.countdown === 0 ? "start" : "blink" });
    if (d.countdown === 0) d.countdownGoTimer = 1.4;
  } else {
    d.countdownGoTimer = Math.max(0, d.countdownGoTimer - dt);
    d.time += dt;
    d.moved = true;
  }
  d.worldTime = (d.worldTime || 0) + dt;
  const go = d.countdown <= 0;
  const shiftBtn = Boolean(keys.shift || keys.brake), nitroBtn = Boolean(keys.nitro || keys.nitroHold || keys.nitroToggleKey);
  const me = dg.me, them = dg.rival;
  const mine = stepRunner(me, { gas: keys.up || (!go && shiftBtn), shift: shiftBtn && !dg.prevShift, nitro: nitroBtn && !dg.prevNitro }, d.car, race, go, dt);
  dg.prevShift = shiftBtn;
  dg.prevNitro = nitroBtn;
  stepRunner(them, rivalInput(them, race.rival, d.countdown, dg.runTime), race.rival, race, go, dt);
  if (go) dg.runTime += dt;
  for (const e of mine) {
    if (e === "finish") continue;
    d.onEvent("drag", { kind: e });
    d.onEvent("sfx", { kind: e === "perfect" ? "star" : e === "nitro" ? "nitro" : "pop" });
  }

  const step = (s) => (s.finish === null ? null : (s.v = Math.max(0, s.v - 14 * dt), s.x += s.v * dt));
  step(me);
  step(them);
  const oldV = d.v;
  d.v = me.v;
  d.vx = 0;
  d.vz = -me.v;
  d.z = -me.x;
  d.engineGas = Boolean(keys.up);
  d.braking = false;
  d.wheelSpin = go ? me.spin : 0;
  d.nitroActive = me.nitroT > 0;
  d.nitro = me.nitro / Math.max(1, race.nitro || 1);
  d.pitch += (Math.max(-0.06, Math.min(0.06, ((d.v - oldV) / dt) * 0.0042)) - d.pitch) * Math.min(1, dt * 6);
  d.maxSpeedKmh = Math.max(d.maxSpeedKmh, me.v * 3.6);
  d.distanceDriven = me.x;
  d.wheelPhysics.forEach((w, i) => {
    w.x = d.x + (i % 2 ? 0.8 : -0.8);
    w.z = d.z + (i < 2 ? -1.3 : 1.3);
    w.y = 0;
    w.smoke = w.skid = i >= 2 && d.wheelSpin ? 0.8 : 0;
  });
  const rc = d.traffic[0];
  if (rc) {
    rc.z = -them.x;
    rc.v = them.v;
    rc.wheelRot += (them.v * dt) / (rc.wheelR || 0.36);
  }
  d._ghostTimer += dt;

  // The race ends when the player crosses the line, or a couple of seconds after the rival if the player never does.
  if (me.finish !== null || (them.finish !== null && dg.runTime > them.finish + 6)) {
    const won = me.finish !== null && (them.finish === null || me.finish <= them.finish);
    d.status = won ? "won" : "lost";
    d.onEvent("finish", {
      win: won,
      stars: dragStars(won, me.finish, race.par, me.launch),
      reward: won ? 130 + 30 * DRAG_RACES.indexOf(race) : 30,
      mode: "drag",
      dragId: race.id,
      dragTime: me.finish,
      rivalTime: them.finish,
      launch: me.launch,
      perfect: me.perfect,
      maxSpeedKmh: Math.round(d.maxSpeedKmh),
    });
  }
}

/** Run a whole drag with the tidy driver (tests and calibration). */
export function runDrag(race, car, input = proInput) {
  const me = newRunner(), rival = newRunner();
  me.nitro = rival.nitro = race.nitro || 0;
  let countdown = 3, t = 0;
  const dt = 1 / 90;
  for (let i = 0; i < 90 * 80 && (me.finish === null || rival.finish === null); i++) {
    countdown = Math.max(0, countdown - dt);
    const go = countdown <= 0;
    stepRunner(me, input(me, race, countdown, t), car, race, go, dt);
    stepRunner(rival, rivalInput(rival, race.rival, countdown, t), race.rival, race, go, dt);
    if (go) t += dt;
  }
  return { me, rival };
}
