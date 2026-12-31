// Pure physics-based AI racing driver controller & rigid-body cornering/overtaking/nitro solver.
import { clamp } from "./course.js";

function approach(cur, target, delta) {
  if (cur < target) return Math.min(target, cur + delta);
  if (cur > target) return Math.max(target, cur - delta);
  return target;
}

function wrapAngle(a) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

function wrappedTrackDelta(fromS, toS, loopLen) {
  let d = (toS - fromS) % loopLen;
  if (d < -loopLen * 0.5) d += loopLen;
  if (d > loopLen * 0.5) d -= loopLen;
  return d;
}

export function initRaceRacerState(t, spec, mass, track) {
  const q = track ? track.queryXZ(t.x, t.z) : null;
  return {
    ...t,
    width: spec.width,
    length: spec.length,
    wheelR: spec.wheelR || 0.36,
    maxSteer: t.maxSteer || t.steer || 0.72,
    reverseSpeed: t.reverseSpeed || 6.0,
    mass,
    vx: 0,
    vz: 0,
    v: 0,
    vLat: 0,
    y: q ? q.y : t.y || 0,
    slopePitch: q ? q.slopePitch : 0,
    steer: 0,
    steerAngle: 0,
    pitch: 0,
    roll: 0,
    wheelRot: 0,
    nitro: t.nitro ?? 0.25,
    nitroActive: false,
    driftIntensity: 0,
    splineIdx: q ? q.idx : 0,
    splineS: q ? q.s : t.s || 0,
    curLat: q ? q.lat : t.latOffset || 0,
    desiredLat: t.latOffset || 0,
    lapDist: t.lapDist ?? (t.s || 0),
    waitTimer: t.waitAtStart || 0,
    blockedTimer: 0,
    stuckTimer: 0,
    recoverTimer: 0,
    recoverSteer: 0,
    braking: false,
    signal: 0,
    doneOnce: false,
  };
}

export function stepRaceAI(racers, player, course, dt, weather = "clear") {
  const track = course?.race?.compiled;
  if (!track || !racers.length) return;

  const loopLen = track.loopLength;
  const halfW = track.halfW;
  const barrierR = course.race.barrierR || halfW + 3.2;
  const isRain = weather === "rain" || weather === "night_rain";
  const weatherGrip = isRain ? 0.84 : 1.0;

  const playerQ = track.queryXZ(player.x, player.z, player.splineIdx ?? -1);
  const playerProg = player.raceProg ?? 0;

  // Refresh current spline projection for every AI racer before blocker checks
  for (const r of racers) {
    if (!r.isRacer) continue;
    const cur = track.queryXZ(r.x, r.z, r.splineIdx);
    const dsProg = wrappedTrackDelta(r.splineS, cur.s, loopLen);
    r._cur = cur;
    r.splineIdx = cur.idx;
    r.splineS = cur.s;
    r.curLat = cur.lat;
    r.lapDist += dsProg;
  }

  for (const r of racers) {
    if (!r.isRacer) continue;

    if (r.waitTimer > 0) {
      r.waitTimer = Math.max(0, r.waitTimer - dt);
      r.v = approach(r.v, 0, 12 * dt);
      r.vx = Math.sin(r.h) * r.v;
      r.vz = Math.cos(r.h) * r.v;
      r.braking = true;
      r.nitroActive = false;
      continue;
    }

    const cur = r._cur || track.queryXZ(r.x, r.z, r.splineIdx);
    const maxSteer = r.maxSteer || 0.72;
    const wheelbase = r.wheelbase || 2.65;
    const spdPos = Math.max(0, r.v);

    // 1. Dynamic reverse & unstick recovery if pinned against guardrail or traffic
    if (r.recoverTimer > 0) {
      r.recoverTimer = Math.max(0, r.recoverTimer - dt);
      r.nitroActive = false;
      const fx0 = Math.sin(r.h),
        fz0 = Math.cos(r.h);
      const rx0 = Math.cos(r.h),
        rz0 = -Math.sin(r.h);
      let vLong = r.vx * fx0 + r.vz * fz0;
      let vLat = r.vx * rx0 + r.vz * rz0;

      const hErrCenter = wrapAngle(cur.h - r.h);
      // When reversing (vLong < 0), dH = vLong * tan(steer) / wb flips sign,
      // so steer opposite to desired heading delta to swing nose toward cur.h
      const wantSteer = clamp(-Math.sign(hErrCenter || 1) * maxSteer * 0.9, -maxSteer, maxSteer);
      r.steerAngle = approach(r.steerAngle ?? 0, wantSteer, dt * 6.5);
      vLong = approach(vLong, -Math.max(4.5, r.reverseSpeed || 6.0), (r.accel || 8) * 1.5 * dt);
      r.braking = true;

      const dH = ((vLong * Math.tan(r.steerAngle)) / wheelbase) * dt;
      r.h = wrapAngle(r.h + dH);

      const fx1 = Math.sin(r.h),
        fz1 = Math.cos(r.h);
      const rx1 = Math.cos(r.h),
        rz1 = -Math.sin(r.h);
      const wxPre = fx0 * vLong + rx0 * vLat;
      const wzPre = fz0 * vLong + rz0 * vLat;
      vLong = wxPre * fx1 + wzPre * fz1;
      vLat = (wxPre * rx1 + wzPre * rz1) * Math.exp(-12 * dt);

      r.vx = fx1 * vLong + rx1 * vLat;
      r.vz = fz1 * vLong + rz1 * vLat;
      r.v = vLong;
      r.vLat = vLat;
      r.x += r.vx * dt;
      r.z += r.vz * dt;

      const postQ = track.queryXZ(r.x, r.z, r.splineIdx);
      const maxLat = barrierR - r.width * 0.55;
      if (Math.abs(postQ.lat) > maxLat) {
        const sign = Math.sign(postQ.lat);
        const excess = Math.abs(postQ.lat) - maxLat;
        const nx = -Math.cos(postQ.h) * sign;
        const nz = Math.sin(postQ.h) * sign;
        r.x += nx * excess;
        r.z += nz * excess;
      }
      r.y = postQ.y;
      r.slopePitch = approach(r.slopePitch || 0, postQ.slopePitch, dt * 8);
      r.steer = clamp(r.steerAngle * 0.85, -0.55, 0.55);
      r.wheelRot += (r.v * dt) / (r.wheelR || 0.36);

      if (Math.abs(hErrCenter) < 0.35 && Math.abs(postQ.lat) < halfW * 0.85 && r.recoverTimer < 0.45) {
        r.recoverTimer = 0;
      }
      continue;
    }

    // 2. Look ahead along spline for steering aim and upcoming corner curvature
    const lookSteer = clamp(6.4 + spdPos * 0.36, 6.4, 19.5);
    const lookMid = clamp(14.0 + spdPos * 0.78, 14.0, 38.0);
    const lookFar = clamp(24.0 + spdPos * 1.4, 24.0, 64.0);
    const pNear = track.sampleAtS(cur.s + lookSteer);
    const pMid = track.sampleAtS(cur.s + lookMid);
    const pFar = track.sampleAtS(cur.s + lookFar);

    const maxCurv = Math.max(
      cur.curvature,
      pNear.curvature,
      pMid.curvature,
      pFar.curvature * 0.9,
    );
    const turnAngle = wrapAngle(pMid.h - cur.h);

    // 3. Racing apex line + dynamic overtaking around blockers
    let targetLat = clamp(
      -Math.sign(turnAngle) * Math.min(1, Math.abs(turnAngle) * 1.7) * halfW * 0.34,
      -halfW * 0.52,
      halfW * 0.52,
    );

    const blockers = [
      { id: "player", s: playerQ.s, lat: playerQ.lat, v: Math.abs(player.v || 0), w: player.car?.width || 1.9 },
      ...racers
        .filter((o) => o !== r && o.isRacer)
        .map((o) => ({ id: o.id, s: o.splineS, lat: o.curLat, v: Math.abs(o.v || 0), w: o.width || 1.9 })),
    ];

    let blockerCapSpeed = Infinity;
    const scanDist = Math.max(24, 11 + spdPos * 1.1);
    for (const b of blockers) {
      const aheadDist = wrappedTrackDelta(cur.s, b.s, loopLen);
      if (aheadDist > 0.6 && aheadDist < scanDist) {
        const latGap = Math.abs(b.lat - targetLat);
        if (latGap < 3.2) {
          const leftRoom = halfW * 0.72 - b.lat;
          const rightRoom = b.lat + halfW * 0.72;
          const sideSign = leftRoom >= rightRoom ? 1 : -1;
          targetLat = clamp(b.lat + sideSign * 3.6, -halfW * 0.72, halfW * 0.72);
        }
        // Only brake when directly overlapping in front at close range
        const overlapW = (r.width + b.w) * 0.56;
        if (aheadDist < 10.5 && Math.abs(b.lat - cur.lat) < overlapW && Math.abs(b.lat - targetLat) < overlapW) {
          blockerCapSpeed = Math.min(blockerCapSpeed, Math.max(2.5, b.v + Math.max(0, aheadDist - 4.2) * 1.2));
        }
      }
    }

    // Give the player room. The scan above only sees cars clearly ahead, so without this a rival
    // alongside turns back to its racing line straight into them, or clips their tail while moving over.
    const you = blockers[0];
    const youAhead = wrappedTrackDelta(cur.s, you.s, loopLen);
    const clear = (r.width + you.w) * 0.5 + 0.6;
    if (youAhead > -4.5 && youAhead < 6) {
      const side = cur.lat >= you.lat ? 1 : -1;
      if (side * (targetLat - you.lat) < clear) targetLat = clamp(you.lat + side * clear, -halfW * 0.72, halfW * 0.72);
    }
    if (youAhead > 2 && youAhead < 9 && Math.abs(you.lat - cur.lat) < clear) {
      blockerCapSpeed = Math.min(blockerCapSpeed, Math.max(2.5, you.v + (youAhead - 5.5) * 1.5));
    }

    // If off-asphalt / near guardrail, steer immediately back toward safe track center
    if (Math.abs(cur.lat) > halfW * 0.78) {
      targetLat = clamp(targetLat, -halfW * 0.38, halfW * 0.38);
    }

    r.desiredLat = approach(r.desiredLat, targetLat, dt * 8.5);

    // 4. World steering target on spline
    const aimX = pNear.x + Math.cos(pNear.h) * r.desiredLat;
    const aimZ = pNear.z - Math.sin(pNear.h) * r.desiredLat;
    const dx = aimX - r.x;
    const dz = aimZ - r.z;
    const distAim = Math.max(1.4, Math.hypot(dx, dz));
    const err = wrapAngle(Math.atan2(dx, dz) - r.h);

    // 5. Cornering speed budget scaled smoothly for 2.65x race speeds & high-elevation climbs
    const grip = (r.grip || 1.0) * weatherGrip;
    const latGripBudget = 22.5 * grip * (r.style === "drifter" ? 1.05 : 1.0);
    const cornerSpeedCap =
      maxCurv > 0.011
        ? Math.sqrt(latGripBudget / maxCurv)
        : r.speed * 1.32;

    // Trigger AI Nitro on clear straights when well aligned
    const onStraight = maxCurv < 0.018 && Math.abs(err) < 0.24 && Math.abs(cur.lat) < halfW * 0.78;
    if (onStraight && r.nitro > 0.36 && !r.nitroActive && r.v > r.speed * 0.45) {
      r.nitroActive = true;
    } else if (r.nitro <= 0.04 || maxCurv > 0.032 || Math.abs(err) > 0.48) {
      r.nitroActive = false;
    }

    if (r.nitroActive) {
      r.nitro = Math.max(0, r.nitro - 0.24 * dt);
    }

    const baseDesired = r.speed * (r.nitroActive ? 1.24 : 1.0);
    let targetSpeed = Math.min(baseDesired, cornerSpeedCap, blockerCapSpeed);
    // Slow modestly when cutting sharply back from off-track grass or large yaw error
    if (Math.abs(err) > 0.85) {
      targetSpeed = Math.min(targetSpeed, Math.max(5.5, cornerSpeedCap * 0.55));
    }

    // 6. Ackermann steering + planar rigid-body dynamics + lateral tire grip
    const steerAngle = clamp(
      Math.atan((2 * wheelbase * Math.sin(err)) / distAim),
      -maxSteer,
      maxSteer,
    );
    r.steerAngle = approach(r.steerAngle ?? 0, steerAngle, dt * 5.2);

    const fx0 = Math.sin(r.h),
      fz0 = Math.cos(r.h);
    const rx0 = Math.cos(r.h),
      rz0 = -Math.sin(r.h);
    let vLong = r.vx * fx0 + r.vz * fz0;
    let vLat = r.vx * rx0 + r.vz * rz0;

    const prevV = r.v;
    const wantBrake = targetSpeed < vLong - 0.75 || r.blockedTimer > 0;
    if (r.blockedTimer > 0) r.blockedTimer = Math.max(0, r.blockedTimer - dt);

    if (wantBrake) {
      vLong = approach(vLong, Math.max(2.5, targetSpeed), (r.brake || 18) * 1.25 * dt);
      r.braking = true;
    } else {
      const accelBoost = r.nitroActive ? 1.75 : 1.0;
      const upScale = clamp(1 - Math.sin(-cur.slopePitch) * 0.28, 0.78, 1.22);
      vLong = approach(vLong, targetSpeed, (r.accel || 12.5) * accelBoost * upScale * dt);
      r.braking = false;
    }

    if (!cur.onAsphalt && !cur.onShoulder) {
      vLong *= Math.exp(-0.9 * dt);
    }

    const dH = ((vLong * Math.tan(r.steerAngle)) / wheelbase) * dt;
    r.h = wrapAngle(r.h + dH);

    const fx1 = Math.sin(r.h),
      fz1 = Math.cos(r.h);
    const rx1 = Math.cos(r.h),
      rz1 = -Math.sin(r.h);
    const wxPre = fx0 * vLong + rx0 * vLat;
    const wzPre = fz0 * vLong + rz0 * vLat;
    vLong = wxPre * fx1 + wzPre * fz1;
    vLat = wxPre * rx1 + wzPre * rz1;

    const slipGrip = Math.abs(vLat) > 1.45 ? 8.8 * grip : 17.5 * grip;
    vLat *= Math.exp(-slipGrip * dt);

    r.vx = fx1 * vLong + rx1 * vLat;
    r.vz = fz1 * vLong + rz1 * vLat;
    r.v = vLong;
    r.vLat = vLat;
    r.x += r.vx * dt;
    r.z += r.vz * dt;

    // 7. Smooth guardrail containment + glancing deflection (never deadlocks nose-first)
    const postQ = track.queryXZ(r.x, r.z, r.splineIdx);
    const maxLat = barrierR - r.width * 0.55;
    if (Math.abs(postQ.lat) > maxLat) {
      const sign = Math.sign(postQ.lat);
      const excess = Math.abs(postQ.lat) - maxLat;
      const nx = -Math.cos(postQ.h) * sign;
      const nz = Math.sin(postQ.h) * sign;
      r.x += nx * excess;
      r.z += nz * excess;
      const vn = r.vx * nx + r.vz * nz;
      if (vn < 0) {
        r.vx -= 1.08 * vn * nx;
        r.vz -= 1.08 * vn * nz;
        // Guide heading back along the barrier tangent so scraping glides instead of sticking
        const hDiffBar = wrapAngle(postQ.h - r.h);
        r.h = wrapAngle(r.h + clamp(hDiffBar, -1.8 * dt, 1.8 * dt));
      }
      r.vx *= 0.96;
      r.vz *= 0.96;
      r.v = r.vx * Math.sin(r.h) + r.vz * Math.cos(r.h);
    }

    // Track if car is stuck near 0 speed despite wanting to drive -> reverse recovery
    if (Math.abs(r.v) < 1.35 && targetSpeed > 2.0) {
      r.stuckTimer = (r.stuckTimer || 0) + dt;
      if (r.stuckTimer >= 0.95) {
        r.recoverTimer = 0.85;
        r.stuckTimer = 0;
        r.nitroActive = false;
      }
    } else {
      r.stuckTimer = Math.max(0, (r.stuckTimer || 0) - dt * 2.5);
    }

    r.y = postQ.y;
    r.slopePitch = approach(r.slopePitch || 0, postQ.slopePitch, dt * 8);
    r.driftIntensity = clamp(Math.abs(r.vLat) / 2.2, 0, 1);
    if (r.driftIntensity > 0.3 && !r.nitroActive) {
      r.nitro = Math.min(1, r.nitro + 0.25 * r.driftIntensity * dt);
    }

    // Set purely visual front-wheel angle without mutating r.maxSteer
    r.steer = clamp(r.steerAngle * 0.85, -0.55, 0.55);
    const accelT = dt > 1e-4 ? (r.v - prevV) / dt : 0;
    r.pitch = approach(r.pitch, clamp(accelT * 0.008, -0.05, 0.05), dt * 7);
    const omega = dt > 1e-4 ? dH / dt : 0;
    r.roll = approach(r.roll, clamp(-omega * r.v * 0.01, -0.07, 0.07), dt * 7);
    r.wheelRot += (r.v * dt) / (r.wheelR || 0.36);
  }

  // 8. Real AI-to-AI rigid-body separation & momentum exchange
  for (let i = 0; i < racers.length; i++) {
    const a = racers[i];
    if (!a.isRacer) continue;
    for (let j = i + 1; j < racers.length; j++) {
      const b = racers[j];
      if (!b.isRacer) continue;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const dist = Math.hypot(dx, dz);
      const minSep = (a.width + b.width) * 0.56;
      if (dist > 0.01 && dist < minSep) {
        const nx = dx / dist;
        const nz = dz / dist;
        const pen = (minSep - dist) * 0.5;
        a.x += nx * pen;
        a.z += nz * pen;
        b.x -= nx * pen;
        b.z -= nz * pen;
        const rvn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rvn < 0) {
          const imp = -0.55 * rvn;
          a.vx += nx * imp;
          a.vz += nz * imp;
          b.vx -= nx * imp;
          b.vz -= nz * imp;
        }
      }
    }
  }
}
