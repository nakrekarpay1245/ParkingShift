import {
  CARS,
  courses,
  clamp,
  newSave,
  isUnlocked,
  unlocked,
  nextCourse,
  pruneGhosts,
} from "./course.js";
import { PAINT_SWATCHES, RIM_STYLES, UPGRADE_DEFS, ACHIEVEMENTS } from "./tuning.js";
import { TrackEditor, defaultEditorBlueprint, validateCustomBlueprint, buildCustomCourse } from "./editor.js";
import { SIM_MODES, RACE_TRACKS, DRAG_RACES, makeRaceCourse, makeDragCourse, raceLock, dragLock } from "./modes.js";
import { parkCar } from "./park_fit.js";
import { autoRun, makeDriver } from "./autodrive.js";
import { Drive } from "./drive.js";
import { raceTopSpeed } from "./race_handling.js";
import { createView, View2D, roadArt, createGaragePreview } from "./scenery.js";
import { Sound } from "./sound.js";
import { hornKind } from "./audio/sfx.js";
import { icon } from "./icons.js";
import { precisionScore, precisionBonus, careerReward } from "./assist.js";
import {
  S,
  persist as store,
  esc,
  num,
  activeCar,
  getMod,
  tunedCar,
  selectedCourse,
  CAMS,
  forgetSeen,
} from "./state.js";
import * as screens from "./screens.js";
import * as popups from "./popups.js";
import * as online from "./online/ui.js";
import { setMeter } from "./fpsmeter.js";
import { rush, shiftFlash, burst } from "./juice.js";
import { hudMarkup, hudInsets, resetHud, updateHud as paintHud, updateTach, coachTick, showIntro, drawMinimap, onHoldTick } from "./hud.js";

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;

let sound = new Sound(S.save.settings),
  paused = false,
  anim = 0,
  prevTime = 0,
  acc = 0,
  resumeAfterModal = false,
  lastFocus = null,
  toastTimer = 0,
  closeTimer = 0,
  flow = 0,
  hitTimer = 0,
  lastHud = -1;
let keySet = new Set(),
  touchMap = new Map(),
  mouseNitro = false,
  nitroTogglePulse = false,
  manualImmersive = false,
  preview = null,
  editorInstance = null,
  pendingDelete = "";

function applyOptions() {
  setMeter(Boolean(S.save.settings.fps));
  root.classList.toggle("reduce-motion", Boolean(S.save.settings.reducedMotion));
  root.classList.toggle("low-fx", Boolean(S.save.settings.lowQuality));
  S.view?.setOptions?.(S.save.settings);
}
function persist() {
  const was = S.saved;
  store();
  const w = $("#wallet");
  if (w) w.textContent = num(S.save.coins);
  if (was && !S.saved) toast("Kayıt yapılamıyor", "save");
}
function toast(text, ic = "check") {
  const t = $("#toast");
  t.innerHTML = `${icon(ic, 30)}<span>${esc(text)}</span>`;
  t.classList.remove("show");
  void t.offsetWidth;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}
const needCoins = (cost) => {
  toast(`${num(cost - S.save.coins)} kredi eksik`, "coin");
  sound.fx("deny");
  $(".wallet")?.animate?.([{ translate: "-6px" }, { translate: "6px" }, { translate: "0" }], { duration: 220, iterations: 2 });
};

function unlockAch(id) {
  if (S.save.achievements.includes(id)) return null;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return null;
  S.save.achievements.push(id);
  S.save.coins += ach.reward;
  return ach;
}
function checkProgressAchievements() {
  const got = [];
  if (S.save.owned.length >= 8) {
    const a = unlockAch("collector");
    if (a) got.push(a);
  }
  if (S.save.parks >= 20) {
    const a = unlockAch("parks_20");
    if (a) got.push(a);
  }
  const hasUpgrade = Object.values(S.save.mods || {}).some(
    (m) => (m.engine || 0) + (m.brake || 0) + (m.tire || 0) + (m.tech || 0) > 0,
  );
  if (hasUpgrade) {
    const a = unlockAch("tuner");
    if (a) got.push(a);
  }
  return got;
}

// Cones are numbered; everything else says what it is.
const hitKind = (id) => (typeof id === "number" ? "cone" : id === "water" ? "water" : /car|traffic|race|rival/i.test(String(id)) ? "car" : "wall");

function onDrive(type, event) {
  if (type === "sfx") {
    const d = S.drive;
    let kind = event.kind;
    if (d?.countdown > 0 && kind === "blink") kind = "count";
    else if (d?.countdownGoTimer > 0 && kind === "start") kind = "go";
    else if (d?.mode === "drag" && (kind === "pop" || kind === "star")) return; // voiced by the drag events
    sound.fx(kind, kind === "horn" ? hornKind(d?.car) : undefined);
    if (kind === "gear") S.view.kick?.(0.35);
    return;
  }
  if (type === "sensor") {
    sound.fx("sensor" + event.level);
    return;
  }
  if (type === "repaired") {
    toast("Araç tamir edildi", "heart");
    return;
  }
  if (type === "washed") {
    toast("Tertemiz!", "wash");
    return;
  }
  if (type === "drag") {
    const shift = { perfect: "shiftPerfect", good: "shiftUp", early: "shiftEarly", shift: "shiftUp" }[event.kind];
    if (shift) {
      sound.fx(shift);
      S.view.kick?.(event.kind === "perfect" ? 1 : 0.55);
      shiftFlash(event.kind);
    }
    else if (event.kind !== "nitro") sound.fx("pop");
    navigator.vibrate?.(event.kind === "perfect" ? 25 : 10);
    return;
  }
  if (type === "hit") {
    sound.fx("hit", { kind: hitKind(event.id), power: (event.speed || 1) / 6 });
    S.view.hit(event);
    const f = $("#gameframe");
    f?.classList.add("impact");
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => f?.classList.remove("impact"), 280);
    navigator.vibrate?.(40);
    return;
  }
  if (type !== "finish" || S.result) return;
  if (online.racing()) return online.onFinish(event); // no career bookkeeping online
  const c = S.drive.course;
  const mode = c.mode || "park";
  const isCareer = mode === "park" && !c.isCustom && c.i >= 0 && c.i < courses.length;
  const record = isCareer ? S.save.records[c.i] : null;
  const isBest = Boolean(isCareer && event.win && (!record.time || S.drive.time < record.time));
  const unlockedNow = [];

  // Replays pay less; neat parking pays a bonus.
  let precision = null,
    bonus = 0,
    replay = false;
  if (event.win && mode === "park") {
    precision = precisionScore(S.drive);
    bonus = precisionBonus(precision);
    let base = event.reward;
    if (isCareer) ({ reward: base, replay } = careerReward(base, record, event.stars, isBest));
    if (replay) bonus = Math.round(bonus * 0.4);
    event = { ...event, reward: base + bonus };
  }
  // Race and drag keep their own best stars and time; replays without improvement pay less.
  let next = null;
  if (mode !== "park") {
    const key = mode === "race" ? c.trackId : c.dragId;
    const old = S.save[mode][key] || { stars: 0, time: null };
    const time = mode === "race" ? event.time : event.dragTime;
    if (event.win) {
      const faster = !old.time || time < old.time;
      ({ reward: event.reward, replay } = careerReward(event.reward, old, event.stars, faster));
      S.save[mode][key] = { stars: Math.max(old.stars, event.stars), time: faster ? time : old.time };
      const list = mode === "race" ? RACE_TRACKS : DRAG_RACES;
      const i = list.findIndex((t) => t.id === key) + 1;
      if (i < list.length && !(mode === "race" ? raceLock : dragLock)(S.save, i)) next = list[i].id;
    }
    event = { ...event, next, par: mode === "race" ? c.par : c.drag.race.par };
  }
  const prevBest = record?.time || null;
  S.result = {
    ...event,
    precision,
    bonus,
    replay,
    prevBest,
    mode,
    isBest,
    isCustom: Boolean(c.isCustom),
    time: mode === "park" ? S.drive.time : event.time,
    health: S.drive.health,
    i: c.i,
    courseName: c.name,
    unlockedNow,
  };
  paused = true;
  clearInput();
  rush(null);
  toggleDrawer(false);
  $("#coach")?.setAttribute("hidden", "");
  sound.drive(0, false, false);
  sound.setTrack(event.win ? "win" : "lost");
  if (event.win && mode === "park") sound.fx("parked");
  sound.fx(event.win ? "win" : "lost");
  if (event.win) {
    S.view.celebrate?.(S.drive.x, S.drive.y, S.drive.z, mode === "park" ? c.goal : null);
    animateFinish();
  }
  S.save.coins += event.reward;

  if (event.win) {
    if (isCareer) {
      S.save.parks++;
      record.stars = Math.max(record.stars, event.stars);
      if (isBest) {
        record.time = S.drive.time;
        if (S.drive.ghostSamples.length > 4) {
          S.save.ghosts[c.i] = {
            time: S.drive.time,
            car: S.drive.car.id,
            samples: S.drive.ghostSamples,
            at: Date.now(),
          };
          pruneGhosts(S.save.ghosts);
        }
      }
      S.desiredLevel = nextCourse(c.i);
      S.save.selected = S.desiredLevel;
    }

    // Evaluate achievements & daily quests
    const tryAch = (id) => {
      const a = unlockAch(id);
      if (a) unlockedNow.push(a);
    };
    if (isCareer) tryAch("first_park");
    if (isCareer && event.stars === 3) tryAch("perfect_3");
    if (S.save.records.slice(0, 8).every((r) => r.stars > 0)) tryAch("chapter");
    if (S.save.records.every((r) => r.stars > 0)) tryAch("park_all");
    if (mode === "race" && event.rank === 1) tryAch("race_win");
    if (RACE_TRACKS.every((t) => S.save.race[t.id]?.stars >= 2)) tryAch("champion");
    if (mode === "drag" && event.launch === "perfect") tryAch("launch");
    if (mode === "drag" && c.dragId === "baron") tryAch("baron");
    if (S.drive.driftDistance >= 25) tryAch("drift_king");
    if (mode === "park" && S.drive.minSensorDist <= 0.35 && S.drive.health === 5) tryAch("surgeon");
    if (c.weather === "night" || c.weather === "night_rain") tryAch("night_owl");
    if (c.weather === "rain" || c.weather === "night_rain") tryAch("rain_master");
    if (c.trailer) tryAch("trailer_cap");
    unlockedNow.push(...checkProgressAchievements());

    for (const q of S.save.quests.items) {
      if (q.claimed) continue;
      if (q.key === "parks" && mode === "park") q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "drag" && mode === "drag") q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "podium" && mode === "race") q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "drift")
        q.progress = Math.min(q.target, q.progress + Math.round(S.drive.driftDistance));
      else if (q.key === "clean" && event.clean)
        q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "weather" && c.weather && c.weather !== "clear")
        q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "sensorParks" && S.drive.car.sensors && S.drive.car.sensors !== "none")
        q.progress = Math.min(q.target, q.progress + 1);
    }
  }
  persist();
  const f = flow;
  setTimeout(() => {
    if (f === flow && S.screen === "game" && S.result) resultModal();
  }, event.win && !S.save.settings.reducedMotion ? 850 : 330);
}

// ---- Pages ----
const PAGES = { home: screens.home, modes: screens.modes, mode: screens.setup, levels: screens.levels, garage: screens.garage, editor: screens.editor, online: online.page };
const SCROLLERS = [".scroll", ".filters", ".cars", ".panel-body", ".tracks", ".car-cats"];

function syncPreview() {
  const holder = $("#preview-stage");
  if (!holder) {
    preview?.stop();
    return;
  }
  const car = S.screen === "garage" ? tunedCar(CARS[S.garageIndex]) : tunedCar(activeCar());
  if (!preview || preview.disposed) preview = createGaragePreview(holder);
  else preview.attach(holder);
  preview.resize();
  preview.show(car);
}
function syncEditorCanvas() {
  editorInstance?.destroy();
  editorInstance = null;
  const cvs = $("#editor-canvas");
  if (!cvs) return;
  editorInstance = new TrackEditor(cvs, S.editorDraft, (bp) => {
    S.editorDraft = bp;
    $(".ed-counts").innerHTML = screens.editorCounts(bp);
    sound.fx("pop");
    editorHint();
  });
  editorInstance.setTool(S.editorTool);
  cvs.addEventListener("click", editorHint);
  editorHint();
}
function editorHint() {
  const el = $("#ed-hint");
  if (!el) return;
  el.textContent =
    S.editorTool === "goal"
      ? "Hedefe tekrar dokun: döner"
      : S.editorTool === "gateSwitch"
        ? editorInstance?.pendingButton
          ? "Şimdi kapının yerine dokun"
          : "Önce şalterin yerine dokun"
        : "";
}
function drawPage(fresh = true) {
  const keep = fresh ? [] : SCROLLERS.map((s) => [s, $(s)?.scrollLeft, $(s)?.scrollTop]);
  if (S.screen !== "editor") {
    editorInstance?.destroy();
    editorInstance = null;
  }
  const main = $("#root");
  main.className = fresh ? "enter" : "";
  main.innerHTML = PAGES[S.screen]?.() || screens.home();
  if (S.screen === "online") online.painted();
  syncPreview();
  if (S.screen === "editor") syncEditorCanvas();
  for (const [s, x, y] of keep) {
    const el = $(s);
    if (el) {
      el.scrollLeft = x || 0;
      el.scrollTop = y || 0;
    }
  }
  if (fresh) {
    center("#level-scroll", ".level.next");
    center(".cars", ".car-chip.on");
  }
  center(".filters", ".chip.on", true);
}
function center(box, item, onlyHidden = false) {
  const b = $(box),
    el = b?.querySelector(item);
  if (!el) return;
  const br = b.getBoundingClientRect(),
    r = el.getBoundingClientRect();
  if (onlyHidden && r.left >= br.left && r.right <= br.right) return;
  b.scrollLeft += r.left + r.width / 2 - br.left - br.width / 2;
  b.scrollTop += r.top + r.height / 2 - br.top - br.height / 2;
}
function clearInput() {
  keySet.clear();
  touchMap.clear();
  mouseNitro = false;
  nitroTogglePulse = false;
  for (const b of $$(".pedal.down")) b.classList.remove("down");
}
function stopLoop() {
  cancelAnimationFrame(anim);
  anim = 0;
  prevTime = 0;
  acc = 0;
  clearInput();
  sound.drive(0, false, false);
}
function leaveGame() {
  flow++;
  closeDialog(false);
  stopLoop();
  sound.scene(null);
  S.drive = null;
  paused = false;
  S.result = null;
  manualImmersive = false;
  clearTimeout(hitTimer);
}
function go(to) {
  sound.stopAudition?.();
  if (S.screen === "game") {
    leaveGame();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  } else closeDialog(false);
  S.screen = to;
  if (to === "levels" && S.levelCategory !== "custom") {
    const d = selectedCourse().district;
    S.levelCategory = ["mahalle", "liman", "sanayi"].includes(d) ? d : "panayir";
  }
  if (to === "garage") S.garageIndex = CARS.indexOf(activeCar());
  drawPage();
}

// ---- Driving session ----
function getCamMode() {
  // The old sixth view (diagonal bumper) was merged into the chase view; old saves keep working.
  const saved = S.save.settings.cameraMode === 5 ? 2 : S.save.settings.cameraMode;
  if (typeof saved === "number") return clamp(saved, 0, CAMS.length - 1);
  return S.save.settings.overview ? 1 : 0;
}
function syncCamButtons(mode) {
  for (const b of $$("[data-cam]")) {
    const on = Number(b.dataset.cam) === mode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  }
}
function fitView() {
  if (!S.view) return;
  S.view.insets = hudInsets();
}
function mountHud(c, car, relay) {
  $("#root").className = "";
  $("#root").innerHTML = hudMarkup(c, car, relay);
  const holder = $("#viewport");
  if (!S.view) S.view = createView(holder);
  else {
    S.view.holder = holder;
    holder.append(S.view.el);
  }
  syncCamButtons(getCamMode());
}
let wantDemo = false;
// `relayCar` marks an online course: that car is driven and the career save is left alone.
function startCourseObj(c, relayCar = null) {
  if (preview && !preview.disposed) {
    preview.dispose();
    preview = null;
  }
  leaveGame();
  sound.unlock();
  S.screen = "game";
  if (!c.isCustom && !relayCar) {
    if ((c.mode || "park") === "park") {
      S.desiredLevel = c.i;
      S.save.selected = c.i;
    }
    S.save.attempts++;
    persist();
  }
  // The selected car is always the driven car; on park courses oversized ones are shrunk to fit.
  const car = relayCar || ((c.mode || "park") === "park" ? parkCar(tunedCar()) : tunedCar());
  mountHud(c, relayCar || tunedCar(), Boolean(relayCar));
  const art = roadArt(c);
  // Lesson courses open with a looping demonstration; afterwards the ghost is the player's best run.
  const park = (c.mode || "park") === "park" && !c.isCustom && !relayCar;
  const demo = Boolean(!relayCar && c.route && (wantDemo || (c.demo && !S.save.records[c.i]?.stars)));
  wantDemo = false;
  const ghostData = demo ? autoRun(c, CARS[0], c.route).samples : park && S.save.settings.ghost ? S.save.ghosts[c.i]?.samples || null : null;
  try {
    S.view.setOptions?.(S.save.settings); // the tier decides how the level is built
    S.view.load(c, car, art, { ghost: ghostData, demo });
  } catch (e) {
    console.warn("Parkur 2B görünümde açılıyor.", e);
    $("#viewport").replaceChildren();
    S.view = new View2D($("#viewport"));
    S.view.load(c, car, art);
    toast("Basit görünüm açıldı", "eye");
  }
  S.drive = new Drive(c, car, onDrive, { simGear: Boolean(S.save.settings.simGear) });
  paused = false;
  S.result = null;
  lastHud = -1;
  clearInput();
  resetHud();
  cue = {};
  fitView();
  S.view.resize();
  S.view.render(S.drive, 0.016, getCamMode());
  updateHud(true);
  if (!relayCar) showIntro(c); // a lesson card has no place in a race
  sound.scene(c);
  sound.fx("start");
  prevTime = 0;
  acc = 0;
  anim = requestAnimationFrame(frame);
}
function startLevel(i = selectedCourse().i) {
  if (i < 0 || i >= courses.length || !isUnlocked(S.save, i)) return;
  startCourseObj(courses[i]);
}

function openHubMode(id) {
  if (id === "park") return go("levels");
  if (!SIM_MODES.some((m) => m.id === id)) return;
  S.hubMode = id;
  go("mode");
}
function launchHubMode(modeId = S.hubMode) {
  if (modeId === "park") return startLevel();
  const race = modeId === "race";
  const list = race ? RACE_TRACKS : DRAG_RACES;
  const id = race ? S.hub.raceTrackId : S.hub.dragId;
  const lock = (race ? raceLock : dragLock)(S.save, list.findIndex((t) => t.id === id));
  if (lock) return sound.fx("deny"), toast(lock, "lock");
  startCourseObj(race ? makeRaceCourse(id) : makeDragCourse(id));
}
function retry() {
  if (online.racing()) return online.retry();
  const c = S.drive?.course;
  if (!c) return;
  const m = c.mode || "park";
  if (m !== "park") {
    S.hubMode = m;
    if (m === "race") S.hub.raceTrackId = c.trackId;
    else S.hub.dragId = c.dragId;
    launchHubMode(m);
  } else if (c.isCustom) startCourseObj(c);
  else startLevel(c.i);
}

function inputs() {
  const t = new Set(touchMap.values());
  const drag = S.drive?.mode === "drag";
  const nitroHold =
    keySet.has("ShiftLeft") ||
    keySet.has("ShiftRight") ||
    keySet.has("KeyN") ||
    (!drag && !S.drive?.simGear && keySet.has("KeyE")) ||
    t.has("nitro") ||
    mouseNitro;
  const nitroToggleKey = keySet.has("KeyX") || nitroTogglePulse;
  return {
    up: keySet.has("KeyW") || keySet.has("ArrowUp") || t.has("up"),
    down: keySet.has("KeyS") || keySet.has("ArrowDown") || t.has("down"),
    left: keySet.has("KeyA") || keySet.has("ArrowLeft") || t.has("left"),
    right: keySet.has("KeyD") || keySet.has("ArrowRight") || t.has("right"),
    brake: keySet.has("Space") || t.has("brake"),
    nitroHold,
    nitroToggleKey,
    nitro: nitroHold || nitroToggleKey,
    // Drag gear changes: Space (brake pedal on touch), E or the up-shift pad.
    shift: S.drive?.mode === "drag" && (keySet.has("Space") || keySet.has("KeyE") || keySet.has("KeyQ")),
  };
}

// Physics runs at a fixed 90 Hz. Drawing the raw state judders (one step this frame, two the next), so
// the picture blends the last two states. The simulation itself is put back untouched.
const movers = (d) => [d, d.trailer, ...(d.traffic || [])].filter(Boolean);
const poses = new WeakMap();
function savePose(drive) {
  for (const o of movers(drive)) {
    let p = poses.get(o);
    if (!p) poses.set(o, (p = {}));
    p.x = o.x, p.y = o.y, p.z = o.z, p.h = o.h;
  }
}
function drawInterpolated(drive, dt, alpha) {
  const restore = [];
  for (const o of movers(drive)) {
    const p = poses.get(o);
    // A jump larger than a step can travel is a reset or a teleport: draw it as it is.
    if (!p || !(Math.hypot(o.x - p.x, o.z - p.z) < 3)) continue;
    const real = { x: o.x, z: o.z, h: o.h };
    if (Number.isFinite(o.y)) real.y = o.y;
    restore.push([o, real]);
    o.x = p.x + (real.x - p.x) * alpha;
    o.z = p.z + (real.z - p.z) * alpha;
    if ("y" in real && Number.isFinite(p.y)) o.y = p.y + (real.y - p.y) * alpha;
    o.h = p.h + Math.atan2(Math.sin(real.h - p.h), Math.cos(real.h - p.h)) * alpha;
  }
  try {
    S.view.render(drive, dt, getCamMode());
  } finally {
    for (const [o, real] of restore) Object.assign(o, real);
  }
}
// End-to-end tests let the demonstration driver park: inert unless a test set the flag before load.
const drivers = new WeakMap();
function testKeys(drive) {
  if (!globalThis.PARKSHIFT_TEST?.auto) return null;
  if (!drivers.has(drive)) drivers.set(drive, makeDriver(drive.course.route));
  return drivers.get(drive)(drive);
}
function frame(ts) {
  anim = 0;
  const drive = S.drive;
  if (!drive || S.screen !== "game" || paused) return;
  const dt = (prevTime ? clamp((ts - prevTime) / 1000, 0.0005, 0.18) : 1 / 60) * (globalThis.PARKSHIFT_TEST?.speed || 1);
  prevTime = ts;
  acc += dt;
  const k = inputs(),
    s = 1 / 90;
  if (online.locked()) acc = 0; // the relay has not started yet
  while (acc >= s && drive.status === "run") {
    savePose(drive);
    drive.step(s, testKeys(drive) || k);
    nitroTogglePulse = false;
    k.nitroToggleKey = keySet.has("KeyX");
    k.nitro = k.nitroHold || k.nitroToggleKey;
    acc -= s;
  }
  S.view.setOptions?.(S.save.settings);
  drawInterpolated(drive, dt, drive.status === "run" ? acc / s : 1);
  if (drive.race) drawMinimap(drive);
  const backup = $("#backup-cam");
  if (backup) {
    const on = Boolean(S.save.settings.backupCam) && (drive.v < -0.15 || (drive.simGear && drive.gearSelect === "R"));
    if (backup.hidden === on) backup.hidden = !on;
    if (on) S.view.renderBackupCam?.(backup, drive, dt);
  }
  updateHud();
  online.frame(drive);
  if (drive.drag) updateTach(drive);
  coachTick(drive, dt, k);
  cues(drive);
  rush(drive);
  sound.drive(drive.v, drive.engineGas, drive.status === "run", drive.car, drive.tireSqueal, {
    braking: drive.braking,
    creepMode: drive.creepMode,
    gearSelect: drive.gearSelect,
    wheelSpin: drive.wheelSpin,
    drift: drive.driftIntensity,
    nitroActive: Boolean(drive.nitroActive),
    countdown: drive.countdown,
    surface: drive.course.ice ? "snow" : /rain/.test(drive.course.weather || "") ? "wet" : "asphalt",
    rain: /rain/.test(drive.course.weather || ""),
    airborne: drive.airborne,
    ownShifts: drive.mode === "drag" || drive.simGear,
    topScale: drive.mode === "race" ? raceTopSpeed(drive.car.top) / drive.car.top : drive.mode === "park" ? 1 : 2.65,
    dt,
  });
  if (drive.status === "run" && !paused) anim = requestAnimationFrame(frame);
}
// Moments the physics does not announce: rolling into the bay, gaining a place, a new lap.
let cue = {};
function cues(d) {
  if (d.mode === "park") {
    const inside = Boolean(d.inside && d.aligned);
    if (inside && !cue.inside && d.status === "run") sound.fx("spot");
    cue.inside = inside;
  } else if (d.race && !d.countdown) {
    if (cue.lap && d.race.lap > cue.lap) sound.fx("lap");
    else if (cue.rank && d.race.rank < cue.rank) sound.fx("overtake");
    cue.lap = d.race.lap;
    cue.rank = d.race.rank;
  }
}
function updateHud(force = false) {
  const d = S.drive;
  // worldTime, not time: the race clock stands still during the countdown and the HUD must not.
  if (!d || (!force && Math.abs(d.worldTime - lastHud) < 0.055)) return;
  lastHud = d.worldTime;
  paintHud(d);
}

// Keep the confetti moving for the moment before the result card appears.
function animateFinish() {
  const f = flow,
    start = performance.now();
  let prev = start;
  const tick = (now) => {
    if (f !== flow || !S.result || !S.drive || now - start > 3200) return;
    S.view.render(S.drive, Math.min(0.05, (now - prev) / 1000), getCamMode());
    prev = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// Stars stamp one by one and the reward counts up.
function celebrateResult() {
  const r = S.result;
  if (!r?.win) return;
  const still = S.save.settings.reducedMotion;
  const el = $("#reward-count");
  if (el) {
    const start = performance.now();
    const step = (now) => {
      const t = still ? 1 : clamp((now - start - 250) / 700, 0, 1);
      if (!el.isConnected) return;
      el.textContent = `+${Math.round(r.reward * t * (2 - t))}`;
      if (t < 1) requestAnimationFrame(step);
      else sound.fx("coin");
      if (t < 1 && now - (step.ticked || 0) > 70) {
        step.ticked = now;
        sound.fx("tick");
      }
    };
    step(start);
  }
  if (!still)
    for (let n = 0; n < (r.stars || 0); n++)
      setTimeout(() => {
        if (S.dialog !== "result" || S.result !== r) return;
        sound.fx("star", n);
        burst(document.querySelectorAll("#modal .result-stars > *")[n], "var(--mustard)", 10);
      }, 180 + n * 230);
}

// ---- Popups ----
function pauseRun() {
  if (S.screen !== "game" || !S.drive || S.drive.status !== "run") return;
  paused = true;
  $("#coach")?.setAttribute("hidden", "");
  stopLoop();
}
function resume() {
  if (!S.drive || S.drive.status !== "run" || S.screen !== "game") {
    closeDialog(false);
    return;
  }
  closeDialog(false);
  paused = false;
  prevTime = 0;
  acc = 0;
  clearInput();
  sound.unlock();
  cancelAnimationFrame(anim);
  anim = requestAnimationFrame(frame);
}
function openModal(type, body, wide = false) {
  if (!S.dialog) lastFocus = document.activeElement;
  clearTimeout(closeTimer);
  const fresh = S.dialog !== type;
  S.dialog = type;
  $("#root").inert = true;
  const o = $("#overlay"),
    m = $("#modal");
  o.hidden = false;
  o.className = `overlay o-${type}`;
  m.className = `sheet s-${type}${wide ? " wide" : ""}${fresh ? " pop" : ""}`;
  m.innerHTML = body;
  if (fresh && type !== "result") sound.fx("open");
  sound.muffle(true);
  const el = $("#modal .play") || $("#modal .btn.go") || $("#modal .btn.yes") || $("#modal button");
  el?.focus({ preventScroll: true });
}
function closeDialog(restore = true) {
  const was = S.dialog;
  S.dialog = "";
  sound.muffle(false);
  $("#root").inert = false;
  if (was) {
    const o = $("#overlay");
    o.classList.add("closing");
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      o.hidden = true;
      $("#modal").innerHTML = "";
    }, S.save.settings.reducedMotion ? 0 : 140);
  }
  if (restore && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  lastFocus = null;
}
function dismiss() {
  const d = S.dialog;
  if (d === "result") return;
  if (d === "pause") return resume();
  if (d === "leave") return online.click("stay");
  if (d === "reset") return settingsModal(false);
  if (["settings", "help", "records", "quests", "quickCar"].includes(d)) {
    const back = resumeAfterModal;
    resumeAfterModal = false;
    closeDialog();
    if (back && S.screen === "game" && S.drive?.status === "run") showPause();
    // Progress or wallet may have changed behind the popup.
    else if (S.screen === "home") drawPage(false);
    return;
  }
  closeDialog();
}
function closeOrBack() {
  if (S.result && S.screen === "game" && S.dialog !== "result") resultModal();
  else dismiss();
}
function prepareModal() {
  if (S.screen === "game" && S.drive?.status === "run") {
    // Opening a popup from the pause sheet must still lead back to it.
    resumeAfterModal = true;
    pauseRun();
  } else resumeAfterModal = false;
}
function quickCarModal(prepare = true) {
  if (prepare) prepareModal();
  openModal("quickCar", popups.quickCar(), true);
}
function showPause() {
  if (!S.drive || S.drive.status !== "run") return;
  pauseRun();
  openModal("pause", online.racing() ? online.pauseBody() : popups.pause(S.drive));
}
function resultModal() {
  if (!S.result) return;
  openModal("result", popups.result(S.result));
  celebrateResult();
}
function settingsModal(prepare = true) {
  if (prepare) prepareModal();
  openModal("settings", popups.settings(), true);
}
function questsModal() {
  prepareModal();
  openModal("quests", popups.quests(), true);
}
function helpModal() {
  prepareModal();
  openModal("help", popups.help(Boolean(S.result)), true);
}
function recordsModal() {
  prepareModal();
  openModal("records", popups.records(), true);
}

function setCamMode(mode) {
  const next = clamp(Math.floor(mode), 0, CAMS.length - 1);
  S.save.settings.cameraMode = next;
  S.save.settings.overview = next === 1;
  persist();
  syncCamButtons(next);
  toast(CAMS[next], "camera");
  if (S.drive && S.screen === "game" && S.view) S.view.render(S.drive, 0.016, next);
}
const toggleCamera = (step = 1) => setCamMode((getCamMode() + step + CAMS.length) % CAMS.length);
function toggleDrawer(open) {
  const d = $("#drawer");
  if (!d) return;
  d.hidden = !(open ?? d.hidden);
  $("#btn-drawer")?.setAttribute("aria-expanded", String(!d.hidden));
  if (!d.hidden) sound.fx("pop");
}
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (root.requestFullscreen) await root.requestFullscreen();
    else throw new Error();
  } catch {
    // The HUD already fills the page; embedded frames may forbid real fullscreen.
    manualImmersive = !manualImmersive;
    toast("Tam ekran desteklenmiyor", "full");
  }
  resizeGame();
}
function resizeGame() {
  if (S.screen === "game" && S.drive) {
    fitView();
    S.view.resize();
    S.view.render(S.drive, 1 / 60, getCamMode());
  } else if (preview && !preview.disposed) preview.resize();
}

const hud = (fn) => {
  if (S.drive) {
    fn(S.drive);
    updateHud(true);
  }
};
function stepCar(step) {
  sound.stopAudition?.();
  const list = CARS.map((c, i) => i).filter((i) => S.garageCategory === "tümü" || CARS[i].category === S.garageCategory);
  const at = Math.max(0, list.indexOf(S.garageIndex));
  S.garageIndex = list[(at + step + list.length) % list.length];
  drawPage(false);
  center(".cars", ".car-chip.on", true);
}

function act(id) {
  if (online.racing() && ["askReset", "doReset", "freeplay", "quickCar", "demo"].includes(id)) return toast("Yarış sırasında kapalı", "lock");
  const drive = S.drive,
    save = S.save,
    car = CARS[S.garageIndex];
  switch (id) {
    case "start":
      startLevel();
      break;
    case "launchMode":
      launchHubMode(S.hubMode);
      break;
    case "quickCar":
      quickCarModal();
      break;
    case "openGarageFromQuick":
      go("garage");
      break;

    case "backMode":
      if (drive?.course.mode && drive.course.mode !== "park") {
        S.hubMode = drive.course.mode;
        go("mode");
      } else go("levels");
      break;

    case "drawer":
      toggleDrawer();
      break;
    case "sigL":
      hud((d) => d.setSignal(1));
      break;
    case "sigR":
      hud((d) => d.setSignal(-1));
      break;
    case "hazard":
      hud((d) => d.toggleHazard());
      break;
    case "lights":
      hud((d) => {
        const on = d.toggleLights();
        toast(on ? "Uzun far" : "Kısa far", "bulb");
      });
      break;
    case "horn":
      if (drive) {
        const n = drive.honk();
        if (n > 0) toast(`${n} araç yol verdi`, "horn");
      }
      break;
    case "quests":
      questsModal();
      break;
    case "settings":
      settingsModal();
      break;
    case "help":
      helpModal();
      break;
    case "demo":
      wantDemo = true;
      retry();
      break;
    case "relearn":
      forgetSeen(S.hubMode === "drag" ? "drag-" : "race-");
      forgetSeen("nitro");
      forgetSeen("drift");
      toast("İpuçları yeniden gösterilecek", "help");
      break;
    case "nextEvent":
      if (S.result?.mode === "race") S.hub.raceTrackId = S.result.next;
      else S.hub.dragId = S.result.next;
      launchHubMode(S.hubMode = S.result.mode);
      break;
    case "records":
      recordsModal();
      break;
    case "prevCar":
      stepCar(-1);
      break;
    case "nextCar":
      stepCar(1);
      break;
    case "auditionEngine":
      sound.audition(tunedCar(car));
      break;
    case "equip":
    case "testEquip":
      if (id === "equip" ? save.owned.includes(car.id) : save.freeplay) {
        save.car = car.id;
        persist();
        drawPage(false);
        sound.fx("equip");
        toast(car.name, "car");
      }
      break;
    case "toggleSpoiler": {
      const mod = getMod(car.id);
      if (!mod.spoiler) {
        if (save.coins < 180) return needCoins(180);
        save.coins -= 180;
      }
      mod.spoiler = !mod.spoiler;
      persist();
      drawPage(false);
      sound.fx("equip");
      break;
    }
    case "creep":
      if (drive && S.screen === "game") {
        if (!drive.car.creepGear) return toast("Bu araçta yavaş vites yok", "snail");
        const on = drive.toggleCreep();
        updateHud(true);
        toast(on ? "Yavaş vites açık" : "Yavaş vites kapalı", "snail");
      }
      break;
    case "buy":
      if (save.owned.includes(car.id)) break;
      if (save.coins < car.price) return needCoins(car.price);
      openModal("buy", popups.buy(car));
      break;
    case "buyConfirm":
      if (S.dialog === "buy" && save.coins >= car.price && !save.owned.includes(car.id)) {
        save.coins -= car.price;
        save.owned.push(car.id);
        save.car = car.id;
        checkProgressAchievements();
        persist();
        closeDialog();
        drawPage(false);
        sound.fx("buy");
        burst($("#preview-stage"), "var(--mustard)", 18);
        toast(`${car.name} senin!`, "star");
      }
      break;
    case "edSave": {
      const clean = validateCustomBlueprint(S.editorDraft);
      if (!clean) break;
      S.editorDraft = clean;
      const idx = save.customCourses.findIndex((x) => x.id === clean.id);
      if (idx >= 0) save.customCourses[idx] = clean;
      else {
        if (save.customCourses.length >= 15) save.customCourses.shift();
        save.customCourses.push(clean);
      }
      persist();
      sound.fx("gate");
      toast("Kaydedildi", "save");
      break;
    }
    case "edTest": {
      const clean = validateCustomBlueprint(S.editorDraft);
      if (clean) startCourseObj(buildCustomCourse(clean, 900));
      break;
    }
    case "edClear":
      S.editorDraft = defaultEditorBlueprint();
      S.editorDraft.cones = [];
      S.editorDraft.obstacles = [];
      drawPage(false);
      sound.fx("pop");
      break;
    case "deleteCustom":
      save.customCourses = save.customCourses.filter((x) => x.id !== pendingDelete);
      persist();
      closeDialog();
      drawPage(false);
      toast("Silindi", "trash");
      break;
    case "pause":
      toggleDrawer(false);
      showPause();
      break;
    case "resume":
      resume();
      break;
    case "close":
      closeOrBack();
      break;
    case "retry":
      retry();
      break;
    case "nextLevel":
      if (S.result?.win && !S.result.isCustom) startLevel(nextCourse(S.result.i));
      break;
    case "freeplay":
      save.freeplay = !save.freeplay;
      persist();
      $('[data-action="freeplay"]')?.setAttribute("aria-checked", String(save.freeplay));
      if (S.screen !== "game") drawPage(false);
      toast(save.freeplay ? "Tüm parkurlar açık" : "Kariyer sırasına dönüldü", "lock");
      break;
    case "quit":
      go("home");
      break;
    case "careerDone":
      go("home");
      recordsModal();
      break;
    case "backResult":
      resultModal();
      break;
    case "camera":
      toggleCamera();
      break;
    case "fullscreen":
      full();
      break;
    case "askReset":
      openModal("reset", popups.reset());
      break;
    case "settingsBack":
      settingsModal(false);
      break;
    case "doReset":
      if (S.dialog === "reset") {
        const kept = save.settings;
        S.save = newSave();
        S.save.settings = kept;
        S.desiredLevel = 0;
        persist();
        go("home");
        toast("Kayıt sıfırlandı", "trash");
      }
      break;
    case "reload":
      location.reload();
      break;
  }
}

// ---- Events ----
const DATA = {
  relay: (v, b) => online.click(v, b),
  hubmode: (v) => openHubMode(v),
  rtrack: (v) => ((S.hub.raceTrackId = v), drawPage(false)),
  rdrag: (v) => ((S.hub.dragId = v), drawPage(false)),
  qcar(cid) {
    const car = CARS.find((c) => c.id === cid);
    if (!car || !(S.save.owned.includes(cid) || S.save.freeplay)) return;
    S.save.car = cid;
    persist();
    closeDialog(false);
    toast(car.name, "car");
    if (S.screen === "game" && S.drive) retry();
    else drawPage(false);
  },
  pick(key, b) {
    const s = S.save.settings;
    if (!["cameraMode", "camDist", "camHeight", "camShake", "quality"].includes(key)) return;
    s[key] = key === "quality" ? b.dataset.value : Number(b.dataset.value);
    if (key === "cameraMode") s.overview = s.cameraMode === 1;
    if (key === "quality") s.lowQuality = s.quality === "low";
    for (const o of b.parentElement.children) {
      o.classList.toggle("on", o === b);
      o.setAttribute("aria-pressed", String(o === b));
    }
    applyOptions();
    persist();
  },
  cam(v) {
    setCamMode(Number(v));
    toggleDrawer(false);
  },
  sgear: (v) => hud((d) => d.setGear(v)),
  upgrade(key) {
    const mod = getMod(CARS[S.garageIndex].id);
    const def = UPGRADE_DEFS.find((u) => u.key === key);
    if (!def) return;
    const lv = mod[def.key] || 0;
    if (lv >= def.max) return;
    const cost = def.prices[lv];
    if (S.save.coins < cost) return needCoins(cost);
    S.save.coins -= cost;
    mod[def.key] = lv + 1;
    const got = checkProgressAchievements();
    persist();
    drawPage(false);
    sound.fx("upgrade");
    burst($("#preview-stage"), "var(--teal)", 14);
    toast(got.length ? `Başarım: ${got[0].name}` : `${def.name} ${lv + 1}`, got.length ? "trophy" : "up");
  },
  paint(id) {
    const mod = getMod(CARS[S.garageIndex].id);
    const sw = PAINT_SWATCHES.find((x) => x.id === id);
    if (!sw || mod.paint === sw.hex) return;
    const cost = sw.hex === null ? 0 : sw.price;
    if (S.save.coins < cost) return needCoins(cost);
    S.save.coins -= cost;
    mod.paint = sw.hex;
    persist();
    drawPage(false);
    sound.fx("spray");
    burst($("#preview-stage"), sw.hex || "var(--cream)", 14);
  },
  rim(id) {
    const mod = getMod(CARS[S.garageIndex].id);
    const rm = RIM_STYLES.find((x) => x.id === id);
    if (!rm || mod.rim === rm.id) return;
    const cost = rm.id === "stock" ? 0 : rm.price;
    if (S.save.coins < cost) return needCoins(cost);
    S.save.coins -= cost;
    mod.rim = rm.id;
    persist();
    drawPage(false);
    sound.fx("rim");
  },
  claim(id) {
    const q = S.save.quests.items.find((x) => x.id === id);
    if (!q || q.progress < q.target || q.claimed) return;
    q.claimed = true;
    S.save.coins += q.reward;
    persist();
    sound.fx("quest");
    burst(document.querySelector(`[data-claim="${id}"]`), "var(--mustard)", 14);
    toast(`+${q.reward}`, "coin");
    openModal("quests", popups.quests(), true);
  },
  etool(v) {
    S.editorTool = v;
    editorInstance?.setTool(v);
    for (const el of $$("[data-etool]")) {
      el.classList.toggle("on", el.dataset.etool === v);
      el.setAttribute("aria-pressed", String(el.dataset.etool === v));
    }
    editorHint();
  },
  esize(v) {
    S.editorDraft.w = S.editorDraft.d = Number(v);
    S.editorDraft = validateCustomBlueprint(S.editorDraft);
    drawPage(false);
  },
  eweather(v) {
    S.editorDraft.weather = v;
    S.editorDraft = validateCustomBlueprint(S.editorDraft);
    drawPage(false);
  },
  customplay(id) {
    const bp = S.save.customCourses.find((x) => x.id === id);
    if (bp) startCourseObj(buildCustomCourse(bp, 900));
  },
  customedit(id) {
    const bp = S.save.customCourses.find((x) => x.id === id);
    if (bp) {
      S.editorDraft = JSON.parse(JSON.stringify(bp));
      go("editor");
    }
  },
  customdel(id) {
    pendingDelete = id;
    openModal(
      "confirm",
      `<div class="sheet-head"><h2 id="modal-title">Silinsin mi?</h2></div><div class="art">${icon("trash", 96)}</div><div class="row"><button class="btn big yes" data-action="close">${icon("close", 26)}Vazgeç</button><button class="btn big go" data-action="deleteCustom">${icon("trash", 28)}Sil</button></div>`,
    );
  },
  level(v, b) {
    const i = Number(v);
    if (isUnlocked(S.save, i)) return startLevel(i);
    b.classList.remove("shake");
    void b.offsetWidth;
    b.classList.add("shake");
    toast(`Önce ${courses[unlocked(S.save)].num}. parkur`, "lock");
    sound.fx("deny");
  },
  car(v) {
    sound.stopAudition?.();
    S.garageIndex = Number(v);
    drawPage(false);
  },
  cat(v) {
    S.garageCategory = v;
    if (v !== "tümü" && CARS[S.garageIndex]?.category !== v) {
      const first = CARS.findIndex((c) => c.category === v);
      if (first >= 0) S.garageIndex = first;
    }
    drawPage(false);
    center(".cars", ".car-chip.on");
  },
  gtab(v) {
    S.garageTab = v;
    drawPage(false);
    const p = $(".panel-body");
    if (p) p.scrollTop = 0;
  },
  lcat(v) {
    S.levelCategory = v;
    drawPage(false);
    const s = $("#level-scroll");
    if (s) s.scrollTop = 0;
  },
  switch(key, b) {
    if (!["sfx", "music", "overview", "simGear", "backupCam", "ghost", "friendGhosts", "reducedMotion", "lowQuality", "muted", "fps"].includes(key)) return;
    const s = S.save.settings;
    s[key] = !s[key];
    if (key === "overview") s.cameraMode = s.overview ? 1 : 0;
    b.setAttribute("aria-checked", String(s[key]));
    sound.apply();
    applyOptions();
    persist();
    const drive = S.drive;
    if (!drive || S.screen !== "game") return;
    if (key === "simGear" || key === "backupCam") {
      if (key === "simGear") drive.simGear = Boolean(s.simGear);
      mountHud(drive.course);
      fitView();
      S.view.resize();
      updateHud(true);
    }
    if (paused) S.view.render(drive, key === "overview" ? 0.2 : 0.016, getCamMode());
  },
};

const inputClass = (touch) => {
  if (root.classList.contains(touch ? "is-touch" : "is-keys")) return;
  root.classList.toggle("is-touch", touch);
  root.classList.toggle("is-keys", !touch);
  if (S.screen === "game") resizeGame();
};

// Buttons that make their own noise stay quiet here; the rest get a click that fits what they do.
function clickSound(b) {
  const d = b.dataset;
  if (d.paint || d.rim || d.upgrade || d.claim || d.level || /^(auditionEngine|buyConfirm|equip|testEquip|toggleSpoiler|horn|drawer)$/.test(d.action || "")) return;
  if (d.switch || d.action === "freeplay") return sound.fx("toggle", b.getAttribute("aria-checked") !== "true");
  if (d.pick || d.lcat || d.gtab || d.cat || d.car || d.rtrack || d.rdrag || d.etool || d.cam) return sound.fx("tab");
  sound.fx(b.classList.contains("back") || d.action === "close" || d.action === "settingsBack" ? "back" : "tap");
}
function crash() {
  if ($("#crash")) return;
  const el = document.createElement("div");
  el.id = "crash";
  el.setAttribute("role", "alert");
  el.innerHTML = `${icon("cone", 120)}<h2>Bir şeyler ters gitti</h2><button class="btn go big">${icon("retry", 28)}Yeniden aç</button>`;
  el.querySelector("button").onclick = () => location.reload();
  document.body.append(el);
}

function init() {
  root.classList.add(globalThis.matchMedia?.("(pointer: coarse)").matches ? "is-touch" : "is-keys");
  window.addEventListener("error", (e) => e.error && crash());
  onHoldTick((v) => sound.fx("hold", v));
  // Browsers only start audio from these; iOS in particular ignores a touch "pointerdown".
  for (const type of ["touchend", "pointerup", "click", "keydown"]) document.addEventListener(type, () => sound.unlock(), { capture: true, passive: true });
  applyOptions();
  drawPage();
  $("#splash")?.remove();
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!e.target.closest("#drawer, #btn-drawer")) toggleDrawer(false);
    if (!b || b.disabled || b.dataset.touch || b.closest("#crash")) return;
    sound.unlock();
    clickSound(b);
    if (b.dataset.nav) return PAGES[b.dataset.nav] && go(b.dataset.nav);
    if (b.dataset.action) return act(b.dataset.action);
    for (const key in b.dataset) if (DATA[key]) return DATA[key](b.dataset[key], b);
  });
  document.addEventListener("input", (e) => {
    const s = S.save.settings;
    if (e.target.id === "volume" || e.target.id === "music-volume") {
      const music = e.target.id === "music-volume";
      s[music ? "musicVolume" : "volume"] = clamp(Number(e.target.value) / 100, 0, 1);
      $(music ? "#music-value" : "#vol-value").textContent = "%" + e.target.value;
      sound.apply();
      persist();
    } else if (e.target.id === "ed-name") S.editorDraft.name = e.target.value;
  });
  $("#overlay").addEventListener("click", (e) => {
    if (e.target === $("#overlay") && S.dialog) closeOrBack();
  });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const typing = e.target.closest?.("input[type=text]");
    if (!typing) inputClass(false);
    const drive = S.drive;
    if (S.dialog) {
      if (e.code === "KeyR" && !e.repeat && (S.dialog === "result" || S.dialog === "pause")) {
        e.preventDefault();
        closeDialog(false);
        retry();
        return;
      }
      if (e.key === "Tab") {
        const btn = $$("#modal button:not(:disabled),#modal input:not(:disabled)");
        if (!btn.length) return;
        const first = btn[0],
          last = btn[btn.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      if (e.key === "Escape" && !e.repeat) {
        e.preventDefault();
        closeOrBack();
      }
      return;
    }
    if (S.screen === "game" && drive?.status === "run") {
      if (
        (drive.mode !== "park" &&
          (["KeyX", "ShiftLeft", "ShiftRight", "KeyN"].includes(e.code) || (!drive.simGear && e.code === "KeyE") || (drive.mode === "drag" && e.code === "KeyQ"))) ||
        ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)
      ) {
        e.preventDefault();
        if (!paused) {
          if (!keySet.has(e.code)) sound.unlock();
          if (drive.mode === "race" && e.code === "KeyX" && !e.repeat) nitroTogglePulse = true;
          keySet.add(e.code);
        }
        return;
      }
      if (e.repeat) return;
      const shortcut = {
        Escape: showPause,
        KeyP: showPause,
        KeyR: retry,
        KeyC: () => toggleCamera(1),
        KeyV: () => toggleCamera(-1),
        KeyZ: () => act("sigL"),
        KeyX: () => act("sigR"),
        KeyB: () => act("hazard"),
        KeyL: () => act("lights"),
        KeyH: () => act("horn"),
        KeyF: () => act("creep"),
        ShiftLeft: () => act("creep"),
        ShiftRight: () => act("creep"),
        // Online, E and Q lay the trap in hand; with manual gears they shift and G lays it.
        KeyQ: drive.simGear ? () => hud((d) => d.cycleGear(-1)) : online.racing() && online.useItem,
        KeyE: drive.simGear ? () => hud((d) => d.cycleGear(1)) : online.racing() && online.useItem,
        KeyG: online.racing() && online.useItem,
      }[e.code] || (/^Digit[1-5]$/.test(e.code) && (() => setCamMode(Number(e.code.slice(5)) - 1)));
      if (shortcut) {
        e.preventDefault();
        shortcut();
      }
      return;
    }
    if (typing || S.screen === "game") return;
    if (S.screen === "garage" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      stepCar(e.key === "ArrowLeft" ? -1 : 1);
    } else if ((S.screen === "home" || S.screen === "mode") && e.key === "Enter" && !e.repeat && !e.target.closest("button,a,input,select")) {
      e.preventDefault();
      if (S.screen === "mode") launchHubMode(S.hubMode);
      else startLevel();
    } else if (e.key === "Escape") $(".back")?.click();
  });
  document.addEventListener("keyup", (e) => keySet.delete(e.code));
  document.addEventListener("pointerdown", (e) => {
    // Fingers and pens use the on-screen pedals. A mouse pressing a pedal that is already shown must not
    // hide it from under the pointer.
    if (!(e.pointerType === "mouse" && e.target.closest("[data-touch]"))) inputClass(e.pointerType !== "mouse");
    const b = e.target.closest("[data-touch]");
    if (b) {
      if (paused || S.screen !== "game" || S.dialog) return;
      e.preventDefault();
      sound.unlock();
      b.setPointerCapture(e.pointerId);
      touchMap.set(e.pointerId, b.dataset.touch);
      if (b.dataset.touch === "item") online.useItem(); // here, not on click: a second finger fires no click
      b.classList.add("down");
      navigator.vibrate?.(8);
      return;
    }
    if (e.button === 0 && !paused && S.screen === "game" && !S.dialog && S.drive?.mode === "race" && e.target.closest("#viewport")) {
      sound.unlock();
      mouseNitro = true;
    }
  });
  const lift = (control) => {
    if (![...touchMap.values()].includes(control)) $(`[data-touch="${control}"]`)?.classList.remove("down");
  };
  // A thumb may slide between the two steering buttons or between pedals without lifting.
  document.addEventListener("pointermove", (e) => {
    const from = touchMap.get(e.pointerId);
    if (!from) return;
    const to = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-touch]");
    const next = to?.dataset.touch;
    const pair = (a, b) => [a, b].includes(from) && [a, b].includes(next);
    if (next && next !== from && (pair("left", "right") || pair("up", "down"))) {
      touchMap.set(e.pointerId, next);
      to.classList.add("down");
      lift(from);
    }
  });
  function release(e) {
    mouseNitro = false;
    if (!touchMap.has(e.pointerId)) return;
    const control = touchMap.get(e.pointerId);
    touchMap.delete(e.pointerId);
    lift(control);
  }
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("lostpointercapture", (e) => {
    if (e.target.matches?.("[data-touch]")) release(e);
  });
  document.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".game")) e.preventDefault();
  });
  window.addEventListener("resize", resizeGame);
  document.addEventListener("fullscreenchange", resizeGame);
  function autoPause() {
    clearInput();
    if (online.racing()) return; // the relay clock runs on; a pause sheet would only be in the way
    if (S.screen === "game" && !paused && S.drive?.status === "run") showPause();
  }
  window.addEventListener("blur", autoPause);
  document.addEventListener("visibilitychange", () => {
    sound.active = !document.hidden;
    sound.apply();
    if (document.hidden) autoPause();
  });
  window.addEventListener("pagehide", () => {
    sound.active = false;
    sound.apply();
    clearInput();
  });
  window.addEventListener("pageshow", () => {
    sound.active = !document.hidden;
    sound.apply();
  });
  if (new URLSearchParams(location.search).get("autostart") === "1") startLevel();
  online.init({
    go,
    drawPage,
    load: startCourseObj,
    openModal,
    closeDialog,
    showPause,
    pause: () => S.screen === "game" && pauseRun(),
    fit: resizeGame,
    toast,
    clearToast: () => $("#toast").classList.remove("show"),
    sound,
    screen: () => S.screen,
    view: () => S.view,
    drive: () => S.drive,
    // One more picture while the driving loop is stopped.
    redraw: () => S.drive && S.screen === "game" && !anim && S.view.render(S.drive, 0.016, getCamMode()),
  });
  if (globalThis.PARKSHIFT_TEST) Object.assign(globalThis.PARKSHIFT_TEST, { drive: () => S.drive, project: (x, y, z) => S.view.screenPoint?.(x, y, z) });
}
init();
