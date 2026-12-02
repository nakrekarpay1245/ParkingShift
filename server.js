import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const gameFile = path.join(__dirname, "PARKSHIFT.html");

app.get(["/", "/index.html", "/PARKSHIFT.html"], (_req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(gameFile);
});

app.listen(PORT, HOST, () => {
  console.log(`PARKSHIFT listening on http://${HOST}:${PORT}`);
});
