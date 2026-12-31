// Driving HUD: corners and top edge only, and each thing only while it matters. Also the one-at-a-time coach.
import { formatTime } from "./course.js";
import { parkingState } from "./assist.js";
import { facingState, FACING_TEXT } from "./facing.js";
import { hasNitro } from "./tuning.js";
import { icon } from "./icons.js";
import { SHIFT_PERFECT, SHIFT_GOOD, launchZone, inLaunchZone } from "./drag.js";
import { S, CAMS, MECH, markSeen, pad } from "./state.js";
import { ib, comma } from "./screens.js";

const $ = (s) => document.querySelector(s);
const html = (el, value) => {
  if (el && el._v !== value) {
    el._v = value;
    el.innerHTML = value;
  }
};
// Unchanged values are not written back: these run every frame.
const attr = (el, name, value) => {
  if (el && el.getAttribute(name) !== String(value)) el.setAttribute(name, value);
};
const cls = (el, value) => {
  if (el.className !== value) el.className = value;
};
const show = (el, on) => {
  if (el && el.hidden === Boolean(on)) el.hidden = !on;
};

const pedal = (ctl, ic, label, cls, key) =>
  `<button class="pedal ${cls}" data-touch="${ctl}" aria-label="${label}">${icon(ic, 40)}</button>`;

export function hudMarkup(c, car, relay = false) {
  const mode = c.mode || "park",
    isRace = mode === "race",
    isDrag = mode === "drag",
    veteran = relay || S.save.parks > 0 || mode !== "park" || c.isCustom;
  const tool = (action, ic, label, key, attrs = "") =>
    `<button class="tool" data-action="${action}" aria-label="${label}" title="${label}" ${attrs}>${icon(ic, 30)}<kbd>${key}</kbd></button>`;
  const drawer = [
    car.lights ? tool("lights", "bulb", "Far", "L", 'id="btn-lights"') : "",
    tool("horn", "horn", "Korna", "H"),
    tool("sigL", "sigL", "Sol sinyal", "Z", 'id="btn-sig-l"'),
    tool("hazard", "hazard", "Dörtlü", "B", 'id="btn-hazard"'),
    isRace ? "" : tool("sigR", "sigR", "Sağ sinyal", "X", 'id="btn-sig-r"'),
    tool("fullscreen", "full", "Tam ekran", ""),
  ].join("");
  return `<section class="screen game" id="gameframe" aria-label="${c.name}">
  <div class="viewport" id="viewport"></div>
  <div class="rush" id="rush" hidden aria-hidden="true"></div>
  <div class="hud">
    <div class="hud-tl"><div class="row">${ib("pause", "Duraklat (Esc)", 'data-action="pause"')}${ib("retry", "Yeniden başlat (R)", 'data-action="retry"', "retry")}</div>
      ${isRace ? `<canvas id="race-minimap" width="160" height="114" aria-label="Pist haritası"></canvas>` : ""}</div>
    <div class="hud-tc"><div class="status"><span class="hearts" id="health" role="meter" aria-label="Araç sağlamlığı" aria-valuemin="0" hidden></span><span class="badge" id="timer-badge" hidden>${icon("clock", 24)}<b id="timer"></b></span><span id="objective" class="badges"></span></div>
      <div class="nose" id="nose" hidden role="status"></div>
      <div class="assist" id="assist" hidden role="status"></div></div>
    <div class="hud-tr"><div class="row">${veteran ? `<button class="ib" data-action="camera" aria-label="Kamera (C)" title="Kamera">${icon("camera", 30)}</button>` : ""}${veteran ? `<button class="ib" data-action="drawer" id="btn-drawer" aria-expanded="false" aria-label="Araç düğmeleri" title="Araç düğmeleri">${icon("more", 30)}</button>` : ""}</div>
      <canvas id="backup-cam" width="192" height="108" aria-label="Geri görüş kamerası" hidden></canvas></div>
    <div class="drawer" id="drawer" hidden><div class="tools">${drawer}</div><div class="cams" role="group" aria-label="Kamera açıları">${CAMS.map((name, i) => `<button class="chip" data-cam="${i}" aria-pressed="false">${name}</button>`).join("")}</div></div>
    <div class="countdown" id="countdown-banner" hidden></div>
    ${isDrag ? `<div class="tach" id="tach" role="meter" aria-label="Devir göstergesi"><b id="tach-gear">1</b><div class="dial"><i id="tach-good"></i><i id="tach-zone"></i><i id="tach-needle"></i></div><span id="tach-msg"></span></div>` : ""}
    <div class="intro" id="intro" hidden></div>
    <div class="hud-bl">
      <div class="meters"><span class="speedo" id="speed-box" hidden><b id="speed">0</b><small>km/sa</small></span><span class="gear" id="gear" hidden></span></div>
      <div class="pads steer" ${isDrag ? "hidden" : ""}>${pedal("left", "left", "Sola dön", "wheel-btn")}${pedal("right", "right", "Sağa dön", "wheel-btn")}</div></div>
    <div class="hud-br">
      <div class="sensor" id="sensor-hud" hidden aria-label="Park sensörü"><i data-sdir="front"></i><i data-sdir="rear"></i><i data-sdir="left"></i><i data-sdir="right"></i>${icon("car", 34)}<b id="sensor-dist"></b></div>
      ${S.save.settings.simGear ? `<div class="shifter" role="group" aria-label="Manuel vites">${["P", "R", "N", "D"].map((g) => `<button data-sgear="${g}">${g}</button>`).join("")}</div>` : ""}
      ${isRace && hasNitro(car) ? `<div class="nitro" id="nitro-hud" role="meter" aria-label="Nitro">${icon("nitro", 26)}<i><b id="nitro-fill"></b></i><kbd>Shift</kbd></div>` : ""}
      <div class="pads drive ${isDrag ? "drag" : ""}">
        <div class="pad-col">${car.creepGear ? `<button class="pedal small" data-action="creep" id="creep-btn" aria-label="Yavaş vites">${icon("snail", 34)}</button>` : ""}${isDrag ? pedal("brake", "up", "Vites yükselt", "shift") : pedal("brake", "brake", "El freni", "small")}${pedal("down", "down", "Fren ve geri vites", "stop")}</div>
        <div class="pad-col">${(isRace && hasNitro(car)) || (isDrag && c.drag.race.nitro) ? pedal("nitro", "nitro", "Nitro", "small boost") : ""}${pedal("up", "up", "Gaz", "gas")}</div>
      </div></div>
    <div class="coach" id="coach" hidden></div>
    <p class="sr" id="prompt" aria-live="polite"></p>
  </div></section>`;
}

/** Areas the controls cover, so the camera can keep car and target clear of them. */
export function hudInsets() {
  const frame = $("#gameframe");
  if (!frame) return null;
  const W = frame.clientWidth,
    H = frame.clientHeight,
    a = $(".hud-bl .pads")?.getBoundingClientRect(),
    b = $(".hud-br .pads")?.getBoundingClientRect(),
    touch = a && a.width > 0;
  // The online race board (absent offline): a column on wide screens, a strip on tall ones.
  const board = $("#relay-board ol")?.getBoundingClientRect(),
    column = board && W > H * 1.15 ? board.right + 8 : 0,
    strip = board && !column ? board.bottom + 4 : 0;
  if (board) frame.style.setProperty("--relay-h", `${Math.round(board.height)}px`);
  if (!touch) return { l: Math.max(24, column), r: 24, t: Math.max(80, strip), b: 50 };
  const notch = parseFloat(getComputedStyle(frame).getPropertyValue("--sat")) || 0;
  if (W > H * 1.15) return { l: Math.max(a.right, column), r: W - b.left, t: 56 + notch, b: 14 };
  return { l: 10, r: 10, t: Math.max(118 + notch, strip + 44), b: H - Math.min(a.top, b.top) + 6 };
}

let lastHp = null,
  hpUntil = 0;
export function resetHud() {
  lastHp = null;
  hpUntil = 0;
  coach.key = "";
  coach.age = 0;
  coach.clock = 0;
}

const badge = (ic, text = "", cls = "", frac = null, label = "") =>
  `<span class="badge ${cls}" title="${label}" aria-label="${label}${String(text).startsWith("<") ? "" : " " + text}">${icon(ic, 28)}${text !== "" ? `<b>${text}</b>` : ""}${frac !== null ? `<i class="bar"><b style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"></b></i>` : ""}</span>`;
const count = (ic, a, b, label) => badge(ic, `${a}/${b}`, "", null, label);

/** The single current task, as an icon and a number. */
function task(d) {
  const c = d.course;
  if (d.race) return badge("trophy", `${d.race.rank}/${d.race.totalRacers}`, "big", null, "Sıra") + count("race", d.race.lap, d.race.totalLaps, "Tur");
  if (d.drag) {
    const total = Math.abs(c.drag?.finishZ ?? d.drag.finishZ) || 240,
      rem = Math.max(0, Math.round(d.z - d.drag.finishZ));
    return badge("race", `${rem} m`, "", 1 - rem / total, "Bitişe");
  }
  const left = (list, key, ic, label) => {
    const n = list.filter((x) => x[key]).length;
    return n < list.length ? count(ic, n, list.length, label) : "";
  };
  return (
    (d.valetPoints.length && left(d.valetPoints, "done", "valet", "Vale noktası")) ||
    (d.balloons && d.balloons.collected < d.balloons.target && count("balloon", d.balloons.collected, d.balloons.target, "Balon")) ||
    (d.cargo && !d.cargo.loaded && badge("melon", "", "task pulse", null, "Karpuzları yükle")) ||
    (c.washZone && !d.washed && badge("wash", "", "task pulse", null, "Oto yıkamadan geç")) ||
    (c.chargeZone && !d.chargeDone && badge("charge", "", "task", d.chargeProgress, "Şarj noktasında bekle")) ||
    (d.photoZones.length && left(d.photoZones, "done", "camera", "Fotoğraf noktası")) ||
    (d.barrels.length && left(d.barrels, "collected", "barrel", "Varil")) ||
    (d.coinPickups.length && left(d.coinPickups, "collected", "coin", "Jeton")) ||
    (d.gates.length && d.gates.some((g) => !(g.active || g.open > 0.7)) && count("gate", d.gates.filter((g) => g.active || g.open > 0.7).length, d.gates.length, "Açık kapı")) ||
    ""
  );
}
function meters(d) {
  let out = "";
  if (d.fuelMax !== null && d.fuelMax !== undefined) out += badge("fuel", "", d.fuel / d.fuelMax < 0.25 ? "warn" : "", d.fuel / d.fuelMax, "Yakıt");
  if (d.vipSmooth) out += badge("cup", "", d.vipComfort < 35 ? "warn" : "", d.vipComfort / 100, "Konfor");
  if (d.cargo?.loaded) out += count("melon", d.cargo.kept, d.cargo.count, "Karpuz");
  if (d.noBrakes) out += badge("disc", "✕", "warn", null, "Fren yok");
  if (d.trailer?.jackknife) out += badge("trailer", "!", "warn pulse", null, "Römork sıkıştı, ileri git");
  return out;
}

export function updateHud(d) {
  const h = $("#health");
  if (!h) return;
  const max = d.maxHealth || 5,
    now = performance.now();
  if (lastHp !== null && d.health < lastHp) hpUntil = now + 2600;
  if (lastHp !== d.health) {
    lastHp = d.health;
    html(h, Array.from({ length: max }, (_, i) => icon(i < d.health ? "heart" : "heartOff", 24, i < d.health ? "" : "gone")).join(""));
    h.setAttribute("aria-valuemax", max);
    h.setAttribute("aria-valuenow", d.health);
  }
  show(h, d.health < max || d.oneHit);
  h.classList.toggle("hurt", now < hpUntil);

  const driving = d.mode !== "park";
  const kmh = Math.round(Math.abs(d.v) * 3.6);
  show($("#speed-box"), driving);
  if (driving) html($("#speed"), String(kmh));

  const gear = d.simGear ? d.gearSelect : d.creepMode ? "yavaş" : d.v < -0.12 ? "R" : "";
  const gearEl = $("#gear");
  show(gearEl, gear);
  if (gear) html(gearEl, gear === "yavaş" ? icon("snail", 30) : (d.driftIntensity || 0) >= 0.34 ? icon("tire", 30) : gear);
  else if ((d.driftIntensity || 0) >= 0.34) {
    show(gearEl, true);
    html(gearEl, icon("tire", 30));
  }
  for (const b of document.querySelectorAll("[data-sgear]")) b.classList.toggle("on", b.dataset.sgear === d.gearSelect);
  $("#creep-btn")?.classList.toggle("on", Boolean(d.creepMode));
  attr($("#creep-btn"), "aria-pressed", Boolean(d.creepMode));
  $("#btn-sig-l")?.classList.toggle("on", d.turnSignal > 0);
  $("#btn-sig-r")?.classList.toggle("on", d.turnSignal < 0);
  $("#btn-hazard")?.classList.toggle("on", Boolean(d.hazard));
  $("#btn-lights")?.classList.toggle("on", Boolean(d.highBeam && d.car.lights > 0));
  $("#gameframe").classList.toggle("nitro-on", Boolean(d.nitroActive));
  if (d.race && $("#nitro-fill")) {
    $("#nitro-fill").style.width = `${Math.round((d.nitro || 0) * 100)}%`;
    $("#nitro-hud").classList.toggle("firing", Boolean(d.nitroActive));
    $('[data-touch="nitro"]')?.classList.toggle("empty", (d.nitro || 0) < 0.05);
  }

  const timed = Boolean(d.timeLimit),
    secs = timed ? Math.max(0, d.timeRemain ?? d.timeLimit) : d.time;
  const tb = $("#timer-badge");
  show(tb, timed || d.race || d.drag);
  if (timed || d.race || d.drag) {
    html($("#timer"), formatTime(secs));
    tb.classList.toggle("warn", timed && secs < 6);
  }
  html($("#objective"), task(d) + meters(d));

  const cd = $("#countdown-banner");
  const word = d.countdown > 0 ? String(Math.ceil(d.countdown)) : d.countdownGoTimer > 0 ? "GİT!" : "";
  show(cd, word);
  if (word) html(cd, `<b class="${word === "GİT!" ? "go" : ""}">${word}</b>`);

  updateSensor(d);
  updateAssist(d);
  updateNose(d);
  updateTach(d);
  html($("#prompt"), d.status === "run" ? d.prompt : "");
}

function updateSensor(d) {
  const el = $("#sensor-hud");
  const mode = d.car.sensors;
  if (!d.sensorData || !mode || mode === "none") return show(el, false);
  const active = { front: mode === "front_rear" || mode === "360", rear: true, left: mode === "360", right: mode === "360" };
  let nearest = 99;
  for (const dir in active) {
    const dist = active[dir] ? d.sensorData[dir] : null;
    if (dist !== null && dist !== undefined && dist < nearest) nearest = dist;
    cls(el.querySelector(`[data-sdir="${dir}"]`), dist == null ? "" : dist < 0.95 ? "l3" : dist < 2.2 ? "l2" : "");
  }
  show(el, nearest < 2.2);
  html($("#sensor-dist"), `${comma(Math.min(nearest, 9))} m`);
}

function updateNose(d) {
  const el = $("#nose"),
    f = d.mode === "park" && d.status === "run" ? facingState(d) : null;
  show(el, Boolean(f));
  if (!f) return;
  const cls = `nose ${f.state}`;
  if (el.className !== cls) el.className = cls;
  // Target arrow points up; the little car shows how far the real nose is turned away from it.
  const turn = Math.round(-f.deg / 5) * 5;
  html(el, `<svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><g transform="rotate(${turn} 18 18)"><rect x="11" y="7" width="14" height="24" rx="5" class="body"/><path d="M18 3l7 9H11z" class="front"/></g></svg><b>${FACING_TEXT[f.state]}</b>`);
}

let holdStep = 0;
function updateAssist(d) {
  const el = $("#assist");
  const on = d.mode === "park" && d.near && d.status === "run";
  show(el, on);
  const step = on ? Math.floor(d.park * 3.999) : 0;
  if (step > holdStep) updateAssist.tick?.(step / 4);
  holdStep = step;
  if (!on) return;
  const s = parkingState(d);
  const check = (ok, inner, label) => `<span class="check ${ok ? "ok" : ""}" aria-label="${label}: ${ok ? "tamam" : "değil"}">${inner}${ok ? icon("check", 18, "tick") : ""}</span>`;
  const corners = `<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><rect x="8" y="5" width="20" height="26" rx="3" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/>${[[8, 5], [28, 5], [8, 31], [28, 31]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.5" class="${i < s.inside ? "in" : ""}"/>`).join("")}</svg>`;
  const angle = `<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><path d="M18 4v28" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/><rect x="12" y="7" width="12" height="22" rx="4" class="mini-car" transform="rotate(${Math.round(s.angle)} 18 18)"/></svg>`;
  const third = s.needReverse ? icon("reverse", 34) : !s.objectives ? icon("records", 34) : icon("brake", 34);
  html(el, check(s.inside === 4, corners, `Köşeler ${s.inside}/4`) + check(s.angleOk, angle, "Açı") + check(s.speedOk && !s.needReverse && s.objectives, third, s.needReverse ? "Geri viteste gir" : "Dur"));
  el.style.setProperty("--p", d.park);
}
export const onHoldTick = (fn) => (updateAssist.tick = fn);

const SHIFT_WORDS = { perfect: "MÜKEMMEL VİTES!", good: "İYİ VİTES", early: "ERKEN!" };
const LAUNCH_WORDS = { perfect: "MÜKEMMEL KALKIŞ!", spin: "PATİNAJ!", bog: "BOĞULDU" };

/** Called every frame: the needle must show the very value the launch and shift are judged on. */
export function updateTach(d) {
  const needle = $("#tach-needle");
  if (!needle || !d.drag) return;
  const me = d.drag.me,
    race = d.drag.race,
    staging = d.countdown > 0,
    [lo, hi] = staging ? launchZone(race) : SHIFT_PERFECT,
    ok = staging ? inLaunchZone(me.rev, race) : me.rpm >= lo && me.rpm <= hi;
  const style = (el, key, value) => {
    if (el.style[key] !== value) el.style[key] = value;
  };
  const zone = $("#tach-zone"),
    good = $("#tach-good");
  style(zone, "left", `${lo * 100}%`);
  style(zone, "width", `${(hi - lo) * 100}%`);
  style(good, "left", `${SHIFT_GOOD * 100}%`);
  style(good, "width", staging ? "0px" : `${(1 - SHIFT_GOOD) * 100}%`);
  style(needle, "left", `${Math.max(0, Math.min(1, me.rpm)) * 100}%`);
  html($("#tach-gear"), String(me.gear + 1));
  const tach = $("#tach");
  tach.classList.toggle("go", ok);
  tach.classList.toggle("staging", staging);
  tach.classList.toggle("over", staging && me.rev > hi);
  const touch = document.documentElement.classList.contains("is-touch");
  const word = staging
    ? ok
      ? "YEŞİLDE! Bas-bırak ile burada tut"
      : me.rev > hi
        ? "FAZLA: bırak"
        : touch
          ? "Gaz pedalını basılı tut"
          : "Boşluk veya W tuşunu basılı tut"
    : SHIFT_WORDS[me.lastShift] || LAUNCH_WORDS[me.launch] || "";
  html($("#tach-msg"), word);
  attr(tach, "aria-valuenow", Math.round(me.rpm * 100));
}

// ---- Coach: one idea at a time, shown by demonstration, never repeated once learnt. ----
const coach = { key: "", age: 0, clock: 0 };
const LESSONS = [
  // key, when, learnt, touch target, keys, icon
  ["gas", (d) => d.mode === "park", (d) => Math.abs(d.v) > 1.2, '[data-touch="up"]', ["W", "↑"], "up"],
  ["steer", (d) => d.mode === "park" && Math.abs(d.v) > 0.5, (d, k) => (k.left || k.right) && Math.abs(d.v) > 0.3, '[data-touch="right"]', ["A", "D"], "wheel"],
  ["stop", (d) => d.mode === "park" && d.near, (d) => d.park > 0.45, '[data-touch="down"]', ["S", "↓"], "park"],
  ["reverse", (d) => d.course.reverse && d.mode === "park", (d) => d.v < -0.8, '[data-touch="down"]', ["S", "↓"], "reverse"],
  ["gears", (d) => d.simGear && d.gearSelect === "P", (d) => d.gearSelect !== "P", ".shifter", ["Q", "E"], "gears"],
  ["nitro", (d) => d.hasNitro && !d.countdown && d.nitro > 0.25, (d) => d.nitroActive, '[data-touch="nitro"]', ["Shift"], "nitro"],
  ["drift", (d) => d.race && Math.abs(d.v) > 9, (d) => d.driftIntensity > 0.4, '[data-touch="brake"]', ["Boşluk"], "tire"],
  ["race-brake", (d) => d.race && Math.abs(d.v) > 17 && d.course.race.compiled.sampleAtS(d.course.race.compiled.queryXZ(d.x, d.z, d.splineIdx).s + 38).curvature > 0.025, (d, k) => k.down, '[data-touch="down"]', ["S", "↓"], "brake"],
  ["drag-rev", (d) => d.drag && d.countdown > 0, null, '[data-touch="up"]', ["Boşluk", "W"], "accel"],
  ["drag-shift", (d) => d.drag && !d.countdown && d.drag.me.gear < 4 && d.drag.me.rpm >= 0.86, (d) => d.drag.me.gear > 0, '[data-touch="brake"]', ["Boşluk"], "up"],
  ["drag-nitro", (d) => d.drag && d.drag.me.nitro > 0 && d.drag.me.gear >= 2, (d) => d.drag.me.nitroT > 0, '[data-touch="nitro"]', ["N"], "nitro"],
  ["lights", (d) => d.car.lights && /night/.test(d.course.weather || ""), null, "#btn-drawer", ["L"], "bulb"],
  ["creep", (d) => d.car.creepGear && d.near, (d) => d.creepMode, "#creep-btn", ["F"], "snail"],
  ["retry", (d) => d.health < (d.maxHealth || 5) && !d.park, null, ".ib.retry", ["R"], "retry"],
  ["camera", (d) => d.mode === "park" && S.save.parks >= 3 && d.time > 2, null, '[data-action="camera"]', ["C"], "camera"],
];

export function coachTick(d, dt, keys) {
  const el = $("#coach");
  if (!el) return;
  coach.clock += dt;
  // Experienced players already know how to drive.
  if (S.save.parks >= 3) ["gas", "steer", "stop"].forEach(markSeen);
  let lesson = LESSONS.find(([k]) => k === coach.key);
  if (lesson) {
    const [key, when, learnt] = lesson;
    coach.age += dt;
    if ((learnt && learnt(d, keys)) || coach.age > (learnt ? 14 : 4.5)) {
      markSeen(key);
      lesson = null;
    } else if (!when(d) && coach.age > 1.5) lesson = null;
  }
  if (!lesson) {
    coach.key = "";
    lesson = d.status === "run" && coach.clock > 0.6 && LESSONS.find(([k, when]) => !S.seen[k] && when(d));
    if (!lesson) return show(el, false);
    coach.age = 0;
    coach.key = lesson[0];
  }
  const [, , , target, keyNames, ic] = lesson;
  const touch = document.documentElement.classList.contains("is-touch");
  const node = $(target);
  const box = node?.getBoundingClientRect();
  const onTarget = box && box.width > 0 && (touch || !/data-touch|shifter|creep/.test(target));
  show(el, true);
  if (onTarget) {
    const up = box.top > innerHeight / 2;
    cls(el, `coach point ${up ? "" : "below"}`);
    el.style.left = `${Math.max(40, Math.min(innerWidth - 40, box.left + box.width / 2))}px`;
    el.style.top = `${up ? box.top + box.height / 2 : box.bottom}px`;
    html(el, `<span class="hand">${icon("hand", 58)}</span><span class="what">${icon(ic, 34)}${touch ? "" : keyNames.map((k) => `<kbd>${k}</kbd>`).join("")}</span>`);
  } else {
    cls(el, "coach keys");
    el.style.left = el.style.top = "";
    html(el, `<span class="what">${icon(ic, 40)}${keyNames.map((k) => `<kbd class="press">${k}</kbd>`).join("")}</span>`);
  }
}

/** A mechanic met for the first time gets a short picture card. */
export function showIntro(c) {
  const el = $("#intro");
  if (!el || (c.mode || "park") !== "park" || c.isCustom) return;
  // The first time direction matters, say so in words and keep it up long enough to read.
  if (c.goal.oneWay && !S.seen["nose-direction"]) {
    markSeen("nose-direction");
    el.hidden = false;
    el.className = "intro nose-intro";
    el.innerHTML = `<b>Burun yönü önemli!</b><p>Aracın önü (yeşil ok) hayalet araçtaki gibi bakmalı. Sarı ok yönü gösterir; arkadaki kırmızı çizgi aracın kuyruğudur.</p>`;
    setTimeout(() => el.remove(), 8000);
    return;
  }
  if (c.mech === "classic") return;
  const key = `mech-${c.mech}`;
  if (S.seen[key]) return;
  markSeen(key);
  const [ic, name] = MECH[c.mech] || MECH.special;
  el.hidden = false;
  el.innerHTML = `${icon(ic, 96)}<b>${name}</b>`;
  setTimeout(() => el.remove(), 2400);
}

export function drawMinimap(d) {
  const cvs = $("#race-minimap"),
    loop = d?.course?.race?.loop;
  if (!cvs || !loop?.length) return;
  const ctx = cvs.getContext("2d"),
    w = cvs.width,
    h = cvs.height;
  if (cvs._id !== d.course.trackId) {
    const xs = loop.map((p) => p.x),
      zs = loop.map((p) => p.z),
      minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minZ = Math.min(...zs),
      maxZ = Math.max(...zs),
      k = Math.min((w - 22) / Math.max(20, maxX - minX), (h - 20) / Math.max(20, maxZ - minZ));
    const ox = w / 2 - ((minX + maxX) / 2) * k, oy = h / 2 - ((minZ + maxZ) / 2) * k;
    cvs._map = { ox, oy, k };
    cvs._id = d.course.trackId;
    // The track outline never changes: draw it once and copy it each frame.
    const track = (cvs._track = document.createElement("canvas"));
    track.width = w;
    track.height = h;
    const t = track.getContext("2d");
    t.beginPath();
    loop.forEach((p, i) => t[i ? "lineTo" : "moveTo"](ox + p.x * k, oy + p.z * k));
    t.closePath();
    t.lineJoin = "round";
    t.strokeStyle = "#2a1d35";
    t.lineWidth = 11;
    t.stroke();
    t.strokeStyle = "#fff1d0";
    t.lineWidth = 5;
    t.stroke();
  }
  const { ox, oy, k } = cvs._map;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(cvs._track, 0, 0);
  ctx.lineJoin = "round";
  const dot = (x, z, r, color) => {
    ctx.beginPath();
    ctx.arc(ox + x * k, oy + z * k, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#2a1d35";
    ctx.stroke();
  };
  const cp = d.race?.checkpoints?.[d.race.cpIndex];
  if (cp) dot(cp.x, cp.z, 5, cp.isFinish ? "#f7bd2c" : "#5aa9e6");
  for (const t of d.traffic || []) if (t.isRacer) dot(t.x, t.z, 4.5, t.color || "#e4553f");
  dot(d.x, d.z, 6.5, "#b9e63a");
}
