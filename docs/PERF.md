# Performance

## How to measure

```sh
npm run build                       # repository root: dist/index.html size
cd game && npm install
PLAYWRIGHT_DIR=/dir/with/node_modules/playwright node scripts/bench.mjs ../docs/out.json
node scripts/bench.mjs --scan       # same PLAYWRIGHT_DIR: which course per mode is heaviest
```

Heaviest scenes (most triangles in the first frame): Park `dik-park`, Race `zirve`, Drag `baron`.

**Read the numbers correctly.** These were taken in headless Chromium with **SwiftShader (no GPU), 2 cores**.

- *GPU-path* frame times are software rasterisation. They are good for before/after comparison on the same machine, not as device FPS. With 12–30 frames per scene, "worst 1%" is simply the worst frame.
- *CPU-only* drops every draw call, so it shows the game's own cost (simulation, scene traversal, HUD, GL submission) under CPU throttling. Those intervals are noisy too; compare *JS per frame* first.
- Draw calls and triangles are exact and include the shadow pass. They are counted per frame that actually drew.
- The benchmark reports a normal GPU name, so the game takes the same code path as on a device.
- Memory: JS heap after a forced GC, live WebGL buffer bytes, and the number of live textures.

## Baseline (before the safe optimisations in this phase)

**phone** — 390×844 @3x, CPU 4× slowed, tier `medium`, load 1580 ms

| scene | GPU-path frame avg / worst 1% (ms) | JS per frame (ms) | CPU-only interval avg / worst 1% (ms) | draw calls | triangles | JS heap MB | GL buffers MB | textures |
|---|---|---|---|---|---|---|---|---|
| menu | 216.7 / 333.3 | 2.4 | 16.7 / 16.8 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| garage | 213.3 / 400 | 5.1 | 39.9 / 61.1 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| park | 804.5 / 2350 | 7.4 | 18 / 125 | 105 | 312,234 | 8.8 | 19.9 | 17 |
| race | 645.7 / 1983.2 | 31.2 | 63.9 / 225.1 | 167 | 167,214 | 9.3 | 5.6 | 17 |
| drag | 775 / 2216.6 | 11.1 | 18.3 / 41.7 | 139 | 396,830 | 10.4 | 13.4 | 18 |

**desktop** — 1280×720 @1x, CPU 2× slowed, tier `high`, load 803 ms

| scene | GPU-path frame avg / worst 1% (ms) | JS per frame (ms) | CPU-only interval avg / worst 1% (ms) | draw calls | triangles | JS heap MB | GL buffers MB | textures |
|---|---|---|---|---|---|---|---|---|
| menu | 289.8 / 616.6 | 2 | 30.2 / 50.1 | 22 | 26,764 | 5.6 | 0.8 | 7 |
| garage | 363.4 / 716.7 | 2.9 | 116.2 / 166.7 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| park | 1626.9 / 3366.5 | 8.3 | 18.2 / 162.5 | 102 | 311,220 | 8.3 | 19.9 | 15 |
| race | 1057.5 / 2999.9 | 20.2 | 73.7 / 241.7 | 169 | 168,639 | 9.1 | 5.3 | 17 |
| drag | 1312.7 / 3616.5 | 8.1 | 17.9 / 41.7 | 141 | 394,361 | 10.3 | 12.5 | 18 |

| file | kB | gzip kB |
|---|---|---|
| `src/game.html` | 1224 | 390 |
| `dist/index.html` | 1421 | 451 |

## After the safe optimisations

**phone** — 390×844 @3x, CPU 4× slowed, tier `medium`, load 1396 ms

| scene | GPU-path frame avg / worst 1% (ms) | JS per frame (ms) | CPU-only interval avg / worst 1% (ms) | draw calls | triangles | JS heap MB | GL buffers MB | textures |
|---|---|---|---|---|---|---|---|---|
| menu | 197.9 / 366.6 | 2.3 | 16.7 / 16.8 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| garage | 198.5 / 383.4 | 6.1 | 38.9 / 50.1 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| park | 949.3 / 4516.5 | 7.1 | 17.7 / 116.7 | 105 | 313,610 | 8.9 | 19.9 | 17 |
| race | 596.5 / 1983.2 | 28.7 | 60.8 / 208.3 | 166 | 168,391 | 9.4 | 5.6 | 17 |
| drag | 785.9 / 1616.6 | 8 | 17 / 37.5 | 139 | 397,192 | 10.4 | 13.4 | 18 |

**desktop** — 1280×720 @1x, CPU 2× slowed, tier `high`, load 706 ms

| scene | GPU-path frame avg / worst 1% (ms) | JS per frame (ms) | CPU-only interval avg / worst 1% (ms) | draw calls | triangles | JS heap MB | GL buffers MB | textures |
|---|---|---|---|---|---|---|---|---|
| menu | 259.8 / 450 | 1.2 | 25.7 / 33.4 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| garage | 251 / 716.6 | 1.9 | 75.4 / 100.1 | 22 | 26,764 | 5.7 | 0.8 | 7 |
| park | 1180.5 / 2216.6 | 6.4 | 18 / 154.2 | 100 | 309,995 | 8.4 | 19.9 | 16 |
| race | 873.2 / 2349.8 | 15.5 | 62.4 / 233.3 | 168 | 169,586 | 9.1 | 5.3 | 17 |
| drag | 1009.1 / 2999.8 | 6 | 17 / 33.4 | 140 | 395,535 | 10.2 | 12.5 | 18 |

| file | kB | gzip kB |
|---|---|---|
| `src/game.html` | 1173 | 363 |
| `dist/index.html` | 1370 | 426 |


Changed in this phase (same machine, same script):

| what | before | after |
|---|---|---|
| JS per frame, race (phone / desktop) | 31.2 / 20.2 ms | **28.7 / 15.5 ms** |
| JS per frame, park (desktop) / drag (desktop) | 8.3 / 8.1 ms | **6.4 / 6.0 ms** |
| load to painted menu (phone / desktop) | 1580 / 803 ms | **1396 / 706 ms** |
| `src/game.html` | 1224 kB / 390 kB gzip | **1173 kB / 363 kB gzip** |
| `dist/index.html` (shell) | 1421 kB / 451 kB gzip | **1370 kB / 426 kB gzip** |
| GL contexts after 14 garage↔drive trips | 16 created, 1 leaked renderer per trip | **2 (view + preview), nothing leaked** |
| JS heap after those trips | grew 9.9 → 12.4 MB | flat (10.9 → 10.9 MB) |
| attribute/class writes per frame (park / race / drag) | 2.5 / 3.4 / 2.7 | **0.02 / 1.2 / 1.3** |
| shared materials re-deriving their shader program each frame | 4 (park), 3 (race), 3 (drag) | **1, 0, 0** |

What was done: the garage preview releases its WebGL renderer; instanced meshes no longer share
materials with ordinary meshes and flat double-sided sprites draw in one pass; HUD and backup-camera
DOM values are written only when they change; `unlock()` reuses one audio blip; demo routes are
delta-encoded (lossless, checked against the previous file); the harness/duplicate wrapper and
unused dependencies are gone.

Frame times in the GPU-path column are software-rasterised and noisy here (park moved both ways
between runs); the JS-per-frame and load columns are the meaningful ones. Draw calls and triangles
are unchanged by design: this phase did not touch what is rendered. A pixel comparison of five
scenes (park first level before/after visiting the garage, night rain, the heaviest race and drag)
between the build before and after these changes showed 0 differing pixels.

## Rendering bottlenecks for phase 2, by priority

One frame at tier `high`, chase camera (draw calls / thousand triangles):

| scene | full | shadows off | shadows and ink outlines off | meshes / shadow casters |
|---|---|---|---|---|
| Park `dik-park` | 109 / 319 | 72 / 212 | 47 / 108 | 104 / 37 |
| Race `zirve` | 172 / 170 | 137 / 121 | 109 / 73 | 225 / 59 |
| Drag `baron` | 146 / 400 | 101 / 251 | 67 / 142 | **1042 / 500** |

1. **Drag strip is not batched.** 1042 meshes, 500 of them casting shadows. Merge static scenery by material (as `mergeStatic` does for cars) in spatial chunks, or instance the repeats. Expected: far less per-frame traversal/culling work and far fewer shadow draws.
2. **Shadow pass: about a third of all triangles.** The map is redrawn every frame although almost everything is static. Cache the static shadow map and redraw only moving casters, or use a tighter caster list and drop shadows for small props.
3. **Ink outlines (inverted hull): roughly another third of the remaining triangles.** Use simplified hulls, a shorter `inkRange` on phones, or skip hulls on small and distant props.
4. **High-poly merged meshes** in Park (single meshes of 42k, 23k and 19k triangles): reduce bevel and cylinder segments on repeated props, and split them so frustum culling can reject parts.
5. **Smoke pool** draws 96–120 icosahedra (7.7k triangles) with `frustumCulled = false`; use a billboard or a low-poly shape.
6. **Fill rate on phones** (not measurable without a GPU): DPR 1.35 at tier `medium`, `MeshStandardMaterial` on many surfaces and 3–4 lights. Profile on a real device; consider Lambert or toon for matte surfaces and dynamic resolution.
7. **Menu and garage** redraw at full rate for a slowly turning car; cap them to 30 fps.
8. **Race CPU cost** is the highest (about 30 ms of JS per frame at 4× throttle): 69 materials and 225 meshes to traverse, plus three rivals and the minimap.


## Phase 2: rendering performance

Measured with `game/scripts/perfshot.mjs` (deterministic clock and random; 960×600, exact draw calls
and triangles of one drawn frame, shadow pass included). No GPU: **none of this is device FPS.**

| scene (tier high) | draw calls | triangles |
|---|---|---|
| menu / garage | 22 → 22 | 26,764 → 26,764 |
| park `dik-park`, start | 103 → 55 | 313k → 187k |
| race `zirve`, start / driving | 167 → 119 / 131 → 83 | 168k → 139k / 121k → 100k |
| drag `baron`, start / driving | 139 → 91 / 144 → 94 | 391k → 233k / 408k → 251k |
| drag `baron`, medium | 139 → 91 | 391k → 146k |
| drag `baron`, low | 94 → 80 | 242k → 117k |

`scripts/bench.mjs`, phone profile (CPU 4× slowed, SwiftShader), before → after on one machine:

| | park | race | drag |
|---|---|---|---|
| frame, GPU path avg (ms) | 909 → 950 | 688 → 710 | 833 → 792 |
| worst frame, GPU path (ms) | 3500 → 2500 | 2900 → 1567 | 2633 → 1683 |
| JS per frame, draws dropped (ms) | 11.7 → 12.9 | 33.0 → 23.6 | 15.6 → 15.2 |

Menu load in the same runs: 1517 → 1752 ms (median of 3; the menu path was barely changed, not investigated).

Picture at high against the original build: menu and garage identical; in game 0.01–0.25 % of pixels
differ by more than 12/255 (single pixels on outline edges; snow 0.8 %, part of it falling flakes).

What was done: `batch.js` (static batching in cells, chunked instancing, long-mesh splitting, Lambert
below high), `shadows.js` (cached static shadows), `hulls.js` (cheaper ink), `lights.js` (constant light
count), lite scenery geometry below high, packed particle pools, two-way `Governor`, shader warm-up,
non-blocking reversing camera, 30 fps preview, cached minimap outline, `fpsmeter.js`.
`node tests/governor.mjs` tests the governor (not part of `npm test`: package.json was not edited).

Known limits: changing quality in the pause menu rebuilds geometry detail only at the next level.
Saved automatic choice: localStorage `parkshift.gfx.v1` (outside the save).

Rejected: full-screen post/upscaling pass (cost and look); turning MSAA off on low (visible);
dropping the fill light (changes colours); merging the parts of the animated cars (risk to wheels,
paint and lamps); removing every zero-width hull triangle (flags changed colour at high);
copying the whole cached shadow map each frame (slower in the benchmark).
