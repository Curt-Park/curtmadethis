// Roofs of any recorded shape over any outline. Each shape is a handful of flat faces over the smallest box around the building; every face is cut to the outline.
// u runs along the ridge and v across it, both from -1 to 1; a height of 1 is the ridge.
const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;

/** face: [plane (height = a u + b v + c), the lines that bound it (a u + b v <= c)]. `s`: how much longer than wide the box is. */
const gable = (top = 0) => [[[0, -1 / (1 - top), 1 / (1 - top)], [[0, -1, -top]]], [[0, 1 / (1 + top), 1 / (1 + top)], [[0, 1, top]]]];
const SHAPES = {
  gabled: () => gable(),
  saltbox: () => gable(0.35),
  hipped: (s) => hipped(s, 1),
  half_hipped: (s) => hipped(s, 2, 0.5),
  mansard: (s) => broken(s), gambrel: () => [[[0, -0.55, 0.85 + 0.15], [[0, -1, 0], [0, 1, 0.55]]], [[0, -1.55, 1.55], [[0, -1, -0.55]]], [[0, 0.55, 1], [[0, 1, 0], [0, -1, 0.55]]], [[0, 1.55, 1.55], [[0, 1, -0.55]]]],
  round: () => Array.from({ length: 12 }, (_, i) => { const a = -1 + i / 6, b = a + 1 / 6, h = (v) => Math.sqrt(Math.max(0, 1 - v * v)), slope = (h(b) - h(a)) / (b - a); return [[0, slope, h(a) - slope * a], [[0, -1, -a], [0, 1, b]]]; }),
  skillion: () => [[[0, -0.5, 0.5], []]],
  sawtooth: (s) => { const n = Math.max(2, Math.round(s * 2)); return Array.from({ length: n }, (_, i) => { const a = -1 + (2 * i) / n, b = a + 2 / n; return [[1 / (b - a), 0, -a / (b - a)], [[-1, 0, -a], [1, 0, b]]]; }); },
};
/** Sloping on all four sides. `start`: how high the slopes at the ends begin. */
function hipped(s, k = 1, start = 0) {
  const e = s * k; // the height over the ends: start + (1 - |u|) e
  return [
    [[0, -1, 1], [[0, -1, 0], [e, -1, start + e - 1], [-e, -1, start + e - 1]]], [[0, 1, 1], [[0, 1, 0], [e, 1, start + e - 1], [-e, 1, start + e - 1]]],
    [[-e, 0, start + e], [[-e, 1, 1 - start - e], [-e, -1, 1 - start - e]]], [[e, 0, start + e], [[e, 1, 1 - start - e], [e, -1, 1 - start - e]]],
  ];
}
function broken(s) { // steep below, nearly flat above
  const k = 0.22, high = 0.82, faces = [];
  for (const sign of [1, -1]) {
    faces.push([[0, (-sign * high) / k, high / k], [[0, -sign, -(1 - k)], [s, -sign, s - 1], [-s, -sign, s - 1]]]);
    faces.push([[(-sign * high * s) / k, 0, (high * s) / k], [[-sign * 1, 0, -(1 - k / s)], [-sign * s, 1, 1 - s], [-sign * s, -1, 1 - s]]]);
  }
  const q = (1 - high) / (1 - k); // the upper part is hipped again
  for (const sign of [1, -1]) {
    faces.push([[0, -sign * q, high + q * (1 - k)], [[0, sign, 1 - k], [0, -sign, 0], [s, -sign, s - 1], [-s, -sign, s - 1]]]);
    faces.push([[-sign * q * s, 0, high + q * (s - k)], [[sign, 0, 1 - k / s], [-sign * s, 1, 1 - s], [-sign * s, -1, 1 - s]]]);
  }
  return faces;
}
const NAMES = { "half-hipped": "half_hipped", "side_hipped": "hipped", "lean_to": "skillion", "shed": "skillion", "side_half_hipped": "half_hipped", "crosspitched": "hipped", "double_saltbox": "saltbox" };
/** The shape as it is called here, or undefined when it is not one of these. */
export const shapeOf = (name) => { const own = NAMES[name] ?? name; return SHAPES[own] ? own : undefined; };

const cutBy = (polygon, [a, b, c]) => { // keeps what lies on the inner side of a line
  const out = [], at = ([u, v]) => a * u + b * v - c;
  polygon.forEach((p, i) => { const q = polygon[(i + 1) % polygon.length], dp = at(p), dq = at(q); if (dp <= 1e-9) out.push(p); if (dp < -1e-9 && dq > 1e-9 || dp > 1e-9 && dq < -1e-9) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
};

/** The box around an outline: middle, direction of the ridge, half lengths along and across. `bearing`: where the roof faces, in degrees from north; `across`: the ridge runs over the short way. */
export function boxAround(ring, { bearing, across } = {}) {
  let way = [1, 0], best = Infinity; const measure = ([c, s]) => { const us = ring.map(([x, z]) => x * c + z * s), vs = ring.map(([x, z]) => z * c - x * s), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs); return { way: [c, s], mid: [((u0 + u1) / 2) * c - ((v0 + v1) / 2) * s, ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * c], A: (u1 - u0) / 2, B: (v1 - v0) / 2 }; };
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = long(p, q), dir = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], { A, B } = measure(dir); if (l > 0.4 && A * B < best) { best = A * B; way = dir; } });
  let box = measure(way); const turned = () => { box = measure([-box.way[1], box.way[0]]); };
  if (box.A < box.B) turned(); if (across) turned();
  if (bearing !== undefined) { const t = (bearing * Math.PI) / 180, down = [Math.sin(t), -Math.cos(t)], own = [-box.way[1], box.way[0]]; if (Math.abs(down[0] * own[0] + down[1] * own[1]) < 0.7) turned(); if (down[0] * -box.way[1] + down[1] * box.way[0] < 0) box = measure([-box.way[0], -box.way[1]]); } // v grows downhill
  return box;
}

/**
 * Draws a roof. `put(x, y, z, normal, along, up, isWall)`: adds a corner and gives its number; `triangle(a, b, c)`.
 * ring: what of the outline lies in this tile; whole: all of it. Returns false when the shape is unknown.
 */
export function raiseRoof({ ring, whole, shape, eaves, rise, bearing, across, put, triangle, earcut }) {
  const make = SHAPES[shape]; if (!make) return false;
  const { way: [c, s], mid: [mx, mz], A, B } = boxAround(whole, { bearing: shape === "skillion" || bearing !== undefined ? bearing : undefined, across });
  const into = ([x, z]) => { const dx = x - mx, dz = z - mz; return [(dx * c + dz * s) / A, (dz * c - dx * s) / B]; }, out = ([u, v]) => [mx + u * A * c - v * B * s, mz + u * A * s + v * B * c];
  const faces = make(Math.max(1.0001, A / B)), flat = ring.map(into);
  for (const [[a, b, h], bounds] of faces) {
    let piece = flat; for (const line of bounds) { piece = cutBy(piece, line); if (piece.length < 3) break; }
    if (piece.length < 3) continue;
    const gu = (a * rise) / A, gv = (b * rise) / B, l = Math.hypot(gu, gv, 1), normal = [-(gu * c - gv * s) / l, 1 / l, -(gu * s + gv * c) / l], steep = Math.hypot(gu, gv), down = steep > 1e-4 ? [(gu * c - gv * s) / steep, (gu * s + gv * c) / steep] : [c, s];
    const ids = piece.map((p) => { const [x, z] = out(p), y = eaves + (a * p[0] + b * p[1] + h) * rise; return put(x, y, z, normal, -x * down[1] + z * down[0], (x * down[0] + z * down[1]) * Math.hypot(1, steep) * 1.6, false); });
    const tri = earcut(piece.flat()); for (let i = 0; i < tri.length; i += 3) triangle(ids[tri[i]], ids[tri[i + 2]], ids[tri[i + 1]]);
  }
  // the walls below it reach up to it
  const height = (u, v) => { let best = null; for (const [[a, b, h], bounds] of faces) if (bounds.every(([p, q, r]) => p * u + q * v <= r + 1e-6)) { const y = a * u + b * v + h; best = best === null ? y : Math.max(best, y); } return Math.max(0, best ?? 0); };
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], a = flat[i], b = flat[(i + 1) % ring.length], cuts = [0, 1], l = long(p, q), normal = [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l];
    for (const [, bounds] of faces) for (const [m, n, r] of bounds) { const da = m * a[0] + n * a[1] - r, db = m * b[0] + n * b[1] - r; if (da * db < 0) cuts.push(da / (da - db)); }
    cuts.sort((x, y) => x - y);
    for (let k = 1; k < cuts.length; k++) {
      const [t0, t1] = [cuts[k - 1], cuts[k]]; if (t1 - t0 < 1e-5) continue; const e = Math.min(1e-4, (t1 - t0) / 4), at = (t) => height(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) * rise, [h0, h1] = [at(t0 + e), at(t1 - e)]; if (Math.max(h0, h1) < 0.03) continue;
      const on = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [x0, z0] = on(t0), [x1, z1] = on(t1), ids = [put(x0, eaves, z0, normal, t0 * l, 0, true), put(x0, eaves + h0, z0, normal, t0 * l, h0, true), put(x1, eaves + h1, z1, normal, t1 * l, h1, true), put(x1, eaves, z1, normal, t1 * l, 0, true)]; triangle(ids[0], ids[1], ids[2]); triangle(ids[0], ids[2], ids[3]);
    }
  });
  return true;
}
