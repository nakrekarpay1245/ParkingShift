// Popup bodies. app.js opens them in #modal.
import { courses, ORDER, starCount, completion, formatTime } from "./course.js";
import { ACHIEVEMENTS } from "./tuning.js";
import { icon } from "./icons.js";
import { S, MECH, num, pad, CAMS } from "./state.js";
import { stars, ib, comma, carPicker } from "./screens.js";

const head = (title, close = true) =>
  `<div class="sheet-head"><h2 id="modal-title">${title}</h2>${close ? ib("close", "Kapat", 'data-action="close"', "x") : ""}</div>`;
const big = (ic, label, action, cls = "") => `<button class="btn big ${cls}" data-action="${action}">${icon(ic, 30)}${label}</button>`;
const kbd = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join("");

export function pause(drive) {
  const c = drive.course,
    mode = c.mode || "park";
  const name = mode !== "park" ? `${{ race: "Yarış", drag: "Drag" }[mode] || ""} · ${c.name}` : c.isCustom ? c.name : `${c.num}. ${c.name}`;
  return `${head("Mola", false)}<p class="sheet-sub">${name}</p>${mode === "park" && c.hint ? `<p class="hint-line">${icon((MECH[c.mech] || MECH.special)[0], 30)}<span>${c.hint}</span></p>` : ""}
  <button class="play huge" data-action="resume" aria-label="Sürüşe devam et">${icon("play", 56)}</button>
  <div class="icon-row">${ib("retry", "Yeniden başlat", 'data-action="retry"')}${ib("car", "Araç değiştir", 'data-action="quickCar"')}${ib("help", "Nasıl oynanır?", 'data-action="help"')}${c.route ? ib("eye", "Gösteriyi izle", 'data-action="demo"') : ""}${ib("gear", "Ayarlar", 'data-action="settings"')}${mode !== "park" ? ib("race", "Mod ekranı", 'data-action="backMode"') : ""}${ib("home", "Ana menü", 'data-action="quit"')}</div>`;
}

const DEFEAT = {
  time: ["clock", "Süre doldu"],
  fuel: ["fuel", "Yakıt bitti"],
  vip: ["cup", "Kahve döküldü"],
  cargo: ["melon", "Karpuzlar döküldü"],
  oneHit: ["heartOff", "Tek dokunuş yeter"],
};
const chip = (ic, value, label) => `<span class="fact" title="${label}">${icon(ic, 30)}<b>${value}</b><small>${label}</small></span>`;

function resultStars(n) {
  return `<div class="result-stars" role="img" aria-label="${n} yıldız">${[1, 2, 3].map((i) => `<span class="${i <= n ? "on" : ""}" style="--i:${i - 1}">${icon("star", i === 2 ? 92 : 70)}</span>`).join("")}</div>`;
}
const reward = (r) => `<div class="reward">${icon("coin", 46)}<b id="reward-count">+${r.reward}</b></div>`;
const trophies = (r) =>
  r.unlockedNow?.length
    ? `<div class="ach-pop">${r.unlockedNow.map((a) => `<span>${icon("trophy", 28)}<b>${a.name}</b><em>+${a.reward}</em></span>`).join("")}</div>`
    : "";

export function result(r) {
  const mode = r.mode || "park",
    home = ib("home", "Ana menü", 'data-action="quit"'),
    again = ib("retry", "Tekrar oyna", 'data-action="retry"');

  if (mode !== "park") {
    const title = mode === "race" ? (!r.win ? `${r.rank}. oldun` : r.rank === 1 ? "Kazandın!" : `Podyum: ${r.rank}.`) : r.win ? "Kazandın!" : "Rakip önde";
    const secs = (v) => (v ? `${comma(v, 2)} sn` : "—");
    const launch = { perfect: "Kusursuz", spin: "Patinaj", bog: "Boğuldu" }[r.launch] || "—";
    const facts =
      mode === "race"
        ? chip("trophy", `${r.rank}/${r.totalRacers || 4}`, "Sıra") + chip("clock", formatTime(r.time), `Hedef ${formatTime(r.par)}`)
        : chip("clock", secs(r.dragTime), `Rakip ${secs(r.rivalTime)}`) + chip("accel", launch, "Kalkış") + chip("speed", r.maxSpeedKmh || 0, "km/sa");
    const goals = mode === "race" ? "★ podyum · ★★ birincilik · ★★★ hedef sürede birincilik" : `★ kazan · ★★ ${secs(r.par)} altı · ★★★ kusursuz kalkışla`;
    return `${head(title, false)}${resultStars(r.stars || 0)}${trophies(r)}<div class="facts">${facts}</div>${reward(r)}<p class="note">${goals}</p>
    <div class="end-row">${home}<button class="play" data-action="${r.next ? "nextEvent" : "retry"}" aria-label="${r.next ? "Sonraki yarış" : "Tekrar oyna"}">${icon(r.next ? "right" : "retry", 44)}</button>${r.next ? again : ""}${ib("race", "Mod ekranı", 'data-action="backMode"')}</div>`;
  }

  const final = !r.isCustom && r.i === courses.length - 1 && r.win;
  const par = r.isCustom ? 60 : courses[r.i]?.par;
  if (!r.win) {
    const [ic, title] = DEFEAT[r.reason] || ["cone", "Araç hurdaya döndü"];
    return `${head(title, false)}<div class="art wiggle">${icon(ic, 120)}</div>${trophies(r)}${r.reward ? reward(r) : `<b id="reward-count" hidden></b>`}
    <div class="end-row">${home}<button class="play" data-action="retry" aria-label="Yeniden dene">${icon("retry", 48)}</button>${ib("help", "Sürüş rehberi", 'data-action="help"')}</div><p class="keys-only key-line">${kbd("R")}${icon("retry", 20)}</p>`;
  }
  const next = r.isCustom ? ["retry", "retry", "Tekrar oyna"] : final ? ["careerDone", "records", "Sürücü karnesi"] : ["nextLevel", "right", "Sonraki parkur"];
  return `${head(final ? "Kariyer tamam!" : r.stars === 3 ? "Kusursuz!" : "Park tamam!", false)}${resultStars(r.stars)}${trophies(r)}
  <div class="facts">${chip("clock", formatTime(r.time), r.isBest ? "Yeni rekor" : "Süre")}${chip("heart", r.clean ? "Temiz" : "Çarptın", "Temas yok ★") + chip("trophy", `${par} sn`, r.inPar ? "Süre ★" : "Hedef süre")}${r.precision !== null ? chip("target", `%${r.precision}`, r.bonus ? `+${r.bonus} bonus` : "Hassasiyet") : ""}</div>
  ${reward(r)}${r.replay ? `<p class="note">${icon("retry", 22)}Tekrar sürüşü: ödülün %40'ı</p>` : ""}
  <div class="end-row">${home}<button class="play" data-action="${next[0]}" aria-label="${next[2]}">${icon(next[1], 50)}</button>${again}</div><p class="keys-only key-line">${kbd("Enter")}${icon("right", 20)}${kbd("R")}${icon("retry", 20)}</p>`;
}

const toggle = (key, ic, label) =>
  `<button class="toggle" role="switch" aria-checked="${Boolean(S.save.settings[key])}" data-switch="${key}">${icon(ic, 34)}<span>${label}</span><i></i></button>`;
const slider = (id, ic, label, v, out) =>
  `<label class="slider" for="${id}">${icon(ic, 34)}<span class="sr">${label}</span><input id="${id}" type="range" min="0" max="100" value="${Math.round(v * 100)}" aria-label="${label}"><output id="${out}">%${Math.round(v * 100)}</output></label>`;

const pick = (key, label, options) =>
  `<div class="pick" role="group" aria-label="${label}"><b>${label}</b><div>${options
    .map(([value, text]) => `<button class="chip${S.save.settings[key] === value ? " on" : ""}" data-pick="${key}" data-value="${value}" aria-pressed="${S.save.settings[key] === value}">${text}</button>`)
    .join("")}</div></div>`;
const cameraSettings = () => {
  const mode = S.save.settings.cameraMode === 5 ? 2 : S.save.settings.cameraMode;
  return `<div class="pick" role="group" aria-label="Kamera görünümü"><b>Kamera görünümü</b><div>${CAMS.map(
    (name, i) => `<button class="chip${i === mode ? " on" : ""}" data-pick="cameraMode" data-value="${i}" aria-pressed="${i === mode}">${name}</button>`,
  ).join("")}</div></div>
  ${pick("camDist", "Kamera uzaklığı", [[0.82, "Yakın"], [1, "Normal"], [1.25, "Uzak"]])}
  ${pick("camHeight", "Kamera yüksekliği", [[0.8, "Alçak"], [1, "Normal"], [1.3, "Yüksek"]])}
  ${pick("camShake", "Kamera sarsıntısı", [[0, "Kapalı"], [0.5, "Az"], [1, "Tam"]])}`;
};

export function settings() {
  const s = S.save.settings;
  return `${head("Ayarlar")}<div class="sheet-scroll">
  <div class="toggles">${toggle("sfx", "sound", "Ses efektleri")}${toggle("music", "music", "Müzik")}${toggle("muted", "sound", "Sessiz")}</div>
  ${slider("volume", "sound", "Efekt sesi düzeyi", s.volume, "vol-value")}${slider("music-volume", "music", "Müzik düzeyi", s.musicVolume, "music-value")}
  <div class="toggles">${toggle("reducedMotion", "motion", "Hareketi azalt")}${toggle("simGear", "gears", "Manuel vites")}${toggle("backupCam", "camera", "Geri görüş")}${toggle("ghost", "ghost", "Hayalet araç")}${toggle("friendGhosts", "ghost", "Online hayalet")}${toggle("fps", "clock", "FPS sayacı")}
  <button class="toggle" role="switch" aria-checked="${Boolean(S.save.freeplay)}" data-action="freeplay">${icon("lock", 34)}<span>Tüm parkurlar açık (test)</span><i></i></button></div>
  ${cameraSettings()}
  ${pick("quality", "Grafik kalitesi", [["auto", "Otomatik"], ["low", "Düşük"], ["medium", "Orta"], ["high", "Yüksek"]])}
  <div class="row">${big("help", "Nasıl oynanır?", "help")}${big("trash", "Kaydı sıfırla", "askReset")}</div></div>`;
}

const demoDrive = `<svg viewBox="0 0 220 120" class="demo" aria-hidden="true"><rect width="220" height="120" rx="16" fill="#8b8496"/><rect x="152" y="24" width="52" height="72" rx="8" fill="#b9e63a" stroke="#2a1d35" stroke-width="3"/><g class="demo-car"><rect x="14" y="45" width="52" height="30" rx="11" fill="#e4553f" stroke="#2a1d35" stroke-width="3"/><rect x="34" y="49" width="17" height="22" rx="5" fill="#5aa9e6" stroke="#2a1d35" stroke-width="2"/></g></svg>`;

export function help(back) {
  const row = (art, keys, touch, text) =>
    `<li>${art}<div><b>${text}</b><span class="keys-only">${keys}</span><span class="touch-only">${touch}</span></div></li>`;
  const t = (...names) => names.map((n) => `<i class="mini-pedal">${icon(n, 24)}</i>`).join("");
  return `${head("Nasıl oynanır?")}<div class="sheet-scroll">${demoDrive}<ul class="help-list">
  ${row(icon("accel", 40), kbd("W", "S") + kbd("↑", "↓"), t("up", "down"), "İleri, fren ve geri")}
  ${row(icon("wheel", 40), kbd("A", "D") + kbd("←", "→"), t("left", "right"), "Direksiyon")}
  ${row(icon("park", 40), kbd("Boşluk"), t("brake"), "Yeşil kutuya gir ve dur")}
  ${row(icon("heart", 40), "", "", "Çarpmazsan 3 yıldız")}
  ${row(icon("coin", 40), "", "", "Krediyle araç al, yükselt")}
  </ul><div class="key-table keys-only">${[
    ["R", "Yeniden"],
    ["Esc P", "Mola"],
    ["C V 1-5", "Kamera"],
    ["F Shift", "Yavaş vites"],
    ["Shift X", "Nitro (yarış): boş başlar; drift at, rakip geç. Giriş sınıfı ve iş araçlarında yok"],
    ["Q E", "Manuel vites"],
    ["Z X B", "Sinyal, dörtlü"],
    ["H", "Korna"],
    ["L", "Far"],
  ]
    .map(([k, v]) => `<div>${kbd(...k.split(" "))}<span>${v}</span></div>`)
    .join("")}</div></div>${big("check", "Anladım", back ? "backResult" : "close", "yes wide")}`;
}

export function quests() {
  const list = S.save.quests.items
    .map((q) => {
      const done = q.progress >= q.target,
        pct = Math.min(100, Math.round((q.progress / q.target) * 100));
      return `<div class="quest ${q.claimed ? "claimed" : ""}"><div><b>${q.name}</b><small>${q.desc}</small><i class="bar"><b style="width:${pct}%"></b></i><small>${Math.min(q.progress, q.target)} / ${q.target}</small></div>${
        q.claimed
          ? icon("check", 34)
          : done
            ? `<button class="btn go small" data-claim="${q.id}" aria-label="${q.reward} kredi ödülü al">${icon("coin", 24)}+${q.reward}</button>`
            : `<span class="pill">${icon("coin", 20)}${q.reward}</span>`
      }</div>`;
    })
    .join("");
  return `${head("Görevler")}<div class="sheet-scroll"><div class="quests">${list}</div><h3>${icon("trophy", 28)}${S.save.achievements.length}/${ACHIEVEMENTS.length}</h3><div class="achs">${ACHIEVEMENTS.map((a) => {
    const has = S.save.achievements.includes(a.id);
    return `<div class="ach ${has ? "has" : ""}">${icon(has ? "trophy" : "lock", 34)}<div><b>${a.name}</b><small>${a.desc}</small></div><em>${has ? icon("check", 20) : `+${a.reward}`}</em></div>`;
  }).join("")}</div></div>`;
}

export function records() {
  const { save } = S;
  return `${head("Sürücü karnesi")}<div class="facts">${chip("check", `${completion(save)}/${courses.length}`, "Parkur")}${chip("star", `${starCount(save)}/${courses.length * 3}`, "Yıldız")}${chip("coin", num(save.coins), "Kredi")}</div><div class="sheet-scroll"><ol class="record-list">${ORDER.map((i) => {
    const c = courses[i],
      rec = save.records[i];
    return `<li class="${rec?.stars ? "" : "none"}"><b>${pad(c.num)}</b><span>${c.name}</span>${stars(rec?.stars || 0, 16)}<em>${rec?.time ? formatTime(rec.time) : "—"}</em></li>`;
  }).join("")}</ol></div>`;
}

export const quickCar = () =>
  `${head("Araç seç")}<div class="sheet-scroll">${carPicker()}</div>${big("garage", "Garaj", "openGarageFromQuick", "wide")}`;

export const buy = (car) =>
  `${head(car.name)}<div class="art">${icon("car", 120)}</div><div class="reward">${icon("coin", 46)}<b>${num(car.price)}</b></div><p class="note">Kalan: ${num(S.save.coins - car.price)}</p><div class="row">${big("close", "Vazgeç", "close")}${big("check", "Satın al", "buyConfirm", "go")}</div>`;

export const reset = () =>
  `${head("Sıfırlansın mı?", false)}<div class="art wiggle">${icon("trash", 100)}</div><p class="note">Yıldızlar, krediler ve araçlar silinir. Geri alınamaz.</p><div class="row">${big("close", "Vazgeç", "settingsBack", "yes")}${big("trash", "Sil", "doReset", "go")}</div>`;
