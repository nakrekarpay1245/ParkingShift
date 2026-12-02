// Simulation Hub modes catalog and pure world/track generators for Race, Drag, Stunt, City, and Taxi/Cargo.
import { clamp } from "./course.js";

export const SIM_MODES = [
  {
    id: "park",
    kicker: "MOD 01 · KARİYER",
    title: "PARK",
    subtitle: "120 parkur: sıkışık garaj, frensiz, yakıt, süre baskısı, turbo, yağ & final.",
    tag: "120 PARKUR",
    icon: "flag",
  },
  {
    id: "race",
    kicker: "MOD 02 · PİST",
    title: "YARIŞ",
    subtitle: "3 turluk pistte 3 yapay zeka rakibine karşı podyum mücadelesi.",
    tag: "3 TUR · AI",
    icon: "trophy",
  },
  {
    id: "drag",
    kicker: "MOD 03 · 1/4 KM",
    title: "DRAG",
    subtitle: "Işık ağacı kalkışı, paralel rakip ve anlık tepe hızı ölçümü.",
    tag: "240 M DÜZLÜK",
    icon: "arrow",
  },
  {
    id: "stunt",
    kicker: "MOD 04 · ARENA",
    title: "AKROBASI & SERBEST",
    subtitle: "Dev rampalar, uçuş çemberleri, drift ve hava süresi puanı.",
    tag: "SERBEST ARENA",
    icon: "upRight",
  },
  {
    id: "city",
    kicker: "MOD 05 · KEŞİF",
    title: "ŞEHİR HARİTA",
    subtitle: "Geniş bulvarlar, kavşaklar, akan trafik ve serbest şehir sürüşü.",
    tag: "CANLI TRAFİK",
    icon: "route",
  },
  {
    id: "taxi",
    kicker: "MOD 06 · GÖREV",
    title: "TAKSİ & KARGO",
    subtitle: "Yolcu alım ve kargo teslimat noktaları arasında zamana karşı iş.",
    tag: "TESLİMAT",
    icon: "garage",
  },
];

function makePolylineHelper(pts) {
  const path = [];
  const segs = [];
  let d = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = i < pts.length - 1 ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
    const next = i < pts.length - 1 ? b : a;
    const prev = i > 0 ? pts[i - 1] : a;
    const dx = i < pts.length - 1 ? next.x - a.x : a.x - prev.x;
    const dz = i < pts.length - 1 ? next.z - a.z : a.z - prev.z;
    const h = Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : Math.PI;
    path.push({ x: a.x, z: a.z, h, d });
    if (i < pts.length - 1) {
      segs.push({ a, b, len: Math.max(0.01, len), d0: d, h });
      d += Math.max(0.01, len);
    }
  }
  const distance = Math.max(1, d);
  const at = (s) => {
    const ss = clamp(s, 0, distance);
    for (const seg of segs) {
      if (ss <= seg.d0 + seg.len || seg === segs[segs.length - 1]) {
        const u = clamp((ss - seg.d0) / seg.len, 0, 1);
        return {
          x: seg.a.x + (seg.b.x - seg.a.x) * u,
          z: seg.a.z + (seg.b.z - seg.a.z) * u,
          h: seg.h,
          d: ss,
        };
      }
    }
    return path[0];
  };
  return { path, distance, at };
}

export function makeRaceCourse(weather = "clear", totalLaps = 3) {
  const box = { minX: -54, maxX: 54, minZ: -64, maxZ: 44 };
  const raceLoop = [
    { x: 0, z: 0 },
    { x: 0, z: -28 },
    { x: 0, z: -48 },
    { x: -16, z: -53 },
    { x: -34, z: -46 },
    { x: -40, z: -26 },
    { x: -40, z: 4 },
    { x: -34, z: 24 },
    { x: -16, z: 32 },
    { x: 0, z: 24 },
    { x: 0, z: 12 },
  ];
  const checkpoints = [
    { id: "cp0", x: 0, z: -42, r: 8.5, h: Math.PI },
    { id: "cp1", x: -40, z: -12, r: 8.5, h: 0 },
    { id: "cp2", x: -14, z: 31, r: 8.5, h: Math.PI * 0.5 },
    { id: "cp3", x: 0, z: 0, r: 8.5, h: Math.PI, isFinish: true },
  ];
  const helper = makePolylineHelper([...raceLoop, raceLoop[0]]);
  const cones = [];
  // Apex kerb markers along inner island corners
  const kerbPts = [
    [-8, -42],
    [-29, -40],
    [-31, 16],
    [-8, 22],
  ];
  for (const [kx, kz] of kerbPts) {
    cones.push({ x: kx, z: kz, r: 0.28, id: cones.length });
  }
  const obstacles = [
    // Infield grandstand & paddock island (safely clear of 13m track corridor)
    { x: -20, z: -11, w: 12, l: 30, h: 2.6, color: "#3d4a4c" },
    { x: -20, z: -11, w: 7, l: 18, h: 5.2, color: "#4e5c5f" },
    // Outer trackside barriers / tire walls
    { x: 18, z: -18, w: 4.5, l: 36, h: 2.2, color: "#525a5b" },
  ];
  const aiLoop1 = raceLoop.map((p) => ({ x: p.x + 2.1, z: p.z }));
  const aiLoop2 = raceLoop.map((p) => ({ x: p.x - 2.1, z: p.z }));
  const traffic = [
    {
      id: "racer_1",
      model: "gt",
      color: "#e63946",
      speed: 17.5,
      loop: true,
      phase: 0.028,
      waitAtStart: 3.0,
      isRacer: true,
      name: "Apex GT",
      path: aiLoop1,
    },
    {
      id: "racer_2",
      model: "nova",
      color: "#38a3f1",
      speed: 15.8,
      loop: true,
      phase: 0.008,
      waitAtStart: 3.0,
      isRacer: true,
      name: "Nova Sport",
      path: aiLoop2,
    },
    {
      id: "racer_3",
      model: "muscle",
      color: "#f4a261",
      speed: 14.2,
      loop: true,
      phase: 0.98,
      waitAtStart: 3.0,
      isRacer: true,
      name: "V8 Muscle",
      path: aiLoop1,
    },
  ];
  return {
    i: -10,
    mode: "race",
    isFreeRoam: false,
    name: "Grand Prix Devre Pisti",
    diff: 2,
    mech: "special",
    plaza: true,
    weather,
    half: 7,
    startX: -2.2,
    startZ: 3.5,
    startH: Math.PI,
    path: helper.path,
    segments: [[helper.distance]],
    at: helper.at,
    distance: helper.distance,
    reverse: false,
    hint: "Işıklardan sonra sırayla kontrol kapılarından geç ve 3 turu rakiplerinden önce bitir.",
    goal: { x: 0, z: 0, h: Math.PI, width: 12, length: 5, y: 0 },
    box,
    cones,
    obstacles,
    ramps: [],
    decks: [],
    bumps: [],
    traffic,
    race: {
      totalLaps: clamp(totalLaps, 1, 5),
      checkpoints,
      loop: raceLoop,
      loopLength: helper.distance,
    },
  };
}

export function makeDragCourse(weather = "clear", carTop = 22) {
  const box = { minX: -14, maxX: 14, minZ: -265, maxZ: 14 };
  const finishZ = -240;
  const helper = makePolylineHelper([
    { x: -3.2, z: 0 },
    { x: -3.2, z: finishZ },
  ]);
  const rivalSpeed = clamp(carTop * 0.95, 19, 44);
  const cones = [];
  for (let z = -20; z >= -220; z -= 40) {
    cones.push({ x: -11.5, z, r: 0.27, id: cones.length });
    cones.push({ x: 11.5, z, r: 0.27, id: cones.length });
  }
  const traffic = [
    {
      id: "drag_rival",
      model: "hyper",
      color: "#ff4757",
      speed: rivalSpeed,
      loop: false,
      once: true,
      phase: 0,
      waitAtStart: 3.0,
      isRacer: true,
      name: "Valkyrie Drag",
      path: [
        { x: 3.2, z: 0 },
        { x: 3.2, z: finishZ - 14 },
      ],
    },
  ];
  return {
    i: -11,
    mode: "drag",
    isFreeRoam: false,
    name: "240m Çeyrek Pist Drag",
    diff: 2,
    mech: "special",
    plaza: true,
    weather,
    half: 5.5,
    startX: -3.2,
    startZ: 0,
    startH: Math.PI,
    path: helper.path,
    segments: [[helper.distance]],
    at: helper.at,
    distance: helper.distance,
    reverse: false,
    hint: "Yeşil ışık yandığında tam gaz kalk ve 240 metre bitiş çizgisini rakibinden önce geç!",
    goal: { x: 0, z: finishZ, h: Math.PI, width: 16, length: 6, y: 0 },
    box,
    cones,
    obstacles: [
      { x: -12.6, z: -120, w: 1.2, l: 256, h: 1.1, color: "#4b5556" },
      { x: 12.6, z: -120, w: 1.2, l: 256, h: 1.1, color: "#4b5556" },
    ],
    ramps: [],
    decks: [],
    bumps: [],
    traffic,
    drag: {
      startZ: 0,
      finishZ,
      distance: Math.abs(finishZ),
      countdown: 3.0,
    },
  };
}

export function makeStuntCourse(weather = "clear") {
  const box = { minX: -48, maxX: 48, minZ: -86, maxZ: 10 };
  const helper = makePolylineHelper([
    { x: 0, z: 0 },
    { x: 0, z: -72 },
  ]);
  const cones = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cones.push({
      x: 24 + Math.cos(a) * 6.5,
      z: -36 + Math.sin(a) * 6.5,
      r: 0.27,
      id: cones.length,
    });
  }
  const ramps = [
    // Center spine twin jump ramps into high bridge deck
    { id: "sr1", x: 0, z: -16, w: 6.4, l: 7.4, fromY: 0, toY: 2.3, dir: -1 },
    { id: "sr2", x: 0, z: -48, w: 6.4, l: 7.4, fromY: 0, toY: 2.3, dir: 1 },
    // West mega launch kicker
    { id: "sr3", x: -24, z: -26, w: 6.0, l: 8.2, fromY: 0, toY: 3.2, dir: -1 },
    // West return kicker
    { id: "sr4", x: -24, z: -60, w: 6.0, l: 7.5, fromY: 0, toY: 2.8, dir: 1 },
    // East speed step-up ramp
    { id: "sr5", x: 24, z: -16, w: 5.5, l: 6.8, fromY: 0, toY: 2.0, dir: -1 },
  ];
  const decks = [
    { minX: -5.5, maxX: 5.5, minZ: -44, maxZ: -20, y: 2.3, rails: false, entranceSide: "bothZ" },
    { minX: -29, maxX: -19, minZ: -55, maxZ: -38, y: 2.4, rails: false, entranceSide: "bothZ" },
  ];
  const stuntRings = [
    { id: "ring_1", x: 0, y: 3.3, z: -26, r: 2.8, pts: 250, cooldown: 0 },
    { id: "ring_2", x: 0, y: 3.3, z: -38, r: 2.8, pts: 250, cooldown: 0 },
    { id: "ring_3", x: -24, y: 4.1, z: -33, r: 3.1, pts: 350, cooldown: 0 },
    { id: "ring_4", x: -24, y: 3.6, z: -50, r: 2.9, pts: 300, cooldown: 0 },
    { id: "ring_5", x: 24, y: 2.7, z: -24, r: 2.8, pts: 250, cooldown: 0 },
    { id: "ring_6", x: 16, y: 1.5, z: -64, r: 2.8, pts: 200, cooldown: 0 },
  ];
  return {
    i: -12,
    mode: "stunt",
    isFreeRoam: true,
    isTestTrack: true,
    name: "Akrobasi & Serbest Arena",
    diff: 1,
    mech: "special",
    plaza: true,
    weather,
    half: 16,
    startX: 0,
    startZ: 2,
    startH: Math.PI,
    path: helper.path,
    segments: [[helper.distance]],
    at: helper.at,
    distance: helper.distance,
    reverse: false,
    hint: "Rampalardan fırlayarak parlayan çemberlerden geç, drift at ve hava süresi puanı topla!",
    goal: { x: 0, z: -74, h: Math.PI, width: 7, length: 9, y: 0 },
    box,
    cones,
    obstacles: [
      { x: 24, z: -36, w: 3.6, l: 3.6, h: 1.4, round: true, color: "#4d595c" },
      { x: -36, z: -14, w: 4.5, l: 1.4, h: 1.4, color: "#586366" },
      { x: 36, z: -66, w: 5.0, l: 1.4, h: 1.4, color: "#586366" },
    ],
    ramps,
    decks,
    bumps: [
      { x: 24, z: -6, w: 5.5, l: 0.9, h: 0.16 },
    ],
    repairZone: { x: 38, z: -4, w: 5.0, l: 6.5 },
    washZone: { x: -38, z: -4, w: 5.0, l: 6.5 },
    stunt: {
      rings: stuntRings,
    },
  };
}

function buildCityBlocksAndTraffic(includeWashAndRepair = true) {
  const box = { minX: -48, maxX: 48, minZ: -84, maxZ: 12 };
  // 4 urban city quadrants cleanly framed by wide 14m boulevards at x = -36, 0, +36 and z = -72, -36, 0
  const obstacles = [
    // SW quadrant (-18, -18)
    { x: -22, z: -14, w: 7.4, l: 7.4, h: 7.8, color: "#4e5a63" },
    { x: -14, z: -22, w: 7.2, l: 7.2, h: 11.4, color: "#686258" },
    { x: -22, z: -23, w: 5.8, l: 5.6, h: 5.4, color: "#3d4d54" },
    // SE quadrant (+18, -18)
    { x: 14, z: -14, w: 7.4, l: 7.2, h: 9.2, color: "#5e635a" },
    { x: 22, z: -22, w: 7.2, l: 7.4, h: 13.0, color: "#3c4b55" },
    { x: 14, z: -23, w: 6.2, l: 5.6, h: 6.1, color: "#6f6458" },
    // NW quadrant (-18, -54)
    { x: -22, z: -50, w: 7.4, l: 7.4, h: 12.2, color: "#45535c" },
    { x: -14, z: -58, w: 7.2, l: 7.2, h: 8.2, color: "#625b52" },
    { x: -22, z: -59, w: 5.8, l: 5.8, h: 5.6, color: "#51615c" },
    // NE quadrant (+18, -54)
    { x: 14, z: -50, w: 7.2, l: 7.4, h: 10.6, color: "#59554d" },
    { x: 22, z: -58, w: 7.4, l: 7.2, h: 14.2, color: "#384752" },
    { x: 14, z: -59, w: 6.0, l: 5.8, h: 6.5, color: "#4f6266" },
  ];
  const traffic = [
    {
      id: "city_t1",
      model: "taxi",
      color: "#f2c12e",
      speed: 8.6,
      loop: true,
      phase: 0.12,
      path: [
        { x: -34, z: 2 },
        { x: -34, z: -70 },
        { x: 34, z: -70 },
        { x: 34, z: 2 },
      ],
    },
    {
      id: "city_t2",
      model: "togg_t10x",
      color: "#3f7ea3",
      speed: 9.2,
      loop: true,
      phase: 0.62,
      path: [
        { x: 38, z: -2 },
        { x: -38, z: -2 },
        { x: -38, z: -34 },
        { x: 38, z: -34 },
      ],
    },
    {
      id: "city_t3",
      model: "bus",
      color: "#d94f3d",
      speed: 7.1,
      loop: true,
      phase: 0.35,
      path: [
        { x: 3, z: -68 },
        { x: 3, z: -4 },
        { x: -32, z: -4 },
        { x: -32, z: -68 },
      ],
    },
    {
      id: "city_t4",
      model: "police",
      color: "#223447",
      speed: 9.8,
      loop: true,
      phase: 0.78,
      path: [
        { x: -3, z: -6 },
        { x: -3, z: -74 },
        { x: 32, z: -74 },
        { x: 32, z: -6 },
      ],
    },
  ];
  return {
    box,
    obstacles,
    traffic,
    washZone: includeWashAndRepair ? { x: -41, z: -18, w: 4.5, l: 6.2 } : null,
    repairZone: includeWashAndRepair ? { x: 41, z: -18, w: 4.5, l: 6.2 } : null,
  };
}

export function makeCityCourse(weather = "clear") {
  const { box, obstacles, traffic, washZone, repairZone } = buildCityBlocksAndTraffic(true);
  const helper = makePolylineHelper([
    { x: 0, z: 0 },
    { x: 0, z: -72 },
  ]);
  return {
    i: -13,
    mode: "city",
    isFreeRoam: true,
    isTestTrack: true,
    name: "Şehir Haritası · Serbest Gezinti",
    diff: 1,
    mech: "traffic",
    plaza: true,
    weather,
    half: 7,
    startX: 0,
    startZ: 2,
    startH: Math.PI,
    path: helper.path,
    segments: [[helper.distance]],
    at: helper.at,
    distance: helper.distance,
    reverse: false,
    hint: "Bulvarlarda serbestçe dolaş, korna (H) ile trafikteki araçlardan yol iste ve şehri keşfet.",
    goal: { x: 0, z: -72, h: Math.PI, width: 6, length: 8, y: 0 },
    box,
    cones: [],
    obstacles,
    ramps: [],
    decks: [],
    bumps: [
      { x: 0, z: -18, w: 8.5, l: 0.85, h: 0.14 },
      { x: 0, z: -54, w: 8.5, l: 0.85, h: 0.14 },
    ],
    traffic,
    washZone,
    repairZone,
    city: {
      avenuesX: [-36, 0, 36],
      avenuesZ: [-72, -36, 0],
    },
  };
}

export function makeDeliveryCourse(jobType = "taxi", weather = "clear") {
  const isCargo = jobType === "cargo";
  const { box, obstacles, traffic, repairZone } = buildCityBlocksAndTraffic(false);
  const helper = makePolylineHelper([
    { x: 0, z: 0 },
    { x: 0, z: -72 },
  ]);
  const jobs = isCargo
    ? [
        {
          id: "job_1",
          pickup: { x: -36, z: -22, r: 3.4, label: "Merkez Lojistik Depo" },
          dropoff: { x: 36, z: -56, r: 3.6, label: "Kuzey Teknoloji Parkı" },
          fare: 135,
        },
        {
          id: "job_2",
          pickup: { x: 14, z: -36, r: 3.4, label: "Sanayi Yükleme Peronu" },
          dropoff: { x: -36, z: -72, r: 3.6, label: "Batı Liman İskelesi" },
          fare: 155,
        },
        {
          id: "job_3",
          pickup: { x: -16, z: -72, r: 3.4, label: "Gümrük Transfer Alanı" },
          dropoff: { x: 36, z: -6, r: 3.6, label: "Güney Dağıtım Merkezi" },
          fare: 180,
        },
      ]
    : [
        {
          id: "job_1",
          pickup: { x: 0, z: -36, r: 3.4, label: "Merkez Meydan Durağı" },
          dropoff: { x: -36, z: -72, r: 3.6, label: "Kuzey İstasyon" },
          fare: 120,
        },
        {
          id: "job_2",
          pickup: { x: -36, z: -20, r: 3.4, label: "Batı Bulvarı" },
          dropoff: { x: 36, z: -36, r: 3.6, label: "Finans Kuleleri" },
          fare: 145,
        },
        {
          id: "job_3",
          pickup: { x: 36, z: -72, r: 3.4, label: "Sahil Otel Girişi" },
          dropoff: { x: 0, z: 0, r: 3.6, label: "Ana Terminal" },
          fare: 170,
        },
      ];
  return {
    i: isCargo ? -15 : -14,
    mode: "taxi",
    jobType: isCargo ? "cargo" : "taxi",
    isFreeRoam: false,
    name: isCargo ? "Kargo Dağıtım Vardiyası" : "Şehir Taksi Vardiyası",
    diff: 2,
    mech: "valet",
    plaza: true,
    weather,
    half: 7,
    startX: 0,
    startZ: 2,
    startH: Math.PI,
    path: helper.path,
    segments: [[helper.distance]],
    at: helper.at,
    distance: helper.distance,
    reverse: false,
    hint: isCargo
      ? "Sarı yükleme noktasından paketi al ve yeşil teslimat noktasına hasarsız ulaştır."
      : "Camgöbeği duraktan yolcunu al ve yeşil varış noktasına güvenle bırak.",
    goal: { x: 0, z: 0, h: Math.PI, width: 6, length: 8, y: 0 },
    box,
    cones: [],
    obstacles,
    ramps: [],
    decks: [],
    bumps: [],
    traffic: traffic.slice(0, 3),
    repairZone,
    city: {
      avenuesX: [-36, 0, 36],
      avenuesZ: [-72, -36, 0],
    },
    delivery: {
      jobType: isCargo ? "cargo" : "taxi",
      jobs,
    },
  };
}
