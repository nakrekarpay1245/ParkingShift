// The slot machine as an enamel toy, in the game's cel-and-ink style. One renderer, and so one WebGL
// context, is made once and reused for every spin of every match in a room; disposeSlot() frees it.
// It has materials of its own: the course view disposes the shared ones whenever it changes level,
// which would make the machine compile its shaders again just as it opens.
import * as T from "three";
import { Kit, C, paintMat, inkMat } from "../art.js";
import { REELS, FACES } from "./slot_logic.js";

const INK = C.ink;
const RADIUS = 0.9; // of a drum
const STEP = (Math.PI * 2) / FACES;
const REEL_X = [-1.28, 0, 1.28];
const LINE = 0.04;

const eyes = (kit, y, z, gap = 0.15, angry = false) => {
  for (const s of [-1, 1]) {
    kit.ball([s * gap, y, z], 0.085, "#ffffff", [1, 1.15, 0.55]);
    kit.ball([s * gap * 0.92, y - 0.008, z + 0.045], 0.048, INK, [1, 1.15, 0.5], { ink: false });
    kit.ball([s * gap * 0.92 + 0.018, y + 0.022, z + 0.072], 0.016, "#ffffff", null, { ink: false });
    if (angry) kit.box([s * gap, y + 0.12, z + 0.03], [0.2, 0.05, 0.06], INK, 0.015, { rot: [0, 0, s * 0.42], ink: false });
  }
};

/** Each symbol about one unit tall, centred, facing +z. The four items have eyes; the junk has none. */
const SYMBOL = {
  ice(kit) {
    kit.box([0, 0.03, 0], [0.76, 0.74, 0.42], "#8fd8fa", 0.14);
    kit.box([0, 0.42, 0], [0.6, 0.08, 0.34], "#d9f5ff", 0.035, { ink: false });
    for (const [x, y, w] of [[-0.19, 0.23, 0.3], [-0.26, 0.13, 0.14], [0.23, -0.24, 0.15]])
      kit.box([x, y, 0.22], [w, 0.055, 0.02], "#ffffff", 0.01, { rot: [0, 0, 0.75], ink: false });
    eyes(kit, -0.04, 0.21);
    kit.box([0, -0.21, 0.215], [0.18, 0.04, 0.02], INK, 0.01, { ink: false });
    for (const [x, h] of [[-0.38, 0.28], [0.36, 0.34], [0.2, 0.18]])
      kit.add(new T.ConeGeometry(0.1, h, 5), "#d9f5ff", { at: [x, -0.46 + h / 2, 0.16], crease: 0.3 });
  },
  oil(kit) {
    // A fat drop, turned on a lathe.
    const profile = [[0, -0.46], [0.18, -0.43], [0.32, -0.33], [0.39, -0.17], [0.38, 0], [0.3, 0.17], [0.18, 0.33], [0.08, 0.45], [0, 0.54]];
    kit.add(new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 18), "#3d2b55", { scale: [1, 1, 0.72], crease: 1.1 });
    kit.box([-0.23, 0.02, 0.22], [0.06, 0.2, 0.05], "#b996e8", 0.025, { rot: [0, -0.5, -0.25], ink: false });
    kit.ball([-0.15, 0.2, 0.2], 0.035, "#ffffff", null, { ink: false });
    eyes(kit, -0.12, 0.27, 0.13);
    kit.cyl([0.3, -0.45, 0.1], 0.17, 0.07, "#3d2b55", "y", { seg: 12 });
    kit.cyl([-0.34, -0.46, 0.1], 0.1, 0.06, "#3d2b55", "y", { seg: 10 });
  },
  spikes(kit) {
    for (const [x, h, w] of [[-0.31, 0.56, 0.17], [0, 0.76, 0.2], [0.31, 0.56, 0.17]])
      kit.add(new T.ConeGeometry(w, h, 8), "#dfe4f2", { at: [x, -0.18 + h / 2, 0], crease: 0.4 });
    for (const [x, y] of [[-0.35, 0.02], [-0.045, 0.16], [0.27, 0.02]]) kit.box([x, y, 0.13], [0.035, 0.22, 0.03], "#ffffff", 0.012, { rot: [0, 0, -0.27], ink: false });
    kit.box([0, -0.3, 0], [0.98, 0.3, 0.42], "#8a4f9c", 0.08);
    eyes(kit, -0.29, 0.22, 0.14, true);
    for (const x of [-0.39, 0.39]) kit.cyl([x, -0.3, 0.22], 0.045, 0.05, "#f7bd2c", "z", { seg: 8 });
  },
  mine(kit) {
    kit.ball([0, -0.05, 0], 0.36, "#5b566e", [1, 1, 0.75], { seg: 20 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      kit.bar([Math.cos(a) * 0.3, -0.05 + Math.sin(a) * 0.3, 0], [Math.cos(a) * 0.46, -0.05 + Math.sin(a) * 0.46, 0], 0.062, "#f7bd2c");
    }
    kit.cyl([0, 0.34, 0], 0.11, 0.1, "#453b52");
    kit.ball([0, 0.45, 0], 0.115, "#e4432f");
    kit.ball([-0.04, 0.49, 0.09], 0.028, "#ffffff", null, { ink: false });
    eyes(kit, -0.05, 0.27, 0.13, true);
  },
  cone(kit) {
    kit.box([0, -0.38, 0], [0.74, 0.12, 0.5], "#ee7b30", 0.04);
    for (const [y, r0, r1, color] of [[-0.23, 0.27, 0.215, "#ee7b30"], [-0.06, 0.215, 0.16, "#fff1d0"], [0.11, 0.16, 0.11, "#ee7b30"], [0.27, 0.11, 0.06, "#ee7b30"]])
      kit.cyl([0, y, 0], r0, 0.17, color, "y", { r2: r1, seg: 14 });
  },
  tyre(kit) {
    kit.torus([0, -0.02, 0], 0.31, 0.14, "#372f41", [0, 0, 0]);
    kit.cyl([0, -0.02, 0], 0.2, 0.12, "#b9bfce", "z", { seg: 14 });
    kit.cyl([0, -0.02, 0.08], 0.06, 0.06, "#453b52", "z", { seg: 8 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      kit.cyl([Math.cos(a) * 0.125, -0.02 + Math.sin(a) * 0.125, 0.065], 0.03, 0.02, INK, "z", { seg: 6, ink: false });
    }
  },
};

let machine = null;
let dead = false; // this device cannot do it: the flat machine takes over

function build() {
  const canvas = document.createElement("canvas");
  canvas.className = "slot-canvas";
  canvas.setAttribute("aria-hidden", "true");
  // Drawn in software, every extra sample is paid for: no anti-aliasing there (as for the course view).
  const probe = document.createElement("canvas").getContext("webgl2"),
    info = probe?.getExtension("WEBGL_debug_renderer_info"),
    software = Boolean(info && /swiftshader|llvmpipe|software/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)));
  probe?.getExtension("WEBGL_lose_context")?.loseContext();
  const renderer = new T.WebGLRenderer({ canvas, antialias: !software, alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;

  const materials = [],
    geometries = [],
    textures = [];
  const own = (m) => (materials.push(m), m);
  const copy = (shared) => {
    const m = own(shared.clone());
    m.onBeforeCompile = shared.onBeforeCompile;
    m.customProgramCacheKey = shared.customProgramCacheKey;
    return m;
  };
  const paint = copy(paintMat()),
    ink = copy(inkMat(LINE));
  const flat = (color, extra) => own(new T.MeshBasicMaterial({ color, toneMapped: false, ...extra }));
  const geo = (g) => (geometries.push(g), g);

  /** One painted and inked model out of whatever `fill` puts into a kit. */
  const model = (fill) => {
    const kit = new Kit(),
      group = new T.Group();
    fill(kit);
    kit.build(group, { line: LINE, grade: false, shadow: false });
    for (const m of group.children) {
      if (!geometries.includes(m.geometry)) geo(m.geometry);
      m.material = m.userData.ink ? ink : paint;
    }
    return group;
  };

  const scene = new T.Scene();
  const hemi = new T.HemisphereLight("#f4f1ff", "#b28c8c", 1.5),
    sun = new T.DirectionalLight("#fff0d2", 1.9);
  sun.position.set(-3, 5, 8);
  scene.add(hemi, sun);
  const camera = new T.PerspectiveCamera(22, 1.18, 0.5, 60);
  const root = new T.Group();
  scene.add(root);

  // ---- The cabinet ----
  root.add(
    model((kit) => {
      const red = "#d8432f",
        dark = "#a92f25";
      kit.box([0, 1.24, 0.15], [4.68, 0.54, 2.34], red, 0.2); // head
      kit.box([0, -1.43, 0.15], [4.68, 0.94, 2.34], red, 0.22); // belly
      for (const s of [-1, 1]) {
        kit.box([s * 2.16, 0, 0.15], [0.44, 2.3, 2.34], red, 0.12);
        kit.box([s * 2.16, 0, 1.33], [0.2, 1.72, 0.08], "#2f9e98", 0.035);
        kit.box([s * 1.8, -2.02, 0.35], [0.74, 0.3, 1.2], "#453b52", 0.12); // feet
        // Pay line arrows.
        kit.add(new T.ConeGeometry(0.17, 0.3, 3), "#f7bd2c", { at: [s * 1.98, 0, 1.43], rot: [0, 0, s * (Math.PI / 2)], crease: 0.3 });
      }
      for (const x of [-0.64, 0.64]) kit.box([x, 0, 0.55], [0.1, 2, 1.1], "#f7bd2c", 0.04);
      kit.box([0, 0, -0.98], [4.2, 2.2, 0.1], "#4a3261", 0.02); // behind the drums
      // Mustard trim round the window.
      kit.box([0, 0.98, 1.34], [3.96, 0.11, 0.1], "#f7bd2c", 0.045);
      kit.box([0, -0.98, 1.34], [3.96, 0.11, 0.1], "#f7bd2c", 0.045);
      // The tray the winnings would drop into.
      kit.box([0, -1.45, 1.33], [2.3, 0.42, 0.08], "#fff1d0", 0.035);
      kit.box([0, -1.45, 1.375], [1.9, 0.2, 0.04], "#2a1d35", 0.02);
      kit.box([0, -1.6, 1.46], [2.05, 0.08, 0.28], "#b9bfce", 0.03);
      for (const x of [-1.85, 1.85]) for (const y of [-1.18, -1.7]) kit.cyl([x, y, 1.34], 0.075, 0.07, "#fff1d0", "z", { seg: 10 });
      for (const x of [-1.38, 1.38]) kit.box([x, -1.45, 1.34], [0.34, 0.34, 0.06], dark, 0.14);
      // The marquee.
      kit.box([0, 1.93, 0.55], [3.56, 0.84, 0.62], "#f7bd2c", 0.3);
      kit.box([0, 1.93, 0.86], [3.04, 0.6, 0.1], "#6b3f78", 0.045);
      // Lever mount.
      kit.cyl([2.46, -0.62, 0.35], 0.27, 0.22, "#453b52", "x");
    }),
  );

  const lever = model((kit) => {
    kit.bar([0, 0, 0], [0.16, 1.5, 0], 0.085, "#e6e4ea");
    kit.ball([0.17, 1.62, 0], 0.27, "#e4432f", null, { seg: 18 });
    kit.ball([0.08, 1.74, 0.21], 0.065, "#ffffff", null, { ink: false });
    kit.cyl([0, 0, 0], 0.16, 0.18, "#8d93a6", "x");
  });
  lever.position.set(2.6, -0.62, 0.35);
  root.add(lever);

  // The sign: painted on a canvas, like the town's signs.
  const sign = document.createElement("canvas");
  sign.width = 512;
  sign.height = 96;
  const signTexture = new T.CanvasTexture(sign);
  signTexture.colorSpace = T.SRGBColorSpace;
  textures.push(signTexture);
  const writeSign = () => {
    const g = sign.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 512, 96);
    g.font = "800 68px Manrope, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 14;
    g.strokeStyle = INK;
    g.strokeText("SÜRPRİZ!", 256, 51);
    g.fillStyle = "#fff1d0";
    g.fillText("SÜRPRİZ!", 256, 51);
    signTexture.needsUpdate = true;
  };
  writeSign();
  document.fonts?.load("800 68px Manrope", "SÜRPRİZ!").then(writeSign, () => {});
  const signMesh = new T.Mesh(geo(new T.PlaneGeometry(2.95, 0.553)), flat("#ffffff", { map: signTexture, transparent: true }));
  signMesh.position.set(0, 1.93, 0.92);
  root.add(signMesh);

  // Bulbs round the marquee.
  const bulbGeo = geo(new T.SphereGeometry(0.09, 10, 8)),
    rimGeo = geo(new T.SphereGeometry(0.122, 10, 8)),
    rimMat = flat(INK, { side: T.BackSide });
  const lit = { on: flat("#fffbe0"), off: flat("#d79a2c"), red: flat("#ff4b33") };
  const spots = [];
  for (let i = 0; i < 9; i++) spots.push([-1.52 + i * 0.38, 2.36]);
  spots.push([1.8, 2.14], [1.8, 1.72]);
  for (let i = 8; i >= 0; i--) spots.push([-1.52 + i * 0.38, 1.5]);
  spots.push([-1.8, 1.72], [-1.8, 2.14]);
  const bulbs = spots.map(([x, y]) => {
    const bulb = new T.Mesh(bulbGeo, lit.off);
    bulb.position.set(x, y, y < 1.6 ? 1.38 : 0.86);
    bulb.add(new T.Mesh(rimGeo, rimMat));
    root.add(bulb);
    return bulb;
  });

  // ---- The reels ----
  const symbols = {};
  for (const kind of Object.keys(SYMBOL)) symbols[kind] = model(SYMBOL[kind]);
  const drumModel = model((kit) => {
    const r = RADIUS - 0.17;
    kit.cyl([0, 0, 0], r, 1.1, "#fff1d0", "x", { seg: 36, ink: false });
    for (let i = 0; i < FACES; i++) {
      const a = (i + 0.5) * STEP;
      kit.box([0, Math.sin(a) * r, Math.cos(a) * r], [1.1, 0.07, 0.035], "#f0b43a", 0.01, { rot: [-a, 0, 0], ink: false });
    }
    for (const x of [-0.565, 0.565]) kit.cyl([x, 0, 0], r + 0.035, 0.05, "#2f9e98", "x", { seg: 36 });
  });
  const reels = REEL_X.map((x, n) => {
    const drum = drumModel.clone();
    drum.position.x = x;
    const faces = REELS[n].map((kind, i) => {
      const face = symbols[kind].clone(),
        a = i * STEP;
      face.position.set(0, Math.sin(a) * RADIUS, Math.cos(a) * RADIUS);
      face.rotation.x = -a;
      drum.add(face);
      return face;
    });
    root.add(drum);
    return { drum, faces };
  });

  // ---- Confetti for a win ----
  const CONFETTI = 70;
  const confetti = new T.InstancedMesh(geo(new T.PlaneGeometry(0.17, 0.11)), flat("#ffffff", { side: T.DoubleSide }), CONFETTI);
  confetti.frustumCulled = false;
  const dummy = new T.Object3D(),
    color = new T.Color(),
    tints = ["#f7bd2c", "#d8432f", "#2f9e98", "#fffaf0", "#b996e8", "#8fd8fa"];
  for (let i = 0; i < CONFETTI; i++) confetti.setColorAt(i, color.set(tints[i % tints.length]));
  root.add(confetti);

  let size = "";
  const noise = (i, k) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  /** Fits the camera to the box the page gave the canvas. */
  function fit(dpr) {
    const w = canvas.clientWidth || 360,
      h = canvas.clientHeight || 300,
      key = `${w}x${h}@${dpr}`;
    if (key === size) return;
    size = key;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tan = Math.tan((camera.fov * Math.PI) / 360),
      far = Math.max(2.45 / tan, 2.77 / (tan * camera.aspect)) + 1.3;
    camera.position.set(0.2, 0.18 + far * 0.08, far);
    camera.lookAt(0.2, 0.13, 0);
    camera.updateProjectionMatrix();
  }

  /**
   * One picture. `s`: t (seconds open), at (reel positions in faces, null = not shown yet), result
   * ("" | "win" | "none"), item, since (seconds since the result), thud (1 → 0 after a reel stops),
   * still (reduced motion), low (low graphics).
   */
  function draw(s) {
    fit(s.low ? 1 : Math.min(2, globalThis.devicePixelRatio || 1));
    const move = !s.still,
      win = s.result === "win",
      boom = win && s.item === "mine";
    reels.forEach(({ drum, faces }, n) => {
      const pos = s.at[n];
      drum.rotation.x = (pos ?? 0.5) * STEP;
      faces.forEach((face, i) => {
        face.visible = pos != null;
        // Only what is on the pay line is shown full size: the result must read at a glance.
        const front = Math.max(0, Math.cos(i * STEP - (pos ?? 0) * STEP)),
          size = 0.56 + 0.44 * front ** 4;
        const onLine = win && pos != null && i === ((Math.round(pos) % FACES) + FACES) % FACES;
        const beat = onLine && move ? Math.abs(Math.sin(s.since * 9 - n * 0.5)) * Math.exp(-s.since * 1.6) : 0;
        face.scale.setScalar(onLine ? 1.1 + beat * 0.15 : size);
      });
    });
    // The lever is yanked and springs back.
    const pull = move ? (s.t < 0.16 ? s.t / 0.16 : Math.max(0, 1 - (s.t - 0.16) / 0.34)) : 0;
    lever.rotation.x = pull * 1.5;
    bulbs.forEach((b, i) => {
      let on;
      if (s.result === "none") on = false;
      else if (!move) on = i % 2 === 0 || win;
      else if (win) on = Math.floor(s.since * 9 + i) % 2 === 0;
      else on = (((i - Math.floor(s.t * 20)) % 4) + 4) % 4 < 2;
      b.material = on ? (boom ? lit.red : lit.on) : lit.off;
    });
    // Landing bounce, a thud per reel, then joy or a shake of the head.
    root.position.set(0, 0, 0);
    root.rotation.set(0, -0.09, 0);
    root.scale.set(1, 1, 1);
    if (move) {
      const after = Math.max(0, s.t - 0.2),
        land = Math.exp(-after * 11) * Math.sin(after * 24);
      root.scale.set(1 + land * 0.06, 1 - land * 0.08, 1);
      root.rotation.y += Math.sin(s.t * 2.2) * 0.04;
      root.position.y -= s.thud * 0.07;
      if (win) {
        const hop = Math.exp(-s.since * 5);
        root.position.y += Math.abs(Math.sin(s.since * 13)) * 0.16 * hop;
        if (boom) {
          root.position.x = Math.sin(s.since * 70) * 0.16 * hop;
          root.rotation.z = Math.sin(s.since * 47) * 0.05 * hop;
        }
      } else if (s.result === "none") root.rotation.z = Math.sin(s.since * 19) * 0.055 * Math.exp(-s.since * 4);
    }
    confetti.visible = win && move && !s.low;
    if (confetti.visible) {
      const u = s.since;
      for (let i = 0; i < CONFETTI; i++) {
        const a = noise(i, 1) * Math.PI * 2,
          v = 2 + noise(i, 2) * 3.4;
        // From round the window, so that the winning row stays clear.
        const out = v * u * 0.8;
        dummy.position.set(Math.cos(a) * (2.1 + out), Math.sin(a) * (1.25 + out * 0.8) + u * 2 - 4 * u * u, 1.7 + noise(i, 3) * 0.6);
        dummy.rotation.set(u * 9 + i, u * 7 + i * 2, i);
        dummy.scale.setScalar(Math.max(0, 1 - u / 1.15));
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }

  const point = new T.Vector3();
  const built = {
    canvas,
    draw,
    lost: false,
    /** Where the middle of the pay line is on the page. */
    payPoint() {
      root.updateMatrixWorld();
      point.set(0, 0, RADIUS + 0.2).applyMatrix4(root.matrixWorld).project(camera);
      const box = canvas.getBoundingClientRect();
      return { x: box.left + ((point.x + 1) / 2) * box.width, y: box.top + ((1 - point.y) / 2) * box.height };
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      confetti.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    built.lost = true;
  });
  return built;
}

/**
 * The machine, made (and its shaders compiled by a first picture, confetti included) when first asked
 * for. Null when this device has no WebGL to spare.
 */
export function slotMachine() {
  if (machine?.lost) disposeSlot();
  if (machine || dead) return machine;
  if (globalThis.PARKSHIFT_NO_WEBGL) return null; // tests look at the fallback this way
  try {
    machine = build();
    machine.draw({ t: 0, at: [0, 0, 0], result: "win", item: "ice", since: 0, thud: 0, still: false, low: false });
    const test = globalThis.PARKSHIFT_TEST;
    if (test) test.slotContexts = (test.slotContexts || 0) + 1;
  } catch (e) {
    console.warn("Şans makinesi düz görünümde açılıyor.", e);
    dead = true;
    machine = null;
  }
  return machine;
}

/** Leaving the room: geometry, materials, textures and the context all go. */
export function disposeSlot() {
  const old = machine;
  machine = null;
  old?.dispose();
}
