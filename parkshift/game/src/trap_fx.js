// What a trap does to the car that hit it. Drive.step reads this only while `drive.trapFx` is set,
// which only the online race does: campaign, race and drag driving are never touched.
import { TRAPS } from "./online/items.js";

const BLAST_SECS = TRAPS.mine.secs;

/** Starts (or restarts) the effect of `kind`. `side` is the burst tyre: +1 left, -1 right. */
export function afflict(drive, kind, side = 1) {
  const fx = (drive.trapFx ||= { clock: 0, ice: 0, oil: 0, flat: 0, side: 1 });
  if (kind === "ice") fx.ice = TRAPS.ice.secs;
  else if (kind === "oil") fx.oil = TRAPS.oil.secs;
  else if (kind === "spikes") {
    fx.flat = TRAPS.spikes.secs;
    fx.side = side < 0 ? -1 : 1;
  } else if (kind === "mine" && !drive.blown) drive.blown = { t: 0, y: drive.y, h: drive.h, roll: 0 };
  return fx;
}

/** Counts the effects down by one physics step and says how they bend the driving. */
export function trapStep(fx, dt) {
  fx.clock += dt;
  for (const key of ["ice", "oil", "flat"]) fx[key] = Math.max(0, fx[key] - dt);
  const ice = fx.ice > 0,
    oil = fx.oil > 0,
    flat = fx.flat > 0;
  return {
    ice,
    oil,
    flat,
    // The slowest limit counts; they do not multiply, however many traps there are.
    cap: Math.min(ice ? TRAPS.ice.cap : Infinity, flat ? TRAPS.spikes.cap : Infinity),
    accel: ice ? 0.5 : flat ? 0.75 : 1,
    brake: oil ? 0.5 : ice ? 0.75 : 1,
    /** Extra heading change (rad) for a car rolling at `v`; `turn` is what the wheel asked for. */
    yaw(v, turn) {
      const roll = Math.min(1, Math.abs(v) / 3);
      let extra = 0;
      // Loose: the wheel answers too much and the tail wags on its own.
      if (oil) extra += turn * 0.35 + Math.sin(fx.clock * 6.2) * 0.5 * roll * dt;
      // A flat drags its own side; backing up it swings the other way.
      if (flat) extra += fx.side * 0.2 * roll * Math.sign(v) * dt;
      return extra;
    },
  };
}

/** The mine: the car is thrown up, spinning. Nothing can be steered; the clock keeps running. */
export function blastStep(drive, dt) {
  const b = drive.blown;
  b.t = Math.min(BLAST_SECS, b.t + dt);
  const u = b.t / 1.15;
  drive.y = b.y + Math.max(0, 4 * 2.6 * u * (1 - u));
  drive.h = b.h + Math.min(1, u) * Math.PI * 2.5;
  b.roll = Math.min(1, u) * Math.PI * 2;
  drive.v = drive.vx = drive.vz = drive.vLat = drive.vy = 0;
  drive.time += dt;
  drive.park = 0;
}
