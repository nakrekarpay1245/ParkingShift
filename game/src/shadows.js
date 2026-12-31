// Cached static shadows (docs/PERF.md). The sun's map is drawn with the static casters only when its
// window moves; every other frame that saved depth is copied back and just the moving casters are drawn
// on top. Depth testing gives the same texels as drawing everything at once.
import * as T from "three";

const at = new T.Vector3(), instance = new T.Matrix4();

export class ShadowCache {
  constructor(renderer) {
    this.r = renderer;
    this.statics = new Set();
    this.sun = null;
    this.cache = null;
    this.key = "";
    this.stamp = 0; // bump to force a redraw
    this.dirty = []; // patches of the map the moving casters drew on last frame
    const map = renderer.shadowMap, draw = map.render;
    map.render = (lights, scene, camera) => {
      if (!map.enabled) return;
      if (lights.length !== 1 || lights[0] !== this.sun || !this.statics.size) return draw.call(map, lights, scene, camera);
      this.draw(draw.bind(map), lights, scene, camera);
    };
  }

  /** `live` is everything that may move (see batch.js); every other caster is baked. */
  collect(scene, sun, live) {
    this.dispose();
    this.sun = sun;
    const walk = (o, moving) => {
      moving ||= live.has(o);
      if (!moving && o.castShadow && o.isMesh) this.statics.add(o);
      for (const c of o.children) walk(c, moving);
    };
    walk(scene, false);
  }

  draw(draw, lights, scene, camera) {
    const shadow = this.sun.shadow, p = this.sun.position, t = this.sun.target.position;
    const key = [p.x, p.y, p.z, t.x, t.y, t.z].map((v) => v.toFixed(3)).join() + shadow.mapSize.x + "|" + shadow.map?.texture.id + "|" + this.stamp;
    const off = [];
    const without = (skip) =>
      scene.traverseVisible((o) => {
        if (o.castShadow && o.isMesh && skip(o)) (off.push(o), (o.castShadow = false));
      });
    const restore = () => {
      for (const o of off) o.castShadow = true;
      off.length = 0;
    };
    if (key !== this.key || !shadow.map) {
      without((o) => !this.statics.has(o));
      draw(lights, scene, camera);
      restore();
      if (!this.cache || this.cache.width !== shadow.map.width) {
        this.cache?.dispose();
        this.cache = new T.WebGLRenderTarget(shadow.map.width, shadow.map.height, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      }
      this.copy(shadow.map, this.cache);
      this.key = key.replace(/\|[^|]*\|/, "|" + shadow.map.texture.id + "|");
    } else for (const rect of this.dirty) this.copy(this.cache, shadow.map, rect);
    without((o) => this.statics.has(o));
    const moving = [];
    scene.traverseVisible((o) => o.castShadow && o.isMesh && moving.push(o));
    const clear = this.r.clear;
    this.r.clear = () => {};
    try {
      draw(lights, scene, camera);
    } finally {
      this.r.clear = clear;
      restore();
    }
    this.patches(shadow, moving);
  }

  /** Where the moving casters landed, in map pixels; only these need restoring next frame. */
  patches(shadow, moving) {
    const cam = shadow.camera, size = shadow.map.width, out = this.dirty;
    out.length = 0;
    const add = (sphere, matrix) => {
      at.copy(sphere.center).applyMatrix4(matrix);
      const radius = (sphere.radius * matrix.getMaxScaleOnAxis() * size) / (2 * cam.right) + 3;
      at.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
      const x = ((at.x + 1) / 2) * size, y = ((at.y + 1) / 2) * size;
      const x0 = Math.max(0, Math.floor(x - radius)), y0 = Math.max(0, Math.floor(y - radius));
      const x1 = Math.min(size, Math.ceil(x + radius)), y1 = Math.min(size, Math.ceil(y + radius));
      if (x1 > x0 && y1 > y0) out.push([x0, y0, x1, y1]);
    };
    for (const o of moving) {
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!o.isInstancedMesh) add(g.boundingSphere, o.matrixWorld);
      else
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, instance);
          add(g.boundingSphere, instance.premultiply(o.matrixWorld));
        }
    }
  }

  copy(from, to, [x0, y0, x1, y1] = [0, 0, from.width, from.height]) {
    const r = this.r, gl = r.getContext(), prev = r.getRenderTarget();
    r.setRenderTarget(to); // creates the framebuffer on first use
    const src = r.properties.get(from).__webglFramebuffer, dst = r.properties.get(to).__webglFramebuffer;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
    gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.setRenderTarget(prev);
  }

  dispose() {
    this.cache?.dispose();
    this.cache = null;
    this.statics.clear();
    this.dirty.length = 0;
    this.sun = null;
    this.key = "";
  }
}
