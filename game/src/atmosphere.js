// Light, sky and night glow. One "mood" per district × weather drives the sun, the ambient light, the fog
// colour and the painted sky, so they always agree. Everything is drawn on canvas or in small shaders.
import * as T from "three";
import { Kit, C } from "./art.js";

// ------------------------------------------------------------------ moods ----
// sun: offset of the light from its target (also where the sun is painted).
const DAY = {
  mahalle: { top: "#72b7e2", horizon: "#f7d4b2", sun: "#ffedc8", sunI: 2.0, dir: [-16, 32, 10], sky: "#f1f0ff", ground: "#bd9078", hemi: 1.45, far: "#b98f9c", near: "#8d6179" },
  liman: { top: "#58a3d8", horizon: "#c3e2e4", sun: "#fff3da", sunI: 1.95, dir: [-20, 34, 3], sky: "#eaf4ff", ground: "#8f8aa0", hemi: 1.5, far: "#88aec6", near: "#557295" },
  sanayi: { top: "#86a4cd", horizon: "#f1c597", sun: "#ffd9a0", sunI: 2.1, dir: [-22, 26, 13], sky: "#fbeee6", ground: "#a5766c", hemi: 1.35, far: "#bd8b83", near: "#875868" },
  lunapark: { top: "#8583d4", horizon: "#edc2d5", sun: "#ffe4cc", sunI: 1.9, dir: [-14, 30, 15], sky: "#f0e8ff", ground: "#9d8a8f", hemi: 1.5, far: "#aa8dbb", near: "#77598f" },
  sahil: { top: "#45abe0", horizon: "#d0efe6", sun: "#fff5d6", sunI: 2.1, dir: [-12, 36, 8], sky: "#eefaff", ground: "#c2a078", hemi: 1.45, far: "#8fbfc2", near: "#4f8f98" },
  kar: { top: "#7d9cd6", horizon: "#e0e8f8", sun: "#ffeede", sunI: 1.6, dir: [-21, 25, 10], sky: "#e4edff", ground: "#98a6d0", hemi: 1.4, far: "#a9b8de", near: "#6f7fae" },
  canyon: { top: "#5f9fd6", horizon: "#f3cfa6", sun: "#ffe2b0", sunI: 2.05, dir: [-20, 28, 10], sky: "#fff0e4", ground: "#b87a5c", hemi: 1.4, far: "#cf9a86", near: "#a4604f" },
};
const mix = (a, b, t) => "#" + new T.Color(a).lerp(new T.Color(b), t).getHexString();

export function moodFor(district, weather = "clear") {
  const d = DAY[district] || DAY.mahalle;
  const base = { ...d, district, weather, fill: "#9fc4ff", fillI: 0.3, cloud: "#fffaf0", shade: "#cdd2ee", cover: 0.55, night: false, stars: 0 };
  if (weather === "night" || weather === "night_rain") {
    const wet = weather === "night_rain";
    return {
      ...base,
      night: true,
      top: wet ? "#17162f" : "#141238",
      horizon: mix(wet ? "#34325c" : "#43386f", d.horizon, 0.1),
      sun: "#b2c3ff", sunI: wet ? 0.85 : 1.1, dir: [-15, 30, 11],
      sky: "#8392da", ground: mix("#43304f", d.ground, 0.2), hemi: wet ? 1.2 : 1.3,
      fill: "#d274b4", fillI: 0.4,
      cloud: wet ? "#3b3a66" : "#4d4a86", shade: "#2c2958", cover: wet ? 1 : 0.35, stars: wet ? 0 : 1,
      far: mix("#3a3268", d.far, 0.16), near: "#231d47",
    };
  }
  if (weather === "rain")
    return {
      ...base,
      top: "#5a6488", horizon: mix("#939cb6", d.horizon, 0.18),
      sun: "#d8e2ff", sunI: 0.95, sky: "#c3d1ee", ground: mix("#6f6a88", d.ground, 0.25), hemi: 1.55,
      fill: "#8fb0ee", cloud: "#8e97b4", shade: "#667090", cover: 1,
      far: mix("#7f87a6", d.far, 0.25), near: mix("#565d7e", d.near, 0.25),
    };
  if (weather === "fog")
    return {
      ...base,
      top: "#b6bcd6", horizon: mix("#dcd3dc", d.horizon, 0.2),
      sun: "#fff0e0", sunI: 0.9, sky: "#f0e8f0", ground: mix("#a89aa8", d.ground, 0.3), hemi: 1.85,
      fill: "#c8d4ee", fillI: 0.25, cloud: "#ece6ee", shade: "#cfc8d8", cover: 0.7,
      far: mix("#d2cad8", d.far, 0.25), near: mix("#bdb4c8", d.near, 0.25),
    };
  if (district === "kar") base.shade = "#c3cdee";
  return base;
}

// ----------------------------------------------------------------- lights ----
export function addMoodLights(scene, m, cx, cz, span) {
  const hemi = new T.HemisphereLight(m.sky, m.ground, m.hemi);
  const sun = new T.DirectionalLight(m.sun, m.sunI);
  sun.userData.offset = new T.Vector3(...m.dir);
  sun.position.set(cx, 0, cz).add(sun.userData.offset);
  sun.target.position.set(cx, 0, cz);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: 110 });
  const fill = new T.DirectionalLight(m.fill, m.fillI);
  fill.position.set(7, 6, -10);
  scene.add(hemi, sun, sun.target, fill);
  return { hemi, sun, fill };
}

/** Bias follows the size of a shadow texel, so changing map size never brings acne or detached shadows. */
export function tuneShadow(sun) {
  const texel = (sun.shadow.camera.right * 2) / sun.shadow.mapSize.x;
  sun.shadow.normalBias = Math.min(0.07, texel * 0.75);
  sun.shadow.bias = -0.0002;
}

const lf = new T.Vector3(), lr = new T.Vector3(), lu = new T.Vector3(), at = new T.Vector3();
/** Moves the shadow window with the car in whole texels, which stops edges from crawling. */
export function followSun(sun, x, z) {
  const off = sun.userData.offset;
  lf.copy(off).normalize();
  lr.set(0, 1, 0).cross(lf).normalize();
  lu.copy(lf).cross(lr);
  const texel = (sun.shadow.camera.right * 2) / sun.shadow.mapSize.x;
  at.set(x, 0, z);
  // It moves in 6 m steps (still whole texels), so the cached static shadows last many frames.
  const step = Math.max(1, Math.round(6 / texel)) * texel;
  const u = Math.round(at.dot(lr) / step) * step,
    v = Math.round(at.dot(lu) / step) * step,
    w = Math.round(at.dot(lf) / step) * step;
  at.set(0, 0, 0).addScaledVector(lr, u).addScaledVector(lu, v).addScaledVector(lf, w);
  sun.target.position.copy(at);
  sun.position.copy(at).add(off);
}

// ------------------------------------------------------------------- sky ----
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function seeded(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function tex(c, repeat = true) {
  const t = new T.CanvasTexture(c);
  // Sampled raw by the sky shader, which writes display colours directly.
  t.wrapS = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  t.minFilter = T.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

function clouds(m) {
  const c = canvas(1024, 256),
    g = c.getContext("2d"),
    r = seeded(91);
  const n = Math.round(12 + m.cover * 18);
  for (let i = 0; i < n; i++) {
    const x = (i / n) * 1024 + r() * 60,
      y = 50 + r() * (m.cover > 0.9 ? 120 : 165),
      s = (9 + r() * 17) * (0.75 + m.cover * 0.55);
    const puffs = [[-1.5, 0.1, 0.62], [-0.6, -0.35, 0.95], [0.45, -0.5, 1.1], [1.45, 0, 0.7], [0.2, 0.1, 0.9]];
    for (const dx of [-1024, 0, 1024]) {
      const shape = (grow, lift) => {
        g.beginPath();
        for (const [px, py, pr] of puffs) {
          g.moveTo(x + dx + px * s + pr * s + grow, y + py * s + lift);
          g.arc(x + dx + px * s, y + py * s + lift, pr * s + grow, 0, Math.PI * 2);
        }
        g.fill();
      };
      g.save();
      g.beginPath();
      g.rect(0, 0, 1024, y + s * 0.45); // flat, drawn-on bottom
      g.clip();
      g.fillStyle = "rgba(42,29,53,.28)";
      shape(2.5, 0);
      g.fillStyle = m.shade;
      shape(0, 0);
      g.fillStyle = m.cloud;
      g.beginPath();
      for (const [px, py, pr] of puffs) {
        g.moveTo(x + dx + px * s + pr * s * 0.82, y + py * s - s * 0.14);
        g.arc(x + dx + px * s, y + py * s - s * 0.14, pr * s * 0.82, 0, Math.PI * 2);
      }
      g.fill();
      g.restore();
    }
  }
  return c;
}

// A 2048×256 strip of distant scenery; the ground line is at the bottom edge of the upper 232 px.
function skyline(m) {
  const c = canvas(2048, 256),
    g = c.getContext("2d"),
    r = seeded(17),
    B = 232,
    key = m.district;
  const poly = (pts, fill, line = true) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (line) g.stroke();
  };
  const box = (x, y, w, h, fill) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill);
  const disc = (x, y, rad, fill, line = true) => {
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (line) g.stroke();
  };
  const hills = (base, amp, period, fill, phase = 0) => {
    const pts = [[0, 256]];
    for (let x = 0; x <= 2048; x += 16) {
      const a = (x / 2048) * Math.PI * 2;
      pts.push([x, base - amp * (0.55 + 0.3 * Math.sin(a * period + phase) + 0.15 * Math.sin(a * (period * 3 + 1) + phase * 2))]);
    }
    pts.push([2048, 256]);
    poly(pts, fill, false);
  };
  const lit = m.night ? "#ffd978" : mix(m.near, "#fff1d0", 0.55);
  const windows = (x, y, w, h) => {
    g.fillStyle = lit;
    for (let wx = x + 6; wx < x + w - 6; wx += 12) for (let wy = y + 8; wy < y + h - 8; wy += 15) if (r() < (m.night ? 0.45 : 0.7)) g.fillRect(wx, wy, 5, 7);
  };
  g.strokeStyle = m.night ? "rgba(10,6,24,.8)" : mix(m.near, "#2a1d35", 0.55);
  g.lineWidth = 2.5;
  g.lineJoin = "round";
  const roof = mix(m.near, "#c8323f", m.night ? 0.12 : 0.4);
  const sea = mix(m.horizon, m.top, 0.6);
  const water = () => {
    g.fillStyle = sea;
    g.fillRect(0, B - 26, 2048, 56);
    g.fillStyle = mix(sea, "#ffffff", m.night ? 0.2 : 0.55);
    for (let i = 0; i < 90; i++) g.fillRect(r() * 2020, B - 22 + r() * 30, 10 + r() * 22, 2);
  };

  if (key === "kar" || key === "canyon") {
    for (const [base, hgt, fill, snow] of [[B, 190, m.far, key === "kar"], [B + 6, 112, m.near, key === "kar"]]) {
      let x = -60;
      while (x < 2048) {
        const w = 190 + r() * 190,
          h = hgt * (0.55 + r() * 0.45);
        for (const dx of [0, 2048, -2048]) {
          if (key === "canyon") poly([[x + dx, 256], [x + dx + w * 0.18, base - h * 0.62], [x + dx + w * 0.34, base - h * 0.68], [x + dx + w * 0.38, base - h * 0.8], [x + dx + w * 0.66, base - h * 0.8], [x + dx + w * 0.74, base - h * 0.55], [x + dx + w, 256]], fill);
          else {
            const px = x + dx + w / 2;
            poly([[x + dx, 256], [px, base - h], [x + dx + w, 256]], fill);
            if (snow) {
              const t = 0.3, hh = 256 - (base - h), half = (w / 2) * t;
              poly([[px - half, base - h + hh * t], [px, base - h], [px + half, base - h + hh * t], [px + half * 0.45, base - h + hh * t * 0.75], [px, base - h + hh * t * 1.1], [px - half * 0.5, base - h + hh * t * 0.8]], m.night ? "#8e96cc" : "#f8faff", false);
            }
          }
        }
        x += w * 0.62;
      }
    }
    if (key === "kar")
      for (let i = 0; i < 130; i++) {
        const x = r() * 2030, h = 18 + r() * 24;
        poly([[x, B + 6], [x + h * 0.3, B + 6 - h], [x + h * 0.6, B + 6]], mix(m.near, "#2f6858", 0.5), false);
      }
  } else if (key === "liman" || key === "sahil") {
    hills(B - 20, 66, 3, m.far, key === "sahil" ? 1.3 : 0);
    water();
    if (key === "liman") {
      for (let x = 90; x < 2000; x += 330 + r() * 120) {
        const h = 110 + r() * 50, col = mix(m.near, "#d9463e", 0.4);
        box(x, B - h, 9, h, col);
        box(x + 54, B - h, 9, h, col);
        box(x - 36, B - h - 14, 170, 14, col);
        g.beginPath();
        g.moveTo(x + 112, B - h);
        g.lineTo(x + 112, B - h + 48);
        g.stroke();
        box(x + 100, B - h + 48, 24, 16, mix(m.near, "#f7bd2c", 0.5));
        for (let i = 0; i < 5; i++) box(x + 100 + (i % 3) * 36, B - 18 - (i > 2 ? 18 : 0), 34, 18, mix(m.near, ["#2f9e98", "#f7bd2c", "#d9463e"][i % 3], 0.45));
      }
    } else {
      for (let x = 40; x < 1960; x += 250 + r() * 160) {
        if (r() < 0.5) {
          // An island with a few roofs.
          g.beginPath();
          g.ellipse(x + 60, B - 14, 80 + r() * 30, 34 + r() * 18, 0, Math.PI, 0);
          g.fillStyle = m.near;
          g.fill();
          g.stroke();
          for (let i = 0; i < 3; i++) poly([[x + 25 + i * 26, B - 40], [x + 36 + i * 26, B - 52], [x + 47 + i * 26, B - 40]], roof);
        } else {
          poly([[x, B - 8], [x + 52, B - 8], [x + 42, B + 4], [x + 9, B + 4]], mix(m.near, "#d9463e", 0.4));
          poly([[x + 26, B - 10], [x + 26, B - 70], [x + 54, B - 14]], m.night ? "#8a86b8" : "#fff6e0");
        }
      }
    }
    // The lighthouse.
    poly([[1490, B], [1500, B - 120], [1522, B - 120], [1532, B]], mix(m.horizon, "#ffffff", m.night ? 0.25 : 0.8));
    box(1497, B - 92, 28, 24, roof);
    box(1498, B - 140, 26, 20, m.night ? "#ffe9a0" : m.near);
    poly([[1494, B - 140], [1511, B - 160], [1528, B - 140]], roof);
  } else if (key === "sanayi") {
    hills(B - 10, 74, 4, m.far, 2);
    for (let x = 0; x < 2000; ) {
      const w = 80 + r() * 90, h = 34 + r() * 42;
      const teeth = [[x, 256], [x, B - h]];
      for (let t = 0; t < 3; t++) teeth.push([x + ((t + 1) * w) / 3, B - h - 22], [x + ((t + 1) * w) / 3, B - h]);
      teeth.push([x + w, 256]);
      poly(teeth, m.near);
      windows(x, B - h, w, h);
      if (r() < 0.4) {
        const ch = h + 50 + r() * 60;
        box(x + w * 0.6, B - ch, 17, ch - h, roof);
        for (let i = 0; i < 3; i++) disc(x + w * 0.6 + 16 + i * 20, B - ch - 14 - i * 9, 10 + i * 5, m.night ? m.far : mix(m.horizon, "#ffffff", 0.5), false);
      }
      x += w + 14 + r() * 40;
    }
  } else if (key === "lunapark") {
    hills(B - 6, 70, 3, m.far, 0.6);
    for (const [wx, rad] of [[360, 92], [1420, 74]]) {
      const cy = B - rad - 24;
      g.lineWidth = 6;
      g.beginPath();
      g.arc(wx, cy, rad, 0, Math.PI * 2);
      g.moveTo(wx - rad * 0.5, B);
      g.lineTo(wx, cy);
      g.lineTo(wx + rad * 0.5, B);
      for (let i = 0; i < 10; i++) {
        g.moveTo(wx, cy);
        g.lineTo(wx + Math.cos((i / 10) * 6.283) * rad, cy + Math.sin((i / 10) * 6.283) * rad);
      }
      g.stroke();
      g.lineWidth = 2.5;
      for (let i = 0; i < 10; i++) disc(wx + Math.cos((i / 10) * 6.283) * rad, cy + Math.sin((i / 10) * 6.283) * rad, 9, m.night ? "#ffd978" : ["#d9463e", "#f7bd2c", "#2f9e98"][i % 3]);
    }
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(640, B - 30);
    g.bezierCurveTo(760, B - 190, 850, B - 10, 960, B - 100);
    g.bezierCurveTo(1030, B - 160, 1110, B - 30, 1180, B - 36);
    g.stroke();
    for (let x = 660; x < 1180; x += 40) g.fillRect(x, B - 62, 4, 62);
    g.lineWidth = 2.5;
    for (let x = 20; x < 2000; x += 100 + r() * 90) {
      const w = 56 + r() * 30;
      box(x, B - 24, w, 40, mix(m.near, "#fff1d0", 0.25));
      poly([[x - 6, B - 24], [x + w / 2, B - 66 - r() * 20], [x + w + 6, B - 24]], mix(m.near, ["#d9463e", "#e0528c", "#2f9e98"][(r() * 3) | 0], 0.55));
    }
  } else {
    hills(B - 24, 96, 3, m.far, 0.2);
    // A storybook Turkish town: tiled roofs, cypresses and a mosque on the hill.
    const stone = mix(m.near, "#fff1d0", m.night ? 0.14 : 0.45);
    for (const mx of [520, 1560]) {
      for (const dx of [-86, 78]) {
        box(mx + dx, B - 148, 11, 150, stone);
        box(mx + dx - 4, B - 118, 19, 8, stone);
        poly([[mx + dx - 2, B - 148], [mx + dx + 5.5, B - 182], [mx + dx + 13, B - 148]], m.near);
      }
      box(mx - 58, B - 56, 116, 58, stone);
      g.beginPath();
      g.arc(mx, B - 56, 46, Math.PI, 0);
      g.fillStyle = mix(m.near, "#2f9e98", 0.3);
      g.fill();
      g.stroke();
      box(mx - 2, B - 116, 4, 14, m.near);
    }
    for (let x = 0; x < 2030; x += 36 + r() * 46) {
      if (Math.abs(x - 500) < 110 || Math.abs(x - 1540) < 110) continue;
      if (r() < 0.2) {
        g.beginPath();
        g.ellipse(x + 10, B - 30, 9, 34 + r() * 16, 0, 0, Math.PI * 2);
        g.fillStyle = mix(m.near, "#2f6858", 0.45);
        g.fill();
        g.stroke();
      } else {
        const w = 34 + r() * 24, h = 22 + r() * 34;
        box(x, B - h, w, h + 24, mix(m.near, ["#f2a65a", "#8fd0c0", "#f4d58d", "#e98a84"][(r() * 4) | 0], m.night ? 0.1 : 0.4));
        poly([[x - 4, B - h], [x + w / 2, B - h - 18], [x + w + 4, B - h]], roof);
        windows(x, B - h, w, h);
      }
    }
  }
  // Haze: the foot of the skyline melts into the fog colour of the real ground.
  g.globalCompositeOperation = "source-atop";
  const hz = new T.Color(m.horizon).getHexString();
  const fade = g.createLinearGradient(0, B - 90, 0, B + 4);
  fade.addColorStop(0, `#${hz}00`);
  fade.addColorStop(1, `#${hz}ff`);
  g.fillStyle = fade;
  g.fillRect(0, B - 90, 2048, 116);
  return c;
}

const raw = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return new T.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** The sky dome. Only perspective cameras can see it, so high views hide it and pay nothing. */
export function buildSky(scene, m, horizon = m.horizon) {
  const sunDir = new T.Vector3();
  // Painted a little to the side of "ahead" so it can actually be seen from the road.
  sunDir.set(-0.45, m.night ? 0.24 : 0.17, -0.86).normalize(); // direction in dome space
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: raw(m.top) },
      horizon: { value: raw(horizon) },
      sunColor: { value: raw(m.night ? "#f4f2ff" : m.sun) },
      sunDir: { value: sunDir },
      sunSize: { value: m.cover > 0.65 ? 0 : 1 },
      stars: { value: m.stars },
      night: { value: m.night ? 1 : 0 },
      haze: { value: m.weather === "fog" ? 1 : 0 },
      drift: { value: 0 },
      clouds: { value: tex(clouds(m)) },
      land: { value: tex(skyline(m)) },
    },
    // Angles come from the sphere's own UVs: no trigonometry per pixel, which matters on weak GPUs.
    vertexShader: `varying vec3 vDir; varying vec2 vSky;
      void main() {
        vDir = position * 0.01;
        vSky = vec2(uv.x, (uv.y - 0.5) * 3.14159265);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
        gl_Position.z *= 0.999999; // at the far plane: only pixels nothing else covered are shaded
      }`,
    fragmentShader: `uniform vec3 top, horizon, sunColor, sunDir;
      uniform float sunSize, stars, night, haze, drift;
      uniform sampler2D clouds, land;
      varying vec3 vDir; varying vec2 vSky;
      void main() {
        float az = vSky.x, el = vSky.y;
        vec3 col = mix(horizon, top, smoothstep(0.02, 0.55, el));
        if (stars > 0.0 && el > 0.1) {
          vec2 cell = vec2(az * 420.0, el * 70.0);
          float h = fract(sin(dot(floor(cell), vec2(12.99, 78.23))) * 43758.55);
          col += vec3(0.85, 0.87, 1.0) * step(0.965, h) * smoothstep(0.32, 0.1, length(fract(cell) - 0.5));
        }
        float c = dot(vDir, sunDir); // cosine of the angle to the sun
        if (sunSize > 0.0 && c > 0.98) {
          float disc = smoothstep(0.99894, 0.99912, c);
          if (night > 0.5) disc *= smoothstep(0.036, 0.042, distance(vDir, normalize(sunDir + vec3(0.03, 0.012, 0.0)))); // crescent
          col = mix(col, sunColor, max(disc, 0.28 * smoothstep(0.98, 0.99894, c)));
        }
        float cv = (el - 0.075) / 0.5;
        if (cv > 0.0 && cv < 1.0) {
          vec4 k = texture2D(clouds, vec2(az * 2.0 + drift, cv));
          col = mix(col, k.rgb, k.a * (1.0 - smoothstep(0.75, 1.0, cv)));
        }
        float lv = (el + 0.022) / 0.21;
        if (lv > 0.0 && lv < 1.0) {
          vec4 l = texture2D(land, vec2(az * 2.0, lv));
          col = mix(col, l.rgb, l.a * (1.0 - haze * 0.55));
        }
        if (el < 0.012) col = mix(col, horizon, 1.0 - smoothstep(-0.012, 0.012, el));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(100, 32, 32), mat);
  dome.frustumCulled = false;
  dome.renderOrder = 1000; // after the solid world
  dome.userData.textures = [mat.uniforms.clouds.value, mat.uniforms.land.value];
  dome.onBeforeRender = (r, s, camera) => {
    dome.position.copy(camera.position);
    dome.updateMatrixWorld();
    dome.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, dome.matrixWorld);
  };
  scene.add(dome);
  return dome;
}

// -------------------------------------------------------------- night glow ----
let glowTexture;
function glowTex() {
  if (glowTexture) return glowTexture;
  const c = canvas(64, 64),
    g = c.getContext("2d"),
    gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.3, "rgba(255,255,255,.55)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return (glowTexture = new T.CanvasTexture(c));
}
export const glowMat = (color, opacity) =>
  new T.MeshBasicMaterial({ color, map: glowTex(), transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });

/** Camera-facing halos in one draw call: [x, y, z, size] per lamp. */
export function halos(points, color, opacity) {
  const quad = new T.PlaneGeometry(1, 1);
  const g = new T.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute("position", quad.attributes.position);
  g.setAttribute("uv", quad.attributes.uv);
  g.setAttribute("spot", new T.InstancedBufferAttribute(new Float32Array(points.flat()), 4));
  g.instanceCount = points.length;
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { map: { value: glowTex() }, color: { value: raw(color) }, opacity: { value: opacity } },
    vertexShader: `attribute vec4 spot; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(spot.xyz, 1.0);
        mv.xy += position.xy * spot.w;
        mv.z += 0.7;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 color; uniform float opacity; varying vec2 vUv;
      void main() { gl_FragColor = vec4(color, texture2D(map, vUv).a * opacity); }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  return mesh;
}

// Where the lamps stand. Park lots reuse the posts already in the district art.
export function lampSpots(course) {
  const b = course.box, out = [];
  if (course.mode === "race" && course.race?.loop) {
    const loop = course.race.loop, edge = (course.race.barrierR || (course.race.halfW || 8) + 3.2) + 0.9;
    let run = 0, side = 1;
    for (let i = 1; i < loop.length; i++) {
      const p = loop[i];
      run += Math.hypot(p.x - loop[i - 1].x, p.z - loop[i - 1].z);
      if (run < 26) continue;
      run = 0;
      side = -side;
      out.push({ x: p.x + Math.cos(p.h) * side * edge, z: p.z - Math.sin(p.h) * side * edge, y: p.y || 0, tx: -Math.cos(p.h) * side, tz: Math.sin(p.h) * side, post: true });
    }
  } else if (course.mode === "drag") {
    for (let z = 2, side = 1; z > b.minZ + 8; z -= 17, side = -side) out.push({ x: side * 10.2, z, y: 0, tx: -side, tz: 0, post: true });
  } else {
    for (const [x, z, t] of [[b.minX - 1.8, b.minZ + 2.2, 1], [b.maxX + 1.4, b.minZ + 1.4, -1], [b.minX - 1.95, b.maxZ - 0.2, 1]]) out.push({ x, z, y: 0, tx: t, tz: 0 });
  }
  return out;
}

export function buildNightLights(scene, course, m) {
  const fog = m.weather === "fog";
  if (!m.night && !fog) return;
  const spots = lampSpots(course);
  const k = new Kit();
  k.lo = true;
  const heads = [], pools = [];
  for (const s of spots) {
    const hx = s.x + s.tx * 0.95, hz = s.z + s.tz * 0.95;
    if (s.post) {
      k.cyl([s.x, s.y + 2.3, s.z], 0.09, 4.8, C.trim, "y", { seg: 6 });
      k.bar([s.x, s.y + 4.65, s.z], [hx, s.y + 4.85, hz], 0.07, C.trim).ball([hx, s.y + 4.65, hz], 0.26, C.lamp, [1, 0.65, 1], { ink: false });
    }
    heads.push([hx, s.y + 4.6, hz, fog ? 3.6 : 2.7]);
    pools.push([s.x + s.tx * 2.4, s.y + 0.045, s.z + s.tz * 2.4]);
  }
  if (k.parts.length) {
    const g = new T.Group();
    k.buildChunks(g, { line: 0.03 }, 40);
    scene.add(g);
  }
  if (!heads.length) return;
  scene.add(halos(heads, "#ffd784", fog ? 0.5 : 0.85));
  const disc = new T.PlaneGeometry(10, 10);
  disc.rotateX(-Math.PI / 2);
  const inst = new T.InstancedMesh(disc, glowMat("#ffc266", fog ? 0.16 : 0.36), pools.length);
  const o = new T.Object3D();
  pools.forEach((p, i) => {
    o.position.set(...p);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  });
  inst.frustumCulled = false;
  scene.add(inst);
}

// A fan of light: narrow at the bumper, wide and fading ahead.
let fanTexture;
function fanMat(opacity) {
  if (!fanTexture) {
    const c = canvas(128, 256),
      g = c.getContext("2d");
    for (let y = 0; y < 256; y++) {
      const t = 1 - y / 255; // 0 at the bumper
      const half = 24 + 40 * t,
        a = Math.min(1, t * 9) * (1 - t) ** 1.4;
      const gr = g.createLinearGradient(64 - half, 0, 64 + half, 0);
      gr.addColorStop(0, "rgba(255,255,255,0)");
      gr.addColorStop(0.3, `rgba(255,255,255,${a})`);
      gr.addColorStop(0.7, `rgba(255,255,255,${a})`);
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(64 - half, y, half * 2, 1);
    }
    fanTexture = new T.CanvasTexture(c);
  }
  return new T.MeshBasicMaterial({ color: "#ffe9b0", map: fanTexture, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
}

/** Painted headlight beams and lamp glow that travel with a vehicle. Purely visual; upgrades still brighten. */
export function addBeams(model, spec, level = 0) {
  const L = spec?.lights || model.lights;
  const front = L?.frontZ ?? (spec?.length || 4.2) * 0.48,
    tail = L?.tailZ ?? -(spec?.length || 4.2) * 0.48,
    lx = L?.lx ?? 0.6;
  const reach = 8 + level * 1.6;
  const geo = new T.PlaneGeometry(5.6, reach);
  geo.rotateX(-Math.PI / 2);
  const beam = new T.Mesh(geo, fanMat(0.42 + level * 0.08));
  beam.position.set(0, 0.05, front + reach * 0.5);
  const lamps = halos(
    [[-lx, L?.frontY ?? 0.65, front + 0.05, 0.9 + level * 0.12], [lx, L?.frontY ?? 0.65, front + 0.05, 0.9 + level * 0.12]],
    "#fff0bc",
    0.7,
  );
  const tails = halos([[-lx, L?.tailY ?? 0.7, tail - 0.05, 0.5], [lx, L?.tailY ?? 0.7, tail - 0.05, 0.5]], "#ff2a3a", 0.45);
  model.vehicle.add(beam, lamps, tails);
}
