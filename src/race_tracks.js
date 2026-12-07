// 5 progressive Need-for-Speed-style smooth spline racing circuits with distinct shapes,
// high-elevation hills/viaducts, 2.65x race speeds, and fast spatial terrain queries.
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
    id: "coastal_sprint",
    index: 1,
    name: "Kıyı Parkı Devresi",
    subtitle: "Doğu sahil şeridi boyunca akıcı geniş oval virajlar ve +3,5 m deniz sırtı.",
    diff: 1,
    halfW: 8.6,
    defaultWeather: "clear",
    biome: "coastal",
    elevationTag: "+3,5 m Sahil Tepesi",
    straightTag: "Geniş Sahil Ovali",
    // Distinct EAST-curving sweeping coastal crescent (~440m) with smooth hill crest
    knots: [
      { x: 0, z: 22, y: 0 },
      { x: 0, z: -28, y: 0 },
      { x: 6, z: -74, y: 0.4 },
      { x: 42, z: -96, y: 2.2 },
      { x: 86, z: -76, y: 3.5 },
      { x: 108, z: -32, y: 2.8 },
      { x: 102, z: 18, y: 1.0 },
      { x: 74, z: 54, y: 0 },
      { x: 32, z: 56, y: 0 },
      { x: 4, z: 42, y: 0 },
    ],
  },
  {
    id: "city_boulevard",
    index: 2,
    name: "Şehir Bulvarı GP",
    subtitle: "L biçimli şehir caddeleri, keskin bulvar dönüşleri ve +7,5 m üst geçit viyadüğü.",
    diff: 2,
    halfW: 8.4,
    defaultWeather: "clear",
    biome: "city",
    elevationTag: "+7,5 m Üst Geçit",
    straightTag: "L-Bulvar Cadde",
    // Distinct wide horizontal L-grid street circuit (~650m) with prominent north flyover bridge
    knots: [
      { x: 0, z: 32, y: 0 },
      { x: 0, z: -36, y: 0 },
      { x: 0, z: -102, y: 0.5 },
      { x: -34, z: -128, y: 3.2 },
      { x: -96, z: -130, y: 7.5 },
      { x: -162, z: -124, y: 7.2 },
      { x: -194, z: -86, y: 3.0 },
      { x: -190, z: -24, y: 0.4 },
      { x: -146, z: -4, y: 0 },
      { x: -92, z: -2, y: 0 },
      { x: -78, z: 48, y: 0.8 },
      { x: -38, z: 68, y: 0 },
      { x: -4, z: 56, y: 0 },
    ],
  },
  {
    id: "canyon_climb",
    index: 3,
    name: "Vadi Tırmanışı",
    subtitle: "Çapraz dağ tırmanışı, +13,0 m zirve firketesi ve yüksek hızlı vadi inişi.",
    diff: 3,
    halfW: 8.2,
    defaultWeather: "clear",
    biome: "canyon",
    elevationTag: "+13,0 m Dağ Sırtı",
    straightTag: "Çapraz Tırmanış",
    // Distinct diagonal switchback hairpin mountain circuit (~860m) with massive +13m ridge climb
    knots: [
      { x: 0, z: 34, y: 0 },
      { x: 0, z: -44, y: 0 },
      { x: -10, z: -116, y: 1.5 },
      { x: -58, z: -166, y: 6.2 },
      { x: -122, z: -162, y: 11.4 },
      { x: -148, z: -108, y: 13.0 },
      { x: -114, z: -66, y: 9.2 },
      { x: -64, z: -44, y: 5.0 },
      { x: -44, z: 8, y: 2.4 },
      { x: -86, z: 54, y: 4.8 },
      { x: -68, z: 102, y: 6.6 },
      { x: -12, z: 108, y: 3.0 },
      { x: 34, z: 76, y: 0.8 },
      { x: 16, z: 52, y: 0 },
    ],
  },
  {
    id: "midnight_viaduct",
    index: 4,
    name: "Gece Otoyolu & Viyadük",
    subtitle: "İki kanatlı dev otoyol elması, uzun nitro etabı ve +15,5 m çift viyadük.",
    diff: 4,
    halfW: 8.8,
    defaultWeather: "night",
    biome: "viaduct",
    elevationTag: "+15,5 m Çift Viyadük",
    straightTag: "Dev Otoyol Elması",
    // Distinct wide hammerhead/diamond dual-wing highway extending both -X and +X (~1080m)
    knots: [
      { x: 0, z: 42, y: 0 },
      { x: 0, z: -56, y: 0 },
      { x: 18, z: -136, y: 2.5 },
      { x: 86, z: -164, y: 9.2 },
      { x: 146, z: -126, y: 14.5 },
      { x: 138, z: -46, y: 12.0 },
      { x: 78, z: 12, y: 4.5 },
      { x: 52, z: 86, y: 1.0 },
      { x: -18, z: 128, y: 3.4 },
      { x: -96, z: 118, y: 9.8 },
      { x: -158, z: 62, y: 15.5 },
      { x: -166, z: -26, y: 13.8 },
      { x: -116, z: -96, y: 6.2 },
      { x: -68, z: -48, y: 1.6 },
      { x: -58, z: 32, y: 0.4 },
      { x: -16, z: 76, y: 0 },
      { x: -2, z: 66, y: 0 },
    ],
  },
  {
    id: "apex_gp",
    index: 5,
    name: "Zirve Grand Prix Pisti",
    subtitle: "Dev DRS düzlüğü, üç sektörlü yıldız GP geometrisi ve +18,0 m gökyüzü geçidi.",
    diff: 5,
    halfW: 9.0,
    defaultWeather: "clear",
    biome: "gp",
    elevationTag: "+18,0 m Zirve Geçidi",
    straightTag: "3 Sektörlü GP Pisti",
    // Distinct multi-sector star/hook championship Grand Prix layout (~1420m+)
    knots: [
      { x: 0, z: 54, y: 0 },
      { x: 0, z: -56, y: 0 },
      { x: 0, z: -168, y: 0.8 },
      { x: -38, z: -226, y: 6.5 },
      { x: -118, z: -222, y: 14.2 },
      { x: -152, z: -152, y: 18.0 },
      { x: -114, z: -98, y: 12.5 },
      { x: -148, z: -38, y: 6.0 },
      { x: -214, z: -12, y: 9.8 },
      { x: -218, z: 68, y: 14.6 },
      { x: -158, z: 128, y: 11.0 },
      { x: -76, z: 146, y: 5.5 },
      { x: 18, z: 138, y: 2.2 },
      { x: 96, z: 98, y: 7.2 },
      { x: 112, z: 32, y: 4.5 },
      { x: 74, z: -14, y: 1.2 },
      { x: 52, z: 66, y: 0 },
      { x: 10, z: 96, y: 0 },
      { x: 0, z: 82, y: 0 },
    ],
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

  // Pace-balanced 3 realistic AI rivals: 2.65x race-mode speeds + track tier scaling so faster/pricier player cars outrun rivals
  const pTop = (playerCar?.top || 12.5) * RACE_SPEED_MULT;
  const pRev = (playerCar?.reverse || 3.5) * RACE_SPEED_MULT;
  const trackBaseTop = 25.0 + (tr.index - 1) * 3.4;
  const blendedBaseTop = trackBaseTop * 0.44 + pTop * 0.56;

  const rivalRoster = [
    {
      id: "racer_1",
      model: "gt",
      color: "#e63946",
      name: "Apex GT-R",
      style: "aggressive",
      paceMul: 0.99 + tr.index * 0.014,
      sOff: -5.2,
      lat: 2.4,
    },
    {
      id: "racer_2",
      model: "drift_s15",
      color: "#38a3f1",
      name: "Silvia S15",
      style: "drifter",
      paceMul: 0.96 + tr.index * 0.013,
      sOff: -14.5,
      lat: -2.9,
    },
    {
      id: "racer_3",
      model: "coupe_track",
      color: "#f4a261",
      name: "Kuzey GT3",
      style: "precision",
      paceMul: 0.93 + tr.index * 0.013,
      sOff: -14.5,
      lat: 2.9,
    },
  ];

  const traffic = rivalRoster.map((rv) => {
    const sp = tr.sampleAtS(tr.loopLength + rv.sOff);
    return {
      id: rv.id,
      model: rv.model,
      color: rv.color,
      name: rv.name,
      style: rv.style,
      speed: clamp(blendedBaseTop * rv.paceMul, 22.0, 46.5),
      reverseSpeed: clamp(pRev, 6.0, 18.5),
      accel: (playerCar?.accel || 7.2) * 1.9 * (0.94 + rv.paceMul * 0.06),
      brake: (playerCar?.brake || 12.0) * 1.7,
      grip: (playerCar?.grip || 1.0) * (rv.style === "drifter" ? 0.92 : 1.04),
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
