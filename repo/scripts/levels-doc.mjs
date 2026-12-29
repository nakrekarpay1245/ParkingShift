// Writes docs/LEVELS.md from the level data so the table cannot drift from the game.
import { writeFileSync } from "node:fs";
import { courses } from "../src/course.js";
import { CHAPTERS } from "../src/levels.js";
import { RACE_TRACKS, DRAG_RACES, RACE_GATE, DRAG_GATE } from "../src/modes.js";
import { MEASURED } from "../src/measured.js";
import { ROUTES } from "../src/routes.js";
import { RACE_REF, DRAG_REF } from "../tests/refs.mjs";

const n = (v) => String(v).replace(".", ",");
const lessons = {
  midye: "Virajdan önce fren; drift nitro doldurur.",
  pazar: "Dik köşelerde geç fren ile sollama.",
  testere: "Art arda firketeler: drift zinciri.",
  gece: "Nitroyu uzun düzlükte sollamaya saklamak.",
  zirve: "Yağmurda çizgi ve fren; üç tur.",
};
let out = `# PARKSHIFT bölümleri

\`node scripts/levels-doc.mjs\` ile üretilir. Zorluk 1–5. "Sürücü" sütunu otomatik sürücünün ölçülen süresidir; hedef süre bundan türetilir.
Her bölüm \`npm test\` içinde gerçek fizikle bitirilir.

## Park (${courses.length})

Sıra doğrusaldır. ★ park, ★ temassız, ★ hedef süre. 🏁 = bölüm sonu sınavı. 👻 = gösterili ders.
`;
for (const ch of CHAPTERS) {
  out += `\n### ${ch.name}\n\n| # | Parkur | Fikir | Yeni ders | Zorluk | Sürücü (sn) | Hedef (sn) |\n| --- | --- | --- | --- | --- | --- | --- |\n`;
  for (const c of courses.filter((c) => c.district === ch.id || (ch.id === "panayir" && !["mahalle", "liman", "sanayi"].includes(c.district))))
    out += `| ${c.num} | ${c.name}${c.milestone ? " 🏁" : ""}${c.demo ? " 👻" : ""} | ${c.idea} | ${c.lesson} | ${c.diff} | ${n(ROUTES[c.id].time)} | ${c.par} |\n`;
}
out += `\n## Yarış (${RACE_TRACKS.length})\n\n★ podyum, ★★ birincilik, ★★★ hedef sürede birincilik. Sonraki pist için önceki pistte podyum gerekir.\n\n| # | Pist | Fikir | Yeni ders | Zorluk | Açılış (park) | Tur | Uzunluk (m) | Hedef (sn) | Test aracı (yükseltme) |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n`;
RACE_TRACKS.forEach((t, i) => (out += `| ${i + 1} | ${t.name} | ${t.subtitle} | ${lessons[t.id]} | ${t.diff} | ${RACE_GATE[i]} | ${t.laps} | ${t.lengthM} | ${n(MEASURED.race[t.id])} | ${RACE_REF[t.id].join(" +")} |\n`));
out += `\n## Drag (${DRAG_RACES.length})\n\nİlk yarış ${DRAG_GATE} parktan sonra açılır; sonrakiler için öncekini kazanmak gerekir. ★ kazan, ★★ hedef süre, ★★★ hedef süre + kusursuz kalkış.\n\n| # | Yarış | Rakip | Fikir | Yeni ders | Zorluk | Mesafe (m) | Hedef (sn) | Test aracı (yükseltme) |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n`;
DRAG_RACES.forEach((r, i) => (out += `| ${i + 1} | ${r.name}${r.milestone ? " 🏁" : ""} | ${r.rival.name} | ${r.idea} | ${r.lesson} | ${r.diff} | ${r.dist} | ${n(r.par)} | ${DRAG_REF[r.id].car.join(" +")} |\n`));
out += `\n## Eğri ve ekonomi

- Park: her bölüm güvenli bir tanıtımla başlar, alıştırır, sonra birleştirir ve bir sınavla biter. Yeni bölümün ilk parkuru bilerek kolaydır.
- Araç fiyatları eskiye göre %60'a, yükseltmeler yaklaşık %70'e indirildi.
- Test, yalnızca iki yıldızlı parklar ve yarış ödülleriyle (görev, başarım, tekrar yok) her kapıdaki test aracının alınabildiğini doğrular.
`;
writeFileSync(new URL("../docs/LEVELS.md", import.meta.url), out);
