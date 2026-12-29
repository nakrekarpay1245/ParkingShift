// The five race circuits: smooth closed splines with fast spatial terrain queries.
import { clamp } from "./course.js";

function catmullRom1D(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function wrapAngle(a) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export const RACE_TRACK_DEFS = [
  {
    id: "midye",
    index: 1,
    name: "Midye Koyu",
    subtitle: "Geniş koy halkası ve tek bir keskin burun. Virajdan önce fren.",
    diff: 1,
    halfW: 9.2,
    defaultWeather: "clear",
    biome: "coastal",
    elevationTag: "Sahil düzü",
    straightTag: "Tek keskin burun",
    laps: 2,
    // Fixed rival figures: they never depend on the player's car or position.
    rivals: { speed: [19.5, 20.8, 22.0], accel: 8.2, brake: 15, grip: 1.0, nitro: 0 }, // the first gate car has none either
    knots: [{ x: 0, z: 30, y: 0 }, { x: 0, z: -40, y: 0 }, { x: 10, z: -86, y: 0.3 }, { x: 46, z: -104, y: 1.4 }, { x: 78, z: -82, y: 2 }, { x: 72, z: -44, y: 1.4 }, { x: 84, z: -6, y: 0.8 }, { x: 106, z: 26, y: 0.4 }, { x: 96, z: 66, y: 0 }, { x: 56, z: 80, y: 0 }, { x: 14, z: 66, y: 0 }],
  },
  {
    id: "pazar",
    index: 2,
    name: "Pazar Kestirmesi",
    subtitle: "Sokak köşeleri ve sıkışık bir şikan. Geç fren yerleri sollama fırsatı.",
    diff: 2,
    halfW: 8.2,
    defaultWeather: "clear",
    biome: "city",
    elevationTag: "Üst geçit",
    straightTag: "Dik köşeler",
    laps: 2,
    // Fixed rival figures: they never depend on the player's car or position.
    rivals: { speed: [21.6, 23, 24.2], accel: 9.6, brake: 17, grip: 1.05 },
    knots: [{ x: 0, z: 40, y: 0 }, { x: 0, z: -30, y: 0 }, { x: -2, z: -74, y: 0 }, { x: -24, z: -92, y: 0 }, { x: -66, z: -94, y: 1 }, { x: -100, z: -90, y: 3 }, { x: -112, z: -64, y: 4 }, { x: -92, z: -44, y: 3 }, { x: -78, z: -22, y: 1 }, { x: -96, z: 2, y: 0 }, { x: -132, z: 8, y: 0 }, { x: -148, z: 34, y: 0 }, { x: -134, z: 66, y: 0 }, { x: -92, z: 74, y: 0 }, { x: -30, z: 76, y: 0 }, { x: -6, z: 68, y: 0 }],
  },
  {
    id: "testere",
    index: 3,
    name: "Testere Boğazı",
    subtitle: "Üç dişli boğaz: firketeler arasında kısa düzlükler. Drift burada nitro doldurur.",
    diff: 3,
    halfW: 8.0,
    defaultWeather: "clear",
    biome: "canyon",
    elevationTag: "Dağ tırmanışı",
    straightTag: "Üç firkete",
    laps: 2,
    // Fixed rival figures: they never depend on the player's car or position.
    rivals: { speed: [24.6, 26.2, 27.6], accel: 11, brake: 19, grip: 1.1 },
    knots: [{ x: 0, z: 30, y: 0 }, { x: 0, z: -50, y: 0 }, { x: -4, z: -104, y: 1 }, { x: -30, z: -124, y: 3 }, { x: -58, z: -106, y: 5 }, { x: -62, z: -66, y: 7 }, { x: -72, z: -36, y: 8 }, { x: -98, z: -30, y: 9 }, { x: -118, z: -52, y: 10 }, { x: -122, z: -112, y: 12 }, { x: -144, z: -142, y: 13 }, { x: -182, z: -132, y: 12 }, { x: -190, z: -92, y: 10 }, { x: -190, z: 20, y: 5 }, { x: -176, z: 70, y: 3 }, { x: -134, z: 88, y: 2 }, { x: -60, z: 92, y: 1 }, { x: -12, z: 72, y: 0 }],
  },
  {
    id: "gece",
    index: 4,
    name: "Gece Köprüsü",
    subtitle: "İki upuzun düzlük, iki firkete. Nitroyu sollamaya sakla.",
    diff: 4,
    halfW: 9.4,
    defaultWeather: "night",
    biome: "viaduct",
    elevationTag: "Körfez köprüsü",
    straightTag: "Upuzun düzlükler",
    laps: 2,
    // Fixed rival figures: they never depend on the player's car or position.
    rivals: { speed: [27.6, 29, 30.4], accel: 12.5, brake: 22, grip: 1.15 },
    knots: [{ x: 0, z: 70, y: 0 }, { x: 0, z: -30, y: 1 }, { x: 0, z: -130, y: 6 }, { x: 2, z: -200, y: 10 }, { x: 24, z: -236, y: 11 }, { x: 62, z: -240, y: 11 }, { x: 88, z: -212, y: 10 }, { x: 86, z: -150, y: 8 }, { x: 64, z: -96, y: 6 }, { x: 66, z: -40, y: 6 }, { x: 90, z: 10, y: 5 }, { x: 90, z: 90, y: 2 }, { x: 76, z: 134, y: 0 }, { x: 38, z: 150, y: 0 }, { x: 8, z: 126, y: 0 }],
  },
  {
    id: "zirve",
    index: 5,
    name: "Karlı Zirve",
    subtitle: "Yağmurlu dağ pisti: yonca virajları, dar boğaz, uzun iniş. Şampiyonluk yarışı.",
    diff: 5,
    halfW: 8.8,
    defaultWeather: "rain",
    biome: "gp",
    elevationTag: "Zirve geçidi",
    straightTag: "Yonca virajları",
    laps: 3,
    // Fixed rival figures: they never depend on the player's car or position.
    rivals: { speed: [28, 29.4, 30.8], accel: 12.2, brake: 22, grip: 1.15 },
    knots: [{ x: 0, z: 50, y: 0 }, { x: 0, z: -40, y: 0 }, { x: 4, z: -112, y: 2 }, { x: 34, z: -146, y: 5 }, { x: 80, z: -140, y: 8 }, { x: 96, z: -104, y: 10 }, { x: 78, z: -70, y: 11 }, { x: 92, z: -38, y: 11 }, { x: 132, z: -44, y: 12 }, { x: 170, z: -24, y: 12 }, { x: 174, z: 22, y: 10 }, { x: 146, z: 50, y: 9 }, { x: 150, z: 90, y: 7 }, { x: 138, z: 132, y: 5 }, { x: 96, z: 144, y: 4 }, { x: 62, z: 118, y: 3 }, { x: 48, z: 92, y: 1 }, { x: 14, z: 94, y: 0 }],
  },
];

function sampleClosedSpline(knots, samplesPerSeg = 20) {
  const n = knots.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = knots[(i - 1 + n) % n];
    const p1 = knots[i];
    const p2 = knots[(i + 1) % n];
    const p3 = knots[(i + 2) % n];
    for (let j = 0; j < samplesPerSeg; j++) {
      const t = j / samplesPerSeg;
      raw.push({
        x: catmullRom1D(p0.x, p1.x, p2.x, p3.x, t),
        y: Math.max(0, catmullRom1D(p0.y || 0, p1.y || 0, p2.y || 0, p3.y || 0, t)),
        z: catmullRom1D(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }
  const m = raw.length;
  const pts = [];
  let s = 0;
  for (let i = 0; i < m; i++) {
    const prev = raw[(i - 1 + m) % m];
    const cur = raw[i];
    const next = raw[(i + 1) % m];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const dy = next.y - prev.y;
    const dsXZ = Math.max(0.01, Math.hypot(dx, dz));
    const h = Math.atan2(dx, dz);
    // Negative rotation.x tilts front (+Z) UP on climbs
    const slopePitch = -Math.atan2(dy, dsXZ);
    const segStep = i === 0 ? 0 : Math.hypot(cur.x - prev.x, cur.z - prev.z);
    s += segStep;
    pts.push({
      x: cur.x,
      y: cur.y,
      z: cur.z,
      h,
      slopePitch,
      s,
      curvature: 0,
    });
  }
  const lastStep = Math.hypot(raw[0].x - raw[m - 1].x, raw[0].z - raw[m - 1].z);
  const loopLength = s + lastStep;

  for (let i = 0; i < m; i++) {
    const pPrev = pts[(i - 2 + m) % m];
    const pNext = pts[(i + 2) % m];
    const dSpan = Math.max(2.0, (pNext.s - pPrev.s + loopLength) % loopLength);
    pts[i].curvature = Math.abs(wrapAngle(pNext.h - pPrev.h)) / dSpan;
  }

  return { pts, loopLength };
}

export function buildCompiledTrack(def) {
  const { pts, loopLength } = sampleClosedSpline(def.knots, 20);
  const m = pts.length;
  const halfW = def.halfW || 8.4;

  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity,
    maxY = 0;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = halfW + 26;
  const box = {
    minX: Math.floor(minX - pad),
    maxX: Math.ceil(maxX + pad),
    minZ: Math.floor(minZ - pad),
    maxZ: Math.ceil(maxZ + pad),
  };

  const cellSize = 14;
  const buckets = new Map();
  for (let i = 0; i < m; i++) {
    const cx = Math.floor(pts[i].x / cellSize);
    const cz = Math.floor(pts[i].z / cellSize);
    for (let ox = -2; ox <= 2; ox++) {
      for (let oz = -2; oz <= 2; oz++) {
        const key = `${cx + ox},${cz + oz}`;
        let arr = buckets.get(key);
        if (!arr) {
          arr = [];
          buckets.set(key, arr);
        }
        arr.push(i);
      }
    }
  }

  const sampleAtS = (sRaw) => {
    const s = ((sRaw % loopLength) + loopLength) % loopLength;
    let lo = 0,
      hi = m - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pts[mid].s <= s) lo = mid;
      else hi = mid - 1;
    }
    const i0 = lo;
    const i1 = (i0 + 1) % m;
    const a = pts[i0];
    const b = pts[i1];
    const segLen = i1 === 0 ? Math.max(0.01, loopLength - a.s) : Math.max(0.01, b.s - a.s);
    const u = clamp((s - a.s) / segLen, 0, 1);
    const dh = wrapAngle(b.h - a.h);
    return {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      z: a.z + (b.z - a.z) * u,
      h: wrapAngle(a.h + dh * u),
      slopePitch: a.slopePitch + (b.slopePitch - a.slopePitch) * u,
      curvature: a.curvature + (b.curvature - a.curvature) * u,
      s,
      idx: i0,
    };
  };

  const queryXZ = (x, z, hintIdx = -1) => {
    let bestIdx = 0;
    let bestD2 = Infinity;

    if (hintIdx >= 0 && hintIdx < m) {
      for (let k = -10; k <= 10; k++) {
        const idx = (hintIdx + k + m) % m;
        const dx = x - pts[idx].x;
        const dz = z - pts[idx].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }

    if (bestD2 > (halfW + 8) * (halfW + 8)) {
      const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
      const cand = buckets.get(key);
      if (cand && cand.length) {
        for (let c = 0; c < cand.length; c++) {
          const idx = cand[c];
          const dx = x - pts[idx].x;
          const dz = z - pts[idx].z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = idx;
          }
        }
      } else {
        for (let idx = 0; idx < m; idx += 2) {
          const dx = x - pts[idx].x;
          const dz = z - pts[idx].z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = idx;
          }
        }
      }
    }

    const prevIdx = (bestIdx - 1 + m) % m;
    const nextIdx = (bestIdx + 1) % m;
    const candidates = [
      [prevIdx, bestIdx],
      [bestIdx, nextIdx],
    ];
    let outX = pts[bestIdx].x,
      outY = pts[bestIdx].y,
      outZ = pts[bestIdx].z,
      outH = pts[bestIdx].h,
      outPitch = pts[bestIdx].slopePitch,
      outS = pts[bestIdx].s,
      outLat = 0,
      minDist2 = Infinity;

    for (const [ia, ib] of candidates) {
      const a = pts[ia];
      const b = pts[ib];
      const vx = b.x - a.x;
      const vz = b.z - a.z;
      const l2 = Math.max(0.001, vx * vx + vz * vz);
      const u = clamp(((x - a.x) * vx + (z - a.z) * vz) / l2, 0, 1);
      const px = a.x + vx * u;
      const pz = a.z + vz * u;
      const dx = x - px;
      const dz = z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDist2) {
        minDist2 = d2;
        outX = px;
        outZ = pz;
        outY = a.y + (b.y - a.y) * u;
        outH = wrapAngle(a.h + wrapAngle(b.h - a.h) * u);
        outPitch = a.slopePitch + (b.slopePitch - a.slopePitch) * u;
        const segLen = ib === 0 ? Math.max(0.01, loopLength - a.s) : Math.max(0.01, b.s - a.s);
        outS = (a.s + segLen * u) % loopLength;
        outLat = dx * Math.cos(outH) - dz * Math.sin(outH);
      }
    }

    const absLat = Math.abs(outLat);
    const roadEdge = halfW + 1.8;
    const skirtWidth = 10.5;
    let y = outY;
    let pitch = outPitch;
    if (absLat > roadEdge) {
      const blend = clamp(1 - (absLat - roadEdge) / skirtWidth, 0, 1);
      const smooth = blend * blend * (3 - 2 * blend);
      y = outY * smooth;
      pitch = outPitch * smooth;
    }

    return {
      idx: bestIdx,
      s: outS,
      lat: outLat,
      absLat,
      onAsphalt: absLat <= halfW + 0.5,
      onShoulder: absLat > halfW + 0.5 && absLat <= halfW + 2.4,
      centerX: outX,
      centerZ: outZ,
      trackY: outY,
      y,
      slopePitch: pitch,
      h: outH,
      halfW,
    };
  };

  return {
    ...def,
    pts,
    loopLength,
    box,
    maxY,
    halfW,
    sampleAtS,
    queryXZ,
  };
}

export const getRaceTrack = (id) => RACE_TRACK_DEFS.find((t) => t.id === id) || RACE_TRACK_DEFS[0];

const COMPILED_CACHE = new Map();

export function getCompiledTrack(trackId) {
  const def = RACE_TRACK_DEFS.find((t) => t.id === trackId) || RACE_TRACK_DEFS[0];
  if (!COMPILED_CACHE.has(def.id)) {
    COMPILED_CACHE.set(def.id, buildCompiledTrack(def));
  }
  return COMPILED_CACHE.get(def.id);
}

export const RACE_TRACKS = RACE_TRACK_DEFS.map((d) => {
  const c = getCompiledTrack(d.id);
  return {
    id: d.id,
    index: d.index,
    name: d.name,
    subtitle: d.subtitle,
    diff: d.diff,
    biome: d.biome || "gp",
    laps: d.laps,
    lengthM: Math.round(c.loopLength),
    maxY: Number(c.maxY.toFixed(1)),
    elevationTag: d.elevationTag,
    straightTag: d.straightTag,
    defaultWeather: d.defaultWeather,
    pts: c.pts,
    box: c.box,
  };
});

export const RACE_SPEED_MULT = 2.65;

export function buildRaceCourse(
  trackId = "coastal_sprint",
  weather = null,
  totalLaps = 3,
  playerCar = null,
) {
  const tr = getCompiledTrack(trackId);
  const def = getRaceTrack(tr.id);
  const w = weather || tr.defaultWeather || "clear";
  const pts = tr.pts;
  const halfW = tr.halfW;

  const cpCount = tr.index <= 2 ? 4 : tr.index <= 4 ? 5 : 6;
  const checkpoints = [];
  for (let k = 1; k <= cpCount; k++) {
    const isFinish = k === cpCount;
    const sPos = isFinish ? 0 : (tr.loopLength * k) / cpCount;
    const sample = tr.sampleAtS(sPos);
    checkpoints.push({
      id: `cp${k - 1}`,
      x: sample.x,
      y: sample.y,
      z: sample.z,
      h: sample.h,
      s: sPos,
      r: halfW + 2.4,
      halfW,
      isFinish,
    });
  }

  const barrierR = halfW + 3.4;
  const obstacles = [];
  const tryPlaceStructure = (sFrac, sideSign, distExtra, width, length, height, color) => {
    const sm = tr.sampleAtS(sFrac * tr.loopLength);
    const latOffset = sideSign * (barrierR + distExtra + Math.max(width, length) * 0.58);
    const px = sm.x + Math.cos(sm.h) * latOffset;
    const pz = sm.z - Math.sin(sm.h) * latOffset;
    const q = tr.queryXZ(px, pz);
    if (q.absLat >= barrierR + Math.max(width, length) * 0.55 + 1.4) {
      obstacles.push({
        x: px,
        z: pz,
        w: width,
        l: length,
        h: height,
        color,
      });
    }
  };

  tryPlaceStructure(0.0, -1, 4.0, 6.5, 22, 5.2, "#3a4648");
  tryPlaceStructure(0.06, 1, 4.0, 5.5, 14, 4.0, "#4c5a5c");
  if (tr.index >= 2) tryPlaceStructure(0.32, 1, 4.5, 7.0, 16, 11.5, "#3f4b56");
  if (tr.index >= 2) tryPlaceStructure(0.54, -1, 5.0, 8.0, 14, 15.0, "#37424d");
  if (tr.index >= 3) tryPlaceStructure(0.45, -1, 5.5, 9.0, 16, 7.5, "#87533b");
  if (tr.index >= 4) tryPlaceStructure(0.24, -1, 5.0, 7.5, 20, 9.5, "#2f3946");
  if (tr.index >= 5) tryPlaceStructure(0.8, 1, 5.0, 7.5, 22, 8.0, "#4d595c");

  const p0 = tr.sampleAtS(tr.loopLength - 5.2);
  const startLat = -2.4;
  const startX = p0.x + Math.cos(p0.h) * startLat;
  const startZ = p0.z - Math.sin(p0.h) * startLat;
  const startY = p0.y;
  const startH = p0.h;

  const pace = def.rivals;
  const rivalRoster = [
    { id: "racer_1", model: "gt", color: "#e63946", name: "Baturhan", style: "aggressive", sOff: -5.2, lat: 2.4, k: 2 },
    { id: "racer_2", model: "drift_s15", color: "#38a3f1", name: "Yankı", style: "drifter", sOff: -14.5, lat: -2.9, k: 1 },
    { id: "racer_3", model: "coupe_track", color: "#f4a261", name: "Sevgi Teyze", style: "precision", sOff: -14.5, lat: 2.9, k: 0 },
  ];

  const traffic = rivalRoster.map((rv) => {
    const sp = tr.sampleAtS(tr.loopLength + rv.sOff);
    return {
      id: rv.id,
      model: rv.model,
      color: rv.color,
      name: rv.name,
      style: rv.style,
      speed: pace.speed[rv.k],
      reverseSpeed: 9,
      accel: pace.accel,
      brake: pace.brake,
      grip: pace.grip,
      nitro: pace.nitro ?? 0.25,
      maxSteer: 0.72,
      steer: 0,
      wheelbase: 2.65,
      loop: true,
      waitAtStart: 3.0,
      isRacer: true,
      s: sp.s,
      lapDist: rv.sOff,
      latOffset: rv.lat,
      x: sp.x + Math.cos(sp.h) * rv.lat,
      y: sp.y,
      z: sp.z - Math.sin(sp.h) * rv.lat,
      h: sp.h,
      path: pts.map((p) => ({ x: p.x + Math.cos(p.h) * rv.lat, z: p.z - Math.sin(p.h) * rv.lat })),
    };
  });

  const terrainAt = (x, z) => tr.queryXZ(x, z);

  return {
    i: -20 - tr.index,
    mode: "race",
    trackId: tr.id,
    trackIndex: tr.index,
    biome: tr.biome || "gp",
    isFreeRoam: false,
    name: tr.name,
    diff: tr.diff,
    mech: "special",
    plaza: true,
    weather: w,
    half: halfW,
    startX,
    startY,
    startZ,
    startH,
    path: pts,
    segments: [[tr.loopLength]],
    at: (s) => tr.sampleAtS(s),
    distance: tr.loopLength,
    reverse: false,
    hint: `Drift ile Nitro biriktir; [SHIFT] basılı tut veya [X] tek tık aç/kapa (${Math.round(tr.loopLength)} m · ${tr.elevationTag}).`,
    goal: { x: 0, z: 0, h: startH, width: halfW * 2, length: 5, y: 0 },
    box: tr.box,
    cones: [],
    obstacles,
    ramps: [],
    decks: [],
    bumps: [],
    traffic,
    terrainAt,
    race: {
      trackId: tr.id,
      trackIndex: tr.index,
      biome: tr.biome || "gp",
      totalLaps: clamp(totalLaps, 1, 5),
      checkpoints,
      loop: pts,
      loopLength: tr.loopLength,
      halfW,
      barrierR,
      compiled: tr,
    },
  };
}
