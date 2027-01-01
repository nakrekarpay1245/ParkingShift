// Coordinates are metres; heading zero points along +z. A positive turn bends right.
import { CARS } from "./cars.js";
export { CARS };
import { LEVELS } from "./levels.js";
import { ROUTES } from "./routes.js";
import {
  ACHIEVEMENTS,
  RIM_STYLES,
  PAINT_SWATCHES,
  defaultCarMod,
  generateDailyQuests,
  todayStamp,
} from "./tuning.js";
import { validateCustomBlueprint } from "./editor.js";
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DEG = Math.PI / 180;
export function buildLevel(def, i) {
  const [minX, maxX, minZ, maxZ] = def.box;
  const [gx, gz, gdeg, gw = 4, gl = 7.2] = def.goal;
  const goal = { x: gx, z: gz, h: gdeg * DEG, width: gw, length: gl, y: def.goalY || 0, oneWay: Boolean(def.oneWay) };
  const distance = Math.max(1, Math.hypot(gx, gz));
  const path = [{ x: 0, z: 0, h: Math.PI, d: 0 }, { x: gx, z: gz, h: goal.h, d: distance }];
  const route = ROUTES[def.id] || null;
  const at = (s) => ({ x: (gx * s) / distance, z: (gz * s) / distance, h: Math.PI, d: s });
  return {
    ...def,
    i,
    num: i + 1,
    mech: def.buttons ? "gate" : def.trailer ? "trailer" : "classic",
    district: def.district || "mahalle",
    plaza: true,
    campaign: true,
    half: (maxX - minX) * 0.44,
    box: { minX, maxX, minZ, maxZ },
    goal,
    path,
    at,
    distance,
    segments: [[Math.round(distance)]],
    startX: 0,
    startZ: 0,
    startH: Math.PI,
    reverse: Boolean(def.reverse),
    obstacles: def.obstacles || [],
    cones: (def.cones || []).map((c, id) => ({ ...c, id, r: 0.27 })),
    parkedCars: def.parked || [],
    oilPatches: def.oil || [],
    ramps: def.ramps || [],
    decks: def.decks || [],
    bumps: def.bumps || [],
    par: route?.par ?? 60,
    route,
  };
}
export const courses = LEVELS.map(buildLevel);
export const ORDER = courses.map((c) => c.i);
export const nextCourse = (i) => Math.min(courses.length - 1, i + 1);
export const unlocked = (s) => {
  const n = s.records.findIndex((r) => !(r.stars > 0));
  return n < 0 ? courses.length - 1 : n;
};
export const isUnlocked = (s, i) =>
  Boolean(s.freeplay || s.records[i]?.stars > 0 || i === unlocked(s));
export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  let m = Math.floor(sec / 60),
    s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${Math.floor(sec * 10) % 10}`;
}
export function newSave() {
  return {
    version: 2,
    coins: 0,
    owned: ["volt"],
    car: "volt",
    selected: 0,
    freeplay: false,
    records: Array.from({ length: courses.length }, () => ({
      stars: 0,
      time: null,
    })),
    attempts: 0,
    parks: 0,
    mods: {},
    achievements: [],
    quests: generateDailyQuests(),
    ghosts: {},
    customCourses: [],
    race: {},
    drag: {},
    simRev: SIM_REV,
    settings: {
      sfx: true,
      music: true,
      audio: 2,
      muted: false,
      volume: 0.7,
      overview: false,
      cameraMode: 0,
      camDist: 1,
      camHeight: 1,
      camShake: 1,
      quality: "auto",
      simGear: false,
      backupCam: true,
      ghost: true,
      friendGhosts: true,
      musicVolume: 0.6,
      reducedMotion: false,
      lowQuality: false,
      fps: false,
    },
  };
}
// Ghost laps are the only large save data: keep the newest ones.
export function pruneGhosts(ghosts, max = 30) {
  const keys = Object.keys(ghosts).sort((a, b) => (ghosts[b].at || 0) - (ghosts[a].at || 0));
  for (const k of keys.slice(max)) delete ghosts[k];
  return ghosts;
}
/** Bumped when race or drag physics change enough to make stored times meaningless. */
export const SIM_REV = 2;
export function validateSave(raw) {
  let s = newSave();
  if (!raw || (raw.version !== 1 && raw.version !== 2)) return s;
  // Version 1 belongs to the old campaign: keep what the player owns, drop progress and ghosts.
  if (raw.version === 1) raw = { ...raw, records: null, ghosts: null, selected: 0, race: null, drag: null };
  const integer = (v, max = 1e9) =>
    Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0;
  s.coins = integer(raw.coins);
  s.freeplay = Boolean(raw.freeplay);
  if (Array.isArray(raw.owned)) {
    for (const id of raw.owned) {
      if (id !== "volt" && CARS.some((c) => c.id === id) && !s.owned.includes(id))
        s.owned.push(id);
    }
  }
  s.car =
    s.owned.includes(raw.car) ||
    (s.freeplay && CARS.some((c) => c.id === raw.car))
      ? raw.car
      : "volt";
  for (let i = 0; i < courses.length; i++) {
    let r = raw.records?.[i];
    if (!r || typeof r !== "object") continue;
    s.records[i] = {
      stars: integer(r.stars, 3),
      time: Number.isFinite(r.time) && r.time > 0 ? r.time : null,
    };
  }
  s.selected = clamp(integer(raw.selected), 0, courses.length - 1);
  if (!isUnlocked(s, s.selected)) s.selected = unlocked(s);
  // Times from older race/drag physics can't be compared with new ones: keep the stars, forget the times.
  const oldTimes = raw.simRev !== SIM_REV;
  for (const key of ["race", "drag"])
    for (const [id, r] of Object.entries(raw[key] && typeof raw[key] === "object" ? raw[key] : {}).slice(0, 20))
      if (r && typeof r === "object")
        s[key][String(id)] = { stars: integer(r.stars, 3), time: !oldTimes && Number.isFinite(r.time) && r.time > 0 ? r.time : null };
  s.attempts = integer(raw.attempts);
  s.parks = integer(raw.parks);

  if (raw.mods && typeof raw.mods === "object") {
    const validRims = new Set(RIM_STYLES.map((r) => r.id));
    const validPaints = new Set(PAINT_SWATCHES.map((p) => p.hex).filter(Boolean));
    for (const [cid, m] of Object.entries(raw.mods)) {
      if (!CARS.some((c) => c.id === cid) || !m || typeof m !== "object") continue;
      const base = defaultCarMod();
      base.engine = integer(m.engine, 3);
      base.brake = integer(m.brake, 3);
      base.tire = integer(m.tire, 3);
      base.tech = integer(m.tech, 3);
      base.paint = validPaints.has(m.paint) ? m.paint : null;
      base.rim = validRims.has(m.rim) ? m.rim : "stock";
      base.spoiler = Boolean(m.spoiler);
      s.mods[cid] = base;
    }
  }

  if (Array.isArray(raw.achievements)) {
    const validAch = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const id of raw.achievements) {
      if (validAch.has(id) && !s.achievements.includes(id)) s.achievements.push(id);
    }
  }

  const today = todayStamp();
  if (raw.quests && raw.quests.date === today && Array.isArray(raw.quests.items)) {
    const base = generateDailyQuests(today);
    s.quests = {
      date: today,
      items: base.items.map((def, idx) => {
        const rq = raw.quests.items.find((x) => x?.id === def.id) || raw.quests.items[idx];
        return {
          ...def,
          progress: rq ? clamp(Number(rq.progress) || 0, 0, def.target * 10) : 0,
          claimed: Boolean(rq?.claimed),
        };
      }),
    };
  }

  if (raw.ghosts && typeof raw.ghosts === "object") {
    for (const [k, ghost] of Object.entries(raw.ghosts)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || idx >= courses.length) continue;
      // The game stores {time, car, samples}; a bare sample array is also accepted.
      const list = Array.isArray(ghost) ? ghost : ghost?.samples;
      if (!Array.isArray(list)) continue;
      const clean = [];
      for (let j = 0; j < Math.min(1500, list.length); j++) {
        const pt = list[j];
        if (
          Array.isArray(pt) &&
          pt.length >= 5 &&
          pt.slice(0, 5).every((v) => Number.isFinite(v))
        ) {
          clean.push([+pt[0].toFixed(2), +pt[1].toFixed(2), +pt[2].toFixed(2), +pt[3].toFixed(2), +pt[4].toFixed(3)]);
        }
      }
      if (clean.length >= 2)
        s.ghosts[String(idx)] = {
          time: Number.isFinite(ghost.time) ? ghost.time : null,
          car: typeof ghost.car === "string" ? ghost.car : "volt",
          at: Number.isFinite(ghost.at) ? ghost.at : 0,
          samples: clean,
        };
    }
    pruneGhosts(s.ghosts);
  }

  if (Array.isArray(raw.customCourses)) {
    for (const rawBp of raw.customCourses.slice(0, 15)) {
      const bp = validateCustomBlueprint(rawBp);
      if (bp) s.customCourses.push(bp);
    }
  }


  if (raw.settings) {
    for (let k of ["sfx", "music", "overview", "simGear", "backupCam", "ghost", "friendGhosts", "reducedMotion", "lowQuality", "muted", "fps"])
      if (typeof raw.settings[k] === "boolean") s.settings[k] = raw.settings[k];
    for (const [k, lo, hi] of [["camDist", 0.8, 1.3], ["camHeight", 0.75, 1.35], ["camShake", 0, 1]])
      if (Number.isFinite(raw.settings[k])) s.settings[k] = clamp(raw.settings[k], lo, hi);
    if (["auto", "low", "medium", "high"].includes(raw.settings.quality)) s.settings.quality = raw.settings.quality;
    else if (raw.settings.lowQuality === true) s.settings.quality = "low";
    if (Number.isFinite(raw.settings.volume))
      s.settings.volume = clamp(raw.settings.volume, 0, 1);
    if (Number.isFinite(raw.settings.musicVolume))
      s.settings.musicVolume = clamp(raw.settings.musicVolume, 0, 1);
    // Before audio 2 the effects slider was a master volume: keep both as loud as the player had them.
    if (raw.settings.audio !== 2 && Number.isFinite(raw.settings.volume)) {
      const old = clamp(raw.settings.volume, 0, 1) / 0.44;
      s.settings.volume = clamp(old * 0.7, 0, 1);
      s.settings.musicVolume = clamp(s.settings.musicVolume * old, 0, 1);
      // Music used to be off by default; the new score starts on, and the switch still turns it off.
      s.settings.music = true;
    }
    if (Number.isFinite(raw.settings.cameraMode))
      s.settings.cameraMode = clamp(Math.floor(raw.settings.cameraMode), 0, 5);
    else if (s.settings.overview) s.settings.cameraMode = 1;
  }
  return s;
}
// Index of the career frontier: the first course in play order without stars.
const sum = (list) => list.reduce((a, r) => a + r.stars, 0);
export const starCount = (s) => sum(s.records) + sum(Object.values(s.race || {})) + sum(Object.values(s.drag || {}));
export const completion = (s) => s.records.filter((r) => r.stars > 0).length;
