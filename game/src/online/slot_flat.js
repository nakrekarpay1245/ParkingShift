// The same machine drawn with HTML, for a device that cannot give WebGL: no context, no library.
import { icon } from "../icons.js";
import { REELS, FACES } from "./slot_logic.js";

const K = "#2a1d35";
const svg = (body) => `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const JUNK = {
  cone: svg(`<path d="M20 6h8l8 31H12z" fill="#ee7b30" stroke="${K}" stroke-width="3"/><path d="M17 19h14l2 8H15z" fill="#fff1d0"/><rect x="6" y="37" width="36" height="6" rx="3" fill="#ee7b30" stroke="${K}" stroke-width="3"/>`),
  tyre: svg(`<circle cx="24" cy="24" r="19" fill="#372f41" stroke="${K}" stroke-width="3"/><circle cx="24" cy="24" r="10" fill="#b9bfce" stroke="${K}" stroke-width="3"/><circle cx="24" cy="24" r="3" fill="${K}"/>`),
};
const art = { ice: "iceblock", oil: "oil", spikes: "spikes", mine: "mine" };
const symbol = (kind) => JUNK[kind] || icon(art[kind], 48);

export function flatMachine(holder) {
  const el = document.createElement("div");
  el.className = "slot-flat";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<b>SÜRPRİZ!</b><div>${REELS.map(() => `<span><i></i><i></i><i></i></span>`).join("")}</div>`;
  holder.append(el);
  const reels = [...el.querySelectorAll("span")].map((span) => ({ cells: [...span.children], drawn: [] }));
  return {
    draw(s) {
      el.classList.toggle("win", s.result === "win");
      el.classList.toggle("miss", s.result === "none");
      reels.forEach(({ cells, drawn }, n) => {
        const pos = s.at[n],
          base = Math.floor((pos ?? 0) + 0.5),
          part = (pos ?? 0) - base;
        cells.forEach((cell, j) => {
          const offset = j - 1, // -1 below the line, 0 on it, 1 above
            kind = pos == null ? "" : REELS[n][(((base + offset) % FACES) + FACES) % FACES];
          if (drawn[j] !== kind) cell.innerHTML = (drawn[j] = kind) ? symbol(kind) : "";
          cell.style.transform = `translateY(${(part - offset) * 100}%)`;
        });
      });
    },
    payPoint() {
      const box = el.querySelectorAll("span")[1].getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    },
  };
}
