// Static scenery batching (docs/PERF.md). Runs once, after a level has been built.
//
// Everything the view does not hold a reference to can never move, so it is merged by material into
// square cells (frustum, fog-range and shadow culling keep working per cell). Plain-coloured cel and
// standard materials that differ only in colour are folded into one vertex-coloured material, which
// shades identically. Anything referenced by the view is treated as live and left exactly as it was.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const CELL = 24; // metres
const INSTANCE_CELL = 64;
const SKIP = ["scene", "r", "holder", "el", "culler", "governor", "course", "art", "rig", "savedMaterials", "carSpec"];
const SPLIT_CELL = 64;

/** Every Object3D and material reachable from the view's own fields: these may be animated later. */
export function liveSet(view, skipKeys = SKIP) {
  const live = new Set(), seen = new Set();
  const walk = (v, depth) => {
    if (!v || typeof v !== "object" || seen.has(v) || depth > 7) return;
    seen.add(v);
    if (v.isScene || v.isBufferGeometry || v.isTexture || v.isWebGLRenderer || ArrayBuffer.isView(v) || v.nodeType) return;
    if (v.isObject3D) {
      live.add(v);
      return; // the whole subtree stays untouched
    }
    if (v.isMaterial) return void live.add(v);
    if (Array.isArray(v) || v instanceof Set || v instanceof Map) for (const x of v.values()) walk(x, depth + 1);
    else for (const k in v) walk(v[k], depth + 1);
  };
  for (const k in view) if (!skipKeys.includes(k)) walk(view[k], 0);
  return live;
}

const bakeable = (m, live) =>
  !live.has(m) && (m.isMeshToonMaterial || m.isMeshStandardMaterial) && !m.isMeshPhysicalMaterial &&
  !m.map && !m.emissiveMap && !m.alphaMap && !m.normalMap && !m.vertexColors && !m.transparent && m.visible &&
  m.emissive.getHex() === 0 && !Object.prototype.hasOwnProperty.call(m, "onBeforeCompile");

const signature = (m) =>
  [m.type, m.color?.getHexString(), m.map?.uuid, m.emissive?.getHexString(), m.emissiveIntensity, m.roughness, m.metalness,
    m.transparent, m.opacity, m.side, m.vertexColors, m.depthWrite, m.depthTest, m.toneMapped, m.fog, m.blending, m.alphaTest,
    m.flatShading, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.gradientMap?.uuid, m.visible,
    m.onBeforeCompile.toString(), m.customProgramCacheKey()].join("|");

const shared = new Map();
function bakedMat(m) {
  const key = m.isMeshToonMaterial
    ? `toon|${m.side}|${m.gradientMap?.uuid}|${m.toneMapped}`
    : `std|${m.side}|${m.roughness}|${m.metalness}|${m.toneMapped}|${m.flatShading}`;
  let out = shared.get(key);
  if (!out) {
    out = m.clone();
    out.color.set(0xffffff);
    out.vertexColors = true;
    out.forceSinglePass = m.forceSinglePass;
    shared.set(key, out);
  }
  return out;
}

/** World-space copy of one mesh's geometry, ready to merge. */
function worldGeometry(mesh, bakeColor) {
  const src = mesh.geometry, geo = src.clone(), m = mesh.matrixWorld;
  geo.clearGroups();
  if (!geo.index) {
    const n = geo.attributes.position.count;
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    geo.setIndex(new T.BufferAttribute(idx, 1));
  }
  // The ink hull offset is added before the model matrix, so it takes the matrix's linear part as is.
  const ink = geo.attributes.aInk;
  if (ink) {
    const e = m.elements;
    for (let i = 0; i < ink.count; i++) {
      const x = ink.getX(i), y = ink.getY(i), z = ink.getZ(i);
      ink.setXYZ(i, e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z);
    }
  }
  geo.applyMatrix4(m);
  if (m.determinant() < 0) {
    const a = geo.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
  }
  if (!mesh.material.map) {
    geo.deleteAttribute("uv");
    geo.deleteAttribute("uv1");
  }
  if (bakeColor) {
    const n = geo.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) bakeColor.toArray(c, i * 3);
    geo.setAttribute("color", new T.BufferAttribute(c, 3));
  }
  return geo;
}

const layout = (geo) =>
  Object.keys(geo.attributes).sort().map((n) => {
    const a = geo.attributes[n];
    return `${n}:${a.itemSize}:${a.array.constructor.name}:${a.normalized}`;
  }).join(",");

function splitInstances(scene, mesh) {
  const m = new T.Matrix4(), p = new T.Vector3(), cells = new Map();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    p.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
    minX = Math.min(minX, p.x), maxX = Math.max(maxX, p.x), minZ = Math.min(minZ, p.z), maxZ = Math.max(maxZ, p.z);
    const key = Math.floor(p.x / INSTANCE_CELL) + "," + Math.floor(p.z / INSTANCE_CELL);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  if (Math.max(maxX - minX, maxZ - minZ) <= INSTANCE_CELL * 1.5 || cells.size < 2) return;
  const color = new T.Color();
  for (const ids of cells.values()) {
    const part = new T.InstancedMesh(mesh.geometry, mesh.material, ids.length);
    ids.forEach((id, i) => {
      mesh.getMatrixAt(id, m);
      part.setMatrixAt(i, m);
      if (mesh.instanceColor) (mesh.getColorAt(id, color), part.setColorAt(i, color));
    });
    part.applyMatrix4(mesh.matrixWorld);
    part.castShadow = mesh.castShadow;
    part.receiveShadow = mesh.receiveShadow;
    part.renderOrder = mesh.renderOrder;
    part.userData = { ...mesh.userData, chunk: true };
    part.computeBoundingSphere();
    scene.add(part);
  }
  mesh.removeFromParent();
  mesh.dispose();
}

/** Cuts one long merged mesh (rails along a whole strip) into cells, so that culling can reject most of it. */
function splitLong(mesh, cache) {
  const geo = mesh.geometry, index = geo.index, pos = geo.attributes.position;
  const count = index ? index.count : pos.count;
  const id = geo.id + ":" + mesh.matrixWorld.elements.join();
  let parts = cache.get(id);
  if (!parts) {
    const cells = new Map(), p = new T.Vector3();
    for (let i = 0; i < count; i += 3) {
      let x = 0, z = 0;
      const tri = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j));
      for (const v of tri) (p.fromBufferAttribute(pos, v).applyMatrix4(mesh.matrixWorld), (x += p.x / 3), (z += p.z / 3));
      const key = Math.floor(x / SPLIT_CELL) + "," + Math.floor(z / SPLIT_CELL);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(...tri);
    }
    parts = [...cells.values()].map((ids) => {
      const out = new T.BufferGeometry(), remap = new Map(), order = [];
      const idx = ids.map((v) => {
        if (!remap.has(v)) (remap.set(v, order.length), order.push(v));
        return remap.get(v);
      });
      for (const name in geo.attributes) {
        const a = geo.attributes[name], array = new a.array.constructor(order.length * a.itemSize);
        order.forEach((v, i) => array.set(a.array.subarray(v * a.itemSize, (v + 1) * a.itemSize), i * a.itemSize));
        out.setAttribute(name, new T.BufferAttribute(array, a.itemSize, a.normalized));
      }
      out.setIndex(new T.BufferAttribute(new (order.length > 65535 ? Uint32Array : Uint16Array)(idx), 1));
      return out;
    });
    cache.set(id, parts);
  }
  return parts.map((g) => {
    const out = new T.Mesh(g, mesh.material);
    out.applyMatrix4(mesh.matrixWorld);
    out.castShadow = mesh.castShadow;
    out.receiveShadow = mesh.receiveShadow;
    out.renderOrder = mesh.renderOrder;
    out.userData.ink = mesh.userData.ink;
    return out;
  });
}

export function batchStatic(view) {
  const scene = view.scene;
  scene.updateMatrixWorld(true);
  const live = liveSet(view);
  const groups = new Map(), instanced = [], done = [], still = [];
  const box = new T.Box3();
  const cuts = new Map(), long = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || !o.visible || !o.frustumCulled || Array.isArray(o.material)) return;
    for (let q = o; q; q = q.parent) if (live.has(q)) return;
    const g = o.geometry;
    if (o.material.map || o.material.transparent || o.material.isShaderMaterial || g.morphAttributes.position || g.drawRange.count !== Infinity) return;
    if ((g.index ? g.index.count : g.attributes.position.count) < 6000) return;
    box.setFromObject(o);
    if (Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 200) long.push(o);
  });
  const cutGeos = new Set();
  for (const o of long) {
    const parts = splitLong(o, cuts);
    if (parts.length < 2) continue;
    scene.add(...parts);
    for (const p of parts) p.updateMatrixWorld(true);
    cutGeos.add(o.geometry);
    o.removeFromParent();
  }
  const visit = (o) => {
    if (live.has(o) || !o.visible) return;
    for (const c of o.children) visit(c);
    if (o.isMesh || o.isGroup) still.push(o);
    if (!o.isMesh || Array.isArray(o.material) || live.has(o.material) && o.isInstancedMesh) return;
    if (o.isInstancedMesh) {
      if (o.count >= 8 && o.frustumCulled) instanced.push(o);
      return;
    }
    const m = o.material, g = o.geometry;
    if (o.children.length || !o.frustumCulled || o.isSkinnedMesh || m.transparent || m.isShaderMaterial || g.isInstancedBufferGeometry) return;
    if (Object.prototype.hasOwnProperty.call(o, "onBeforeRender") || g.morphAttributes.position || g.drawRange.count !== Infinity) return;
    box.setFromObject(o);
    // Ground planes and other very large single pieces are already one draw each.
    if (box.max.x - box.min.x > CELL * 2 || box.max.z - box.min.z > CELL * 2) return;
    const bake = bakeable(m, live);
    const mat = bake ? bakedMat(m) : m;
    // The top-down camera lifts away whatever hangs above the car, so high pieces stay in their own batches.
    const high = box.min.y > 2.2 ? Math.round(box.min.y * 2) : 0;
    const key = [bake || !live.has(m) ? (bake ? mat.uuid : signature(m)) : m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, Boolean(o.userData.ink),
      Math.floor((box.min.x + box.max.x) / 2 / CELL), Math.floor((box.min.z + box.max.z) / 2 / CELL), high].join("/");
    let list = groups.get(key);
    if (!list) groups.set(key, (list = { mat, bake, items: [] }));
    list.items.push(o);
  };
  visit(scene);

  const reuse = new Map();
  for (const { mat, bake, items } of groups.values()) {
    if (items.length < 2) continue;
    // Draw order inside a batch follows material age, as three's own sort does (matters for coplanar faces).
    items.sort((a, b) => a.material.id - b.material.id);
    // A prop and its ink hull share geometry; so do their batches.
    const id = items.map((o) => o.geometry.id + ":" + o.matrixWorld.elements.join(",")).join(";") + + (bake ? items.map((o) => o.material.color.getHex()).join() : "") + Boolean(mat.map);
    const byLayout = new Map();
    for (const o of items) {
      const geo = worldGeometry(o, bake ? o.material.color : null), key = layout(geo);
      if (!byLayout.has(key)) byLayout.set(key, { geos: [], meshes: [] });
      byLayout.get(key).geos.push(geo);
      byLayout.get(key).meshes.push(o);
    }
    for (const [key, { geos, meshes }] of byLayout) {
      if (meshes.length < 2) continue;
      let geo = reuse.get(id + key);
      if (!geo) reuse.set(id + key, (geo = mergeGeometries(geos, false)));
      geos.forEach((g) => g.dispose());
      const first = meshes[0];
      const out = new T.Mesh(geo, mat);
      out.castShadow = first.castShadow;
      out.receiveShadow = first.receiveShadow;
      out.renderOrder = first.renderOrder;
      out.userData.ink = first.userData.ink;
      out.matrixAutoUpdate = false;
      scene.add(out);
      done.push(...meshes);
    }
  }
  const gone = new Set();
  for (const o of done) {
    gone.add(o.geometry);
    o.removeFromParent();
  }
  for (const o of instanced) splitInstances(scene, o);
  cutGeos.forEach((g) => gone.add(g));
  scene.traverse((o) => o.geometry && gone.delete(o.geometry));
  gone.forEach((g) => g.dispose());
  // What is left and static never needs its matrix rebuilt.
  for (const o of still) {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  }
  return live;
}

/** Medium and low: matte static surfaces (road, ground, walls) use the far cheaper Lambert shading. */
export function matte(view) {
  const live = liveSet(view), made = new Map();
  const visit = (o) => {
    if (live.has(o)) return;
    const m = o.material;
    if (o.isMesh && m?.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !live.has(m) && m.roughness >= 0.7 && m.metalness <= 0.15 && !m.normalMap && !m.roughnessMap) {
      let out = made.get(m);
      if (!out) {
        out = new T.MeshLambertMaterial();
        for (const k of ["map", "vertexColors", "transparent", "opacity", "side", "depthWrite", "toneMapped", "fog", "polygonOffset", "polygonOffsetFactor", "polygonOffsetUnits", "alphaTest", "visible", "emissiveMap", "emissiveIntensity"]) out[k] = m[k];
        out.color.copy(m.color);
        out.emissive.copy(m.emissive);
        made.set(m, out);
        view.savedMaterials.push(m, out);
      }
      o.material = out;
    }
    o.children.forEach(visit);
  };
  visit(view.scene);
}
