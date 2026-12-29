// Weather you can see: rain, splashes and puddles; snow and drifts; low mist. Visual only, grip and braking
// stay in drive.js. Particles are animated on the GPU (one draw call per kind, nothing updated per drop),
// stay thin and faint over the road, and never cover the parking goal. Everything eases in over two seconds.
import * as T from "three";
import { Kit, C } from "./art.js";

const RAMP = 2; // seconds
const BOX = 46,
  TOP = 15;

function seeded(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function instanced(count, base, seed) {
  const r = seeded(seed);
  const g = new T.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.attributes.position);
  g.setAttribute("uv", base.attributes.uv);
  const data = new Float32Array(count * 4);
  for (let i = 0; i < data.length; i++) data[i] = r();
  g.setAttribute("seed", new T.InstancedBufferAttribute(data, 4));
  g.instanceCount = count;
  g.userData.max = count;
  return g;
}

// Shared by the particle shaders: a world-anchored box of particles that wraps around the point of interest.
const WRAP = `attribute vec4 seed; uniform float time, k; uniform vec3 focus; varying float vA; varying vec2 vUv;
  vec2 wrap(vec2 p) { return mod(p - focus.xz + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)} + focus.xz; }`;

function particles(scene, geo, vertex, fragment, uniforms) {
  const mat = new T.ShaderMaterial({ uniforms, vertexShader: WRAP + vertex, fragmentShader: fragment, transparent: true, depthWrite: false });
  const m = new T.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  scene.add(m);
  return m;
}

function blobTexture(rim) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const path = (s) => {
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2,
        rad = s * (48 + Math.sin(a * 3 + 1) * 6 + Math.sin(a * 5) * 2);
      g[i ? "lineTo" : "moveTo"](64 + Math.cos(a) * rad, 64 + Math.sin(a) * rad);
    }
    g.fill();
  };
  g.fillStyle = "rgba(255,255,255,.75)";
  path(1);
  g.globalCompositeOperation = "source-atop";
  if (rim) {
    // two painted glints, the same language as the car glass
    g.fillStyle = "#ffffff";
    g.save();
    g.translate(64, 64);
    g.rotate(-0.6);
    g.fillRect(-34, -22, 44, 7);
    g.fillRect(-14, -8, 30, 4);
    g.restore();
  }
  return new T.CanvasTexture(c);
}

// Flat spots on the drivable surface: {x, y, z}. Park lots, the drag strip or along the race loop.
function surfaceSpots(course, n, r) {
  const out = [],
    b = course.box;
  const loop = course.mode === "race" && course.race?.loop;
  for (let i = 0; i < n; i++) {
    if (loop) {
      const p = loop[(r() * loop.length) | 0],
        lat = (r() - 0.5) * (course.race.halfW || 8) * 1.7;
      out.push({ x: p.x + Math.cos(p.h) * lat, y: p.y || 0, z: p.z - Math.sin(p.h) * lat, h: p.h });
    } else if (course.mode === "drag") out.push({ x: (r() - 0.5) * 15, y: 0, z: b.minZ + 6 + r() * (b.maxZ - b.minZ - 8), h: 0 });
    else out.push({ x: b.minX + 1.5 + r() * (b.maxX - b.minX - 3), y: 0, z: b.minZ + 1.5 + r() * (b.maxZ - b.minZ - 3), h: r() * 6 });
  }
  return out;
}

function decals(scene, spots, material, size) {
  const geo = new T.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const inst = new T.InstancedMesh(geo, material, spots.length);
  const o = new T.Object3D();
  spots.forEach((s, i) => {
    const [w, l] = size(i);
    o.position.set(s.x, s.y + 0.019, s.z);
    o.rotation.y = s.h || 0;
    o.scale.set(w, 1, l);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  });
  inst.frustumCulled = false;
  inst.renderOrder = -1;
  scene.add(inst);
  return inst;
}

export class Weather {
  /** `clear` is the same place and hour without weather: what we fade in from. */
  constructor(scene, course, { mood, clear, lights, sky, tier, still, lamps = [] }) {
    this.scene = scene;
    this.mood = mood;
    this.clear = clear;
    this.lights = lights;
    this.sky = sky;
    this.still = still;
    this.rainy = /rain/.test(mood.weather);
    this.snowy = Boolean(course.ice);
    this.foggy = mood.weather === "fog";
    this.time = 0;
    this.k = still ? 1 : 0;
    this.systems = [];
    this.fogFinal = scene.fog ? [scene.fog.near, scene.fog.far] : [60, 132];
    this.fogStart = mood.weather === "clear" || mood.weather === "night" ? this.fogFinal : [this.fogFinal[1] * 0.5, this.fogFinal[1] * 1.3];
    this.wet = [];
    const u = () => ({ time: { value: 0 }, k: { value: this.k }, focus: { value: new T.Vector3() } });
    const quad = new T.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);
    const r = seeded(404);

    if (this.rainy) {
      const drops = particles(
        scene,
        instanced(900, quad, 7),
        `void main() {
          float speed = 17.0 + seed.w * 7.0;
          vec3 p = vec3(seed.x * ${BOX}.0 + time * 1.6, mod(seed.y * ${TOP}.0 - time * speed, ${TOP}.0), seed.z * ${BOX}.0);
          p.xz = wrap(p.xz);
          p.y += focus.y;
          vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p + vec3(-0.09, 1.25, 0.0), 1.0);
          vec2 d = normalize(b.xy - a.xy);
          vec4 mv = mix(a, b, position.y);
          mv.xy += vec2(d.y, -d.x) * position.x * 0.05;
          vUv = uv;
          vA = k * (projectionMatrix[3][3] > 0.5 ? 1.0 : smoothstep(2.0, 9.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
        `varying float vA; varying vec2 vUv;
        void main() { gl_FragColor = vec4(0.82, 0.9, 1.0, 0.5 * vA * (1.0 - vUv.y * 0.7)); }`,
        u(),
      );
      this.systems.push(drops);
      const flat = new T.PlaneGeometry(1, 1);
      flat.rotateX(-Math.PI / 2);
      this.splashes = particles(
        scene,
        instanced(260, flat, 11),
        `void main() {
          float cycle = time * 2.1 + seed.w * 7.0, n = floor(cycle), t = fract(cycle);
          vec2 p = wrap(fract(seed.xz + n * vec2(0.618, 0.383)) * ${BOX}.0);
          float size = 0.14 + t * 0.52;
          vec3 w = vec3(p.x + position.x * size, focus.y + 0.06, p.y + position.z * size);
          vUv = uv;
          vA = k * (1.0 - t);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
        `varying float vA; varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float ring = smoothstep(0.55, 0.75, d) * (1.0 - smoothstep(0.85, 1.0, d));
          gl_FragColor = vec4(0.86, 0.93, 1.0, ring * vA * 0.75);
        }`,
        u(),
      );
      this.systems.push(this.splashes);
      // Puddles mirror the sky.
      const area = (course.box.maxX - course.box.minX) * (course.box.maxZ - course.box.minZ);
      const n = course.mode === "race" ? 130 : course.mode === "drag" ? 90 : Math.min(46, Math.round(area / 22));
      const water = new T.Color(mood.night ? "#6f79c8" : "#c9dcf6");
      this.puddle = new T.MeshBasicMaterial({ color: water, map: blobTexture(true), transparent: true, opacity: 0, depthWrite: false });
      decals(scene, surfaceSpots(course, n, r), this.puddle, () => [1.2 + r() * 2.2, 0.8 + r() * 1.5]);
      if (mood.night && lamps.length) {
        // Lamps smear long warm reflections across the wet ground, toward the viewer.
        this.smear = new T.MeshBasicMaterial({ color: "#ffbe62", map: blobTexture(false), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
        this.smearMesh = decals(scene, lamps.map((l) => ({ x: l.x + l.tx * 1.6, y: l.y + 0.012, z: l.z + l.tz * 1.6 + 2.4 })), this.smear, () => [0.9, 7]);
      }
      // Wet ground is darker and cooler. Only painted ground surfaces carry a texture map.
      scene.traverse((o) => {
        const m = o.material;
        if (m?.map && (m.isMeshLambertMaterial || m.isMeshStandardMaterial)) this.wet.push([m, m.color.clone(), m.color.clone().multiply(new T.Color("#bcc3da"))]);
      });
    }

    if (this.snowy) {
      const flake = new T.PlaneGeometry(1, 1);
      const snow = particles(
        scene,
        instanced(750, flake, 23),
        `uniform float sway;
        void main() {
          float speed = 1.3 + seed.w * 1.2;
          vec3 p = vec3(seed.x * ${BOX}.0 + time * 0.5 + sin(time * 0.9 + seed.y * 40.0) * sway, mod(seed.y * ${TOP}.0 - time * speed, ${TOP}.0), seed.z * ${BOX}.0 + cos(time * 0.7 + seed.x * 30.0) * sway);
          p.xz = wrap(p.xz);
          p.y += focus.y;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          mv.xy += position.xy * (0.07 + seed.w * 0.08);
          vUv = uv;
          vA = k * (projectionMatrix[3][3] > 0.5 ? 1.0 : smoothstep(2.0, 7.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
        `varying float vA; varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(1.0), (1.0 - smoothstep(0.55, 1.0, d)) * 0.9 * vA);
        }`,
        { ...u(), sway: { value: 0.7 } },
      );
      this.systems.push(snow);
      this.drifts(scene, course, r);
    }

    if (this.foggy) this.mist(scene, course, r);
    this.setTier(tier);
    this.apply();
  }

  // Ploughed snow banks just outside the drivable area.
  drifts(scene, course, r) {
    if (course.mode && course.mode !== "park") return;
    const b = course.box,
      k = new Kit();
    k.lo = true;
    const heap = (x, z, turn) => {
      const long = 0.8 + r() * 0.8;
      k.ball([x, -0.08, z], 0.5, "#f4f7ff", turn ? [0.8, 0.55 + r() * 0.3, long * 1.6] : [long * 1.6, 0.55 + r() * 0.3, 0.8], { ink: false });
      if (r() < 0.5) k.ball([x + r() * 0.4, 0.02, z + r() * 0.3], 0.3, C.white, [1.2, 0.7, 1], { ink: false });
    };
    for (let x = b.minX; x <= b.maxX; x += 2.1) heap(x, b.minZ - 0.75, false), heap(x + 0.6, b.maxZ + 0.75, false);
    for (let z = b.minZ; z <= b.maxZ; z += 2.1) heap(b.minX - 1.15, z, true), heap(b.maxX + 0.75, z, true);
    const g = new T.Group();
    k.buildChunks(g, { line: 0.02 });
    scene.add(g);
  }

  // Soft banks of mist that sit beyond the road edges.
  mist(scene, course, r) {
    const spots = [],
      b = course.box;
    const loop = course.mode === "race" && course.race?.loop;
    if (loop) {
      const edge = (course.race.barrierR || (course.race.halfW || 8) + 3.2) + 7;
      for (let i = 0; i < loop.length; i += Math.max(1, (loop.length / 50) | 0)) {
        const p = loop[i],
          s = r() < 0.5 ? -1 : 1;
        spots.push([p.x + Math.cos(p.h) * s * edge, p.z - Math.sin(p.h) * s * edge, p.y || 0]);
      }
    } else {
      for (let x = b.minX - 6; x <= b.maxX + 6; x += 8) spots.push([x, b.minZ - 7, 0], [x + 3, b.maxZ + 10, 0]);
      for (let z = b.minZ; z <= b.maxZ; z += course.mode === "drag" ? 14 : 8) spots.push([b.minX - 8, z, 0], [b.maxX + 9, z + 3, 0]);
    }
    const geo = instanced(spots.length, new T.PlaneGeometry(1, 1), 31);
    const at = new Float32Array(spots.flatMap(([x, z, y]) => [x, y + 1.1, z]));
    geo.setAttribute("at", new T.InstancedBufferAttribute(at, 3));
    const uniforms = { time: { value: 0 }, k: { value: this.k }, focus: { value: new T.Vector3() }, color: { value: new T.Vector3() } };
    const c = new T.Color(this.mood.horizon).lerp(new T.Color("#ffffff"), 0.55);
    uniforms.color.value.fromArray(c.convertLinearToSRGB().toArray());
    const mesh = particles(
      scene,
      geo,
      `attribute vec3 at;
      void main() {
        vec3 p = at + vec3(sin(time * 0.13 + seed.x * 6.3) * 2.5, 0.0, cos(time * 0.11 + seed.y * 6.3) * 1.5);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * vec2(10.0 + seed.z * 5.0, 2.8 + seed.w * 1.6);
        vUv = uv;
        vA = k;
        gl_Position = projectionMatrix * mv;
      }`,
      `uniform vec3 color; varying float vA; varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        gl_FragColor = vec4(color, (1.0 - smoothstep(0.1, 1.0, d)) * 0.36 * vA);
      }`,
      uniforms,
    );
    this.systems.push(mesh);
  }

  /** Reduced motion: about a third of the particles, no splashes or sway, and no fade-in. */
  setStill(still) {
    if (still === this.still) return;
    this.still = still;
    this.setTier(this.tier);
  }

  setTier(tier) {
    this.tier = tier;
    if (this.still) this.k = 1;
    for (const m of this.systems) {
      const max = m.geometry.userData.max;
      m.geometry.instanceCount = m.geometry.attributes.at ? max : Math.round(max * tier.particles * (this.still ? 0.35 : 1));
      if (m.material.uniforms.sway) m.material.uniforms.sway.value = this.still ? 0 : 0.7;
    }
    if (this.splashes) this.splashes.visible = tier.name !== "low" && !this.still;
    if (this.smearMesh) this.smearMesh.visible = tier.name !== "low";
  }

  get animating() {
    return this.systems.length > 0 || this.k < 1;
  }

  update(dt, drive, rig, mode) {
    this.time += dt * (this.still ? 0.6 : 1);
    this.k = Math.min(1, this.k + dt / RAMP);
    const ortho = mode === 0 || mode === 1;
    for (const m of this.systems) {
      const u = m.material.uniforms;
      u.time.value = this.time;
      // High views look at their own centre; road views look ahead of the car.
      if (ortho) u.focus.value.set(rig.look.x, drive.y, rig.look.z);
      else u.focus.value.set(drive.x + Math.sin(drive.h) * 12, drive.y, drive.z + Math.cos(drive.h) * 12);
    }
    if (this.sky) this.sky.material.uniforms.drift.value = this.still ? 0 : this.time * 0.0016;
    this.apply(ortho);
  }

  apply(ortho = true) {
    const k = this.k * this.k * (3 - 2 * this.k);
    const { mood: m, clear: c, lights: l } = this;
    for (const s of this.systems) s.material.uniforms.k.value = k;
    if (this.puddle) this.puddle.opacity = 0.23 * k;
    if (this.smear) this.smear.opacity = 0.3 * k;
    for (const [mat, dry, wet] of this.wet) mat.color.copy(dry).lerp(wet, k);
    const mix = (target, a, b) => target.set(a).lerp(tmp.set(b), k);
    mix(l.hemi.color, c.sky, m.sky);
    mix(l.hemi.groundColor, c.ground, m.ground);
    mix(l.sun.color, c.sun, m.sun);
    l.hemi.intensity = c.hemi + (m.hemi - c.hemi) * k;
    l.sun.intensity = c.sunI + (m.sunI - c.sunI) * k;
    if (this.sky) {
      // The sky eases with the fog so the horizon never shows a seam. Its shader works in display colours.
      const u = this.sky.material.uniforms;
      mix(tmp2, c.top, m.top).convertLinearToSRGB();
      u.top.value.set(tmp2.r, tmp2.g, tmp2.b);
      mix(tmp2, c.horizon, m.horizon).convertLinearToSRGB();
      u.horizon.value.set(tmp2.r, tmp2.g, tmp2.b);
    }
    const fog = this.scene.fog;
    if (fog) {
      // The high views sit about 43 m above the road, so their haze starts further out.
      const push = ortho ? (this.foggy ? 31 : 36) : 0;
      fog.near = this.fogStart[0] + (this.fogFinal[0] - this.fogStart[0]) * k + push;
      fog.far = this.fogStart[1] + (this.fogFinal[1] - this.fogStart[1]) * k + push;
      mix(fog.color, c.horizon, m.horizon);
      this.scene.background.copy(fog.color);
    }
  }
}
const tmp = new T.Color(),
  tmp2 = new T.Color();
