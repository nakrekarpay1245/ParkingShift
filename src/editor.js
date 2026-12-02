// Custom track blueprint serialization, validation, course compiler, and interactive 2D Track Editor.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function defaultEditorBlueprint() {
  return {
    id: "custom_" + Date.now(),
    name: "Özel Parkur 1",
    w: 36,
    d: 36,
    weather: "clear",
    goal: { x: 0, z: -22, h: Math.PI },
    cones: [
      { x: -4, z: -8 },
      { x: 4, z: -8 },
      { x: -4, z: -15 },
      { x: 4, z: -15 },
    ],
    obstacles: [{ x: 0, z: -12, w: 4.5, l: 1.4, h: 1.5 }],
    ramps: [],
    bumps: [],
    pairs: [],
  };
}

export function validateCustomBlueprint(raw) {
  if (!raw || typeof raw !== "object") return null;
  const w = clamp(Number(raw.w) || 36, 24, 56);
  const d = clamp(Number(raw.d) || 36, 24, 56);
  const minX = -w / 2 + 1.5,
    maxX = w / 2 - 1.5,
    minZ = -d + 7.5,
    maxZ = 4.5;
  const weathers = ["clear", "night", "rain", "fog", "night_rain"];
  const weather = weathers.includes(raw.weather) ? raw.weather : "clear";
  const gx = clamp(Number(raw.goal?.x) || 0, minX + 2, maxX - 2);
  const gz = clamp(Number(raw.goal?.z) || -18, minZ + 3, maxZ - 3);
  const gh = Number.isFinite(raw.goal?.h) ? raw.goal.h : Math.PI;
  const cones = Array.isArray(raw.cones)
    ? raw.cones.slice(0, 60).map((c) => ({
        x: clamp(Number(c.x) || 0, minX, maxX),
        z: clamp(Number(c.z) || 0, minZ, maxZ),
      }))
    : [];
  const obstacles = Array.isArray(raw.obstacles)
    ? raw.obstacles.slice(0, 30).map((o) => ({
        x: clamp(Number(o.x) || 0, minX, maxX),
        z: clamp(Number(o.z) || 0, minZ, maxZ),
        w: clamp(Number(o.w) || 3.2, 1.2, 10),
        l: clamp(Number(o.l) || 1.6, 1.0, 10),
        h: 1.5,
      }))
    : [];
  const ramps = Array.isArray(raw.ramps)
    ? raw.ramps.slice(0, 6).map((r) => ({
        x: clamp(Number(r.x) || 0, minX + 2, maxX - 2),
        z: clamp(Number(r.z) || -10, minZ + 3, maxZ - 3),
        w: 4.6,
        l: 5.4,
        fromY: 0,
        toY: 1.15,
        dir: -1,
      }))
    : [];
  const bumps = Array.isArray(raw.bumps)
    ? raw.bumps.slice(0, 12).map((b) => ({
        x: clamp(Number(b.x) || 0, minX + 1, maxX - 1),
        z: clamp(Number(b.z) || -8, minZ + 1, maxZ - 1),
        w: 4.0,
        l: 0.85,
        h: 0.16,
      }))
    : [];
  const pairs = Array.isArray(raw.pairs)
    ? raw.pairs.slice(0, 4).map((p) => ({
        bx: clamp(Number(p.bx) || -5, minX + 1, maxX - 1),
        bz: clamp(Number(p.bz) || -8, minZ + 1, maxZ - 1),
        gx: clamp(Number(p.gx) || 0, minX + 2, maxX - 2),
        gz: clamp(Number(p.gz) || -15, minZ + 2, maxZ - 2),
      }))
    : [];
  return {
    id: String(raw.id || "custom_" + Date.now()).slice(0, 48),
    name: String(raw.name || "Özel Parkur").trim().slice(0, 28) || "Özel Parkur",
    w,
    d,
    weather,
    goal: { x: gx, z: gz, h: gh },
    cones,
    obstacles,
    ramps,
    bumps,
    pairs,
  };
}

export function buildCustomCourse(rawBp, index = 900) {
  const bp = validateCustomBlueprint(rawBp) || defaultEditorBlueprint();
  const box = {
    minX: -bp.w / 2,
    maxX: bp.w / 2,
    minZ: -bp.d + 6,
    maxZ: 6,
  };
  const goal = {
    x: bp.goal.x,
    z: bp.goal.z,
    h: bp.goal.h,
    width: 4.2,
    length: 7.4,
    y: 0,
  };
  const dist = Math.max(1, Math.hypot(goal.x, goal.z));
  const path = [
    { x: 0, z: 0, h: Math.PI, d: 0 },
    { x: goal.x, z: goal.z, h: goal.h, d: dist },
  ];
  const buttons = [];
  const gates = [];
  bp.pairs.forEach((p, idx) => {
    const gid = "cg" + idx;
    buttons.push({
      id: "cb" + idx,
      x: p.bx,
      z: p.bz,
      r: 1.5,
      target: gid,
      color: "#f5c542",
    });
    gates.push({
      id: gid,
      x1: p.gx - 3.6,
      z1: p.gz,
      x2: p.gx + 3.6,
      z2: p.gz,
      color: "#f5a623",
    });
  });

  return {
    i: index,
    customId: bp.id,
    isCustom: true,
    name: bp.name,
    diff: 2,
    mech: buttons.length ? "gate" : "special",
    plaza: true,
    weather: bp.weather,
    half: bp.w * 0.44,
    path,
    segments: [[Math.round(dist)]],
    hint: "Kendi tasarladığın özel parkur.",
    goal,
    cones: bp.cones.map((c, idx) => ({ ...c, r: 0.27, id: idx })),
    obstacles: bp.obstacles,
    ramps: bp.ramps.map((r, idx) => ({ ...r, id: "cr" + idx })),
    bumps: bp.bumps,
    buttons,
    gates,
    box,
    at: (s) => {
      const t = clamp(s / dist, 0, 1);
      return { x: goal.x * t, z: goal.z * t, h: Math.PI, d: s };
    },
    distance: dist,
    reverse: false,
  };
}

export class TrackEditor {
  constructor(canvas, bp, onChange = () => {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.bp = validateCustomBlueprint(bp) || defaultEditorBlueprint();
    this.onChange = onChange;
    this.tool = "cone";
    this.pendingButton = null;
    this.boundClick = (e) => this.handleClick(e);
    canvas.addEventListener("click", this.boundClick);
    this.draw();
  }
  destroy() {
    this.canvas.removeEventListener("click", this.boundClick);
  }
  setTool(tool) {
    this.tool = tool;
    this.pendingButton = null;
    this.draw();
  }
  setBlueprint(bp) {
    this.bp = validateCustomBlueprint(bp) || defaultEditorBlueprint();
    this.pendingButton = null;
    this.draw();
  }
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    const wx = -this.bp.w / 2 + nx * this.bp.w;
    const wz = -this.bp.d + 6 + ny * this.bp.d;
    return {
      x: Math.round(wx * 2) / 2,
      z: Math.round(wz * 2) / 2,
    };
  }
  handleClick(e) {
    const p = this.toWorld(e.clientX, e.clientY);
    // Keep start anchor (0,0) clear
    if (this.tool !== "goal" && Math.hypot(p.x, p.z) < 3.0) return;

    if (this.tool === "goal") {
      if (Math.hypot(p.x - this.bp.goal.x, p.z - this.bp.goal.z) < 2.5) {
        // Clicking existing goal rotates it 45 deg
        this.bp.goal.h = Math.atan2(
          Math.sin(this.bp.goal.h + Math.PI / 4),
          Math.cos(this.bp.goal.h + Math.PI / 4),
        );
      } else {
        this.bp.goal.x = p.x;
        this.bp.goal.z = p.z;
      }
    } else if (this.tool === "cone") {
      this.bp.cones.push({ x: p.x, z: p.z });
    } else if (this.tool === "block") {
      this.bp.obstacles.push({ x: p.x, z: p.z, w: 3.4, l: 1.6, h: 1.5 });
    } else if (this.tool === "ramp") {
      this.bp.ramps.push({
        x: p.x,
        z: p.z,
        w: 4.6,
        l: 5.4,
        fromY: 0,
        toY: 1.15,
        dir: -1,
      });
    } else if (this.tool === "bump") {
      this.bp.bumps.push({ x: p.x, z: p.z, w: 4.0, l: 0.85, h: 0.16 });
    } else if (this.tool === "gateSwitch") {
      if (!this.pendingButton) {
        this.pendingButton = p;
      } else {
        this.bp.pairs.push({
          bx: this.pendingButton.x,
          bz: this.pendingButton.z,
          gx: p.x,
          gz: p.z,
        });
        this.pendingButton = null;
      }
    } else if (this.tool === "erase") {
      const hit = (x, z, r = 2.0) => Math.hypot(x - p.x, z - p.z) < r;
      this.bp.cones = this.bp.cones.filter((c) => !hit(c.x, c.z, 1.4));
      this.bp.obstacles = this.bp.obstacles.filter((o) => !hit(o.x, o.z, 2.2));
      this.bp.ramps = this.bp.ramps.filter((r) => !hit(r.x, r.z, 3.0));
      this.bp.bumps = this.bp.bumps.filter((b) => !hit(b.x, b.z, 2.2));
      this.bp.pairs = this.bp.pairs.filter(
        (pr) => !hit(pr.bx, pr.bz, 1.8) && !hit(pr.gx, pr.gz, 2.6),
      );
    }
    this.bp = validateCustomBlueprint(this.bp);
    this.draw();
    this.onChange(this.bp);
  }
  draw() {
    const c = this.canvas,
      ctx = this.ctx,
      W = c.width,
      H = c.height,
      bp = this.bp;
    const minX = -bp.w / 2,
      minZ = -bp.d + 6;
    const sx = (x) => ((x - minX) / bp.w) * W;
    const sy = (z) => ((z - minZ) / bp.d) * H;
    const sc = W / bp.w;

    ctx.fillStyle = bp.weather.includes("night") ? "#111619" : "#222929";
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = "#ffffff12";
    ctx.lineWidth = 1;
    for (let gx = Math.ceil(minX / 2) * 2; gx <= minX + bp.w; gx += 2) {
      ctx.beginPath();
      ctx.moveTo(sx(gx), 0);
      ctx.lineTo(sx(gx), H);
      ctx.stroke();
    }
    for (let gz = Math.ceil(minZ / 2) * 2; gz <= minZ + bp.d; gz += 2) {
      ctx.beginPath();
      ctx.moveTo(0, sy(gz));
      ctx.lineTo(W, sy(gz));
      ctx.stroke();
    }

    // Perimeter border
    ctx.strokeStyle = "#d3fa5366";
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    // Start pad
    ctx.save();
    ctx.translate(sx(0), sy(0));
    ctx.fillStyle = "#e6f5c8";
    ctx.beginPath();
    ctx.moveTo(0, -1.2 * sc);
    ctx.lineTo(0.8 * sc, 0.8 * sc);
    ctx.lineTo(0, 0.4 * sc);
    ctx.lineTo(-0.8 * sc, 0.8 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Ramps
    for (const r of bp.ramps) {
      ctx.fillStyle = "#e0aa3e77";
      ctx.fillRect(
        sx(r.x - r.w / 2),
        sy(r.z - r.l / 2),
        r.w * sc,
        r.l * sc,
      );
      ctx.strokeStyle = "#f2c15a";
      ctx.strokeRect(
        sx(r.x - r.w / 2),
        sy(r.z - r.l / 2),
        r.w * sc,
        r.l * sc,
      );
    }

    // Bumps
    for (const b of bp.bumps) {
      ctx.fillStyle = "#f5c542aa";
      ctx.fillRect(
        sx(b.x - b.w / 2),
        sy(b.z - b.l / 2),
        b.w * sc,
        b.l * sc,
      );
    }

    // Obstacles
    for (const o of bp.obstacles) {
      ctx.fillStyle = "#4d5955";
      ctx.strokeStyle = "#91a098";
      ctx.lineWidth = 1.5;
      ctx.fillRect(
        sx(o.x - o.w / 2),
        sy(o.z - o.l / 2),
        o.w * sc,
        o.l * sc,
      );
      ctx.strokeRect(
        sx(o.x - o.w / 2),
        sy(o.z - o.l / 2),
        o.w * sc,
        o.l * sc,
      );
    }

    // Button + Gate pairs
    for (const p of bp.pairs) {
      ctx.strokeStyle = "#f5c54255";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx(p.bx), sy(p.bz));
      ctx.lineTo(sx(p.gx), sy(p.gz));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#f5c542";
      ctx.beginPath();
      ctx.arc(sx(p.bx), sy(p.bz), 1.3 * sc, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#f57b39";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx(p.gx - 3.6), sy(p.gz));
      ctx.lineTo(sx(p.gx + 3.6), sy(p.gz));
      ctx.stroke();
    }
    if (this.pendingButton) {
      ctx.fillStyle = "#f5c542";
      ctx.beginPath();
      ctx.arc(
        sx(this.pendingButton.x),
        sy(this.pendingButton.z),
        1.3 * sc,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Cones
    for (const cn of bp.cones) {
      ctx.fillStyle = "#f57c2e";
      ctx.beginPath();
      ctx.arc(sx(cn.x), sy(cn.z), Math.max(4, 0.35 * sc), 0, Math.PI * 2);
      ctx.fill();
    }

    // Goal box
    ctx.save();
    ctx.translate(sx(bp.goal.x), sy(bp.goal.z));
    ctx.rotate(-bp.goal.h);
    ctx.fillStyle = "#d3fa5338";
    ctx.strokeStyle = "#d3fa53";
    ctx.lineWidth = 2;
    ctx.fillRect(-2.1 * sc, -3.7 * sc, 4.2 * sc, 7.4 * sc);
    ctx.strokeRect(-2.1 * sc, -3.7 * sc, 4.2 * sc, 7.4 * sc);
    ctx.fillStyle = "#d3fa53";
    ctx.font = `bold ${Math.round(1.6 * sc)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("P", 0, 0);
    ctx.restore();
  }
}
