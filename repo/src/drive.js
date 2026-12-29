import { CARS, clamp } from "./course.js";
import { initRaceRacerState, stepRaceAI } from "./race_ai.js";

const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function vehicleRoofHeight(spec) {
  switch (spec?.model) {
    case "semi":
      return 2.75;
    case "bus":
    case "tractor":
    case "fire":
    case "truck":
      return 2.46;
    case "tow":
    case "ambulance":
      return 2.15;
    case "forklift":
    case "van":
    case "keivan":
      return 1.98;
    case "suv_lux":
      return 1.88;
    case "pickup":
      return 1.78;
    case "togg_t10x":
      return 1.7;
    case "buggy":
      return 1.46;
    case "coupe_drift":
      return 1.38;
    case "gt":
      return 1.26;
    case "hyper":
      return 1.22;
    case "roadster":
      return 1.3;
    case "kart":
      return 0.65;
    default:
      return 1.5;
  }
}

const CAR_MASS = {
  kart: 320,
  buggy: 720,
  retro: 1080,
  roadster: 1120,
  volt: 1280,
  nova: 1320,
  coupe_drift: 1340,
  hyper: 1260,
  gt: 1380,
  muscle: 1620,
  taxi: 1480,
  police: 1650,
  togg_t10f: 1850,
  togg_t10x: 2050,
  keivan: 2150,
  van: 2250,
  pickup: 2400,
  suv_lux: 2450,
  ambulance: 3100,
  forklift: 3400,
  tractor: 4200,
  tow: 4800,
  truck: 6500,
  bus: 7200,
  fire: 7800,
  limo: 2900,
  semi: 8500,
};

function obbMTV(ax, az, ah, aw, al, bx, bz, bh, bw, bl) {
  const ca = Math.cos(ah),
    sa = Math.sin(ah),
    cb = Math.cos(bh),
    sb = Math.sin(bh);
  const dx = ax - bx,
    dz = az - bz;
  const haw = aw * 0.5,
    hal = al * 0.5,
    hbw = bw * 0.5,
    hbl = bl * 0.5;
  const axes = [
    [ca, -sa],
    [sa, ca],
    [cb, -sb],
    [sb, cb],
  ];
  let minOv = Infinity,
    bestNx = 0,
    bestNz = 0;
  for (const [axisX, axisZ] of axes) {
    const centerProj = dx * axisX + dz * axisZ;
    const ra =
      haw * Math.abs(ca * axisX - sa * axisZ) +
      hal * Math.abs(sa * axisX + ca * axisZ);
    const rb =
      hbw * Math.abs(cb * axisX - sb * axisZ) +
      hbl * Math.abs(sb * axisX + cb * axisZ);
    const ov = ra + rb - Math.abs(centerProj);
    if (ov <= 0) return null;
    if (ov < minOv) {
      minOv = ov;
      const sign = centerProj < 0 ? -1 : 1;
      bestNx = axisX * sign;
      bestNz = axisZ * sign;
    }
  }
  return { nx: bestNx, nz: bestNz, depth: minOv };
}

function circleObbMTV(cx, cz, cr, bx, bz, bh, bw, bl) {
  const c = Math.cos(bh),
    s = Math.sin(bh);
  const dx = cx - bx,
    dz = cz - bz;
  const lx = dx * c - dz * s,
    lz = dx * s + dz * c;
  const hw = bw * 0.5,
    hl = bl * 0.5;
  const qx = clamp(lx, -hw, hw),
    qz = clamp(lz, -hl, hl);
  const dlx = lx - qx,
    dlz = lz - qz;
  const distSq = dlx * dlx + dlz * dlz;
  if (distSq >= cr * cr) return null;
  let lnx = 0,
    lnz = 0,
    depth = 0;
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    lnx = dlx / dist;
    lnz = dlz / dist;
    depth = cr - dist;
  } else {
    const penX = hw - Math.abs(lx),
      penZ = hl - Math.abs(lz);
    if (penX < penZ) {
      lnx = lx >= 0 ? 1 : -1;
      depth = penX + cr;
    } else {
      lnz = lz >= 0 ? 1 : -1;
      depth = penZ + cr;
    }
  }
  // Vector from box B toward circle C in world space; negate to push B away from C
  const wnx = lnx * c + lnz * s,
    wnz = -lnx * s + lnz * c;
  return { nx: -wnx, nz: -wnz, depth };
}

export class Drive {
  constructor(course, car, onEvent = () => {}, opts = {}) {
    this.course = course;
    this.car = car;
    this.mode = course.mode || "park";
    this.isEndless = Boolean(course.isTestTrack || course.isFreeRoam);
    this.mass = CAR_MASS[car.model] || 1500;
    this.onEvent = typeof onEvent === "function" ? onEvent : () => {};
    this.weather = course.weather || "clear";
    this.simGear = Boolean(opts.simGear);
    this.gearSelect = "D";
    this.turnSignal = 0;
    this.hazard = false;
    this.blinkTimer = 0;
    this.highBeam = (car.lights || 0) >= 1;
    this.driftDistance = 0;
    this.distanceDriven = 0;
    this.maxSpeedKmh = 0;
    this.minSensorDist = Infinity;
    this.repaired = false;
    this.ghostSamples = [];
    this._ghostTimer = 0;
    this.x = course.startX || 0;
    this.y = course.startY || 0;
    this.z = course.startZ || 0;
    this.h =
      course.startH !== undefined
        ? course.startH
        : course.reverse
          ? 0
          : Math.PI;
    this.v = 0;
    this.vx = 0;
    this.vz = 0;
    this.vLat = 0;
    this.vy = 0;
    this.groundY = this.y;
    this.airborne = false;
    this.slopePitch = 0;
    this.terrainRoll = 0;
    this.steering = 0;
    this.roll = 0;
    this.pitch = 0;
    this.suspY = 0;
    this.suspVy = 0;
    this.wasOnBump = false;
    this.rotation = 0;
    this.maxHealth = course.oneHit ? 1 : 5;
    this.health = this.maxHealth;
    this.time = 0;
    this.timeLimit = course.timeLimit || null;
    this.timeRemain = course.timeLimit || null;
    this.fuelMax = course.fuelLimit || null;
    this.fuel = course.fuelLimit || null;
    this.noBrakes = Boolean(course.noBrakes);
    this.vipSmooth = Boolean(course.vipSmooth);
    this.vipComfort = 100;
    this.oneHit = Boolean(course.oneHit);
    this.park = 0;
    this.cooldown = 0;
    this.countdown =
      this.mode === "race" || this.mode === "drag" ? 3.0 : 0;
    this.countdownGoTimer = 0;
    this.status = "run";
    this.near = false;
    this.inside = false;
    this.aligned = false;
    this.lastDir = 0;
    this.moved = false;
    this.braking = false;
    this.engineGas = false;
    this.creepMode = false;
    this.driftIntensity = 0;
    this.slipAngle = 0;
    this.tireSqueal = 0;
    this.wheelsLocked = false;
    this.wheelSpin = 0;
    this.nitro = this.mode === "race" ? 0.45 : 0;
    this.nitroActive = false;
    this.nitroGain = 0;
    this.nitroLatched = false;
    this._prevNitroBtn = false;
    this._prevNitroToggle = false;
    this._nitroPressDur = 0;
    this._nitroXHoldDur = 0;
    this._nitroXCancel = false;
    this.splineIdx = -1;
    this.raceProg = this.mode === "race" ? -5.2 : 0;
    this.wheelPhysics = [0, 1, 2, 3].map(() => ({
      x: 0,
      y: this.y,
      z: 0,
      skid: 0,
      smoke: 0,
      locked: false,
    }));
    this._sensorBeepTimer = 0;
    this.contacts = new Set();
    this.hits = new Map();
    this._lastStepV = 0;
    this._lastStepH = this.h;

    // Safe respawn anchor for water / bridge gaps
    this.safe = { x: this.x, y: this.y, z: this.z, h: this.h };

    // Dynamic world state for extra mechanics
    this.buttons = (course.buttons || []).map((b) => ({
      ...b,
      pressed: false,
      holdTime: 0,
    }));
    this.gates = (course.gates || []).map((g) => ({
      ...g,
      active: false,
      open: 0,
      remain: 0,
    }));
    this.elevators = (course.elevators || []).map((e) => ({
      ...e,
      y: e.fromY,
      rot: 0,
      t: 0,
      state: "idle",
      hold: 0,
    }));
    this.ferries = (course.ferries || []).map((f) => ({
      ...f,
      x: f.x1,
      z: f.z1,
      progress: 0,
      dir: 1,
      wait: 0.9,
    }));
    this.valetPoints = (course.valetPoints || []).map((v, idx) => ({
      ...v,
      idx,
      done: false,
    }));
    this.repairZone = course.repairZone
      ? {
          ...course.repairZone,
          r:
            course.repairZone.r ||
            Math.min(course.repairZone.w || 4.6, course.repairZone.l || 5.8) * 0.55,
        }
      : null;
    this.repairHold = 0;

    if (course.trailer) {
      const tr = course.trailer;
      const trLen = tr.length || 3.4;
      const hitchArm = trLen * 0.5 + 0.68;
      const carHitchOff = car.length * 0.5 + 0.12;
      const dist = carHitchOff + hitchArm;
      this.trailer = {
        ...tr,
        width: tr.width || 1.95,
        length: trLen,
        wheelbase: tr.wheelbase || 2.15,
        hitchArm,
        carHitchOff,
        x: this.x - Math.sin(this.h) * dist,
        y: this.y,
        z: this.z - Math.cos(this.h) * dist,
        h: this.h,
        v: 0,
        rot: 0,
        jackknife: false,
        jackknifeAngle: 0,
      };
    } else {
      this.trailer = null;
    }

    this.traffic = (course.traffic || []).map((t) => {
      const spec = CARS.find((c) => c.model === t.model) || {
        width: 1.85,
        length: 4.5,
        wheelR: 0.36,
      };
      if (t.isRacer && course.race?.compiled) {
        return initRaceRacerState(
          t,
          spec,
          CAR_MASS[t.model] || 1550,
          course.race.compiled,
        );
      }
      const pts = t.path;
      const segs = [];
      let total = 0;
      const count = t.loop ? pts.length : pts.length - 1;
      for (let i = 0; i < count; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length],
          len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 0.04) continue;
        segs.push({ a, b, len });
        total += len;
      }
      if (!segs.length) {
        segs.push({ a: pts[0], b: pts[pts.length - 1], len: 0.1 });
        total = 0.1;
      }
      const startS = (t.phase || 0) * Math.max(0.1, total);
      const pose = this.sampleTrafficPath(segs, total, startS, 1, t.loop);
      return {
        ...t,
        width: spec.width,
        length: spec.length,
        wheelR: spec.wheelR || 0.36,
        mass: CAR_MASS[t.model] || 1550,
        segs,
        total: Math.max(0.1, total),
        s: startS,
        dir: 1,
        v: 0,
        steer: 0,
        pitch: 0,
        roll: 0,
        wheelRot: 0,
        lapDist: (t.phase || 0) > 0.5 ? (t.phase - 1) * Math.max(0.1, total) : startS,
        waitTimer: t.waitAtStart || 0,
        blockedTimer: 0,
        yieldTimer: 0,
        turnPause: 0,
        braking: false,
        signal: 0,
        doneOnce: false,
        x: pose.x,
        z: pose.z,
        h: pose.h,
        targetH: pose.h,
      };
    });

    // Cargo (roof basket with 15 physically simulated watermelons)
    if (course.cargo) {
      const cfg = course.cargo;
      const startsEmpty = Boolean(cfg.startsEmpty);
      const bw = Math.min(1.06, car.width * 0.62);
      const bl = Math.min(1.42, car.length * 0.42);
      const basketZ = car.model === "tractor" ? -0.75 : -0.15;
      const items = [];
      for (let idx = 0; idx < cfg.count; idx++) {
        const col = idx % 3,
          row = Math.floor(idx / 3);
        const ox = (col - 1) * (bw * 0.28);
        const oz = (row - 2) * (bl * 0.185);
        items.push({
          id: idx,
          ox,
          oz,
          lx: ox,
          ly: 0.16,
          lz: oz,
          lvx: 0,
          lvy: 0,
          lvz: 0,
          rx: 0,
          rz: 0,
          active: !startsEmpty,
          spilled: false,
          wx: 0,
          wy: 0,
          wz: 0,
          vx: 0,
          vy: 0,
          vz: 0,
        });
      }
      this.cargo = {
        count: cfg.count,
        minKeep: cfg.minKeep,
        kept: startsEmpty ? 0 : cfg.count,
        loaded: !startsEmpty,
        pickup: cfg.pickup || null,
        bw,
        bl,
        basketZ,
        railH: 0.28,
        melonR: 0.115,
        items,
      };
    } else {
      this.cargo = null;
    }

    // Balloons falling in plaza
    if (course.balloons) {
      const cfg = course.balloons;
      this.balloons = {
        target: cfg.target,
        maxActive: cfg.maxActive || 2,
        windX: cfg.windX || 0,
        windZ: cfg.windZ || 0,
        area: cfg.area || null,
        opensGate: cfg.opensGate || null,
        collected: 0,
        items: [],
        nextId: 0,
      };
      this.fillBalloons(true);
    } else {
      this.balloons = null;
    }

    this.washed = !course.washZone;
    this.chargeProgress = course.chargeZone ? 0 : 1;
    this.chargeDone = !course.chargeZone;
    this.photoZones = (course.photoZones || []).map((p) => ({
      ...p,
      progress: 0,
      done: false,
    }));
    this.barrels = (course.barrels || []).map((b) => ({
      ...b,
      collected: false,
    }));

    // Arcade parking props: static parked cars, oscillating sweepers, boost pads, oil patches, collectible arcade coins
    this.parkedCars = (course.parkedCars || []).map((pc, idx) => {
      const spec = CARS.find((c) => c.model === pc.model) || {
        width: 1.88,
        length: 4.45,
      };
      return {
        ...pc,
        id: idx,
        width: pc.width || spec.width,
        length: pc.length || spec.length,
        h: pc.h ?? 0,
      };
    });
    this.sweepers = (course.sweepers || []).map((sw, idx) => {
      const ang = sw.minAng !== undefined && sw.maxAng !== undefined
        ? (sw.minAng + sw.maxAng) * 0.5
        : sw.ang || 0;
      return {
        ...sw,
        id: idx,
        cx: sw.x,
        cz: sw.z,
        h: ang,
        len: sw.len || 5.5,
        width: sw.width || 0.42,
      };
    });
    this.boostPads = (course.boostPads || []).map((bp, idx) => ({
      ...bp,
      id: idx,
      cooldown: 0,
    }));
    this.coinPickups = (course.coinPickups || []).map((cp, idx) => ({
      ...cp,
      id: cp.id || `coin_${idx}`,
      r: cp.r || 1.45,
      collected: false,
    }));

    // Simulation Hub mode states
    if (course.race) {
      const cps = course.race.checkpoints || [];
      let ahead0 = 0;
      for (const t of this.traffic) {
        if (t.isRacer && (t.lapDist ?? 0) > this.raceProg) ahead0++;
      }
      this.race = {
        totalLaps: course.race.totalLaps || 3,
        lap: 1,
        cpIndex: 0,
        checkpoints: cps.map((cp) => ({ ...cp })),
        loopLength: course.race.loopLength || 100,
        rank: 1 + ahead0,
        totalRacers: 1 + this.traffic.filter((t) => t.isRacer).length,
      };
    } else {
      this.race = null;
    }

    if (course.drag) {
      this.drag = {
        startZ: course.drag.startZ ?? 0,
        finishZ: course.drag.finishZ ?? -240,
        distance: course.drag.distance ?? 240,
        runTime: 0,
        finishedByRival: false,
        rivalTime: null,
      };
    } else {
      this.drag = null;
    }

    if (course.stunt) {
      this.stunt = {
        score: 0,
        airTime: 0,
        bestJumpAir: 0,
        curJumpAir: 0,
        ringsCleared: 0,
        rings: (course.stunt.rings || []).map((r) => ({ ...r, cooldown: 0 })),
      };
    } else {
      this.stunt = null;
    }

    if (course.delivery) {
      this.delivery = {
        jobType: course.delivery.jobType || "taxi",
        jobs: (course.delivery.jobs || []).map((j) => ({ ...j })),
        jobIndex: 0,
        phase: "pickup",
        hold: 0,
        earnings: 0,
      };
    } else {
      this.delivery = null;
    }

    this.sensorData = this.computeSensors();
  }

  activeTarget() {
    if (this.race) {
      return this.race.checkpoints[this.race.cpIndex] || this.course.goal;
    }
    if (this.drag) {
      return { x: this.x, z: this.drag.finishZ, r: 6 };
    }
    if (this.delivery) {
      const job = this.delivery.jobs[this.delivery.jobIndex];
      if (job) {
        const tgt = this.delivery.phase === "pickup" ? job.pickup : job.dropoff;
        return {
          ...tgt,
          color:
            this.delivery.phase === "pickup"
              ? this.delivery.jobType === "cargo"
                ? "#f5b832"
                : "#4fe0e8"
              : "#a8f752",
        };
      }
    }
    return this.course.goal;
  }

  toggleCreep() {
    if (!this.car.creepGear) {
      this.creepMode = false;
      return false;
    }
    this.creepMode = !this.creepMode;
    return this.creepMode;
  }

  setGear(g) {
    if (["P", "R", "N", "D"].includes(g) && this.gearSelect !== g) {
      this.gearSelect = g;
      this.onEvent("sfx", { kind: "gear" });
    }
    return this.gearSelect;
  }

  cycleGear(delta) {
    const order = ["P", "R", "N", "D"];
    const idx = order.indexOf(this.gearSelect);
    const next = order[clamp(idx + delta, 0, order.length - 1)];
    return this.setGear(next);
  }

  setSignal(dir) {
    this.turnSignal = this.turnSignal === dir ? 0 : dir;
    this.onEvent("sfx", { kind: "blink" });
    return this.turnSignal;
  }

  toggleHazard() {
    this.hazard = !this.hazard;
    this.onEvent("sfx", { kind: "blink" });
    return this.hazard;
  }

  toggleLights() {
    if ((this.car.lights || 0) <= 0) return false;
    this.highBeam = !this.highBeam;
    this.onEvent("sfx", { kind: "tap" });
    return this.highBeam;
  }

  honk() {
    this.onEvent("sfx", { kind: "horn" });
    let yielded = 0;
    for (const t of this.traffic) {
      if (Math.hypot(t.x - this.x, t.z - this.z) <= 18) {
        t.yieldTimer = 1.6;
        t.braking = true;
        yielded++;
      }
    }
    return yielded;
  }

  computeSensors() {
    const mode = this.car.sensors || "none";
    if (mode === "none") return null;

    const maxRange = 4.5;
    const hw = this.car.width * 0.5;
    const hl = this.car.length * 0.5;
    const enabled = {
      rear: mode === "rear" || mode === "front_rear" || mode === "360",
      front: mode === "front_rear" || mode === "360",
      left: mode === "360",
      right: mode === "360",
    };
    const res = {
      mode,
      maxRange,
      enabled,
      front: enabled.front ? Infinity : null,
      rear: enabled.rear ? Infinity : null,
      left: enabled.left ? Infinity : null,
      right: enabled.right ? Infinity : null,
      minDist: Infinity,
      level: 0,
    };

    const recordCircleLocal = (lx, lz, r) => {
      if (enabled.front && Math.abs(lx) <= hw * 0.94 + r && lz >= hl - r * 0.5) {
        const d = Math.max(0, lz - r - hl);
        if (d < res.front) res.front = d;
      }
      if (enabled.rear && Math.abs(lx) <= hw * 0.94 + r && lz <= -hl + r * 0.5) {
        const d = Math.max(0, -hl - (lz + r));
        if (d < res.rear) res.rear = d;
      }
      if (enabled.left && Math.abs(lz) <= hl * 0.92 + r && lx >= hw - r * 0.5) {
        const d = Math.max(0, lx - r - hw);
        if (d < res.left) res.left = d;
      }
      if (enabled.right && Math.abs(lz) <= hl * 0.92 + r && lx <= -hw + r * 0.5) {
        const d = Math.max(0, -hw - (lx + r));
        if (d < res.right) res.right = d;
      }
    };

    const recordBoxWorld = (bx, bz, bh, bw, bl) => {
      const cb = Math.cos(bh),
        sb = Math.sin(bh);
      const hbw = bw * 0.5,
        hbl = bl * 0.5;
      // Sample perimeter + interior points on the box so long walls never slip between sensor rays
      const nxSteps = Math.max(2, Math.min(8, Math.ceil(bw / 1.1) + 1));
      const nzSteps = Math.max(2, Math.min(8, Math.ceil(bl / 1.1) + 1));
      const cc = Math.cos(this.h),
        ss = Math.sin(this.h);
      for (let ix = 0; ix < nxSteps; ix++) {
        const u = nxSteps === 1 ? 0 : -hbw + (bw * ix) / (nxSteps - 1);
        for (let iz = 0; iz < nzSteps; iz++) {
          if (ix > 0 && ix < nxSteps - 1 && iz > 0 && iz < nzSteps - 1) continue;
          const v = nzSteps === 1 ? 0 : -hbl + (bl * iz) / (nzSteps - 1);
          const wx = bx + u * cb + v * sb;
          const wz = bz - u * sb + v * cb;
          const dx = wx - this.x,
            dz = wz - this.z;
          const lx = dx * cc - dz * ss;
          const lz = dx * ss + dz * cc;
          recordCircleLocal(lx, lz, 0.12);
        }
      }
    };

    // 1. Raycast perimeter walls along each enabled face
    const b = this.course.box;
    const fx = Math.sin(this.h),
      fz = Math.cos(this.h);
    const rx = Math.cos(this.h),
      rz = -Math.sin(this.h);
    const castRayToWalls = (ox, oz, dx, dz) => {
      let minT = Infinity;
      if (dx > 1e-5) minT = Math.min(minT, (b.maxX - ox) / dx);
      else if (dx < -1e-5) minT = Math.min(minT, (b.minX - ox) / dx);
      if (dz > 1e-5) minT = Math.min(minT, (b.maxZ - oz) / dz);
      else if (dz < -1e-5) minT = Math.min(minT, (b.minZ - oz) / dz);
      return minT >= 0 ? minT : Infinity;
    };
    const sampleFaceWalls = (dir, edgeOffset, spanHalf, dirX, dirZ, tangentX, tangentZ) => {
      if (!enabled[dir]) return;
      for (const frac of [-0.88, 0, 0.88]) {
        const ox = this.x + dirX * edgeOffset + tangentX * (spanHalf * frac);
        const oz = this.z + dirZ * edgeOffset + tangentZ * (spanHalf * frac);
        const d = castRayToWalls(ox, oz, dirX, dirZ);
        if (d < res[dir]) res[dir] = d;
      }
    };
    sampleFaceWalls("front", hl, hw, fx, fz, rx, rz);
    sampleFaceWalls("rear", hl, hw, -fx, -fz, rx, rz);
    sampleFaceWalls("left", hw, hl, rx, rz, fx, fz);
    sampleFaceWalls("right", hw, hl, -rx, -rz, fx, fz);

    // 2. Cones (within 7m)
    const reach = hl + maxRange + 2.0;
    const cc = Math.cos(this.h),
      ss = Math.sin(this.h);
    if (this.y < 0.75) {
      for (const o of this.course.cones || []) {
        if (Math.abs(o.x - this.x) > reach || Math.abs(o.z - this.z) > reach)
          continue;
        const dx = o.x - this.x,
          dz = o.z - this.z;
        recordCircleLocal(dx * cc - dz * ss, dx * ss + dz * cc, o.r);
      }
    }

    // 3. Obstacles
    for (const ob of this.course.obstacles || []) {
      if (this.y > (ob.h || 1.5)) continue;
      if (Math.hypot(ob.x - this.x, ob.z - this.z) > reach + Math.max(ob.w, ob.l))
        continue;
      if (ob.round) {
        const dx = ob.x - this.x,
          dz = ob.z - this.z;
        recordCircleLocal(dx * cc - dz * ss, dx * ss + dz * cc, ob.w * 0.5);
      } else {
        recordBoxWorld(ob.x, ob.z, 0, ob.w, ob.l);
      }
    }

    // 4. Closed gates
    for (const g of this.gates) {
      if (g.open >= 0.72 || this.y > 2.2) continue;
      const gx = (g.x1 + g.x2) * 0.5,
        gz = (g.z1 + g.z2) * 0.5;
      const glen = Math.hypot(g.x2 - g.x1, g.z2 - g.z1);
      const gh = Math.atan2(g.x2 - g.x1, g.z2 - g.z1);
      recordBoxWorld(gx, gz, gh, 0.34, glen);
    }

    // 5. Elevated deck support pillars (and overhead slab only when vehicle roof cannot clear underneath)
    const carTopY =
      this.y + vehicleRoofHeight(this.car) + (this.cargo ? 0.32 : 0);
    for (const dk of this.course.decks || []) {
      if (this.y < dk.y - 0.35) {
        for (const sx of [dk.minX + 0.4, dk.maxX - 0.4]) {
          for (const sz of [dk.minZ + 0.4, dk.maxZ - 0.4]) {
            const dx = sx - this.x,
              dz = sz - this.z;
            recordCircleLocal(dx * cc - dz * ss, dx * ss + dz * cc, 0.22);
          }
        }
        if (this.y < dk.y - 0.55 && carTopY > dk.y - 0.26) {
          recordBoxWorld(
            (dk.minX + dk.maxX) * 0.5,
            (dk.minZ + dk.maxZ) * 0.5,
            0,
            dk.maxX - dk.minX,
            dk.maxZ - dk.minZ,
          );
        }
      }
    }

    // 6. Traffic vehicles
    if (this.y < 1.2) {
      for (const t of this.traffic) {
        if (Math.hypot(t.x - this.x, t.z - this.z) > reach + t.length) continue;
        recordBoxWorld(t.x, t.z, t.h, t.width, t.length);
      }
      for (const pc of this.parkedCars) {
        if (Math.hypot(pc.x - this.x, pc.z - this.z) > reach + pc.length) continue;
        recordBoxWorld(pc.x, pc.z, pc.h, pc.width, pc.length);
      }
      for (const sw of this.sweepers) {
        if (Math.hypot(sw.cx - this.x, sw.cz - this.z) > reach + sw.len) continue;
        recordBoxWorld(sw.cx, sw.cz, sw.h, sw.width, sw.len);
      }
    }

    for (const k of ["front", "rear", "left", "right"]) {
      if (res[k] === null || res[k] > maxRange) {
        if (res[k] !== null) res[k] = null;
      } else if (res[k] < res.minDist) {
        res.minDist = res[k];
      }
    }
    if (res.minDist === Infinity) {
      res.minDist = null;
      res.level = 0;
    } else if (res.minDist < 0.85) {
      res.level = 3;
    } else if (res.minDist < 1.65) {
      res.level = 2;
    } else if (res.minDist < 2.8) {
      res.level = 1;
    }
    return res;
  }

  // Point on the body facing the obstacle; (ix, iz) pushes the car away from it.
  contactPoint(ix, iz) {
    const len = Math.hypot(ix, iz);
    let lx = 0,
      lz = this.v >= 0 ? 1 : -1;
    if (len > 1e-6) {
      const c = Math.cos(this.h),
        s = Math.sin(this.h);
      lx = clamp((-(ix * c - iz * s) / len) * 2.5, -1, 1);
      lz = clamp((-(ix * s + iz * c) / len) * 2.5, -1, 1);
    }
    const p = this.worldPoint((lx * this.car.width) / 2, (lz * this.car.length) / 2);
    return { x: p.x, y: this.y, z: p.z };
  }
  localPoint(px, pz) {
    const dx = px - this.x,
      dz = pz - this.z,
      c = Math.cos(this.h),
      s = Math.sin(this.h);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }

  worldPoint(lx, lz, x = this.x, z = this.z, h = this.h) {
    const c = Math.cos(h),
      s = Math.sin(h);
    return {
      x: x + lx * c + lz * s,
      z: z - lx * s + lz * c,
    };
  }

  corners(
    x = this.x,
    z = this.z,
    h = this.h,
    width = this.car.width,
    length = this.car.length,
  ) {
    const hw = width * 0.49,
      hl = length * 0.49,
      c = Math.cos(h),
      s = Math.sin(h);
    return [
      [-hw, -hl],
      [hw, -hl],
      [-hw, hl],
      [hw, hl],
    ].map(([lx, lz]) => ({
      x: x + lx * c + lz * s,
      z: z - lx * s + lz * c,
    }));
  }

  fillBalloons(initial = false) {
    if (!this.balloons) return;
    const bl = this.balloons;
    const remaining = bl.target - bl.collected;
    const want = Math.min(bl.maxActive, remaining);
    const b = this.course.box,
      g = this.course.goal;
    const closedGates = this.gates.filter((gt) => !gt.active && gt.open < 0.72);
    const closedGateStopZ = closedGates.length
      ? Math.max(...closedGates.map((gt) => Math.max(gt.z1, gt.z2))) + 2.8
      : -Infinity;
    const fallbackMaxZ = Math.max(-5, b.maxZ - 5.5);
    const fallbackMinZ = Math.min(
      fallbackMaxZ - 2.0,
      Math.max(Math.min(g.z + 5.5, b.minZ + 6.5), closedGateStopZ),
    );
    const area = bl.area || {
      minX: b.minX + 4.2,
      maxX: b.maxX - 4.2,
      minZ: fallbackMinZ,
      maxZ: fallbackMaxZ,
    };
    const palette = ["#ff5c7c", "#ffd14d", "#5ce1e6", "#b8ff52", "#ff8e53"];
    let guard = 0;
    while (bl.items.length < want && guard++ < 80) {
      const seed =
        (bl.nextId * 2654435761 + this.course.i * 1013 + guard * 73) >>> 0;
      const rx = (seed & 1023) / 1023;
      const rz = ((seed >>> 10) & 1023) / 1023;
      const x = area.minX + rx * Math.max(2, area.maxX - area.minX);
      const z = area.minZ + rz * Math.max(2, area.maxZ - area.minZ);
      const clearObs = (this.course.obstacles || []).every(
        (ob) =>
          Math.abs(x - ob.x) > ob.w / 2 + 2.2 ||
          Math.abs(z - ob.z) > ob.l / 2 + 2.2,
      );
      const clearClosedGates = closedGates.every(
        (gt) => z > Math.max(gt.z1, gt.z2) + 2.0,
      );
      const clearGoal = Math.hypot(x - g.x, z - g.z) > 4.2;
      const clearCar = Math.hypot(x - this.x, z - this.z) > 3.2;
      const clearParked = (this.parkedCars || []).every(
        (pc) => Math.hypot(x - pc.x, z - pc.z) > 3.4,
      );
      const wt = this.course.water;
      const clearWater = !wt || z < wt.minZ - 2.0 || z > wt.maxZ + 2.0;
      const clearDecks = (this.course.decks || []).every(
        (dk) =>
          x < dk.minX - 1.8 ||
          x > dk.maxX + 1.8 ||
          z < dk.minZ - 1.8 ||
          z > dk.maxZ + 1.8,
      );
      const clearOthers = bl.items.every(
        (it) => Math.hypot(x - it.x, z - it.z) > 3.5,
      );
      if (
        !clearObs ||
        !clearClosedGates ||
        !clearGoal ||
        !clearCar ||
        !clearParked ||
        !clearWater ||
        !clearDecks ||
        !clearOthers
      )
        continue;
      bl.items.push({
        id: bl.nextId,
        x,
        z,
        y: initial ? 4.4 + (bl.items.length % 3) * 1.1 : 7.6,
        vy: 1.45 + (bl.nextId % 3) * 0.2,
        phase: bl.nextId * 1.7,
        color: palette[bl.nextId % palette.length],
      });
      bl.nextId++;
    }
  }

  sampleTrafficPath(segs, total, s, dir, loop) {
    const sNorm = loop ? ((s % total) + total) % total : clamp(s, 0, total);
    let acc = 0;
    for (let idx = 0; idx < segs.length; idx++) {
      const seg = segs[idx];
      if (acc + seg.len >= sNorm || idx === segs.length - 1) {
        const u = seg.len > 1e-4 ? clamp((sNorm - acc) / seg.len, 0, 1) : 0;
        const x = seg.a.x + (seg.b.x - seg.a.x) * u;
        const z = seg.a.z + (seg.b.z - seg.a.z) * u;
        const dx = (seg.b.x - seg.a.x) * dir,
          dz = (seg.b.z - seg.a.z) * dir;
        const h = Math.hypot(dx, dz) > 0.02 ? Math.atan2(dx, dz) : 0;
        const distToSegEnd = dir > 0 ? seg.len * (1 - u) : seg.len * u;
        let nextAngleDiff = 0;
        const nextIdx =
          dir > 0
            ? loop
              ? (idx + 1) % segs.length
              : idx + 1
            : loop
              ? (idx - 1 + segs.length) % segs.length
              : idx - 1;
        if (nextIdx >= 0 && nextIdx < segs.length) {
          const nseg = segs[nextIdx];
          const nh = Math.atan2(
            (nseg.b.x - nseg.a.x) * dir,
            (nseg.b.z - nseg.a.z) * dir,
          );
          nextAngleDiff = Math.abs(wrapAngle(nh - h));
        }
        return { x, z, h, distToSegEnd, nextAngleDiff, segIdx: idx };
      }
      acc += seg.len;
    }
    return { x: 0, z: 0, h: 0, distToSegEnd: 0, nextAngleDiff: 0, segIdx: 0 };
  }

  trafficAheadBlocked(t, lookDist) {
    const cosH = Math.cos(t.h),
      sinH = Math.sin(t.h);
    const halfW = t.width * 0.5 + this.car.width * 0.42;
    const minFwd = t.length * 0.35;
    const maxFwd = t.length * 0.5 + lookDist;

    // Check player car in front of traffic vehicle t
    if (this.y < 1.2) {
      const dx = this.x - t.x,
        dz = this.z - t.z;
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      if (Math.abs(lx) <= halfW && lz >= minFwd && lz <= maxFwd) {
        return true;
      }
      // Also check player corners
      for (const p of this.corners()) {
        const pdx = p.x - t.x,
          pdz = p.z - t.z;
        const plx = pdx * cosH - pdz * sinH;
        const plz = pdx * sinH + pdz * cosH;
        if (
          Math.abs(plx) <= t.width * 0.52 &&
          plz >= minFwd &&
          plz <= maxFwd
        ) {
          return true;
        }
      }
    }

    // Check other traffic vehicles ahead (prevents AI piling up on roundabout/lanes)
    for (const o of this.traffic) {
      if (o === t) continue;
      const dx = o.x - t.x,
        dz = o.z - t.z;
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      if (
        Math.abs(lx) <= (t.width + o.width) * 0.48 &&
        lz >= minFwd &&
        lz <= t.length * 0.5 + o.length * 0.5 + 1.1
      ) {
        return true;
      }
    }
    return false;
  }

  syncTraffic(dt) {
    if (this.race && this.course.race?.compiled) {
      stepRaceAI(this.traffic, this, this.course, dt, this.weather);
    }
    const accelRate = 4.6;
    const brakeRate = 9.5;
    const turnRate = 5.4;

    for (const t of this.traffic) {
      if (t.isRacer && this.course.race?.compiled) continue;
      if (t.doneOnce) {
        t.v = approach(t.v, 0, brakeRate * dt);
        t.steer = approach(t.steer, 0, dt * 6);
        t.pitch = approach(t.pitch, 0, dt * 6);
        t.braking = false;
        t.signal = 0;
        continue;
      }

      const prevV = t.v;
      const prevH = t.h;

      if (t.yieldTimer > 0) {
        t.yieldTimer = Math.max(0, t.yieldTimer - dt);
        t.v = approach(t.v, 0, brakeRate * 1.2 * dt);
        t.steer = approach(t.steer, 0, dt * 5);
        t.pitch = approach(t.pitch, (t.v - prevV) * 0.04, dt * 8);
        t.braking = true;
        continue;
      }

      if (t.blockedTimer > 0) {
        t.blockedTimer = Math.max(0, t.blockedTimer - dt);
        t.v = approach(t.v, 0, brakeRate * 1.4 * dt);
        t.steer = approach(t.steer, 0, dt * 5);
        t.pitch = approach(t.pitch, (t.v - prevV) * 0.04, dt * 8);
        t.braking = true;
        continue;
      }

      if (t.waitTimer > 0) {
        t.waitTimer = Math.max(0, t.waitTimer - dt);
        t.v = approach(t.v, 0, brakeRate * dt);
        t.steer = approach(t.steer, 0, dt * 5);
        t.pitch = approach(t.pitch, 0, dt * 6);
        t.braking = true;
        continue;
      }

      if (t.turnPause > 0) {
        t.turnPause = Math.max(0, t.turnPause - dt);
        t.v = approach(t.v, 0, brakeRate * dt);
        const hErr = wrapAngle(t.targetH - t.h);
        const stepH = clamp(hErr, -turnRate * dt, turnRate * dt);
        t.h = wrapAngle(t.h + stepH);
        t.steer = clamp(hErr * 0.45, -0.52, 0.52);
        t.pitch = approach(t.pitch, 0, dt * 8);
        t.braking = true;
        t.signal = Math.abs(hErr) > 0.2 ? Math.sign(hErr) : 0;
        continue;
      }

      // Compute desired speed along path, slowing smoothly for sharp reversals or shuttle endpoints
      let desiredSpeed = t.speed;
      const poseNow = this.sampleTrafficPath(
        t.segs,
        t.total,
        t.s,
        t.dir,
        t.loop,
      );
      const distToEnd = t.dir > 0 ? t.total - t.s : t.s;

      if (!t.loop && distToEnd < 3.2) {
        const stopDist = Math.max(0, distToEnd - 0.12);
        desiredSpeed = Math.min(
          desiredSpeed,
          Math.sqrt(2 * brakeRate * 0.72 * stopDist),
        );
      }
      if (poseNow.nextAngleDiff > 0.7 && poseNow.distToSegEnd < 3.2) {
        const stopDist = Math.max(0, poseNow.distToSegEnd - 0.12);
        desiredSpeed = Math.min(
          desiredSpeed,
          Math.sqrt(2 * brakeRate * 0.72 * stopDist),
        );
      }

      // Look ahead for player or another AI car blocking the lane
      const sensorDist = t.isRacer ? 0.35 + t.v * 0.14 : 0.7 + t.v * 0.38;
      if (!t.once && this.trafficAheadBlocked(t, sensorDist)) {
        desiredSpeed = 0;
      }

      // If turning sharply to align with new segment heading, finish turning before rolling fast
      const alignErr = Math.abs(wrapAngle(poseNow.h - t.h));
      if (alignErr > 0.48) {
        desiredSpeed = Math.min(desiredSpeed, 0.35);
      }

      const rate = desiredSpeed > t.v ? (t.isRacer && t.once ? 9.4 : accelRate) : brakeRate;
      t.v = approach(t.v, desiredSpeed, rate * dt);

      // Advance along path
      const stepDist = t.dir * t.v * dt;
      t.s += stepDist;
      t.lapDist = (t.lapDist || 0) + stepDist;

      if (t.loop) {
        t.s = ((t.s % t.total) + t.total) % t.total;
      } else if (t.once) {
        if (t.s >= t.total) {
          t.s = t.total;
          t.v = 0;
          t.doneOnce = true;
        }
      } else {
        // Non-loop shuttle: smooth stop & turnaround at ends (never instant teleport)
        if (t.s >= t.total - 0.08 && t.dir > 0) {
          t.s = t.total - 0.08;
          t.v = 0;
          t.dir = -1;
          t.turnPause = 0.58;
          t.targetH = this.sampleTrafficPath(
            t.segs,
            t.total,
            t.s,
            t.dir,
            t.loop,
          ).h;
        } else if (t.s <= 0.08 && t.dir < 0) {
          t.s = 0.08;
          t.v = 0;
          t.dir = 1;
          t.turnPause = 0.58;
          t.targetH = this.sampleTrafficPath(
            t.segs,
            t.total,
            t.s,
            t.dir,
            t.loop,
          ).h;
        }
      }

      // Sample lookahead point so corners & roundabouts turn smoothly
      const lookDist = Math.max(0.9, Math.min(2.2, 0.9 + t.v * 0.25));
      const lookS = t.loop
        ? t.s + t.dir * lookDist
        : clamp(t.s + t.dir * lookDist, 0, t.total);
      const pos = this.sampleTrafficPath(t.segs, t.total, t.s, t.dir, t.loop);
      const ahead = this.sampleTrafficPath(
        t.segs,
        t.total,
        lookS,
        t.dir,
        t.loop,
      );
      t.x = pos.x;
      t.z = pos.z;

      let goalH = pos.h;
      const dxA = ahead.x - t.x,
        dzA = ahead.z - t.z;
      if (Math.hypot(dxA, dzA) > 0.25 && pos.nextAngleDiff < 1.2) {
        goalH = Math.atan2(dxA, dzA);
      }
      t.targetH = goalH;

      // Smooth heading interpolation
      const hDiff = wrapAngle(goalH - t.h);
      const maxTurn = (t.turnPause > 0 ? turnRate : 4.2 + t.v * 0.45) * dt;
      t.h = wrapAngle(t.h + clamp(hDiff, -maxTurn, maxTurn));

      // Brake light & cornering indicator signals
      t.braking = desiredSpeed < t.v - 0.35 || desiredSpeed === 0;
      if (poseNow.nextAngleDiff > 0.45 && poseNow.distToSegEnd < 5.2) {
        t.signal = Math.abs(hDiff) > 0.06 ? Math.sign(hDiff) : 1;
      } else if (Math.abs(hDiff) > 0.35) {
        t.signal = Math.sign(hDiff);
      } else {
        t.signal = 0;
      }

      // Visual steering, suspension squat/dive & wheel spin synced to actual velocity
      const omega = dt > 1e-4 ? wrapAngle(t.h - prevH) / dt : 0;
      t.steer = approach(t.steer, clamp(hDiff * 0.85, -0.52, 0.52), dt * 7);
      const accelT = dt > 1e-4 ? (t.v - prevV) / dt : 0;
      t.pitch = approach(
        t.pitch,
        clamp(accelT * 0.008, -0.05, 0.05),
        dt * 7,
      );
      t.roll = approach(
        t.roll,
        clamp(-omega * t.v * 0.012, -0.06, 0.06),
        dt * 7,
      );
      t.wheelRot += (t.v * dt) / (t.wheelR || 0.36);
    }
  }

  groundAt(x, z, refY) {
    let bestY = -Infinity,
      slopePitch = 0,
      onRamp = false,
      onElevated = false,
      onBump = false;

    for (const dk of this.course.decks || []) {
      if (
        dk.y <= refY + 1.05 &&
        x >= dk.minX - 0.14 &&
        x <= dk.maxX + 0.14 &&
        z >= dk.minZ - 0.14 &&
        z <= dk.maxZ + 0.14
      ) {
        if (dk.y > bestY) {
          bestY = dk.y;
          slopePitch = 0;
          onRamp = false;
          onElevated = true;
        }
      }
    }

    for (const rp of this.course.ramps || []) {
      if (
        Math.abs(x - rp.x) <= rp.w / 2 + 0.16 &&
        Math.abs(z - rp.z) <= rp.l / 2 + 0.16
      ) {
        const t =
          rp.dir === 1
            ? clamp((z - (rp.z - rp.l / 2)) / rp.l, 0, 1)
            : clamp((rp.z + rp.l / 2 - z) / rp.l, 0, 1);
        const ry = rp.fromY + (rp.toY - rp.fromY) * t;
        if (ry <= refY + 1.05 && ry > bestY) {
          bestY = ry;
          slopePitch =
            (rp.dir === 1 ? 1 : -1) * Math.atan2(rp.toY - rp.fromY, rp.l);
          onRamp = true;
          onElevated = true;
        }
      }
    }

    for (const el of this.elevators) {
      const dx = x - el.x,
        dz = z - el.z,
        c = Math.cos(el.rot),
        s = Math.sin(el.rot);
      const lx = dx * c - dz * s,
        lz = dx * s + dz * c;
      if (
        Math.abs(lx) <= el.w / 2 + 0.15 &&
        Math.abs(lz) <= el.l / 2 + 0.15
      ) {
        if (el.y <= refY + 1.05 && el.y > bestY) {
          bestY = el.y;
          slopePitch = 0;
          onRamp = false;
          onElevated = true;
        }
      }
    }

    for (const f of this.ferries) {
      if (
        Math.abs(x - f.x) <= f.w / 2 + 0.15 &&
        Math.abs(z - f.z) <= f.l / 2 + 0.15
      ) {
        if (0.16 <= refY + 1.05 && 0.16 > bestY) {
          bestY = 0.16;
          slopePitch = 0;
          onRamp = false;
          onElevated = true;
        }
      }
    }

    // Physical speed bump contour so wheels actually climb over bumps
    if (refY < 0.75) {
      for (const bm of this.course.bumps || []) {
        if (
          Math.abs(x - bm.x) <= bm.w / 2 &&
          Math.abs(z - bm.z) <= bm.l / 2
        ) {
          const u = (z - bm.z) / (bm.l / 2);
          const bh =
            Math.min(0.15, (bm.h || 0.14) * 0.62) *
            Math.max(0, Math.cos(u * Math.PI * 0.5));
          if (bh > bestY) {
            bestY = bh;
            onBump = true;
          }
        }
      }
    }

    if (this.course.terrainAt) {
      const tq = this.course.terrainAt(x, z);
      if (tq && tq.y <= refY + 1.35 && tq.y > bestY) {
        bestY = tq.y;
        slopePitch = tq.slopePitch || 0;
        onRamp = false;
        onElevated = false;
        onBump = false;
      }
    }

    if (bestY > -Infinity) {
      return {
        y: bestY,
        slopePitch,
        onRamp,
        onElevated,
        onBump,
        inWater: false,
      };
    }

    if (
      this.course.water &&
      z > this.course.water.minZ &&
      z < this.course.water.maxZ
    ) {
      return {
        y: -1.4,
        slopePitch: 0,
        onRamp: false,
        onElevated: false,
        onBump: false,
        inWater: true,
      };
    }

    return {
      y: 0,
      slopePitch: 0,
      onRamp: false,
      onElevated: false,
      onBump: false,
      inWater: false,
    };
  }

  surfaceAt(x, z, curY) {
    return this.groundAt(x, z, curY);
  }

  sampleChassisSupport(refY) {
    const hw = this.car.width * 0.42;
    const wbHalf = this.car.wheelbase * 0.5;
    const lenHalf = this.car.length * 0.48;

    const pFL = this.worldPoint(hw, wbHalf);
    const pFR = this.worldPoint(-hw, wbHalf);
    const pRL = this.worldPoint(hw, -wbHalf);
    const pRR = this.worldPoint(-hw, -wbHalf);
    const pFB = this.worldPoint(0, lenHalf);
    const pRB = this.worldPoint(0, -lenHalf);

    const fl = this.groundAt(pFL.x, pFL.z, refY);
    const fr = this.groundAt(pFR.x, pFR.z, refY);
    const rl = this.groundAt(pRL.x, pRL.z, refY);
    const rr = this.groundAt(pRR.x, pRR.z, refY);
    const ctr = this.groundAt(this.x, this.z, refY);
    const fb = this.groundAt(pFB.x, pFB.z, refY);
    const rb = this.groundAt(pRB.x, pRB.z, refY);

    let frontY = (fl.y + fr.y) * 0.5;
    let rearY = (rl.y + rr.y) * 0.5;
    let leftY = (fl.y + rl.y) * 0.5;
    let rightY = (fr.y + rr.y) * 0.5;

    const frontElevated = fl.onElevated || fr.onElevated;
    const rearElevated = rl.onElevated || rr.onElevated;

    // When driving off an elevated ramp/deck edge into a jump gap, hold launch support until center leaves
    let supportY;
    let slopePitch;
    let terrainRoll = Math.atan2(
      leftY - rightY,
      Math.max(0.8, hw * 2),
    );

    if (frontY < rearY - 0.65 && rearElevated && !frontElevated) {
      supportY = Math.max(rearY, ctr.y);
      slopePitch = this.slopePitch;
      terrainRoll = 0;
    } else if (rearY < frontY - 0.65 && frontElevated && !rearElevated) {
      supportY = Math.max(frontY, ctr.y);
      slopePitch = this.slopePitch;
      terrainRoll = 0;
    } else {
      // Negative rotation.x in Three.js YXZ order lifts local +Z (front of car) UPWARD
      slopePitch = -Math.atan2(frontY - rearY, this.car.wheelbase);
      const midY = (frontY + rearY) * 0.5;
      supportY = ctr.inWater ? midY : Math.max(midY, ctr.y);

      // Prevent front/rear overhang bumper from dipping into ramp entry or deck crest
      const frontOverY = supportY - Math.sin(slopePitch) * lenHalf;
      if (!fb.inWater && fb.y > frontOverY + 0.015 && fb.y <= refY + 0.85) {
        const reqPitch = -Math.atan2(
          fb.y - rearY,
          lenHalf + wbHalf,
        );
        if (reqPitch < slopePitch) slopePitch = reqPitch;
        const neededCenter = fb.y + Math.sin(slopePitch) * lenHalf;
        if (neededCenter > supportY) supportY = neededCenter;
      }
      const rearOverY = supportY + Math.sin(slopePitch) * lenHalf;
      if (!rb.inWater && rb.y > rearOverY + 0.015 && rb.y <= refY + 0.85) {
        const reqPitch = -Math.atan2(
          frontY - rb.y,
          lenHalf + wbHalf,
        );
        if (reqPitch > slopePitch) slopePitch = reqPitch;
        const neededCenter = rb.y - Math.sin(slopePitch) * lenHalf;
        if (neededCenter > supportY) supportY = neededCenter;
      }
    }

    return {
      y: supportY,
      frontY,
      rearY,
      slopePitch: clamp(slopePitch, -0.6, 0.6),
      terrainRoll: clamp(terrainRoll, -0.35, 0.35),
      onRamp: ctr.onRamp || fl.onRamp || fr.onRamp || rl.onRamp || rr.onRamp,
      onElevated: ctr.onElevated || frontElevated || rearElevated,
      onBump: ctr.onBump || fl.onBump || fr.onBump || rl.onBump || rr.onBump,
      inWater: ctr.inWater,
      ctr,
    };
  }

  get objectivesDone() {
    if (this.valetPoints.some((v) => !v.done)) return false;
    if (this.balloons && this.balloons.collected < this.balloons.target)
      return false;
    if (!this.washed) return false;
    if (!this.chargeDone) return false;
    if (this.photoZones.some((p) => !p.done)) return false;
    if (this.barrels.some((b) => !b.collected)) return false;
    if (this.coinPickups.some((cp) => !cp.collected)) return false;
    if (
      this.cargo &&
      (!this.cargo.loaded || this.cargo.kept < this.cargo.minKeep)
    )
      return false;
    return true;
  }

  get goalActive() {
    return this.objectivesDone;
  }

  objectiveText() {
    const c = this.course;
    if (this.race) {
      return `TUR ${this.race.lap}/${this.race.totalLaps} · SIRA ${this.race.rank}/${this.race.totalRacers}`;
    }
    if (this.drag) {
      if (this.countdown > 0) return `KALKIŞ IŞIĞI: ${Math.ceil(this.countdown)}`;
      const rem = Math.max(0, Math.round(this.z - this.drag.finishZ));
      return `DRAG: KALAN ${rem} M · TEPE ${Math.round(this.maxSpeedKmh)} KM/SA`;
    }
    if (this.stunt) {
      return `AKROBASI: ${Math.round(this.stunt.score)} PT · HAVA ${this.stunt.airTime.toFixed(1).replace(".", ",")}s`;
    }
    if (this.mode === "city") {
      return `ŞEHİR KEŞFİ: ${Math.round(this.distanceDriven)} M · ${Math.round(this.driftDistance)} M DRİFT`;
    }
    if (this.delivery) {
      const done = this.delivery.jobIndex;
      const tot = this.delivery.jobs.length;
      const lbl = this.delivery.jobType === "cargo" ? "KARGO" : "TAKSİ";
      return `${lbl}: ${done}/${tot} · KAZANÇ +${this.delivery.earnings}`;
    }
    if (this.valetPoints.length) {
      const done = this.valetPoints.filter((v) => v.done).length;
      if (done < this.valetPoints.length)
        return `VALE NOKTASI: ${done} / ${this.valetPoints.length}`;
    }
    if (this.balloons && this.balloons.collected < this.balloons.target) {
      return `BALON: ${this.balloons.collected} / ${this.balloons.target}`;
    }
    if (this.cargo && !this.cargo.loaded) {
      return "KARPUZ: YÜKLEME BEKLENİYOR";
    }
    if (c.washZone && !this.washed) {
      return "OTO YIKAMA: BEKLENİYOR";
    }
    if (c.chargeZone && !this.chargeDone) {
      return `ŞARJ: %${Math.round(this.chargeProgress * 100)}`;
    }
    if (this.photoZones.length) {
      const done = this.photoZones.filter((p) => p.done).length;
      if (done < this.photoZones.length)
        return `FOTOĞRAF: ${done} / ${this.photoZones.length}`;
    }
    if (this.barrels.length) {
      const done = this.barrels.filter((b) => b.collected).length;
      if (done < this.barrels.length)
        return `VARİL: ${done} / ${this.barrels.length}`;
    }
    if (this.coinPickups.length) {
      const got = this.coinPickups.filter((cp) => cp.collected).length;
      if (got < this.coinPickups.length)
        return `JETON: ${got} / ${this.coinPickups.length}`;
    }
    if (this.gates.length) {
      const open = this.gates.filter((g) => g.active || g.open > 0.7).length;
      if (open < this.gates.length)
        return `KAPI: ${open} / ${this.gates.length} AÇIK`;
    }
    if (this.elevators.length) {
      const done = this.elevators.filter((e) => e.state === "done").length;
      if (done < this.elevators.length)
        return `ASANSÖR: ${done} / ${this.elevators.length}`;
    }
    if (this.timeLimit) {
      const rem = Math.max(0, this.timeRemain ?? this.timeLimit);
      return `KALAN SÜRE: ${rem.toFixed(1).replace(".", ",")}s`;
    }
    if (this.fuelMax !== null) {
      const pct = Math.max(0, Math.round((this.fuel / this.fuelMax) * 100));
      return `YAKIT: %${pct}`;
    }
    if (this.vipSmooth) {
      return `VIP KONFOR: %${Math.max(0, Math.round(this.vipComfort))}`;
    }
    if (this.cargo) {
      return `KARPUZ: ${this.cargo.kept} / ${this.cargo.count} (MİN ${this.cargo.minKeep})`;
    }
    if (this.trailer) {
      return this.trailer.jackknife
        ? "RÖMORK: AÇI SINIRI!"
        : "RÖMORK: BİRLİKTE PARK ET";
    }
    if (this.balloons) {
      return `BALON: ${this.balloons.collected} / ${this.balloons.target}`;
    }
    if (this.noBrakes) {
      return "FREN ARIZASI: SÜZÜLEREK PARK ET";
    }
    if (this.oneHit) {
      return "TEK HATA: ÇARPMADAN PARK ET";
    }
    if (c.washZone) return "OTO YIKAMA: TAMAMLANDI";
    if (c.chargeZone) return "ŞARJ: %100 DOLU";
    if (this.elevators.length) {
      return `ASANSÖR: ${this.elevators.length} / ${this.elevators.length}`;
    }
    if (this.gates.length) {
      return `KAPI: ${this.gates.length} / ${this.gates.length} AÇIK`;
    }
    if (this.parkedCars.length) {
      return "DR. PARK: BOŞ CEBE YERLEŞ";
    }
    if (this.traffic.length) return "TRAFİK: DİKKATLİ GEÇ";
    if ((c.ramps || []).length) return "RAMPA: PLATFORM HEDEFİ";
    if (c.ice) return "BUZ PİSTİ: DİKKAT";
    if ((c.ferries || []).length) return "FERİBOT: İSKELE GEÇİŞİ";
    if ((c.turntables || []).length) return "DÖNER ZEMİN";
    if ((c.conveyors || []).length) return "YÜRÜYEN BANT";
    return "";
  }

  step(dt, keys) {
    if (this.status !== "run") return;
    const car = this.car;
    this.blinkTimer += dt;

    // Sync external direct mutations to d.v or d.h (e.g. from unit tests)
    if (
      Math.abs(this.v - this._lastStepV) > 1e-4 ||
      Math.abs(this.h - this._lastStepH) > 1e-4
    ) {
      const fx = Math.sin(this.h),
        fz = Math.cos(this.h);
      this.vx = fx * this.v;
      this.vz = fz * this.v;
      this.vLat = 0;
    }

    const oldX = this.x,
      oldZ = this.z,
      oldH = this.h,
      oldV = this.v,
      oldY = this.y,
      oldVx = this.vx,
      oldVz = this.vz;

    if (this.countdown > 0) {
      const prevSec = Math.ceil(this.countdown);
      this.countdown = Math.max(0, this.countdown - dt);
      const nextSec = Math.ceil(this.countdown);
      if (nextSec < prevSec) {
        this.onEvent("sfx", { kind: this.countdown === 0 ? "start" : "blink" });
      }
      if (this.countdown === 0) {
        this.countdownGoTimer = 1.4;
      }
    } else {
      if (this.countdownGoTimer > 0) {
        this.countdownGoTimer = Math.max(0, this.countdownGoTimer - dt);
      }
      if (keys.up || keys.down || this.moved || this.mode === "race" || this.mode === "drag") {
        this.moved = true;
        this.time += dt;
      }
    }
    this.worldTime = (this.worldTime || 0) + dt;
    this.cooldown = Math.max(0, this.cooldown - dt);

    // 1. Update ferries & check if player is carried
    for (const f of this.ferries) {
      const fxPrev = f.x,
        fzPrev = f.z;
      if (f.wait > 0) {
        f.wait = Math.max(0, f.wait - dt);
      } else {
        const dist = Math.hypot(f.x2 - f.x1, f.z2 - f.z1) || 1;
        f.progress += (f.dir * f.speed * dt) / dist;
        if (f.progress >= 1) {
          f.progress = 1;
          f.dir = -1;
          f.wait = 1.1;
        } else if (f.progress <= 0) {
          f.progress = 0;
          f.dir = 1;
          f.wait = 1.1;
        }
        f.x = f.x1 + (f.x2 - f.x1) * f.progress;
        f.z = f.z1 + (f.z2 - f.z1) * f.progress;
      }
      if (
        Math.abs(this.y - 0.16) < 0.45 &&
        Math.abs(this.x - fxPrev) <= f.w / 2 &&
        Math.abs(this.z - fzPrev) <= f.l / 2
      ) {
        this.x += f.x - fxPrev;
        this.z += f.z - fzPrev;
      }
    }

    // 2. Update elevators
    let lockedByElevator = false;
    for (const el of this.elevators) {
      const dx = this.x - el.x,
        dz = this.z - el.z,
        c = Math.cos(el.rot),
        s = Math.sin(el.rot);
      const lx = dx * c - dz * s,
        lz = dx * s + dz * c;
      const insideEl =
        Math.abs(lx) <= el.w * 0.43 && Math.abs(lz) <= el.l * 0.44;
      if (el.state === "idle") {
        if (
          insideEl &&
          Math.abs(this.y - el.y) < 0.45 &&
          Math.abs(this.v) < 0.42
        ) {
          el.hold += dt;
          if (el.hold >= 0.42) {
            el.state = "moving";
            el.t = 0;
            this.onEvent("sfx", { kind: "lift" });
          }
        } else {
          el.hold = 0;
        }
      } else if (el.state === "moving") {
        lockedByElevator = true;
        this.v = 0;
        this.vx = 0;
        this.vz = 0;
        this.vLat = 0;
        this.vy = 0;
        el.t = Math.min(1, el.t + dt / 1.55);
        const sm = el.t * el.t * (3 - 2 * el.t);
        el.y = el.fromY + (el.toY - el.fromY) * sm;
        const targetRot = ((el.rotateDeg || 0) * Math.PI) / 180;
        const newRot = targetRot * sm;
        const dRot = newRot - el.rot;
        el.rot = newRot;
        if (Math.abs(dRot) > 1e-6) {
          const cd = Math.cos(dRot),
            sd = Math.sin(dRot);
          const rx = this.x - el.x,
            rz = this.z - el.z;
          this.x = el.x + rx * cd + rz * sd;
          this.z = el.z - rx * sd + rz * cd;
          this.h += dRot;
        }
        this.y = el.y;
        this.groundY = el.y;
        if (el.t >= 1) {
          el.state = "done";
          this.safe = { x: this.x, y: this.y, z: this.z, h: this.h };
        }
      }
    }

    // 3. Planar rigid-body vehicle physics (engine, brake/ABS, Ackermann yaw, tire slip, drift, weather & simGear)
    const wheel = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    let axis = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    let footBrake = false;
    let parkLock = false;
    if (this.simGear) {
      if (this.gearSelect === "P") {
        axis = 0;
        parkLock = true;
      } else if (this.gearSelect === "N") {
        axis = 0;
        footBrake = Boolean(keys.down);
      } else if (this.gearSelect === "D") {
        axis = keys.up ? 1 : 0;
        footBrake = Boolean(keys.down);
      } else if (this.gearSelect === "R") {
        axis = keys.up ? -1 : 0;
        footBrake = Boolean(keys.down);
      }
    }
    if (this.countdown > 0) {
      axis = 0;
      parkLock = true;
    }
    if (this.timeLimit) {
      this.timeRemain = Math.max(0, this.timeLimit - this.time);
      if (this.timeRemain <= 0 && !this.inside) {
        this.status = "lost";
        this.onEvent("finish", {
          win: false,
          stars: 0,
          reward: 15,
          reason: "time",
        });
        return;
      }
    }
    if (this.fuelMax !== null && this.fuel <= 0) {
      axis = 0;
    }
    const brakeActive = this.noBrakes
      ? Boolean(parkLock)
      : Boolean(keys.brake || footBrake || parkLock);
    const onIce = Boolean(this.course.ice) && !this.airborne;
    const onOil =
      !this.airborne &&
      (this.course.oilPatches || []).some(
        (op) => Math.hypot(this.x - op.x, this.z - op.z) <= (op.r || 2.4),
      );
    const isRain = this.weather === "rain" || this.weather === "night_rain";
    const weatherGrip = isRain ? 0.78 : 1.0;
    const weatherBrake = isRain ? 0.84 : 1.0;
    const carGrip = (car.grip ?? 1.0) * weatherGrip;
    const effectiveGrip = clamp(
      carGrip * (onIce ? 0.54 : 1) * (onOil ? 0.28 : 1),
      0.2,
      1.55,
    );
    const isCreep = Boolean(this.creepMode && car.creepGear);
    this.braking = brakeActive || Boolean(!this.noBrakes && axis && this.v * axis < -0.1);
    const hasFuel = this.fuelMax === null || this.fuel > 0;
    const nitroHoldBtn =
      this.mode === "race" &&
      Boolean(keys.nitroHold || (keys.nitro && keys.nitroToggleKey === undefined));
    const nitroToggleBtn =
      this.mode === "race" && Boolean(keys.nitroToggleKey);

    if (nitroToggleBtn && !this._prevNitroToggle) {
      if (this.nitroLatched) {
        this.nitroLatched = false;
        this._nitroXCancel = true;
      } else if (this.nitro > 0.015) {
        this.nitroLatched = true;
        this._nitroXCancel = false;
      }
      this._nitroXHoldDur = 0;
    } else if (nitroToggleBtn) {
      this._nitroXHoldDur += dt;
    } else if (this._prevNitroToggle) {
      if (!this._nitroXCancel && this._nitroXHoldDur >= 0.48) {
        this.nitroLatched = false;
      }
      this._nitroXCancel = false;
    }
    this._prevNitroToggle = nitroToggleBtn;

    if (nitroHoldBtn && !this._prevNitroBtn) {
      this._nitroPressDur = 0;
    } else if (nitroHoldBtn) {
      this._nitroPressDur += dt;
    }
    this._prevNitroBtn = nitroHoldBtn;

    if (brakeActive || axis < 0 || !hasFuel || this.nitro <= 0.015 || this.mode !== "race") {
      this.nitroLatched = false;
    }
    const nitroWant = nitroHoldBtn || nitroToggleBtn || this.nitroLatched;
    const nitroReq =
      this.mode === "race" &&
      nitroWant &&
      this.countdown <= 0 &&
      !lockedByElevator &&
      !parkLock &&
      !brakeActive &&
      axis >= 0 &&
      hasFuel &&
      this.nitro > 0.015;
    if (nitroReq && !this.nitroActive) {
      this.onEvent("sfx", { kind: "nitro" });
    }
    this.nitroActive = nitroReq;
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - 0.23 * dt);
      if (axis === 0) axis = 1;
    }
    this.engineGas =
      hasFuel &&
      Boolean(
        (!parkLock &&
          !brakeActive &&
          !this.braking &&
          (axis !== 0 || this.nitroActive) &&
          !(this.noBrakes && this.v * axis < -0.35)) ||
          (this.countdown > 0 && keys.up) ||
          (this.simGear && this.gearSelect === "N" && keys.up),
      );
    let wheelSpin = 0;
    let tireLocked = false;
    let isDrifting = false;

    if (!lockedByElevator) {
      const fx0 = Math.sin(this.h),
        fz0 = Math.cos(this.h);
      const rx0 = Math.cos(this.h),
        rz0 = -Math.sin(this.h);
      let vLong = this.vx * fx0 + this.vz * fz0;
      let vLat = this.vx * rx0 + this.vz * rz0;

      const isRaceMode = this.mode === "race";
      const raceSpeedMult = isRaceMode ? 2.65 : 1.0;
      const raceAccelMult = isRaceMode ? 1.95 : 1.0;
      const raceBrakeMult = isRaceMode ? 1.7 : 1.0;
      const effectiveTop = car.top * raceSpeedMult;
      const effectiveRev = car.reverse * raceSpeedMult;
      const maxFwdSpeed =
        (isCreep ? Math.min(effectiveTop, 2.5) : effectiveTop) *
        (this.nitroActive ? 1.34 : 1.0);
      const maxRevSpeed = isCreep ? Math.min(effectiveRev, 1.8) : effectiveRev;
      const hardBraking =
        !this.noBrakes &&
        !this.airborne &&
        (brakeActive || Boolean(axis && vLong * axis < -0.15)) &&
        Math.abs(vLong) > 1.25;

      // Non-ABS cars (Tier 1) lock wheels on hard braking: reduced stopping power & slide!
      if (hardBraking && car.abs === false) {
        tireLocked = true;
      }

      if (!this.airborne) {
        if (brakeActive) {
          const brakeMult = (parkLock ? 1.85 : tireLocked ? 1.18 : 1.55) * raceBrakeMult;
          vLong = approach(
            vLong,
            0,
            car.brake * brakeMult * weatherBrake * (onIce ? 0.55 : 1) * (onOil ? 0.45 : 1) * dt,
          );
        } else if (axis && !(this.noBrakes && vLong * axis < -0.35)) {
          const brakingOpp = vLong * axis < 0;
          const accelScale =
            raceAccelMult *
            (isCreep ? 0.52 : 1) *
            (onIce ? 0.78 : 1) *
            (isRain ? 0.92 : 1) *
            (onOil ? 0.65 : 1) *
            (this.nitroActive ? 1.9 : 1);
          const rate = brakingOpp
            ? car.brake * raceBrakeMult * (tireLocked ? 0.78 : 1) * weatherBrake * (onIce ? 0.58 : 1)
            : axis > 0
              ? car.accel * accelScale
              : car.accel * 0.85 * accelScale;
          vLong = approach(
            vLong,
            axis > 0 ? maxFwdSpeed : -maxRevSpeed,
            rate * dt,
          );
          if (this.course.terrainAt && !brakingOpp) {
            vLong += Math.sin(this.slopePitch) * 3.2 * dt;
          }
          if (this.fuelMax !== null && !brakingOpp && this.moved) {
            const drainRate = this.course.fuelDrainRate || 14;
            this.fuel = Math.max(
              0,
              this.fuel - Math.abs(axis) * (isCreep ? 0.55 : 1) * drainRate * dt,
            );
          }
          // Wheelspin on aggressive launch with low-grip or high-torque cars
          if (
            axis > 0 &&
            !brakingOpp &&
            !isCreep &&
            Math.abs(vLong) < 4.4 &&
            car.accel / Math.max(0.58, carGrip) > 6.9
          ) {
            wheelSpin = clamp(
              (car.accel / Math.max(0.58, carGrip) - 6.8) * 0.24,
              0,
              1,
            );
          }
        } else {
          // Gentle slope gravity pull when coasting on steep ramp
          const slopeRollPull = Math.sin(this.slopePitch) * 6.5 * dt;
          vLong += slopeRollPull;
          const drag = onIce || onOil
            ? 0.65 + 0.08 * Math.abs(vLong)
            : this.noBrakes
              ? 3.15 + 0.32 * Math.abs(vLong)
              : 2.8 + 0.27 * Math.abs(vLong);
          vLong = approach(vLong, 0, drag * dt);
        }
      } else {
        // Minimal air drag while airborne
        vLong *= Math.exp(-0.18 * dt);
      }

      // Smooth progressive power-steering slew & high-speed attenuation globally
      const baseSteerSpd = clamp((car.steerSpeed || 2.85) * 0.66, 1.55, 3.25);
      const steerRate =
        dt *
        (wheel ? baseSteerSpd : baseSteerSpd * 1.22) *
        (isCreep ? 1.08 : 1) *
        (onIce ? 0.8 : 1);
      const speedSteerRatio = clamp(Math.abs(vLong) / Math.max(4, effectiveTop), 0, 1);
      const highSpdDamp = isRaceMode
        ? 1 - 0.44 * Math.pow(speedSteerRatio, 0.85)
        : 1 - 0.3 * Math.pow(speedSteerRatio, 0.85);
      const lockSteerPenalty = tireLocked && Math.abs(vLong) > 2.2 ? 0.45 : 1;
      const targetSteer = wheel * car.steer * highSpdDamp * lockSteerPenalty;
      const expStep = (targetSteer - this.steering) * (1 - Math.exp(-dt * (wheel ? 7.2 : 9.0)));
      this.steering += clamp(expStep, -steerRate, steerRate);

      let dH = this.airborne
        ? 0
        : ((vLong * Math.tan(this.steering)) / car.wheelbase) *
          (onIce ? 0.78 : 1) *
          dt;

      const isHandbrakeDrift =
        !this.airborne && keys.brake && Math.abs(vLong) > 2.35;
      const steerNorm = clamp(this.steering / Math.max(0.22, car.steer), -1, 1);
      if (!this.airborne && Math.abs(vLong) > 2.6 && Math.abs(steerNorm) > 0.06) {
        if (isHandbrakeDrift) {
          dH += steerNorm * Math.sign(vLong) * 0.74 * dt;
          isDrifting = true;
        } else if (Math.abs(vLat) > 0.95 * effectiveGrip) {
          dH += steerNorm * Math.sign(vLong) * 0.22 * (1 / Math.max(0.65, carGrip)) * dt;
          isDrifting = true;
        }
      }
      this.h += dH;

      // Turning creates lateral slip in the new car frame; tire cornering friction damps lateral slip
      const fx1 = Math.sin(this.h),
        fz1 = Math.cos(this.h);
      const rx1 = Math.cos(this.h),
        rz1 = -Math.sin(this.h);
      const worldVxPre = fx0 * vLong + rx0 * vLat;
      const worldVzPre = fz0 * vLong + rz0 * vLat;
      vLong = worldVxPre * fx1 + worldVzPre * fz1;
      vLat = worldVxPre * rx1 + worldVzPre * rz1;

      if (!this.airborne) {
        const slipTrigger = Math.abs(vLat) > 1.15 * effectiveGrip && Math.abs(vLong) > 3.0;
        let latGrip = 17.5 * effectiveGrip;
        if (onOil) latGrip = 1.65;
        else if (onIce) latGrip = 2.65 * clamp(carGrip, 0.7, 1.2);
        else if (isHandbrakeDrift) latGrip = 3.25 * clamp(carGrip, 0.65, 1.15);
        else if (tireLocked) latGrip = 8.2 * clamp(carGrip, 0.6, 1.1);
        else if (slipTrigger) {
          latGrip = 7.8 * clamp(carGrip, 0.65, 1.25);
          isDrifting = true;
        }
        vLat *= Math.exp(-latGrip * dt);
        if (this.course.race?.compiled) {
          const tq = this.course.race.compiled.queryXZ(this.x, this.z, this.splineIdx);
          this.splineIdx = tq.idx;
          if (!tq.onAsphalt && !tq.onShoulder) {
            vLong *= Math.exp(-1.1 * dt);
          }
        }
      }

      this.vx = fx1 * vLong + rx1 * vLat;
      this.vz = fz1 * vLong + rz1 * vLat;
      this.v = vLong;
      this.vLat = vLat;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.rotation +=
        ((tireLocked ? this.v * 0.12 : this.v + wheelSpin * 2.2) * dt) /
        (car.wheelR || 0.36);

      const totalSpd = Math.hypot(this.vx, this.vz);
      this.distanceDriven += totalSpd * dt;
      this.maxSpeedKmh = Math.max(this.maxSpeedKmh, totalSpd * 3.6);
      this.slipAngle = totalSpd > 0.45 ? Math.atan2(vLat, Math.max(0.5, Math.abs(vLong))) : 0;
      this.wheelsLocked = tireLocked;
      this.wheelSpin = wheelSpin;
      const slipMag = clamp(Math.abs(vLat) / 2.4, 0, 1);
      const angleMag = clamp((Math.abs(this.slipAngle) - 0.08) * 1.45, 0, 1);
      this.driftIntensity = this.airborne
        ? 0
        : clamp(
            Math.max(
              slipMag,
              angleMag,
              isDrifting ? 0.55 : 0,
              tireLocked ? 0.7 : 0,
              wheelSpin * 0.6,
            ) * (totalSpd > 0.9 ? 1 : 0),
            0,
            1,
          );
      this.tireSqueal = this.airborne
        ? 0
        : clamp((this.driftIntensity - 0.16) * 1.35, 0, 1);
      if (
        this.mode === "race" &&
        !this.airborne &&
        !this.nitroActive &&
        this.driftIntensity > 0.3 &&
        Math.abs(this.v) > 3.2
      ) {
        this.nitro = Math.min(1, this.nitro + 0.34 * this.driftIntensity * dt);
        this.nitroGain = 0.32;
      } else {
        this.nitroGain = Math.max(0, (this.nitroGain || 0) - dt);
      }
    } else {
      this.driftIntensity = 0;
      this.tireSqueal = 0;
      this.wheelsLocked = false;
      this.wheelSpin = 0;
      this.nitroActive = false;
      this.nitroGain = 0;
    }

    // 4. Conveyors & Turntables
    if (!lockedByElevator && !this.airborne) {
      for (const cv of this.course.conveyors || []) {
        if (
          Math.abs(this.x - cv.x) <= cv.w / 2 &&
          Math.abs(this.z - cv.z) <= cv.l / 2
        ) {
          this.x += (cv.fx || 0) * dt;
          this.z += (cv.fz || 0) * dt;
        }
      }
      for (const tt of this.course.turntables || []) {
        if (Math.hypot(this.x - tt.x, this.z - tt.z) <= tt.r) {
          const dAng = (tt.omega || 0) * dt;
          const cd = Math.cos(dAng),
            sd = Math.sin(dAng);
          const rx = this.x - tt.x,
            rz = this.z - tt.z;
          this.x = tt.x + rx * cd + rz * sd;
          this.z = tt.z - rx * sd + rz * cd;
          this.h += dAng;
          const rvx = this.vx,
            rvz = this.vz;
          this.vx = rvx * cd + rvz * sd;
          this.vz = -rvx * sd + rvz * cd;
        }
      }
    }

    if (Math.abs(this.v) > 0.08) this.lastDir = Math.sign(this.v);

    // 5. 4-Wheel Terrain & Suspension Solver (Ramps, Elevated Decks, Speed Bumps, Gravity, Jump Launch, Water)
    let landingJounce = 0;
    let onBump = false;
    let bumpImpact = false;
    let frontWheelY = this.y;
    let rearWheelY = this.y;
    if (!lockedByElevator) {
      const prevCtr = this.groundAt(oldX, oldZ, oldY);
      const sup = this.sampleChassisSupport(this.y);
      this.groundY = sup.y;
      onBump = sup.onBump;
      bumpImpact = onBump && !this.wasOnBump;
      this.wasOnBump = onBump;
      frontWheelY = sup.frontY;
      rearWheelY = sup.rearY;

      // Launch boost when driving fast off the top edge of a ramp
      if (
        prevCtr.onRamp &&
        !sup.ctr.onRamp &&
        !this.airborne &&
        oldY - sup.y > 0.3 &&
        Math.abs(this.v) > 2.2
      ) {
        const upFactor = Math.max(0.22, -prevCtr.slopePitch);
        this.vy = Math.max(2.2, Math.abs(this.v) * upFactor * 1.45 + 1.5);
        this.airborne = true;
      }

      if (this.y > sup.y + 0.015 || this.vy > 0) {
        this.vy -= 14.5 * dt;
        this.y += this.vy * dt;
        if (this.y <= sup.y) {
          if (this.airborne && this.vy < -2.0) {
            landingJounce = Math.abs(this.vy);
            this.suspVy -= landingJounce * 0.42;
            this.pitch -= clamp(landingJounce * 0.012, 0.02, 0.09);
          }
          this.y = sup.y;
          this.vy = 0;
          this.airborne = false;
        } else {
          this.airborne = true;
        }
      } else {
        this.y = sup.y;
        this.vy = 0;
        this.airborne = false;
      }

      // Smooth chassis pitch/roll matching all 4 wheels on slopes/bumps
      if (!this.airborne) {
        const pitchRate = sup.onBump ? 18 : 15;
        this.slopePitch +=
          (sup.slopePitch - this.slopePitch) * Math.min(1, dt * pitchRate);
        this.terrainRoll +=
          (sup.terrainRoll - this.terrainRoll) * Math.min(1, dt * pitchRate);
      } else {
        // Slowly settle pitch in mid-air
        this.slopePitch += (0 - this.slopePitch) * Math.min(1, dt * 1.4);
        this.terrainRoll += (0 - this.terrainRoll) * Math.min(1, dt * 2.0);
      }

      // Spring-damper suspension bounce
      const springK = 52,
        dampC = 9.5;
      const bumpKick =
        onBump && Math.abs(this.v) > 2.4
          ? Math.min(2.8, Math.abs(this.v) * 0.25)
          : 0;
      if (bumpKick > 0 && Math.abs(this.suspVy) < 0.8) {
        this.suspVy += bumpKick;
      }
      this.suspVy += (-springK * this.suspY - dampC * this.suspVy) * dt;
      this.suspY = clamp(this.suspY + this.suspVy * dt, -0.09, 0.09);

      // Track safe spot when stable on solid surface
      if (!this.airborne && !sup.inWater && Math.abs(this.v) < 2.0) {
        const needsBridge =
          this.course.water ||
          (this.course.startY && this.y >= this.course.startY - 0.1);
        if (!needsBridge || this.y >= (this.course.startY || 0) - 0.2) {
          this.safe = { x: this.x, y: this.y, z: this.z, h: this.h };
        }
      }

      // Fall into water or unreachable pit beneath startY bridge
      const fellInWater = sup.inWater && this.y < -0.35;
      const fellInGap =
        !this.airborne &&
        this.course.startY > 0.5 &&
        !(this.course.elevators || []).some((e) => e.toY < 0.5) &&
        this.y < 0.2;
      if (fellInWater || fellInGap) {
        this.x = this.safe.x;
        this.y = this.safe.y;
        this.z = this.safe.z;
        this.h = this.safe.h;
        this.v = 0;
        this.vx = 0;
        this.vz = 0;
        this.vLat = 0;
        this.vy = 0;
        this.airborne = false;
        if (this.cooldown <= 0) {
          const nonFatal = this.isEndless || this.mode === "race";
          this.health = nonFatal ? Math.max(1, this.health - 1) : this.health - 1;
          this.cooldown = 1.2;
          this.onEvent("hit", { id: "water" });
          if (!nonFatal && this.health <= 0) {
            this.status = "lost";
            this.onEvent("finish", { win: false, stars: 0, reward: 15, mode: this.mode });
            return;
          }
        }
      }
    }

    // 6. Sprung body dynamic roll/pitch (cornering weight transfer + accel squat / brake dive)
    const omega = dt > 1e-4 ? wrapAngle(this.h - oldH) / dt : 0;
    const latAccel = this.v * omega;
    const longAccel = dt > 1e-4 ? clamp((this.v - oldV) / dt, -16, 16) : 0;
    this.roll +=
      (clamp(-latAccel * 0.011, -0.075, 0.075) - this.roll) *
      Math.min(1, dt * 8);
    this.pitch +=
      (clamp(longAccel * 0.0042, -0.065, 0.065) - this.pitch) *
      Math.min(1, dt * 6);

    // 7. Traffic AI, Buttons & Gates
    this.syncTraffic(dt);

    for (const g of this.gates) {
      if (g.timer && g.active) {
        g.remain -= dt;
        if (g.remain <= 0) {
          g.active = false;
          g.remain = 0;
          for (const b of this.buttons)
            if (b.target === g.id) b.pressed = false;
        }
      }
      g.open = approach(g.open, g.active ? 1 : 0, dt * 2.2);
    }

    for (const b of this.buttons) {
      const nearBtn =
        this.y < 1.0 &&
        Math.hypot(this.x - b.x, this.z - b.z) <=
          b.r + Math.min(car.width, car.length) * 0.25;
      if (nearBtn && !b.pressed) {
        if (b.hold) {
          if (Math.abs(this.v) < 1.35) b.holdTime += dt;
          if (b.holdTime >= b.hold) b.pressed = true;
        } else {
          b.pressed = true;
        }
        if (b.pressed) {
          const g = this.gates.find((gt) => gt.id === b.target);
          if (g) {
            g.active = true;
            if (b.timer) g.remain = b.timer;
          }
          this.onEvent("sfx", { kind: "gate" });
        }
      }
    }

    // 8. Special Zones & Collectibles (Wash, Charge, Photo, Barrels, Balloons)
    if (this.course.washZone && !this.washed) {
      const wz = this.course.washZone;
      if (
        Math.abs(this.x - wz.x) <= wz.w / 2 &&
        Math.abs(this.z - wz.z) <= wz.l / 2
      ) {
        this.washed = true;
        this.onEvent("sfx", { kind: "wash" });
      }
    }

    if (this.course.chargeZone && !this.chargeDone) {
      const cz = this.course.chargeZone;
      if (
        Math.hypot(this.x - cz.x, this.z - cz.z) <= cz.r &&
        Math.abs(this.v) < 0.8
      ) {
        this.chargeProgress = Math.min(
          1,
          this.chargeProgress + dt / (cz.hold || 1.6),
        );
        if (this.chargeProgress >= 1) {
          this.chargeDone = true;
          this.onEvent("sfx", { kind: "charge" });
        }
      }
    }

    for (const pz of this.photoZones) {
      if (pz.done) continue;
      if (
        Math.hypot(this.x - pz.x, this.z - pz.z) <= pz.r &&
        Math.abs(this.v) < 0.8
      ) {
        pz.progress = Math.min(1, pz.progress + dt / (pz.hold || 0.8));
        if (pz.progress >= 1) {
          pz.done = true;
          this.onEvent("sfx", { kind: "flash" });
        }
      }
    }

    for (const br of this.barrels) {
      if (br.collected) continue;
      if (
        Math.hypot(this.x - br.x, this.z - br.z) <=
        car.width * 0.55 + 0.85
      ) {
        br.collected = true;
        this.onEvent("sfx", { kind: "pop" });
      }
    }

    // Arcade collectible coins / rings
    for (const cp of this.coinPickups) {
      if (cp.collected) continue;
      if (Math.hypot(this.x - cp.x, this.z - cp.z) <= cp.r + car.width * 0.42) {
        cp.collected = true;
        this.onEvent("sfx", { kind: "pop" });
      }
    }

    // Arcade boost pads (instant velocity impulse along pad direction)
    for (const bp of this.boostPads) {
      if (bp.cooldown > 0) bp.cooldown = Math.max(0, bp.cooldown - dt);
      if (
        !this.airborne &&
        Math.abs(this.x - bp.x) <= (bp.w || 3.4) * 0.5 &&
        Math.abs(this.z - bp.z) <= (bp.l || 4.0) * 0.5
      ) {
        const dx = bp.dirX ?? 0;
        const dz = bp.dirZ ?? -1;
        const n = Math.hypot(dx, dz) || 1;
        const ux = dx / n,
          uz = dz / n;
        const curSpd = this.vx * ux + this.vz * uz;
        const targetBoost = bp.power || 13.5;
        if (curSpd < targetBoost) {
          const add = targetBoost - curSpd;
          this.vx += ux * add;
          this.vz += uz * add;
          this.v = this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h);
        }
        if (bp.cooldown <= 0) {
          bp.cooldown = 0.65;
          this.onEvent("sfx", { kind: "start" });
        }
      }
    }

    // Update oscillating/sliding sweeper arms
    for (const sw of this.sweepers) {
      const tPhase = (this.worldTime || 0) * (sw.speed || 1.6) + (sw.phase || 0);
      if (sw.slideX || sw.slideZ) {
        const s = Math.sin(tPhase);
        sw.cx = sw.x + (sw.slideX || 0) * s;
        sw.cz = sw.z + (sw.slideZ || 0) * s;
        sw.h = sw.ang || 0;
      } else if (sw.minAng !== undefined && sw.maxAng !== undefined) {
        const mid = (sw.minAng + sw.maxAng) * 0.5;
        const amp = (sw.maxAng - sw.minAng) * 0.5;
        sw.h = mid + Math.sin(tPhase) * amp;
        sw.cx = sw.x;
        sw.cz = sw.z;
      } else {
        sw.h = tPhase;
        sw.cx = sw.x;
        sw.cz = sw.z;
      }
    }

    if (this.balloons) {
      const bl = this.balloons;
      const box = this.course.box;
      const closedGateZ = this.gates
        .filter((gt) => !gt.active && gt.open < 0.72)
        .reduce((mx, gt) => Math.max(mx, gt.z1, gt.z2), -Infinity);
      const minReachableZ = Number.isFinite(closedGateZ)
        ? Math.max(box.minZ + 1.5, closedGateZ + 1.6)
        : box.minZ + 1.5;
      for (let i = bl.items.length - 1; i >= 0; i--) {
        const it = bl.items[i];
        it.x += (bl.windX + Math.sin(this.time * 1.9 + it.phase) * 0.25) * dt;
        it.z += (bl.windZ + Math.cos(this.time * 1.6 + it.phase) * 0.2) * dt;
        it.y = Math.max(1.05, it.y - it.vy * dt);
        if (Number.isFinite(closedGateZ) && it.z < minReachableZ) {
          it.z = minReachableZ;
        }
        if (
          it.x < box.minX + 1.5 ||
          it.x > box.maxX - 1.5 ||
          it.z < box.minZ + 1.5 ||
          it.z > box.maxZ - 1.5
        ) {
          bl.items.splice(i, 1);
          continue;
        }
        if (
          it.y < 3.45 &&
          Math.hypot(this.x - it.x, this.z - it.z) <= car.width * 0.68 + 1.05
        ) {
          bl.items.splice(i, 1);
          bl.collected++;
          this.onEvent("sfx", { kind: "pop" });
          if (bl.collected >= bl.target && bl.opensGate) {
            const g = this.gates.find((gt) => gt.id === bl.opensGate);
            if (g && !g.active) {
              g.active = true;
              this.onEvent("sfx", { kind: "gate" });
            }
          }
        }
      }
      this.fillBalloons(false);
    }

    // Sequential valet checkpoints
    const nextVp = this.valetPoints.find((v) => !v.done);
    if (
      nextVp &&
      Math.hypot(this.x - nextVp.x, this.z - nextVp.z) <= nextVp.r + 0.55 &&
      Math.abs(this.v) < 2.4 &&
      Math.abs(this.y - (nextVp.y || 0)) < 0.75
    ) {
      nextVp.done = true;
      this.onEvent("sfx", { kind: "pop" });
    }

    // Repair station restores vehicle health to 5/5
    if (this.repairZone && this.health < 5) {
      const rz = this.repairZone;
      const inRepair =
        rz.w && rz.l
          ? Math.abs(this.x - rz.x) <= rz.w * 0.5 &&
            Math.abs(this.z - rz.z) <= rz.l * 0.5
          : Math.hypot(this.x - rz.x, this.z - rz.z) <= (rz.r || 2.6);
      if (inRepair && Math.abs(this.v) < 1.25) {
        this.repairHold += dt;
        if (this.repairHold >= (rz.hold || 1.05)) {
          this.health = 5;
          this.repaired = true;
          this.repairHold = 0;
          this.onEvent("sfx", { kind: "charge" });
          this.onEvent("repaired", {});
        }
      } else {
        this.repairHold = 0;
      }
    }

    // Track cumulative drift distance for quests/achievements & free test track
    if (this.driftIntensity > 0.34 && !this.airborne) {
      this.driftDistance += Math.hypot(this.vx, this.vz) * dt;
    }

    // 9. Rigid-Body SAT MTV Collisions (Cones, Bounds, Obstacles, Closed Gates, Decks, Traffic)
    const now = new Set();
    let hit = null;
    let maxImpactSpeed = 0;
    let impactImpulseX = 0,
      impactImpulseZ = 0;
    const reach = Math.max(3.5, car.length * 0.55 + 0.6);

    const resolveStaticHit = (id, mtv, restitution = 0.2, tangDamp = 0.92) => {
      if (!mtv) return;
      now.add(id);
      this.x += mtv.nx * mtv.depth;
      this.z += mtv.nz * mtv.depth;
      const vn = this.vx * mtv.nx + this.vz * mtv.nz;
      if (vn < 0) {
        const imp = -(1 + restitution) * vn;
        this.vx += imp * mtv.nx;
        this.vz += imp * mtv.nz;
        // Tangential scrape friction
        const tx = -mtv.nz,
          tz = mtv.nx;
        const vt = this.vx * tx + this.vz * tz;
        this.vx = (this.vx - vt * tx) + vt * tangDamp * tx;
        this.vz = (this.vz - vt * tz) + vt * tangDamp * tz;
        impactImpulseX += imp * mtv.nx;
        impactImpulseZ += imp * mtv.nz;
        const spd = -vn;
        if (spd > maxImpactSpeed) {
          maxImpactSpeed = spd;
          hit = id;
        }
      } else if (hit === null) {
        hit = id;
      }
    };

    // Traffic cones
    for (const o of this.course.cones) {
      if (
        this.y > 0.7 ||
        Math.abs(this.x - o.x) > reach ||
        Math.abs(this.z - o.z) > reach
      )
        continue;
      const mtv = circleObbMTV(
        o.x,
        o.z,
        o.r,
        this.x,
        this.z,
        this.h,
        car.width * 0.94,
        car.length * 0.97,
      );
      if (mtv) {
        now.add(o.id);
        if (mtv.depth < 0.32) {
          resolveStaticHit(o.id, mtv, 0.16, 0.94);
        } else {
          // Deep overlap (e.g. spawn/reset straddling cone): gentle damping without sideways teleport
          const spd = Math.hypot(this.vx, this.vz);
          this.vx *= 0.65;
          this.vz *= 0.65;
          if (spd > maxImpactSpeed) {
            maxImpactSpeed = spd;
            hit = o.id;
          }
        }
      }
    }

    // Perimeter walls
    const corners = this.corners();
    const b = this.course.box;
    let minCx = Infinity,
      maxCx = -Infinity,
      minCz = Infinity,
      maxCz = -Infinity;
    for (const p of corners) {
      if (p.x < minCx) minCx = p.x;
      if (p.x > maxCx) maxCx = p.x;
      if (p.z < minCz) minCz = p.z;
      if (p.z > maxCz) maxCz = p.z;
    }
    if (minCx < b.minX)
      resolveStaticHit("wall", { nx: 1, nz: 0, depth: b.minX - minCx }, 0.22);
    if (maxCx > b.maxX)
      resolveStaticHit("wall", { nx: -1, nz: 0, depth: maxCx - b.maxX }, 0.22);
    if (minCz < b.minZ)
      resolveStaticHit("wall", { nx: 0, nz: 1, depth: b.minZ - minCz }, 0.22);
    if (maxCz > b.maxZ)
      resolveStaticHit("wall", { nx: 0, nz: -1, depth: maxCz - b.maxZ }, 0.22);
    if (this.course.race?.compiled) {
      const rCur = this.course.race.compiled.queryXZ(this.x, this.z, this.splineIdx);
      this.splineIdx = rCur.idx;
      const maxLat = (this.course.race.barrierR || 11.4) - car.width * 0.52;
      if (Math.abs(rCur.lat) > maxLat) {
        const sign = Math.sign(rCur.lat);
        resolveStaticHit(
          "barrier",
          {
            nx: -Math.cos(rCur.h) * sign,
            nz: Math.sin(rCur.h) * sign,
            depth: Math.abs(rCur.lat) - maxLat,
          },
          0.24,
          0.92,
        );
      }
    }

    // Static obstacles
    for (let idx = 0; idx < (this.course.obstacles || []).length; idx++) {
      const ob = this.course.obstacles[idx];
      if (this.y > (ob.h || 1.5)) continue;
      if (ob.round) {
        const mtv = circleObbMTV(
          ob.x,
          ob.z,
          ob.w / 2,
          this.x,
          this.z,
          this.h,
          car.width * 0.96,
          car.length * 0.98,
        );
        if (mtv) resolveStaticHit(`obs_${idx}`, mtv, 0.22);
      } else {
        const mtv = obbMTV(
          this.x,
          this.z,
          this.h,
          car.width * 0.96,
          car.length * 0.96,
          ob.x,
          ob.z,
          0,
          ob.w,
          ob.l,
        );
        if (mtv) resolveStaticHit(`obs_${idx}`, mtv, 0.22);
      }
    }

    // Closed gates
    for (const g of this.gates) {
      if (g.open >= 0.72 || this.y > 2.2) continue;
      const gx = (g.x1 + g.x2) / 2,
        gz = (g.z1 + g.z2) / 2;
      const glen = Math.hypot(g.x2 - g.x1, g.z2 - g.z1);
      const gh = Math.atan2(g.x2 - g.x1, g.z2 - g.z1);
      const mtv = obbMTV(
        this.x,
        this.z,
        this.h,
        car.width * 0.96,
        car.length * 0.96,
        gx,
        gz,
        gh,
        0.34,
        glen,
      );
      if (mtv) resolveStaticHit(`gate_${g.id}`, mtv, 0.24);
    }

    // Elevated deck corner pillars, true vertical overhead slab clearance & upper guardrails
    const curSurf = this.groundAt(this.x, this.z, this.y);
    const carTopY = this.y + vehicleRoofHeight(car) + (this.cargo ? 0.32 : 0);
    for (let idx = 0; idx < (this.course.decks || []).length; idx++) {
      const dk = this.course.decks[idx];
      if (this.y < dk.y - 0.35) {
        let pi = 0;
        for (const sx of [dk.minX + 0.4, dk.maxX - 0.4]) {
          for (const sz of [dk.minZ + 0.4, dk.maxZ - 0.4]) {
            const pMtv = circleObbMTV(
              sx,
              sz,
              0.22,
              this.x,
              this.z,
              this.h,
              car.width * 0.94,
              car.length * 0.96,
            );
            if (pMtv) resolveStaticHit(`pillar_${idx}_${pi}`, pMtv, 0.22);
            pi++;
          }
        }
        if (!curSurf.onRamp && this.y < dk.y - 0.55 && carTopY > dk.y - 0.26) {
          const dw = dk.maxX - dk.minX,
            dl = dk.maxZ - dk.minZ,
            dcx = (dk.minX + dk.maxX) / 2,
            dcz = (dk.minZ + dk.maxZ) / 2;
          const mtv = obbMTV(
            this.x,
            this.z,
            this.h,
            car.width * 0.95,
            car.length * 0.95,
            dcx,
            dcz,
            0,
            dw,
            dl,
          );
          if (mtv) resolveStaticHit(`deck_slab_${idx}`, mtv, 0.2);
        }
      }

      if (!dk.rails || Math.abs(this.y - dk.y) > 0.65) continue;
      if (
        this.x < dk.minX - 0.5 ||
        this.x > dk.maxX + 0.5 ||
        this.z < dk.minZ - 0.5 ||
        this.z > dk.maxZ + 0.5
      )
        continue;
      const es = dk.entranceSide || "south";
      const curCorners = this.corners();
      let minPx = Infinity,
        maxPx = -Infinity,
        minPz = Infinity,
        maxPz = -Infinity;
      for (const p of curCorners) {
        if (p.x < minPx) minPx = p.x;
        if (p.x > maxPx) maxPx = p.x;
        if (p.z < minPz) minPz = p.z;
        if (p.z > maxPz) maxPz = p.z;
      }
      if (es !== "west" && minPx < dk.minX + 0.14)
        resolveStaticHit(
          `rail_${idx}`,
          { nx: 1, nz: 0, depth: dk.minX + 0.14 - minPx },
          0.2,
        );
      if (es !== "east" && maxPx > dk.maxX - 0.14)
        resolveStaticHit(
          `rail_${idx}`,
          { nx: -1, nz: 0, depth: maxPx - (dk.maxX - 0.14) },
          0.2,
        );
      if (es !== "north" && es !== "bothZ" && minPz < dk.minZ + 0.14)
        resolveStaticHit(
          `rail_${idx}`,
          { nx: 0, nz: 1, depth: dk.minZ + 0.14 - minPz },
          0.2,
        );
      if (es !== "south" && es !== "bothZ" && maxPz > dk.maxZ - 0.14)
        resolveStaticHit(
          `rail_${idx}`,
          { nx: 0, nz: -1, depth: maxPz - (dk.maxZ - 0.14) },
          0.2,
        );
    }

    // Static parked cars (Dr. Parking slots) & dynamic sweeper barriers
    if (this.y < 1.2) {
      for (let idx = 0; idx < this.parkedCars.length; idx++) {
        const pc = this.parkedCars[idx];
        if (Math.hypot(pc.x - this.x, pc.z - this.z) > reach + pc.length) continue;
        const mtv = obbMTV(
          this.x,
          this.z,
          this.h,
          car.width * 0.95,
          car.length * 0.95,
          pc.x,
          pc.z,
          pc.h,
          pc.width * 0.94,
          pc.length * 0.94,
        );
        if (mtv) resolveStaticHit(`pcar_${idx}`, mtv, 0.16, 0.88);
      }
      for (let idx = 0; idx < this.sweepers.length; idx++) {
        const sw = this.sweepers[idx];
        if (Math.hypot(sw.cx - this.x, sw.cz - this.z) > reach + sw.len) continue;
        const mtv = obbMTV(
          this.x,
          this.z,
          this.h,
          car.width * 0.95,
          car.length * 0.95,
          sw.cx,
          sw.cz,
          sw.h,
          sw.width,
          sw.len,
        );
        if (mtv) {
          resolveStaticHit(`sw_${idx}`, mtv, 0.35, 0.85);
          const swImpact = Math.abs(sw.speed || 1.5) * 1.4;
          if (swImpact > maxImpactSpeed) {
            maxImpactSpeed = swImpact;
            hit = `sw_${idx}`;
          }
        }
      }
    }

    // Moving traffic vehicles: real car-to-car impulse collision + 3-second stop & retry
    if (this.y < 1.2 || this.course.race?.compiled) {
      for (const t of this.traffic) {
        if (Math.abs(this.y - (t.y || 0)) > 1.8) continue;
        if (Math.hypot(this.x - t.x, this.z - t.z) > 6.8) continue;
        const mtv = obbMTV(
          this.x,
          this.z,
          this.h,
          car.width * 0.95,
          car.length * 0.95,
          t.x,
          t.z,
          t.h,
          t.width * 0.94,
          t.length * 0.94,
        );
        if (!mtv) continue;

        const id = `tr_${t.id}`;
        now.add(id);

        const tvx = t.vx ?? Math.sin(t.h) * t.v,
          tvz = t.vz ?? Math.cos(t.h) * t.v;
        const relVn = (this.vx - tvx) * mtv.nx + (this.vz - tvz) * mtv.nz;
        const impactMag = Math.max(
          Math.abs(relVn),
          Math.abs(t.v),
          Math.abs(this.v),
        );

        // Separate cars cleanly so neither ever clips through the other
        this.x = clamp(
          this.x + mtv.nx * (mtv.depth + 0.03),
          b.minX + car.width * 0.48,
          b.maxX - car.width * 0.48,
        );
        this.z = clamp(
          this.z + mtv.nz * (mtv.depth + 0.03),
          b.minZ + car.width * 0.48,
          b.maxZ - car.width * 0.48,
        );

        // Mass-weighted rigid-body impulse on player
        const massShare = clamp((t.mass * 1.15) / (this.mass + t.mass), 0.25, 0.9);
        if (relVn < 0) {
          const j = -(1 + 0.32) * relVn * massShare;
          this.vx += j * mtv.nx;
          this.vz += j * mtv.nz;
          impactImpulseX += j * mtv.nx;
          impactImpulseZ += j * mtv.nz;
        } else {
          this.vx += mtv.nx * 0.4;
          this.vz += mtv.nz * 0.4;
        }

        // Physical wheel-to-wheel rub for racing AI vs stop-and-wait for street traffic
        if (t.isRacer && this.course.race?.compiled) {
          const tShare = clamp((this.mass * 1.05) / (this.mass + t.mass), 0.25, 0.85);
          t.x -= mtv.nx * mtv.depth * 0.45;
          t.z -= mtv.nz * mtv.depth * 0.45;
          if (relVn < 0) {
            const jT = -(1 + 0.34) * relVn * tShare;
            t.vx = tvx - jT * mtv.nx;
            t.vz = tvz - jT * mtv.nz;
            t.v = t.vx * Math.sin(t.h) + t.vz * Math.cos(t.h);
          }
          t.blockedTimer = 0.06;
          t.pitch = 0.03;
        } else {
          t.v = 0;
          t.blockedTimer = t.isRacer ? 0.5 : 3.0;
          t.pitch = 0.04;
        }

        if (impactMag > maxImpactSpeed) {
          maxImpactSpeed = impactMag;
          hit = id;
        }
      }
    }

    // Articulated trailer hitch kinematics + trailer OBB collision resolution
    if (this.trailer) {
      const tr = this.trailer;
      const hx = this.x - Math.sin(this.h) * tr.carHitchOff;
      const hz = this.z - Math.cos(this.h) * tr.carHitchOff;
      const dLong = this.v * dt;
      const dth = (dLong * Math.sin(this.h - tr.h)) / tr.wheelbase;
      tr.h = wrapAngle(tr.h + dth);
      let angleDiff = wrapAngle(this.h - tr.h);
      if (Math.abs(angleDiff) > 1.38) {
        tr.jackknife = true;
        angleDiff = Math.sign(angleDiff) * 1.38;
        tr.h = wrapAngle(this.h - angleDiff);
        this.vx *= 0.85;
        this.vz *= 0.85;
      } else {
        tr.jackknife = false;
      }
      tr.jackknifeAngle = Math.abs(angleDiff);
      tr.x = hx - Math.sin(tr.h) * tr.hitchArm;
      tr.z = hz - Math.cos(tr.h) * tr.hitchArm;
      tr.y = this.groundAt(tr.x, tr.z, this.y + 0.45).y;
      tr.v = this.v;
      tr.rot += (this.v * dt) / 0.34;

      const pushCarFromTrailer = (id, mtv) => {
        if (!mtv) return;
        now.add(id);
        this.x += mtv.nx * mtv.depth;
        this.z += mtv.nz * mtv.depth;
        tr.x += mtv.nx * mtv.depth;
        tr.z += mtv.nz * mtv.depth;
        const vn = this.vx * mtv.nx + this.vz * mtv.nz;
        if (vn < 0) {
          this.vx -= 1.15 * vn * mtv.nx;
          this.vz -= 1.15 * vn * mtv.nz;
          if (-vn > maxImpactSpeed) {
            maxImpactSpeed = -vn;
            hit = id;
          }
        }
      };

      // Trailer vs perimeter walls
      const tCorners = this.corners(tr.x, tr.z, tr.h, tr.width * 0.96, tr.length * 0.96);
      let tMinX = Infinity,
        tMaxX = -Infinity,
        tMinZ = Infinity,
        tMaxZ = -Infinity;
      for (const p of tCorners) {
        if (p.x < tMinX) tMinX = p.x;
        if (p.x > tMaxX) tMaxX = p.x;
        if (p.z < tMinZ) tMinZ = p.z;
        if (p.z > tMaxZ) tMaxZ = p.z;
      }
      if (tMinX < b.minX)
        pushCarFromTrailer("tr_wall", { nx: 1, nz: 0, depth: b.minX - tMinX });
      if (tMaxX > b.maxX)
        pushCarFromTrailer("tr_wall", { nx: -1, nz: 0, depth: tMaxX - b.maxX });
      if (tMinZ < b.minZ)
        pushCarFromTrailer("tr_wall", { nx: 0, nz: 1, depth: b.minZ - tMinZ });
      if (tMaxZ > b.maxZ)
        pushCarFromTrailer("tr_wall", { nx: 0, nz: -1, depth: tMaxZ - b.maxZ });

      // Trailer vs cones & obstacles & closed gates
      for (const o of this.course.cones) {
        if (Math.hypot(o.x - tr.x, o.z - tr.z) > tr.length) continue;
        const mtv = circleObbMTV(o.x, o.z, o.r, tr.x, tr.z, tr.h, tr.width * 0.94, tr.length * 0.95);
        if (mtv && mtv.depth < 0.35) pushCarFromTrailer(`tr_cone_${o.id}`, mtv);
      }
      for (let idx = 0; idx < (this.course.obstacles || []).length; idx++) {
        const ob = this.course.obstacles[idx];
        const mtv = ob.round
          ? circleObbMTV(ob.x, ob.z, ob.w * 0.5, tr.x, tr.z, tr.h, tr.width * 0.95, tr.length * 0.95)
          : obbMTV(tr.x, tr.z, tr.h, tr.width * 0.95, tr.length * 0.95, ob.x, ob.z, 0, ob.w, ob.l);
        if (mtv) pushCarFromTrailer(`tr_obs_${idx}`, mtv);
      }
      for (const g of this.gates) {
        if (g.open >= 0.72) continue;
        const gx = (g.x1 + g.x2) * 0.5,
          gz = (g.z1 + g.z2) * 0.5;
        const glen = Math.hypot(g.x2 - g.x1, g.z2 - g.z1);
        const gh = Math.atan2(g.x2 - g.x1, g.z2 - g.z1);
        const mtv = obbMTV(tr.x, tr.z, tr.h, tr.width * 0.95, tr.length * 0.95, gx, gz, gh, 0.34, glen);
        if (mtv) pushCarFromTrailer(`tr_gate_${g.id}`, mtv);
      }
      for (let idx = 0; idx < this.parkedCars.length; idx++) {
        const pc = this.parkedCars[idx];
        const mtv = obbMTV(tr.x, tr.z, tr.h, tr.width * 0.95, tr.length * 0.95, pc.x, pc.z, pc.h, pc.width * 0.94, pc.length * 0.94);
        if (mtv) pushCarFromTrailer(`tr_pcar_${idx}`, mtv);
      }
    }

    // Recompute signed longitudinal velocity from updated world velocity
    const fxPost = Math.sin(this.h),
      fzPost = Math.cos(this.h);
    const rxPost = Math.cos(this.h),
      rzPost = -Math.sin(this.h);
    this.v = this.vx * fxPost + this.vz * fzPost;
    this.vLat = this.vx * rxPost + this.vz * rzPost;

    const impactDmgThreshold = this.mode === "park" ? 0.35 : 2.8;
    if (hit !== null && !this.contacts.has(hit) && this.cooldown <= 0 && maxImpactSpeed > impactDmgThreshold) {
      const nonFatal = this.isEndless || this.mode === "race";
      this.health = nonFatal ? Math.max(1, this.health - 1) : this.health - 1;
      this.cooldown = 1.25;
      this.hits.set(hit, this.time);
      this.onEvent("hit", {
        id: hit,
        speed: maxImpactSpeed,
        ...this.contactPoint(impactImpulseX, impactImpulseZ),
      });
      if (!nonFatal && this.health <= 0) {
        this.status = "lost";
        this.onEvent("finish", {
          win: false,
          stars: 0,
          reward: 15,
          mode: this.mode,
          reason: this.oneHit ? "oneHit" : "health",
        });
        return;
      }
    }
    this.contacts = now;

    // VIP Smooth comfort meter (Dr. Driving coffee/VIP ride check)
    if (this.vipSmooth && this.moved) {
      let drop = 0;
      if (Math.abs(this.vLat) > 1.75) drop += (Math.abs(this.vLat) - 1.75) * 14 * dt;
      if (Math.abs(longAccel) > 6.8) drop += (Math.abs(longAccel) - 6.8) * 3.5 * dt;
      if (bumpImpact && Math.abs(this.v) > 3.6) drop += 18;
      if (hit !== null && maxImpactSpeed > 1.2) drop += 28;
      if (drop > 0) {
        this.vipComfort = Math.max(0, this.vipComfort - drop);
        if (this.vipComfort <= 0) {
          this.status = "lost";
          this.onEvent("finish", {
            win: false,
            stars: 0,
            reward: 15,
            mode: this.mode,
            reason: "vip",
          });
          return;
        }
      }
    }

    // Check fuel stall outside goal
    if (
      this.fuelMax !== null &&
      this.fuel <= 0 &&
      Math.abs(this.v) < 0.18 &&
      Math.hypot(this.x - this.course.goal.x, this.z - this.course.goal.z) > 3.2
    ) {
      this.status = "lost";
      this.onEvent("finish", {
        win: false,
        stars: 0,
        reward: 15,
        mode: this.mode,
        reason: "fuel",
      });
      return;
    }

    // 10. Real 3D Roof Watermelon Cargo Physics
    if (this.cargo) {
      const cg = this.cargo;
      if (!cg.loaded && cg.pickup) {
        if (
          Math.hypot(this.x - cg.pickup.x, this.z - cg.pickup.z) <= cg.pickup.r
        ) {
          cg.loaded = true;
          cg.kept = cg.count;
          for (const it of cg.items) {
            it.active = true;
            it.spilled = false;
            it.lx = it.ox;
            it.ly = 0.16;
            it.lz = it.oz;
            it.lvx = 0;
            it.lvy = 0;
            it.lvz = 0;
          }
          this.onEvent("sfx", { kind: "pop" });
        }
      }

      if (cg.loaded) {
        const cosH = Math.cos(this.h),
          sinH = Math.sin(this.h);
        const axWorld = dt > 1e-4 ? (this.vx - oldVx) / dt : 0;
        const azWorld = dt > 1e-4 ? (this.vz - oldVz) / dt : 0;
        // Inertial pseudo-acceleration in car local frame: -a_car
        const aLocalX = -(axWorld * cosH - azWorld * sinH);
        const aLocalZ = -(axWorld * sinH + azWorld * cosH);
        const totalPitch = this.slopePitch + this.pitch;
        const totalRoll = this.terrainRoll + this.roll;
        // Gravity projected onto tilted roof basket
        const gravLocalX = -12.0 * Math.sin(totalRoll);
        const gravLocalZ = 12.0 * Math.sin(totalPitch);

        const bumpKick =
          bumpImpact && Math.abs(this.v) > 4.2
            ? Math.min(2.65, (Math.abs(this.v) - 3.6) * 0.42)
            : 0;
        const crashKick =
          hit !== null && maxImpactSpeed > 2.0 ? maxImpactSpeed * 0.58 : 0;
        const jounceKick = landingJounce > 2.4 ? landingJounce * 0.42 : 0;
        const vertKick = Math.max(bumpKick, crashKick, jounceKick);

        const halfW = cg.bw * 0.5 - cg.melonR * 0.9;
        const halfL = cg.bl * 0.5 - cg.melonR * 0.9;
        const floorY = 0.16;

        // First pass: integrate forces inside basket
        for (let i = 0; i < cg.items.length; i++) {
          const it = cg.items[i];
          if (!it.active) continue;

          // Subtle threshold so gentle parking stays completely calm while sharp maneuvers slide watermelons
          const forceX = aLocalX * 0.3 + gravLocalX * 0.4;
          const forceZ = aLocalZ * 0.3 + gravLocalZ * 0.4;
          it.lvx += forceX * dt;
          it.lvz += forceZ * dt;

          if (vertKick > 0 && it.ly <= floorY + 0.04) {
            const jitter = (((i * 37) % 7) - 3) * 0.12;
            it.lvy += vertKick * (0.55 + ((i * 19) % 7) * 0.085);
            it.lvx += jitter * vertKick * 0.45;
            it.lvz += (i % 2 === 0 ? 1 : -1) * vertKick * 0.2;
          }

          it.lvy -= 14.2 * dt;
          it.lx += it.lvx * dt;
          it.ly += it.lvy * dt;
          it.lz += it.lvz * dt;
          it.rx += it.lvz * dt * 6.5;
          it.rz -= it.lvx * dt * 6.5;

          // Tray floor bounce + rolling friction
          if (it.ly <= floorY) {
            it.ly = floorY;
            if (it.lvy < -0.9) it.lvy = -it.lvy * 0.35;
            else it.lvy = 0;
            const rollDamp = Math.exp(-3.8 * dt);
            it.lvx *= rollDamp;
            it.lvz *= rollDamp;
          }
        }

        // Sphere-sphere repulsion between active watermelons in the basket
        const minSep = cg.melonR * 1.95;
        for (let i = 0; i < cg.items.length; i++) {
          const a = cg.items[i];
          if (!a.active) continue;
          for (let j = i + 1; j < cg.items.length; j++) {
            const bItem = cg.items[j];
            if (!bItem.active) continue;
            const dx = bItem.lx - a.lx,
              dz = bItem.lz - a.lz;
            const d2 = dx * dx + dz * dz;
            if (d2 > 1e-6 && d2 < minSep * minSep) {
              const d = Math.sqrt(d2);
              const push = (minSep - d) * 0.5;
              const nx = dx / d,
                nz = dz / d;
              a.lx -= nx * push;
              a.lz -= nz * push;
              bItem.lx += nx * push;
              bItem.lz += nz * push;
              const rel = (a.lvx - bItem.lvx) * nx + (a.lvz - bItem.lvz) * nz;
              if (rel > 0) {
                a.lvx -= rel * 0.45 * nx;
                a.lvz -= rel * 0.45 * nz;
                bItem.lvx += rel * 0.45 * nx;
                bItem.lvz += rel * 0.45 * nz;
              }
            }
          }
        }

        // Basket rail containment vs rim hop-over spill
        for (const it of cg.items) {
          if (!it.active) continue;
          const overX = Math.abs(it.lx) - halfW;
          const overZ = Math.abs(it.lz) - halfL;
          if (overX > 0 || overZ > 0) {
            const edgeSpeed =
              (overX > 0 ? Math.abs(it.lvx) : 0) +
              (overZ > 0 ? Math.abs(it.lvz) : 0);
            // Fast slam against the rail kicks watermelon upward slightly toward the rim
            if (edgeSpeed > 2.65 && it.ly <= floorY + 0.08) {
              it.lvy = Math.max(it.lvy, (edgeSpeed - 2.2) * 0.9);
            }
            // If lifted to/above the rail top while pushing over the side, spill out into the world
            if (it.ly >= cg.railH + 0.02 || edgeSpeed > 4.6) {
              it.active = false;
              it.spilled = true;
              const worldZOff = it.lz + cg.basketZ;
              it.wx = this.x + it.lx * cosH + worldZOff * sinH;
              it.wy = this.y + 1.85;
              it.wz = this.z - it.lx * sinH + worldZOff * cosH;
              const throwSideX = overX > 0 ? Math.sign(it.lx) * 1.4 : 0;
              const throwSideZ = overZ > 0 ? Math.sign(it.lz) * 1.4 : 0;
              const lvwx =
                (it.lvx + throwSideX) * cosH + (it.lvz + throwSideZ) * sinH;
              const lvwz =
                -(it.lvx + throwSideX) * sinH + (it.lvz + throwSideZ) * cosH;
              it.vx = this.vx * 0.55 + lvwx;
              it.vy = Math.max(1.8, it.lvy + 1.5);
              it.vz = this.vz * 0.55 + lvwz;
              cg.kept--;
              this.onEvent("sfx", { kind: "spill" });
            } else {
              // Contained cleanly inside basket rails
              if (overX > 0) {
                it.lx = Math.sign(it.lx) * halfW;
                it.lvx = -it.lvx * 0.35;
              }
              if (overZ > 0) {
                it.lz = Math.sign(it.lz) * halfL;
                it.lvz = -it.lvz * 0.35;
              }
            }
          }
        }
      }

      // World 3D physics for spilled watermelons (gravity, terrain/ramp bounce, wall bounce)
      const boxBounds = this.course.box;
      for (const it of cg.items) {
        if (!it.spilled) continue;
        it.vy -= 14.5 * dt;
        it.wx += it.vx * dt;
        it.wy += it.vy * dt;
        it.wz += it.vz * dt;
        it.rx += it.vz * dt * 5;
        it.rz -= it.vx * dt * 5;
        const surf = this.groundAt(it.wx, it.wz, it.wy + 0.3);
        const minY = surf.inWater ? -0.8 : surf.y + cg.melonR;
        if (it.wy <= minY) {
          it.wy = minY;
          it.vy = Math.abs(it.vy) > 1.1 ? -it.vy * 0.42 : 0;
          const groundFriction = Math.exp(-2.8 * dt);
          it.vx *= groundFriction;
          it.vz *= groundFriction;
        }
        if (it.wx < boxBounds.minX + 0.2) {
          it.wx = boxBounds.minX + 0.2;
          it.vx = Math.abs(it.vx) * 0.45;
        } else if (it.wx > boxBounds.maxX - 0.2) {
          it.wx = boxBounds.maxX - 0.2;
          it.vx = -Math.abs(it.vx) * 0.45;
        }
        if (it.wz < boxBounds.minZ + 0.2) {
          it.wz = boxBounds.minZ + 0.2;
          it.vz = Math.abs(it.vz) * 0.45;
        } else if (it.wz > boxBounds.maxZ - 0.2) {
          it.wz = boxBounds.maxZ - 0.2;
          it.vz = -Math.abs(it.vz) * 0.45;
        }
      }

      if (cg.loaded && cg.kept < cg.minKeep) {
        this.status = "lost";
        this.onEvent("finish", {
          win: false,
          stars: 0,
          reward: 15,
          reason: "cargo",
        });
        return;
      }
    }

    // Compute world wheel positions + per-wheel skid & tire smoke intensity for 3D tracks & smoke
    {
      const hw = car.width * 0.43;
      const wbHalf = car.wheelbase * 0.5;
      const wheelCoords = [
        [hw, wbHalf],
        [-hw, wbHalf],
        [hw, -wbHalf],
        [-hw, -wbHalf],
      ];
      const d = this.driftIntensity || 0;
      const spd = Math.hypot(this.vx, this.vz);
      const activeGround = !this.airborne && !lockedByElevator && spd > 0.75;
      for (let i = 0; i < 4; i++) {
        const isRear = i >= 2;
        const wp = this.worldPoint(wheelCoords[i][0], wheelCoords[i][1]);
        const skid = activeGround
          ? clamp(
              (this.wheelsLocked ? 0.78 : 0) +
                (isRear ? d * 1.1 : d * 0.48) +
                (isRear ? this.wheelSpin * 0.85 : 0),
              0,
              1,
            )
          : 0;
        const smoke = activeGround
          ? clamp(
              (this.wheelsLocked ? 0.6 : 0) +
                (isRear ? Math.max(0, d - 0.18) * 1.25 : Math.max(0, d - 0.45) * 0.65) +
                (isRear ? this.wheelSpin * 0.95 : 0),
              0,
              1,
            )
          : 0;
        const tY =
          !this.airborne && !lockedByElevator
            ? this.groundAt(wp.x, wp.z, this.y + 0.5).y
            : this.y;
        this.wheelPhysics[i].x = wp.x;
        this.wheelPhysics[i].y = tY;
        this.wheelPhysics[i].z = wp.z;
        this.wheelPhysics[i].skid = skid;
        this.wheelPhysics[i].smoke = smoke;
        this.wheelPhysics[i].locked = Boolean(this.wheelsLocked);
      }
    }

    // Update directional parking sensors & emit periodic proximity pulses
    this.sensorData = this.computeSensors();
    if (this.sensorData && this.sensorData.minDist !== null) {
      if (this.sensorData.minDist < this.minSensorDist) {
        this.minSensorDist = this.sensorData.minDist;
      }
    }
    if (this.sensorData && this.sensorData.level >= 1) {
      this._sensorBeepTimer -= dt;
      if (this._sensorBeepTimer <= 0) {
        const lvl = this.sensorData.level;
        this._sensorBeepTimer = lvl === 3 ? 0.17 : lvl === 2 ? 0.34 : 0.62;
        if (Math.abs(this.v) > 0.05 || this.moved) {
          this.onEvent("sensor", {
            level: lvl,
            minDist: this.sensorData.minDist,
          });
        }
      }
    } else {
      this._sensorBeepTimer = 0;
    }

    // Record compressed ghost pose samples (~6 Hz)
    if (this.moved && this.ghostSamples.length < 1500) {
      this._ghostTimer += dt;
      if (this._ghostTimer >= 0.16) {
        this._ghostTimer = 0;
        this.ghostSamples.push([
          Math.round(this.time * 100) / 100,
          Math.round(this.x * 100) / 100,
          Math.round(this.y * 100) / 100,
          Math.round(this.z * 100) / 100,
          Math.round(this.h * 1000) / 1000,
        ]);
      }
    }

    // Store post-step scalars so external edits between steps are detected cleanly
    this._lastStepV = this.v;
    this._lastStepH = this.h;

    // 11. Hub Mode Progression (Race, Drag, Stunt, Taxi/Cargo)
    if (this.race) {
      const r = this.race;
      const cp = r.checkpoints[r.cpIndex];
      const cpDist = Math.hypot(this.x - cp.x, this.z - cp.z);
      if (cpDist <= cp.r) {
        this.onEvent("sfx", { kind: cp.isFinish ? "gate" : "pop" });
        if (cp.isFinish) {
          if (r.lap >= r.totalLaps) {
            this.status = "won";
            const stars = r.rank === 1 ? 3 : r.rank === 2 ? 2 : 1;
            const reward = 140 + (5 - r.rank) * 75;
            this.onEvent("finish", {
              win: true,
              stars,
              reward,
              mode: "race",
              rank: r.rank,
              totalRacers: r.totalRacers,
            });
            return;
          }
          r.lap++;
          r.cpIndex = 0;
        } else {
          r.cpIndex++;
        }
      }
      const nextCp = r.checkpoints[r.cpIndex];
      const segSpan = r.loopLength / Math.max(1, r.checkpoints.length);
      let playerProg;
      if (this.course.race?.compiled) {
        const curS = this.course.race.compiled.queryXZ(this.x, this.z, this.splineIdx);
        this.splineIdx = curS.idx;
        let lapFracS = curS.s;
        if (r.lap === 1 && r.cpIndex === 0 && curS.s > r.loopLength * 0.72) {
          lapFracS = curS.s - r.loopLength;
        } else if (
          r.cpIndex >= r.checkpoints.length - 1 &&
          curS.s < r.loopLength * 0.15
        ) {
          lapFracS = r.loopLength + curS.s;
        }
        playerProg = (r.lap - 1) * r.loopLength + lapFracS;
        this.raceProg = playerProg;
      } else {
        const dNext = Math.hypot(this.x - nextCp.x, this.z - nextCp.z);
        playerProg =
          (r.lap - 1) * r.loopLength +
          r.cpIndex * segSpan +
          (1 - clamp(dNext / Math.max(10, segSpan), 0, 1)) * segSpan * 0.92;
        this.raceProg = playerProg;
      }
      let ahead = 0;
      for (const t of this.traffic) {
        if (t.isRacer && (t.lapDist ?? 0) > playerProg) ahead++;
      }
      r.rank = 1 + ahead;
      return;
    }

    if (this.drag) {
      const dg = this.drag;
      if (this.countdown <= 0) dg.runTime += dt;
      const rival = this.traffic.find((t) => t.isRacer);
      if (rival && rival.z <= dg.finishZ && !dg.finishedByRival) {
        dg.finishedByRival = true;
        dg.rivalTime = dg.runTime;
      }
      if (this.z <= dg.finishZ) {
        const wonDrag = !dg.finishedByRival;
        this.status = wonDrag ? "won" : "lost";
        this.onEvent("finish", {
          win: wonDrag,
          stars: wonDrag ? 3 : 1,
          reward: wonDrag ? 240 : 95,
          mode: "drag",
          dragTime: dg.runTime,
          maxSpeedKmh: Math.round(this.maxSpeedKmh),
        });
      }
      return;
    }

    if (this.stunt) {
      const st = this.stunt;
      if (this.airborne) {
        st.airTime += dt;
        st.curJumpAir += dt;
        st.score += 140 * dt;
      } else if (st.curJumpAir > 0.35) {
        st.bestJumpAir = Math.max(st.bestJumpAir, st.curJumpAir);
        st.score += Math.round(st.curJumpAir * 180);
        st.curJumpAir = 0;
      } else {
        st.curJumpAir = 0;
      }
      if (this.driftIntensity > 0.34 && !this.airborne) {
        st.score += Math.hypot(this.vx, this.vz) * 42 * dt;
      }
      for (const ring of st.rings) {
        if (ring.cooldown > 0) ring.cooldown = Math.max(0, ring.cooldown - dt);
        else if (
          Math.hypot(this.x - ring.x, this.z - ring.z) <= ring.r + 0.9 &&
          Math.abs(this.y + 0.7 - ring.y) <= ring.r + 1.4
        ) {
          ring.cooldown = 7.0;
          st.score += ring.pts;
          st.ringsCleared++;
          this.onEvent("sfx", { kind: "pop" });
        }
      }
      return;
    }

    if (this.delivery) {
      const dl = this.delivery;
      const job = dl.jobs[dl.jobIndex];
      if (!job) return;
      const tgt = dl.phase === "pickup" ? job.pickup : job.dropoff;
      const nearTgt =
        Math.hypot(this.x - tgt.x, this.z - tgt.z) <= tgt.r &&
        Math.abs(this.v) < 3.4;
      if (nearTgt) {
        dl.hold += dt;
        if (dl.hold >= 0.32) {
          dl.hold = 0;
          if (dl.phase === "pickup") {
            dl.phase = "dropoff";
            this.onEvent("sfx", { kind: "pop" });
            this.onEvent("deliveryUpdate", { phase: "dropoff", job });
          } else {
            dl.earnings += job.fare;
            dl.jobIndex++;
            this.onEvent("sfx", { kind: "charge" });
            if (dl.jobIndex >= dl.jobs.length) {
              this.status = "won";
              const stars = this.health === 5 ? 3 : this.health >= 3 ? 2 : 1;
              const reward = dl.earnings + stars * 40;
              this.onEvent("finish", {
                win: true,
                stars,
                reward,
                mode: "taxi",
                jobType: dl.jobType,
                deliveries: dl.jobs.length,
              });
              return;
            }
            dl.phase = "pickup";
            this.onEvent("deliveryUpdate", {
              phase: "pickup",
              job: dl.jobs[dl.jobIndex],
            });
          }
        }
      } else {
        dl.hold = 0;
      }
      return;
    }

    // 12. Parking Goal Detection (skips win completion in endless modes)
    if (this.isEndless || this.mode !== "park") return;
    const g = this.course.goal,
      cc = Math.cos(g.h),
      ss = Math.sin(g.h);
    this.near =
      Math.hypot(this.x - g.x, this.z - g.z) < Math.max(5.7, (g.length || 7) * 0.58) &&
      Math.abs(this.y - (g.y || 0)) < 0.9;
    this.aligned = Math.abs(Math.sin(this.h - g.h)) < 0.41;
    this.inside =
      this.near &&
      Math.abs(this.y - (g.y || 0)) < 0.58 &&
      this.corners().every((p) => {
        const dx = p.x - g.x,
          dz = p.z - g.z;
        return (
          Math.abs(dx * cc - dz * ss) <= g.width / 2 + 0.02 &&
          Math.abs(dx * ss + dz * cc) <= g.length / 2 + 0.02
        );
      });
    let trailerParked = true;
    if (this.trailer) {
      const tr = this.trailer;
      const trInside = this.corners(tr.x, tr.z, tr.h, tr.width, tr.length).every((p) => {
        const dx = p.x - g.x,
          dz = p.z - g.z;
        return (
          Math.abs(dx * cc - dz * ss) <= g.width / 2 + 0.08 &&
          Math.abs(dx * ss + dz * cc) <= g.length / 2 + 0.08
        );
      });
      const trAligned = Math.abs(Math.sin(tr.h - g.h)) < 0.45;
      trailerParked = trInside && trAligned;
    }
    const speedThresh = this.noBrakes ? 0.44 : 0.28;
    const ready =
      this.goalActive &&
      this.inside &&
      this.aligned &&
      trailerParked &&
      (!this.course.reverse || this.lastDir < 0) &&
      Math.abs(this.v) < speedThresh;
    this.park = ready ? Math.min(1, this.park + dt / (this.noBrakes ? 0.72 : 1.05)) : 0;
    if (this.park >= 1) {
      this.v = 0;
      this.vx = 0;
      this.vz = 0;
      this.vLat = 0;
      this.status = "won";
      const stars =
        this.health >= this.maxHealth ? 3 : this.health >= 3 ? 2 : 1;
      this.onEvent("finish", {
        win: true,
        stars,
        reward: 55 + stars * 30 + this.course.i * 12,
      });
    }
  }

  get prompt() {
    if (this.countdown > 0) {
      return `Hazır ol: ${Math.ceil(this.countdown)}…`;
    }
    if (this.countdownGoTimer > 0) {
      return "YEŞİL IŞIK! GİT!";
    }
    if (this.race) {
      const nextNum = this.race.cpIndex + 1;
      const totCp = this.race.checkpoints.length;
      return `Tur ${this.race.lap}/${this.race.totalLaps} — Kapı ${nextNum}/${totCp} · Mevcut Sıra: ${this.race.rank}/${this.race.totalRacers}`;
    }
    if (this.drag) {
      const rem = Math.max(0, Math.round(this.z - this.drag.finishZ));
      return `Tam gaz! Bitişe ${rem} m kaldı · Tepe hız ${Math.round(this.maxSpeedKmh)} km/sa`;
    }
    if (this.stunt) {
      return "Rampalardan fırlayarak çemberlerden geç, drift at veya istediğin an bitir!";
    }
    if (this.mode === "city") {
      return "Şehirde serbest dolaş, trafik kurallarına göz at ve korna (H) ile yol iste.";
    }
    if (this.delivery) {
      const dl = this.delivery;
      const job = dl.jobs[dl.jobIndex];
      if (job) {
        if (dl.phase === "pickup") {
          return `${dl.jobType === "cargo" ? "Kargo alım" : "Yolcu alım"}: ${job.pickup.label} noktasına git ve yavaşla.`;
        }
        return `Teslimat (${dl.jobIndex + 1}/${dl.jobs.length}): ${job.dropoff.label} durağına bırak (+${job.fare}).`;
      }
    }
    if (this.course.isTestTrack) {
      return "Test pisti açık! Drift yap, rampadan atla veya hava durumunu değiştir.";
    }
    if (this.simGear && this.gearSelect === "P" && !this.inside) {
      return "Hareket için vitesi D (ileri) veya R (geri) konumuna al (Q / E).";
    }
    if (this.trailer?.jackknife) {
      return "Römork açısı sınırda! İleri hareketle düzelt.";
    }
    if (this.park > 0) return "Konum doğrulanıyor…";
    const nextVp = this.valetPoints.find((v) => !v.done);
    if (nextVp) {
      return `Sıradaki vale durağına (${nextVp.idx + 1}/${this.valetPoints.length}) uğra.`;
    }
    if (this.cargo && !this.cargo.loaded) {
      return "Önce sarı yükleme noktasından karpuzları sepete al.";
    }
    if (this.balloons && this.balloons.collected < this.balloons.target) {
      const rem = this.balloons.target - this.balloons.collected;
      return this.balloons.opensGate
        ? `Kapıyı açmak için ${rem} balon daha yakala.`
        : `Önce havadan ${rem} balon daha yakala.`;
    }
    if (!this.washed) return "Önce mavi oto yıkama tünelinden geç.";
    if (this.course.chargeZone && !this.chargeDone)
      return "Parlayan şarj noktasının üstünde bekle.";
    if (this.photoZones.some((p) => !p.done))
      return "Fotoğraf noktalarında kısa süre dur.";
    if (this.barrels.some((b) => !b.collected))
      return "Sahadaki tüm metal varillere dokunup topla.";
    if (this.coinPickups.some((cp) => !cp.collected))
      return "Önce parkurdaki altın jeton halkalarını topla.";
    if (this.noBrakes && !this.inside)
      return "Frenler arızalı! Gazı erken bırakıp süzülerek park et.";
    if (this.repairZone && this.health <= 2) {
      return "Hasar yüksek! İstersen yeşil tamir istasyonunda aracını onar.";
    }
    if (this.inside && this.aligned) {
      if (this.trailer) {
        return "Hem aracı hem römorku çizgilere hizala ve dur.";
      }
      if (this.course.reverse && this.lastDir >= 0)
        return "Hedefe geri viteste gir.";
      return this.noBrakes ? "Süzülerek duruyor…" : "Fren yap ve hareketsiz kal.";
    }
    if (this.near) {
      return this.trailer
        ? "Aracı ve römorku çizgilerin içine hizala."
        : "Aracın tamamını çizgilerin içine hizala.";
    }
    if (this.course.reverse) return "Geri viteste yeşil alana yanaş.";
    return this.moved
      ? "Yeşil park alanına ilerle."
      : "Yeşil alana ilerle ve içinde dur.";
  }
}
