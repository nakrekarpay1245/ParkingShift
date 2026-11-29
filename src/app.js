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
  starCount,
  completion,
} from "./course.js";
import { Drive } from "./drive.js";
import { createView, View2D, roadArt } from "./scenery.js";
import { Sound } from "./sound.js";
import { icon, logo, blueprint } from "./icons.js";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  pad = (n) => String(n).padStart(2, "0");
const KEY = "parkshift.career.v1";
let saved = true,
  save;
try {
  let raw = localStorage.getItem(KEY);
  save = validateSave(raw ? JSON.parse(raw) : null);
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
  lastHud = -1,
  desiredLevel = save.selected,
  manualImmersive = false;
const activeCar = () => CARS.find((c) => c.id === save.car) || CARS[0];
const selectedCourse = () => courses[clamp(desiredLevel, 0, unlocked(save))];
const uiStars = (n, size = 15) =>
  `<span class="stars" aria-label="${n} yıldız">${[1, 2, 3].map((i) => icon("star", size, i <= n ? "lit" : "")).join("")}</span>`;
const bars = (d) =>
  `<span class="difficulty-bars" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= d ? "on" : ""}"></i>`).join("")}</span>`;
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    saved = true;
  } catch {
    saved = false;
  }
  updateHeader();
}
function toast(text) {
  let t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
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
    )}</nav><div class="head-right"><button class="wallet" data-action="records" aria-label="Kredi bakiyesi ve sürücü karnesi">${icon("token", 18)}<b id="wallet">0</b></button><span class="head-divider"></span><button class="icon-btn" data-action="mute" id="mute" aria-label="Ses efektleri" title="Ses efektleri"></button><button class="icon-btn" data-action="settings" aria-label="Ayarlar" title="Ayarlar">${icon("settings", 19)}</button></div></div></header>`;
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
function keysFooter(inGame = false) {
  return `<div class="control-strip ${inGame ? "game-footer" : ""}"><span class="control-title micro">${icon("keyboard", 15)}<span>KONTROLLER</span></span><span class="control-group"><span class="key-row"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>Sürüş</span><span class="control-group"><kbd>SPACE</kbd>El freni</span><span class="control-group"><kbd>ESC</kbd>Duraklat</span><span class="mobile-copy">${icon("wheel", 14)}Dokunmatik sürüş desteği</span><button class="help-link" data-action="help">${icon("help", 14)}Nasıl oynanır?</button></div>`;
}
function bottom() {
  return `<footer class="bottomline"><span>PARKSHIFT <i class="slash">/</i> SÜRÜŞ SİMÜLATÖRÜ <i class="slash">/</i> V1.0</span><span><i class="dot"></i>${saved ? "YEREL KAYIT ETKİN" : "BU OTURUMDA KAYIT"}</span></footer>`;
}
function home() {
  const c = selectedCourse(),
    car = activeCar(),
    idx = CARS.indexOf(car),
    total = starCount(save);
  return (
    utility("TERMİNAL", "ANA MENÜ") +
    `<section class="hero ${car.id}" aria-label="Kariyer modu"><div class="hero-photo" role="img" aria-label="${car.name}, endüstriyel bir garajda park hâlinde."></div><div class="hero-copy"><span class="mode-badge">${icon("flag", 13)}KARİYER MODU</span><h1>KUSURSUZ<span>PARK.</span></h1><p>Dar alanlar, keskin dönüşler. 10 parkurda<br> direksiyon hâkimiyetini göster.</p><div class="hero-cta"><button class="primary" data-action="start">${icon("play", 15)}Sürüşe başla${icon("arrow", 17, "endarr")}</button><span class="enter-hint"><kbd>${icon("enter", 13)}</kbd>ENTER</span></div></div><span class="hero-camera micro">${icon("target", 12)} GARAJ &nbsp;/&nbsp; ${pad(idx + 1)}</span><button class="hero-caption" data-study="${idx}" aria-label="${car.name} aracını garajda incele"><div><span class="micro">AKTİF ARAÇ &nbsp;/&nbsp; ${pad(idx + 1)}</span><b>${car.name}</b></div></button><div class="hero-index" aria-label="Araç dosyaları">${CARS.map((a, i) => `<button data-study="${i}" aria-label="${a.name} garaj dosyası" title="${a.name} · Garaj"><i class="${idx === i ? "on" : ""}"></i></button>`).join("")}</div></section><div class="section-head"><h2>SÜRÜCÜ PANELİ</h2><span class="rule"></span><span class="tiny-num">PS — 01</span></div><div class="panel-grid"><button class="dash-card" data-nav="levels"><span class="card-kicker">${icon("flag")}SIRADAKİ PARKUR</span>${icon("upRight", 15, "card-arr")}<div class="mini-stage grid-art">${mapSVG(c, true)}</div><h3>${pad(c.i + 1)} <span style="color:#657160;font-weight:800">/</span> ${c.name}</h3><span class="card-foot">${bars(c.diff)}${difficulty[c.diff]} <span style="color:#606a63">·</span> Parkur ${pad(c.i + 1)} / 10</span></button><button class="dash-card" data-nav="garage"><span class="card-kicker">${icon("garage")}GARAJ</span>${icon("upRight", 15, "card-arr")}<div class="fraction">${pad(save.owned.length)}<span>/ 02</span></div><span class="card-foot">Açılan araç</span>${blueprint}</button><button class="dash-card" data-action="records"><span class="card-kicker">${icon("trophy")}SÜRÜCÜ KARNESİ</span>${icon("upRight", 15, "card-arr")}<div class="fraction">${pad(total)}<span>/ 30</span></div><span class="card-foot">Toplanan yıldız</span><div class="medal-bg">${icon("star", 36)}</div></button></div>` +
    keysFooter() +
    bottom()
  );
}
function levels() {
  let open = unlocked(save);
  return (
    utility("KARİYER", "PARKUR SEÇİMİ") +
    `<div class="screen-title"><div><h1>PARKURLAR<span>.</span></h1><p>Bir parkuru tamamla, bir sonraki parkurun kilidini aç.</p></div><div class="screen-count">${pad(completion(save))} / 10<small>TAMAMLANDI</small></div></div><div class="level-grid">${courses.map((c, i) => `<button class="level-card ${i === desiredLevel ? "selected" : ""}" ${i > open ? "disabled" : ""} data-level="${i}" aria-label="Parkur ${i + 1}: ${c.name}. ${i > open ? "Kilitli" : difficulty[c.diff] + ". Sürüşe başla"}"><span class="lvl-top micro">PARKUR ${pad(i + 1)}${i > open ? icon("lock", 13) : icon("upRight", 14)}</span><div class="level-art grid-art">${mapSVG(c)}</div><h3>${c.name}</h3><span class="level-bottom"><span>${i > open ? "Kilitli" : difficulty[c.diff]}</span>${uiStars(save.records[i].stars, 11)}</span></button>`).join("")}</div>` +
    keysFooter() +
    bottom()
  );
}
function garage() {
  const car = CARS[garageIndex],
    own = save.owned.includes(car.id),
    active = save.car === car.id;
  return (
    utility("TERMİNAL", "ARAÇ GARAJI") +
    `<div class="garage-stage ${car.id}"><div class="hero-photo" role="img" aria-label="${car.name}"></div><div class="garage-copy"><span class="mode-badge">${icon("garage", 13)}ARAÇ DOSYASI / ${pad(garageIndex + 1)}</span><h1>${car.name}</h1><span class="type">${car.type}</span><p>${car.blurb}</p>${active ? `<span class="available">${icon("check", 16)}Aktif araç</span>` : own ? `<button class="primary" data-action="equip">${icon("check", 15)}Aracı seç</button>` : `<button class="primary" data-action="buy">${icon("token", 16)}${car.price} kredi · Kilidi aç</button>`}</div><div class="garage-arrows"><button class="icon-btn" data-action="prevCar" aria-label="Önceki araç">${icon("left", 16)}</button><span class="micro">${pad(garageIndex + 1)} / 02</span><button class="icon-btn" data-action="nextCar" aria-label="Sonraki araç">${icon("chev", 16)}</button></div></div><div class="garage-details"><div class="vehicle-tabs">${CARS.map((c, i) => `<button class="vehicle-chip ${i === garageIndex ? "active" : ""}" data-car="${i}" aria-pressed="${i === garageIndex}"><small>ARAÇ ${pad(i + 1)}${save.owned.includes(c.id) ? icon("check", 12) : icon("lock", 12)}</small><b>${c.name}</b></button>`).join("")}</div><div class="specs"><div><span>AZAMİ HIZ</span><b>${Math.round(car.top * 3.6)} <small>km/sa</small></b></div><div><span>DÖNÜŞ YARIÇAPI</span><b>${(car.wheelbase / Math.tan(car.steer)).toFixed(1).replace(".", ",")} <small>m</small></b></div><div><span>UZUNLUK</span><b>${car.length.toFixed(2).replace(".", ",")} <small>m</small></b></div></div></div>` +
    keysFooter() +
    bottom()
  );
}
function gameScreen(c) {
  return (
    utility("KARİYER", `PARKUR ${pad(c.i + 1)} / 10`) +
    `<div class="game-head"><div class="game-name"><span class="game-num">${pad(c.i + 1)}</span><h1>${c.name}</h1></div><div class="game-actions"><button class="small-btn" data-action="camera" title="Kamera görünümünü değiştir" aria-label="Kamera görünümünü değiştir">${icon("cam", 15)}Kamera <kbd>C</kbd></button><button class="small-btn" data-action="fullscreen" title="Tam ekran" aria-label="Tam ekran">${icon("full", 15)}</button><button class="small-btn" data-action="pause" title="Oyunu duraklat" aria-label="Oyunu duraklat">${icon("pause", 14)}Duraklat <kbd>ESC</kbd></button></div></div><div class="game-frame" id="gameframe"><div class="viewport" id="viewport"></div><div class="health-hud hud hudpanel" role="meter" aria-label="Araç sağlamlığı" aria-valuemin="0" aria-valuemax="5" aria-valuenow="5">${icon("shield", 20)}<div><span class="micro">ARAÇ SAĞLAMLIĞI</span><div class="health-segs" id="health"></div></div></div><div class="time-hud hud hudpanel">${icon("clock", 16)}<span id="timer">00:00,0</span></div><div class="speed-hud hud hudpanel"><b class="gear" id="gear">N</b><b class="speed-num" id="speed">00</b><small>KM/SA</small></div><div class="goal-hud hud hudpanel">${icon("target", 15)}<b id="dist">— m</b></div><div class="game-instruction">${icon("flag", 15)}<span id="prompt">Yeşil alana ilerle ve içinde dur.</span><i class="holdbar" id="hold"></i></div></div><div class="touchpad" aria-label="Dokunmatik sürüş kontrolleri"><div class="touch-group"><button class="touch-key" data-touch="left" aria-label="Sola dön">${icon("left")}</button><button class="touch-key" data-touch="right" aria-label="Sağa dön">${icon("chev")}</button></div><div class="touch-group"><button class="touch-key brakes" data-touch="brake" aria-label="El freni">${icon("brake")}</button><button class="touch-key" data-touch="down" aria-label="Fren ve geri vites">${icon("down")}</button><button class="touch-key gas" data-touch="up" aria-label="Gaz">${icon("up")}</button></div></div><div class="game-tip">${icon("info", 14)}<span>${c.hint}</span></div>` +
    keysFooter(true) +
    bottom()
  );
}
function setNav() {
  for (let b of $$(".nav-btn")) {
    let yes = b.dataset.nav === (screen === "game" ? "home" : screen);
    b.classList.toggle("active", yes);
    b.setAttribute("aria-current", yes ? "page" : "false");
  }
  document.body.classList.toggle("playing", screen === "game");
}
function drawPage(scroll = true) {
  const main = $("#main");
  main.innerHTML =
    screen === "levels" ? levels() : screen === "garage" ? garage() : home();
  setNav();
  updateHeader();
  if (scroll) window.scrollTo(0, 0);
}
function clearInput() {
  keySet.clear();
  touchMap.clear();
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
  if (!["home", "garage", "levels"].includes(to)) return;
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
  if (screen === "game") leaveGame();
  else closeDialog(false);
  screen = to;
  if (to === "garage") garageIndex = CARS.indexOf(activeCar());
  drawPage();
}
function startLevel(i = selectedCourse().i) {
  if (i < 0 || i > unlocked(save)) return;
  leaveGame();
  sound.unlock();
  screen = "game";
  const c = courses[i];
  desiredLevel = i;
  save.selected = i;
  save.attempts++;
  persist();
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
  try {
    view.load(c, activeCar(), art);
  } catch (e) {
    console.warn("Parkur 2B görünümde açılıyor.", e);
    holder.replaceChildren();
    view = new View2D(holder);
    view.load(c, activeCar(), art);
  }
  drive = new Drive(c, activeCar(), onDrive);
  paused = false;
  latestResult = null;
  lastHud = -1;
  clearInput();
  view.resize();
  view.render(drive, 0.016, save.settings.overview);
  updateHud(true);
  sound.fx("start");
  prevTime = 0;
  acc = 0;
  anim = requestAnimationFrame(frame);
}
function inputs() {
  const t = new Set(touchMap.values());
  return {
    up: keySet.has("KeyW") || keySet.has("ArrowUp") || t.has("up"),
    down: keySet.has("KeyS") || keySet.has("ArrowDown") || t.has("down"),
    left: keySet.has("KeyA") || keySet.has("ArrowLeft") || t.has("left"),
    right: keySet.has("KeyD") || keySet.has("ArrowRight") || t.has("right"),
    brake: keySet.has("Space") || t.has("brake"),
  };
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
    acc -= s;
  }
  view.render(drive, dt, save.settings.overview);
  updateHud();
  sound.drive(drive.v, k.up || k.down, drive.status === "run");
  if (drive.status === "run" && !paused) anim = requestAnimationFrame(frame);
}
function updateHud(force = false) {
  let d = drive;
  if (!d || (!force && Math.abs(d.time - lastHud) < 0.055)) return;
  lastHud = d.time;
  const h = $("#health");
  if (!h) return;
  const hp = String(d.health);
  if (h.dataset.hp !== hp) {
    h.innerHTML = [1, 2, 3, 4, 5]
      .map((n) => `<i class="${n <= d.health ? "live" : ""}"></i>`)
      .join("");
    h.dataset.hp = hp;
    h.classList.toggle("hurt", d.health <= 2);
    h.closest("[role=meter]").setAttribute("aria-valuenow", hp);
  }
  $("#speed").textContent = pad(Math.round(Math.abs(d.v) * 3.6));
  $("#gear").textContent = Math.abs(d.v) < 0.12 ? "N" : d.v < 0 ? "R" : "D";
  $("#timer").textContent = formatTime(d.time);
  $("#dist").textContent =
    Math.round(Math.hypot(d.x - d.course.goal.x, d.z - d.course.goal.z)) + " m";
  $("#prompt").textContent =
    d.status === "won"
      ? "Park tamamlandı."
      : d.status === "lost"
        ? "Araç hasar sınırında."
        : d.prompt;
  $("#hold").style.width = d.park * 100 + "%";
}
function onDrive(type, event) {
  if (type === "hit") {
    sound.fx("hit");
    view.hit();
    const f = $("#gameframe");
    f?.classList.add("impact");
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => f?.classList.remove("impact"), 280);
    return;
  }
  if (type !== "finish" || latestResult) return;
  const c = drive.course,
    record = save.records[c.i],
    isBest = event.win && (!record.time || drive.time < record.time);
  latestResult = {
    ...event,
    isBest,
    time: drive.time,
    health: drive.health,
    i: c.i,
  };
  paused = true;
  clearInput();
  sound.drive(0, false, false);
  sound.fx(event.win ? "win" : "lost");
  save.coins += event.reward;
  if (event.win) {
    record.stars = Math.max(record.stars, event.stars);
    if (isBest) record.time = drive.time;
    save.parks++;
    desiredLevel = Math.min(9, c.i + 1);
    save.selected = desiredLevel;
  }
  persist();
  const f = flow;
  setTimeout(() => {
    if (f === flow && screen === "game" && latestResult) resultModal();
  }, 330);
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
  if (dialog === "settings" || dialog === "help" || dialog === "records") {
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
function showPause() {
  if (!drive || drive.status !== "run") return;
  pauseRun();
  openModal(
    "pause",
    modHeader("SÜRÜŞ OTURUMU", "Duraklatıldı.") +
      `<span class="paused-badge">${icon("flag", 13)}PARKUR ${pad(drive.course.i + 1)} &nbsp; / &nbsp; ${drive.course.name}</span><div class="stack"><button class="primary" data-action="resume">${icon("play", 14)}Sürüşe devam et</button><div class="two-buttons"><button class="secondary" data-action="retry">${icon("repeat", 15)}Tekrar dene</button><button class="secondary" data-action="settings">${icon("settings", 15)}Ayarlar</button></div><button class="ghost" data-action="quit">Ana menüye dön ${icon("arrow", 14)}</button></div>`,
  );
}
function resultModal() {
  const r = latestResult;
  if (!r) return;
  const final = r.i === 9 && r.win;
  const title = final
    ? "Kariyer tamamlandı!"
    : r.win
      ? r.stars === 3
        ? "Kusursuz park!"
        : "Park tamamlandı."
      : "Hasar sınırı.";
  openModal(
    "result",
    modHeader(
      `PARKUR ${pad(r.i + 1)}  /  ${courses[r.i].name.toLocaleUpperCase("tr-TR")}`,
      title,
      false,
    ) +
      `<div class="result-art" aria-label="${r.stars} yıldız">${r.win ? [1, 2, 3].map((n) => icon("star", 46, n <= r.stars ? "lit" : "")).join("") : icon("cone", 55)}</div>${!r.win ? `<p class="mod-desc" style="text-align:center;margin:-4px 0 15px">Araç devam edemiyor. ${r.reward} teselli kredisi kazandın.</p>` : ""}<div class="result-stats"><div><small>SÜRE</small><b>${formatTime(r.time)}</b></div><div><small>SAĞLAMLIK</small><b>${r.health} / 5</b></div><div><small>ÖDÜL</small><b class="reward">${icon("token", 15)}+${r.reward}</b></div></div>${r.win ? `<p class="record-note">${final ? "10 parkurun tamamı açık. Şimdi hedef 30 yıldız." : r.isBest ? "Yeni en iyi süre kaydedildi." : "Yıldızların ve kredilerin kaydedildi."}</p>` : ""}<div class="stack"><button class="primary" data-action="${r.win ? (final ? "careerDone" : "nextLevel") : "retry"}">${r.win ? (final ? "Sürücü karnesi" : "Sonraki parkur") : "Yeniden dene"}${icon("arrow", 16)}</button><div class="two-buttons"><button class="secondary" data-action="${r.win ? "retry" : "help"}">${icon(r.win ? "repeat" : "help", 14)}${r.win ? "Tekrar dene" : "Sürüş rehberi"}</button><button class="secondary" data-action="quit">${icon("home", 14)}Ana menü</button></div></div>`,
  );
}
function settingsModal(prepare = true) {
  if (prepare) prepareModal();
  const s = save.settings;
  const sw = (key, title, sub) =>
    `<div class="settings-row"><div><strong id="label-${key}">${title}</strong><small>${sub}</small></div><button class="switch" role="switch" aria-checked="${s[key]}" aria-labelledby="label-${key}" data-switch="${key}"></button></div>`;
  openModal(
    "settings",
    modHeader("TERMİNAL  /  TERCİHLER", "Ayarlar.") +
      sw("sfx", "Ses efektleri", "Motor, temas ve arayüz sesleri.") +
      sw("music", "Garaj radyosu", "Sentezlenmiş, hafif bir sürüş ritmi.") +
      `<div class="settings-row"><label for="volume">Ses düzeyi <small id="vol-value">%${Math.round(s.volume * 100)}</small></label><input id="volume" type="range" min="0" max="100" value="${Math.round(s.volume * 100)}"></div>` +
      sw(
        "overview",
        "Geniş kamera",
        "Takip yerine tüm parkuru üstten göster.",
      ) +
      `<button class="danger-link" data-action="askReset">Kariyer kaydını sıfırla…</button><div class="mod-actions"><button class="primary" data-action="close">Tamam ${icon("check", 15)}</button></div>`,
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
          "W / ↑ ileri, S / ↓ fren ve geri vites. A-D veya ← → ile hareket ederken dön. Mobilde aynı anda direksiyon ve pedala dokun.",
        ],
        [
          "target",
          "Çizgilerin içine park et.",
          "Aracın tamamını yeşil alana hizala. Boşluk ile fren yap ve yaklaşık bir saniye dur. Çoğu parkurda iki yönde de park edebilirsin.",
        ],
        [
          "trophy",
          "Hasarsız bitir, yıldızları topla.",
          "5 sağlamlık: 3 yıldız. 3–4 sağlamlık: 2 yıldız. 1–2 sağlamlık: 1 yıldız. Kredilerinle garajdaki diğer aracı aç.",
        ],
      ]
        .map(
          ([i, t, d]) =>
            `<div class="help-step"><span class="ico-box">${icon(i, 18)}</span><div><b>${t}</b><p>${d}</p></div></div>`,
        )
        .join(
          "",
        )}</div><div class="key-list"><div><kbd>SPACE</kbd>El freni</div><div><kbd>R</kbd>Tekrar başlat</div><div><kbd>C</kbd>Kamera</div><div><kbd>ESC</kbd>Duraklat</div></div><div class="mod-actions"><button class="primary" data-action="${latestResult ? "backResult" : "close"}">Anladım ${icon("check", 15)}</button></div>`,
    true,
  );
}
function recordsModal() {
  prepareModal();
  openModal(
    "records",
    modHeader("KARİYER  /  İSTATİSTİK", "Sürücü karnesi.") +
      `<div class="record-nums"><div><b>${completion(save)}/10</b>Tamamlanan</div><div><b>${starCount(save)}/30</b>Yıldız</div><div><b>${save.coins}</b>Kredi</div></div><div class="record-list">${courses.map((c, i) => `<div class="record-line"><span class="mono">${pad(i + 1)}</span><span>${c.name}</span>${uiStars(save.records[i].stars, 12)}<span class="mono time">${save.records[i].time ? formatTime(save.records[i].time) : "—"}</span></div>`).join("")}</div><div class="mod-actions"><button class="primary" data-action="close">Tamam ${icon("check", 15)}</button></div>`,
    true,
  );
}
function toggleCamera() {
  save.settings.overview = !save.settings.overview;
  persist();
  toast(save.settings.overview ? "Geniş kamera: tüm parkur" : "Takip kamerası");
  if (drive && screen === "game" && paused)
    view.render(drive, 0.1, save.settings.overview);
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
    view.render(drive, 1 / 60, save.settings.overview);
  }
}
function act(id) {
  switch (id) {
    case "start":
      startLevel();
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
    case "nextCar":
      garageIndex = 1 - garageIndex;
      drawPage(false);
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
        persist();
        closeDialog();
        drawPage(false);
        sound.fx("win");
        toast(c.name + " garajına eklendi ve seçildi.");
      }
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
      if (drive) startLevel(drive.course.i);
      break;
    case "nextLevel":
      if (latestResult?.win) startLevel(Math.min(9, latestResult.i + 1));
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
  drawPage();
  document.addEventListener("click", (e) => {
    let b = e.target.closest("button");
    if (!b || b.disabled || b.dataset.touch) return;
    sound.unlock();
    if (b.dataset.action !== "mute") sound.fx("tap");
    if (b.dataset.nav) {
      navigate(b.dataset.nav);
      return;
    }
    if (b.dataset.action) {
      act(b.dataset.action);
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
      garageIndex = Number(b.dataset.car);
      drawPage(false);
      return;
    }
    if (b.dataset.switch) {
      let k = b.dataset.switch;
      if (!["sfx", "music", "overview"].includes(k)) return;
      save.settings[k] = !save.settings[k];
      b.setAttribute("aria-checked", String(save.settings[k]));
      sound.apply();
      persist();
      if (drive && paused && k === "overview")
        view.render(drive, 0.2, save.settings.overview);
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "volume") {
      save.settings.volume = clamp(Number(e.target.value) / 100, 0, 1);
      $("#vol-value").textContent = "%" + e.target.value;
      sound.apply();
      persist();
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
        startLevel(drive.course.i);
      } else if (e.code === "KeyC") {
        e.preventDefault();
        toggleCamera();
      }
    } else if (
      screen === "home" &&
      e.key === "Enter" &&
      !e.repeat &&
      !e.target.closest("button,a,input,select")
    ) {
      e.preventDefault();
      startLevel();
    }
  });
  document.addEventListener("keyup", (e) => keySet.delete(e.code));
  document.addEventListener("pointerdown", (e) => {
    let b = e.target.closest("[data-touch]");
    if (!b || paused || screen !== "game" || dialog) return;
    e.preventDefault();
    sound.unlock();
    b.setPointerCapture(e.pointerId);
    touchMap.set(e.pointerId, b.dataset.touch);
    b.classList.add("down");
  });
  function release(e) {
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
}
init();
