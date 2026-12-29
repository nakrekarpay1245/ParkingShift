import {
  CARS,
  courses,
  difficulty,
  mapSVG,
  clamp,
  formatTime,
  newSave,
  validateSave,
  unlocked,
  isUnlocked,
  nextCourse,
  ORDER,
  pruneGhosts,
  starCount,
  completion,
} from "./course.js";
import {
  PAINT_SWATCHES,
  RIM_STYLES,
  UPGRADE_DEFS,
  ACHIEVEMENTS,
  defaultCarMod,
  effectiveCar,
  makeTestTrack,
} from "./tuning.js";
import {
  TrackEditor,
  defaultEditorBlueprint,
  validateCustomBlueprint,
  buildCustomCourse,
} from "./editor.js";
import {
  SIM_MODES,
  RACE_TRACKS,
  makeRaceCourse,
  makeDragCourse,
  makeStuntCourse,
  makeCityCourse,
  makeDeliveryCourse,
} from "./modes.js";
import { Drive } from "./drive.js";
import { createView, View2D, roadArt, createGaragePreview } from "./scenery.js";
import { Sound } from "./sound.js";
import { icon, logo, blueprint } from "./icons.js";
import { parkingState, precisionScore, precisionBonus, careerReward } from "./assist.js";

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  pad = (n) => String(n).padStart(2, "0");
const KEY = "parkshift.career.v1";
let saved = true,
  save;
const prefersStill = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
try {
  let raw = localStorage.getItem(KEY);
  save = validateSave(raw ? JSON.parse(raw) : null);
  if (prefersStill && !raw?.includes('"reducedMotion"')) save.settings.reducedMotion = true;
  localStorage.setItem(KEY, JSON.stringify(save));
} catch {
  save = newSave();
  saved = false;
}
let sound = new Sound(save.settings),
  screen = "home",
  dialog = "",
  garageIndex = 0,
  drive = null,
  view = null,
  paused = false,
  anim = 0,
  prevTime = 0,
  acc = 0,
  latestResult = null,
  requestedPage = "",
  resumeAfterModal = false,
  lastFocus = null,
  toastTimer = 0,
  flow = 0,
  hitTimer = 0;
let keySet = new Set(),
  touchMap = new Map(),
  mouseNitro = false,
  nitroTogglePulse = false,
  lastHud = -1,
  desiredLevel = save.selected,
  manualImmersive = false,
  garageCategory = "tümü",
  levelCategory = "tümü",
  preview = null,
  editorInstance = null,
  editorDraft = defaultEditorBlueprint(),
  editorTool = "cone",
  testWeather = "clear",
  activeHubMode = "race",
  hubOptions = {
    weather: "clear",
    raceLaps: 3,
    raceTrackId: RACE_TRACKS[0].id,
    jobType: "taxi",
  };

const GARAGE_CATS = [
  ["tümü", "Tümü"],
  ["spor", "Spor"],
  ["şehir", "TOGG & Şehir"],
  ["iş", "İş & Ağır"],
  ["özel", "Özel"],
];
const LEVEL_CATS = [
  ["tümü", "Tümü"],
  ["classic", "Klasik"],
  ["garage", "Dr. Park & Garaj"],
  ["constraint", "Frensiz & Yakıt & VIP"],
  ["blitz", "Süre & Tek Hata"],
  ["arcade", "Turbo & Engel"],
  ["gate", "Kapı & Şalter"],
  ["elevator", "Asansör"],
  ["traffic", "Trafik"],
  ["ramp", "Rampa"],
  ["cargo", "Karpuz"],
  ["balloon", "Balon"],
  ["weather", "Hava & Gece"],
  ["trailer", "Römork"],
  ["special", "Özel & Karma"],
  ["custom", "Özel Parkurlarım"],
];
const MECH_LABEL = {
  classic: "Klasik",
  garage: "Dr. Park",
  constraint: "Kısıtlı",
  blitz: "Blitz",
  arcade: "Arcade",
  gate: "Kapı",
  elevator: "Asansör",
  traffic: "Trafik",
  ramp: "Rampa",
  cargo: "Karpuz",
  balloon: "Balon",
  weather: "Hava",
  trailer: "Römork",
  valet: "Vale",
  special: "Özel",
  combo: "Karma",
};
const WEATHER_LABEL = {
  clear: "Açık",
  night: "Gece",
  rain: "Yağmur",
  fog: "Sisli",
  night_rain: "Gece Fırtına",
};
const WEATHER_ORDER = ["clear", "night", "rain", "fog", "night_rain"];
const CAM_NAMES = [
  "İzometrik Takip",
  "Geniş Kuşbakışı",
  "Arka Takip (3B)",
  "Kaput / Sürücü",
  "Tepe / Dik Park",
  "Tampon & Çapraz",
];
const CAM_SHORT = ["Takip", "Geniş", "Arka", "Kaput", "Tepe", "Çapraz"];

const activeCar = () => CARS.find((c) => c.id === save.car) || CARS[0];
const getMod = (carId) => {
  if (!save.mods[carId]) save.mods[carId] = defaultCarMod();
  return save.mods[carId];
};
const tunedCar = (car = activeCar()) => effectiveCar(car, getMod(car.id));
const selectedCourse = () => {
  const i = clamp(desiredLevel, 0, courses.length - 1);
  return courses[isUnlocked(save, i) ? i : unlocked(save)];
};
const uiStars = (n, size = 15) =>
  `<span class="stars" aria-label="${n} yıldız">${[1, 2, 3].map((i) => icon("star", size, i <= n ? "lit" : "")).join("")}</span>`;
const bars = (d) =>
  `<span class="difficulty-bars" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= d ? "on" : ""}"></i>`).join("")}</span>`;

function applyOptions() {
  document.documentElement.classList.toggle("reduce-motion", Boolean(save.settings.reducedMotion));
  document.documentElement.classList.toggle("low-fx", Boolean(save.settings.lowQuality));
  view?.setOptions?.(save.settings);
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    saved = true;
  } catch {
    // Storage full: ghosts are expendable, career progress is not.
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...save, ghosts: {} }));
      saved = true;
    } catch {
      saved = false;
    }
  }
  updateHeader();
}
function toast(text) {
  let t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}
function unlockAch(id) {
  if (save.achievements.includes(id)) return null;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return null;
  save.achievements.push(id);
  save.coins += ach.reward;
  return ach;
}
function checkProgressAchievements() {
  const got = [];
  if (save.owned.length >= 8) {
    const a = unlockAch("collector");
    if (a) got.push(a);
  }
  if (save.parks >= 20) {
    const a = unlockAch("parks_20");
    if (a) got.push(a);
  }
  const hasUpgrade = Object.values(save.mods || {}).some(
    (m) => (m.engine || 0) + (m.brake || 0) + (m.tire || 0) + (m.tech || 0) > 0,
  );
  if (hasUpgrade) {
    const a = unlockAch("tuner");
    if (a) got.push(a);
  }
  return got;
}

function header() {
  return `<header class="topbar"><div class="site topinner"><button class="brand" data-nav="home" aria-label="Parkshift ana menü">${logo}<b class="brand-name">PARK<span>SHIFT</span></b><span class="brand-badge">ARCADE</span></button><nav class="nav" aria-label="Ana menü">${[
    ["home", "wheel", "Sürüş merkezi"],
    ["garage", "garage", "Garaj"],
    ["levels", "route", "Parkurlar"],
  ]
    .map(
      ([id, ic, label]) =>
        `<button class="nav-btn" data-nav="${id}">${icon(ic, 18)}${label}</button>`,
    )
    .join(
      "",
    )}</nav><div class="head-right"><button class="wallet" data-action="records" aria-label="Kredi bakiyesi ve sürücü karnesi">${icon("token", 18)}<b id="wallet">0</b></button><span class="head-divider"></span><button class="icon-btn" data-action="quests" aria-label="Günlük görevler ve başarımlar" title="Görevler & Başarımlar">${icon("trophy", 18)}</button><button class="icon-btn" data-action="mute" id="mute" aria-label="Ses efektleri" title="Ses efektleri"></button><button class="icon-btn" data-action="settings" aria-label="Ayarlar" title="Ayarlar">${icon("settings", 19)}</button></div></div></header>`;
}
function updateHeader() {
  let w = $("#wallet"),
    m = $("#mute");
  if (w) w.textContent = save.coins.toLocaleString("tr-TR");
  if (m) {
    m.innerHTML = icon(save.settings.sfx ? "sound" : "mute", 18);
    m.setAttribute("aria-pressed", String(save.settings.sfx));
    m.title = save.settings.sfx
      ? "Ses efektlerini kapat"
      : "Ses efektlerini aç";
    m.setAttribute("aria-label", m.title);
  }
}
function utility(section, sub) {
  return `<div class="utility"><div class="crumb micro">${icon("target", 12)}<span>${section}</span><i class="slash">/</i><span>${sub}</span></div><span class="online micro"><i class="dot"></i>${screen === "game" ? "SÜRÜŞ AKTİF" : "SİSTEM HAZIR"}</span></div>`;
}
function keysFooter(inGame = false, mode = "park") {
  const zxCopy =
    mode === "race"
      ? `<span class="control-group"><kbd>SHIFT</kbd>Nitro</span><span class="control-group"><kbd>X</kbd>Nitro Aç/Kapa</span><span class="control-group"><kbd>Z</kbd>Sinyal</span>`
      : `<span class="control-group"><kbd>Z</kbd><kbd>X</kbd>Sinyal</span>`;
  return `<div class="control-strip ${inGame ? "game-footer" : ""}"><span class="control-title micro">${icon("keyboard", 15)}<span>KONTROLLER</span></span><span class="control-group"><span class="key-row"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>Sürüş</span><span class="control-group"><kbd>SPACE</kbd>${mode === "race" ? "Drift / El freni" : "El freni"}</span>${zxCopy}<span class="control-group"><kbd>H</kbd>Korna</span><span class="control-group"><kbd>L</kbd>Far</span><span class="control-group"><kbd>F</kbd>Yavaş</span><span class="mobile-copy">${icon("wheel", 14)}Dokunmatik sürüş desteği</span><button class="help-link" data-action="help">${icon("help", 14)}Nasıl oynanır?</button></div>`;
}
function bottom() {
  return `<footer class="bottomline"><span>PARKSHIFT <i class="slash">/</i> SÜRÜŞ SİMÜLATÖRÜ <i class="slash">/</i> V2.0</span><span><i class="dot"></i>${saved ? "YEREL KAYIT ETKİN" : "BU OTURUMDA KAYIT"}</span></footer>`;
}

function modeStatLabel(id) {
  const hs = save.hubStats || {};
  if (id === "park") return `${completion(save)} / ${courses.length} parkur`;
  if (id === "race") return `${hs.raceWins || 0} yarış galibiyeti`;
  if (id === "drag")
    return hs.dragBest ? `En iyi: ${formatTime(hs.dragBest)}` : "240m tepe hızı testi";
  if (id === "stunt")
    return hs.stuntBest ? `Rekor: ${hs.stuntBest} puan` : "Serbest akrobasi arenası";
  if (id === "city") return "Canlı trafik · Yıkama & Tamir";
  if (id === "taxi") return `${hs.deliveries || 0} tamamlanan teslimat`;
  return "";
}

function activeCarBar() {
  const car = tunedCar();
  return `<div class="active-car-bar"><div class="acb-info"><span class="micro">AKTİF ARAÇ</span><b>${car.name}</b><small>${Math.round(car.top * 3.6)} km/sa · Tutuş %${Math.round((car.grip || 1) * 100)} · ${LIGHT_LABEL[car.lights || 0]}</small></div><div class="acb-actions"><button class="secondary secondary-sm" data-action="quickCar">${icon("wheel", 14)}Araç Seç</button><button class="small-btn" data-nav="garage">${icon("garage", 14)}Garaj</button><button class="small-btn" data-action="settings">${icon("settings", 14)}Ayarlar</button></div></div>`;
}

function home() {
  const c = selectedCourse(),
    car = tunedCar(),
    idx = CARS.findIndex((x) => x.id === car.id),
    total = starCount(save),
    mod = getMod(car.id),
    hasPhoto = (car.id === "volt" || car.id === "nova") && !mod.paint && mod.rim === "stock" && !mod.spoiler;
  const unclaimed = save.quests.items.filter((q) => q.progress >= q.target && !q.claimed).length;
  return (
    utility("TERMİNAL", "SİMÜLASYON MERKEZİ") +
    `<section class="hero ${car.id} ${hasPhoto ? "" : "custom-3d"}" aria-label="Araç Yarış Simülasyon Merkezi">${hasPhoto ? `<div class="hero-photo" role="img" aria-label="${car.name}, endüstriyel bir garajda park hâlinde."></div>` : `<div class="hero-3d" id="preview-stage" role="img" aria-label="${car.name} 3B stüdyo önizlemesi"></div>`}<div class="hero-copy"><span class="mode-badge">${icon("wheel", 13)}ARAÇ YARIŞ SİMÜLASYON MERKEZİ</span><h1>SÜRÜŞE<span>BAŞLA.</span></h1><p>Park kariyeri, pist yarışı, drag, akrobasi arenası, serbest şehir haritası ve taksi-kargo vardiyası tek merkezde.</p><div class="hero-cta"><button class="primary" data-action="start">${icon("play", 15)}Hemen Park Et${icon("arrow", 17, "endarr")}</button><button class="secondary" data-action="quickCar">${icon("wheel", 15)}Araç Seç</button><button class="secondary" data-action="settings" aria-label="Oyun ayarları">${icon("settings", 15)}Ayarlar</button><span class="enter-hint"><kbd>${icon("enter", 13)}</kbd>ENTER</span></div></div><span class="hero-camera micro">${icon("target", 12)} GARAJ &nbsp;/&nbsp; ${pad(idx + 1)}</span><button class="hero-caption" data-study="${idx}" aria-label="${car.name} aracını garajda incele"><div><span class="micro">AKTİF ARAÇ &nbsp;/&nbsp; ${pad(idx + 1)}</span><b>${car.name}</b></div></button><div class="hero-index" aria-label="Araç dosyaları">${CARS.map((a, i) => `<button data-study="${i}" aria-label="${a.name} garaj dosyası" title="${a.name} · Garaj"><i class="${idx === i ? "on" : ""}"></i></button>`).join("")}</div></section><div class="section-head"><h2>SİMÜLASYON MODLARI</h2><span class="rule"></span><span class="tiny-num">06 MOD HAZIR</span></div><div class="hub-grid">${SIM_MODES.map(
      (m) =>
        `<button class="hub-card" data-hubmode="${m.id}"><div class="hub-top"><span class="card-kicker">${icon(m.icon)}${m.kicker}</span><span class="mech-tag">${m.tag}</span>${icon("upRight", 15, "card-arr")}</div><h3>${m.title}</h3><p>${m.subtitle}</p><span class="card-foot">${modeStatLabel(m.id)}</span></button>`,
    ).join("")}</div><div class="section-head"><h2>GARAJ & ARAÇLAR</h2><span class="rule"></span><span class="tiny-num">PS — 02</span></div><div class="panel-grid"><button class="dash-card" data-nav="levels"><span class="card-kicker">${icon("flag")}SIRADAKİ PARKUR</span>${icon("upRight", 15, "card-arr")}<div class="mini-stage grid-art">${mapSVG(c, true)}</div><h3>${pad(c.num)} <span style="color:#657160;font-weight:800">/</span> ${c.name}</h3><span class="card-foot">${bars(c.diff)}${difficulty[c.diff]} <span style="color:#606a63">·</span> Parkur ${pad(c.num)} / ${courses.length}</span></button><button class="dash-card" data-nav="garage"><span class="card-kicker">${icon("garage")}GARAJ & MODİFİYE</span>${icon("upRight", 15, "card-arr")}<div class="fraction">${pad(save.owned.length)}<span>/ ${pad(CARS.length)}</span></div><span class="card-foot">Açılan araç · Yükseltme hazır</span>${blueprint}</button><button class="dash-card" data-action="records"><span class="card-kicker">${icon("trophy")}SÜRÜCÜ KARNESİ</span>${icon("upRight", 15, "card-arr")}<div class="fraction">${pad(total)}<span>/ ${courses.length * 3}</span></div><span class="card-foot">Toplanan yıldız · ${save.hubStats?.raceWins || 0} yarış</span><div class="medal-bg">${icon("star", 36)}</div></button></div><div class="extra-modes"><button class="mode-tile" data-action="testTrack">${icon("wheel", 18)}<div><b>Serbest Test Pisti</b><small>Drift, slalom, rampa ve anlık hava değişimi</small></div>${icon("upRight", 15)}</button><button class="mode-tile" data-nav="editor">${icon("target", 18)}<div><b>Parkur Editörü</b><small>Kendi pistini çiz · ${save.customCourses.length} kayıtlı</small></div>${icon("upRight", 15)}</button><button class="mode-tile ${unclaimed ? "glow" : ""}" data-action="quests">${icon("trophy", 18)}<div><b>Görevler & Başarımlar</b><small>${save.achievements.length}/${ACHIEVEMENTS.length} başarım${unclaimed ? ` · ${unclaimed} ödül hazır!` : ""}</small></div>${icon("upRight", 15)}</button></div>` +
    keysFooter() +
    bottom()
  );
}

function elevStrokeColor(elevRatio) {
  if (elevRatio < 0.25) return "#56c8f5";
  if (elevRatio < 0.6) return "#b8e338";
  if (elevRatio < 0.85) return "#f7a436";
  return "#ff5845";
}

function raceTrackSVG(tr) {
  const pts = tr.pts || [];
  if (!pts.length) return "";
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity,
    maxY = 0;
  let peakPt = pts[0];
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if ((p.y || 0) > maxY) {
      maxY = p.y || 0;
      peakPt = p;
    }
  }
  // Preserve authentic silhouette orientation without axis swapping so all 5 circuits look unmistakably distinct
  const rawW = Math.max(20, maxX - minX);
  const rawH = Math.max(20, maxZ - minZ);
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  const scale = Math.min(106 / rawW, 50 / rawH);
  const toXY = (p) => [64 + (p.x - midX) * scale, 31 + (p.z - midZ) * scale];

  const sampled = [];
  const segLines = [];
  const step = Math.max(2, Math.floor(pts.length / 68));
  let prevP = pts[0];
  let prevXY = toXY(prevP);
  sampled.push(`${prevXY[0].toFixed(1)},${prevXY[1].toFixed(1)}`);

  for (let i = step; i < pts.length; i += step) {
    const curP = pts[i];
    const curXY = toXY(curP);
    sampled.push(`${curXY[0].toFixed(1)},${curXY[1].toFixed(1)}`);
    const avgY = ((prevP.y || 0) + (curP.y || 0)) * 0.5;
    const ratio = maxY > 0.5 ? avgY / maxY : 0;
    segLines.push(
      `<line x1="${prevXY[0].toFixed(1)}" y1="${prevXY[1].toFixed(1)}" x2="${curXY[0].toFixed(1)}" y2="${curXY[1].toFixed(1)}" stroke="${elevStrokeColor(ratio)}" stroke-width="3.2" stroke-linecap="round"/>`,
    );
    prevP = curP;
    prevXY = curXY;
  }
  const firstXY = toXY(pts[0]);
  const closeRatio = maxY > 0.5 ? (((prevP.y || 0) + (pts[0].y || 0)) * 0.5) / maxY : 0;
  segLines.push(
    `<line x1="${prevXY[0].toFixed(1)}" y1="${prevXY[1].toFixed(1)}" x2="${firstXY[0].toFixed(1)}" y2="${firstXY[1].toFixed(1)}" stroke="${elevStrokeColor(closeRatio)}" stroke-width="3.2" stroke-linecap="round"/>`,
  );

  // Elevation profile sparkline strip at bottom (y=65..79)
  const profPts = ["6,79"];
  const profTop = 66;
  const profBase = 79;
  const profSamples = 32;
  for (let k = 0; k <= profSamples; k++) {
    const idx = Math.floor((k / profSamples) * (pts.length - 1));
    const py = pts[idx].y || 0;
    const x = 6 + (k / profSamples) * 116;
    const y = maxY > 0.4 ? profBase - (py / maxY) * (profBase - profTop) : profBase - 1;
    profPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  profPts.push("122,79");

  const [s0x, s0y] = firstXY;
  const [pkx, pky] = toXY(peakPt);
  const peakBadge =
    maxY >= 1.5
      ? `<polygon points="${pkx.toFixed(1)},${(pky - 4.4).toFixed(1)} ${(pkx - 3.6).toFixed(1)},${(pky + 2.6).toFixed(1)} ${(pkx + 3.6).toFixed(1)},${(pky + 2.6).toFixed(1)}" fill="#ff6b4a" stroke="#111517" stroke-width="0.9"/>`
      : "";

  return `<svg viewBox="0 0 128 84" aria-hidden="true"><polygon class="rt-glow" points="${sampled.join(" ")}"/><g>${segLines.join("")}</g>${peakBadge}<circle class="rt-start" cx="${s0x.toFixed(1)}" cy="${s0y.toFixed(1)}" r="3.4"/><polygon class="rt-elev-fill" points="${profPts.join(" ")}"/></svg>`;
}

function modeScreen(modeId) {
  const m = SIM_MODES.find((x) => x.id === modeId) || SIM_MODES[1];
  const wOpts = ["clear", "night", "rain", "fog"];
  const isRace = m.id === "race";
  const isTaxi = m.id === "taxi";
  const selectedTrack =
    RACE_TRACKS.find((t) => t.id === hubOptions.raceTrackId) || RACE_TRACKS[0];
  const modeBullets = {
    race: [
      "Kıyıdan Grand Prix'ye 5 farklı geometride yüksek rakımlı ve viyadüklü yarış pisti",
      "Virajlarda driftle Nitro biriktir; [SHIFT] basılı tut veya [X] tek basışla aç/kapa (sol dönüşle tam uyumlu)",
      "Normalin ~2,65 katı pist hızları ve gerçekçi yarışçı yapay zekası rakipler",
    ],
    drag: [
      "240 metrelik çift şeritli düzlükte Christmas-tree kalkış ışıkları",
      "Paralel Valkyrie Drag rakibine karşı reaksiyon ve tepe hızı yarışı",
      "ABS, lastik tutuşu ve motor yükseltmeleri kalkış süreni belirler",
    ],
    stunt: [
      "5 dev rampa, 2 yüksek köprü platformu ve 6 uçuş çemberi",
      "Hava süresi, drift ve çember geçişleriyle kesintisiz puan kazan",
      "İstediğin an 'Bitir' butonuyla topladığın puanı krediye çevir",
    ],
    city: [
      "Çok kavşaklı şehir bulvarları, binalar ve canlı akan şehir trafiği",
      "Korna (H) ile trafikteki araçlardan yol iste, oto yıkama & tamir kullan",
      "İstediğin hızda gez, yeni araçları şehir içinde test et",
    ],
    taxi: [
      "3 sıralı durak arasında yolcu alım/bırakım veya kargo teslimatı",
      "Yeşil/camgöbeği işaret sütunlarını takip ederek vardiyayı tamamla",
      "Hasarsız teslimatlarda ekstra bahşiş ve yıldız kredisi kazan",
    ],
  }[m.id] || [];

  const trackPickerHtml = isRace
    ? `<div class="section-head" style="margin-top:4px"><h2>PİST SEÇİMİ</h2><span class="rule"></span><span class="tiny-num">05 KADEMELİ PİST</span></div><div class="race-track-grid" role="radiogroup" aria-label="Yarış pistleri">${RACE_TRACKS.map(
        (tr) => {
          const isSel = tr.id === selectedTrack.id;
          const barVal = Math.min(3, Math.ceil((tr.diff || 1) * 0.6));
          return `<button class="rtrack-card ${isSel ? "selected" : ""}" data-rtrack="${tr.id}" role="radio" aria-checked="${isSel}" aria-label="Pist ${tr.index}: ${tr.name}, ${tr.lengthM} metre"><div class="rt-head"><span class="micro">PİST ${pad(tr.index)}</span>${bars(barVal)}<span class="rt-len">${tr.lengthM} m</span></div><div class="rt-svg">${raceTrackSVG(tr)}</div><h3>${tr.name}</h3><p>${tr.subtitle}</p><div class="rt-tags"><span class="rt-tag">${tr.straightTag}</span><span class="rt-tag elev">${tr.elevationTag}</span></div></button>`;
        },
      ).join("")}</div>`
    : "";

  return (
    utility("SİMÜLASYON MODU", m.title) +
    `<div class="screen-title"><div><span class="mode-badge">${icon(m.icon, 13)}${m.kicker}</span><h1>${m.title}<span>.</span></h1><p>${m.subtitle}</p></div><div class="levels-right"><button class="secondary secondary-sm" data-nav="home">${icon("left", 14)}Merkeze Dön</button><div class="screen-count">${m.tag}<small>${modeStatLabel(m.id)}</small></div></div></div>` +
    activeCarBar() +
    trackPickerHtml +
    `<div class="mode-lobby"><div class="mode-panel"><div class="tuning-head"><span>MOD SEÇENEKLERİ</span><small>${isRace ? `${selectedTrack.name} · ${selectedTrack.lengthM} m` : "Başlamadan önce ayarla"}</small></div><div class="opt-group"><span class="micro">HAVA & AYDINLATMA</span><div class="opt-row">${wOpts
      .map(
        (wt) =>
          `<button class="small-btn ${hubOptions.weather === wt ? "on-pill" : ""}" data-mweather="${wt}">${WEATHER_LABEL[wt]}</button>`,
      )
      .join("")}</div></div>${
      isRace
        ? `<div class="opt-group"><span class="micro">TUR SAYISI</span><div class="opt-row">${[2, 3, 5]
            .map(
              (lp) =>
                `<button class="small-btn ${hubOptions.raceLaps === lp ? "on-pill" : ""}" data-mlaps="${lp}">${lp} Tur</button>`,
            )
            .join("")}</div></div>`
        : ""
    }${
      isTaxi
        ? `<div class="opt-group"><span class="micro">VARDİYA TÜRÜ</span><div class="opt-row"><button class="small-btn ${hubOptions.jobType === "taxi" ? "on-pill" : ""}" data-mjob="taxi">Şehir Taksisi (Yolcu)</button><button class="small-btn ${hubOptions.jobType === "cargo" ? "on-pill" : ""}" data-mjob="cargo">Kargo Dağıtımı (Paket)</button></div></div>`
        : ""
    }<div class="mode-launch-row"><button class="primary" data-action="launchMode">${icon("play", 15)}${isRace ? `${selectedTrack.name} · Yarış Başlat` : `${m.title} Başlat`}${icon("arrow", 16, "endarr")}</button><span class="enter-hint"><kbd>${icon("enter", 13)}</kbd>ENTER</span></div></div><div class="mode-panel"><div class="tuning-head"><span>MOD ÖZETİ</span><small>Hazır pist & kurallar</small></div><ul class="mode-bullets">${modeBullets
      .map((line) => `<li>${icon("check", 14)}<span>${line}</span></li>`)
      .join("")}</ul></div></div>` +
    keysFooter(false, m.id) +
    bottom()
  );
}

function levels() {
  const matchesCat = (c, cat) =>
    cat === "tümü" ||
    (cat === "special"
      ? c.mech === "special" || c.mech === "combo" || c.mech === "valet"
      : cat === "weather"
        ? Boolean(c.weather && c.weather !== "clear")
        : cat === "trailer"
          ? Boolean(c.trailer)
          : c.mech === cat);
  const customCards = save.customCourses.map((bp, idx) =>
    buildCustomCourse(bp, courses.length + idx),
  );
  const visible =
    levelCategory === "custom"
      ? customCards
      : ORDER.map((i) => courses[i]).filter((c) => matchesCat(c, levelCategory));

  return (
    utility("KARİYER", "PARKUR SEÇİMİ") +
    `<div class="screen-title"><div><h1>PARKURLAR<span>.</span></h1><p>${courses.length} kariyer parkuru, hava & römork görevleri ve kendi pistlerin.</p></div><div class="levels-right"><button class="secondary secondary-sm" data-nav="home">${icon("left", 14)}Merkeze Dön</button><button class="small-btn" data-nav="editor">${icon("target", 14)}Editörü Aç</button><button class="freeplay-btn ${save.freeplay ? "on" : ""}" data-action="freeplay" aria-pressed="${Boolean(save.freeplay)}">${icon(save.freeplay ? "check" : "lock", 14)}${save.freeplay ? "Serbest Test: Açık" : "Tümünü Aç (Test)"}</button><div class="screen-count">${pad(completion(save))} / ${courses.length}<small>TAMAMLANDI</small></div></div></div>` +
    activeCarBar() +
    `<div class="cat-bar level-cats" role="tablist" aria-label="Parkur türleri">${LEVEL_CATS.map(([id, label]) => {
      const cnt = id === "custom" ? customCards.length : courses.filter((c) => matchesCat(c, id)).length;
      return `<button class="cat-tab ${levelCategory === id ? "active" : ""}" data-lcat="${id}" role="tab" aria-selected="${levelCategory === id}">${label} <span>${cnt}</span></button>`;
    }).join("")}</div>${levelCategory === "custom" ? `<div class="level-grid">${visible.length ? visible.map((c) => `<div class="level-card custom-card"><span class="lvl-top micro"><span>ÖZEL</span><span class="mech-tag">${WEATHER_LABEL[c.weather] || "Açık"}</span></span><div class="level-art grid-art">${mapSVG(c)}</div><h3>${c.name}</h3><div class="custom-card-actions"><button class="primary secondary-sm" data-customplay="${c.customId}">${icon("play", 13)}Oyna</button><button class="small-btn" data-customedit="${c.customId}">Düzenle</button><button class="small-btn" data-customdel="${c.customId}" aria-label="${c.name} sil">${icon("close", 13)}</button></div></div>`).join("") : `<div class="empty-custom"><p>Henüz kayıtlı özel parkur yok.</p><button class="primary" data-nav="editor">${icon("target", 15)}İlk Parkurunu Oluştur</button></div>`}</div>` : `<div class="level-grid">${visible.map((c) => {
      const i = c.i,
        locked = !isUnlocked(save, i);
      const wTag = c.weather && c.weather !== "clear" ? ` · ${WEATHER_LABEL[c.weather]}` : "";
      return `<button class="level-card ${i === desiredLevel ? "selected" : ""}" ${locked ? "disabled" : ""} data-level="${i}" aria-label="Parkur ${c.num}: ${c.name}. ${locked ? "Kilitli" : difficulty[c.diff] + ". Sürüşe başla"}"><span class="lvl-top micro"><span>PARKUR ${pad(c.num)}</span><span class="mech-tag">${MECH_LABEL[c.mech] || ""}${wTag}</span>${locked ? icon("lock", 13) : icon("upRight", 14)}</span><div class="level-art grid-art">${mapSVG(c)}</div><h3>${c.name}</h3><span class="level-bottom"><span>${locked ? "Kilitli" : difficulty[c.diff]}</span>${uiStars(save.records[i]?.stars || 0, 11)}</span></button>`;
    }).join("")}</div>`}` +
    keysFooter() +
    bottom()
  );
}

const LIGHT_LABEL = ["Yok", "Halojen", "LED + Huzme", "Matrix LED"];
const SENSOR_LABEL = {
  none: "Yok",
  rear: "Arka",
  front_rear: "Ön + Arka",
  360: "360° 4 Yön",
};

function garage() {
  const baseCar = CARS[garageIndex],
    mod = getMod(baseCar.id),
    car = effectiveCar(baseCar, mod),
    own = save.owned.includes(car.id),
    active = save.car === car.id,
    canTune = own || save.freeplay,
    filtered = CARS.map((c, i) => ({ c, i })).filter(
      ({ c }) => garageCategory === "tümü" || c.category === garageCategory,
    );
  const canSpoiler = ![
    "kart",
    "forklift",
    "tractor",
    "truck",
    "semi",
    "bus",
    "fire",
    "tow",
    "van",
    "gt",
    "hyper",
  ].includes(car.model);

  return (
    utility("TERMİNAL", "ARAÇ GARAJI") +
    `<div class="garage-stage ${car.id}"><div class="garage-3d" id="preview-stage" role="img" aria-label="${car.name} 3B stüdyo görünümü"></div><div class="garage-copy"><span class="mode-badge">${icon("garage", 13)}SINIF ${car.tier || 1} &nbsp;/&nbsp; ARAÇ ${pad(garageIndex + 1)}</span><h1>${car.name}</h1><span class="type">${car.type}${car.rearSteer ? " · ARKA AKS DÜMENLEME" : ""}${car.modLevel ? ` · MOD +${car.modLevel}` : ""}</span><p>${car.blurb}</p><div class="garage-cta">${active ? `<span class="available">${icon("check", 16)}Aktif araç</span>` : own ? `<button class="primary" data-action="equip">${icon("check", 15)}Aracı seç</button>` : `<button class="primary" data-action="buy">${icon("token", 16)}${car.price} kredi · Kilidi aç</button>${save.freeplay ? `<button class="secondary secondary-sm" data-action="testEquip">Test Seç</button>` : ""}`}<button class="secondary secondary-sm" data-action="auditionEngine" title="Aracın motor sesini dinle">${icon("sound", 15)}Motoru Dinle</button></div></div><div class="garage-arrows"><button class="icon-btn" data-action="prevCar" aria-label="Önceki araç">${icon("left", 16)}</button><span class="micro">${pad(garageIndex + 1)} / ${pad(CARS.length)}</span><button class="icon-btn" data-action="nextCar" aria-label="Sonraki araç">${icon("chev", 16)}</button></div></div><div class="garage-details"><div class="specs garage-specs"><div><span>AZAMİ HIZ</span><b>${Math.round(car.top * 3.6)} <small>km/sa</small></b></div><div><span>İVMELENME</span><b>${car.accel.toFixed(1).replace(".", ",")} <small>m/s²</small></b></div><div><span>FREN / ABS</span><b>${Math.round(car.brake * 10)} <small>${car.abs ? "ABS" : "Kilitli"}</small></b></div><div><span>YOL TUTUŞ</span><b>%${Math.round((car.grip || 1) * 100)} <small>kayma</small></b></div><div><span>GERİ VİTES</span><b>${Math.round(car.reverse * 3.6)} <small>km/sa</small></b></div><div><span>DÖNÜŞ YARIÇAPI</span><b>${(car.wheelbase / Math.tan(car.steer)).toFixed(1).replace(".", ",")} <small>m</small></b></div></div><div class="garage-equip"><span class="equip-pill ${car.lights ? "on" : ""}">FAR: ${LIGHT_LABEL[car.lights || 0]}</span><span class="equip-pill ${car.sensors && car.sensors !== "none" ? "on" : ""}">PARK SENSÖRÜ: ${SENSOR_LABEL[car.sensors || "none"]}</span><span class="equip-pill ${car.creepGear ? "on" : ""}">HASSAS VİTES: ${car.creepGear ? "Var (F / Shift)" : "Yok"}</span><span class="equip-pill ${car.abs ? "on" : ""}">FREN SİSTEMİ: ${car.abs ? "ABS + Kontrollü" : "Mekanik (Kayar)"}</span></div><div class="tuning-panel"><div class="tuning-col"><div class="tuning-head"><span>PERFORMANS YÜKSELTMELERİ</span><small>${canTune ? "Anında uygulanır" : "Yükseltme için aracı satın al"}</small></div><div class="upgrade-grid">${UPGRADE_DEFS.map((u) => {
      const lv = mod[u.key] || 0;
      const isMax = lv >= u.max;
      const cost = isMax ? 0 : u.prices[lv];
      return `<div class="upgrade-card"><div class="up-top"><b>${u.name}</b><span class="up-pips">${[1, 2, 3].map((p) => `<i class="${p <= lv ? "on" : ""}"></i>`).join("")}</span></div><small>${u.desc}</small><button class="small-btn up-btn" data-upgrade="${u.key}" ${!canTune || isMax ? "disabled" : ""}>${isMax ? "AZAMİ SV." : !canTune ? "KİLİTLİ" : `${cost === 0 ? "ÜCRETSİZ (TEST)" : cost + " kredi"} · Sv.${lv + 1}`}</button></div>`;
    }).join("")}</div></div><div class="tuning-col"><div class="tuning-head"><span>BOYA, JANT & GÖRÜNÜM</span><small>Canlı 3B Stüdyo</small></div><div class="custom-group"><span class="micro">GÖVDE BOYASI</span><div class="swatch-row">${PAINT_SWATCHES.map((sw) => {
      const activeSw = (mod.paint || null) === sw.hex;
      const bg = sw.hex || baseCar.color;
      const labelCost = sw.price === 0 ? "Ücretsiz" : sw.price + " kredi";
      return `<button class="swatch-btn ${activeSw ? "on" : ""}" data-paint="${sw.id}" ${!canTune ? "disabled" : ""} title="${sw.name} (${labelCost})" aria-label="${sw.name} boya" style="background:${bg}"></button>`;
    }).join("")}</div></div><div class="custom-group"><span class="micro">JANT TASARIMI</span><div class="rim-row">${RIM_STYLES.map((rm) => {
      const activeRm = (mod.rim || "stock") === rm.id;
      return `<button class="small-btn ${activeRm ? "on-pill" : ""}" data-rim="${rm.id}" ${!canTune ? "disabled" : ""}>${rm.name}${!activeRm && rm.price ? ` (${rm.price})` : ""}</button>`;
    }).join("")}</div></div>${canSpoiler ? `<div class="custom-group"><button class="small-btn ${mod.spoiler ? "on-pill" : ""}" data-action="toggleSpoiler" ${!canTune ? "disabled" : ""}>GT Arka Kanat: ${mod.spoiler ? "TAKILI" : "Tak (180 kredi)"}</button></div>` : ""}</div></div><div class="cat-bar" role="tablist" aria-label="Araç kategorileri">${GARAGE_CATS.map(([id, label]) => {
      const cnt = id === "tümü" ? CARS.length : CARS.filter((x) => x.category === id).length;
      return `<button class="cat-tab ${garageCategory === id ? "active" : ""}" data-cat="${id}" role="tab" aria-selected="${garageCategory === id}">${label} <span>${cnt}</span></button>`;
    }).join("")}</div><div class="vehicle-tabs">${filtered
      .map(({ c, i }) => {
        const isOwn = save.owned.includes(c.id),
          isAct = save.car === c.id,
          cMod = save.mods[c.id];
        return `<button class="vehicle-chip ${i === garageIndex ? "active" : ""} ${isAct ? "equipped" : ""}" data-car="${i}" aria-pressed="${i === garageIndex}"><small><span><i class="swatch" style="background:${cMod?.paint || c.color}"></i>S${c.tier || 1} · ${pad(i + 1)}</span>${isAct ? icon("check", 12) : isOwn ? icon("wheel", 12) : icon("lock", 12)}</small><b>${c.name}</b><em>${isAct ? "Aktif" : isOwn ? "Garajda" : c.price + " kredi"}</em></button>`;
      })
      .join("")}</div></div>` +
    keysFooter() +
    bottom()
  );
}

function editorScreen() {
  const bp = editorDraft;
  const tools = [
    ["goal", "Park Hedefi"],
    ["cone", "Koni"],
    ["block", "Engel Blok"],
    ["ramp", "Rampa"],
    ["bump", "Kasis"],
    ["gateSwitch", "Kapı + Şalter"],
    ["erase", "Sil"],
  ];
  return (
    utility("ATÖLYE", "PARKUR EDİTÖRÜ") +
    `<div class="screen-title"><div><h1>PARKUR EDİTÖRÜ<span>.</span></h1><p>Izgaraya tıklayarak nesne yerleştir, kaydet ve kendi tasarladığın pisti hemen sür.</p></div><div class="levels-right"><button class="secondary secondary-sm" data-nav="levels">${icon("left", 14)}Parkurlara Dön</button></div></div><div class="editor-layout"><div class="editor-stage"><canvas id="editor-canvas" width="540" height="540" aria-label="Parkur editörü çizim alanı"></canvas><small class="editor-note">Başlangıç noktası (beyaz ok) sabittir. Hedef aracını döndürmek için üzerine tekrar tıkla. Kapı+Şalter için önce şaltere sonra kapı noktasına tıkla.</small></div><div class="editor-sidebar"><div class="ed-field"><label for="ed-name">PARKUR ADI</label><input id="ed-name" type="text" maxlength="28" value="${bp.name.replace(/"/g, "&quot;")}"></div><div class="ed-field"><span class="micro">ARAÇ EKLEME ARACI</span><div class="ed-grid">${tools.map(([id, lbl]) => `<button class="small-btn ${editorTool === id ? "on-pill" : ""}" data-etool="${id}">${lbl}</button>`).join("")}</div></div><div class="ed-field"><span class="micro">ALAN BOYUTU</span><div class="ed-row">${[30, 36, 46].map((sz) => `<button class="small-btn ${bp.w === sz ? "on-pill" : ""}" data-esize="${sz}">${sz}×${sz} m</button>`).join("")}</div></div><div class="ed-field"><span class="micro">HAVA & AYDINLATMA</span><div class="ed-row">${WEATHER_ORDER.map((wt) => `<button class="small-btn ${bp.weather === wt ? "on-pill" : ""}" data-eweather="${wt}">${WEATHER_LABEL[wt]}</button>`).join("")}</div></div><div class="ed-stats micro"><span>Koni: ${bp.cones.length}</span><span>Engel: ${bp.obstacles.length}</span><span>Rampa: ${bp.ramps.length}</span><span>Kapı: ${bp.pairs.length}</span></div><div class="ed-actions"><button class="primary" data-action="edTest">${icon("play", 15)}Hemen Test Et</button><button class="secondary" data-action="edSave">${icon("save", 15)}Kaydet</button><button class="ghost" data-action="edClear">Sahayı Temizle</button></div></div></div>` +
    bottom()
  );
}

function gameScreen(c) {
  const car = tunedCar();
  const hasSensors = car.sensors && car.sensors !== "none";
  const curCam = getCamMode();
  const isRace = c.mode === "race";
  const modeTag = {
    race: c.trackIndex ? `PİST ${pad(c.trackIndex)}` : "YARIŞ",
    drag: "DRAG",
    stunt: "AKROBASİ",
    city: "ŞEHİR",
    taxi: c.jobType === "cargo" ? "KARGO" : "TAKSİ",
  }[c.mode];
  const badgeNum = modeTag || (c.isTestTrack ? "TEST" : c.isCustom ? "ÖZEL" : pad(c.num));
  const crumbTop = isRace ? "YARIŞ PİSTİ" : modeTag ? modeTag : c.isTestTrack ? "SERBEST TEST" : "KARİYER";
  const crumbSub = modeTag
    ? c.name.toLocaleUpperCase("tr-TR")
    : c.isTestTrack
      ? "SERBEST TEST PİSTİ"
      : c.isCustom
        ? "ÖZEL PARKUR"
        : `PARKUR ${pad(c.num)} / ${courses.length}`;
  const isEndless = Boolean(c.isTestTrack || c.isFreeRoam);
  const sigOrNitroActions = isRace
    ? `<button class="small-btn nitro-action" id="btn-nitro" data-touch="nitro" title="Nitro ateşle (SHIFT basılı tut / X aç-kapa)" aria-label="Nitro ateşle">NİTRO <kbd>SHIFT</kbd></button><button class="small-btn" id="btn-sig-l" data-action="sigL" title="Sol sinyal (Z)" aria-label="Sol sinyal">◀ <kbd>Z</kbd></button><button class="small-btn" id="btn-hazard" data-action="hazard" title="Dörtlü flaşör (B)" aria-label="Dörtlü flaşör">▲ <kbd>B</kbd></button>`
    : `<button class="small-btn" id="btn-sig-l" data-action="sigL" title="Sol sinyal (Z)" aria-label="Sol sinyal">◀ <kbd>Z</kbd></button><button class="small-btn" id="btn-hazard" data-action="hazard" title="Dörtlü flaşör (B)" aria-label="Dörtlü flaşör">▲ <kbd>B</kbd></button><button class="small-btn" id="btn-sig-r" data-action="sigR" title="Sağ sinyal (X)" aria-label="Sağ sinyal">▶ <kbd>X</kbd></button>`;
  const raceHudOverlays = isRace
    ? `<div class="race-map-hud hud hudpanel" id="race-map-wrap" aria-label="Pist haritası ve yarışçılar"><div class="rm-head"><span class="micro">PİST HARİTASI</span><b id="race-lap-hud">TUR 1/${c.race?.totalLaps || 3}</b></div><canvas id="race-minimap" width="160" height="114"></canvas></div><div class="nitro-hud hud hudpanel" id="nitro-hud" aria-label="Nitro tankı"><div class="nh-top"><span class="micro">NİTRO <kbd>SHIFT</kbd> · <kbd>X</kbd></span><b id="nitro-pct">45%</b></div><div class="nh-bar"><i id="nitro-fill" style="width:45%"></i></div><div class="nh-sub" id="nitro-sub">SHIFT basılı tut · X aç/kapa</div></div>`
    : "";

  // Universal radial speedometer dial gauge (240° sweep) scaled cleanly for every mode & car
  const estTopKmh = (car.top || 10) * (isRace ? 2.65 * 1.34 : c.mode === "drag" ? 1.4 : 1.1) * 3.6;
  const dialMax = [60, 120, 180, 240, 300].find((v) => v >= estTopKmh) || 240;
  const dialCx = 66,
    dialCy = 57,
    dialR = 47;
  const polarPt = (deg, rad) => {
    const a = (deg * Math.PI) / 180;
    return [dialCx + Math.cos(a) * rad, dialCy + Math.sin(a) * rad];
  };
  const arcPath = (d0, d1, rad) => {
    const [x0, y0] = polarPt(d0, rad);
    const [x1, y1] = polarPt(d1, rad);
    const large = Math.abs(d1 - d0) > 180 ? 1 : 0;
    return `M${x0.toFixed(1)},${y0.toFixed(1)} A${rad},${rad} 0 ${large} 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
  };
  const dialArcLen = (240 / 360) * 2 * Math.PI * dialR;
  const majorTicks = [];
  for (let i = 0; i <= 12; i++) {
    const frac = i / 12;
    const deg = 150 + frac * 240;
    const isMaj = i % 2 === 0;
    const [ox, oy] = polarPt(deg, dialR + 2);
    const [ix, iy] = polarPt(deg, dialR - (isMaj ? 6.5 : 3.5));
    const isRed = i >= 10;
    majorTicks.push(
      `<line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${ix.toFixed(1)}" y2="${iy.toFixed(1)}" class="dial-tick ${isMaj ? "maj" : "min"}${isRed ? " red" : ""}"/>`,
    );
    if (isMaj) {
      const [lx, ly] = polarPt(deg, dialR - 11.5);
      const val = Math.round(frac * dialMax);
      majorTicks.push(
        `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" class="dial-lbl${isRed ? " red" : ""}">${val}</text>`,
      );
    }
  }
  const hasExtras = Boolean(save.settings.simGear || car.creepGear);
  const speedDialHtml = `<div class="speed-hud hud hudpanel${hasExtras ? " has-extras" : ""}" data-dialmax="${dialMax}" data-arclen="${dialArcLen.toFixed(2)}"><div class="dial-box"><svg class="speed-dial" viewBox="0 0 132 106" aria-hidden="true"><path class="dial-bg" d="${arcPath(150, 390, dialR)}"/><path class="dial-redzone" d="${arcPath(350, 390, dialR)}"/><path class="dial-fill" id="speed-arc" d="${arcPath(150, 390, dialR)}" stroke-dasharray="${dialArcLen.toFixed(2)}" stroke-dashoffset="${dialArcLen.toFixed(2)}"/>${majorTicks.join("")}<g id="speed-needle" transform="rotate(-120 ${dialCx} ${dialCy})"><line x1="${dialCx}" y1="${dialCy + 5}" x2="${dialCx}" y2="${dialCy - dialR + 7}" class="dial-needle-line"/><circle cx="${dialCx}" cy="${dialCy}" r="4.0" class="dial-cap"/></g></svg><div class="dial-readout"><b class="gear" id="gear">N</b><b class="speed-num" id="speed">00</b><small>KM/SA</small></div></div><div class="speed-extras">${save.settings.simGear ? `<div class="sim-gears" id="sim-gears" role="group" aria-label="Manuel vites">${["P", "R", "N", "D"].map((g) => `<button class="sg-btn" data-sgear="${g}">${g}</button>`).join("")}</div>` : ""}${car.creepGear || !isRace ? `<button class="creep-btn ${car.creepGear ? "" : "locked"}" id="creep-btn" data-action="creep" ${car.creepGear ? "" : "disabled"} title="${car.creepGear ? "Hassas yavaş vites (F)" : "Bu araçta hassas vites yok"}">${car.creepGear ? "YAVAŞ · F" : "YOK"}</button>` : ""}<span class="drift-tag" id="drift-tag" hidden>DRİFT</span></div></div>`;

  return (
    utility(crumbTop, crumbSub) +
    `<div class="game-head"><div class="game-name"><span class="game-num">${badgeNum}</span><h1>${c.name}</h1></div><div class="game-actions">${isEndless ? `<button class="small-btn on-pill" data-action="finishSession">${icon("check", 14)}Oturumu Bitir</button>` : ""}${c.isTestTrack || isEndless ? `<button class="small-btn" id="btn-weather" data-action="weatherCycle">Hava: ${WEATHER_LABEL[c.weather || "clear"]}</button>` : ""}<button class="small-btn" data-action="quickCar" title="Araç değiştir">${icon("wheel", 14)}Araç</button>${sigOrNitroActions}<button class="small-btn" id="btn-lights" data-action="lights" ${car.lights ? "" : "disabled"} title="Far uzun/kısa (L)" aria-label="Far">Far <kbd>L</kbd></button><button class="small-btn" data-action="horn" title="Korna (H)" aria-label="Korna">Korna <kbd>H</kbd></button><button class="small-btn" id="btn-camera" data-action="camera" title="Kamera açısını değiştir (C / 1-6)" aria-label="Kamera açısını değiştir">${icon("cam", 15)}<span id="cam-btn-label">${CAM_SHORT[curCam] || "Takip"}</span> <kbd>C</kbd></button><button class="small-btn" data-action="fullscreen" title="Tam ekran" aria-label="Tam ekran">${icon("full", 15)}</button><button class="small-btn" data-action="retry" title="Yeniden başlat (R)" aria-label="Yeniden başlat">${icon("repeat", 15)}Yeniden <kbd>R</kbd></button><button class="small-btn" data-action="pause" title="Oyunu duraklat" aria-label="Oyunu duraklat">${icon("pause", 14)}Duraklat <kbd>ESC</kbd></button></div></div><div class="game-frame" id="gameframe"><div class="viewport" id="viewport"></div><div class="countdown-banner" id="countdown-banner" hidden></div><div class="cam-hud hud" id="cam-hud" role="group" aria-label="Kamera açıları">${CAM_SHORT.map((lbl, idx) => `<button class="cam-btn ${idx === curCam ? "on" : ""}" data-cam="${idx}" title="${CAM_NAMES[idx]} (${idx + 1})" aria-pressed="${idx === curCam}"><b>${idx + 1}</b><span>${lbl}</span></button>`).join("")}</div><div class="health-hud hud hudpanel" role="meter" aria-label="Araç sağlamlığı" aria-valuemin="0" aria-valuemax="5" aria-valuenow="5">${icon("shield", 20)}<div><span class="micro">ARAÇ SAĞLAMLIĞI</span><div class="health-segs" id="health"></div></div></div><div class="obj-hud hud hudpanel" id="objective" hidden></div><div class="assist-hud hud hudpanel" id="assist" hidden><span data-a="pos"></span><span data-a="ang"></span><span data-a="spd"></span></div><div class="time-hud hud hudpanel">${icon("clock", 16)}<span id="timer">00:00,0</span></div>${raceHudOverlays}<div class="backup-cam-wrap hud hudpanel" id="backup-wrap" hidden><span class="micro">GERİ KAMERA</span><canvas id="backup-cam" width="192" height="108"></canvas></div>${speedDialHtml}${hasSensors ? `<div class="sensor-hud hud hudpanel" id="sensor-hud" aria-label="Park sensörü"><div class="sensor-box"><i class="s-arc front" data-sdir="front"></i><i class="s-arc rear" data-sdir="rear"></i><i class="s-arc left" data-sdir="left"></i><i class="s-arc right" data-sdir="right"></i><i class="s-car"></i></div><div class="sensor-meta"><span class="micro">SENSÖR</span><b id="sensor-dist">—</b></div></div>` : ""}<div class="goal-hud hud hudpanel">${icon("target", 15)}<b id="dist">— m</b></div><div class="game-instruction">${icon("flag", 15)}<span id="prompt">Yeşil alana ilerle ve içinde dur.</span><i class="holdbar" id="hold"></i></div></div><div class="touchpad" aria-label="Dokunmatik sürüş kontrolleri"><div class="touch-group"><button class="touch-key" data-touch="left" aria-label="Sola dön">${icon("left")}</button><button class="touch-key" data-touch="right" aria-label="Sağa dön">${icon("chev")}</button>${car.creepGear ? `<button class="touch-key creep-touch" id="creep-touch" data-action="creep" aria-label="Hassas yavaş vites">Y</button>` : ""}</div><div class="touch-group"><button class="touch-key brakes" data-touch="brake" aria-label="El freni">${icon("brake")}</button>${isRace ? `<button class="touch-key nitro-touch" data-touch="nitro" aria-label="Nitro ateşle">N₂O</button>` : ""}<button class="touch-key" data-touch="down" aria-label="Fren ve geri vites">${icon("down")}</button><button class="touch-key gas" data-touch="up" aria-label="Gaz">${icon("up")}</button></div></div><div class="game-tip">${icon("info", 14)}<span>${c.hint}</span></div>` +
    keysFooter(true, c.mode || "park") +
    bottom()
  );
}

function setNav() {
  for (let b of $$(".nav-btn")) {
    let yes =
      b.dataset.nav ===
      (screen === "game"
        ? "home"
        : screen === "editor"
          ? "levels"
          : screen === "mode"
            ? "home"
            : screen);
    b.classList.toggle("active", yes);
    b.setAttribute("aria-current", yes ? "page" : "false");
  }
  document.body.classList.toggle("playing", screen === "game");
}
function syncPreview() {
  const holder = $("#preview-stage");
  if (!holder) {
    preview?.stop();
    return;
  }
  const car = screen === "garage" ? tunedCar(CARS[garageIndex]) : tunedCar(activeCar());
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
  editorInstance = new TrackEditor(cvs, editorDraft, (bp) => {
    editorDraft = bp;
    const statsEl = $(".ed-stats");
    if (statsEl) {
      statsEl.innerHTML = `<span>Koni: ${bp.cones.length}</span><span>Engel: ${bp.obstacles.length}</span><span>Rampa: ${bp.ramps.length}</span><span>Kapı: ${bp.pairs.length}</span>`;
    }
  });
  editorInstance.setTool(editorTool);
}
function drawPage(scroll = true) {
  if (screen !== "editor") {
    editorInstance?.destroy();
    editorInstance = null;
  }
  const main = $("#main");
  main.innerHTML =
    screen === "levels"
      ? levels()
      : screen === "garage"
        ? garage()
        : screen === "editor"
          ? editorScreen()
          : screen === "mode"
            ? modeScreen(activeHubMode)
            : home();
  // Animate only real page changes, not in-place redraws.
  main.classList.remove("enter");
  if (scroll) {
    void main.offsetWidth;
    main.classList.add("enter");
  }
  setNav();
  updateHeader();
  syncPreview();
  if (screen === "editor") syncEditorCanvas();
  if (scroll) window.scrollTo(0, 0);
}
function clearInput() {
  keySet.clear();
  touchMap.clear();
  mouseNitro = false;
  nitroTogglePulse = false;
  for (let b of $$(".touch-key.down")) b.classList.remove("down");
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
  drive = null;
  paused = false;
  latestResult = null;
  document.body.classList.remove("immersed");
  manualImmersive = false;
  clearTimeout(hitTimer);
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
function navigate(to) {
  if (!["home", "garage", "levels", "editor", "mode"].includes(to)) return;
  if (screen === "game" && drive?.status === "run") {
    requestedPage = to;
    pauseRun();
    openModal(
      "leave",
      modHeader("SÜRÜŞ OTURUMU", "Sürüşten ayrıl?") +
        `<p class="mod-desc">Bu deneme sona erecek. Daha önce kazandığın yıldızlar ve krediler korunur.</p><div class="mod-actions"><button class="secondary" data-action="resume">Sürüşe dön</button><button class="primary" data-action="leaveConfirm">Ayrıl ${icon("arrow", 15)}</button></div>`,
    );
    return;
  }
  go(to);
}
function go(to) {
  sound.stopAudition?.();
  if (screen === "game") leaveGame();
  else closeDialog(false);
  screen = to;
  if (to === "garage") garageIndex = CARS.indexOf(activeCar());
  drawPage();
}

function getCamMode() {
  if (typeof save.settings.cameraMode === "number")
    return clamp(save.settings.cameraMode, 0, CAM_NAMES.length - 1);
  return save.settings.overview ? 1 : 0;
}
function syncCamButtons(mode) {
  const lbl = $("#cam-btn-label");
  if (lbl) lbl.textContent = CAM_SHORT[mode] || "Takip";
  for (const b of $$("[data-cam]")) {
    const active = Number(b.dataset.cam) === mode;
    b.classList.toggle("on", active);
    b.setAttribute("aria-pressed", String(active));
  }
}

// Short on-screen briefing; calls out a mechanic the first time it is met.
function showIntro(c) {
  const frame = $("#gameframe");
  if (!frame || !c.hint || (c.mode || "park") !== "park" || c.isTestTrack) return;
  const seen = (x) => save.records[x.i]?.stars > 0;
  if (seen(c)) return;
  const fresh = !c.isCustom && !courses.some((x) => x.mech === c.mech && seen(x));
  const el = document.createElement("div");
  el.className = "intro-card hud hudpanel";
  el.innerHTML = `<b>${fresh && c.mech !== "classic" ? `YENİ MEKANİK · ${MECH_LABEL[c.mech] || ""}` : "GÖREV"}</b><span></span>`;
  el.querySelector("span").textContent = c.hint;
  frame.append(el);
  setTimeout(() => el.remove(), 5200);
}
function startCourseObj(c) {
  if (preview && !preview.disposed) {
    preview.dispose();
    preview = null;
  }
  leaveGame();
  sound.unlock();
  screen = "game";
  if (!c.isTestTrack && !c.isCustom) {
    desiredLevel = c.i;
    save.selected = c.i;
    save.attempts++;
    persist();
  }
  const car = tunedCar();
  $("#main").innerHTML = gameScreen(c);
  setNav();
  window.scrollTo(0, 0);
  let holder = $("#viewport");
  if (!view) view = createView(holder);
  else {
    view.holder = holder;
    holder.append(view.el);
  }
  const art = roadArt(c);
  const ghostData =
    save.settings.ghost && !c.isTestTrack && !c.isCustom && save.ghosts[c.i]?.samples
      ? save.ghosts[c.i].samples
      : null;
  try {
    view.load(c, car, art, { ghost: ghostData });
  } catch (e) {
    console.warn("Parkur 2B görünümde açılıyor.", e);
    holder.replaceChildren();
    view = new View2D(holder);
    view.load(c, car, art);
  }
  drive = new Drive(c, car, onDrive, { simGear: Boolean(save.settings.simGear) });
  paused = false;
  latestResult = null;
  lastHud = -1;
  clearInput();
  view.resize();
  view.render(drive, 0.016, getCamMode());
  updateHud(true);
  showIntro(c);
  sound.fx("start");
  prevTime = 0;
  acc = 0;
  anim = requestAnimationFrame(frame);
}

function startLevel(i = selectedCourse().i) {
  if (i < 0 || i >= courses.length || !isUnlocked(save, i)) return;
  startCourseObj(courses[i]);
}
function startTestTrack(weather = testWeather) {
  testWeather = weather;
  startCourseObj(makeTestTrack(weather));
}
function openHubMode(id) {
  if (id === "park") {
    go("levels");
    return;
  }
  if (!SIM_MODES.some((m) => m.id === id)) return;
  activeHubMode = id;
  go("mode");
}
function launchHubMode(modeId = activeHubMode) {
  const car = tunedCar();
  const w = hubOptions.weather || "clear";
  if (modeId === "park") {
    startLevel();
  } else if (modeId === "race") {
    startCourseObj(
      makeRaceCourse(
        w,
        hubOptions.raceLaps || 3,
        hubOptions.raceTrackId || RACE_TRACKS[0].id,
        car,
      ),
    );
  } else if (modeId === "drag") {
    startCourseObj(makeDragCourse(w, car.top));
  } else if (modeId === "stunt") {
    startCourseObj(makeStuntCourse(w));
  } else if (modeId === "city") {
    startCourseObj(makeCityCourse(w));
  } else if (modeId === "taxi") {
    startCourseObj(makeDeliveryCourse(hubOptions.jobType || "taxi", w));
  }
}

function inputs() {
  const t = new Set(touchMap.values());
  const nitroHold =
    keySet.has("ShiftLeft") ||
    keySet.has("ShiftRight") ||
    keySet.has("KeyN") ||
    (!drive?.simGear && keySet.has("KeyE")) ||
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
  };
}

function drawRaceMinimap(d) {
  const cvs = $("#race-minimap");
  const loop = d?.course?.race?.loop;
  if (!cvs || !loop || !loop.length) return;
  const ctx = cvs.getContext("2d");
  if (!ctx) return;
  const w = cvs.width,
    h = cvs.height;
  if (cvs._cacheId !== d.course.trackId) {
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity,
      maxY = 0,
      peakPt = loop[0];
    for (const p of loop) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
      if ((p.y || 0) > maxY) {
        maxY = p.y || 0;
        peakPt = p;
      }
    }
    const spanX = Math.max(20, maxX - minX);
    const spanZ = Math.max(20, maxZ - minZ);
    const scale = Math.min((w - 22) / spanX, (h - 20) / spanZ);
    cvs._map = {
      ox: w * 0.5 - ((minX + maxX) * 0.5) * scale,
      oy: h * 0.5 - ((minZ + maxZ) * 0.5) * scale,
      scale,
      maxY,
      peakPt,
    };
    cvs._cacheId = d.course.trackId;
  }
  const { ox, oy, scale, maxY, peakPt } = cvs._map;
  ctx.clearRect(0, 0, w, h);

  // Dark road border
  ctx.beginPath();
  for (let i = 0; i < loop.length; i += 2) {
    const px = ox + loop[i].x * scale;
    const py = oy + loop[i].z * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.lineWidth = 7.2;
  ctx.strokeStyle = "#20282b";
  ctx.stroke();

  // Elevation-coded centerline segments
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  for (let i = 0; i < loop.length; i += 4) {
    const a = loop[i];
    const b = loop[(i + 4) % loop.length];
    const ratio = maxY > 0.5 ? (((a.y || 0) + (b.y || 0)) * 0.5) / maxY : 0;
    ctx.beginPath();
    ctx.moveTo(ox + a.x * scale, oy + a.z * scale);
    ctx.lineTo(ox + b.x * scale, oy + b.z * scale);
    ctx.strokeStyle = elevStrokeColor(ratio);
    ctx.stroke();
  }

  // Peak summit triangle beacon on minimap
  if (maxY >= 1.5 && peakPt) {
    const px = ox + peakPt.x * scale;
    const py = oy + peakPt.z * scale;
    ctx.fillStyle = "#ff6842";
    ctx.beginPath();
    ctx.moveTo(px, py - 4.5);
    ctx.lineTo(px - 3.6, py + 2.5);
    ctx.lineTo(px + 3.6, py + 2.5);
    ctx.closePath();
    ctx.fill();
  }

  // Start / finish tick
  const p0 = loop[0];
  const s0x = ox + p0.x * scale;
  const s0y = oy + p0.z * scale;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s0x - Math.cos(p0.h) * 4.5, s0y + Math.sin(p0.h) * 4.5);
  ctx.lineTo(s0x + Math.cos(p0.h) * 4.5, s0y - Math.sin(p0.h) * 4.5);
  ctx.stroke();

  // Next active checkpoint beacon
  const cp = d.race?.checkpoints?.[d.race.cpIndex];
  if (cp) {
    ctx.fillStyle = cp.isFinish ? "#ffcf48" : "#38c8ff";
    ctx.beginPath();
    ctx.arc(ox + cp.x * scale, oy + cp.z * scale, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // AI rivals
  for (const t of d.traffic || []) {
    if (!t.isRacer) continue;
    ctx.fillStyle = t.color || "#ff5a5a";
    ctx.beginPath();
    ctx.arc(ox + t.x * scale, oy + t.z * scale, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0e1214";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Player dot
  ctx.fillStyle = "#c8f147";
  ctx.beginPath();
  ctx.arc(ox + d.x * scale, oy + d.z * scale, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#141d0a";
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function frame(ts) {
  anim = 0;
  if (!drive || screen !== "game" || paused) return;
  const dt = prevTime ? clamp((ts - prevTime) / 1000, 0.0005, 0.18) : 1 / 60;
  prevTime = ts;
  acc += dt;
  const k = inputs(),
    s = 1 / 90;
  while (acc >= s && drive.status === "run") {
    drive.step(s, k);
    nitroTogglePulse = false;
    k.nitroToggleKey = keySet.has("KeyX");
    k.nitro = k.nitroHold || k.nitroToggleKey;
    acc -= s;
  }
  view.setOptions?.(save.settings);
  view.render(drive, dt, getCamMode());
  const gf = $("#gameframe");
  if (gf) gf.classList.toggle("nitro-on", Boolean(drive.nitroActive));
  if (drive.race) {
    const nf = $("#nitro-fill");
    if (nf) nf.style.width = `${Math.round((drive.nitro || 0) * 100)}%`;
    drawRaceMinimap(drive);
  }
  const bWrap = $("#backup-wrap");
  if (bWrap) {
    const showBackup =
      Boolean(save.settings.backupCam) &&
      (drive.v < -0.15 || (drive.simGear && drive.gearSelect === "R"));
    bWrap.hidden = !showBackup;
    if (showBackup) {
      view.renderBackupCam?.($("#backup-cam"), drive, dt);
    }
  }
  updateHud();
  sound.drive(
    drive.v,
    drive.engineGas,
    drive.status === "run",
    drive.car,
    drive.tireSqueal,
    {
      braking: drive.braking,
      creepMode: drive.creepMode,
      gearSelect: drive.gearSelect,
      wheelSpin: drive.wheelSpin,
      drift: drive.driftIntensity,
      nitroActive: Boolean(drive.nitroActive),
      countdown: drive.countdown,
      topScale: drive.mode === "race" ? 2.65 : 1,
      dt,
    },
  );
  if (drive.status === "run" && !paused) anim = requestAnimationFrame(frame);
}
function updateHud(force = false) {
  let d = drive;
  if (!d || (!force && Math.abs(d.time - lastHud) < 0.055)) return;
  lastHud = d.time;
  const h = $("#health");
  if (!h) return;
  const hp = `${d.health}/${d.maxHealth || 5}`;
  if (h.dataset.hp !== hp) {
    const segCount = d.maxHealth || 5;
    h.innerHTML = Array.from({ length: segCount }, (_, idx) => idx + 1)
      .map((n) => `<i class="${n <= d.health ? "live" : ""}"></i>`)
      .join("");
    h.dataset.hp = hp;
    h.classList.toggle("hurt", d.health <= 2 || d.oneHit);
    const meter = h.closest("[role=meter]");
    meter?.setAttribute("aria-valuemax", String(segCount));
    meter?.setAttribute("aria-valuenow", String(d.health));
  }
  const kmh = Math.round(Math.abs(d.v) * 3.6);
  $("#speed").textContent = pad(kmh);
  const sHudWrap = $(".speed-hud");
  if (sHudWrap) {
    const dialMax = Number(sHudWrap.dataset.dialmax || 120);
    const arcLen = Number(sHudWrap.dataset.arclen || 192.68);
    const frac = clamp(kmh / Math.max(20, dialMax), 0, 1);
    const deg = -120 + frac * 240;
    const needle = $("#speed-needle");
    const arc = $("#speed-arc");
    if (needle) needle.setAttribute("transform", `rotate(${deg.toFixed(1)} 66 57)`);
    if (arc) {
      arc.setAttribute("stroke-dashoffset", (arcLen * (1 - frac)).toFixed(2));
      arc.classList.toggle("nitro", Boolean(d.nitroActive));
      arc.classList.toggle("red", !d.nitroActive && frac > 0.82);
    }
    sHudWrap.classList.toggle("nitro", Boolean(d.nitroActive));
  }
  $("#gear").textContent = d.simGear
    ? d.gearSelect
    : d.creepMode
      ? Math.abs(d.v) < 0.1
        ? "Y"
        : d.v < 0
          ? "YR"
          : "Y1"
      : Math.abs(d.v) < 0.12
        ? "N"
        : d.v < 0
          ? "R"
          : "D";
  for (const gb of $$("[data-sgear]")) {
    gb.classList.toggle("on", gb.dataset.sgear === d.gearSelect);
  }
  const cBtn = $("#creep-btn");
  if (cBtn) {
    cBtn.classList.toggle("on", Boolean(d.creepMode));
    cBtn.setAttribute("aria-pressed", String(Boolean(d.creepMode)));
  }
  const cTouch = $("#creep-touch");
  if (cTouch) cTouch.classList.toggle("on", Boolean(d.creepMode));
  const dTag = $("#drift-tag");
  if (dTag) dTag.hidden = (d.driftIntensity || 0) < 0.34;
  $("#btn-sig-l")?.classList.toggle("on-pill", d.turnSignal > 0);
  $("#btn-sig-r")?.classList.toggle("on-pill", d.turnSignal < 0);
  $("#btn-hazard")?.classList.toggle("on-pill", Boolean(d.hazard));
  $("#btn-lights")?.classList.toggle("on-pill", Boolean(d.highBeam && d.car.lights > 0));
  $("#btn-nitro")?.classList.toggle("on-pill", Boolean(d.nitroActive));
  if (d.race) {
    const pct = Math.round((d.nitro || 0) * 100);
    const nHud = $("#nitro-hud");
    if (nHud) {
      nHud.classList.toggle("firing", Boolean(d.nitroActive));
      nHud.classList.toggle("charging", (d.nitroGain || 0) > 0.05 && !d.nitroActive);
    }
    const nPct = $("#nitro-pct");
    if (nPct) nPct.textContent = `${pct}%`;
    const nFill = $("#nitro-fill");
    if (nFill) nFill.style.width = `${pct}%`;
    const nSub = $("#nitro-sub");
    if (nSub) {
      nSub.textContent = d.nitroActive
        ? d.nitroLatched && !keySet.has("ShiftLeft") && !keySet.has("ShiftRight")
          ? "NİTRO AÇIK! [X] ile kapat"
          : "NİTRO ATEŞLENDİ!"
        : (d.nitroGain || 0) > 0.05
          ? "DRİFT İLE DOLUYOR +"
          : pct >= 98
            ? "TANK TAM DOLU · SHIFT / X"
            : "SHIFT basılı tut · X aç/kapa";
    }
    const rLap = $("#race-lap-hud");
    if (rLap) rLap.textContent = `TUR ${d.race.lap}/${d.race.totalLaps}`;
  }

  const sHud = $("#sensor-hud");
  if (sHud && d.sensorData) {
    const mode = d.car.sensors;
    const dirs = [
      ["front", mode === "front_rear" || mode === "360"],
      ["rear", true],
      ["left", mode === "360"],
      ["right", mode === "360"],
    ];
    let nearest = 99;
    for (const [dir, active] of dirs) {
      const el = sHud.querySelector(`[data-sdir="${dir}"]`);
      if (!el) continue;
      if (!active) {
        el.className = `s-arc ${dir} off`;
        continue;
      }
      const dist = d.sensorData[dir];
      if (dist !== null && dist < nearest) nearest = dist;
      const lvl =
        dist === null ? "l0" : dist < 0.95 ? "l3" : dist < 2.2 ? "l2" : "l1";
      el.className = `s-arc ${dir} ${lvl}`;
    }
    const distEl = $("#sensor-dist");
    if (distEl) {
      distEl.textContent =
        nearest < 9 ? `${nearest.toFixed(1).replace(".", ",")} m` : "TEMİZ";
      distEl.classList.toggle("warn", nearest < 1.2);
    }
  }
  const tEl = $("#timer");
  const isTimed = Boolean(d.timeLimit);
  const displaySec = isTimed ? Math.max(0, d.timeRemain ?? d.timeLimit) : d.time;
  tEl.textContent = formatTime(displaySec);
  tEl.closest(".time-hud")?.classList.toggle("urgent", isTimed && displaySec < 6.0);
  const cdEl = $("#countdown-banner");
  if (cdEl) {
    if (d.countdown > 0) {
      cdEl.hidden = false;
      cdEl.className = "countdown-banner";
      cdEl.textContent = String(Math.ceil(d.countdown));
    } else if (d.countdownGoTimer > 0) {
      cdEl.hidden = false;
      cdEl.className = "countdown-banner go";
      cdEl.textContent = "GİT!";
    } else {
      cdEl.hidden = true;
    }
  }
  const distEl = $("#dist");
  if (distEl) {
    if (d.race) {
      distEl.textContent = `SIRA ${d.race.rank}/${d.race.totalRacers}`;
    } else if (d.drag) {
      distEl.textContent = `${Math.max(0, Math.round(d.z - d.drag.finishZ))} m KALDI`;
    } else if (d.stunt) {
      distEl.textContent = `${Math.round(d.stunt.score)} PUAN`;
    } else if (d.mode === "city") {
      distEl.textContent = `${Math.round(d.distanceDriven)} m GEZİ`;
    } else if (d.course.isTestTrack) {
      distEl.textContent = `${Math.round(d.driftDistance)} m DRİFT`;
    } else {
      const tgt = d.activeTarget?.() || d.course.goal;
      distEl.textContent =
        Math.round(Math.hypot(d.x - tgt.x, d.z - tgt.z)) + " m";
    }
  }
  const lostMsg =
    latestResult?.reason === "time"
      ? "Süre doldu."
      : latestResult?.reason === "fuel"
        ? "Yakıt tükendi."
        : latestResult?.reason === "vip"
          ? "VIP kahve döküldü."
          : latestResult?.reason === "oneHit"
            ? "Tek dokunuş hakkın doldu."
            : latestResult?.reason === "cargo"
              ? "Karpuzlar döküldü."
              : "Araç hasar sınırında.";
  $("#prompt").textContent =
    d.status === "won"
      ? d.race
        ? "Yarış tamamlandı!"
        : d.drag
          ? "Drag tamamlandı!"
          : d.delivery
            ? "Vardiya tamamlandı!"
            : d.stunt || d.mode === "city"
              ? "Oturum tamamlandı."
              : "Park tamamlandı."
      : d.status === "lost"
        ? d.drag
          ? "Rakip yarışı önde bitirdi."
          : lostMsg
        : d.prompt;
  $("#hold").style.width = d.park * 100 + "%";
  updateAssist(d);
  const objEl = $("#objective");
  if (objEl) {
    const txt = d.objectiveText();
    objEl.hidden = !txt;
    if (txt) {
      objEl.textContent = txt;
      const isWarn =
        (d.timeLimit && (d.timeRemain ?? d.timeLimit) < 6) ||
        (d.fuelMax !== null && d.fuel / d.fuelMax < 0.25) ||
        (d.vipSmooth && d.vipComfort < 35) ||
        d.noBrakes;
      objEl.classList.toggle("done", !d.isEndless && d.objectivesDone && !isWarn);
      objEl.classList.toggle("warn", Boolean(isWarn));
    }
  }
}

let holdStep = 0;
function updateAssist(d) {
  const el = $("#assist");
  if (!el) return;
  const show = d.mode === "park" && !d.isEndless && d.near && d.status === "run";
  el.hidden = !show;
  const step = show ? Math.floor(d.park * 3.999) : 0;
  if (step > holdStep) sound.fx("hold", step / 4);
  holdStep = step;
  if (!show) return;
  const s = parkingState(d);
  const set = (key, ok, text) => {
    const node = el.querySelector(`[data-a="${key}"]`);
    if (node.textContent !== text) node.textContent = text;
    node.classList.toggle("ok", ok);
  };
  set("pos", s.inside === 4, `${s.inside === 4 ? "✓" : "✕"} Köşeler ${s.inside}/4`);
  set("ang", s.angleOk, `${s.angleOk ? "✓" : "✕"} Açı ${Math.round(s.angle)}°`);
  if (s.needReverse) set("spd", false, "✕ Geri viteste gir");
  else if (!s.objectives) set("spd", false, "✕ Görev eksik");
  else set("spd", s.speedOk, s.speedOk ? "✓ Durdu" : "✕ Yavaşla");
}
function onDrive(type, event) {
  if (type === "sfx") {
    sound.fx(event.kind);
    return;
  }
  if (type === "sensor") {
    sound.fx("sensor" + event.level);
    return;
  }
  if (type === "repaired") {
    toast("Servis tamamlandı: Araç sağlığı 5/5 yenilendi!");
    return;
  }
  if (type === "washed") {
    toast("Oto yıkama tamamlandı!");
    return;
  }
  if (type === "deliveryUpdate") {
    toast(
      event.phase === "dropoff"
        ? `Alındı! Hedef: ${event.job.dropoff.label}`
        : `Yeni durak: ${event.job.pickup.label}`,
    );
    return;
  }
  if (type === "hit") {
    sound.fx("hit", (event.speed || 1) / 6);
    view.hit(event);
    const f = $("#gameframe");
    f?.classList.add("impact");
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => f?.classList.remove("impact"), 280);
    return;
  }
  if (type !== "finish" || latestResult) return;
  const c = drive.course;
  const mode = c.mode || "park";
  const isCareer = mode === "park" && !c.isTestTrack && !c.isCustom && c.i >= 0 && c.i < courses.length;
  const record = isCareer ? save.records[c.i] : null;
  const isBest = Boolean(isCareer && event.win && (!record.time || drive.time < record.time));
  const unlockedNow = [];

  // Replays pay less; neat parking pays a bonus.
  let precision = null,
    bonus = 0,
    replay = false;
  if (event.win && mode === "park" && !c.isTestTrack) {
    precision = precisionScore(drive);
    bonus = precisionBonus(precision);
    let base = event.reward;
    if (isCareer) ({ reward: base, replay } = careerReward(base, record, event.stars, isBest));
    if (replay) bonus = Math.round(bonus * 0.4);
    event = { ...event, reward: base + bonus };
  }
  const prevBest = record?.time || null;
  latestResult = {
    ...event,
    precision,
    bonus,
    replay,
    prevBest,
    mode,
    isBest,
    isCustom: Boolean(c.isCustom),
    isTestTrack: Boolean(c.isTestTrack),
    time: drive.time,
    health: drive.health,
    i: c.i,
    courseName: c.name,
    unlockedNow,
  };
  paused = true;
  clearInput();
  sound.drive(0, false, false);
  sound.fx(event.win ? "win" : "lost");
  if (event.win) {
    view.celebrate?.(drive.x, drive.y, drive.z);
    animateFinish();
  }
  save.coins += event.reward;

  if (!save.hubStats) {
    save.hubStats = { raceWins: 0, dragBest: null, stuntBest: 0, deliveries: 0 };
  }
  if (mode === "race" && event.win && (event.rank || 1) === 1) {
    save.hubStats.raceWins = (save.hubStats.raceWins || 0) + 1;
  } else if (mode === "drag" && event.win && typeof event.dragTime === "number") {
    save.hubStats.dragBest =
      save.hubStats.dragBest === null
        ? event.dragTime
        : Math.min(save.hubStats.dragBest, event.dragTime);
  } else if (mode === "stunt" && typeof event.score === "number") {
    save.hubStats.stuntBest = Math.max(save.hubStats.stuntBest || 0, Math.round(event.score));
  } else if (mode === "taxi" && event.win) {
    save.hubStats.deliveries = (save.hubStats.deliveries || 0) + (event.deliveries || 3);
  }

  if (event.win) {
    if (isCareer) {
      save.parks++;
      record.stars = Math.max(record.stars, event.stars);
      if (isBest) {
        record.time = drive.time;
        if (drive.ghostSamples.length > 4) {
          save.ghosts[c.i] = {
            time: drive.time,
            car: drive.car.id,
            samples: drive.ghostSamples,
            at: Date.now(),
          };
          pruneGhosts(save.ghosts);
        }
      }
      desiredLevel = nextCourse(c.i);
      save.selected = desiredLevel;
    }

    // Evaluate achievements & daily quests
    const tryAch = (id) => {
      const a = unlockAch(id);
      if (a) unlockedNow.push(a);
    };
    if (isCareer) tryAch("first_park");
    if (isCareer && event.stars === 3) tryAch("perfect_3");
    if (drive.driftDistance >= 25) tryAch("drift_king");
    if (drive.minSensorDist <= 0.35 && drive.health === 5) tryAch("surgeon");
    if (drive.cargo && drive.cargo.kept === drive.cargo.count) tryAch("melon_hero");
    if (c.weather === "night" || c.weather === "night_rain") tryAch("night_owl");
    if (c.weather === "rain" || c.weather === "night_rain") tryAch("rain_master");
    if (c.trailer) tryAch("trailer_cap");
    if (drive.repaired) tryAch("mechanic");
    unlockedNow.push(...checkProgressAchievements());

    for (const q of save.quests.items) {
      if (q.claimed) continue;
      if (q.key === "parks" && mode === "park") q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "drift")
        q.progress = Math.min(q.target, q.progress + Math.round(drive.driftDistance));
      else if (q.key === "clean" && drive.health === 5)
        q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "weather" && c.weather && c.weather !== "clear")
        q.progress = Math.min(q.target, q.progress + 1);
      else if (q.key === "sensorParks" && drive.car.sensors && drive.car.sensors !== "none")
        q.progress = Math.min(q.target, q.progress + 1);
    }
  }
  persist();
  const f = flow;
  setTimeout(() => {
    if (f === flow && screen === "game" && latestResult) resultModal();
  }, event.win && !save.settings.reducedMotion ? 850 : 330);
}
// Keep the confetti moving for the moment before the result card appears.
function animateFinish() {
  const f = flow,
    start = performance.now();
  let prev = start;
  const tick = (now) => {
    if (f !== flow || !latestResult || !drive || now - start > 3200) return;
    view.render(drive, Math.min(0.05, (now - prev) / 1000), getCamMode());
    prev = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// Stars pop one by one and the reward counts up.
function celebrateResult() {
  const r = latestResult;
  if (!r?.win) return;
  const still = save.settings.reducedMotion;
  const el = $("#reward-count");
  if (el) {
    const start = performance.now();
    const step = (now) => {
      const t = still ? 1 : clamp((now - start - 250) / 700, 0, 1);
      if (!el.isConnected) return;
      el.textContent = `+${Math.round(r.reward * t * (2 - t))}`;
      if (t < 1) requestAnimationFrame(step);
      else sound.fx("coin");
    };
    step(start);
  }
  if (!still)
    for (let n = 0; n < (r.stars || 0); n++)
      setTimeout(() => dialog === "result" && latestResult === r && sound.fx("star", n * 0.25), 180 + n * 230);
}

function pauseRun() {
  if (screen !== "game" || !drive || drive.status !== "run") return;
  paused = true;
  stopLoop();
}
function resume() {
  if (!drive || drive.status !== "run" || screen !== "game") {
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
function modHeader(kicker, title, close = true) {
  return `<div class="modal-head"><div><span class="eyebrow">${kicker}</span><h2 id="modal-title">${title}</h2></div>${close ? `<button class="icon-btn" data-action="close" aria-label="Kapat">${icon("close", 18)}</button>` : ""}</div>`;
}
function openModal(type, html, wide = false) {
  if (!dialog) lastFocus = document.activeElement;
  dialog = type;
  $("#root").inert = true;
  $("#overlay").hidden = false;
  $("#modal").className = "modal" + (wide ? " wide" : "");
  $("#modal").innerHTML = html;
  const el = $("#modal .primary") || $("#modal button");
  el?.focus({ preventScroll: true });
}
function closeDialog(restore = true) {
  dialog = "";
  $("#root").inert = false;
  $("#overlay").hidden = true;
  $("#modal").innerHTML = "";
  if (restore && lastFocus?.isConnected)
    lastFocus.focus({ preventScroll: true });
  lastFocus = null;
}
function dismiss() {
  if (dialog === "result") return;
  if (dialog === "pause" || dialog === "leave") return resume();
  if (dialog === "reset") return settingsModal(false);
  if (dialog === "buy") {
    closeDialog();
    return;
  }
  if (
    dialog === "settings" ||
    dialog === "help" ||
    dialog === "records" ||
    dialog === "quests" ||
    dialog === "quickCar"
  ) {
    const back = resumeAfterModal;
    resumeAfterModal = false;
    closeDialog();
    if (back && screen === "game" && drive?.status === "run") showPause();
    return;
  }
  closeDialog();
}
function prepareModal() {
  if (screen === "game" && drive?.status === "run") {
    pauseRun();
    resumeAfterModal = true;
  } else resumeAfterModal = false;
}
function quickCarModal(prepare = true) {
  if (prepare) prepareModal();
  const pool = save.freeplay
    ? CARS
    : CARS.filter((c) => save.owned.includes(c.id));
  openModal(
    "quickCar",
    modHeader("HIZLI ARAÇ SEÇİMİ", "Sürülecek Aracı Seç") +
      `<p class="mod-desc">${save.freeplay ? "Serbest Test açık: 54 aracın tamamı seçilebilir." : `Garajındaki ${pool.length} açık araçtan birini seçebilir veya tam garajdan yenisini açabilirsin.`}</p><div class="quick-car-grid">${pool
        .map((c) => {
          const isAct = save.car === c.id;
          return `<button class="quick-car-btn ${isAct ? "active" : ""}" data-qcar="${c.id}"><b>${c.name}</b><small>${Math.round(c.top * 3.6)} km/sa · ${LIGHT_LABEL[c.lights || 0]}</small></button>`;
        })
        .join("")}</div><div class="mod-actions"><button class="secondary" data-action="openGarageFromQuick">${icon("garage", 15)}Tam Garajı Aç (${CARS.length})</button><button class="primary" data-action="close">Kapat</button></div>`,
    true,
  );
}
function showPause() {
  if (!drive || drive.status !== "run") return;
  pauseRun();
  const mode = drive.course.mode || "park";
  const titleBadge =
    mode !== "park"
      ? `${(SIM_MODES.find((x) => x.id === mode)?.title || mode).toUpperCase()} · ${drive.course.name}`
      : drive.course.isTestTrack
        ? "SERBEST TEST PİSTİ"
        : drive.course.isCustom
          ? `ÖZEL  /  ${drive.course.name}`
          : `PARKUR ${pad(drive.course.num)}  /  ${drive.course.name}`;
  openModal(
    "pause",
    modHeader("SÜRÜŞ OTURUMU", "Duraklatıldı.") +
      `<span class="paused-badge">${icon("flag", 13)}${titleBadge}</span><div class="stack"><button class="primary" data-action="resume">${icon("play", 14)}Sürüşe devam et</button><div class="two-buttons"><button class="secondary" data-action="retry">${icon("repeat", 15)}Tekrar dene</button><button class="secondary" data-action="quickCar">${icon("wheel", 15)}Araç seç</button></div><div class="two-buttons"><button class="secondary" data-action="settings">${icon("settings", 15)}Ayarlar</button><button class="secondary" data-action="${mode !== "park" ? "backMode" : "quit"}">${icon("home", 14)}${mode !== "park" ? "Mod Lobisi" : "Ana Menü"}</button></div>${drive.isEndless ? `<button class="secondary" data-action="finishSession">${icon("check", 14)}Oturumu Bitir ve Ödül Al</button>` : ""}${mode !== "park" ? `<button class="ghost" data-action="quit">Ana menüye dön ${icon("arrow", 14)}</button>` : ""}</div>`,
  );
}
function resultModal() {
  const r = latestResult;
  if (!r) return;
  const mode = r.mode || "park";
  const achNote =
    r.unlockedNow && r.unlockedNow.length
      ? `<div class="ach-banner">Yeni Başarım: ${r.unlockedNow.map((a) => `${a.name} (+${a.reward})`).join(" · ")}</div>`
      : "";

  if (mode !== "park" || r.isTestTrack) {
    const title =
      mode === "race"
        ? !r.win
          ? "Yarış Tamamlanamadı"
          : (r.rank || 1) === 1
            ? "1. Sıra! Yarış Şampiyonu"
            : `${r.rank}. Sırada Tamamlandı`
        : mode === "drag"
          ? r.win
            ? "Drag Zaferi!"
            : "Rakip Önde Bitirdi"
          : mode === "stunt"
            ? "Akrobasi Oturumu Tamamlandı!"
            : mode === "city"
              ? "Şehir Gezisi Tamamlandı"
              : mode === "taxi"
                ? "Vardiya Başarıyla Tamamlandı!"
                : "Test Sürüşü Tamamlandı";
    const stat1 =
      mode === "race"
        ? `<small>SIRALAMA</small><b>${r.rank || 1} / ${r.totalRacers || 4}</b>`
        : mode === "drag"
          ? `<small>TEPE HIZ</small><b>${r.maxSpeedKmh || 0} KM/SA</b>`
          : mode === "stunt"
            ? `<small>SKOR</small><b>${r.score || 0}</b>`
            : mode === "city"
              ? `<small>MESAFE</small><b>${r.distanceDriven || 0} m</b>`
              : mode === "taxi"
                ? `<small>TESLİMAT</small><b>${r.deliveries || 3} İŞ</b>`
                : `<small>DRİFT</small><b>${r.driftDistance || 0} m</b>`;
    const stat2 =
      mode === "stunt"
        ? `<small>HAVA SÜRESİ</small><b>${(r.airTime || 0).toFixed(1)} s</b>`
        : `<small>SÜRE</small><b>${formatTime(r.time)}</b>`;
    const litStars = r.win ? (r.stars || 1) : (r.stars || 0);
    openModal(
      "result",
      modHeader(r.courseName.toLocaleUpperCase("tr-TR"), title, false) +
        `<div class="result-art" aria-label="${litStars} yıldız">${[1, 2, 3].map((n) => icon("star", 46, n <= litStars ? "lit" : "")).join("")}</div>${achNote}<div class="result-stats"><div>${stat1}</div><div>${stat2}</div><div><small>ÖDÜL</small><b class="reward">${icon("token", 15)}+${r.reward}</b></div></div><div class="stack"><button class="primary" data-action="retry">${icon("repeat", 15)}Tekrar Oyna</button><div class="two-buttons">${mode !== "park" ? `<button class="secondary" data-action="backMode">${icon("left", 14)}Mod Lobisi</button>` : `<button class="secondary" data-action="quickCar">${icon("wheel", 14)}Araç Seç</button>`}<button class="secondary" data-action="quit">${icon("home", 14)}Ana Merkez</button></div></div>`,
    );
    return;
  }

  const final = !r.isCustom && r.i === courses.length - 1 && r.win;
  const maxHp = !r.isCustom && courses[r.i]?.oneHit ? 1 : 5;
  const defeatTitle =
    r.reason === "cargo"
      ? "Karpuzlar döküldü."
      : r.reason === "time"
        ? "Süre doldu."
        : r.reason === "fuel"
          ? "Yakıt bitti."
          : r.reason === "vip"
            ? "VIP kahve döküldü."
            : r.reason === "oneHit"
              ? "Tek dokunuşta elendin."
              : "Hasar sınırı.";
  const defeatDesc =
    r.reason === "cargo"
      ? "Sepette gereken minimum karpuz kalmadı."
      : r.reason === "time"
        ? "Park süresi sıfıra indi."
        : r.reason === "fuel"
          ? "Yakıtın cebe ulaşmadan tükendi."
          : r.reason === "vip"
            ? "Sert manevra veya çarpma yüzünden VIP konforu bozuldu."
            : r.reason === "oneHit"
              ? "Bu bölümde en küçük temasta elenirsin."
              : "Araç devam edemiyor.";
  const title = final
    ? "Kariyer tamamlandı!"
    : r.win
      ? r.stars === 3
        ? "Kusursuz park!"
        : "Park tamamlandı."
      : defeatTitle;
  openModal(
    "result",
    modHeader(
      r.isCustom
        ? `ÖZEL PARKUR  /  ${r.courseName.toLocaleUpperCase("tr-TR")}`
        : `PARKUR ${pad(courses[r.i].num)}  /  ${courses[r.i].name.toLocaleUpperCase("tr-TR")}`,
      title,
      false,
    ) +
      `<div class="result-art" aria-label="${r.stars} yıldız">${r.win ? [1, 2, 3].map((n) => icon("star", 46, n <= r.stars ? "lit" : "")).join("") : icon("cone", 55)}</div>${achNote}${!r.win ? `<p class="mod-desc" style="text-align:center;margin:-4px 0 15px">${defeatDesc} ${r.reward} teselli kredisi kazandın.</p>` : ""}<div class="result-stats"><div><small>SÜRE</small><b>${formatTime(r.time)}</b></div><div><small>SAĞLAMLIK</small><b>${r.health} / ${maxHp}</b></div><div><small>ÖDÜL</small><b class="reward">${icon("token", 15)}<span id="reward-count">+${r.reward}</span></b></div></div>${r.win && r.precision !== null ? `<p class="precision"><span>Park hassasiyeti</span><i><b style="width:${r.precision}%"></b></i><span>%${r.precision}${r.bonus ? ` · +${r.bonus} bonus` : ""}</span></p>` : ""}${r.replay ? `<p class="record-note">Tekrar sürüşü: ödülün %40'ı verildi. Daha fazla yıldız veya yeni rekor tam ödül kazandırır.</p>` : ""}${r.win ? `<p class="record-note">${final ? `${courses.length} parkurun tamamı açık. Şimdi hedef ${courses.length * 3} yıldız.` : r.isBest ? "Yeni en iyi süre & hayalet tur kaydedildi." : "Yıldızların ve kredilerin kaydedildi."}</p>` : ""}<div class="stack"><button class="primary" data-action="${r.win ? (r.isCustom ? "retry" : final ? "careerDone" : "nextLevel") : "retry"}">${r.win ? (r.isCustom ? "Tekrar oyna" : final ? "Sürücü karnesi" : "Sonraki parkur") : "Yeniden dene"}${icon("arrow", 16)}</button><div class="two-buttons"><button class="secondary" data-action="${r.win ? "retry" : "help"}">${icon(r.win ? "repeat" : "help", 14)}${r.win ? "Tekrar dene" : "Sürüş rehberi"}</button><button class="secondary" data-action="quit">${icon("home", 14)}Ana menü</button></div><small class="key-hint"><kbd>R</kbd> anında tekrar · <kbd>Enter</kbd> devam</small></div>`,
  );
  celebrateResult();
}
function settingsModal(prepare = true) {
  if (prepare) prepareModal();
  const s = save.settings;
  const sw = (key, title, sub) =>
    `<div class="settings-row"><div><strong id="label-${key}">${title}</strong><small>${sub}</small></div><button class="switch" role="switch" aria-checked="${s[key]}" aria-labelledby="label-${key}" data-switch="${key}"></button></div>`;
  openModal(
    "settings",
    modHeader("TERMİNAL  /  TERCİHLER", "Ayarlar.") +
      sw("sfx", "Ses efektleri", "Motor, temas, korna ve arayüz sesleri.") +
      sw("music", "Müzik", "Sentezlenmiş, hafif bir sürüş parçası.") +
      `<div class="settings-row"><label for="volume">Ses düzeyi <small id="vol-value">%${Math.round(s.volume * 100)}</small></label><input id="volume" type="range" min="0" max="100" value="${Math.round(s.volume * 100)}"></div>` +
      `<div class="settings-row"><label for="music-volume">Müzik düzeyi <small id="music-value">%${Math.round(s.musicVolume * 100)}</small></label><input id="music-volume" type="range" min="0" max="100" value="${Math.round(s.musicVolume * 100)}"></div>` +
      sw("reducedMotion", "Hareketi azalt", "Sarsıntı, konfeti ve arayüz animasyonlarını kapat.") +
      sw("lowQuality", "Düşük grafik kalitesi", "Zayıf cihazlar için gölgeleri ve çözünürlüğü düşür.") +
      sw("overview", "Geniş kamera", "Takip yerine tüm parkuru üstten göster.") +
      sw("simGear", "Manuel P/R/N/D vites", "Geri veya ileri gitmek için Q/E ile vites seç.") +
      sw("backupCam", "Geri görüş kamerası", "Geri viteste sağ üstte canlı arka kamera aç.") +
      sw("ghost", "Hayalet araç tekrarı", "Rekor sürüşünü yarı saydam hayalet araçla izle.") +
      `<button class="danger-link" data-action="askReset">Kariyer kaydını sıfırla…</button><div class="mod-actions"><button class="primary" data-action="close">Tamam ${icon("check", 15)}</button></div>`,
  );
}
function questsModal() {
  prepareModal();
  const questsHtml = save.quests.items
    .map((q) => {
      const done = q.progress >= q.target;
      const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
      return `<div class="quest-card"><div class="quest-top"><b>${q.name}</b><span class="quest-rew">${icon("token", 13)}+${q.reward}</span></div><small>${q.desc}</small><div class="quest-bar"><i style="width:${pct}%"></i></div><div class="quest-foot"><span>${q.progress} / ${q.target}</span>${q.claimed ? `<span class="quest-done">Alındı</span>` : done ? `<button class="small-btn on-pill" data-claim="${q.id}">Ödülü Al</button>` : `<span class="quest-wait">Devam ediyor</span>`}</div></div>`;
    })
    .join("");
  const achHtml = ACHIEVEMENTS.map((a) => {
    const has = save.achievements.includes(a.id);
    return `<div class="ach-item ${has ? "earned" : ""}"><div><b>${a.name}</b><small>${a.desc}</small></div><span>${has ? icon("check", 14) : `+${a.reward}`}</span></div>`;
  }).join("");
  openModal(
    "quests",
    modHeader("TERMİNAL  /  GÖREVLER", "Görevler & Başarımlar") +
      `<span class="micro quest-sec">GÜNLÜK GÖREVLER (${save.quests.date})</span><div class="quest-list">${questsHtml}</div><span class="micro quest-sec" style="margin-top:16px">BAŞARIMLAR (${save.achievements.length} / ${ACHIEVEMENTS.length})</span><div class="ach-grid">${achHtml}</div><div class="mod-actions"><button class="primary" data-action="close">Tamam ${icon("check", 15)}</button></div>`,
    true,
  );
}
function helpModal() {
  prepareModal();
  openModal(
    "help",
    modHeader("SÜRÜCÜ EL KİTABI", "Nasıl oynanır?") +
      `<div class="help-steps">${[
        [
          "wheel",
          "Gaz ver, yönünü seç.",
          "W / ↑ ileri, S / ↓ fren ve geri vites. Manuel vites açıksa Q/E ile P-R-N-D seç. A-D ile direksiyon kır.",
        ],
        [
          "target",
          "Çizgilerin içine park et.",
          "Aracın ve varsa römorkun tamamını yeşil alana hizala. Korna (H) ile trafikteki araçlara yol iste, L ile farı aç.",
        ],
        [
          "trophy",
          "Hasarsız bitir, aracını geliştir.",
          "5 sağlamlık: 3 yıldız. Kredilerinle garajda motor, ABS, lastik, far/sensör paketi ve boya-jant al.",
        ],
      ]
        .map(
          ([i, t, d]) =>
            `<div class="help-step"><span class="ico-box">${icon(i, 18)}</span><div><b>${t}</b><p>${d}</p></div></div>`,
        )
        .join(
          "",
        )}</div><div class="key-list"><div><kbd>R</kbd>Anında yeniden başlat</div><div><kbd>SPACE</kbd>Drift / El freni</div><div><kbd>SHIFT</kbd>Nitro basılı tut</div><div><kbd>X</kbd>Nitro Aç/Kapa (Tek tık)</div><div><kbd>F</kbd>Hassas vites</div><div><kbd>Z</kbd><kbd>B</kbd>Sinyal & Dörtlü</div><div><kbd>H</kbd><kbd>L</kbd>Korna & Far</div><div><kbd>C</kbd><kbd>1-6</kbd>Kamera (6 açı)</div></div><div class="mod-actions"><button class="primary" data-action="${latestResult ? "backResult" : "close"}">Anladım ${icon("check", 15)}</button></div>`,
    true,
  );
}
function recordsModal() {
  prepareModal();
  openModal(
    "records",
    modHeader("KARİYER  /  İSTATİSTİK", "Sürücü karnesi.") +
      `<div class="record-nums"><div><b>${completion(save)}/${courses.length}</b>Tamamlanan</div><div><b>${starCount(save)}/${courses.length * 3}</b>Yıldız</div><div><b>${save.coins}</b>Kredi</div></div><div class="record-list">${ORDER.map((i) => [courses[i], i]).map(([c, i]) => `<div class="record-line"><span class="mono">${pad(c.num)}</span><span>${c.name}</span>${uiStars(save.records[i]?.stars || 0, 12)}<span class="mono time">${save.records[i]?.time ? formatTime(save.records[i].time) : "—"}</span></div>`).join("")}</div><div class="mod-actions"><button class="primary" data-action="close">Tamam ${icon("check", 15)}</button></div>`,
    true,
  );
}
function setCamMode(mode) {
  const next = clamp(Math.floor(mode), 0, CAM_NAMES.length - 1);
  save.settings.cameraMode = next;
  save.settings.overview = next === 1;
  persist();
  syncCamButtons(next);
  toast(`Kamera: ${CAM_NAMES[next]}`);
  if (drive && screen === "game" && view)
    view.render(drive, 0.016, next);
}
function toggleCamera(step = 1) {
  const n = CAM_NAMES.length;
  setCamMode((getCamMode() + step + n) % n);
}
async function full() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (manualImmersive) {
      manualImmersive = false;
      document.body.classList.remove("immersed");
      resizeGame();
      return;
    }
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
      document.body.classList.add("immersed");
      resizeGame();
    } else throw new Error();
  } catch {
    manualImmersive = !manualImmersive;
    document.body.classList.toggle("immersed", manualImmersive);
    resizeGame();
  }
}
function resizeGame() {
  if (screen === "game" && drive) {
    view.resize();
    view.render(drive, 1 / 60, getCamMode());
  } else if (preview && !preview.disposed) {
    preview.resize();
  }
}

function act(id) {
  switch (id) {
    case "start":
      startLevel();
      break;
    case "launchMode":
      launchHubMode(activeHubMode);
      break;
    case "quickCar":
      quickCarModal();
      break;
    case "openGarageFromQuick":
      go("garage");
      break;
    case "finishSession": {
      if (!drive || !drive.isEndless) break;
      drive.status = "won";
      const st = drive.stunt;
      const score = st ? Math.round(st.score) : 0;
      const reward = st
        ? Math.min(420, 40 + Math.round(score / 18))
        : Math.min(280, 35 + Math.round(drive.distanceDriven / 12 + drive.driftDistance / 3));
      const stars = score >= 1400 || drive.distanceDriven >= 260 ? 3 : score >= 500 || drive.distanceDriven >= 110 ? 2 : 1;
      onDrive("finish", {
        win: true,
        stars,
        reward,
        mode: drive.mode,
        score,
        airTime: st ? st.airTime : 0,
        ringsCleared: st ? st.ringsCleared : 0,
        distanceDriven: Math.round(drive.distanceDriven),
        driftDistance: Math.round(drive.driftDistance),
      });
      break;
    }
    case "backMode":
      if (drive?.course.mode && drive.course.mode !== "park") {
        activeHubMode = drive.course.mode;
        go("mode");
      } else {
        go("levels");
      }
      break;
    case "testTrack":
      startTestTrack(testWeather);
      break;
    case "weatherCycle": {
      const curW = drive?.course?.weather || testWeather;
      const idx = (WEATHER_ORDER.indexOf(curW) + 1) % WEATHER_ORDER.length;
      const nextW = WEATHER_ORDER[idx];
      testWeather = nextW;
      hubOptions.weather = nextW;
      if (drive?.course.mode && drive.course.mode !== "park" && drive.isEndless) {
        launchHubMode(drive.course.mode);
        toast("Hava durumu: " + WEATHER_LABEL[nextW]);
      } else if (drive?.course.isTestTrack) {
        startTestTrack(nextW);
        toast("Hava durumu: " + WEATHER_LABEL[nextW]);
      }
      break;
    }
    case "sigL":
      if (drive) {
        drive.setSignal(1);
        updateHud(true);
      }
      break;
    case "sigR":
      if (drive) {
        drive.setSignal(-1);
        updateHud(true);
      }
      break;
    case "hazard":
      if (drive) {
        drive.toggleHazard();
        updateHud(true);
      }
      break;
    case "lights":
      if (drive) {
        const on = drive.toggleLights();
        updateHud(true);
        toast(on ? "Farlar açık" : "Farlar kısık");
      }
      break;
    case "horn":
      if (drive) {
        const yCount = drive.honk();
        if (yCount > 0) toast(`${yCount} araç korna sesiyle yol verdi!`);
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
    case "records":
      recordsModal();
      break;
    case "mute":
      save.settings.sfx = !save.settings.sfx;
      sound.apply();
      persist();
      toast(save.settings.sfx ? "Ses efektleri açık" : "Ses efektleri kapalı");
      break;
    case "prevCar":
      sound.stopAudition?.();
      garageIndex = (garageIndex - 1 + CARS.length) % CARS.length;
      if (garageCategory !== "tümü" && CARS[garageIndex].category !== garageCategory)
        garageCategory = "tümü";
      drawPage(false);
      break;
    case "nextCar":
      sound.stopAudition?.();
      garageIndex = (garageIndex + 1) % CARS.length;
      if (garageCategory !== "tümü" && CARS[garageIndex].category !== garageCategory)
        garageCategory = "tümü";
      drawPage(false);
      break;
    case "auditionEngine":
      sound.audition(tunedCar(CARS[garageIndex]));
      break;
    case "equip": {
      let c = CARS[garageIndex];
      if (save.owned.includes(c.id)) {
        save.car = c.id;
        persist();
        drawPage(false);
        toast(c.name + " seçildi.");
      }
      break;
    }
    case "testEquip": {
      let c = CARS[garageIndex];
      if (save.freeplay) {
        save.car = c.id;
        persist();
        drawPage(false);
        toast(c.name + " serbest test için seçildi.");
      }
      break;
    }
    case "toggleSpoiler": {
      const car = CARS[garageIndex];
      const mod = getMod(car.id);
      if (!mod.spoiler) {
        const cost = 180;
        if (save.coins < cost) {
          toast(`GT arka kanat için ${cost - save.coins} kredi daha gerekiyor.`);
          break;
        }
        save.coins -= cost;
      }
      mod.spoiler = !mod.spoiler;
      persist();
      drawPage(false);
      sound.fx("gate");
      toast(mod.spoiler ? "GT arka kanat takıldı." : "GT arka kanat çıkarıldı.");
      break;
    }
    case "creep": {
      if (drive && screen === "game") {
        if (!drive.car.creepGear) {
          toast("Bu araçta hassas yavaş vites donanımı yok.");
          break;
        }
        const on = drive.toggleCreep();
        updateHud(true);
        toast(on ? "Hassas yavaş vites: AÇIK" : "Hassas yavaş vites: KAPALI");
      }
      break;
    }
    case "buy": {
      let c = CARS[garageIndex];
      if (save.owned.includes(c.id)) break;
      if (save.coins < c.price) {
        toast(
          `${c.name} için ${c.price - save.coins} kredi daha gerekiyor. Parkurları tamamlayarak kazanabilirsin.`,
        );
        break;
      }
      openModal(
        "buy",
        modHeader("GARAJ  /  SATIN ALMA", c.name) +
          `<p class="mod-desc">${c.price} kredi karşılığında bu aracı açıp seçmek istiyor musun? Kalan bakiye: ${save.coins - c.price} kredi.</p><div class="mod-actions"><button class="secondary" data-action="close">Vazgeç</button><button class="primary" data-action="buyConfirm">${icon("token", 15)}${c.price} kredi · Satın al</button></div>`,
      );
      break;
    }
    case "buyConfirm": {
      let c = CARS[garageIndex];
      if (
        dialog === "buy" &&
        save.coins >= c.price &&
        !save.owned.includes(c.id)
      ) {
        save.coins -= c.price;
        save.owned.push(c.id);
        save.car = c.id;
        checkProgressAchievements();
        persist();
        closeDialog();
        drawPage(false);
        sound.fx("win");
        toast(c.name + " garajına eklendi ve seçildi.");
      }
      break;
    }
    case "edSave": {
      const clean = validateCustomBlueprint(editorDraft);
      if (!clean) break;
      editorDraft = clean;
      const idx = save.customCourses.findIndex((x) => x.id === clean.id);
      if (idx >= 0) save.customCourses[idx] = clean;
      else {
        if (save.customCourses.length >= 15) save.customCourses.shift();
        save.customCourses.push(clean);
      }
      persist();
      sound.fx("gate");
      toast(`"${clean.name}" parkuru kaydedildi.`);
      break;
    }
    case "edTest": {
      const clean = validateCustomBlueprint(editorDraft);
      if (clean) startCourseObj(buildCustomCourse(clean, 900));
      break;
    }
    case "edClear": {
      editorDraft = defaultEditorBlueprint();
      editorDraft.cones = [];
      editorDraft.obstacles = [];
      drawPage(false);
      toast("Editör sahası temizlendi.");
      break;
    }
    case "pause":
      showPause();
      break;
    case "resume":
      resume();
      break;
    case "close":
      if (latestResult && screen === "game" && dialog !== "result") {
        resultModal();
      } else dismiss();
      break;
    case "retry":
      if (drive) {
        const m = drive.course.mode || "park";
        if (m !== "park") {
          activeHubMode = m;
          launchHubMode(m);
        } else if (drive.course.isTestTrack) startTestTrack(testWeather);
        else if (drive.course.isCustom) startCourseObj(drive.course);
        else startLevel(drive.course.i);
      }
      break;
    case "nextLevel":
      if (latestResult?.win && !latestResult.isCustom)
        startLevel(nextCourse(latestResult.i));
      break;
    case "freeplay":
      save.freeplay = !save.freeplay;
      persist();
      drawPage(false);
      toast(
        save.freeplay
          ? `Serbest Test Modu açık: ${courses.length} parkurun tamamı erişilebilir.`
          : "Kariyer kilidi etkinleştirildi.",
      );
      break;
    case "quit":
      go("home");
      break;
    case "leaveConfirm":
      go(requestedPage || "home");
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
      openModal(
        "reset",
        modHeader("YEREL KAYIT", "Kariyer sıfırlansın mı?") +
          `<p class="mod-desc">Bütün yıldızlar, en iyi süreler, krediler ve satın alınan araçlar silinir. Bu işlem geri alınamaz.</p><div class="mod-actions"><button class="secondary" data-action="settingsBack">Vazgeç</button><button class="danger-btn" data-action="doReset">Kaydı sıfırla</button></div>`,
      );
      break;
    case "settingsBack":
      settingsModal(false);
      break;
    case "doReset":
      if (dialog === "reset") {
        const kept = save.settings;
        save = newSave();
        save.settings = kept;
        desiredLevel = 0;
        persist();
        go("home");
        toast("Kariyer kaydı sıfırlandı.");
      }
      break;
  }
}

function init() {
  document.querySelector("#root").innerHTML =
    header() + `<main id="main" class="site"></main>`;
  applyOptions();
  drawPage();
  document.addEventListener("click", (e) => {
    let b = e.target.closest("button");
    if (!b || b.disabled || b.dataset.touch) return;
    sound.unlock();
    if (b.dataset.action !== "mute" && b.dataset.action !== "auditionEngine")
      sound.fx("tap");
    if (b.dataset.nav) {
      navigate(b.dataset.nav);
      return;
    }
    if (b.dataset.action) {
      act(b.dataset.action);
      return;
    }
    if (b.dataset.hubmode) {
      openHubMode(b.dataset.hubmode);
      return;
    }
    if (b.dataset.mweather) {
      hubOptions.weather = b.dataset.mweather;
      drawPage(false);
      return;
    }
    if (b.dataset.mlaps) {
      hubOptions.raceLaps = Number(b.dataset.mlaps);
      drawPage(false);
      return;
    }
    if (b.dataset.rtrack) {
      hubOptions.raceTrackId = b.dataset.rtrack;
      drawPage(false);
      return;
    }
    if (b.dataset.mjob) {
      hubOptions.jobType = b.dataset.mjob;
      drawPage(false);
      return;
    }
    if (b.dataset.qcar) {
      const cid = b.dataset.qcar;
      const carObj = CARS.find((c) => c.id === cid);
      if (carObj && (save.owned.includes(cid) || save.freeplay)) {
        save.car = cid;
        persist();
        closeDialog(false);
        toast(`${carObj.name} seçildi.`);
        if (screen === "game" && drive) {
          act("retry");
        } else {
          drawPage(false);
        }
      }
      return;
    }
    if (b.dataset.cam !== undefined) {
      setCamMode(Number(b.dataset.cam));
      return;
    }
    if (b.dataset.sgear) {
      if (drive) {
        drive.setGear(b.dataset.sgear);
        updateHud(true);
      }
      return;
    }
    if (b.dataset.upgrade) {
      const car = CARS[garageIndex];
      const mod = getMod(car.id);
      const uDef = UPGRADE_DEFS.find((u) => u.key === b.dataset.upgrade);
      if (!uDef) return;
      const lv = mod[uDef.key] || 0;
      if (lv >= uDef.max) return;
      const cost = uDef.prices[lv];
      if (save.coins < cost) {
        toast(`Yükseltme için ${cost - save.coins} kredi daha gerekiyor.`);
        return;
      }
      save.coins -= cost;
      mod[uDef.key] = lv + 1;
      const got = checkProgressAchievements();
      persist();
      drawPage(false);
      sound.fx("gate");
      toast(`${uDef.name} Sv.${lv + 1} kuruldu!${got.length ? " Başarım açıldı!" : ""}`);
      return;
    }
    if (b.dataset.paint) {
      const car = CARS[garageIndex];
      const mod = getMod(car.id);
      const sw = PAINT_SWATCHES.find((x) => x.id === b.dataset.paint);
      if (!sw || mod.paint === sw.hex) return;
      const cost = sw.hex === null ? 0 : sw.price;
      if (save.coins < cost) {
        toast(`Boya için ${cost - save.coins} kredi daha gerekiyor.`);
        return;
      }
      save.coins -= cost;
      mod.paint = sw.hex;
      persist();
      drawPage(false);
      toast(`Boya: ${sw.name}`);
      return;
    }
    if (b.dataset.rim) {
      const car = CARS[garageIndex];
      const mod = getMod(car.id);
      const rm = RIM_STYLES.find((x) => x.id === b.dataset.rim);
      if (!rm || mod.rim === rm.id) return;
      const cost = rm.id === "stock" ? 0 : rm.price;
      if (save.coins < cost) {
        toast(`Jant için ${cost - save.coins} kredi daha gerekiyor.`);
        return;
      }
      save.coins -= cost;
      mod.rim = rm.id;
      persist();
      drawPage(false);
      toast(`Jant: ${rm.name}`);
      return;
    }
    if (b.dataset.claim) {
      const q = save.quests.items.find((x) => x.id === b.dataset.claim);
      if (q && q.progress >= q.target && !q.claimed) {
        q.claimed = true;
        save.coins += q.reward;
        persist();
        sound.fx("win");
        toast(`+${q.reward} günlük görev ödülü alındı!`);
        questsModal();
      }
      return;
    }
    if (b.dataset.etool) {
      editorTool = b.dataset.etool;
      editorInstance?.setTool(editorTool);
      for (const el of $$("[data-etool]")) {
        el.classList.toggle("on-pill", el.dataset.etool === editorTool);
      }
      return;
    }
    if (b.dataset.esize) {
      const sz = Number(b.dataset.esize);
      editorDraft.w = sz;
      editorDraft.d = sz;
      editorDraft = validateCustomBlueprint(editorDraft);
      drawPage(false);
      return;
    }
    if (b.dataset.eweather) {
      editorDraft.weather = b.dataset.eweather;
      editorDraft = validateCustomBlueprint(editorDraft);
      drawPage(false);
      return;
    }
    if (b.dataset.customplay) {
      const bp = save.customCourses.find((x) => x.id === b.dataset.customplay);
      if (bp) startCourseObj(buildCustomCourse(bp, 900));
      return;
    }
    if (b.dataset.customedit) {
      const bp = save.customCourses.find((x) => x.id === b.dataset.customedit);
      if (bp) {
        editorDraft = JSON.parse(JSON.stringify(bp));
        go("editor");
      }
      return;
    }
    if (b.dataset.customdel) {
      save.customCourses = save.customCourses.filter((x) => x.id !== b.dataset.customdel);
      persist();
      drawPage(false);
      toast("Özel parkur silindi.");
      return;
    }
    if (b.dataset.level !== undefined) {
      startLevel(Number(b.dataset.level));
      return;
    }
    if (b.dataset.study !== undefined) {
      screen = "garage";
      garageIndex = Number(b.dataset.study);
      drawPage();
      return;
    }
    if (b.dataset.car !== undefined) {
      sound.stopAudition?.();
      garageIndex = Number(b.dataset.car);
      drawPage(false);
      return;
    }
    if (b.dataset.cat !== undefined) {
      garageCategory = b.dataset.cat;
      if (garageCategory !== "tümü" && CARS[garageIndex]?.category !== garageCategory) {
        const first = CARS.findIndex((c) => c.category === garageCategory);
        if (first >= 0) garageIndex = first;
      }
      drawPage(false);
      return;
    }
    if (b.dataset.lcat !== undefined) {
      levelCategory = b.dataset.lcat;
      drawPage(false);
      return;
    }
    if (b.dataset.switch) {
      let k = b.dataset.switch;
      if (!["sfx", "music", "overview", "simGear", "backupCam", "ghost", "reducedMotion", "lowQuality"].includes(k)) return;
      save.settings[k] = !save.settings[k];
      if (k === "overview") {
        save.settings.cameraMode = save.settings.overview ? 1 : 0;
      }
      b.setAttribute("aria-checked", String(save.settings[k]));
      sound.apply();
      applyOptions();
      persist();
      if (drive && paused && (k === "lowQuality" || k === "reducedMotion"))
        view.render(drive, 0.016, getCamMode());
      if (drive && k === "simGear") {
        drive.simGear = Boolean(save.settings.simGear);
        if (screen === "game") {
          const pausedWas = paused;
          $("#main").innerHTML = gameScreen(drive.course);
          const holder = $("#viewport");
          view.holder = holder;
          holder.append(view.el);
          view.resize();
          updateHud(true);
          if (pausedWas) view.render(drive, 0.016, getCamMode());
        }
      }
      if (drive && paused && k === "overview")
        view.render(drive, 0.2, getCamMode());
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "volume") {
      save.settings.volume = clamp(Number(e.target.value) / 100, 0, 1);
      $("#vol-value").textContent = "%" + e.target.value;
      sound.apply();
      persist();
    } else if (e.target.id === "music-volume") {
      save.settings.musicVolume = clamp(Number(e.target.value) / 100, 0, 1);
      $("#music-value").textContent = "%" + e.target.value;
      sound.apply();
      persist();
    } else if (e.target.id === "ed-name") {
      editorDraft.name = e.target.value;
    }
  });
  $("#overlay").addEventListener("click", (e) => {
    if (e.target === $("#overlay")) {
      if (latestResult && dialog !== "result") {
        resultModal();
      } else dismiss();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (dialog) {
      if (e.code === "KeyR" && !e.repeat && (dialog === "result" || dialog === "pause")) {
        e.preventDefault();
        closeDialog(false);
        act("retry");
        return;
      }
      if (e.key === "Tab") {
        const btn = $$(
          "#modal button:not(:disabled),#modal input:not(:disabled)",
        );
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
        if (latestResult && dialog !== "result") resultModal();
        else dismiss();
      }
      return;
    }
    if (screen === "game" && drive?.status === "run") {
      if (
        (drive.mode === "race" &&
          (["KeyX", "ShiftLeft", "ShiftRight", "KeyN"].includes(e.code) ||
            (!drive.simGear && e.code === "KeyE"))) ||
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "Space",
        ].includes(e.code)
      ) {
        e.preventDefault();
        if (!paused) {
          if (!keySet.has(e.code)) sound.unlock();
          if (drive.mode === "race" && e.code === "KeyX" && !e.repeat) {
            nitroTogglePulse = true;
          }
          keySet.add(e.code);
        }
        return;
      }
      if (e.repeat) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        showPause();
      } else if (e.code === "KeyR") {
        e.preventDefault();
        act("retry");
      } else if (e.code === "KeyC") {
        e.preventDefault();
        toggleCamera(1);
      } else if (e.code === "KeyV") {
        e.preventDefault();
        toggleCamera(-1);
      } else if (/^Digit[1-6]$/.test(e.code)) {
        e.preventDefault();
        setCamMode(Number(e.code.slice(5)) - 1);
      } else if (e.code === "KeyZ") {
        e.preventDefault();
        act("sigL");
      } else if (e.code === "KeyX") {
        e.preventDefault();
        act("sigR");
      } else if (e.code === "KeyB") {
        e.preventDefault();
        act("hazard");
      } else if (e.code === "KeyL") {
        e.preventDefault();
        act("lights");
      } else if (e.code === "KeyH") {
        e.preventDefault();
        act("horn");
      } else if (e.code === "KeyQ" && drive.simGear) {
        e.preventDefault();
        drive.cycleGear(-1);
        updateHud(true);
      } else if (e.code === "KeyE" && drive.simGear) {
        e.preventDefault();
        drive.cycleGear(1);
        updateHud(true);
      } else if (
        e.code === "KeyF" ||
        e.code === "ShiftLeft" ||
        e.code === "ShiftRight"
      ) {
        e.preventDefault();
        act("creep");
      }
    } else if (
      screen === "garage" &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
      !e.target.closest("input,select")
    ) {
      e.preventDefault();
      act(e.key === "ArrowLeft" ? "prevCar" : "nextCar");
    } else if (
      (screen === "home" || screen === "mode") &&
      e.key === "Enter" &&
      !e.repeat &&
      !e.target.closest("button,a,input,select")
    ) {
      e.preventDefault();
      if (screen === "mode") launchHubMode(activeHubMode);
      else startLevel();
    }
  });
  document.addEventListener("keyup", (e) => keySet.delete(e.code));
  document.addEventListener("pointerdown", (e) => {
    let b = e.target.closest("[data-touch]");
    if (b) {
      if (paused || screen !== "game" || dialog) return;
      e.preventDefault();
      sound.unlock();
      b.setPointerCapture(e.pointerId);
      touchMap.set(e.pointerId, b.dataset.touch);
      b.classList.add("down");
      return;
    }
    if (
      e.button === 0 &&
      !paused &&
      screen === "game" &&
      !dialog &&
      drive?.mode === "race" &&
      e.target.closest("#viewport")
    ) {
      sound.unlock();
      mouseNitro = true;
    }
  });
  function release(e) {
    mouseNitro = false;
    if (!touchMap.has(e.pointerId)) return;
    let control = touchMap.get(e.pointerId);
    touchMap.delete(e.pointerId);
    if (![...touchMap.values()].includes(control))
      $(`[data-touch="${control}"]`)?.classList.remove("down");
  }
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("lostpointercapture", release);
  document.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".touchpad,.game-frame")) e.preventDefault();
  });
  window.addEventListener("resize", resizeGame);
  document.addEventListener("fullscreenchange", () => {
    document.body.classList.toggle(
      "immersed",
      Boolean(document.fullscreenElement) || manualImmersive,
    );
    resizeGame();
  });
  function autoPause() {
    clearInput();
    if (screen === "game" && !paused && drive?.status === "run") showPause();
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
}
init();
