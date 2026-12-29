// Screen-space feedback on top of the 3D view: speed streaks, shift flashes and reward bursts.
// Every element is short-lived or reused; nothing here runs when motion is reduced.
import { S } from "./state.js";

const calm = () => S.save.settings.reducedMotion;

let rushEl = null,
  rushValue = -1;
/** Streaks at the screen edges only (the middle is masked out), stronger with speed and nitro. */
export function rush(drive) {
  if (!rushEl?.isConnected) {
    rushEl = document.getElementById("rush");
    rushValue = -1;
  }
  if (!rushEl) return;
  let v = 0;
  if (drive && !calm() && !S.save.settings.lowQuality && drive.mode !== "park" && drive.status === "run")
    v = Math.min(1, Math.max(0, (Math.abs(drive.v) - 17) / 22) * 0.75 + (drive.nitroActive ? 0.55 : 0));
  v = Math.round(v * 12) / 12;
  if (v === rushValue) return;
  rushValue = v;
  rushEl.style.opacity = v;
  rushEl.hidden = !v;
}

/** The drag rev gauge stamps when a gear goes in. */
export function shiftFlash(kind) {
  const el = document.getElementById("tach");
  if (!el || calm()) return;
  el.classList.remove("shifted", "perfect");
  void el.offsetWidth;
  el.classList.add("shifted");
  if (kind === "perfect") el.classList.add("perfect");
}

/** A ring of little stickers that fly out from an element (reward, purchase, upgrade). */
export function burst(target, color = "var(--mustard)", count = 12) {
  if (!target || calm()) return;
  const r = target.getBoundingClientRect();
  if (!r.width) return;
  const box = document.createElement("div");
  box.className = "burst";
  box.setAttribute("aria-hidden", "true");
  box.style.left = `${r.left + r.width / 2}px`;
  box.style.top = `${r.top + r.height / 2}px`;
  const reach = Math.max(46, Math.min(130, r.width * 0.75));
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3,
      d = reach * (i % 2 ? 1 : 0.7);
    const bit = document.createElement("i");
    bit.style.setProperty("--x", `${Math.cos(a) * d}px`);
    bit.style.setProperty("--y", `${Math.sin(a) * d}px`);
    bit.style.background = i % 3 ? color : "var(--paper, #fffaf0)";
    box.append(bit);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 700);
}
