// Courses where the nose direction matters (goal.oneWay): one rule for the HUD, and the in-world cues.
import * as T from "three";
import { buildGhostCar, roofHeight } from "./model.js";
import { modelShape } from "./park_fit.js";

/** null when direction does not matter. "ok" is exactly what Drive accepts as aligned. */
export function facingState(drive) {
  const g = drive.course.goal;
  if (!g?.oneWay) return null;
  const c = Math.cos(drive.h - g.h);
  const state = c > 0.916 ? "ok" : c > 0.5 ? "almost" : c > -0.5 ? "side" : "wrong";
  return { state, deg: (Math.atan2(Math.sin(drive.h - g.h), c) * 180) / Math.PI };
}

export const FACING_TEXT = {
  ok: "Burun DOĞRU yönde",
  almost: "Burnu biraz daha düzelt",
  side: "Burun yan duruyor",
  wrong: "Burun TERS: aracı çevir",
};

const flat = (points, color, opacity = 1) => {
  const shape = new T.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const mesh = new T.Mesh(
    new T.ShapeGeometry(shape).rotateX(Math.PI / 2), // shape +y becomes forward (+z)
    new T.MeshBasicMaterial({ color, side: T.DoubleSide, forceSinglePass: true, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, fog: false }),
  );
  mesh.renderOrder = 6;
  return mesh;
};
const chevron = (s, color) => flat([[0, s], [s, -s * 0.35], [s * 0.5, -s * 0.6], [0, s * 0.05], [-s * 0.5, -s * 0.6], [-s, -s * 0.35]], color);
const ARROW = [[-0.34, -1.7], [0.34, -1.7], [0.34, 0.4], [1, 0.4], [0, 1.9], [-1, 0.4], [-0.34, 0.4]];

/** Green chevron over the front bumper, red bar over the tail: which end is which, from any camera. */
function markEnds(vehicle, car) {
  const y = roofHeight(car) + 0.3;
  const front = chevron(0.75, "#35f25a");
  front.position.set(0, y, car.length / 2 - 0.3);
  const rear = flat([[-0.65, -0.17], [0.65, -0.17], [0.65, 0.17], [-0.65, 0.17]], "#ff2f3d");
  rear.position.set(0, y, -car.length / 2 + 0.25);
  vehicle.add(front, rear);
}

/** Ghost of the player's car parked the right way round, a big arrow above it, and end markers on both. */
export function buildFacingCues(scene, course, car, playerVehicle) {
  const g = course.goal;
  const ghost = buildGhostCar(car);
  ghost.ghostMat.color.set("#ffffff");
  ghost.ghostMat.opacity = 0.45;
  ghost.vehicle.position.set(g.x, (g.y || 0) + 0.04, g.z);
  ghost.vehicle.rotation.y = g.h;
  markEnds(ghost.vehicle, modelShape(car));
  const arrow = flat(ARROW, "#ffd23a", 0.95);
  const outline = flat(ARROW, "#2a1d35", 0.95);
  outline.renderOrder = 5;
  outline.scale.set(1.2, 1, 1.12);
  const sign = new T.Group();
  sign.add(outline, arrow);
  sign.rotation.y = g.h;
  const height = (g.y || 0) + roofHeight(car) + 1.3;
  sign.position.set(g.x, height, g.z);
  markEnds(playerVehicle, modelShape(car));
  scene.add(ghost.vehicle, sign);
  return {
    materials: [ghost.ghostMat],
    update(drive, clock) {
      // Get out of the way once the car is standing in the bay the right way round.
      const done = drive.inside && facingState(drive).state === "ok";
      ghost.vehicle.visible = sign.visible = !done;
      arrow.material.color.set(facingState(drive).state === "ok" ? "#4dff6a" : "#ffd23a");
      sign.position.y = height + Math.sin(clock * 3) * 0.18;
    },
  };
}
