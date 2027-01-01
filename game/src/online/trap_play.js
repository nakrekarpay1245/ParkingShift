// My side of the party game while I drive: the item in hand, laying it, running into other players'
// traps and everything that shows and sounds. The host has the last word on items and traps.
import { icon } from "../icons.js";
import { S, esc } from "../state.js";
import { afflict } from "../trap_fx.js";
import { ITEMS, TRAPS, zoneProblem, touches } from "./items.js";
import { TrapView } from "./trap_view.js";
import { GHOST_COLORS } from "./ghost_view.js";
import { showItemRoll, slotInner, abortItemRoll, prepareItemRoll } from "./roll_popup.js";

const REFUSED = {
  start: "Start alanına tuzak kurulamaz",
  goal: "Park yerine tuzak kurulamaz",
  outside: "Buraya tuzak kurulamaz",
  moving: "Hareketli zemine tuzak kurulamaz",
};
const $ = (s) => document.querySelector(s);

export class TrapPlay {
  /** `api` is the game's (sound, toast, view); `freshPose(drive)` tells the host where I am right now. */
  constructor({ api, freshPose, restart }) {
    Object.assign(this, { api, freshPose, restart });
    this.view = new TrapView();
    this.matchId = 0;
    this.mine = new Set(); // traps that have already hit me this match
    this.inHand = null; // what the HUD last showed in my hand
    this.turn = 0; // changes with every course, so that a late roll is not shown elsewhere
    this.course();
  }

  /** A fresh attempt at a course: nothing clings to the car. */
  course() {
    this.turn++;
    abortItemRoll();
    this.view.clear();
    // Frost, smears and countdown chips do not outlive the attempt they belong to.
    $("#gameframe")?.classList.remove("fx-ice", "fx-oil");
    $("#trap-status")?.replaceChildren();
    this.slipping = new Set(); // oil I am in or have just left: it keeps me loose while I stay on it
    this.seen = new Set();
    this.pending = 0;
    this.drawn = "";
    this.status = "";
    this.last = 0;
  }

  match(matchId) {
    if (matchId === this.matchId) return;
    this.matchId = matchId;
    this.mine.clear();
    this.inHand = null;
  }

  held(session) {
    return session?.inv.m === session?.state?.matchId ? session.inv.item : null;
  }

  /** E, Q or the button. */
  use(session, run, drive, locked) {
    if (!run || run.busy || !drive || drive.status !== "run" || drive.blown) return;
    const no = (text) => {
      this.api.sound.fx("deny");
      this.api.toast(text, "lock");
      return false;
    };
    if (locked) return no("Yarış henüz başlamadı");
    const item = this.held(session);
    if (!item) return no("Elinde eşya yok");
    if (this.pending && performance.now() - this.pending < 2500) return;
    if (session.status !== "ok") return no("Bağlantı yok, eşya sende kaldı");
    if (drive.airborne) return no("Havadayken kurulamaz");
    const why = zoneProblem(drive.course, drive.x, drive.y, drive.z);
    if (why) return no(REFUSED[why]);
    this.pending = performance.now();
    this.freshPose(drive);
    if (!session.place(run.k, { x: drive.x, y: drive.y, z: drive.z, h: drive.h })) {
      this.pending = 0;
      return no("Bağlantı yok, eşya sende kaldı");
    }
    return true;
  }

  /** What the host tells: someone ran into a trap, or mine was refused. */
  news(m, session, run) {
    if (m.t === "no") {
      this.pending = 0;
      this.api.sound.fx("deny");
      return this.api.toast(REFUSED[m.why] ? `${REFUSED[m.why]}. Eşya sende` : "Tuzak kurulamadı, eşya sende", "lock");
    }
    const t = TRAPS[m.kind];
    if (!t || !session.state) return;
    const who = session.state.players.find((p) => p.id === m.by)?.nick || "Biri";
    if (m.owner === session.me) {
      this.api.sound.fx("quest");
      this.api.toast(`${who} ${t.cry}! (senin tuzağın)`, t.icon);
    }
    if (run && run.k === m.k && m.by !== session.me) {
      this.view.burst(m.kind, m.x, m.y, m.z, this.still);
      if (m.owner !== session.me) this.api.sound.fx("hit" + m.kind[0].toUpperCase() + m.kind.slice(1));
    }
  }

  /** Every animation frame of a course. */
  frame(session, run, drive, locked) {
    const now = performance.now(),
      dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    const { state } = session;
    this.match(state.matchId);
    const time = session.now();
    const colorOf = (id) => {
      const i = state.players.findIndex((p) => p.id === id);
      return { color: GHOST_COLORS[Math.max(0, i) % GHOST_COLORS.length], who: state.players[i]?.nick || "Biri" };
    };
    const list = state.traps
      .filter((t) => t.k === run.k && t.until > time)
      .map((t) => ({
        ...t,
        ...colorOf(t.owner),
        own: t.owner === session.me,
        spent: t.hit.includes(session.me) || this.mine.has(t.id),
        left: t.until - time,
        life: t.until - t.born,
        age: time - t.born,
      }));

    for (const t of list) {
      if (this.seen.has(t.id)) continue;
      this.seen.add(t.id);
      if (t.age < 1500) this.api.sound.fx("drop" + t.kind[0].toUpperCase() + t.kind.slice(1));
      if (t.own) {
        this.pending = 0;
        if (t.age < 3000) this.api.toast(`${TRAPS[t.kind].name} tuzağı kuruldu!`, TRAPS[t.kind].icon);
      }
    }

    if (!locked && !run.busy && drive.status === "run" && !drive.blown)
      for (const t of list) {
        // Never my own, not while it is still falling.
        if (t.own || t.age < ITEMS.armMs) continue;
        const contact = touches(drive, drive.car, t);
        if (!contact) continue;
        if (!t.spent) this.hit(session, run, drive, t, contact);
        else if (this.slipping.has(t.id)) afflict(drive, "oil");
        if (drive.blown) break;
      }

    this.view.update(this.api.view(), list, dt);
    const fx = drive.trapFx;
    this.view.tyre(this.api.view(), fx?.flat > 0 ? fx.side : 0);
    this.hud(session, drive);
    if (globalThis.PARKSHIFT_TEST)
      Object.assign(globalThis.PARKSHIFT_TEST, {
        traps: list.map(({ id, kind, x, z, own, spent, left, who, color }) => ({ id, kind, x, z, own, spent, left, who, color })),
        held: this.held(session),
        effects: { ice: fx?.ice || 0, oil: fx?.oil || 0, flat: fx?.flat || 0, side: fx?.side || 0, blown: Boolean(drive.blown) },
      });
  }

  get still() {
    return Boolean(S.save.settings.reducedMotion);
  }

  hit(session, run, drive, trap, { side }) {
    const t = TRAPS[trap.kind];
    this.mine.add(trap.id);
    if (trap.kind === "oil") this.slipping.add(trap.id);
    this.freshPose(drive);
    session.hit(trap.id);
    afflict(drive, trap.kind, side);
    this.api.sound.fx("hit" + trap.kind[0].toUpperCase() + trap.kind.slice(1));
    navigator.vibrate?.(trap.kind === "mine" ? [120, 50, 200] : 60);
    this.view.burst(trap.kind, trap.kind === "mine" ? trap.x : drive.x, drive.y, trap.kind === "mine" ? trap.z : drive.z, this.still);
    const view = this.api.view();
    if (view && "shake" in view && !this.still) view.shake = trap.kind === "mine" ? 2.4 : trap.kind === "spikes" ? 1 : 0.4;
    this.word(t.word, trap.kind);
    this.api.toast(`${t.name} tuzağı! Kuran: ${trap.who}`, t.icon);
    if (trap.kind === "mine") this.restart(t.secs * 1000);
  }

  /** The big comic word. */
  word(text, kind) {
    const frame = $("#gameframe");
    if (!frame) return;
    frame.querySelectorAll(".trap-word, .trap-flash").forEach((el) => el.remove());
    frame.insertAdjacentHTML("beforeend", `<div class="trap-flash ${kind}" aria-hidden="true"></div><div class="trap-word ${kind}" role="status">${text}</div>`);
    const added = [...frame.querySelectorAll(".trap-word, .trap-flash")];
    setTimeout(() => added.forEach((el) => el.remove()), kind === "mine" ? 1500 : 1100);
  }

  /** The item button and what is wrong with the car. */
  hud(session, drive) {
    const item = this.held(session),
      slot = $("#item-slot");
    this.inHand = item;
    if (slot && this.drawn !== String(item)) {
      this.drawn = String(item);
      slot.hidden = !item;
      slot.innerHTML = slotInner(item, drive.simGear);
      slot.setAttribute("aria-label", item ? `${TRAPS[item].name} tuzağını kur` : "");
    }
    const fx = drive.trapFx,
      chips = [];
    const chip = (kind, text, secs) => chips.push(`<span class="${kind}">${icon(TRAPS[kind].icon, 22)}${esc(text)} <b>${Math.ceil(secs)}</b></span>`);
    if (fx?.ice > 0) chip("ice", "Buz: yavaş", fx.ice);
    if (fx?.oil > 0) chip("oil", "Yağ: kaygan", fx.oil);
    if (fx?.flat > 0) chip("spikes", `Patlak: ${fx.side > 0 ? "sol" : "sağ"}`, fx.flat);
    const html = chips.join("");
    const box = $("#trap-status");
    if (box && this.status !== html) {
      this.status = html;
      box.innerHTML = html;
    }
    const frame = $("#gameframe");
    frame?.classList.toggle("fx-ice", Boolean(fx?.ice > 0));
    frame?.classList.toggle("fx-oil", Boolean(fx?.oil > 0));
  }

  /** The HUD pieces of a freshly mounted course. */
  mount() {
    $(".hud-br")?.insertAdjacentHTML("afterbegin", `<button class="item-slot" id="item-slot" data-touch="item" hidden></button>`);
    $(".hud-tc")?.insertAdjacentHTML("beforeend", `<div class="trap-status" id="trap-status" role="status"></div>`);
    this.drawn = this.status = "";
    setTimeout(prepareItemRoll, 250); // during the countdown, long before it is needed
  }

  /**
   * Between two courses: waits for the host's roll of course `k` and spins it out. Resolves with the
   * milliseconds the machine was up: that much of ITEMS.popupMs was really paused.
   */
  async reveal(session, matchId, k, { simGear = false } = {}) {
    const turn = this.turn,
      had = this.inHand;
    const until = performance.now() + (globalThis.PARKSHIFT_TIMES?.rollWait || ITEMS.rollWaitMs);
    const rolled = () => session.inv.m === matchId && session.inv.rolled?.k === k;
    while (!rolled() && session.status === "ok" && turn === this.turn && performance.now() < until) await new Promise((r) => setTimeout(r, 60));
    // Offline: nothing to show; whatever was won turns up in the HUD once we are back. The match may
    // also have ended while we waited.
    if (!rolled() || turn !== this.turn) return 0;
    const settings = S.save.settings;
    this.api.clearToast?.();
    this.inHand = this.held(session);
    return showItemRoll(session.inv.rolled.got, {
      sound: this.api.sound,
      had,
      simGear,
      still: Boolean(settings.reducedMotion),
      low: Boolean(settings.lowQuality) || settings.quality === "low" || this.api.view()?.tier?.name === "low",
    });
  }
}
