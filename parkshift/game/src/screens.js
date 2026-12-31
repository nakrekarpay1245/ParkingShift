// Full-screen menus. Markup only; app.js owns behaviour.
import { CARS, courses, isUnlocked, starCount, completion, ORDER, formatTime } from "./course.js";
import { PAINT_SWATCHES, RIM_STYLES, UPGRADE_DEFS, hasNitro } from "./tuning.js";
import { buildCustomCourse } from "./editor.js";
import { SIM_MODES, RACE_TRACKS, DRAG_RACES, raceLock, dragLock } from "./modes.js";
import { CHAPTERS } from "./levels.js";
import { icon, logo } from "./icons.js";
import { S, MECH, WEATHER, WEATHER_ORDER, num, esc, activeCar, tunedCar, getMod, selectedCourse } from "./state.js";

const INK = "#2a1d35";

export const ib = (ic, label, attrs, cls = "") =>
  `<button class="ib ${cls}" ${attrs} aria-label="${label}" title="${label}">${icon(ic, 30)}</button>`;
/** Shown wherever a car is picked, so nobody is surprised at the start line. */
export const nitroTag = (car) =>
  `<span class="ntag ${hasNitro(car) ? "" : "no"}">${icon("nitro", 14)}${hasNitro(car) ? "Nitro" : "Nitro yok"}</span>`;
export const stars = (n, size = 16) =>
  `<span class="stars" role="img" aria-label="${n} yıldız">${[1, 2, 3].map((i) => icon("star", size, i <= n ? "on" : "off")).join("")}</span>`;
export const dots = (n, max = 3) =>
  `<span class="dots" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
const wallet = () =>
  `<button class="pill wallet" data-action="records" aria-label="${num(S.save.coins)} kredi, ${starCount(S.save)} yıldız. Sürücü karnesi">${icon("coin", 28)}<b id="wallet">${num(S.save.coins)}</b>${starCount(S.save) ? `${icon("star", 26)}<b>${starCount(S.save)}</b>` : ""}</button>`;
const topbar = (back, title, extra = "") =>
  `<header class="top">${ib("left", "Geri", back, "back")}<h1>${title}</h1><div class="top-end">${extra}${wallet()}</div></header>`;

/** A little Turkish seaside town, drawn to sit behind the 3D car. */
function backdrop() {
  const colors = ["#ee7b30", "#fff1d0", "#2f9e98", "#f7bd2c", "#d9463e", "#8a5a9a", "#fff1d0"];
  let houses = "";
  let x = -10;
  for (let i = 0; x < 1610; i++) {
    const w = 78 + ((i * 37) % 46),
      h = 74 + ((i * 53) % 78),
      y = 430 - h;
    houses += `<path d="M${x} 440V${y}H${x + w}V440z" fill="${colors[i % colors.length]}"/><path d="M${x - 6} ${y}L${x + w / 2} ${y - 34}L${x + w + 6} ${y}z" fill="${i % 3 ? "#c8503f" : "#6b3f78"}"/>`;
    for (let wx = x + 14; wx < x + w - 24; wx += 30)
      for (let wy = y + 16; wy < 395; wy += 36) houses += `<rect x="${wx}" y="${wy}" width="16" height="20" rx="7" fill="#35587e"/>`;
    x += w + (i % 4 === 3 ? 90 : 4);
  }
  const cloud = (cx, cy, s, d) =>
    `<g class="cloud" style="animation-delay:-${d}s"><path transform="translate(${cx} ${cy}) scale(${s})" d="M0 40a26 26 0 0 1 30-26 34 34 0 0 1 62 2 24 24 0 0 1 22 24z" fill="#fffaf0"/></g>`;
  return `<svg class="backdrop" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round"><circle cx="1010" cy="120" r="52" fill="#ffd968"/>${cloud(330, 90, 1.3, 3)}${cloud(1140, 190, 0.9, 40)}${cloud(720, 40, 0.7, 70)}<path d="M0 330q200-90 420-20t420-10 420 0 340 10V460H0z" fill="#8cc28a"/>${houses}<path d="M0 440H1600V520H0z" fill="#3fa7bf"/><path d="M60 468h70m220 24h90m300-20h60m260 26h90m230-30h70" stroke="#a9e4ea" fill="none"/><path d="M0 515H1600V700H0z" fill="#e9b98a"/></g><g stroke="#c9946a" stroke-width="4" fill="none"><path d="M0 560H1600M0 620H1600M0 690H1600M150 515l-60 185M450 515l-30 185M760 515v185M1080 515l30 185M1390 515l60 185"/></g></svg>`;
}

export function home() {
  const c = selectedCourse(),
    { save } = S,
    rookie = !save.parks && save.owned.length === 1 && !save.coins,
    unclaimed = save.quests.items.filter((q) => q.progress >= q.target && !q.claimed).length;
  return `<section class="screen home" aria-label="Ana menü">${backdrop()}<div class="stage" id="preview-stage" role="img" aria-label="${tunedCar().name}"></div>
  <header class="top">${ib("gear", "Ayarlar", 'data-action="settings"')}<button class="btn small online-btn" data-nav="online">${icon("online", 28)}Online</button><div class="top-end">${
    rookie ? "" : `<button class="ib" data-action="quests" aria-label="Görevler ve başarımlar${unclaimed ? `, ${unclaimed} ödül hazır` : ""}" title="Görevler">${icon("trophy", 32)}${unclaimed ? `<em class="bubble">${unclaimed}</em>` : ""}</button>${wallet()}`
  }</div></header>
  <div class="brand">${logo}</div>
  ${S.saved ? "" : `<p class="nosave" role="status">${icon("save", 24)}Kayıt yapılamıyor</p>`}
  <nav class="dock">
    ${rookie ? "" : `<button class="tile" data-nav="garage">${icon("garage", 46)}<span>Garaj</span></button>`}
    <button class="play" data-action="start" aria-label="Oyna: parkur ${c.num}, ${c.name}">${icon("play", 46)}<b>${c.num}</b></button>
    <button class="tile" data-nav="modes">${icon("race", 46)}<span>Modlar</span></button>
    ${rookie ? "" : `<button class="tile small" data-nav="levels">${icon("pin", 46)}<span>Parkurlar</span></button>`}
  </nav></section>`;
}

const MODE_ART = { park: ["park", "Park"], race: ["race", "Yarış"], drag: ["drag", "Drag"] };
function modeStat(id) {
  const list = id === "park" ? S.save.records : Object.values(S.save[id] || {});
  const total = { park: courses.length, race: RACE_TRACKS.length, drag: DRAG_RACES.length }[id];
  const done = list.filter((r) => r.stars > 0).length;
  return done ? `<small>${icon("star", 18)}${list.reduce((a, r) => a + r.stars, 0)} · ${done}/${total}</small>` : "";
}

export function modes() {
  return `<section class="screen">${topbar('data-nav="home"', "Modlar")}<div class="scroll"><div class="mode-grid">${SIM_MODES.map((m) => {
    const [ic, name] = MODE_ART[m.id];
    return `<button class="mode m-${m.id}" data-hubmode="${m.id}">${icon(ic, 76)}<b>${name}</b>${modeStat(m.id)}</button>`;
  }).join("")}</div><div class="mode-extra"><button class="btn" data-nav="editor">${icon("editor", 34)}Parkur çiz</button></div></div></section>`;
}

function trackArt(tr) {
  const pts = tr.pts || [];
  if (!pts.length) return "";
  const xs = pts.map((p) => p.x),
    zs = pts.map((p) => p.z),
    minX = Math.min(...xs),
    minZ = Math.min(...zs),
    w = Math.max(20, Math.max(...xs) - minX),
    h = Math.max(20, Math.max(...zs) - minZ),
    k = Math.min(108 / w, 64 / h),
    d = pts
      .filter((_, i) => i % 3 === 0)
      .map((p) => `${(60 + (p.x - minX - w / 2) * k).toFixed(1)},${(38 + (p.z - minZ - h / 2) * k).toFixed(1)}`)
      .join(" "),
    s = d.split(" ")[0].split(",");
  return `<svg viewBox="0 0 120 76" aria-hidden="true"><g fill="none" stroke-linejoin="round"><polygon points="${d}" stroke="${INK}" stroke-width="11"/><polygon points="${d}" stroke="#8b8496" stroke-width="6"/><polygon points="${d}" stroke="#fff1d0" stroke-width="1" stroke-dasharray="3 4"/></g><circle cx="${s[0]}" cy="${s[1]}" r="5" fill="#f7bd2c" stroke="${INK}" stroke-width="2"/></svg>`;
}

export function setup() {
  const id = S.hubMode === "drag" ? "drag" : "race",
    { hub, save } = S,
    [ic, name] = MODE_ART[id],
    car = tunedCar();
  const card = (attr, key, on, lock, art, title, line, got, best) =>
    `<button class="card track ${on ? "on" : ""} ${lock ? "locked" : ""}" ${attr}="${key}" role="radio" aria-checked="${on}" aria-disabled="${Boolean(lock)}">${art}<b>${title}</b><small>${lock ? `${icon("lock", 16)}${lock}` : line}</small>${lock ? "" : `<small>${stars(got?.stars || 0, 16)}${got?.time ? ` ${formatTime(got.time)}` : best}</small>`}</button>`;
  const list =
    id === "race"
      ? RACE_TRACKS.map((t, i) => card("data-rtrack", t.id, t.id === hub.raceTrackId, raceLock(save, i), trackArt(t), t.name, `${t.lengthM} m · ${t.laps} tur ${dots(Math.ceil(t.diff * 0.6))}`, save.race[t.id], ""))
      : DRAG_RACES.map((r, i) => card("data-rdrag", r.id, r.id === hub.dragId, dragLock(save, i), `<i class="rival-dot" style="background:${r.rival.color}">${icon("car", 40)}</i>`, `${i + 1}. ${r.name}`, `${r.rival.name} · ${r.dist} m`, save.drag[r.id], ""));
  const chosen = id === "race" ? RACE_TRACKS.find((t) => t.id === hub.raceTrackId) : DRAG_RACES.find((r) => r.id === hub.dragId);
  const tip = id === "race" ? chosen.subtitle : `“${chosen.rival.line}” ${chosen.lesson}`;
  return `<section class="screen">${topbar('data-nav="modes"', `${icon(ic, 40)}${name}`)}<div class="scroll setup">
  <div class="tracks ${id}" role="radiogroup" aria-label="${name}">${list.join("")}</div>
  <p class="sheet-sub tip">${tip}</p>
  <button class="btn small" data-action="relearn">${icon("help", 24)}İpuçlarını yeniden göster</button>
  </div><footer class="launch"><button class="btn car-pick" data-action="quickCar" aria-label="Araç değiştir: ${car.name}">${icon("car", 36)}<span>${car.name}</span>${id === "race" ? nitroTag(car) : ""}</button><button class="btn go big" data-action="launchMode">${icon("play", 32)}Başla</button></footer></section>`;
}

export function matches(c, cat) {
  return c.district === cat || (cat === "panayir" && !["mahalle", "liman", "sanayi"].includes(c.district));
}

function customMap(c) {
  const b = c.box;
  return `<svg class="mini" viewBox="${b.minX} ${b.minZ} ${b.maxX - b.minX} ${b.maxZ - b.minZ}" aria-hidden="true"><rect x="${b.minX}" y="${b.minZ}" width="100%" height="100%" fill="#8b8496"/><rect x="${c.goal.x - 2}" y="${c.goal.z - 3.5}" width="4" height="7" rx="1" fill="#b9e63a"/>${c.cones.map((o) => `<circle cx="${o.x}" cy="${o.z}" r=".8" fill="#f28a35"/>`).join("")}${c.obstacles.map((o) => `<rect x="${o.x - o.w / 2}" y="${o.z - o.l / 2}" width="${o.w}" height="${o.l}" fill="#fff1d0"/>`).join("")}<circle r="1.4" fill="#e4553f"/></svg>`;
}

export function levels() {
  const { save } = S,
    cat = S.levelCategory,
    next = selectedCourse().i;
  const custom = save.customCourses.map((bp, i) => buildCustomCourse(bp, courses.length + i));
  const chip = ([id, ic, label]) => {
    const on = cat === id;
    return `<button class="chip ${on ? "on" : ""}" data-lcat="${id}" role="tab" aria-selected="${on}" aria-label="${label}" title="${label}">${icon(ic, 32)}${on ? `<span>${label}</span>` : ""}</button>`;
  };
  const tabs = [...CHAPTERS.map((ch, i) => [ch.id, ["cone", "cargo", "gate", "balloon"][i], ch.name]), ["custom", "editor", "Kendi parkurların"]];
  let body;
  if (cat === "custom") {
    body = custom.length
      ? `<div class="custom-grid">${custom.map((c) => `<article class="card custom">${customMap(c)}<b>${esc(c.name)}</b><div class="row">${ib("play", `${esc(c.name)} oyna`, `data-customplay="${c.customId}"`, "go")}${ib("editor", "Düzenle", `data-customedit="${c.customId}"`)}${ib("trash", "Sil", `data-customdel="${c.customId}"`)}</div></article>`).join("")}<button class="card add" data-nav="editor" aria-label="Yeni parkur çiz">${icon("plus", 56)}</button></div>`
      : `<div class="empty">${icon("cone", 96)}<p>Henüz parkurun yok</p><button class="btn go big" data-nav="editor">${icon("editor", 32)}Çiz</button></div>`;
  } else {
    const list = ORDER.map((i) => courses[i]).filter((c) => matches(c, cat));
    body = `<div class="level-grid">${list
      .map((c) => {
        const locked = !isUnlocked(save, c.i),
          got = save.records[c.i]?.stars || 0,
          wet = c.weather && c.weather !== "clear",
          par = `${c.par} sn`;
        return `<button class="level ${locked ? "locked" : ""} ${c.i === next ? "next" : ""}" data-level="${c.i}" aria-disabled="${locked}" aria-label="Parkur ${c.num}: ${c.name}${locked ? ", kilitli" : ""}">
        <b>${c.num}</b>${locked ? icon("lock", 30) : stars(got, 18)}${c.milestone ? `<i class="tag flag">${icon("trophy", 22)}</i>` : ""}
        ${c.mech !== "classic" && !c.milestone ? `<i class="tag">${icon((MECH[c.mech] || MECH.special)[0], 24)}</i>` : ""}${wet ? `<i class="tag wx">${icon(WEATHER[c.weather][0], 22)}</i>` : ""}</button>`;
      })
      .join("")}</div>`;
  }
  return `<section class="screen">${topbar('data-nav="home"', "Parkurlar", `<span class="pill done" aria-label="${completion(save)} / ${courses.length} tamamlandı">${icon("check", 18)}${completion(save)}/${courses.length}</span>`)}<nav class="filters" role="tablist" aria-label="Parkur türleri">${tabs.map(chip).join("")}</nav><div class="scroll" id="level-scroll">${body}</div></section>`;
}

const CAR_CATS = [
  ["tümü", "records", "Tümü"],
  ["spor", "bolt", "Spor"],
  ["şehir", "city", "Şehir ve TOGG"],
  ["iş", "cargo", "İş ve ağır"],
  ["özel", "star", "Özel"],
];
const LIGHTS = ["Farsız", "Halojen", "LED", "Matrix LED"];
const SENSORS = { none: "Sensörsüz", rear: "Arka sensör", front_rear: "Ön-arka", 360: "360°" };
const NO_SPOILER = ["kart", "forklift", "tractor", "truck", "semi", "bus", "fire", "tow", "van", "gt", "hyper"];
export const comma = (v, d = 1) => v.toFixed(d).replace(".", ",");

function garagePanel(car, base, mod, canTune) {
  if (S.garageTab === "upgrade")
    return `<div class="ups">${UPGRADE_DEFS.map((u) => {
      const lv = mod[u.key] || 0,
        max = lv >= u.max,
        cost = max ? 0 : u.prices[lv];
      const art = { engine: "engine", brake: "disc", tire: "tire", tech: "chip" }[u.key] || "engine";
      return `<div class="up" title="${u.desc}">${icon(art, 40)}<div><b>${u.name}</b>${dots(lv, u.max)}</div><button class="btn small ${max ? "" : "yes"}" data-upgrade="${u.key}" aria-label="${u.name}: ${max ? "en üst seviye" : `seviye ${lv + 1}, ${cost} kredi`}" ${!canTune || max ? "disabled" : ""}>${max ? icon("check", 22) : !canTune ? icon("lock", 22) : cost ? `${icon("coin", 20)}${cost}` : icon("up", 22)}</button></div>`;
    }).join("")}</div>`;
  if (S.garageTab === "paint")
    return `<div class="swatches" role="group" aria-label="Gövde boyası">${PAINT_SWATCHES.map((sw) => {
      const on = (mod.paint || null) === sw.hex;
      return `<button class="swatch ${on ? "on" : ""}" data-paint="${sw.id}" ${canTune ? "" : "disabled"} style="--c:${sw.hex || base.color}" aria-pressed="${on}" aria-label="${sw.name} boya${sw.price ? `, ${sw.price} kredi` : ""}" title="${sw.name}">${on ? icon("check", 24) : sw.price ? `<small>${sw.price}</small>` : ""}</button>`;
    }).join("")}</div>`;
  if (S.garageTab === "wheels") {
    const rims = RIM_STYLES.map((rm) => {
      const on = (mod.rim || "stock") === rm.id;
      return `<button class="rim ${on ? "on" : ""}" data-rim="${rm.id}" ${canTune ? "" : "disabled"} aria-pressed="${on}"><i style="--c:${rm.hex || "#b9bfce"}"></i><span>${rm.name}</span>${!on && rm.price ? `<small>${icon("coin", 16)}${rm.price}</small>` : ""}</button>`;
    }).join("");
    const wing = NO_SPOILER.includes(car.model)
      ? ""
      : `<button class="rim ${mod.spoiler ? "on" : ""}" data-action="toggleSpoiler" ${canTune ? "" : "disabled"} aria-pressed="${Boolean(mod.spoiler)}">${icon("wing", 40)}<span>Kanat</span>${mod.spoiler ? "" : `<small>${icon("coin", 16)}180</small>`}</button>`;
    return `<div class="rims">${rims}${wing}</div>`;
  }
  const bar = (ic, label, value, unit, frac) =>
    `<div class="stat">${icon(ic, 28)}<div><span>${label}</span><i><b style="width:${Math.round(Math.max(0.06, Math.min(1, frac)) * 100)}%"></b></i></div><em>${value}<small>${unit}</small></em></div>`;
  const has = (ic, on, label) => `<span class="feat ${on ? "" : "no"}">${icon(ic, 30)}<small>${label}</small></span>`;
  const radius = car.wheelbase / Math.tan(car.steer);
  return `<div class="stats">${bar("speed", "Hız", Math.round(car.top * 3.6), " km/sa", car.top / 30)}${bar("accel", "İvme", comma(car.accel), "", car.accel / 11)}${bar("disc", "Fren", Math.round(car.brake * 10), "", car.brake / 14)}${bar("tire", "Tutuş", Math.round((car.grip || 1) * 100), "%", (car.grip || 1) / 1.3)}${bar("reverse", "Geri", Math.round(car.reverse * 3.6), " km/sa", car.reverse / 7)}${bar("turn", "Dönüş", comma(radius), " m", 2.6 / radius)}</div>
  <div class="feats">${has("nitro", hasNitro(car), hasNitro(car) ? "Yarış nitrosu" : "Nitro yok")}${has("disc", car.abs, "ABS")}${has("bulb", car.lights, LIGHTS[car.lights || 0])}${has("sensor", car.sensors && car.sensors !== "none", SENSORS[car.sensors || "none"])}${has("snail", car.creepGear, "Yavaş vites")}${car.rearSteer ? has("turn", true, "Arka dümen") : ""}</div><p class="blurb"><b>${car.type}</b> ${car.blurb}</p>`;
}

export function garage() {
  const { save } = S,
    base = CARS[S.garageIndex],
    mod = getMod(base.id),
    car = tunedCar(base),
    own = save.owned.includes(car.id),
    active = save.car === car.id,
    canTune = own || save.freeplay;
  const list = CARS.map((c, i) => ({ c, i })).filter(({ c }) => S.garageCategory === "tümü" || c.category === S.garageCategory);
  const tabs = [["stats", "speed", "Özellikler"], ["upgrade", "engine", "Yükselt"], ["paint", "brush", "Boya"], ["wheels", "rim", "Jant ve kanat"]];
  const cta = active
    ? `<span class="btn yes static">${icon("check", 26)}Seçili</span>`
    : own
      ? `<button class="btn go big" data-action="equip">${icon("check", 28)}Seç</button>`
      : `<button class="btn go big" data-action="buy" aria-label="${car.price} kredi ile aç">${icon("lock", 28)}${icon("coin", 28)}${num(car.price)}</button>${save.freeplay ? `<button class="btn" data-action="testEquip">Dene</button>` : ""}`;
  return `<section class="screen garage">${topbar('data-nav="home"', "Garaj")}<div class="garage-body">
  <div class="showroom">${backdrop()}<div class="stage" id="preview-stage" role="img" aria-label="${car.name}"></div>
    <h2>${car.name}${car.modLevel ? ` <em>+${car.modLevel}</em>` : ""}</h2>
    ${ib("left", "Önceki araç", 'data-action="prevCar"', "prev")}${ib("right", "Sonraki araç", 'data-action="nextCar"', "nextc")}
    ${ib("sound", "Motoru dinle", 'data-action="auditionEngine"', "listen")}
    <div class="cta">${cta}</div></div>
  <aside class="panel"><nav class="tabs" role="tablist">${tabs.map(([id, ic, label]) => `<button class="tab ${S.garageTab === id ? "on" : ""}" data-gtab="${id}" role="tab" aria-selected="${S.garageTab === id}" aria-label="${label}" title="${label}">${icon(ic, 34)}</button>`).join("")}</nav><div class="panel-body">${garagePanel(car, base, mod, canTune)}</div></aside></div>
  <div class="shelf"><nav class="car-cats" aria-label="Araç sınıfı">${CAR_CATS.map(([id, ic, label]) => `<button class="chip ${S.garageCategory === id ? "on" : ""}" data-cat="${id}" aria-pressed="${S.garageCategory === id}" aria-label="${label}" title="${label}">${icon(ic, 28)}</button>`).join("")}</nav>
  <div class="cars">${list
    .map(({ c, i }) => {
      const mine = save.owned.includes(c.id),
        act = save.car === c.id;
      return `<button class="car-chip ${i === S.garageIndex ? "on" : ""} ${mine ? "" : "locked"}" data-car="${i}" aria-pressed="${i === S.garageIndex}" aria-label="${c.name}${mine ? "" : `, ${c.price} kredi`}"><i style="--c:${save.mods[c.id]?.paint || c.color}">${icon("car", 34)}</i><b>${c.name}</b>${nitroTag(c)}<small>${act ? icon("check", 18) : mine ? "" : `${icon("lock", 16)}${num(c.price)}`}</small></button>`;
    })
    .join("")}</div></div></section>`;
}

export const EDITOR_TOOLS = [
  ["goal", "park", "Hedef"],
  ["cone", "cone", "Koni"],
  ["block", "block", "Engel"],
  ["ramp", "ramp", "Rampa"],
  ["bump", "bump", "Kasis"],
  ["gateSwitch", "gate", "Kapı"],
  ["erase", "erase", "Sil"],
];
export const editorCounts = (bp) =>
  [["cone", bp.cones], ["block", bp.obstacles], ["ramp", bp.ramps], ["gate", bp.pairs]]
    .map(([ic, a]) => `<span>${icon(ic, 22)}${a.length}</span>`)
    .join("");

export function editor() {
  const bp = S.editorDraft;
  return `<section class="screen editor">${topbar('data-nav="modes"', "Parkur çiz")}<div class="ed-body"><div class="ed-stage"><canvas id="editor-canvas" width="540" height="540" aria-label="Parkur çizim alanı. Araç seçip ızgaraya dokun."></canvas></div>
  <div class="ed-side"><div class="ed-tools" role="group" aria-label="Nesne">${EDITOR_TOOLS.map(([id, ic, label]) => `<button class="chip tool ${S.editorTool === id ? "on" : ""}" data-etool="${id}" aria-pressed="${S.editorTool === id}">${icon(ic, 34)}<span>${label}</span></button>`).join("")}</div>
  <p class="ed-hint" id="ed-hint" role="status"></p><div class="ed-counts">${editorCounts(bp)}</div>
  <div class="chips" role="group" aria-label="Alan boyutu">${[30, 36, 46].map((s, i) => `<button class="chip ${bp.w === s ? "on" : ""}" data-esize="${s}" aria-label="${s} × ${s} metre">${["S", "M", "L"][i]}</button>`).join("")}</div>
  <div class="chips" role="group" aria-label="Hava">${WEATHER_ORDER.map((w) => `<button class="chip ${bp.weather === w ? "on" : ""}" data-eweather="${w}" aria-label="${WEATHER[w][1]}" title="${WEATHER[w][1]}">${icon(WEATHER[w][0], 30)}</button>`).join("")}</div>
  <input id="ed-name" type="text" maxlength="28" aria-label="Parkur adı" value="${esc(bp.name)}">
  <div class="row ed-actions">${ib("trash", "Sahayı temizle", 'data-action="edClear"')}${ib("save", "Kaydet", 'data-action="edSave"')}<button class="btn go big" data-action="edTest">${icon("play", 28)}Sür</button></div></div></div></section>`;
}

export function carPicker() {
  const pool = S.save.freeplay ? CARS : CARS.filter((c) => S.save.owned.includes(c.id));
  return `<div class="pick-grid">${pool.map((c) => `<button class="car-chip ${activeCar().id === c.id ? "on" : ""}" data-qcar="${c.id}" aria-pressed="${activeCar().id === c.id}"><i style="--c:${S.save.mods[c.id]?.paint || c.color}">${icon("car", 34)}</i><b>${c.name}</b>${nitroTag(c)}<small>${icon("speed", 16)}${Math.round(c.top * 3.6)}</small></button>`).join("")}</div>`;
}
