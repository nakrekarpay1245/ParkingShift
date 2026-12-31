// Serves the built game (npm run build) on the local network, e.g. to try it on a phone.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const PORT = Number(process.env.PORT) || 3000;
const game = new URL("../src/game.html", import.meta.url);

createServer(async (req, res) => {
  if (!["/", "/index.html"].includes(req.url.split("?")[0])) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }).end(await readFile(game));
}).listen(PORT, "0.0.0.0", () => console.log(`PARKSHIFT listening on http://0.0.0.0:${PORT}`));
