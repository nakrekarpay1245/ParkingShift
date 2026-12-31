// A fixed number of dynamic lights (docs/PERF.md). Showing or hiding a light changes the light count,
// which makes three.js rebuild the shader of every lit surface: a stutter on the first brake, reverse or
// nitro. The car's own point lights therefore only describe what is wanted; on the high tier one pooled
// light, always in the scene, shows the most important of them. Medium and low rely on the painted glows.
import * as T from "three";

const shown = (o) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};

export class CarLightPool {
  /** `sources` in order of importance; missing entries are ignored. */
  constructor(body, sources, enabled) {
    this.body = body;
    this.sources = sources.filter(Boolean);
    for (const s of this.sources) s.layers.set(1); // the camera never sees layer 1
    this.light = null;
    if (enabled && this.sources.length) {
      this.light = new T.PointLight("#ffffff", 0, 10, 1.55);
      body.add(this.light);
    }
  }
  update() {
    const l = this.light;
    if (!l) return;
    const s = this.sources.find((s) => s.intensity > 0 && shown(s));
    if (!s) return void (l.intensity = 0);
    l.color.copy(s.color);
    l.intensity = s.intensity;
    l.distance = s.distance;
    l.decay = s.decay;
    s.updateWorldMatrix(true, false);
    this.body.worldToLocal(l.position.setFromMatrixPosition(s.matrixWorld));
  }
}
