// Coordinates are metres; heading zero points along +z. A positive turn bends right.
export const CARS = [
  {
    id: "volt",
    name: "Volt RS",
    type: "Sportif coupé",
    color: "#c2ea35",
    price: 0,
    width: 1.86,
    length: 4.48,
    wheelbase: 2.54,
    steer: 0.61,
    accel: 5.8,
    brake: 12.5,
    top: 10.6,
    reverse: 4.1,
    blurb:
      "Dengeli güç, öngörülebilir direksiyon. İlk çizgiden son manevraya güven veren bir coupé.",
  },
  {
    id: "nova",
    name: "Nova XR",
    type: "Ralli hatchback",
    color: "#79c7ed",
    price: 450,
    width: 1.78,
    length: 3.87,
    wheelbase: 2.32,
    steer: 0.68,
    accel: 6.8,
    brake: 14.7,
    top: 11.7,
    reverse: 4.6,
    blurb:
      "Kısa dingil mesafesi ve çevik ön aksı sayesinde dar dönüşlerde kendini evinde hisseder.",
  },
];
// Straight sections [length]; arcs [degrees to the right, radius].
const specs = [
  ["İlk temas", 1, 3.65, [[15]], "Düz ilerle. Yeşil alanda fren yapıp dur."],
  [
    "Sağ köşe",
    1,
    3.65,
    [[6], [90, 7], [8]],
    "İlk virajını düşük hızla al, çıkışta hedefe hizalan.",
  ],
  [
    "Sol kavis",
    1,
    3.45,
    [[5], [-110, 7], [8]],
    "Sola geniş bir yay çiz. Arka tekerlerin dubalardan uzak kalsın.",
  ],
  [
    "Çift dönüş",
    2,
    3.35,
    [[5], [66, 6.8], [3], [-66, 6.8], [6]],
    "İki viraj arasında direksiyonu düzelt.",
  ],
  [
    "U dönüşü",
    2,
    3.4,
    [[8], [-180, 6.4], [9]],
    "Yarım tur dönerek başlangıca paralel park et.",
  ],
  [
    "Şikan",
    2,
    3.15,
    [[4], [48, 6.1], [-96, 6.1], [48, 6.1], [6]],
    "Kısa sağ-sol dönüşlerde gazı ölçülü kullan.",
  ],
  [
    "Geri yanaşma",
    2,
    3.45,
    [[5], [35, 8], [7]],
    "S ile geri sür. Bu parkurda hedefe geri viteste gir.",
  ],
  [
    "Dar geçit",
    3,
    2.85,
    [[6], [-90, 5.8], [5], [90, 5.8], [7]],
    "Burada payın az. Viraja girmeden yavaşla.",
  ],
  [
    "Firkete",
    3,
    3.05,
    [[5], [155, 6.0], [4], [-77, 6.2], [7]],
    "Keskin virajın dışından gir, içeriden çık.",
  ],
  [
    "Ustalık sınavı",
    3,
    2.95,
    [[4], [78, 6.1], [3], [-140, 6.6], [5], [90, 5.9], [7]],
    "Üç virajı birleştir. Son park yerinde ustalığını göster.",
  ],
];
export const difficulty = ["", "Başlangıç", "Orta", "İleri"];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function makeCourse(i) {
  const [name, diff, half, segments, hint] = specs[i];
  let x = 0,
    z = 0,
    h = Math.PI,
    d = 0;
  const path = [{ x, z, h, d }];
  for (const seg of segments) {
    const arc = seg.length === 2,
      angle = arc ? (-seg[0] * Math.PI) / 180 : 0,
      len = arc ? Math.abs(angle) * seg[1] : seg[0];
    const steps = Math.ceil(len / 0.27),
      ds = len / steps,
      dh = angle / steps;
    for (let j = 0; j < steps; j++) {
      x += Math.sin(h + dh / 2) * ds;
      z += Math.cos(h + dh / 2) * ds;
      h += dh;
      d += ds;
      path.push({ x, z, h, d });
    }
  }
  const goal = {
    x,
    z,
    h,
    width: i === 0 ? 3.95 : i < 5 ? 3.7 : 3.55,
    length: i < 3 ? 7.15 : 6.8,
  };
  const at = (s) => {
    if (s <= 0) return { x: 0, z: -s, h: Math.PI, d: s };
    if (s >= d)
      return {
        x: x + Math.sin(h) * (s - d),
        z: z + Math.cos(h) * (s - d),
        h,
        d: s,
      };
    let lo = 0,
      hi = path.length - 1;
    while (hi - lo > 1) {
      let m = (hi + lo) >> 1;
      if (path[m].d < s) lo = m;
      else hi = m;
    }
    let a = path[lo],
      b = path[hi],
      t = (s - a.d) / (b.d - a.d);
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      h: a.h + (b.h - a.h) * t,
      d: s,
    };
  };
  const cones = [];
  let n = Math.ceil((d + 6.5) / 2.4);
  for (let j = 0; j <= n; j++) {
    let p = at(-3.15 + ((d + 6.5) * j) / n);
    for (const side of [-1, 1]) {
      let cx = p.x + Math.cos(p.h) * half * side,
        cz = p.z - Math.sin(p.h) * half * side;
      if (cones.every((c) => Math.hypot(cx - c.x, cz - c.z) > 0.96))
        cones.push({ x: cx, z: cz, id: cones.length, r: 0.27 });
    }
  }
  let xs = cones.map((c) => c.x),
    zs = cones.map((c) => c.z);
  const box = {
    minX: Math.min(...xs) - 4.3,
    maxX: Math.max(...xs) + 4.3,
    minZ: Math.min(...zs) - 4.1,
    maxZ: Math.max(...zs) + 4.1,
  };
  return {
    i,
    name,
    diff,
    half,
    path,
    segments,
    hint,
    goal,
    cones,
    box,
    at,
    distance: d,
    reverse: i === 6,
  };
}
export const courses = specs.map((_, i) => makeCourse(i));
export function mapSVG(c, compact = false) {
  let { minX, maxX, minZ, maxZ } = c.box;
  const dest = c.goal,
    route = c.path
      .filter((p, j) => j % 4 === 0 || j === c.path.length - 1)
      .map((p, j) => (j ? "L" : "M") + p.x.toFixed(2) + " " + p.z.toFixed(2))
      .join(" ");
  const w = maxX - minX,
    hh = maxZ - minZ;
  return `<svg class="course-map${compact ? " compact" : ""}" viewBox="${minX - 1} ${minZ - 1} ${w + 2} ${hh + 2}" aria-hidden="true"><g fill="none"><path d="${route}" stroke="currentColor" stroke-opacity=".15" stroke-width="${2 * c.half}"/><path d="${route}" stroke="currentColor" stroke-opacity=".8" stroke-width=".27" stroke-dasharray="1.1 1.1"/></g>${c.cones.map((o) => `<circle cx="${o.x.toFixed(2)}" cy="${o.z.toFixed(2)}" r=".27" fill="currentColor" opacity=".72"/>`).join("")}<g transform="translate(${dest.x} ${dest.z}) rotate(${(-dest.h * 180) / Math.PI})"><rect x="${-dest.width / 2}" y="${-dest.length / 2}" width="${dest.width}" height="${dest.length}" rx=".1" fill="#d5fc54" fill-opacity=".22" stroke="#d5fc54" stroke-width=".34"/></g><path d="M 0 -1.4 L .98 1.1 L 0 .7 L -.98 1.1 Z" fill="#e2ff8c"/></svg>`;
}
export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  let m = Math.floor(sec / 60),
    s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${Math.floor(sec * 10) % 10}`;
}
export function newSave() {
  return {
    version: 1,
    coins: 0,
    owned: ["volt"],
    car: "volt",
    selected: 0,
    records: Array.from({ length: 10 }, () => ({ stars: 0, time: null })),
    attempts: 0,
    parks: 0,
    settings: { sfx: true, music: false, volume: 0.44, overview: false },
  };
}
export function validateSave(raw) {
  let s = newSave();
  if (!raw || raw.version !== 1) return s;
  const integer = (v, max = 1e9) =>
    Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0;
  s.coins = integer(raw.coins);
  if (Array.isArray(raw.owned) && raw.owned.includes("nova"))
    s.owned.push("nova");
  s.car = s.owned.includes(raw.car) ? raw.car : "volt";
  for (let i = 0; i < 10; i++) {
    let r = raw.records?.[i];
    if (!r || typeof r !== "object") break;
    s.records[i] = {
      stars: integer(r.stars, 3),
      time: Number.isFinite(r.time) && r.time > 0 ? r.time : null,
    };
    if (!s.records[i].stars) break;
  }
  s.selected = clamp(integer(raw.selected), 0, unlocked(s));
  s.attempts = integer(raw.attempts);
  s.parks = integer(raw.parks);
  if (raw.settings) {
    for (let k of ["sfx", "music", "overview"])
      if (typeof raw.settings[k] === "boolean") s.settings[k] = raw.settings[k];
    if (Number.isFinite(raw.settings.volume))
      s.settings.volume = clamp(raw.settings.volume, 0, 1);
  }
  return s;
}
export function unlocked(s) {
  const first = s.records.findIndex((r) => !r.stars);
  return first < 0 ? 9 : first;
}
export const starCount = (s) => s.records.reduce((a, r) => a + r.stars, 0);
export const completion = (s) => s.records.filter((r) => r.stars > 0).length;
