// PLACEHOLDER for the phase 2 slot machine. The whole contract is this one function:
// give it the result ("ice" | "oil" | "spikes" | "mine" | null), it resolves when the show is over.
// Keep it close to ITEMS.popupMs long: that is the time the match clock leaves out.
import { icon } from "../icons.js";
import { ITEMS, TRAPS } from "./items.js";

export function showItemRoll(item, { sound, host = document.querySelector("#gameframe") || document.body } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = `item-roll ${item ? "won" : "none"}`;
    el.setAttribute("role", "status");
    el.innerHTML = item
      ? `<div><i>${icon(TRAPS[item].icon, 84)}</i><b>${TRAPS[item].name}!</b><small>Tuzağın hazır</small></div>`
      : `<div><i>${icon("close", 60)}</i><b>Boş!</b><small>Bu sefer eşya yok</small></div>`;
    host.append(el);
    sound?.fx(item ? "itemWin" : "itemNone");
    setTimeout(() => {
      el.remove();
      resolve();
    }, ITEMS.popupMs);
  });
}
