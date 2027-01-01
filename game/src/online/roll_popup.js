// The slot machine that pops into the game after a course. It only presents what the host rolled.
//
// showItemRoll(item) — "ice" | "oil" | "spikes" | "mine" | null — resolves with the milliseconds the
// window was up: at most ITEMS.popupMs (the time the match clock leaves out), less after a tap or key.
import { icon } from "../icons.js";
import { ITEMS, TRAPS } from "./items.js";
import { SHOW, pickFaces, stopTimes, reelAt } from "./slot_logic.js";
import { slotMachine, disposeSlot } from "./slot_3d.js";
import { flatMachine } from "./slot_flat.js";

const SEEN = 0.5; // the result is up at least this long, however slowly the frames come
const LATE = 1500; // ms: the timer behind the frames, for a tab that draws none
const GRACE = 0.28; // a pedal or key still being pressed as the window opens is not a skip
const IGNORED = /^(Shift|Control|Alt|Meta|Tab|CapsLock|F\d+$)/;
let current = null; // the window that is up

/** What the item button in the HUD holds. */
export const slotInner = (item, simGear) => (item ? `${icon(TRAPS[item].icon, 40)}<b>${TRAPS[item].name}</b><kbd>${simGear ? "G" : "E"}</kbd>` : "");

/** Builds the machine ahead of time (during a countdown), so that opening it costs nothing. */
export const prepareItemRoll = () => void slotMachine();

/** Closes the window at once, if one is up: the match ended or the player left. */
export const abortItemRoll = () => current?.finish();

export function disposeItemRoll() {
  abortItemRoll();
  disposeSlot();
}

export function showItemRoll(item, { sound, had = null, still = false, low = false, simGear = false, host = document.querySelector("#gameframe") || document.body } = {}) {
  abortItemRoll();
  return new Promise((resolve) => {
    const faces = pickFaces(item),
      stops = stopTimes(faces),
      length = ITEMS.popupMs / 1000,
      opened = performance.now();
    let born = opened, // the show starts once its first picture is up
      first = true;
    const el = document.createElement("div");
    el.className = `item-roll${still ? " still" : ""}${low ? " low" : ""}`;
    el.innerHTML = `<div class="slot-rays" aria-hidden="true"></div>
      <div class="slot-win"><div class="slot-stage"></div>
        <div class="slot-banner" role="status"><b>Dönüyor…</b></div>
        <div class="slot-skip"><span class="touch-only">Geçmek için dokun</span><span class="keys-only">Geçmek için bir tuşa bas</span></div>
      </div>`;
    el.dataset.opened = String(opened);
    host.append(el);
    const stage = el.querySelector(".slot-stage"),
      banner = el.querySelector(".slot-banner");

    let machine = slotMachine();
    if (machine) stage.append(machine.canvas);
    else machine = flatMachine(stage);

    // The HUD's item button is redrawn above the dimmed scene, so that the winnings can fly into it.
    const real = document.querySelector("#item-slot");
    let target = null;
    if (real) {
      const wasHidden = real.hidden;
      real.style.animation = "none"; // its pop-in would be measured part-way
      real.hidden = false;
      const box = real.getBoundingClientRect(),
        frame = el.getBoundingClientRect(),
        width = real.offsetWidth || 76;
      real.hidden = wasHidden;
      real.style.visibility = "hidden";
      if (box.width) {
        const scale = box.width / width;
        target = document.createElement("div");
        target.className = `item-slot slot-target${had ? "" : " empty"}`;
        target.setAttribute("aria-hidden", "true");
        target.innerHTML = slotInner(had, simGear);
        Object.assign(target.style, { left: `${box.left - frame.left}px`, top: `${box.top - frame.top}px`, width: `${width}px`, height: `${box.height / scale}px`, scale: String(scale) });
        el.append(target);
      }
    }

    let raf = 0,
      backstop = 0,
      stopped = 0,
      skippedAt = null,
      resultAt = null,
      flyer = null,
      landed = false,
      closed = false,
      lastTick = 0,
      thudAt = -9,
      end = length;

    const land = () => {
      if (landed || !item) return;
      landed = true;
      flyer?.remove();
      if (!target) return;
      if (had && had !== item && !still) {
        // The old item is knocked out of the slot.
        const old = target.cloneNode(true);
        old.className = "item-slot slot-target slot-old";
        el.append(old);
      }
      target.classList.remove("empty");
      target.classList.add("landed");
      target.innerHTML = slotInner(item, simGear);
      sound?.fx("slotLand");
    };

    const reveal = (t) => {
      resultAt = t;
      el.classList.add(item ? "won" : "none");
      if (item) el.classList.add(item);
      banner.innerHTML = item
        ? `<b>${TRAPS[item].name}!</b><small>${had && had !== item ? `${TRAPS[had].name} yerine geçti` : "Tuzağın hazır"}</small>`
        : `<b>Boş!</b><small>${had ? `${TRAPS[had].name} sende kalıyor` : "Bu sefer eşya yok"}</small>`;
      sound?.fx(item === "mine" ? "slotMine" : item ? "itemWin" : "itemNone");
      if (item) navigator.vibrate?.(item === "mine" ? [60, 40, 120] : 35);
    };

    /** The won item flies from the pay line into the HUD button. */
    const fly = (since, wait, flight) => {
      const box = el.getBoundingClientRect();
      if (!flyer) {
        flyer = document.createElement("div");
        flyer.className = "slot-flyer";
        flyer.innerHTML = icon(TRAPS[item].icon, 84);
        const from = machine.payPoint();
        flyer.from = { x: from.x - box.left, y: from.y - box.top };
        el.append(flyer);
        sound?.fx("slotFly");
      }
      const u = Math.min(1, (since - wait) / flight),
        to = target.getBoundingClientRect(),
        ease = u * u * (3 - 2 * u),
        x = flyer.from.x + (to.left + to.width / 2 - box.left - flyer.from.x) * ease,
        y = flyer.from.y + (to.top + to.height / 2 - box.top - flyer.from.y) * ease - Math.sin(u * Math.PI) * Math.min(110, box.height * 0.18);
      flyer.style.translate = `${x}px ${y}px`;
      flyer.style.scale = String(1 + Math.sin(u * Math.PI) * 0.45 - u * 0.4);
      flyer.style.rotate = `${u * 360}deg`;
      if (u >= 1) land();
    };

    const frame = () => {
      if (closed) return;
      if (!el.isConnected) return finish();
      const t = (performance.now() - born) / 1000;
      const skipped = skippedAt != null;
      const stopAt = stops.map((s) => (skipped ? Math.min(s, skippedAt) : s));
      const at = stopAt.map((stop, n) => (!still ? reelAt(n, faces[n], t, stop) : t >= stop ? reelAt(n, faces[n], 99, stop) : null));
      const done = stopAt.filter((s) => t >= s).length;
      if (done > stopped) {
        stopped = done;
        thudAt = t;
        sound?.fx("slotStop", done - 1);
      } else if (done < 3 && !still && t - lastTick > 0.085) {
        lastTick = t;
        sound?.fx("slotTick");
      }
      if (resultAt == null && t >= (skipped ? skippedAt : stops[2] + SHOW.result)) {
        reveal(t);
        end = Math.max(end, t + SEEN); // only a device that stutters gets here late
      }
      const since = resultAt == null ? 0 : t - resultAt;

      machine.draw({ t, at, result: resultAt == null ? "" : item ? "win" : "none", item, since, thud: t >= thudAt ? Math.exp(-(t - thudAt) * 22) : 0, still, low });

      if (first) {
        first = false;
        born = performance.now(); // a hitch while opening does not eat the spin
      }

      if (item && resultAt != null && !landed) {
        const wait = still ? 0 : skipped ? 0.08 : SHOW.fly;
        if (since >= wait) {
          if (still || !target) land();
          else fly(since, wait, skipped ? 0.32 : SHOW.flight);
        }
      }
      if (t >= end - SHOW.leave) el.classList.add("leaving");
      if (t >= end) return finish();
      raf = requestAnimationFrame(frame);
    };

    const skip = () => {
      const t = (performance.now() - born) / 1000;
      if (t < GRACE) return;
      // A second tap, or one after the machine has said its piece, closes straight away.
      if (skippedAt != null || (resultAt != null && (!item || landed))) return finish();
      skippedAt = resultAt ?? t;
      if (resultAt != null) return land();
      end = Math.min(length, t + SHOW.skipped);
      // The frame loop may be slow; the backstop follows the new end.
      clearTimeout(backstop);
      backstop = setTimeout(late, (end - t) * 1000 + LATE);
    };
    const onKey = (e) => {
      // A popup sheet over the game keeps its own keys.
      if (e.ctrlKey || e.metaKey || e.altKey || IGNORED.test(e.key) || document.querySelector("#overlay:not([hidden])")) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) skip();
    };
    const onTap = (e) => {
      e.preventDefault();
      // If this tap closes the window, its click must not land on the button underneath.
      const swallow = (click) => {
        click.preventDefault();
        click.stopPropagation();
      };
      addEventListener("click", swallow, true);
      setTimeout(() => removeEventListener("click", swallow, true), 350);
      skip();
    };
    addEventListener("keydown", onKey, true);
    el.addEventListener("pointerdown", onTap);

    function finish() {
      if (closed) return;
      closed = true;
      current = null;
      cancelAnimationFrame(raf);
      clearTimeout(backstop);
      removeEventListener("keydown", onKey, true);
      // Whatever was won is in the HUD button when the window goes, even if it was cut short.
      if (real?.isConnected) {
        real.style.visibility = real.style.animation = "";
        if (item) {
          real.innerHTML = slotInner(item, simGear);
          real.hidden = false;
        }
      }
      el.querySelector("canvas")?.remove(); // kept for the next spin
      el.remove();
      resolve(Math.min(ITEMS.popupMs, performance.now() - opened));
    }
    // The timer behind the frames. If they are so slow that the result has not been drawn yet, draw it
    // now and leave it up a moment: nobody should have to guess what they won.
    function late() {
      if (closed || resultAt != null || document.hidden) return finish();
      const t = (performance.now() - born) / 1000;
      skippedAt = t;
      end = t + SEEN;
      cancelAnimationFrame(raf);
      backstop = setTimeout(finish, SEEN * 1000);
      frame();
    }
    current = { finish };
    sound?.fx("slotSpin");
    backstop = setTimeout(late, ITEMS.popupMs + LATE); // frames stop in a hidden tab; the race must not
    frame();
  });
}
