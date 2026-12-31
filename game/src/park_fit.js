// Park mode only: a car wider or longer than the park envelope is shrunk uniformly until it fits, so the
// player always drives the car they own. Mass is looked up by model and stays, so big cars still feel big.

/** Largest car allowed on park courses. Passages are proven with this envelope (scripts/solve.mjs). */
export const PARK_LIMIT = { width: 2.06, length: 5.2 };
export const fitsPark = (car) => car.width <= PARK_LIMIT.width && car.length <= PARK_LIMIT.length;

/** The car as it is driven on a park course. `scale` tells the renderer to shrink the model with it. */
export function parkCar(car) {
  if (fitsPark(car)) return car;
  // Rounded down so float error can never leave the car a hair over the limit.
  const s = Math.floor(Math.min(PARK_LIMIT.width / car.width, PARK_LIMIT.length / car.length) * 1e4) / 1e4;
  return { ...car, width: car.width * s, length: car.length * s, wheelbase: car.wheelbase * s, wheelR: car.wheelR * s, scale: s };
}

/** Full-size dimensions, for anything built in the (already scaled) model's local space. */
export function modelShape(car) {
  const s = car.scale;
  return s ? { ...car, width: car.width / s, length: car.length / s, wheelbase: car.wheelbase / s, wheelR: car.wheelR / s, scale: undefined } : car;
}
