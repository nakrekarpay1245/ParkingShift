// Parking alignment read-out shared by the HUD, the 3D bay marker and scoring.
// Pure functions: no DOM, no Three.js.

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function parkingState(drive) {
  const g = drive.course.goal;
  const cc = Math.cos(g.h), ss = Math.sin(g.h);
  const local = (x, z) => ({
    x: (x - g.x) * cc - (z - g.z) * ss,
    z: (x - g.x) * ss + (z - g.z) * cc,
  });
  let inside = 0;
  for (const p of drive.corners()) {
    const l = local(p.x, p.z);
    if (Math.abs(l.x) <= g.width / 2 + 0.02 && Math.abs(l.z) <= g.length / 2 + 0.02) inside++;
  }
  // Where either direction counts, fold the heading error into 0..90 degrees; otherwise keep 0..180.
  const angle = g.oneWay
    ? (Math.acos(Math.max(-1, Math.min(1, Math.cos(drive.h - g.h)))) * 180) / Math.PI
    : (Math.asin(Math.min(1, Math.abs(Math.sin(drive.h - g.h)))) * 180) / Math.PI;
  const c = local(drive.x, drive.z);
  const offset = Math.hypot(c.x, c.z);
  const speedOk = Math.abs(drive.v) < (drive.noBrakes ? 0.44 : 0.28);
  const needReverse = Boolean(drive.course.reverse) && !(drive.lastDir < 0);
  return {
    inside,
    angle,
    offset,
    speedOk,
    needReverse,
    angleOk: drive.aligned,
    objectives: drive.goalActive,
  };
}

// 0..100. A perfectly centred, straight car scores 100.
export function precisionScore(drive) {
  const s = parkingState(drive);
  return Math.round(
    100 * (0.5 * clamp01(1 - (s.offset - 0.12) / 1.1) + 0.5 * clamp01(1 - (s.angle - 1.5) / 14)),
  );
}

export const precisionBonus = (score) => (score >= 40 ? Math.round((score - 40) * 0.75) : 0);

// Replaying an already-solved course pays less unless the result improves.
export function careerReward(base, record, stars, isBest) {
  const replay = record.stars > 0 && stars <= record.stars && !isBest;
  return { reward: replay ? Math.round(base * 0.4) : base, replay };
}
