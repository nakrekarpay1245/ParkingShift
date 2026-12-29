// Creative arcade & Dr. Parking / Dr. Driving career levels built with modular generators.
import { buildArcadeCourses } from "./arcade_levels.js";

const buildPath = (segments, startX = 0, startZ = 0, startH = Math.PI) => {
  let x = startX,
    z = startZ,
    h = startH,
    d = 0;
  const path = [{ x, z, h, d }];
  for (const seg of segments) {
    const arc = seg.length === 2,
      angle = arc ? (-seg[0] * Math.PI) / 180 : 0,
      len = arc ? Math.abs(angle) * seg[1] : seg[0];
    const steps = Math.max(1, Math.ceil(len / 0.27)),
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
  const at = (s) => {
    if (s <= 0)
      return {
        x: startX - Math.sin(startH) * -s,
        z: startZ - Math.cos(startH) * -s,
        h: startH,
        d: s,
      };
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
      const m = (hi + lo) >> 1;
      if (path[m].d < s) lo = m;
      else hi = m;
    }
    const a = path[lo],
      b = path[hi],
      t = (s - a.d) / (b.d - a.d || 1);
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      h: a.h + (b.h - a.h) * t,
      d: s,
    };
  };
  return { path, at, distance: d, end: { x, z, h } };
};

const makeConesFromPath = (at, distance, half, clearZones = []) => {
  const cones = [];
  const n = Math.ceil((distance + 6.5) / 2.5);
  for (let j = 0; j <= n; j++) {
    const p = at(-3.15 + ((distance + 6.5) * j) / n);
    for (const side of [-1, 1]) {
      const cx = p.x + Math.cos(p.h) * half * side,
        cz = p.z - Math.sin(p.h) * half * side;
      if (
        clearZones.some(
          (z) => Math.hypot(cx - z.x, cz - z.z) < (z.r || 3.2),
        )
      )
        continue;
      if (cones.every((c) => Math.hypot(cx - c.x, cz - c.z) > 1.0))
        cones.push({ x: cx, z: cz, id: cones.length, r: 0.27 });
    }
  }
  return cones;
};

const computeBox = (points, pad = 4.6) => {
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  return {
    minX: Math.min(...xs) - pad,
    maxX: Math.max(...xs) + pad,
    minZ: Math.min(...zs) - pad,
    maxZ: Math.max(...zs) + pad,
  };
};

// Standard corridor course with optional extra features (buttons/gates, cargo, traffic, etc.)
function laneCourse(i, cfg) {
  const {
    name,
    diff,
    mech,
    half = 3.85,
    segments = [[18]],
    hint,
    reverse = false,
    goalSize = [3.95, 7.25],
    extraPoints = [],
    clearZones = [],
    ...extras
  } = cfg;
  const { path, at, distance, end } = buildPath(segments);
  const cones = makeConesFromPath(at, distance, half, clearZones);
  const goal = {
    x: end.x,
    z: end.z,
    h: end.h,
    width: goalSize[0],
    length: goalSize[1],
    y: cfg.goalY || 0,
  };
  const allPts = [
    ...path,
    ...cones,
    { x: goal.x - 4, z: goal.z - 4 },
    { x: goal.x + 4, z: goal.z + 4 },
    ...extraPoints,
  ];
  const box = cfg.box || computeBox(allPts, 4.4);
  return {
    i,
    name,
    diff,
    mech,
    half,
    path,
    segments,
    hint,
    goal,
    cones,
    box,
    at,
    distance,
    reverse,
    ...extras,
  };
}

// Wide open plaza course for balloons, barrels, turntables, ice, traffic arenas
function plazaCourse(i, cfg) {
  const {
    name,
    diff,
    mech,
    w = 34,
    d = 34,
    goal = { x: 0, z: -13, h: Math.PI, width: 4.2, length: 7.4, y: 0 },
    obstacles = [],
    cones = [],
    hint,
    ...extras
  } = cfg;
  const box = {
    minX: -w / 2,
    maxX: w / 2,
    minZ: -d + 6,
    maxZ: 6,
  };
  const path = [
    { x: 0, z: 0, h: Math.PI, d: 0 },
    {
      x: goal.x,
      z: goal.z,
      h: goal.h,
      d: Math.hypot(goal.x, goal.z),
    },
  ];
  const at = (s) => {
    const t = Math.max(0, Math.min(1, s / (path[1].d || 1)));
    return {
      x: goal.x * t,
      z: goal.z * t,
      h: Math.PI,
      d: s,
    };
  };
  // Perimeter safety cones along inner plaza margin
  const indexedCones = cones.map((c, idx) => ({ ...c, id: idx, r: 0.27 }));
  return {
    i,
    name,
    diff,
    mech,
    plaza: true,
    half: w * 0.44,
    path,
    segments: [[Math.round(Math.hypot(goal.x, goal.z))]],
    hint,
    goal: { width: 4.2, length: 7.4, y: 0, ...goal },
    cones: indexedCones,
    obstacles,
    box,
    at,
    distance: path[1].d,
    reverse: false,
    ...extras,
  };
}

export function buildExtraCourses(startIndex = 10) {
  const raw = [];
  const push = (fn) => raw.push(fn);

  // =========================================================================
  // 1. DÜĞME & HAREKETLİ KAPI MEKANİKLERİ (Bölüm 11–16)
  // =========================================================================

  // 11. İlk Şalter
  push((i) => {
    const bPos = { x: -4.6, z: -10 };
    return plazaCourse(i, {
      name: "İlk Şalter",
      diff: 1,
      mech: "gate",
      w: 24,
      d: 32,
      goal: { x: 0, z: -21, h: Math.PI, width: 4.1, length: 7.3, y: 0 },
      buttons: [
        { id: "b1", x: bPos.x, z: bPos.z, r: 1.55, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.5, z1: -15.5, x2: 5.5, z2: -15.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -8.8, z: -15.5, w: 6.4, l: 1.0, h: 1.5 },
        { x: 8.8, z: -15.5, w: 6.4, l: 1.0, h: 1.5 },
      ],
      cones: [
        { x: -5.2, z: -4 },
        { x: 5.2, z: -4 },
        { x: 5.2, z: -10 },
      ],
      hint: "Önce soldaki sarı düğmenin üstünden geç, kapı açılınca yeşil alana park et.",
    });
  });

  // 12. İki Kapılı Avlu
  push((i) =>
    plazaCourse(i, {
      name: "İki Kapılı Avlu",
      diff: 1,
      mech: "gate",
      w: 28,
      d: 38,
      goal: { x: 0, z: -27, h: Math.PI, width: 4.1, length: 7.3, y: 0 },
      buttons: [
        { id: "b1", x: -6.2, z: -7, r: 1.55, target: "g1", color: "#f5c542" },
        { id: "b2", x: 6.2, z: -17, r: 1.55, target: "g2", color: "#58d4ff" },
      ],
      gates: [
        { id: "g1", x1: -5.2, z1: -12, x2: 5.2, z2: -12, color: "#f5a623" },
        { id: "g2", x1: -5.2, z1: -22, x2: 5.2, z2: -22, color: "#3ab5f0" },
      ],
      obstacles: [
        { x: -9.6, z: -12, w: 8.4, l: 1.0, h: 1.5 },
        { x: 9.6, z: -12, w: 8.4, l: 1.0, h: 1.5 },
        { x: -9.6, z: -22, w: 8.4, l: 1.0, h: 1.5 },
        { x: 9.6, z: -22, w: 8.4, l: 1.0, h: 1.5 },
      ],
      hint: "Sol düğme 1. kapıyı, orta avludaki sağ düğme 2. kapıyı açar.",
    }),
  );

  // 13. Zamanlı Bariyer (Rahat Süre)
  push((i) =>
    plazaCourse(i, {
      name: "Zamanlı Bariyer",
      diff: 1,
      mech: "gate",
      w: 24,
      d: 34,
      goal: { x: 4.5, z: -23, h: Math.PI, width: 4.1, length: 7.3, y: 0 },
      buttons: [
        { id: "b1", x: -5.2, z: -9, r: 1.6, target: "g1", timer: 18, color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.0, z1: -16.5, x2: 5.0, z2: -16.5, timer: 18, color: "#f5a623" },
      ],
      obstacles: [
        { x: -8.5, z: -16.5, w: 6.8, l: 1.0, h: 1.5 },
        { x: 8.5, z: -16.5, w: 6.8, l: 1.0, h: 1.5 },
      ],
      hint: "Düğmeye basınca kapı 18 saniye açık kalır. Acele etmeden geçip sağa park et.",
    }),
  );

  // 14. Geri Vites Düğmesi
  push((i) =>
    plazaCourse(i, {
      name: "Geri Vites Düğmesi",
      diff: 2,
      mech: "gate",
      w: 24,
      d: 34,
      goal: { x: 0, z: -22.5, h: Math.PI, width: 4.1, length: 7.3, y: 0 },
      buttons: [
        { id: "b1", x: 0, z: 3.2, r: 1.55, target: "g1", color: "#ff9e44" },
      ],
      gates: [
        { id: "g1", x1: -5.2, z1: -14, x2: 5.2, z2: -14, color: "#f5a623" },
      ],
      obstacles: [
        { x: -8.6, z: -14, w: 6.6, l: 1.0, h: 1.5 },
        { x: 8.6, z: -14, w: 6.6, l: 1.0, h: 1.5 },
      ],
      cones: [
        { x: -3.2, z: 2.2 },
        { x: 3.2, z: 2.2 },
      ],
      hint: "Aracın hemen arkasındaki düğmeye geri viteste bas, ön kapı açılsın!",
    }),
  );

  // 15. Renkli Çift Şalter
  push((i) =>
    plazaCourse(i, {
      name: "Renkli Çift Şalter",
      diff: 2,
      mech: "gate",
      w: 28,
      d: 36,
      goal: { x: 0, z: -24.5, h: Math.PI, width: 4.1, length: 7.3, y: 0 },
      buttons: [
        { id: "b1", x: -7.5, z: -9, r: 1.55, target: "g1", color: "#58d4ff" },
        { id: "b2", x: 7.5, z: -9, r: 1.55, target: "g2", color: "#b6f249" },
      ],
      gates: [
        { id: "g1", x1: -5.2, z1: -15.5, x2: 5.2, z2: -15.5, color: "#3ab5f0" },
        { id: "g2", x1: -5.2, z1: -18.5, x2: 5.2, z2: -18.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -9.6, z: -15.5, w: 8.4, l: 1.0, h: 1.5 },
        { x: 9.6, z: -15.5, w: 8.4, l: 1.0, h: 1.5 },
        { x: -9.6, z: -18.5, w: 8.4, l: 1.0, h: 1.5 },
        { x: 9.6, z: -18.5, w: 8.4, l: 1.0, h: 1.5 },
      ],
      hint: "Mavi ve yeşil düğmelere istediğin sırayla basarak iki güvenlik kapısını da aç.",
    }),
  );

  // 16. Bekçi Kulübesi
  push((i) =>
    plazaCourse(i, {
      name: "Bekçi Kulübesi",
      diff: 2,
      mech: "gate",
      w: 26,
      d: 36,
      goal: { x: -4.5, z: -24, h: Math.PI, width: 4.1, length: 7.3, y: 0 },
      buttons: [
        { id: "b1", x: 4.8, z: -11, r: 1.75, target: "g1", hold: 0.9, color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.4, z1: -17, x2: 5.4, z2: -17, color: "#f5a623" },
      ],
      obstacles: [
        { x: 8.6, z: -11, w: 2.6, l: 2.8, h: 2.4, color: "#4e6b73" },
        { x: -9.2, z: -17, w: 7.4, l: 1.0, h: 1.5 },
        { x: 9.2, z: -17, w: 7.4, l: 1.0, h: 1.5 },
      ],
      hint: "Bekçi kulübesinin yanındaki sarı sensörde ~1 saniye durup bariyeri kaldır.",
    }),
  );

  // =========================================================================
  // 2. ASANSÖR & KAT DEĞİŞTİRME MEKANİKLERİ (Bölüm 17–22)
  // =========================================================================

  // 17. İlk Asansör
  push((i) =>
    plazaCourse(i, {
      name: "İlk Asansör",
      diff: 1,
      mech: "elevator",
      w: 24,
      d: 40,
      goal: { x: 0, z: -28.5, h: Math.PI, width: 4.2, length: 7.4, y: 3.2 },
      elevators: [
        { id: "e1", x: 0, z: -12.5, w: 4.8, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -7, maxX: 7, minZ: -33.5, maxZ: -16.4, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Önce sarı asansör platformuna park et; yukarı katta yeşil alana ilerle.",
    }),
  );

  // 18. Dönerli Asansör
  push((i) =>
    plazaCourse(i, {
      name: "Dönerli Asansör",
      diff: 1,
      mech: "elevator",
      w: 38,
      d: 32,
      goal: { x: 11.0, z: -12.5, h: Math.PI / 2, width: 4.2, length: 7.4, y: 3.2 },
      elevators: [
        { id: "e1", x: 0, z: -12.5, w: 4.8, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: -90 },
      ],
      decks: [
        { minX: 3.9, maxX: 17.0, minZ: -19.0, maxZ: -6.0, y: 3.2, rails: true, entranceSide: "west" },
      ],
      hint: "Asansör yukarı çıkarken seni sağa 90° döndürür; üst katta düz devam edip park et.",
    }),
  );

  // 19. Çift Katlı Otopark
  push((i) =>
    plazaCourse(i, {
      name: "Çift Katlı Otopark",
      diff: 2,
      mech: "elevator",
      w: 28,
      d: 46,
      goal: { x: 0, z: -34.5, h: Math.PI, width: 4.2, length: 7.4, y: 5.8 },
      elevators: [
        { id: "e1", x: 0, z: -10.5, w: 4.8, l: 7.8, fromY: 0, toY: 2.9, rotateDeg: 0 },
        { id: "e2", x: 0, z: -22.5, w: 4.8, l: 7.8, fromY: 2.9, toY: 5.8, rotateDeg: 0 },
      ],
      decks: [
        { minX: -6.5, maxX: 6.5, minZ: -18.6, maxZ: -14.4, y: 2.9, rails: true, entranceSide: "bothZ" },
        { minX: -7, maxX: 7, minZ: -39.5, maxZ: -26.4, y: 5.8, rails: true, entranceSide: "south" },
      ],
      hint: "1. asansörle orta kata, ardından 2. asansörle çatı katına yüksel ve park et.",
    }),
  );

  // 20. Geri Çıkışlı Asansör
  push((i) =>
    plazaCourse(i, {
      name: "Geri Çıkışlı Asansör",
      diff: 2,
      mech: "elevator",
      w: 26,
      d: 34,
      goal: { x: 5.6, z: -8.5, h: Math.PI, width: 4.2, length: 7.4, y: 3.2 },
      elevators: [
        { id: "e1", x: 0, z: -16.5, w: 4.8, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -5.5, maxX: 10.5, minZ: -12.6, maxZ: -2.5, y: 3.2, rails: true, entranceSide: "north" },
      ],
      hint: "Asansör üst kata çıkınca önün kapalı; geri viteste çıkıp sağdaki cebe yanaş.",
    }),
  );

  // 21. Geniş Teras Asansörü
  push((i) =>
    plazaCourse(i, {
      name: "Geniş Teras Asansörü",
      diff: 2,
      mech: "elevator",
      w: 32,
      d: 40,
      goal: { x: -7.5, z: -27, h: Math.PI / 2, width: 4.2, length: 7.5, y: 3.2 },
      elevators: [
        { id: "e1", x: 0, z: -12.0, w: 4.8, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -13.5, maxX: 9.5, minZ: -33.5, maxZ: -15.9, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Asansörle geniş teras katına çık, sola kıvrılıp manzara cebine park et.",
    }),
  );

  // 22. İniş Asansörü
  push((i) =>
    plazaCourse(i, {
      name: "İniş Asansörü",
      diff: 2,
      mech: "elevator",
      w: 26,
      d: 40,
      startY: 3.2,
      goal: { x: 6.5, z: -28.5, h: Math.PI, width: 4.2, length: 7.4, y: 0 },
      parkedCars: [
        { x: 0.6, z: -29, h: Math.PI, model: "taxi", color: "#f2c12e" },
        { x: -4.5, z: -29, h: Math.PI, model: "nova", color: "#5e7488" },
      ],
      elevators: [
        { id: "e1", x: 0, z: -13.0, w: 4.8, l: 7.8, fromY: 3.2, toY: 0, rotateDeg: 0 },
      ],
      decks: [
        { minX: -6.5, maxX: 6.5, minZ: -9.1, maxZ: 4.8, y: 3.2, rails: true, entranceSide: "north" },
      ],
      hint: "Üst kattan başla, asansörle zemin kata inip aşağıdaki avluda park et.",
    }),
  );

  // =========================================================================
  // 3. TRAFİK & DİĞER ARAÇLARI BEKLEME (Bölüm 23–28)
  // =========================================================================

  // 23. İlk Kavşak
  push((i) =>
    plazaCourse(i, {
      name: "İlk Kavşak",
      diff: 1,
      mech: "traffic",
      w: 28,
      d: 32,
      goal: { x: 0, z: -21, h: Math.PI, width: 4.1, length: 7.4, y: 0 },
      traffic: [
        { id: "t1", model: "taxi", color: "#f2c12e", path: [{ x: -12, z: -10 }, { x: 12, z: -10 }], speed: 4.2, phase: 0.1 },
        { id: "t2", model: "van", color: "#dfe6e2", path: [{ x: 12, z: -14 }, { x: -12, z: -14 }], speed: 3.8, phase: 0.55 },
      ],
      cones: [
        { x: -4.2, z: -5 }, { x: 4.2, z: -5 },
        { x: -4.2, z: -17 }, { x: 4.2, z: -17 },
      ],
      hint: "Kavşaktan geçen araçlara yol ver; önün boşalınca güvenle geçip park et.",
    }),
  );

  // 24. Kargo Koridoru
  push((i) =>
    plazaCourse(i, {
      name: "Kargo Koridoru",
      diff: 1,
      mech: "traffic",
      w: 28,
      d: 34,
      goal: { x: 0, z: -23, h: Math.PI, width: 4.1, length: 7.4, y: 0 },
      traffic: [
        { id: "t1", model: "forklift", color: "#f5a623", path: [{ x: -11, z: -8 }, { x: 11, z: -8 }], speed: 3.3, phase: 0.2 },
        { id: "t2", model: "pickup", color: "#4f7058", path: [{ x: 11, z: -15.5 }, { x: -11, z: -15.5 }], speed: 4.1, phase: 0.7 },
      ],
      obstacles: [
        { x: -8.5, z: -11.7, w: 5.5, l: 2.2, h: 1.8 },
        { x: 8.5, z: -11.7, w: 5.5, l: 2.2, h: 1.8 },
      ],
      hint: "Forklift ve pikap geçerken orta cepte bekle, ardından parka süzül.",
    }),
  );

  // 25. Döner Kavşak
  push((i) => {
    const r = 7.6,
      cz = -13.5,
      ring = Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI * 2;
        return { x: Math.cos(a) * r, z: cz + Math.sin(a) * r };
      });
    return plazaCourse(i, {
      name: "Döner Kavşak",
      diff: 2,
      mech: "traffic",
      w: 30,
      d: 36,
      goal: { x: 0, z: -26, h: Math.PI, width: 4.1, length: 7.4, y: 0 },
      traffic: [
        { id: "t1", model: "togg_t10x", color: "#3c7391", path: ring, speed: 4.2, phase: 0.0, loop: true },
        { id: "t2", model: "togg_t10f", color: "#a83238", path: ring, speed: 4.2, phase: 0.34, loop: true },
        { id: "t3", model: "police", color: "#f0f3f0", path: ring, speed: 4.2, phase: 0.68, loop: true },
      ],
      obstacles: [
        { x: 0, z: cz, w: 5.2, l: 5.2, h: 1.1, round: true },
      ],
      hint: "Göbek etrafında dönen araçların temposuna uy, boşluk bulunca karşıya çık.",
    });
  });

  // 26. Otopark Devriyesi
  push((i) =>
    plazaCourse(i, {
      name: "Otopark Devriyesi",
      diff: 2,
      mech: "traffic",
      w: 28,
      d: 32,
      goal: { x: 0, z: -21, h: Math.PI, width: 4.1, length: 7.4, y: 0 },
      traffic: [
        { id: "t1", model: "police", color: "#f0f3f0", path: [{ x: -11, z: -15.5 }, { x: 11, z: -15.5 }, { x: -11, z: -15.5 }], speed: 4.5, phase: 0.0, loop: true },
        { id: "t2", model: "buggy", color: "#e07a38", path: [{ x: 10, z: -8.5 }, { x: -10, z: -8.5 }, { x: 10, z: -8.5 }], speed: 3.9, phase: 0.4, loop: true },
      ],
      hint: "Devriye aracının geçmesini bekle, yol açılınca hedefe yanaş.",
    }),
  );

  // 27. Üç Şeritli Geçit
  push((i) =>
    plazaCourse(i, {
      name: "Üç Şeritli Geçit",
      diff: 2,
      mech: "traffic",
      w: 32,
      d: 38,
      goal: { x: 0, z: -27, h: Math.PI, width: 4.1, length: 7.4, y: 0 },
      traffic: [
        { id: "t1", model: "kart", color: "#ff5a36", path: [{ x: -13, z: -8 }, { x: 13, z: -8 }], speed: 5.1, phase: 0.1 },
        { id: "t2", model: "bus", color: "#3c8c78", path: [{ x: 13, z: -14 }, { x: -13, z: -14 }], speed: 3.6, phase: 0.4 },
        { id: "t3", model: "muscle", color: "#4368b8", path: [{ x: -13, z: -20 }, { x: 13, z: -20 }], speed: 4.8, phase: 0.7 },
      ],
      hint: "Üç farklı hızdaki şeridi tek tek kollayarak karşıdaki parka ulaş.",
    }),
  );

  // 28. Sıra Bekleme
  push((i) =>
    plazaCourse(i, {
      name: "Sıra Bekleme",
      diff: 1,
      mech: "traffic",
      w: 24,
      d: 32,
      goal: { x: 0, z: -21, h: Math.PI, width: 4.1, length: 7.4, y: 0 },
      traffic: [
        {
          id: "t1",
          model: "roadster",
          color: "#e64848",
          path: [
            { x: 0, z: -21 },
            { x: 0, z: -21 },
            { x: 6.5, z: -17 },
            { x: 9.5, z: -8 },
            { x: 9.5, z: 2 },
          ],
          speed: 3.8,
          once: true,
          waitAtStart: 3.0,
        },
      ],
      cones: [
        { x: -4.2, z: -11 }, { x: 4.2, z: -11 },
      ],
      hint: "Öndeki spor araç park yerinden çıkana kadar biraz bekle, boşalınca sen park et.",
    }),
  );

  // =========================================================================
  // 4. RAMPA ATLAYIŞI & YÜKSELTİLMİŞ PLATFORMLAR (Bölüm 29–34)
  // =========================================================================

  // 29. İlk Uçuş
  push((i) =>
    plazaCourse(i, {
      name: "İlk Uçuş",
      diff: 1,
      mech: "ramp",
      w: 22,
      d: 44,
      goal: { x: 0, z: -33, h: Math.PI, width: 4.4, length: 7.6, y: 2.0 },
      ramps: [
        { id: "r1", x: 0, z: -14.5, w: 5.2, l: 7.0, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -7.5, maxX: 7.5, minZ: -38.0, maxZ: -18.0, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Düzlükte hızlanıp rampadan üst platforma çık ve yeşil alana park et.",
    }),
  );

  // 30. Köprü Boşluğu
  push((i) =>
    plazaCourse(i, {
      name: "Köprü Boşluğu",
      diff: 2,
      mech: "ramp",
      w: 24,
      d: 44,
      startY: 1.6,
      goal: { x: 0, z: -32, h: Math.PI, width: 4.4, length: 7.6, y: 1.8 },
      ramps: [
        { id: "r1", x: 0, z: -12.5, w: 5.0, l: 6.2, fromY: 1.6, toY: 2.4, dir: -1 },
      ],
      decks: [
        { minX: -5.5, maxX: 5.5, minZ: -9.4, maxZ: 4.5, y: 1.6, rails: true, entranceSide: "north" },
        { minX: -7.5, maxX: 7.5, minZ: -37.5, maxZ: -18.5, y: 1.8, rails: true, entranceSide: "south" },
      ],
      hint: "Orta hızla rampadan atlayıp 3 metrelik boşluğu aş ve karşı platformda dur.",
    }),
  );

  // 31. Çift Rampa
  push((i) =>
    plazaCourse(i, {
      name: "Çift Rampa",
      diff: 2,
      mech: "ramp",
      w: 26,
      d: 52,
      goal: { x: 0, z: -37.5, h: Math.PI, width: 4.4, length: 7.6, y: 3.2 },
      ramps: [
        { id: "r1", x: 0, z: -10.5, w: 5.2, l: 5.8, fromY: 0, toY: 1.6, dir: -1 },
        { id: "r2", x: 0, z: -24.5, w: 5.2, l: 5.8, fromY: 1.6, toY: 3.2, dir: -1 },
      ],
      decks: [
        { minX: -6.5, maxX: 6.5, minZ: -21.6, maxZ: -13.4, y: 1.6, rails: true, entranceSide: "bothZ" },
        { minX: -7.5, maxX: 7.5, minZ: -42.5, maxZ: -27.4, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "İki rampayı art arda aşarak en üst platformdaki hedefe ulaş.",
    }),
  );

  // 32. Kısa Hızlanma
  push((i) =>
    plazaCourse(i, {
      name: "Kısa Hızlanma",
      diff: 2,
      mech: "ramp",
      w: 26,
      d: 42,
      goal: { x: 4.8, z: -30.5, h: Math.PI, width: 4.4, length: 7.6, y: 1.9 },
      ramps: [
        { id: "r1", x: 4.8, z: -16.5, w: 5.0, l: 6.4, fromY: 0, toY: 1.9, dir: -1 },
      ],
      decks: [
        { minX: -1.5, maxX: 10.5, minZ: -35.5, maxZ: -19.7, y: 1.9, rails: true, entranceSide: "south" },
      ],
      cones: [
        { x: 0.5, z: -6.5 },
        { x: -3.5, z: -6.5 },
      ],
      hint: "Önce sağdaki rampa şeridine hizalan, gazlayıp üst platformda yumuşak fren yap.",
    }),
  );

  // 33. Geniş Çatı İnişi
  push((i) =>
    plazaCourse(i, {
      name: "Geniş Çatı İnişi",
      diff: 2,
      mech: "ramp",
      w: 30,
      d: 44,
      goal: { x: -6.5, z: -30.0, h: Math.PI / 2, width: 4.4, length: 7.6, y: 2.0 },
      ramps: [
        { id: "r1", x: 4.0, z: -14.0, w: 5.4, l: 6.8, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -12.5, maxX: 11.5, minZ: -36.0, maxZ: -17.4, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Rampadan geniş çatıya çıktıktan sonra sola kıvrılıp hedefe paralel park et.",
    }),
  );

  // 34. Hedef Platform
  push((i) =>
    plazaCourse(i, {
      name: "Hedef Platform",
      diff: 1,
      mech: "ramp",
      w: 24,
      d: 40,
      goal: { x: 0, z: -26.5, h: Math.PI, width: 4.5, length: 7.8, y: 1.6 },
      ramps: [
        { id: "r1", x: 0, z: -12.5, w: 5.6, l: 6.2, fromY: 0, toY: 1.6, dir: -1 },
      ],
      decks: [
        { minX: -6.8, maxX: 6.8, minZ: -32.0, maxZ: -15.6, y: 1.6, rails: true, entranceSide: "south" },
      ],
      hint: "Geniş rampayı çık ve korkuluklu güvenli ada platformunun ortasına park et.",
    }),
  );

  // =========================================================================
  // 5. ÇATI SEPETİ & KARPUZ TAŞIMA (Bölüm 35–40)
  // =========================================================================

  // 35. Pazar Yolu
  push((i) =>
    laneCourse(i, {
      name: "Pazar Yolu",
      diff: 1,
      mech: "cargo",
      half: 4.1,
      segments: [[7], [55, 7.8], [-55, 7.8], [8]],
      cargo: { count: 15, minKeep: 5 },
      hint: "Çatındaki 15 karpuzdan en az 5 tanesini dökmeden S virajından geçip park et.",
    }),
  );

  // 36. Kasisli Sokak
  push((i) =>
    laneCourse(i, {
      name: "Kasisli Sokak",
      diff: 1,
      mech: "cargo",
      half: 4.1,
      segments: [[28]],
      cargo: { count: 15, minKeep: 6 },
      bumps: [
        { x: 0, z: -8, w: 7.4, l: 1.4, h: 0.28 },
        { x: 0, z: -15, w: 7.4, l: 1.4, h: 0.28 },
        { x: 0, z: -22, w: 7.4, l: 1.4, h: 0.28 },
      ],
      hint: "Sarı kasislerden yavaş geç yoksa karpuzlar sıçrar! En az 6 karpuzla park et.",
    }),
  );

  // 37. Yumuşak Fren
  push((i) =>
    laneCourse(i, {
      name: "Yumuşak Fren",
      diff: 2,
      mech: "cargo",
      half: 4.0,
      segments: [[30]],
      cargo: { count: 15, minKeep: 7 },
      bumps: [{ x: 0, z: -14, w: 7.4, l: 1.3, h: 0.24 }],
      hint: "Ani el freni çekmeden yumuşakça yavaşla; 15 karpuzdan en az 7'sini koru.",
    }),
  );

  // 38. Liman Sevkiyatı
  push((i) =>
    laneCourse(i, {
      name: "Liman Sevkiyatı",
      diff: 2,
      mech: "cargo",
      half: 4.0,
      segments: [[6], [-85, 7.6], [4], [85, 7.6], [7]],
      cargo: { count: 15, minKeep: 7 },
      hint: "Liman dubaları arasında akıcı ve nazik direksiyonla karpuzları dökme.",
    }),
  );

  // 39. Kavun & Karpuz Turu
  push((i) =>
    laneCourse(i, {
      name: "Kavun & Karpuz Turu",
      diff: 2,
      mech: "cargo",
      half: 3.9,
      segments: [[5], [120, 7.4], [6], [-60, 7.5], [7]],
      cargo: { count: 15, minKeep: 6 },
      bumps: [{ x: 0, z: -4, w: 7.0, l: 1.3, h: 0.22 }],
      hint: "Geniş dönüşte hızını kontrol et, en az 6 karpuzla hedefe ulaş.",
    }),
  );

  // 40. Hasat Finali
  push((i) =>
    plazaCourse(i, {
      name: "Hasat Finali",
      diff: 2,
      mech: "cargo",
      w: 28,
      d: 36,
      goal: { x: 6, z: -24, h: Math.PI, width: 4.2, length: 7.4, y: 0 },
      cargo: { count: 15, minKeep: 8, startsEmpty: true, pickup: { x: -6, z: -10, r: 2.5 } },
      bumps: [{ x: 2, z: -17, w: 8.0, l: 1.3, h: 0.24 }],
      hint: "Önce soldaki sarı yükleme noktasından karpuzları sepete al, sarsmadan sağdaki parka götür.",
    }),
  );

  // =========================================================================
  // 6. MEYDANDA HAVADAN BALON / PARAŞÜT TOPLAMA (Bölüm 41–46)
  // =========================================================================

  // 41. İlk Meydan Avı
  push((i) =>
    plazaCourse(i, {
      name: "İlk Meydan Avı",
      diff: 1,
      mech: "balloon",
      w: 32,
      d: 32,
      goal: { x: 0, z: -21, h: Math.PI, width: 4.4, length: 7.6, y: 0 },
      balloons: { target: 4, maxActive: 2, windX: 0, windZ: 0 },
      obstacles: [
        { x: -8, z: -12, w: 2.4, l: 2.4, h: 1.8 },
        { x: 8, z: -12, w: 2.4, l: 2.4, h: 1.8 },
      ],
      hint: "Park alanı başta pasif! Havadan süzülen 4 balonu yakala, sonra park et.",
    }),
  );

  // 42. Renkli İniş
  push((i) =>
    plazaCourse(i, {
      name: "Renkli İniş",
      diff: 1,
      mech: "balloon",
      w: 34,
      d: 34,
      goal: { x: -8, z: -22, h: Math.PI, width: 4.4, length: 7.6, y: 0 },
      balloons: { target: 5, maxActive: 3, windX: 0, windZ: 0 },
      obstacles: [
        { x: 0, z: -12, w: 3.0, l: 3.0, h: 2.0 },
        { x: 9, z: -16, w: 2.4, l: 5.5, h: 2.1 },
      ],
      hint: "Zemindeki balon gölgelerini takip edip 5 balon yakala, ardından park alanına gir.",
    }),
  );

  // 43. Konteyner Avlusu
  push((i) =>
    plazaCourse(i, {
      name: "Konteyner Avlusu",
      diff: 2,
      mech: "balloon",
      w: 36,
      d: 36,
      goal: { x: 8, z: -23, h: Math.PI, width: 4.4, length: 7.6, y: 0 },
      balloons: { target: 6, maxActive: 3, windX: 0, windZ: 0 },
      obstacles: [
        { x: -9, z: -10, w: 2.5, l: 6.2, h: 2.4, color: "#4c656b" },
        { x: 9, z: -11, w: 2.5, l: 6.2, h: 2.4, color: "#92745c" },
        { x: -3, z: -20, w: 5.8, l: 2.4, h: 2.4, color: "#4c656b" },
      ],
      hint: "Konteynerlerin arasından geçip 6 paraşütlü balonu topla, sonra sağdaki parka gir.",
    }),
  );

  // 44. Bonuslu Balonlar
  push((i) =>
    plazaCourse(i, {
      name: "Bonuslu Balonlar",
      diff: 2,
      mech: "balloon",
      w: 34,
      d: 34,
      goal: { x: 0, z: -12, h: Math.PI, width: 4.6, length: 7.8, y: 0 },
      balloons: { target: 6, maxActive: 3, windX: 0, windZ: 0 },
      obstacles: [
        { x: -9, z: -7, w: 2.2, l: 2.2, h: 1.6 },
        { x: 9, z: -7, w: 2.2, l: 2.2, h: 1.6 },
        { x: -9, z: -19, w: 2.2, l: 2.2, h: 1.6 },
        { x: 9, z: -19, w: 2.2, l: 2.2, h: 1.6 },
      ],
      hint: "Aynı anda 3 balon birden düşer; 6 tanesini topla ve ortadaki dev podyuma park et.",
    }),
  );

  // 45. Büyük Meydan Turu
  push((i) =>
    plazaCourse(i, {
      name: "Büyük Meydan Turu",
      diff: 2,
      mech: "balloon",
      w: 38,
      d: 38,
      goal: { x: -11, z: -24, h: Math.PI / 2, width: 4.5, length: 7.6, y: 0 },
      balloons: { target: 7, maxActive: 3, windX: 0, windZ: 0 },
      obstacles: [
        { x: -6, z: -10, w: 2.2, l: 2.2, h: 2.6 },
        { x: 6, z: -10, w: 2.2, l: 2.2, h: 2.6 },
        { x: 0, z: -20, w: 2.6, l: 2.6, h: 2.6 },
      ],
      hint: "Geniş sütunlu meydanda 7 balon topla ve köşedeki garaja park et.",
    }),
  );

  // 46. Rüzgârlı Teras
  push((i) =>
    plazaCourse(i, {
      name: "Rüzgârlı Teras",
      diff: 2,
      mech: "balloon",
      w: 36,
      d: 34,
      goal: { x: 0, z: -22, h: Math.PI, width: 4.5, length: 7.6, y: 0 },
      balloons: { target: 5, maxActive: 3, windX: 0.75, windZ: 0.25 },
      obstacles: [
        { x: -9, z: -14, w: 2.6, l: 2.6, h: 1.8 },
        { x: 9, z: -14, w: 2.6, l: 2.6, h: 1.8 },
      ],
      hint: "Rüzgâr balonları hafifçe yana kaydırır; gölge halkasını yakala (5 adet) ve park et.",
    }),
  );

  // =========================================================================
  // 7. EK YARATICI & RAHAT MEKANİKLER (Bölüm 47–54)
  // =========================================================================

  // 47. Oto Yıkama Tüneli
  push((i) =>
    plazaCourse(i, {
      name: "Oto Yıkama Tüneli",
      diff: 1,
      mech: "special",
      w: 24,
      d: 36,
      goal: { x: 0, z: -24.5, h: Math.PI, width: 4.2, length: 7.4, y: 0 },
      washZone: { x: 0, z: -11.5, w: 4.4, l: 6.5 },
      obstacles: [
        { x: -3.2, z: -11.5, w: 0.9, l: 6.5, h: 2.5, color: "#4e7a9e" },
        { x: 3.2, z: -11.5, w: 0.9, l: 6.5, h: 2.5, color: "#4e7a9e" },
      ],
      hint: "Önce mavi köpüklü yıkama tünelinden geçip aracı parlat, ardından yeşil alana park et.",
    }),
  );

  // 48. Şarj & Yakıt Durağı
  push((i) =>
    plazaCourse(i, {
      name: "Şarj & Yakıt Durağı",
      diff: 1,
      mech: "special",
      w: 26,
      d: 34,
      goal: { x: 5.5, z: -22.5, h: Math.PI, width: 4.2, length: 7.4, y: 0 },
      chargeZone: { x: -5.5, z: -11, r: 2.3, hold: 1.8 },
      obstacles: [
        { x: -9.5, z: -11, w: 1.8, l: 3.0, h: 2.2, color: "#2d6e5a" },
      ],
      hint: "Soldaki parlayan şarj istasyonunda 2 saniye bekle, dolunca sağdaki parka geç.",
    }),
  );

  // 49. Yürüyen Bant Köprüsü
  push((i) =>
    plazaCourse(i, {
      name: "Yürüyen Bant Köprüsü",
      diff: 2,
      mech: "special",
      w: 26,
      d: 36,
      goal: { x: 0, z: -24, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      conveyors: [
        { x: 0, z: -12, w: 9.0, l: 8.0, fx: 2.2, fz: 0 },
      ],
      cones: [
        { x: -5.5, z: -12 },
        { x: 5.5, z: -12 },
      ],
      hint: "Yürüyen bant seni sağa doğru kaydırır; hafifçe sola kırarak karşıya geç ve park et.",
    }),
  );

  // 50. Hareketli Feribot
  push((i) =>
    plazaCourse(i, {
      name: "Hareketli Feribot",
      diff: 2,
      mech: "special",
      w: 26,
      d: 44,
      water: { minZ: -24.5, maxZ: -7.5 },
      goal: { x: 0, z: -32.5, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      ferries: [
        { id: "f1", x1: 0, z1: -11.5, x2: 0, z2: -20.5, w: 5.8, l: 8.2, speed: 2.4 },
      ],
      hint: "İskelede bekleyen feribotun üstüne çık, karşı kıyıya geçince inip park et.",
    }),
  );

  // 51. Döner Zemin (Carousel)
  push((i) =>
    plazaCourse(i, {
      name: "Döner Zemin",
      diff: 2,
      mech: "special",
      w: 28,
      d: 34,
      goal: { x: 0, z: -23, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      turntables: [
        { x: 0, z: -11.5, r: 6.2, omega: 0.36 },
      ],
      hint: "Yavaşça dönen dev plakanın üstünden sakinçe geç ve karşıdaki cebe park et.",
    }),
  );

  // 52. Mıknatıslı Çöp Toplama
  push((i) =>
    plazaCourse(i, {
      name: "Mıknatıslı Temizlik",
      diff: 1,
      mech: "special",
      w: 32,
      d: 32,
      goal: { x: 0, z: -20.5, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      barrels: [
        { id: 0, x: -6.5, z: -6.5 },
        { id: 1, x: 6.5, z: -6.5 },
        { id: 2, x: 0, z: -12 },
        { id: 3, x: -7.5, z: -15.5 },
        { id: 4, x: 7.5, z: -15.5 },
      ],
      hint: "Sahadaki 5 metal varile dokunup hepsini topla (hasar vermez!), sonra parka geç.",
    }),
  );

  // 53. Fotoğraf Çekimi
  push((i) =>
    plazaCourse(i, {
      name: "Fotoğraf Çekimi",
      diff: 1,
      mech: "special",
      w: 28,
      d: 34,
      goal: { x: 0, z: -23, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      photoZones: [
        { id: "p1", x: -5.8, z: -9.5, r: 2.2, hold: 0.8 },
        { id: "p2", x: 5.8, z: -15.5, r: 2.2, hold: 0.8 },
      ],
      hint: "İki spot ışıklı karede kısa poz ver (1 saniye dur), flaş patlayınca VIP alana park et.",
    }),
  );

  // 54. Buz Pistinde Kayma
  push((i) =>
    plazaCourse(i, {
      name: "Buz Pistinde Kayma",
      diff: 2,
      mech: "special",
      w: 32,
      d: 36,
      ice: true,
      goal: { x: 5.5, z: -24, h: Math.PI, width: 4.7, length: 8.0, y: 0 },
      cones: [
        { x: -3.5, z: -10 }, { x: 4.5, z: -12 },
        { x: -4.5, z: -18 }, { x: 0.8, z: -20 },
      ],
      hint: "Buzlu zeminde araç biraz daha uzun kayar; erken fren yap ve nazikçe dön.",
    }),
  );

  // =========================================================================
  // 8. EĞLENCELİ İKİLİ KOMBİNASYONLAR (Bölüm 55–60)
  // =========================================================================

  // 55. Düğmeli Asansör
  push((i) =>
    plazaCourse(i, {
      name: "Düğmeli Asansör",
      diff: 2,
      mech: "combo",
      w: 26,
      d: 42,
      goal: { x: 0, z: -30.5, h: Math.PI, width: 4.2, length: 7.5, y: 3.2 },
      buttons: [
        { id: "b1", x: -5.6, z: -6.5, r: 1.6, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -4.8, z1: -10.5, x2: 4.8, z2: -10.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -8.8, z: -10.5, w: 7.8, l: 1.0, h: 1.5 },
        { x: 8.8, z: -10.5, w: 7.8, l: 1.0, h: 1.5 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -15.5, w: 4.8, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -7, maxX: 7, minZ: -35.5, maxZ: -19.4, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Önce sarı düğmeyle kapıyı aç, sonra asansöre binip üst katta park et.",
    }),
  );

  // 56. Trafikli Rampa
  push((i) =>
    plazaCourse(i, {
      name: "Trafikli Rampa",
      diff: 2,
      mech: "combo",
      w: 28,
      d: 44,
      goal: { x: 0, z: -33, h: Math.PI, width: 4.4, length: 7.6, y: 2.0 },
      traffic: [
        { id: "t1", model: "taxi", color: "#f2c12e", path: [{ x: -11, z: -8.5 }, { x: 11, z: -8.5 }], speed: 4.0, phase: 0.15 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -15.5, w: 5.4, l: 6.6, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -7.5, maxX: 7.5, minZ: -38.0, maxZ: -18.8, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Yoldan geçen taksiyi bekle, önün boşalınca hızlanıp rampadan üst kata atla.",
    }),
  );

  // 57. Karpuzlu Asansör
  push((i) =>
    plazaCourse(i, {
      name: "Karpuzlu Asansör",
      diff: 2,
      mech: "combo",
      w: 24,
      d: 40,
      goal: { x: 0, z: -28.5, h: Math.PI, width: 4.3, length: 7.5, y: 3.2 },
      cargo: { count: 15, minKeep: 6 },
      elevators: [
        { id: "e1", x: 0, z: -13.0, w: 4.8, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -7, maxX: 7, minZ: -33.5, maxZ: -16.9, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Çatında 15 karpuzla sarsmadan asansöre park et, üst kata çıkıp en az 6 karpuzla bitir.",
    }),
  );

  // 58. Balon & Bariyer
  push((i) =>
    plazaCourse(i, {
      name: "Balon & Bariyer",
      diff: 2,
      mech: "combo",
      w: 32,
      d: 36,
      goal: { x: 0, z: -25.5, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      balloons: {
        target: 4,
        maxActive: 2,
        windX: 0,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -12, maxX: 12, minZ: -16.0, maxZ: -4.5 },
      },
      gates: [
        { id: "g1", x1: -5.4, z1: -19.5, x2: 5.4, z2: -19.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -10.2, z: -19.5, w: 9.2, l: 1.0, h: 1.6 },
        { x: 10.2, z: -19.5, w: 9.2, l: 1.0, h: 1.6 },
      ],
      hint: "Ön meydanda 4 balon yakala; hedefe ulaşınca yeşil kapı otomatik açılacak!",
    }),
  );

  // 59. Trafik & Kasisli Sepet
  push((i) =>
    plazaCourse(i, {
      name: "Trafik & Sepet",
      diff: 2,
      mech: "combo",
      w: 28,
      d: 36,
      goal: { x: 0, z: -25, h: Math.PI, width: 4.3, length: 7.5, y: 0 },
      cargo: { count: 15, minKeep: 6 },
      bumps: [
        { x: 0, z: -7, w: 8.0, l: 1.3, h: 0.24 },
        { x: 0, z: -18, w: 8.0, l: 1.3, h: 0.24 },
      ],
      traffic: [
        { id: "t1", model: "tractor", color: "#4ca64c", path: [{ x: -11, z: -12.5 }, { x: 11, z: -12.5 }], speed: 3.1, phase: 0.25 },
      ],
      hint: "Kasislerden yavaş geçip traktöre yol ver; en az 6 karpuzla parkı tamamla.",
    }),
  );

  // 60. Büyük Şenlik Finali
  push((i) =>
    plazaCourse(i, {
      name: "Büyük Şenlik Finali",
      diff: 3,
      mech: "combo",
      w: 36,
      d: 56,
      goal: { x: 0, z: -41.5, h: Math.PI, width: 4.8, length: 8.0, y: 2.0 },
      washZone: { x: 0, z: -8.0, w: 4.8, l: 5.5 },
      balloons: { target: 3, maxActive: 3, windX: 0, windZ: 0, area: { minX: -11, maxX: 11, minZ: -20, maxZ: -12 } },
      ramps: [
        { id: "r1", x: 0, z: -26.5, w: 5.8, l: 6.4, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -9.5, maxX: 9.5, minZ: -47.0, maxZ: -29.7, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Yıkama tünelinden geç, 3 şenlik balonunu yakala ve rampadan podyuma park et!",
    }),
  );

  // =========================================================================
  // 8. HAVA DURUMU, GECE, RÖMORK & VALE SERVİS PARKURLARI (Bölüm 61–68)
  // =========================================================================

  // 61. Gece Vardiyası
  push((i) =>
    laneCourse(i, {
      name: "Gece Vardiyası",
      diff: 2,
      mech: "weather",
      weather: "night",
      half: 3.65,
      segments: [[7], [90, 7.2], [9], [-85, 7.2], [8]],
      goalSize: [4.0, 7.3],
      hint: "Karanlık depoda farların açık olmasa bile sokak lambalarını takip ederek park et.",
    }),
  );

  // 62. Yağmurlu Şikan
  push((i) =>
    laneCourse(i, {
      name: "Yağmurlu Şikan",
      diff: 2,
      mech: "weather",
      weather: "rain",
      half: 3.65,
      segments: [[6], [58, 6.8], [-116, 6.8], [58, 6.8], [8]],
      goalSize: [4.0, 7.3],
      hint: "Yağmurlu ıslak asfaltta fren mesafesi uzar, virajlara erkenden yavaşlayarak gir.",
    }),
  );

  // 63. Sisli Liman
  push((i) =>
    plazaCourse(i, {
      name: "Sisli Liman",
      diff: 2,
      mech: "weather",
      weather: "fog",
      w: 30,
      d: 36,
      goal: { x: 4, z: -26, h: Math.PI, width: 4.2, length: 7.4, y: 0 },
      buttons: [
        { id: "b1", x: -6.5, z: -11, r: 1.6, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.5, z1: -18, x2: 5.5, z2: -18, color: "#e6a23c" },
      ],
      obstacles: [
        { x: -10.5, z: -18, w: 9, l: 1.0, h: 1.5 },
        { x: 10.5, z: -18, w: 9, l: 1.0, h: 1.5 },
        { x: 5.5, z: -10, w: 3.4, l: 1.8, h: 1.5 },
      ],
      hint: "Yoğun liman sisinde soldaki sarı düğmeye basıp bariyeri aç ve parka ilerle.",
    }),
  );

  // 64. Römork İlk Çekim
  push((i) =>
    plazaCourse(i, {
      name: "Römork İlk Çekim",
      diff: 2,
      mech: "trailer",
      w: 32,
      d: 46,
      goal: { x: 0, z: -31.5, h: Math.PI, width: 5.0, length: 14.2, y: 0 },
      trailer: { length: 4.6, width: 2.05, wheelbase: 3.3, color: "#4e6d82" },
      obstacles: [
        { x: -7.5, z: -14, w: 5.0, l: 1.4, h: 1.5 },
        { x: 7.5, z: -20, w: 5.0, l: 1.4, h: 1.5 },
      ],
      cones: [
        { x: -3.2, z: -23.5 },
        { x: 3.2, z: -23.5 },
      ],
      hint: "Aracının arkasındaki römorkla geniş yaylar çizerek hem aracı hem römorku alana sığdır.",
    }),
  );

  // 65. Geri Römork Rampası
  push((i) =>
    plazaCourse(i, {
      name: "Römork Geri Yanaşma",
      diff: 3,
      mech: "trailer",
      w: 34,
      d: 42,
      reverse: true,
      goal: { x: 0, z: -19, h: 0, width: 5.2, length: 14.4, y: 0 },
      trailer: { length: 4.5, width: 2.0, wheelbase: 3.2, color: "#c98532" },
      cones: [
        { x: -3.5, z: -11.0 },
        { x: 3.5, z: -11.0 },
        { x: -3.5, z: -27.0 },
        { x: 3.5, z: -27.0 },
      ],
      hint: "Önce ileri çıkıp hizalan, sonra geri viteste römorku ters yöne kırarak yükleme alanına yanaştır.",
    }),
  );

  // 66. Yağmurlu Çiftlik Römorku
  push((i) =>
    plazaCourse(i, {
      name: "Yağmurlu Römork",
      diff: 3,
      mech: "trailer",
      weather: "rain",
      w: 34,
      d: 46,
      goal: { x: -6, z: -32.5, h: Math.PI, width: 5.0, length: 14.2, y: 0 },
      trailer: { length: 4.4, width: 1.95, wheelbase: 3.1, color: "#4b8c4f" },
      obstacles: [
        { x: 2, z: -12, w: 4.4, l: 1.4, h: 1.5 },
        { x: -6, z: -20, w: 4.4, l: 1.4, h: 1.5 },
      ],
      hint: "Islak zeminde ağır römorkla savrulmadan engelleri dolan ve yeşil alana park et.",
    }),
  );

  // 67. Çok Aşamalı Vale & Servis
  push((i) =>
    plazaCourse(i, {
      name: "Vale & Servis Hattı",
      diff: 2,
      mech: "combo",
      w: 34,
      d: 44,
      goal: { x: 8, z: -34, h: Math.PI, width: 4.4, length: 7.6, y: 0 },
      valetPoints: [
        { id: "v1", label: "1. Vale Teslim", x: -9, z: -10, r: 2.2 },
        { id: "v2", label: "2. VIP Kapı", x: 9, z: -18, r: 2.2 },
      ],
      repairZone: { x: -9, z: -26, w: 4.6, l: 6.2 },
      washZone: { x: 0, z: -34, w: 4.6, l: 5.8 },
      obstacles: [
        { x: 0, z: -15, w: 4.2, l: 2.2, h: 1.5 },
        { x: 0, z: -24, w: 4.2, l: 2.2, h: 1.5 },
      ],
      hint: "Sırayla 1. ve 2. vale noktalarına uğra, yıkamadan geçip VIP alana park et; çarparsan tamir istasyonunu kullan!",
    }),
  );

  // 68. Gece Fırtına Finali
  push((i) =>
    plazaCourse(i, {
      name: "Gece Fırtına Finali",
      diff: 3,
      mech: "combo",
      weather: "night_rain",
      w: 38,
      d: 58,
      goal: { x: 0, z: -43, h: Math.PI, width: 4.8, length: 8.2, y: 2.0 },
      buttons: [
        { id: "b1", x: -9, z: -13, r: 1.65, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.6, z1: -21, x2: 5.6, z2: -21, color: "#d4fa52" },
      ],
      obstacles: [
        { x: -11.5, z: -21, w: 11.8, l: 1.0, h: 1.6 },
        { x: 11.5, z: -21, w: 11.8, l: 1.0, h: 1.6 },
      ],
      repairZone: { x: 10, z: -11, w: 4.5, l: 5.8 },
      ramps: [
        { id: "r1", x: 0, z: -27.5, w: 5.8, l: 6.4, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -9.5, maxX: 9.5, minZ: -48.5, maxZ: -30.7, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Gece fırtınasında düğmeye basıp bariyeri aç, yağmurlu rampadan podyuma çık ve park et!",
    }),
  );

  // Interleave base 58 career courses (levels 11–68) across mechanics & escalating difficulty
  // so players never get 5–6 identical mechanics back-to-back.
  const mixedOrder = [
    // Wave 1 (Intro mix, diff 1)
    0, 30, 6, 24, 12, 18, 36, 1, 31, 7, 25, 17, 23, 37,
    // Wave 2 (Escalating mix + weather + first combo, diff 1–2)
    2, 32, 13, 41, 19, 26, 8, 50, 3, 42, 33, 14, 44, 27,
    // Wave 3 (Mid-career variety + trailers + combos, diff 2)
    38, 20, 4, 9, 47, 53, 15, 39, 51, 28, 45, 34, 10, 5,
    // Wave 4 (Advanced combos, hazards, trailers & finales, diff 2–3)
    40, 21, 46, 52, 16, 35, 48, 11, 43, 22, 29, 56, 54, 49, 55, 57,
  ];
  const out = mixedOrder.map((rawIdx, pos) => raw[rawIdx](startIndex + pos));

  // =========================================================================
  // 10. DR. DRIVING, DR. PARKING & ARCADE PARKURLAR (Bölüm 69–120)
  // =========================================================================
  buildArcadeCourses(
    (fn) => out.push(fn(startIndex + out.length)),
    { laneCourse, plazaCourse },
  );

  return out;
}
