// Coordinates are metres; heading zero points along +z. A positive turn bends right.
import { CARS } from "./cars.js";
export { CARS };
import { buildExtraCourses } from "./levels.js";
import {
  ACHIEVEMENTS,
  RIM_STYLES,
  PAINT_SWATCHES,
  defaultCarMod,
  generateDailyQuests,
  todayStamp,
} from "./tuning.js";
import { validateCustomBlueprint } from "./editor.js";
// Straight sections [length]; arcs [degrees to the right, radius].
const specs = [
  ["İlk temas", 1, 3.65, [[15]], "Düz ilerle. Yeşil alanda fren yapıp dur."],
  [
    "Sağ köşe",
    1,
    3.65,
    [[6], [90, 7], [8]],
    "İlk virajını düşük hızla al, çıkışta hedefe hizalan.",
  ],
  [
    "Sol kavis",
    1,
    3.45,
    [[5], [-110, 7], [8]],
    "Sola geniş bir yay çiz. Arka tekerlerin dubalardan uzak kalsın.",
  ],
  [
    "Çift dönüş",
    2,
    3.35,
    [[5], [66, 6.8], [3], [-66, 6.8], [6]],
    "İki viraj arasında direksiyonu düzelt.",
  ],
  [
    "U dönüşü",
    2,
    3.4,
    [[8], [-180, 6.4], [9]],
    "Yarım tur dönerek başlangıca paralel park et.",
  ],
  [
    "Şikan",
    2,
    3.15,
    [[4], [48, 6.1], [-96, 6.1], [48, 6.1], [6]],
    "Kısa sağ-sol dönüşlerde gazı ölçülü kullan.",
  ],
  [
    "Geri yanaşma",
    2,
    3.45,
    [[5], [35, 8], [7]],
    "S ile geri sür. Bu parkurda hedefe geri viteste gir.",
  ],
  [
    "Dar geçit",
    3,
    2.85,
    [[6], [-90, 5.8], [5], [90, 5.8], [7]],
    "Burada payın az. Viraja girmeden yavaşla.",
  ],
  [
    "Firkete",
    3,
    3.05,
    [[5], [155, 6.0], [4], [-77, 6.2], [7]],
    "Keskin virajın dışından gir, içeriden çık.",
  ],
  [
    "Ustalık sınavı",
    3,
    2.95,
    [[4], [78, 6.1], [3], [-140, 6.6], [5], [90, 5.9], [7]],
    "Üç virajı birleştir. Son park yerinde ustalığını göster.",
  ],
];
export const difficulty = ["", "Başlangıç", "Orta", "İleri"];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function makeCourse(i) {
  const [name, diff, half, segments, hint] = specs[i];
  let x = 0,
    z = 0,
    h = Math.PI,
    d = 0;
  const path = [{ x, z, h, d }];
  for (const seg of segments) {
    const arc = seg.length === 2,
      angle = arc ? (-seg[0] * Math.PI) / 180 : 0,
      len = arc ? Math.abs(angle) * seg[1] : seg[0];
    const steps = Math.ceil(len / 0.27),
      ds = len / steps,
      dh = angle / steps;
    for (let j = 0; j < steps; j++) {
      x += Math.sin(h + dh / 2) * ds;
      z += Math.cos(h + dh / 2) * ds;
      h += dh;
      d += ds;
      path.push({ x, z, h, d });
    }
  }
  const goal = {
    x,
    z,
    h,
    width: i === 0 ? 3.95 : i < 5 ? 3.7 : 3.55,
    length: i < 3 ? 7.15 : 6.8,
    y: 0,
  };
  const at = (s) => {
    if (s <= 0) return { x: 0, z: -s, h: Math.PI, d: s };
    if (s >= d)
      return {
        x: x + Math.sin(h) * (s - d),
        z: z + Math.cos(h) * (s - d),
        h,
        d: s,
      };
    let lo = 0,
      hi = path.length - 1;
    while (hi - lo > 1) {
      let m = (hi + lo) >> 1;
      if (path[m].d < s) lo = m;
      else hi = m;
    }
    let a = path[lo],
      b = path[hi],
      t = (s - a.d) / (b.d - a.d);
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      h: a.h + (b.h - a.h) * t,
      d: s,
    };
  };
  const cones = [];
  let n = Math.ceil((d + 6.5) / 2.4);
  for (let j = 0; j <= n; j++) {
    let p = at(-3.15 + ((d + 6.5) * j) / n);
    for (const side of [-1, 1]) {
      let cx = p.x + Math.cos(p.h) * half * side,
        cz = p.z - Math.sin(p.h) * half * side;
      if (cones.every((c) => Math.hypot(cx - c.x, cz - c.z) > 0.96))
        cones.push({ x: cx, z: cz, id: cones.length, r: 0.27 });
    }
  }
  let xs = cones.map((c) => c.x),
    zs = cones.map((c) => c.z);
  const box = {
    minX: Math.min(...xs) - 4.3,
    maxX: Math.max(...xs) + 4.3,
    minZ: Math.min(...zs) - 4.1,
    maxZ: Math.max(...zs) + 4.1,
  };
  return {
    i,
    name,
    diff,
    mech: "classic",
    half,
    path,
    segments,
    hint,
    goal,
    cones,
    box,
    at,
    distance: d,
    reverse: i === 6,
  };
}
export const courses = [
  ...specs.map((_, i) => makeCourse(i)),
  ...buildExtraCourses(specs.length),
];

// Career play order. Indices stay the permanent course identity (saves and ghosts
// are keyed by them); only the order of play and the shown number follow this list.
// The three hard classic corridors and the early trailer finals move to the start of
// the hard block so new players meet one mechanic at a time before them.
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
export const ORDER = [
  ...span(0, 6),
  ...span(10, 63),
  ...span(68, 93),
  ...span(7, 9),
  ...span(64, 67),
  ...span(94, courses.length - 1),
];
ORDER.forEach((i, pos) => (courses[i].num = pos + 1));
export const nextCourse = (i) => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(i) + 1)];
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
    version: 1,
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
    hubStats: {
      raceWins: 0,
      dragBest: null,
      stuntBest: 0,
      deliveries: 0,
    },
    settings: {
      sfx: true,
      music: false,
      volume: 0.44,
      overview: false,
      cameraMode: 0,
      simGear: false,
      backupCam: true,
      ghost: true,
      musicVolume: 0.6,
      reducedMotion: false,
      lowQuality: false,
    },
  };
}
// Ghost laps are the only large save data: keep the newest ones.
export function pruneGhosts(ghosts, max = 30) {
  const keys = Object.keys(ghosts).sort((a, b) => (ghosts[b].at || 0) - (ghosts[a].at || 0));
  for (const k of keys.slice(max)) delete ghosts[k];
  return ghosts;
}
export function validateSave(raw) {
  let s = newSave();
  if (!raw || raw.version !== 1) return s;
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

  if (raw.hubStats && typeof raw.hubStats === "object") {
    s.hubStats.raceWins = integer(raw.hubStats.raceWins);
    s.hubStats.dragBest =
      Number.isFinite(raw.hubStats.dragBest) && raw.hubStats.dragBest > 0
        ? +raw.hubStats.dragBest.toFixed(2)
        : null;
    s.hubStats.stuntBest = integer(raw.hubStats.stuntBest);
    s.hubStats.deliveries = integer(raw.hubStats.deliveries);
  }

  if (raw.settings) {
    for (let k of ["sfx", "music", "overview", "simGear", "backupCam", "ghost", "reducedMotion", "lowQuality"])
      if (typeof raw.settings[k] === "boolean") s.settings[k] = raw.settings[k];
    if (Number.isFinite(raw.settings.volume))
      s.settings.volume = clamp(raw.settings.volume, 0, 1);
    if (Number.isFinite(raw.settings.musicVolume))
      s.settings.musicVolume = clamp(raw.settings.musicVolume, 0, 1);
    if (Number.isFinite(raw.settings.cameraMode))
      s.settings.cameraMode = clamp(Math.floor(raw.settings.cameraMode), 0, 5);
    else if (s.settings.overview) s.settings.cameraMode = 1;
  }
  return s;
}
// Index of the career frontier: the first course in play order without stars.
export function unlocked(s) {
  if (s.freeplay) return courses.length - 1;
  const first = ORDER.find((i) => !s.records[i]?.stars);
  return first === undefined ? courses.length - 1 : first;
}
export const starCount = (s) => s.records.reduce((a, r) => a + r.stars, 0);
export const completion = (s) => s.records.filter((r) => r.stars > 0).length;
