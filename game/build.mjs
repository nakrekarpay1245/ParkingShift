import { build, transform } from "esbuild";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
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
// The online version check: two players share a build only if their code is identical.
const source = bundled.outputFiles[0].text;
const script = source.replaceAll("__PS_BUILD__", createHash("sha256").update(source).digest("hex").slice(0, 12));
if (script === source) throw new Error("build id placeholder missing");
// Binary files get lost when this repository is pushed from some environments, so the fonts are kept as
// base64 text (assets/fonts/*.b64). No binary file is needed to build.
const asset = async (path) => {
  const data = (await readFile(path + ".b64", "utf8")).replace(/\s+/g, "");
  if (!Buffer.from(data, "base64").subarray(0, 4).equals(Buffer.from("wOF2"))) throw new Error(path + ".b64 is not a base64 WOFF2 font");
  return data;
};
const fonts = [["Manrope", "sans", "200 800", "normal"]];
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
css += (await transform(await readFile("src/style.css", "utf8"), {loader: "css", minify: true})).code;
const favicon = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="2" y="2" width="44" height="44" rx="14" fill="#d8432f" stroke="#2a1d35" stroke-width="4"/><path d="M17 38V11h10a9 9 0 0 1 0 18H17" fill="none" stroke="#fff1d0" stroke-width="7" stroke-linejoin="round"/></svg>`,
).toString("base64");
const notices = (
  await Promise.all(
    (await readdir("assets/licenses")).map(
      async (n) => n + "\n" + (await readFile("assets/licenses/" + n, "utf8")),
    ),
  )
).join("\n\n");
const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#2f9e98"><meta name="description" content="PARKSHIFT: 33 elle tasarlanmış park parkuru, 5 yarış pisti ve 10 drag düellosu. Klavye veya dokunmatik kontrollerle oynanan çevrimdışı arcade oyun; isteğe bağlı online park bayrağı."><title>PARKSHIFT — Arcade Park Simülatörü</title><link rel="icon" href="data:image/svg+xml;base64,${favicon}"><style>${css}</style></head><body><div id="splash" role="status"><i></i><b>Yükleniyor…</b></div><div id="root"></div><div class="overlay" id="overlay" hidden><section class="sheet" id="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"></section></div><div class="toast" role="status" aria-live="polite" id="toast"></div><noscript><div class="notemplate">PARKSHIFT'i oynamak için tarayıcında JavaScript'i etkinleştir.</div></noscript><script type="text/plain" id="third-party-notices">${notices}</script><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
// The one build output: the offline game, and the file the React shell at the repository root shows.
await writeFile("../src/game.html", html);
console.log(
  "src/game.html — " +
    (Buffer.byteLength(html) / 1048576).toFixed(2) +
    " MB. All assets embedded; only the optional online mode uses the network.",
);
