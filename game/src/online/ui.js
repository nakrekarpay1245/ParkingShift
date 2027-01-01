// Online mode: screens, the race board and the glue between a session and the driving loop.
// Nothing here writes to the career save; the only stored things are a nickname (localStorage) and,
// for this tab only, the room to come back to after a reload (sessionStorage).
import { CARS, courses, formatTime } from "../course.js";
import { effectiveCar, defaultCarMod } from "../tuning.js";
import { parkCar } from "../park_fit.js";
import { S, esc } from "../state.js";
import { ib } from "../screens.js";
import { icon } from "../icons.js";
import { hostSession, joinSession } from "./session.js";
import { standings, readCode, cleanNick, MIN_PLAYERS, MAX_PLAYERS, MAX_COURSES, CODE_LENGTH } from "./match.js";
import * as transport from "./peer.js";
import { GHOST, packPose } from "./ghost.js";
import { FriendGhosts } from "./ghost_view.js";
import { TrapPlay } from "./trap_play.js";
import { disposeItemRoll } from "./roll_popup.js";
import { clockCredit, ITEMS } from "./items.js";

// build.mjs replaces the placeholder with a hash of the bundle: equal versions drive equal courses.
export const BUILD = globalThis.PARKSHIFT_BUILD || "__PS_BUILD__";
const NICK_KEY = "parkshift.online.v1";
const ROOM_KEY = "parkshift.relay.v1";
// The seat is also noted where a new tab can see it: phones often reopen an invite link in one.
const STALE = 5000, // a live tab refreshes its note more often than this
  FORGET = 30 * 60000;
const $ = (s) => document.querySelector(s);
const store = (area, key, value) => {
  try {
    const s = globalThis[area];
    if (value === undefined) return JSON.parse(s.getItem(key));
    if (value === null) s.removeItem(key);
    else s.setItem(key, JSON.stringify(value));
  } catch {
    return null; // private mode: a reload just starts over
  }
};

let api = null,
  session = null,
  run = null, // the course being driven: { matchId, k, busy, rolling }
  progress = { matchId: 0, k: 0, unused: 0 }, // parked here, maybe not yet confirmed by the host
  lastJoin = null,
  seat = null, // the record that takes our seat back
  drawn = "",
  syncTimer = 0,
  clock = 0,
  wakeLock = null,
  noted = 0,
  attempt = 0, // changes on every retry, so that the others restart my ghost
  poseAt = 0,
  stood = "";
const friends = new FriendGhosts();
let traps = null; // items and traps (built in init, once the game hands over its hooks)
const form = { nick: cleanNick(store("localStorage", NICK_KEY)?.nick ?? ""), code: "" };
if (!store("localStorage", NICK_KEY)) form.nick = "";

export const racing = () => Boolean(run);
export const locked = () => Boolean(run && session?.state && session.now() < session.state.startAt);

// ---- Share link ----
/** This page, or the page framing it when the game sits in a srcdoc iframe (the repository's shell). */
function webWindow() {
  let w = window;
  try {
    while (!/^https?:$/.test(w.location.protocol) && w.parent !== w) w = w.parent;
    void w.location.href;
  } catch {
    return window;
  }
  return w;
}
export const shareLink = (code) => {
  const { protocol, origin, pathname } = webWindow().location;
  return /^https?:$/.test(protocol) ? `${origin}${pathname}#oda=${code}` : "";
};
const linkCode = () => readCode(/[#&]oda=([^&]*)/.exec(webWindow().location.hash)?.[1]);
function setHash(code) {
  const w = webWindow();
  try {
    w.history.replaceState(w.history.state, "", w.location.pathname + w.location.search + (code ? `#oda=${code}` : ""));
  } catch {
    /* a frame may forbid it; the link is only a convenience */
  }
}

// ---- Session ----
async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => (wakeLock = null));
    } else if (!on) {
      await wakeLock?.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}
function changed() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 0); // never re-enter the physics step that reported a finish
}
function remember() {
  form.nick = cleanNick($("#relay-nick")?.value ?? form.nick);
  store("localStorage", NICK_KEY, { nick: form.nick });
}
function host() {
  drop();
  remember();
  lastJoin = null;
  session = hostSession({ nick: form.nick, build: BUILD, courses, courseIds: courses.map((c) => c.id), carIds: CARS.map((c) => c.id), transport, onChange: changed });
  listenForTraps();
  keepAwake(true);
  redraw();
}
function join(code, saved = null) {
  drop();
  lastJoin = code;
  session = joinSession({ code, nick: saved?.nick || form.nick, build: BUILD, transport, onChange: changed, saved, onSave: (r) => ((seat = r), note()) });
  listenForTraps();
  keepAwake(true);
  redraw();
}
function listenForTraps() {
  const mine = session;
  mine.onTrapNews = (m) => session === mine && traps.news(m, mine, run);
}
function submitJoin() {
  remember();
  const typed = $("#relay-code")?.value ?? form.code;
  const code = readCode(typed);
  form.code = typed;
  if (!code) {
    api.sound.fx("deny");
    return api.toast(`Kod ${CODE_LENGTH} harf veya rakamdır`, "lock");
  }
  setHash(code);
  join(code, leftSeat(code));
}
function note() {
  if (!seat || !session || session.status === "closed") return;
  noted = Date.now();
  store("sessionStorage", ROOM_KEY, seat);
  store("localStorage", ROOM_KEY, { ...seat, seen: noted });
}
function forget() {
  // Another tab may own the shared note by now; only remove our own.
  if (seat && store("localStorage", ROOM_KEY)?.token === seat.token) store("localStorage", ROOM_KEY, null);
  store("sessionStorage", ROOM_KEY, null);
}
/** The seat left behind by a tab of ours that is gone (closed, or asleep). */
function leftSeat(code) {
  const kept = store("localStorage", ROOM_KEY),
    age = Date.now() - kept?.seen;
  return kept?.code === code && age > STALE && age < FORGET ? kept : null;
}
/** Ends the session, if any, without drawing anything. */
function drop() {
  friends.clear();
  traps?.course();
  traps?.match(0); // another room counts its matches and traps from the start again
  session?.leave();
  session = null;
  run = null;
  progress = { matchId: 0, k: 0, unused: 0 };
  disposeItemRoll(); // the machine lives as long as the room
  clearTimeout(syncTimer);
  forget();
  seat = null;
  keepAwake(false);
}
export function leave() {
  const fromGame = Boolean(run);
  drop();
  setHash("");
  form.code = "";
  api.closeDialog();
  if (fromGame || api.screen() !== "online") api.go("online");
  else redraw();
}

// ---- The race ----
function loadCourse() {
  const { state, self } = session;
  const course = courses.find((c) => c.id === state.courses[run.k]);
  const car = CARS.find((c) => c.id === self.cars[run.k]) || CARS[0];
  run.busy = false;
  run.rolling = 0;
  friends.clear(); // the previous course's ghosts go with it
  traps.course(); // and its traps, and whatever was wrong with the car
  attempt = Math.max(attempt + 1, Date.now() % 1e9);
  poseAt = 0;
  api.load(course, parkCar(effectiveCar(car, defaultCarMod())));
  const hud = $(".hud");
  $("#gameframe")?.classList.add("relay-on");
  hud?.insertAdjacentHTML("beforeend", `<div class="relay" id="relay-board" aria-label="Sıralama"></div><div class="relay-count" id="relay-count" role="status" hidden></div>`);
  traps.mount();
  board();
  api.fit();
  if (!locked()) api.toast(`${run.k + 1}/${state.courses.length} · ${car.name}`, "car");
}
function sync() {
  if (!session) return;
  const { state, status } = session;
  if (status === "closed") {
    // After a lost connection a reload may still find the seat.
    if (session.reason === "replaced") store("sessionStorage", ROOM_KEY, null);
    else if (!["lost", "network", "timeout"].includes(session.reason)) forget();
    keepAwake(false);
    return show();
  }
  const me = session.self;
  if (state?.phase !== "race" || !me || me.left) return show();
  if (progress.matchId !== state.matchId) progress = { matchId: state.matchId, k: 0, unused: 0 };
  // Courses parked but not yet confirmed (offline, or before a reload) are not driven again.
  progress.k = Math.max(progress.k, me.done.length, session.parked?.() || 0);
  if (run && run.matchId !== state.matchId) run = null;
  if (progress.k >= state.courses.length) {
    if (run?.busy) return board(); // let the last celebration finish
    return show();
  }
  if (!run) {
    run = { matchId: state.matchId, k: progress.k, busy: false };
    api.closeDialog();
    return loadCourse();
  }
  board();
  refreshGhosts();
}
/** Back to (or repaint) the online page: lobby, waiting, standings or an error. */
function show() {
  if (run || session?.state?.phase === "results") api.clearToast();
  friends.clear();
  traps.course();
  if (run) {
    run = null;
    api.closeDialog();
    api.go("online");
  } else if (api.screen() === "online") {
    if (page() !== drawn) redraw();
  } else if (!session || session.status === "closed" || session.state?.phase !== "lobby") {
    api.closeDialog();
    api.go("online");
  }
}
function redraw() {
  if (api.screen() === "online") api.drawPage(false); // in place: keep the scroll, no entrance animation
  else api.go("online");
}

/** Called by the game instead of any career bookkeeping. */
export function onFinish(event) {
  if (!run || run.busy) return;
  const mine = run;
  mine.busy = true;
  const total = session.state.courses.length;
  if (event.win) {
    progress.k = mine.k + 1;
    // What the last machine did not use of its pause goes back on the clock with this finish.
    session.finish(mine.k, progress.unused);
    progress.unused = 0;
    friends.clear(); // I have moved on: the friends still on this course are out of my sight
    api.redraw();
    api.sound.fx("parked");
    api.sound.fx("win");
    api.toast(progress.k < total ? `Parkur ${progress.k}/${total} tamam!` : "Bitirdin!", "check");
    traps.course();
    setTimeout(async () => {
      if (run !== mine) return;
      if (progress.k < total) {
        // The popup: what this course won me. The clock stands still meanwhile.
        mine.rolling = session.now();
        board();
        const shown = await traps.reveal(session, mine.matchId, mine.k, { simGear: Boolean(api.drive()?.simGear) });
        if (run !== mine) return;
        progress.unused = Math.round(ITEMS.popupMs - shown);
        mine.k = progress.k;
        loadCourse();
      } else {
        run.busy = false;
        sync();
      }
    }, 1200);
  } else {
    api.sound.fx("lost");
    api.toast("Olmadı, baştan! Süre işliyor", "retry");
    setTimeout(() => run === mine && loadCourse(), 1500);
  }
}
export function retry() {
  if (run && !run.busy) loadCourse();
}
/** E, Q (G with manual gears) or the item button. */
export function useItem() {
  if (run && session) traps.use(session, run, api.drive(), locked());
}
/** A mine: let the car fly, then the same course from its start. The clock never stopped. */
function blownUp(ms) {
  const mine = run;
  mine.busy = true;
  setTimeout(() => {
    if (run !== mine) return;
    loadCourse();
    api.toast("Baştan! Süre işliyor", "retry");
  }, ms);
}

const flag = (p, total) =>
  p.done.length >= total ? icon("check", 14) : p.left ? icon("close", 14) : `${p.done.length + 1}/${total}`;
function board() {
  const el = $("#relay-board");
  if (!el || !session?.state) return;
  const { state } = session,
    total = state.courses.length;
  // Popups are not race time: they are taken out, and the clock stands while one is up.
  const secs = Math.max(0, ((run?.rolling || session.now()) - state.startAt - clockCredit(run?.k ?? 0, total) + session.skipped() + (run?.rolling ? 0 : progress.unused)) / 1000);
  const head = `<li class="head">${session.status === "reconnecting" ? `${icon("retry", 14)}<span>Bağlanıyor…</span>` : `${icon("clock", 14)}<span>${formatTime(secs)}</span>`}</li>`;
  const rows = standings(state.players, total)
    .map((p, i) => `<li class="${p.id === session.me ? "me" : ""} ${p.left || !p.on ? "off" : ""}"><b>${i + 1}</b><span>${esc(p.nick)}</span><em>${flag(p, total)}</em></li>`)
    .join("");
  const html = `<ol>${head}${rows}</ol>`;
  if (el._v !== html) {
    el._v = html;
    el.innerHTML = html;
  }
}

/** Screen rectangle of some world points, or null when they are behind the camera. */
function bounds(points) {
  const at = points.map((p) => S.view.screenPoint?.(...p)).filter(Boolean);
  if (!at.length) return null;
  const xs = at.map((p) => p.x),
    ys = at.map((p) => p.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
const corners = (x, y, z, h, w, l, heights) =>
  heights.flatMap((dy) =>
    [-1, 1].flatMap((i) => [-1, 1].map((j) => [x + (Math.cos(h) * i * w) / 2 + (Math.sin(h) * j * l) / 2, y + dy, z - (Math.sin(h) * i * w) / 2 + (Math.cos(h) * j * l) / 2])),
  );
/** The board steps aside whenever the car or the goal would be behind it. */
function tuck(drive) {
  const el = $("#relay-board");
  if (!el) return;
  const box = el.firstElementChild?.getBoundingClientRect();
  if (!box) return;
  const g = drive.course.goal;
  const hit = [
    bounds(corners(drive.x, drive.y, drive.z, drive.h, drive.car.width, drive.car.length, [0, 1.6])),
    bounds(corners(g.x, g.y, g.z, g.h, g.width, g.length, [0])),
  ].some((r) => r && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top);
  el.classList.toggle("tuck", hit);
}

/** Every animation frame while racing. */
export function frame(drive) {
  if (!run || !session?.state) return;
  const left = session.state.startAt - session.now();
  if (globalThis.PARKSHIFT_TEST) globalThis.PARKSHIFT_TEST.startsAt = Date.now() + left; // this device's start instant
  const el = $("#relay-count");
  if (el) {
    const text = left > 0 ? String(Math.ceil(left / 1000)) : left > -900 ? "BAŞLA!" : "";
    if (el.textContent !== text) {
      el.textContent = text;
      el.hidden = !text;
      if (text) api.sound.fx(left > 0 ? "count" : "go");
    }
  }
  const now = performance.now();
  if (now - clock > 100) {
    clock = now;
    board();
  }
  tuck(drive);
  sendPose(drive);
  showGhosts(drive);
  traps.frame(session, run, drive, locked());
}
/** Tell the host where I am this very moment, ahead of a trap message. */
function freshPose(drive) {
  poseAt = 0;
  sendPose(drive);
}

// ---- Friends' ghosts ----
function sendPose(drive) {
  if (!run || !session?.state) return;
  const now = performance.now();
  const place = `${drive.x.toFixed(2)},${drive.z.toFixed(2)},${drive.h.toFixed(2)}`;
  if (now - poseAt < (place === stood ? GHOST.sendStill : GHOST.sendMoving) - 4) return;
  poseAt = now;
  stood = place;
  session.sendPose(packPose(session.state.matchId, run.k, attempt, session.now() - session.state.startAt, drive));
}
/** While the driving loop stands still (a failed course), a friend who moves on must still vanish. */
function refreshGhosts() {
  const drive = api.drive();
  if (!run || !session?.state || !drive || drive.status === "run") return;
  showGhosts(drive);
  api.redraw();
}
function showGhosts(drive) {
  const view = api.view(),
    state = session.state;
  if (!view) return;
  if (S.save.settings.friendGhosts === false) {
    friends.clear();
    if (globalThis.PARKSHIFT_TEST) Object.assign(PARKSHIFT_TEST, { ghosts: [], ghostMeshes: 0 });
    return;
  }
  // None once I have parked this course (I have moved on), and none while my picture of the room is stale.
  const here = session.status === "ok" && progress.k <= run.k;
  const list = (here ? session.ghosts.ghosts({ players: state.players, me: session.me, k: run.k, now: Date.now() }) : [])
    .map((g) => ({ ...g, car: parkCar(effectiveCar(CARS.find((c) => c.id === g.carId) || CARS[0], defaultCarMod())) }));
  const goal = drive.course.goal;
  const before = globalThis.PARKSHIFT_TEST && performance.now();
  const shown = friends.update(view, drive, list, [
    bounds(corners(drive.x, drive.y, drive.z, drive.h, drive.car.width, drive.car.length, [0, 1.6])),
    bounds(corners(goal.x, goal.y, goal.z, goal.h, goal.width, goal.length, [0])),
  ]);
  if (globalThis.PARKSHIFT_TEST)
    Object.assign(PARKSHIFT_TEST, {
      ghosts: shown.map(({ car, ...g }) => ({ ...g, carId: car.id, width: car.width, length: car.length })),
      ghostCost: performance.now() - before,
      ghostAt: Date.now(), // when these positions were worked out
      ghostMeshes: view.scene?.children.filter((o) => o.name === "friend-ghost" && o.visible).length ?? 0,
    });
}

// ---- Screens ----
const WHY = {
  "not-found": "Oda bulunamadı. Kodu kontrol et; oda sahibinin oyunu açık olmalı.",
  full: `Oda dolu (${MAX_PLAYERS}/${MAX_PLAYERS}).`,
  running: "Bu odada yarış sürüyor. Bitince tekrar dene.",
  version: "Oyun sürümleri farklı. İkiniz de sayfayı yenileyip tekrar deneyin.",
  timeout: "Odaya ulaşılamadı. Oda sahibinin ekranı kapalı olabilir ya da bu ağ doğrudan bağlantıya izin vermiyor.",
  network: "Bağlantı kurulamadı. İnternetini kontrol et.",
  "host-left": "Oda sahibi ayrıldı.",
  lost: "Oda sahibiyle bağlantı koptu.",
  replaced: "Bu oda başka bir sekmede açıldı.",
};
const top = (title) => `<header class="top">${ib("left", "Geri", 'data-relay="back"', "back")}<h1>${title}</h1></header>`;
const wrap = (title, body) => `<section class="screen relay-page">${top(title)}<div class="scroll"><div class="sheet wide">${body}</div></div></section>`;
const btn = (action, ic, label, cls = "", attrs = "") => `<button class="btn big ${cls}" data-relay="${action}" ${attrs}>${icon(ic, 28)}${label}</button>`;

function ranking(state) {
  const total = state.courses.length;
  return `<ol class="relay-list ranks">${standings(state.players, total)
    .map((p, i) => {
      const done = p.done.length >= total;
      const value = done ? formatTime((p.done[total - 1] - clockCredit(total, total)) / 1000) : `${p.done.length}/${total} parkur`;
      const note = p.left ? "ayrıldı" : !p.on && !done ? "bağlantı yok" : "";
      return `<li class="${p.id === session.me ? "me" : ""} ${p.left ? "off" : ""}"><b>${i + 1}</b>${i === 0 && done ? icon("trophy", 26) : ""}<span>${esc(p.nick)}${note ? `<small>${note}</small>` : ""}</span><em>${value}</em></li>`;
    })
    .join("")}</ol>`;
}
function menu() {
  return wrap(
    "Online",
    `<p class="relay-lead">Park bayrağı: arkadaşlarınla aynı parkurları art arda park et.</p>
    <label class="field">Takma ad<input type="text" id="relay-nick" maxlength="12" autocomplete="off" value="${esc(form.nick)}" placeholder="Oyuncu"></label>
    ${btn("host", "plus", "Oda kur", "go wide")}
    <div class="join"><label class="field">Oda kodu<input type="text" id="relay-code" class="code-input" lang="en" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(form.code)}" placeholder="ABCDE"></label>${btn("join", "right", "Katıl", "yes")}</div>
    <p class="note">İnternet gerekir. Odadakiler ve bağlantı hizmeti IP adresini görebilir; kişisel veri toplanmaz. Online sonuçlar kariyerini değiştirmez.</p>`,
  );
}
function lobby() {
  const { state } = session,
    host = session.role === "host",
    link = shareLink(session.code),
    ready = state.players.filter((p) => p.on).length;
  const rule = (value, label) =>
    `<button class="chip ${state.rule === value ? "on" : ""}" data-relay="rule" data-value="${value}" aria-pressed="${state.rule === value}" ${host ? "" : "disabled"}>${label}</button>`;
  const step = (d, label) => (host ? `<button class="chip" data-relay="count" data-value="${d}" aria-label="${label}">${d > 0 ? "+" : "−"}</button>` : "");
  return wrap(
    "Lobi",
    `${session.status === "reconnecting" ? `<p class="relay-warn" role="status">Bağlantı koptu, yeniden bağlanılıyor…</p>` : ""}
    <p class="relay-code" lang="en" aria-label="Oda kodu">${session.code}</p>
    ${host ? (link ? `<div class="share"><input type="text" id="relay-link" readonly value="${esc(link)}" aria-label="Davet bağlantısı"><button class="btn yes" data-relay="share">Paylaş</button></div>` : `<p class="note">Arkadaşların bu kodu yazarak katılır.</p>`) : ""}
    <h3>Oyuncular ${state.players.length}/${MAX_PLAYERS}</h3>
    <ul class="relay-list">${state.players.map((p) => `<li class="${p.id === session.me ? "me" : ""} ${p.on ? "" : "off"}"><span>${esc(p.nick)}${p.on ? "" : "<small>bağlantı yok</small>"}</span>${p.id === state.players[0].id ? "<em>oda sahibi</em>" : ""}</li>`).join("")}</ul>
    <div class="setting"><b>Parkur sayısı</b><div class="row">${step(-1, "Azalt")}<output id="relay-count-out">${state.count}</output>${step(1, "Artır")}</div></div>
    <div class="setting"><b>Araç kuralı</b><div class="chips">${rule("same", "Aynı araç")}${rule("diff", "Farklı araçlar")}</div></div>
    <p class="note">${state.rule === "same" ? "Her parkurda herkese aynı rastgele araç." : "Her parkurda herkese ayrı rastgele araç."}</p>
    <p class="note">Parkur bitince tuzak kazanabilirsin: Buz, Yağ, Çivi, Mayın. E veya Q ile (dokunmatikte düğmeyle) arabanın olduğu yere kur.</p>
    ${host ? `${btn("start", "play", "Başlat", "go wide", ready < MIN_PLAYERS ? "disabled" : "")}${ready < MIN_PLAYERS ? `<p class="note">En az ${MIN_PLAYERS} oyuncu gerekir.</p>` : ""}` : `<p class="relay-warn" role="status">Oda sahibinin başlatması bekleniyor…</p>`}`,
  );
}
function page_() {
  if (!session) return menu();
  const { status, reason, state } = session;
  if (status === "closed") {
    const results = state && state.phase !== "lobby";
    const why = WHY[reason] || "Bağlantı kapandı.";
    return wrap(
      "Online",
      `<p class="relay-warn" role="alert">${why}</p>${reason === "version" && session.hostBuild ? `<p class="note">Sen: ${esc(BUILD.slice(0, 6))} · Oda: ${esc(session.hostBuild.slice(0, 6))}</p>` : ""}${results ? `<h3>Son durum</h3>${ranking(state)}` : ""}
      <div class="row">${lastJoin && !["replaced", "host-left"].includes(reason) ? btn("again", "retry", "Tekrar dene", "yes") : ""}${btn("leave", "left", "Geri dön")}</div>`,
    );
  }
  if (status === "connecting" || !state) return wrap("Online", `<p class="relay-warn" role="status">Bağlanıyor…</p>${btn("leave", "close", "Vazgeç", "wide")}`);
  if (state.phase === "lobby") return lobby();
  const lost = status === "reconnecting" ? `<p class="relay-warn" role="status">Bağlantı koptu, yeniden bağlanılıyor…</p>` : "";
  if (state.phase === "results") {
    const winner = standings(state.players, state.courses.length)[0];
    const won = winner.done.length >= state.courses.length;
    return wrap(
      "Sonuçlar",
      `${lost}<h3>${won ? (winner.id === session.me ? "Kazandın!" : `Kazanan: ${esc(winner.nick)}`) : "Yarış bitti"}</h3>${ranking(state)}
      ${session.role === "host" ? btn("rematch", "retry", "Rövanş", "go wide") : `<p class="note">Rövanşı oda sahibi başlatır.</p>`}${btn("askLeave", "left", "Odadan çık", "wide")}`,
    );
  }
  return wrap(
    "Yarış sürüyor",
    `${lost}<h3>${progress.k >= state.courses.length ? "Bitirdin! Diğerleri bekleniyor…" : "Bekleniyor…"}</h3>${ranking(state)}
    ${session.role === "host" ? btn("end", "check", "Yarışı bitir", "wide") : ""}${btn("askLeave", "left", "Odadan çık", "wide")}`,
  );
}
export function page() {
  return page_();
}
/** app.js calls this after painting the page. */
export function painted() {
  drawn = page_();
}

const head = (title) => `<div class="sheet-head"><h2 id="modal-title">${title}</h2></div>`;
export const pauseBody = () =>
  `${head("Mola")}<p class="sheet-sub">Online yarışta süre durmaz!</p>
  <button class="play huge" data-action="resume" aria-label="Sürüşe devam et">${icon("play", 56)}</button>
  <div class="icon-row">${ib("retry", "Parkuru baştan al", 'data-action="retry"')}${ib("help", "Nasıl oynanır?", 'data-action="help"')}${ib("gear", "Ayarlar", 'data-action="settings"')}${ib("home", "Odadan çık", 'data-relay="askLeave"')}</div>`;

async function share() {
  const link = shareLink(session.code);
  try {
    if (navigator.share && document.documentElement.classList.contains("is-touch")) return await navigator.share({ title: "PARKSHIFT", text: `Park bayrağı! Oda kodu: ${session.code}`, url: link });
    await navigator.clipboard.writeText(link);
    api.toast("Bağlantı kopyalandı", "check");
  } catch (e) {
    if (e?.name === "AbortError") return;
    $("#relay-link")?.select();
    api.toast("Bağlantıyı elle kopyala", "help");
  }
}

export function click(action, el) {
  const value = el?.dataset.value;
  if (action === "host") {
    if (navigator.onLine === false) return api.toast("Online mod internet ister", "lock");
    host();
  } else if (action === "join") {
    if (navigator.onLine === false) return api.toast("Online mod internet ister", "lock");
    submitJoin();
  } else if (action === "again") join(lastJoin, seat?.code === lastJoin ? seat : null);
  else if (action === "back") {
    if (!session) api.go("home");
    else if (session.status === "ok" && session.state?.players.length > 1) click("askLeave");
    else leave();
  } else if (action === "askLeave") {
    api.pause();
    api.openModal(
      "leave",
      `${head("Odadan çık?")}<p class="sheet-sub">${session?.role === "host" ? "Oda herkes için kapanır." : "Yarıştan ayrılırsın."}</p><div class="row">${btn("leave", "check", "Çık", "go")}${btn("stay", "close", "Kal")}</div>`,
    );
  } else if (action === "stay") {
    api.closeDialog();
    if (run) api.showPause();
  } else if (action === "leave") leave();
  else if (action === "share") share();
  else if (action === "start") session?.start?.();
  else if (action === "rematch") session?.rematch?.();
  else if (action === "end") session?.endRace?.();
  else if (action === "rule") session?.setSettings?.({ rule: value });
  else if (action === "count") {
    const next = session.state.count + Number(value);
    if (next >= 1 && next <= MAX_COURSES) session.setSettings?.({ count: next });
  }
}

function openLink() {
  const code = linkCode();
  if (!code || (session && session.status !== "closed" && session.code === code)) return false;
  form.code = code;
  const kept = leftSeat(code);
  drop();
  // A known nickname joins at once; a newcomer types one first.
  if (kept) join(code, kept);
  else if (form.nick) join(code);
  else api.go("online");
  return true;
}

export function init(hooks) {
  api = hooks;
  traps = new TrapPlay({ api, freshPose, restart: blownUp });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.repeat && ["relay-nick", "relay-code"].includes(e.target.id)) {
      e.preventDefault();
      click(e.target.id === "relay-code" || readCode($("#relay-code")?.value) ? "join" : "host");
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "relay-code") form.code = e.target.value;
    if (e.target.id === "relay-nick") form.nick = e.target.value;
  });
  setInterval(() => Date.now() - noted >= 2000 && note(), 1000);
  // A pause sheet stops the frames but the car is still on the course. A hidden or locked page stays
  // quiet, and its ghost fades out for the others.
  // Checked twice per period: a timer that fires a millisecond early must not double the silence.
  setInterval(() => {
    const drive = run && progress.k <= run.k && api.drive(); // not once I have parked this course
    if (drive && !document.hidden && performance.now() - poseAt >= GHOST.sendStill) sendPose(drive);
  }, GHOST.sendStill / 2);
  const wake = () => {
    if (document.hidden || !session) return;
    session.wake?.();
    if (session.status !== "closed") keepAwake(true);
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("pageshow", wake);
  window.addEventListener("beforeunload", (e) => {
    if (session?.role === "host" && session.state?.players.length > 1) e.preventDefault();
  });
  // A closing host says goodbye; a closing guest does not, so that a reload can take its seat back.
  window.addEventListener("pagehide", (e) => {
    if (!e.persisted && session?.role === "host") session.leave();
  });
  try {
    webWindow().addEventListener("hashchange", openLink);
  } catch {
    /* no access to the framing page */
  }
  const saved = store("sessionStorage", ROOM_KEY);
  const code = linkCode();
  if (saved?.code && readCode(saved.code) && (!code || code === saved.code)) {
    form.code = saved.code;
    join(saved.code, saved);
  } else openLink();
}
