// Graphics tiers and the colour grade.
//
// Post-processing is deliberately not a full-screen pass: the canvas already has hardware anti-aliasing, the
// ink hull already draws the outlines and the vignette is plain CSS. The grade is folded into the material
// shaders through three's custom tone-mapping hook, so it costs a few instructions per pixel, no extra
// render target, no extra draw call, and it never touches the HTML text, the signs or the parking goal
// (those materials set `toneMapped: false`). Bloom is painted: soft halos on the lamps (atmosphere.js).
import * as T from "three";

export const TIERS = {
  low: { name: "low", dpr: 1, shadowMap: 0, grade: false, particles: 0.4, inkRange: 28 },
  medium: { name: "medium", dpr: 1.35, shadowMap: 1024, grade: true, particles: 0.7, inkRange: 70 },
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

/** In automatic mode, steps down one tier after about three seconds of slow frames. It never steps back up,
 *  so the picture cannot flip back and forth. */
export class Governor {
  constructor() {
    this.avg = 1 / 60;
    this.slow = 0;
  }
  sample(dt, tier) {
    if (dt > 0.12) return null; // tab switch or load hitch
    this.avg += (dt - this.avg) * 0.05;
    this.slow = this.avg > 1 / 40 ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.slow < 3 || tier === "low") return null;
    this.slow = 0;
    this.avg = 1 / 60;
    return ORDER[ORDER.indexOf(tier) - 1];
  }
}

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
      if (o.isMesh && !o.isInstancedMesh && o.frustumCulled && o.material.fog !== false) {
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
      const s = o.geometry.boundingSphere;
      const d = this.centre.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(camera.position) - s.radius;
      const range = o.material.side === T.BackSide ? Math.min(inkRange, fogFar) : fogFar;
      let overhead = false;
      if (roof < Infinity) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        overhead = o.geometry.boundingBox.min.y + o.matrixWorld.elements[13] > roof;
      }
      if (d < range && !overhead) o.layers.set(0);
      else o.layers.disable(0);
    }
  }
}
