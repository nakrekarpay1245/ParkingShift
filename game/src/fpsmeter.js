// Optional on-screen performance readout (Settings → FPS göstergesi), off by default. It counts the frames
// that were actually drawn, so a capped menu reads 30 and a resting scene is not counted as slow.
let box = null, times = [], shownAt = 0, info = null;

export function setMeter(on) {
  if (on && !box) {
    box = document.createElement("pre");
    box.id = "fps-meter";
    box.setAttribute("aria-hidden", "true");
    box.style.cssText =
      "position:fixed;z-index:1000;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 62px);margin:0;padding:4px 8px;border-radius:6px;background:rgba(20,12,28,.82);color:#fff1d0;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;pointer-events:none;white-space:pre;max-width:96vw;overflow:hidden";
    box.textContent = "FPS …";
    document.body.append(box);
    times = [];
  } else if (!on && box) {
    box.remove();
    box = null;
  }
}

/** Call once after each drawn frame. `details` is only evaluated twice a second. */
export function meterFrame(renderer, details) {
  if (!box) return;
  const now = performance.now();
  if (now - (times.at(-1) ?? now) > 600) times = []; // resting, paused or hidden: start a fresh window
  times.push(now);
  while (times[0] < now - 2000) times.shift();
  const r = renderer.info.render;
  info = { calls: r.calls, tris: r.triangles };
  if (now - shownAt < 500 || times.length < 2) return;
  shownAt = now;
  let worst = 0;
  for (let i = 1; i < times.length; i++) worst = Math.max(worst, times[i] - times[i - 1]);
  const fps = ((times.length - 1) * 1000) / (now - times[0]);
  const { quality, scale, gpu } = details();
  box.textContent =
    `${fps.toFixed(0)} fps   en kötü kare ${worst.toFixed(0)} ms\n` +
    `${info.calls} çizim   ${(info.tris / 1000).toFixed(0)}k üçgen\n` +
    `kalite ${quality}   çözünürlük %${Math.round(scale * 100)}\n` +
    gpu.replace(/^ANGLE \((.*)\)$/, "$1").slice(0, 60);
}
