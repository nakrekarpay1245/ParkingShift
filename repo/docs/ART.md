# PARKSHIFT art direction: "Ink & Enamel"

Enamel toys drawn by a comic artist, parked in a storybook Turkish seaside town.

## Three directions tried on the Volt RS

![Three sketches](art-directions.png)

Top to bottom, the same geometry rendered three ways:

| Direction | Idea | Verdict |
| --- | --- | --- |
| A. Die-cast vinyl | Glossy standard materials, very soft corners, no line | Pleasant up close, but reflections muddy the shape at follow distance and it looks like many other mobile games. |
| **B. Ink & enamel** | Three-tone cel shading, drawn ink hull, hard painted highlights, aubergine "black" | **Chosen.** The ink line keeps every silhouette readable against any ground, it reads as illustration, and it is cheap: toon shading, no environment maps. |
| C. Paper fold | Sharp facets, flat shading, pale paper colours | Charming, but small cars turn chalky and details dissolve. |

The sketch predates the lighting change. The first sketch of B was washed out under the old ACES tone mapping,
so the game now uses no tone mapping and a softer rig (`addWorldLights` in `src/art.js`).

## Rules

- **Shape:** every vehicle is a character. Exaggerate one idea per vehicle (the Volt's raised eyes and wagging ducktail,
  the Serçe's holiday luggage, the Fırtına's blower and fat rears). Real wheel arches, chunky tyres about 14 % over physics size.
- **Silhouette before colour:** a new variant needs a new outline (roof load, wing, body plan), not a recolour.
- **Line:** ink is `#2a1d35`, never pure black. Decals (windows, stripes, chalk) carry no line.
- **Glass:** painted, opaque blue with two diagonal white glints.
- **Colour:** warm creams, tomato, teal, mustard, plum. Lime stays reserved for the parking goal and the player's guidance.
- **Readability:** tall scenery only on the far and left sides (the camera looks from +x/+z). Camera-side dressing stays low.
  Obstacles fill exactly their collision box and sit on a dark kerb that marks it.

## Districts

Each campaign course names its district (`district` in `src/levels.js`), so scenery and lesson change together.
Custom courses still use `districtFor` in `src/world.js`; ice wins over everything.

| District | Used for | Story told at the edges |
| --- | --- | --- |
| Mahalle Pazarı | chapter 1, basics | Painted townhouses, tea tables, market stalls, laundry, cats, chalk hopscotch |
| Eski Liman | chapter 2, parking craft | Cranes, lighthouses, containers, fishing boats, gulls, anchor stencils |
| Sanayi Sitesi | chapter 3, switches and ramps; uphill drag | Repair shops with half-open shutters, a car on the lift, tyres and drums, gear stencils |
| Lunapark | moving obstacles, most drags | Ferris wheels, striped tents, bunting, balloon sellers, star stencils |
| Sahil Yolu | rain, oil, trailer | Beach huts, palms, parasols, sun loungers, fish and waves |
| Karlı Tepe | ice | Snow-roofed houses, pines, snowmen, sledges |

## How it is built

- `src/art.js`: palette, cel and ink materials, lights, and `Kit` (lofts, extrusions, decals, merge to one mesh).
- `src/designs/`: `base.js` (shared vehicle vocabulary), `wheels.js`, and one entry per car id for all 54.
- `src/model.js`: public API the game uses (wheels, lamps, beacons, trailer, ghost).
- `src/world.js`: districts, props, obstacles, cones, barrels, trackside.

A vehicle body is one vertex-coloured mesh plus one ink mesh sharing the same geometry. Scenery is merged into
spatial chunks. No textures are downloaded; ground and signs are drawn on canvas.

## Performance

Measured with `scripts/preview.mjs` in headless Chromium (software GL). Counts include the shadow pass.

| Average | Triangles before | after | Draw calls before | after |
| --- | --- | --- | --- | --- |
| One vehicle (54) | 6 341 | 18 073 | 48 | 17 |
| World view (10 sample scenes) | 23 864 | about 80 000 | 97 | 58 |

Vehicle figures were taken before the last small fixes. Draw calls are down, triangles are up roughly 3×. Frame rate on a
real phone has **not** been measured. If it is needed, the first levers are ink hulls on scenery, then wheel segments.

## Before / after

- [Vehicles 1–18](art-cars-A.jpg), [19–36](art-cars-B.jpg), [37–54](art-cars-C.jpg): follow, front ¾, side
- [World](art-world.jpg)

## Regenerating

`scripts/preview.mjs` needs Playwright and Chromium installed outside the project:

```
PLAYWRIGHT_DIR=/path/with/node_modules node scripts/preview.mjs cars sheet.png volt,serce
PLAYWRIGHT_DIR=/path/with/node_modules node scripts/preview.mjs world world.png 0,0:2,race:0
```
