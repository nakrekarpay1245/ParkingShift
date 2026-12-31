// Graphics tiers and the colour grade.
//
// Post-processing is deliberately not a full-screen pass: the canvas already has hardware anti-aliasing, the
// ink hull already draws the outlines and the vignette is plain CSS. The grade is folded into the material
// shaders through three's custom tone-mapping hook, so it costs a few instructions per pixel, no extra
// render target, no extra draw call, and it never touches the HTML text, the signs or the parking goal
// (those materials set `toneMapped: false`). Bloom is painted: soft halos on the lamps (atmosphere.js).
import * as T from "three";

export const TIERS = {
  low: { name: "low", dpr: 1, shadowMap: 0, grade: false, particles: 0.4, inkRange: 24 },
  medium: { name: "medium", dpr: 1.35, shadowMap: 1024, grade: true, particles: 0.7, inkRange: 56 },
  high: { name: "high", dpr: 1.65, shadowMap: 1536, grade: true, particles: 1, inkRange: 110 },
};
const ORDER = ["low", "medium", "high"];

T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `vec3 CustomToneMapping( vec3 color ) {
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = mix( vec3( l ), color, 1.09 );                       // enamel paint: a touch richer
    color *= mix( vec3( 0.95, 0.96, 1.07 ), vec3( 1.035, 1.01, 0.95 ), smoothstep( 0.03, 0.55, l ) ); // plum shade, warm light
    return saturate( color * toneMappingExposure );
  }`,
);

export const gradeMapping = (tier) => (tier.grade ? T.CustomToneMapping : T.NoToneMapping);

/** Best guess before any frame has been drawn. The governor corrects it while playing. */
export function detectTier(software) {
  if (software) return "low";
  const nav = globalThis.navigator || {};
  const cores = nav.hardwareConcurrency || 4,
    memory = nav.deviceMemory || 4; // not reported by Safari or Firefox
  const touch = globalThis.matchMedia?.("(pointer: coarse)").matches;
  if (touch) return cores <= 4 || memory <= 3 ? "low" : "medium";
  return cores <= 2 || memory <= 2 ? "medium" : "high";
}

export const SCALES = [1, 0.9, 0.8, 0.7, 0.6];

/**
 * Automatic quality. Resolution goes down first and fastest; a tier is only dropped when the lowest
 * resolution is still under about 34 fps. Both come back: resolution after a calm spell, a tier once full
 * resolution has stayed smooth (the view applies it at the next level, never mid-drive). A step that does
 * not help (CPU-bound, or a browser capped at 30 Hz) is undone, and every failed step up doubles the wait.
 */
export class Governor {
  constructor(scale = 1) {
    this.step = Math.max(0, SCALES.indexOf(scale));
    this.patience = 4; // calm seconds needed before trying a step up
    this.rest();
    this.trial = null;
    this.hold = 0;
    this.backoff = 30;
  }
  get scale() {
    return SCALES[this.step];
  }
  rest(warmup = 1.5) {
    this.wait = warmup; // load hitches and shader warm-up are not the device's speed
    this.time = this.frames = this.calm = 0;
  }
  /** Feed every drawn frame. Returns "scale", "down", "up" or null. */
  sample(dt, tier) {
    if (dt > 0.25) return null; // tab switch
    if (this.wait > 0) return (this.wait -= dt), null;
    this.time += dt;
    this.frames++;
    if (this.time < 1) return null;
    const avg = this.time / this.frames, span = this.time;
    this.time = this.frames = 0;
    this.hold = Math.max(0, this.hold - span);
    if (this.trial) {
      const t = this.trial;
      this.trial = null;
      if (t.dir > 0 && avg > 0.0185 && avg > t.avg * 1.08) {
        this.patience = Math.min(120, this.patience * 2);
        this.step++;
        return (this.wait = 0.3), "scale";
      }
      if (t.dir < 0 && avg > t.avg * 0.93 && avg < 1 / 28) {
        // Vsync hides small gains (30 ms of work still shows as 33), so keep going to the lowest step.
        // Only if that buys nothing either is it not fill-bound: put the pixels back and wait longer.
        this.wait = 0.3;
        if (this.step < SCALES.length - 1) {
          this.step++;
          this.trial = t;
        } else {
          this.step = t.from;
          this.hold = this.backoff;
          this.backoff = Math.min(600, this.backoff * 3);
        }
        return "scale";
      }
    }
    if (avg > 0.019) {
      this.calm = 0;
      if (avg > 1 / 34 && this.step === SCALES.length - 1) {
        this.slow = (this.slow || 0) + span;
        if (this.slow >= 3 && tier !== "low") {
          this.slow = 0;
          this.step = 1;
          this.patience = Math.min(120, this.patience * 2);
          this.rest();
          return "down";
        }
      } else if (this.step < SCALES.length - 1 && !this.hold) {
        this.trial = { dir: -1, avg, from: this.step };
        this.step += avg > 1 / 30 && this.step < SCALES.length - 2 ? 2 : 1;
        this.wait = 0.3;
        return "scale";
      }
      return null;
    }
    this.slow = 0;
    this.calm += span;
    if (this.calm < this.patience) return null;
    this.calm = 0;
    if (this.step > 0) {
      this.trial = { dir: 1, avg };
      this.step--;
      this.wait = 0.3;
      return "scale";
    }
    return tier === "high" || avg > 0.0175 ? null : "up";
  }
}

export const tierAbove = (name) => ORDER[Math.min(2, ORDER.indexOf(name) + 1)];
export const tierBelow = (name) => ORDER[Math.max(0, ORDER.indexOf(name) - 1)];

/** Road views on long tracks submit hundreds of chunks that the fog already paints out completely, and ink
 *  lines far too thin to see. Both are skipped. Layers are used so game logic keeps control of `visible`. */
export class Culler {
  constructor() {
    this.list = null;
    this.centre = new T.Vector3();
  }
  collect(scene, skip) {
    this.list = [];
    scene.updateMatrixWorld(true);
    const walk = (o) => {
      if (o === skip) return;
      if (o.isMesh && (!o.isInstancedMesh || o.userData.chunk) && o.frustumCulled && o.material.fog !== false) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        this.list.push(o);
      }
      o.children.forEach(walk);
    };
    walk(scene);
    this.culled = false;
  }
  /** `roof` (top-down view only) lifts away whatever hangs above that height, such as a gantry beam that would
   *  hide the car from straight above. Decks and lifts the car stands on stay: the height follows the car. */
  update(camera, fogFar, inkRange, roof = Infinity) {
    if (!camera.isPerspectiveCamera) {
      if (this.culled) for (const o of this.list) o.layers.set(0);
      this.culled = false;
      return;
    }
    this.culled = true;
    for (const o of this.list) {
      const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
      const d = this.centre.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(camera.position) - s.radius;
      const range = o.material.side === T.BackSide ? Math.min(inkRange, fogFar) : fogFar;
      let overhead = false;
      if (roof < Infinity && !o.isInstancedMesh) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        overhead = o.geometry.boundingBox.min.y + o.matrixWorld.elements[13] > roof;
      }
      if (d < range && !overhead) o.layers.set(0);
      else o.layers.disable(0);
    }
  }
}
