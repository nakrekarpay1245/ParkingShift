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
export function mapSVG(c, compact = false) {
  let { minX, maxX, minZ, maxZ } = c.box;
  const dest = c.goal,
    route = c.path
      .filter((p, j) => j % 4 === 0 || j === c.path.length - 1)
      .map((p, j) => (j ? "L" : "M") + p.x.toFixed(2) + " " + p.z.toFixed(2))
      .join(" ");
  const w = maxX - minX,
    hh = maxZ - minZ;
  const extras = [];
  if (c.water) {
    extras.push(
      `<rect x="${minX}" y="${c.water.minZ}" width="${w}" height="${c.water.maxZ - c.water.minZ}" fill="#3c829e" fill-opacity=".35"/>`,
    );
  }
  if (c.ice) {
    extras.push(
      `<rect x="${minX}" y="${minZ}" width="${w}" height="${hh}" fill="#9fdcff" fill-opacity=".14"/>`,
    );
  }
  if (c.decks) {
    for (const dk of c.decks) {
      extras.push(
        `<rect x="${dk.minX}" y="${dk.minZ}" width="${dk.maxX - dk.minX}" height="${dk.maxZ - dk.minZ}" rx=".4" fill="#9fb0a8" fill-opacity=".22" stroke="#b9c6be" stroke-width=".22"/>`,
      );
    }
  }
  if (c.ramps) {
    for (const rp of c.ramps) {
      extras.push(
        `<rect x="${rp.x - rp.w / 2}" y="${rp.z - rp.l / 2}" width="${rp.w}" height="${rp.l}" rx=".2" fill="#f5a623" fill-opacity=".34" stroke="#f5c542" stroke-width=".24"/>`,
      );
    }
  }
  if (c.elevators) {
    for (const el of c.elevators) {
      extras.push(
        `<rect x="${el.x - el.w / 2}" y="${el.z - el.l / 2}" width="${el.w}" height="${el.l}" rx=".2" fill="#f5c542" fill-opacity=".24" stroke="#f5c542" stroke-width=".28" stroke-dasharray=".8 .5"/>`,
      );
    }
  }
  if (c.ferries) {
    for (const f of c.ferries) {
      extras.push(
        `<rect x="${f.x1 - f.w / 2}" y="${f.z1 - f.l / 2}" width="${f.w}" height="${f.l}" rx=".3" fill="#e9c56a" fill-opacity=".3" stroke="#e9c56a" stroke-width=".25"/>`,
      );
    }
  }
  if (c.conveyors) {
    for (const cv of c.conveyors) {
      extras.push(
        `<rect x="${cv.x - cv.w / 2}" y="${cv.z - cv.l / 2}" width="${cv.w}" height="${cv.l}" fill="#58d4ff" fill-opacity=".18" stroke="#58d4ff" stroke-width=".2"/>`,
      );
    }
  }
  if (c.turntables) {
    for (const tt of c.turntables) {
      extras.push(
        `<circle cx="${tt.x}" cy="${tt.z}" r="${tt.r}" fill="#e9c56a" fill-opacity=".16" stroke="#e9c56a" stroke-width=".24" stroke-dasharray="1.1 .7"/>`,
      );
    }
  }
  if (c.obstacles) {
    for (const ob of c.obstacles) {
      if (ob.round) {
        extras.push(
          `<circle cx="${ob.x}" cy="${ob.z}" r="${ob.w / 2}" fill="currentColor" fill-opacity=".42"/>`,
        );
      } else {
        extras.push(
          `<rect x="${ob.x - ob.w / 2}" y="${ob.z - ob.l / 2}" width="${ob.w}" height="${ob.l}" rx=".18" fill="currentColor" fill-opacity=".42"/>`,
        );
      }
    }
  }
  if (c.gates) {
    for (const g of c.gates) {
      extras.push(
        `<line x1="${g.x1}" y1="${g.z1}" x2="${g.x2}" y2="${g.z2}" stroke="${g.color || "#f5a623"}" stroke-width=".65" stroke-linecap="round"/>`,
      );
    }
  }
  if (c.buttons) {
    for (const b of c.buttons) {
      extras.push(
        `<circle cx="${b.x}" cy="${b.z}" r="${b.r * 0.75}" fill="${b.color || "#f5c542"}" fill-opacity=".8"/>`,
      );
    }
  }
  if (c.traffic) {
    for (const t of c.traffic) {
      const p0 = t.path[0];
      extras.push(
        `<circle cx="${p0.x}" cy="${p0.z}" r=".9" fill="#ff7d4d" fill-opacity=".75"/>`,
      );
    }
  }
  if (c.balloons) {
    extras.push(
      `<circle cx="${dest.x}" cy="${dest.z + 6}" r="1.4" fill="#ff6f91" fill-opacity=".45" stroke="#ff96ad" stroke-width=".25"/>`,
    );
  }
  if (c.washZone) {
    const wz = c.washZone;
    extras.push(
      `<rect x="${wz.x - wz.w / 2}" y="${wz.z - wz.l / 2}" width="${wz.w}" height="${wz.l}" fill="#58d4ff" fill-opacity=".28"/>`,
    );
  }
  if (c.chargeZone) {
    const cz = c.chargeZone;
    extras.push(
      `<circle cx="${cz.x}" cy="${cz.z}" r="${cz.r * 0.7}" fill="#62f295" fill-opacity=".45"/>`,
    );
  }
  if (c.photoZones) {
    for (const pz of c.photoZones) {
      extras.push(
        `<circle cx="${pz.x}" cy="${pz.z}" r="${pz.r * 0.65}" fill="#ffe270" fill-opacity=".45"/>`,
      );
    }
  }
  if (c.barrels) {
    for (const br of c.barrels) {
      extras.push(
        `<circle cx="${br.x}" cy="${br.z}" r=".75" fill="#7ec8e3" fill-opacity=".7"/>`,
      );
    }
  }
  if (c.bumps) {
    for (const bm of c.bumps) {
      extras.push(
        `<rect x="${bm.x - bm.w / 2}" y="${bm.z - bm.l / 2}" width="${bm.w}" height="${bm.l}" fill="#f5c542" fill-opacity=".4"/>`,
      );
    }
  }
  if (c.repairZone) {
    const rz = c.repairZone;
    extras.push(
      `<rect x="${rz.x - rz.w / 2}" y="${rz.z - rz.l / 2}" width="${rz.w}" height="${rz.l}" rx=".3" fill="#4de8a2" fill-opacity=".3" stroke="#4de8a2" stroke-width=".22"/>`,
    );
  }
  if (c.valetPoints) {
    for (const vp of c.valetPoints) {
      extras.push(
        `<circle cx="${vp.x}" cy="${vp.z}" r="${(vp.r || 2) * 0.65}" fill="#58d4ff" fill-opacity=".35" stroke="#58d4ff" stroke-width=".25"/>`,
      );
    }
  }
  if (c.oilPatches) {
    for (const op of c.oilPatches) {
      extras.push(
        `<circle cx="${op.x}" cy="${op.z}" r="${op.r || 2.4}" fill="#1a222e" fill-opacity=".65" stroke="#5278a8" stroke-width=".18"/>`,
      );
    }
  }
  if (c.boostPads) {
    for (const bp of c.boostPads) {
      extras.push(
        `<rect x="${bp.x - (bp.w || 3.4) / 2}" y="${bp.z - (bp.l || 4) / 2}" width="${bp.w || 3.4}" height="${bp.l || 4}" rx=".25" fill="#b6ff3b" fill-opacity=".42" stroke="#d5fc61" stroke-width=".2"/>`,
      );
    }
  }
  if (c.parkedCars) {
    for (const pc of c.parkedCars) {
      const pw = pc.width || 1.9,
        pl = pc.length || 4.4,
        deg = (-(pc.h || 0) * 180) / Math.PI;
      extras.push(
        `<rect x="${-pw / 2}" y="${-pl / 2}" width="${pw}" height="${pl}" rx=".35" transform="translate(${pc.x} ${pc.z}) rotate(${deg})" fill="#8e9ba6" fill-opacity=".55" stroke="#cfd8df" stroke-width=".16"/>`,
      );
    }
  }
  const sc = Math.max(1, Math.max(w, hh) / 42);
  if (c.sweepers) {
    for (const sw of c.sweepers) {
      extras.push(
        `<line x1="${sw.x}" y1="${sw.z - (sw.len || 5.5) * 0.45}" x2="${sw.x}" y2="${sw.z + (sw.len || 5.5) * 0.45}" stroke="#f07c29" stroke-width="${(0.5 * sc).toFixed(2)}" stroke-linecap="round"/>`,
      );
    }
  }
  if (c.coinPickups) {
    for (const cp of c.coinPickups) {
      extras.push(
        `<circle cx="${cp.x}" cy="${cp.z}" r="${(0.75 * sc).toFixed(2)}" fill="#ffd94a" fill-opacity=".88"/>`,
      );
    }
  }
  const roadLayer = c.plaza
    ? `<rect x="${minX + 0.5}" y="${minZ + 0.5}" width="${w - 1}" height="${hh - 1}" rx=".8" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".22" stroke-width="${(0.24 * sc).toFixed(2)}"/>`
    : `<g fill="none"><path d="${route}" stroke="currentColor" stroke-opacity=".15" stroke-width="${2 * c.half}"/><path d="${route}" stroke="currentColor" stroke-opacity=".8" stroke-width="${(0.27 * sc).toFixed(2)}" stroke-dasharray="1.1 1.1"/></g>`;
  return `<svg class="course-map${compact ? " compact" : ""}" viewBox="${minX - 1} ${minZ - 1} ${w + 2} ${hh + 2}" aria-hidden="true">${roadLayer}${extras.join("")}${c.cones.map((o) => `<circle cx="${o.x.toFixed(2)}" cy="${o.z.toFixed(2)}" r="${(0.27 * sc).toFixed(2)}" fill="currentColor" opacity=".72"/>`).join("")}<g transform="translate(${dest.x} ${dest.z}) rotate(${(-dest.h * 180) / Math.PI})"><rect x="${-dest.width / 2}" y="${-dest.length / 2}" width="${dest.width}" height="${dest.length}" rx=".1" fill="#d5fc54" fill-opacity=".22" stroke="#d5fc54" stroke-width="${(0.38 * sc).toFixed(2)}"/></g><g transform="scale(${sc.toFixed(2)})"><path d="M 0 -1.4 L .98 1.1 L 0 .7 L -.98 1.1 Z" fill="#e2ff8c"/></g></svg>`;
}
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
