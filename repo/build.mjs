import { build, transform } from "esbuild";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const dir = new URL(".", import.meta.url);
process.chdir(fileURLToPath(dir));
const bundled = await build({
  entryPoints: ["src/app.js"],
  tsconfigRaw: "{}", // never inherit a tsconfig from a parent folder
  bundle: true,
  minify: true,
  target: "es2020",
  format: "iife",
  write: false,
  legalComments: "inline",
});
const asset = async (path) => (await readFile(path)).toString("base64");
const fonts = [
  ["Barlow", "display", "800", "italic"],
  ["Manrope", "sans", "200 800", "normal"],
  ["Plex", "mono", "500", "normal"],
];
let css = "";
const ext =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
const latin =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
for (const [family, name, weight, style] of fonts)
  for (const [part, range] of [
    ["latin-ext", ext],
    ["latin", latin],
  ])
    css += `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${await asset(`assets/fonts/${name}-${part}.woff2`)}) format('woff2');unicode-range:${range}}\n`;
css += `:root{--photo-volt:url(data:image/webp;base64,${await asset("assets/volt-studio.webp")});--photo-nova:url(data:image/webp;base64,${await asset("assets/nova-studio.webp")})}\n`;
css += (await transform(await readFile("src/style.css", "utf8"), {loader: "css", minify: true})).code;
const favicon = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="9" fill="#171b1c"/><path d="m6 36 13-25h8L14 36zm12 0 13-25h11l-4 8h-6l-3 5h6l-4 7h-6l-3 5z" fill="#d3fa53"/></svg>`,
).toString("base64");
const notices = (
  await Promise.all(
    (await readdir("assets/licenses")).map(
      async (n) => n + "\n" + (await readFile("assets/licenses/" + n, "utf8")),
    ),
  )
).join("\n\n");
const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#151819"><meta name="description" content="PARKSHIFT: 120 parkur, 54 araç, 6 oyun modu ve hassas park manevraları. Klavye veya dokunmatik kontrollerle oynanan çevrimdışı arcade park simülatörü."><title>PARKSHIFT — Arcade Park Simülatörü</title><link rel="icon" href="data:image/svg+xml;base64,${favicon}"><style>${css}</style></head><body><div id="root"></div><div class="overlay" id="overlay" hidden><section class="modal" id="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"></section></div><div class="toast" role="status" aria-live="polite" id="toast"></div><noscript><div class="notemplate">PARKSHIFT'i oynamak için tarayıcında JavaScript'i etkinleştir.</div></noscript><script type="text/plain" id="third-party-notices">${notices}</script><script>${bundled.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
await writeFile("PARKSHIFT.html", html);
console.log(
  "PARKSHIFT.html — " +
    (Buffer.byteLength(html) / 1048576).toFixed(2) +
    " MB. All assets embedded; no network needed.",
);
