// Race-mode handling. Park and drag never read anything from here.
// The player's car answers the wheel about half as sharply as in Park at the same speed, and at
// high speed the turn is additionally limited by sideways acceleration so fast cars stay catchable.

export const RACE_STEER = 0.5; // share of Park's steering response (lock, slew rate, smoothing)
export const RACE_SPEED = 2.65; // race speed multiplier for low and mid speeds
export const RACE_KNEE = 30; // m/s; above this, extra car speed counts only partly
export const RACE_KNEE_SHARE = 0.4;
export const RACE_NITRO_TOP = 1.22;
export const RACE_LAT_MAX = 22; // m/s², times tyre grip (rivals corner with a budget of 22.5)

/** Top speed in m/s for a car's park top speed. Cheap cars are untouched, hypercars are compressed. */
export function raceTopSpeed(carTop) {
  const raw = carTop * RACE_SPEED;
  return raw <= RACE_KNEE ? raw : RACE_KNEE + (raw - RACE_KNEE) * RACE_KNEE_SHARE;
}

/** Park's full-lock steering angle at speed v (the formula Drive uses in Park mode). */
export function parkSteerLock(car, v) {
  const ratio = Math.min(1, Math.abs(v) / Math.max(4, car.top));
  return car.steer * (1 - 0.3 * Math.pow(ratio, 0.85));
}

/** Full-lock steering angle in a race. */
export function raceSteerLock(car, v, grip = 1) {
  const half = Math.atan(RACE_STEER * Math.tan(parkSteerLock(car, v)));
  const lateral = Math.atan((RACE_LAT_MAX * grip * car.wheelbase) / Math.max(1, v * v));
  return Math.min(half, lateral);
}
