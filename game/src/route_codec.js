// Route poses are stored as space-separated differences in thousandths (x, z, heading repeating).
// Lossless for the three decimals the solver emits, and about a fifth of the gzipped size of plain arrays.
export const packPoses = (p) => {
  const prev = [0, 0, 0];
  return p.map((v, i) => {
    const q = Math.round(v * 1000), d = q - prev[i % 3];
    prev[i % 3] = q;
    return d;
  }).join(" ");
};
export const unpackPoses = (s) => {
  const sum = [0, 0, 0];
  return s.split(" ").map((d, i) => (sum[i % 3] += Number(d)) / 1000);
};
const mapLegs = (routes, f) => Object.fromEntries(Object.entries(routes).map(([id, r]) => [id, { ...r, legs: r.legs.map((l) => ({ ...l, p: f(l.p) })) }]));
export const packRoutes = (routes) => mapLegs(routes, packPoses);
export const unpackRoutes = (routes) => mapLegs(routes, unpackPoses);
