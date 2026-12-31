// Vehicle upgrade system, visual customization, daily quests and achievements.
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

// Race nitro: entry-class cars (tier 1) and heavy work vehicles have no bottle at all.
const HEAVY_MODELS = new Set(["truck", "semi", "bus", "fire", "tow", "forklift", "tractor"]);
export const hasNitro = (car) => (car.tier || 1) >= 2 && !HEAVY_MODELS.has(car.model);
/** Nitro is earned: it starts empty, real slides on the road fill it and so does passing a rival. */
export const NITRO_DRIFT_GAIN = 0.11; // tank per second of sliding, times slide intensity
/** Slip that just comes with fast cornering is not a drift on purpose: it earns only part of the rate. */
export const NITRO_CORNER_SHARE = 0.75;
export const NITRO_PASS_GAIN = 0.12; // once per rival per lap

export const UPGRADE_DEFS = [
  {
    key: "engine",
    name: "Motor & Şanzıman",
    desc: "İvmelenme, azami hız ve geri vites gücünü artırır.",
    max: 3,
    prices: [130, 240, 410],
  },
  {
    key: "brake",
    name: "Fren & ABS Kiti",
    desc: "Fren gücünü artırır; 1. seviyeden itibaren ABS ekler.",
    max: 3,
    prices: [110, 220, 360],
  },
  {
    key: "tire",
    name: "Yarış Lastiği & Süspansiyon",
    desc: "Yol tutuşunu ve direksiyon tepki hızını güçlendirir.",
    max: 3,
    prices: [120, 220, 380],
  },
  {
    key: "tech",
    name: "Far, Sensör & Vites Paketi",
    desc: "Sv.1: Halojen+Arka · Sv.2: LED+Ön/Arka+Yavaş Vites · Sv.3: Matrix+360°",
    max: 3,
    prices: [150, 290, 480],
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
  { id: "perfect_3", name: "Kusursuz Çizgi", desc: "Bir parkurda 3 yıldız kazan.", reward: 120 },
  { id: "drift_king", name: "Asfalt Ustası", desc: "Tek sürüşte toplam 25 m drift at.", reward: 180 },
  { id: "surgeon", name: "Santimetrik Park", desc: "Sensörle 0,35 m yakınlığa girip çarpma.", reward: 160 },
  { id: "night_owl", name: "Gece Sürücüsü", desc: "Bir gece parkurunu başarıyla bitir.", reward: 200 },
  { id: "rain_master", name: "Yağmur Kontrolü", desc: "Yağmurlu zeminde park tamamla.", reward: 200 },
  { id: "trailer_cap", name: "Römork Kaptanı", desc: "Römorklu bir parkuru başarıyla park et.", reward: 260 },
  { id: "tuner", name: "Atölye Müdavimi", desc: "Garajda ilk performans yükseltmesini yap.", reward: 140 },
  { id: "collector", name: "Filo Sahibi", desc: "Garajında en az 8 araç bulundur.", reward: 320 },
  { id: "parks_20", name: "Kıdemli Şoför", desc: "Toplam 20 park tamamla.", reward: 300 },
  { id: "race_win", name: "Damalı Bayrak", desc: "Bir yarışı birinci bitir.", reward: 200 },
  { id: "champion", name: "Beş Pist Şampiyonu", desc: "Beş pistin hepsini kazan.", reward: 500 },
  { id: "launch", name: "Cetvel Kalkışı", desc: "Kusursuz kalkışla bir drag kazan.", reward: 150 },
  { id: "baron", name: "Gecenin Sahibi", desc: "Gece Baronu'nu yen.", reward: 500 },
  { id: "chapter", name: "Mahallenin Gururu", desc: "İlk bölümün bütün parkurlarını tamamla.", reward: 200 },
  { id: "park_all", name: "Büyük Usta", desc: "Bütün park parkurlarını tamamla.", reward: 600 },
];

const QUEST_POOL = [
  { id: "q_win3", name: "Günlük Mesai", desc: "Bugün 3 parkur tamamla.", target: 3, key: "parks", reward: 220 },
  { id: "q_drift40", name: "Lastik Yakma", desc: "Toplam 40 metre drift yap.", target: 40, key: "drift", reward: 240 },
  { id: "q_clean2", name: "Hasarsız Sürüş", desc: "2 parkuru hiç çarpmadan bitir.", target: 2, key: "clean", reward: 260 },
  { id: "q_night1", name: "Gece Devriyesi", desc: "1 gece veya yağmurlu parkur bitir.", target: 1, key: "weather", reward: 210 },
  { id: "q_drag2", name: "Işıklar Yeşil", desc: "2 drag yarışı kazan.", target: 2, key: "drag", reward: 220 },
  { id: "q_race1", name: "Podyum Günü", desc: "Bir yarışta podyuma çık.", target: 1, key: "podium", reward: 230 },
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
