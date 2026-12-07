// Vehicle upgrade system, visual customization, daily quests, achievements, and test-track builder.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const PAINT_SWATCHES = [
  { id: "stock", name: "Orijinal", hex: null, price: 0 },
  { id: "lime", name: "Neon Lime", hex: "#d4fa52", price: 140 },
  { id: "crimson", name: "Yarış Kırmızı", hex: "#d9343a", price: 140 },
  { id: "cobalt", name: "Kobalt Mavi", hex: "#2f6ee0", price: 140 },
  { id: "obsidian", name: "Mat Karbon", hex: "#222629", price: 180 },
  { id: "pearl", name: "İnci Beyaz", hex: "#eef2ef", price: 180 },
  { id: "amber", name: "Solar Turuncu", hex: "#f08a24", price: 180 },
  { id: "emerald", name: "Zümrüt Yeşil", hex: "#2d9e6b", price: 180 },
];

export const RIM_STYLES = [
  { id: "stock", name: "Standart Jant", hex: null, price: 0 },
  { id: "black", name: "Siyah Alaşım", hex: "#1e2224", price: 120 },
  { id: "gold", name: "Bronz Altın", hex: "#c79a3b", price: 190 },
  { id: "chrome", name: "Parlak Krom", hex: "#d9e1e3", price: 210 },
  { id: "lime", name: "Lime Pist", hex: "#c9f249", price: 240 },
];

export const UPGRADE_DEFS = [
  {
    key: "engine",
    name: "Motor & Şanzıman",
    desc: "İvmelenme, azami hız ve geri vites gücünü artırır.",
    max: 3,
    prices: [180, 340, 580],
  },
  {
    key: "brake",
    name: "Fren & ABS Kiti",
    desc: "Fren gücünü artırır; 1. seviyeden itibaren ABS ekler.",
    max: 3,
    prices: [160, 310, 520],
  },
  {
    key: "tire",
    name: "Yarış Lastiği & Süspansiyon",
    desc: "Yol tutuşunu ve direksiyon tepki hızını güçlendirir.",
    max: 3,
    prices: [170, 320, 540],
  },
  {
    key: "tech",
    name: "Far, Sensör & Vites Paketi",
    desc: "Sv.1: Halojen+Arka · Sv.2: LED+Ön/Arka+Yavaş Vites · Sv.3: Matrix+360°",
    max: 3,
    prices: [210, 420, 690],
  },
];

export function defaultCarMod() {
  return {
    engine: 0,
    brake: 0,
    tire: 0,
    tech: 0,
    paint: null,
    rim: "stock",
    spoiler: false,
  };
}

export function effectiveCar(car, mod = null) {
  if (!mod) return car;
  const eng = clamp(mod.engine || 0, 0, 3);
  const brk = clamp(mod.brake || 0, 0, 3);
  const tir = clamp(mod.tire || 0, 0, 3);
  const tch = clamp(mod.tech || 0, 0, 3);

  const sensorOrder = ["none", "rear", "front_rear", "360"];
  const baseSensorIdx = Math.max(0, sensorOrder.indexOf(car.sensors || "none"));
  const nextSensorIdx = Math.max(baseSensorIdx, tch);
  const lights = Math.max(car.lights || 0, tch);
  const creepGear = Boolean(car.creepGear) || tch >= 2;
  const abs = Boolean(car.abs) || brk >= 1;

  const rimPreset = RIM_STYLES.find((r) => r.id === mod.rim);
  return {
    ...car,
    color: mod.paint || car.color,
    rimHex: rimPreset?.hex || null,
    spoiler: Boolean(mod.spoiler),
    accel: +(car.accel * (1 + eng * 0.11)).toFixed(2),
    top: +(car.top * (1 + eng * 0.075)).toFixed(2),
    reverse: +(car.reverse * (1 + eng * 0.13)).toFixed(2),
    brake: +(car.brake * (1 + brk * 0.16)).toFixed(2),
    abs,
    grip: +((car.grip ?? 1) * (1 + tir * 0.12)).toFixed(2),
    steerSpeed: +((car.steerSpeed ?? 3.0) * (1 + tir * 0.14)).toFixed(2),
    lights,
    sensors: sensorOrder[nextSensorIdx],
    creepGear,
    engineMod: eng,
    modLevel: eng + brk + tir + tch,
  };
}

export const ACHIEVEMENTS = [
  { id: "first_park", name: "İlk Park", desc: "Herhangi bir parkuru tamamla.", reward: 80 },
  { id: "perfect_3", name: "Kusursuz Çizgi", desc: "Tam sağlamlıkla 3 yıldız kazan.", reward: 120 },
  { id: "drift_king", name: "Asfalt Ustası", desc: "Tek sürüşte toplam 25 m drift at.", reward: 180 },
  { id: "surgeon", name: "Santimetrik Park", desc: "Sensörle 0,35 m yakınlığa girip çarpma.", reward: 160 },
  { id: "melon_hero", name: "Karpuz Koruyucu", desc: "15/15 karpuzu dökmeden hedefe ulaştır.", reward: 220 },
  { id: "night_owl", name: "Gece Sürücüsü", desc: "Bir gece parkurunu başarıyla bitir.", reward: 200 },
  { id: "rain_master", name: "Yağmur Kontrolü", desc: "Yağmurlu zeminde park tamamla.", reward: 200 },
  { id: "trailer_cap", name: "Römork Kaptanı", desc: "Römorklu bir parkuru başarıyla park et.", reward: 260 },
  { id: "tuner", name: "Atölye Müdavimi", desc: "Garajda ilk performans yükseltmesini yap.", reward: 140 },
  { id: "collector", name: "Filo Sahibi", desc: "Garajında en az 8 araç bulundur.", reward: 320 },
  { id: "parks_20", name: "Kıdemli Şoför", desc: "Toplam 20 park tamamla.", reward: 300 },
  { id: "mechanic", name: "Servis Bakımı", desc: "Tamir istasyonunu kullanarak aracını onar.", reward: 140 },
];

const QUEST_POOL = [
  { id: "q_win3", name: "Günlük Mesai", desc: "Bugün 3 parkur tamamla.", target: 3, key: "parks", reward: 220 },
  { id: "q_drift40", name: "Lastik Yakma", desc: "Toplam 40 metre drift yap.", target: 40, key: "drift", reward: 240 },
  { id: "q_clean2", name: "Hasarsız Sürüş", desc: "2 parkuru 5/5 sağlamlıkla bitir.", target: 2, key: "clean", reward: 260 },
  { id: "q_night1", name: "Gece Devriyesi", desc: "1 gece veya sisli parkur bitir.", target: 1, key: "weather", reward: 210 },
  { id: "q_sensor2", name: "Radar Hassasiyeti", desc: "Park sensörlü araçla 2 park yap.", target: 2, key: "sensorParks", reward: 230 },
];

export function todayStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function generateDailyQuests(stamp = todayStamp()) {
  let hash = 0;
  for (let i = 0; i < stamp.length; i++)
    hash = (hash * 31 + stamp.charCodeAt(i)) >>> 0;
  const picks = [];
  for (let k = 0; k < 3; k++) {
    const q = QUEST_POOL[(hash + k * 2) % QUEST_POOL.length];
    if (!picks.some((x) => x.id === q.id)) picks.push(q);
    else picks.push(QUEST_POOL[(hash + k + 1) % QUEST_POOL.length]);
  }
  return {
    date: stamp,
    items: picks.map((q) => ({ ...q, progress: 0, claimed: false })),
  };
}

export function makeTestTrack(weather = "clear") {
  const w = 64,
    d = 64;
  const box = { minX: -32, maxX: 32, minZ: -56, maxZ: 8 };
  const goal = { x: 0, z: -48, h: Math.PI, width: 4.5, length: 7.8, y: 0 };
  const cones = [];
  // Slalom row on left side
  for (let i = 0; i < 8; i++) {
    cones.push({ x: -16 + (i % 2 === 0 ? -1.4 : 1.4), z: -8 - i * 4.2, r: 0.27, id: cones.length });
  }
  // Drift roundabout ring on right side
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cones.push({
      x: 15 + Math.cos(a) * 4.0,
      z: -24 + Math.sin(a) * 4.0,
      r: 0.27,
      id: cones.length,
    });
  }
  const path = [
    { x: 0, z: 0, h: Math.PI, d: 0 },
    { x: 0, z: -48, h: Math.PI, d: 48 },
  ];
  return {
    i: -1,
    isTestTrack: true,
    name: "Serbest Test Pisti",
    diff: 1,
    mech: "special",
    plaza: true,
    weather,
    half: w * 0.45,
    path,
    segments: [[48]],
    hint: "Süre ve hasar sınırı olmadan drift, fren, süspansiyon ve far testleri yap.",
    goal,
    cones,
    box,
    at: (s) => ({ x: 0, z: -clamp(s, 0, 48), h: Math.PI, d: s }),
    distance: 48,
    reverse: false,
    obstacles: [
      { x: 15, z: -24, w: 3.2, l: 3.2, h: 1.4, round: true },
      { x: -24, z: -42, w: 6, l: 1.2, h: 1.5 },
      { x: 24, z: -42, w: 6, l: 1.2, h: 1.5 },
    ],
    ramps: [
      { id: "r1", x: 0, z: -15, w: 5.2, l: 6.4, fromY: 0, toY: 1.6, dir: -1 },
    ],
    decks: [
      { minX: -6.5, maxX: 6.5, minZ: -29.5, maxZ: -18.2, y: 1.6, rails: true, entranceSide: "south" },
    ],
    bumps: [
      { x: -16, z: -4, w: 4.2, l: 0.85, h: 0.16 },
      { x: 0, z: -37, w: 5.5, l: 0.85, h: 0.17 },
    ],
    repairZone: { x: 24, z: -6, w: 4.6, l: 6.2 },
    washZone: { x: -24, z: -6, w: 4.6, l: 6.4 },
  };
}
