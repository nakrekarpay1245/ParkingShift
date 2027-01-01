# PARKSHIFT UI: "Toybox"

The UI is made of the same things as the world (see `ART.md`): enamel toys with an aubergine ink line.
Buttons are chunky tiles that sink when pressed. Panels are cream cardboard. Pictures before words.

## Tokens

| Role | Value |
| --- | --- |
| Ink (lines, text) | `#2a1d35` |
| Cream / paper | `#fff1d0` / `#fffaf0` |
| Tomato (main action) | `#d8432f` |
| Mustard (coins, stars) | `#f7bd2c` |
| Teal (selected, confirm) | `#1f7a76` |
| Plum (secondary) | `#6b3f78` |
| Lime | `#b9e63a`: **only** the parking goal and guidance (coach hints, park checks) |

- **Type:** Manrope (already embedded), 800 for everything that is a label; 16 px body minimum, 13 px only for badges.
- **Space:** 4 · 8 · 12 · 16 · 24. **Radius:** 14 (chips), 22 (tiles), 28 (sheets). **Line:** 3 px ink. **Depth:** solid 5 px ink drop, no blur.
- **Touch:** every control at least 48 × 48 px; steering 72 px+, throttle 88 px.
- **Icons:** hand-made SVG stickers in `src/icons.js` (ink outline, flat enamel fill). No emoji, no icon fonts.

## Components

`.btn` (cream), `.btn.go` (tomato), `.btn.yes` (teal), `.ib` (round icon button), `.chip`, `.card`, `.sheet` (popup),
`.toast`, `.pedal` (driving control), `.badge` (in-HUD status), `kbd` (only on keyboard devices).

## Motion and sound

Press: sink 5 px. Open: spring in (`cubic-bezier(.3,1.5,.5,1)`). Close: quick drop. Reward: stars stamp one by one,
coins count up, confetti in the world. Failure / locked: wiggle. Sounds are named in `src/audio/sfx.js` and played through `sound.fx(name)`; a button that has its own sound does not also click (`clickSound` in `src/app.js`). "Hareketi azalt" removes all motion (`html.reduce-motion`); sound has its own switches.

## Rules

1. The game view is the whole screen. HUD lives in the corners and the top edge; the camera frames car and target
   inside the area the controls leave free (`View3D.insets`).
2. Show a thing only while it matters: hearts after damage, speed only in driving modes, park checks only near the spot,
   gear only when not plain D.
3. Teach by demonstration, once, at the moment of need (`src/hud.js`, stored in `parkshift.ui.v1`, never in the career save).
4. Input class on `<html>`: `is-touch` shows pedals, `is-keys` shows key caps. It follows the last input used.
5. Text is Turkish; upper-casing only through `toLocaleUpperCase("tr-TR")` or `lang="tr"` CSS.

## Progressive disclosure

A brand-new player sees only Play, Modes and Settings. After the first park, Garage, Courses, Quests and the wallet
appear on Home, and the camera and vehicle-button drawer appear in the HUD (keyboard shortcuts always work).
Before that the garage is still reachable through any mode screen or the pause menu's car button.

## Inventory (nothing may get lost)

| Area | Features → where they live now |
| --- | --- |
| Home | next level (big play), 3D car preview, modes, garage, quests (trophy), settings, coins/stars (→ records) |
| Mode select | Park, Race, Drag, course editor, per-mode records |
| Online | nickname, host, join by code or link, lobby (code, share, players, course count, car rule, start), race board, countdown, waiting standings, results, rematch, end race, leave (confirm), connection errors |
| Race / Drag setup | event cards with stars, best time and lock reason, rival line or track note, replay hints, active car (quick pick), start (Enter) |
| Courses | 33 courses in 4 chapter tabs + own courses (play, edit, delete, empty state), locked state, stars, milestone badge |
| Garage | 54 cars, 5 categories, prev/next (arrows), buy + confirm, select, test-select, engine audition, stats and equipment, 4 upgrades, paint, rims, spoiler |
| Quick car | owned cars (all in free test), link to garage |
| HUD | pause, retry, camera ×6, fullscreen, horn, lights, left/right signal, hazard, weather cycle, finish session, manual P-R-N-D, creep gear, nitro, mouse nitro, drag up-shift pad, health, timer, drag rev bar, speed, gear, distance, score, position, lap, minimap, sensors, backup camera, ghost, objectives, countdown, drift |
| Popups | pause, result (park / other modes / defeat), achievements, precision, replay reward, settings, reset confirm, help, quests + claim, records, buy confirm |
| Settings | sfx, music, mute, two volumes, reduced motion, low graphics, wide camera, manual gears, backup camera, ghost, free test (unlock all), reset |
| Controls | WASD/arrows, Space, R, Esc/P, C/V/1–6, F/Shift, Shift/X/N/E nitro, Q/E gears, Z/X/B signals, H, L, Enter, `?autostart=1` |

## Online relay

`Online` sits next to Settings on Home, also for brand-new players. In a race the HUD gains one thing: the **race board** (clock, then rank · nickname · current course per player). It is a strip under the top buttons on upright screens and a narrow column above the steering buttons on wide ones; the camera insets include it, and it hides itself whenever the car or the goal would be behind it. Its 11–12 px text is the one deliberate exception to the badge minimum: eight rows must fit a phone. Races show no lesson cards, and the pause sheet says the clock keeps running.

**Items and traps:** a held item is a mustard tile above the right-hand pedals (hidden when the hand is empty). Effects show as chips under the top badges with their seconds; each hit has one comic word. A trap on the road carries its owner's colour ring, which empties as it runs out, and a name tag above it.

**Slot machine** (after every course but the last): a window that drops into the game, never a full screen. An enamel toy cabinet (tomato, mustard marquee with chasing bulbs, cream drums, red-ball lever) over the dimmed scene. Items have eyes, blanks (cone, tyre) do not. Only the pay line is full size, so the result reads at a glance. Reels stop one by one; a win flies into the item button and knocks the old item out; a miss shakes the machine and turns its lamps off. 2.5 s in all; any tap or key skips. Reduced motion: no drop, spin, flight or confetti, faces simply appear. Low graphics: no rays or confetti, 1× resolution. Without WebGL the same cabinet is drawn in HTML. One WebGL context, made during the countdown, freed on leaving the room.

## Onboarding

Taught in play, one thing at a time, never blocking input.

- **Park:** lesson courses loop a ghost demonstration until the car has moved 6 m. Pause → eye button replays it on any course.
- **Race / Drag:** the coach hand appears at the moment of need (brake, drift, nitro, rev, shift). The setup screen's "İpuçlarını yeniden göster" resets it.
- **World cues:** arrow on one-way bays, lime goal, rev bar that lights up in the green band.
