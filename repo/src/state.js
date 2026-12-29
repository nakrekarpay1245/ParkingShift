// Shared game/UI state. The career save format is unchanged; UI-only memory lives in its own key.
import { CARS, courses, clamp, newSave, validateSave, unlocked, isUnlocked } from "./course.js";
import { defaultCarMod, effectiveCar } from "./tuning.js";
import { defaultEditorBlueprint } from "./editor.js";
import { RACE_TRACKS, DRAG_RACES } from "./modes.js";

export const KEY = "parkshift.career.v1";
const UI_KEY = "parkshift.ui.v1";

export const S = {
  save: null,
  saved: true,
  screen: "home",
  drive: null,
  view: null,
  dialog: "",
  result: null,
  garageIndex: 0,
  garageCategory: "tümü",
  garageTab: "stats",
  levelCategory: "mahalle",
  desiredLevel: 0,
  editorDraft: defaultEditorBlueprint(),
  editorTool: "cone",
  testWeather: "clear",
  hubMode: "race",
  hub: { raceTrackId: RACE_TRACKS[0].id, dragId: DRAG_RACES[0].id },
  seen: {},
};

const prefersStill = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
try {
  const raw = localStorage.getItem(KEY);
  S.save = validateSave(raw ? JSON.parse(raw) : null);
  if (prefersStill && !raw?.includes('"reducedMotion"')) S.save.settings.reducedMotion = true;
  localStorage.setItem(KEY, JSON.stringify(S.save));
} catch {
  S.save = newSave();
  S.saved = false;
}
try {
  S.seen = JSON.parse(localStorage.getItem(UI_KEY)) || {};
} catch {
  S.seen = {};
}
S.desiredLevel = S.save.selected;

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S.save));
    S.saved = true;
  } catch {
    // Storage full: ghosts are expendable, career progress is not.
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...S.save, ghosts: {} }));
      S.saved = true;
    } catch {
      S.saved = false;
    }
  }
}
export function markSeen(key) {
  if (S.seen[key]) return;
  S.seen[key] = 1;
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(S.seen));
  } catch {
    /* hints simply show again next time */
  }
}

export const pad = (n) => String(n).padStart(2, "0");
export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
export const num = (n) => n.toLocaleString("tr-TR");

export const activeCar = () => CARS.find((c) => c.id === S.save.car) || CARS[0];
export const getMod = (id) => (S.save.mods[id] ||= defaultCarMod());
export const tunedCar = (car = activeCar()) => effectiveCar(car, getMod(car.id));
export const selectedCourse = () => {
  const i = clamp(S.desiredLevel, 0, courses.length - 1);
  return courses[isUnlocked(S.save, i) ? i : unlocked(S.save)];
};

export const MECH = {
  classic: ["park", "Klasik"],
  garage: ["garage", "Garaj"],
  constraint: ["fuel", "Kısıtlı"],
  blitz: ["clock", "Süreli"],
  arcade: ["bolt", "Turbo"],
  gate: ["gate", "Kapı"],
  elevator: ["elevator", "Asansör"],
  traffic: ["traffic", "Trafik"],
  ramp: ["ramp", "Rampa"],
  cargo: ["melon", "Karpuz"],
  balloon: ["balloon", "Balon"],
  weather: ["rain", "Hava"],
  trailer: ["trailer", "Römork"],
  valet: ["valet", "Vale"],
  special: ["star", "Özel"],
  combo: ["combo", "Karma"],
  custom: ["editor", "Benim"],
};
export const WEATHER = {
  clear: ["sun", "Açık"],
  night: ["moon", "Gece"],
  rain: ["rain", "Yağmur"],
  fog: ["fog", "Sisli"],
  night_rain: ["storm", "Gece fırtınası"],
};
export const WEATHER_ORDER = ["clear", "night", "rain", "fog", "night_rain"];
export const CAMS = ["Takip", "Geniş", "Arka", "Kaput", "Tepe", "Çapraz"];

/** Tutorials can always be seen again. */
export function forgetSeen(prefix = "") {
  for (const k of Object.keys(S.seen)) if (k.startsWith(prefix)) delete S.seen[k];
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(S.seen));
  } catch {
    /* nothing to persist */
  }
}
