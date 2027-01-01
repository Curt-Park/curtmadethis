// Models of everything that moves. Each corner has a colour; numbers above 1 in it are codes, read by `movingMaterial`:
// up to 1 it is tinted by the colour of this car or coat, +2 keeps its own colour, +4 is lit when the car brakes, +6 takes the second colour (trousers, hair).
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, SphereGeometry, mergeGeometries, toCreasedNormals } from "./vendor/three.js";

export const own = (r, g, b) => [r + 2, g + 2, b + 2];
const BODY = [1, 1, 1], GLASS = own(0.012, 0.016, 0.02), BLACK = own(0.012, 0.012, 0.013), RUBBER = own(0.018, 0.018, 0.018), METAL = own(0.32, 0.33, 0.34), LAMP = own(0.75, 0.76, 0.74), PLATE = own(0.6, 0.6, 0.56), BRAKE = [4.22, 4.012, 4.01], SKIN = own(0.33, 0.2, 0.135), SECOND = [6, 6, 6], HAIR = [6.6, 6.6, 6.6];

export const painted = (shape, tone, crease) => {
  let result = shape.index ? shape.toNonIndexed() : shape;
  for (const name of ["uv"]) if (result.attributes[name]) result.deleteAttribute(name);
  if (crease) result = toCreasedNormals(result, crease); else if (!result.attributes.normal) result.computeVertexNormals();
  const count = result.attributes.position.count, colors = new Float32Array(count * 3), limb = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) colors.set(tone, i * 3);
  if (!result.attributes.color) result.setAttribute("color", new BufferAttribute(colors, 3));
  result.setAttribute("limb", new BufferAttribute(limb, 2));
  return result;
};
/** `limb`: this part swings around a joint at height `joint`, forwards or backwards (`swing`), while walking. */
const swinging = (shape, joint, swing) => { const { limb } = shape.attributes; for (let i = 0; i < limb.count; i++) limb.setXY(i, joint, swing); return shape; };
export const box = (w, h, d, x, y, z, tone, turn = 0) => painted(new BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z), tone);
export const tube = (top, bottom, height, x, y, z, tone, sides = 7) => painted(new CylinderGeometry(top, bottom, height, sides, 1).translate(x, y, z), tone);
export const ball = (radius, x, y, z, tone, [sx, sy, sz] = [1, 1, 1], detail = 8) => painted(new SphereGeometry(radius, detail, Math.ceil(detail * 0.7)).scale(sx, sy, sz).translate(x, y, z), tone);

/**
 * A car body from cross-sections: [x, underside, belt line, roof, half width below, half width of the roof]. Curves run smoothly through them.
 * `glass(i)`: "all" (windscreens), "sides" (side windows), "pillar" or nothing, for the stretch between sections i and i + 1.
 * `doors`: where the gaps between the doors are; `arches`: [[x, radius]] of the wheels, cut out of the sides.
 */
function shell(ribs, glass, { doors = [], arches = [], fine = 3 } = {}) {
  const profile = ([, low, belt, top, w, t]) => { const mid = (low + belt) / 2, rise = Math.max(0, top - belt); return [[low, w * 0.8], [low + 0.05, w * 0.93], [low + 0.16, w * 0.985], [mid, w], [mid + (belt - mid) * 0.62, w * 1.002], [belt - 0.05, w * 0.975], [belt, w * 0.935], [belt + rise * 0.9, t], [belt + rise * 0.965, t * 0.94], [top, t * 0.78], [top + Math.min(0.018, rise * 0.05), t * 0.36]]; };
  const at = (i, t, k) => { // Catmull-Rom, but never beyond the two neighbours, so that edges stay crisp
    const [a, b, c, d] = [ribs[Math.max(0, i - 1)][k], ribs[i][k], ribs[i + 1][k], ribs[Math.min(ribs.length - 1, i + 2)][k]];
    const value = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    return Math.min(Math.max(b, c) + 0.012, Math.max(Math.min(b, c) - 0.012, value));
  };
  const rings = [], kinds = [];
  for (let i = 0; i < ribs.length - 1; i++) {
    const steps = ribs[i + 1][0] - ribs[i][0] > 0.2 ? fine : 1;
    for (let step = 0; step < steps; step++) { const t = step / steps; rings.push(ribs[i].map((_, k) => (k ? at(i, t, k) : ribs[i][0] + (ribs[i + 1][0] - ribs[i][0]) * t))); kinds.push(glass(i)); }
  }
  rings.push(ribs.at(-1));
  const arch = (x, y) => arches.reduce((low, [cx, r]) => { const d = Math.abs(x - cx); return d < r ? Math.max(low, r * 0.95 + Math.sqrt(r * r - d * d) * 0.98) : low; }, y); // the lower edge goes around the wheels
  const lines = rings.map((rib) => { const side = profile(rib).map(([y, z], k) => [k < 4 ? Math.min(rib[2] - 0.08, Math.max(y, arch(rib[0], 0) + k * 0.012)) : y, z]); return [...side.map(([y, z]) => [rib[0], y, -z]), ...side.reverse().map(([y, z]) => [rib[0], y, z])]; });
  const positions = [], colors = [], put = (points, tone) => { for (const point of points) { positions.push(...point); colors.push(...tone); } }, last = lines[0].length - 1;
  for (let i = 0; i < lines.length - 1; i++) for (let k = 0; k < last; k++) {
    const kind = kinds[i], side = k === 6 || k === last - 7, over = k > 6 && k < last - 7, [a, b, c, d] = [lines[i][k], lines[i][k + 1], lines[i + 1][k + 1], lines[i + 1][k]];
    const tone = (kind === "all" && (over || side)) || (kind === "sides" && side) ? GLASS : kind === "pillar" && side ? BLACK : k < 1 || k > last - 2 ? BLACK : BODY;
    put([a, b, c, a, c, d], tone);
  }
  for (const [ring, back] of [[lines[0], true], [lines.at(-1), false]]) for (let k = 1; k < last; k++) put(back ? [ring[0], ring[k + 1], ring[k]] : [ring[0], ring[k], ring[k + 1]], BODY);
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  const parts = [painted(shape, BODY, 0.62)];
  for (const x of doors) { // dark gaps, and a handle in front of each
    const n = rings.findIndex((rib) => rib[0] > x), t = (x - rings[n - 1][0]) / (rings[n][0] - rings[n - 1][0]), side = profile(rings[n].map((value, k) => rings[n - 1][k] + (value - rings[n - 1][k]) * t));
    const strip = [];
    for (let k = 1; k < 6; k++) for (const s of [-1, 1]) { const [[y0, z0], [y1, z1]] = [side[k], side[k + 1]], q = [[x - 0.009, y0, s * (z0 + 0.004)], [x - 0.009, y1, s * (z1 + 0.004)], [x + 0.009, y1, s * (z1 + 0.004)], [x + 0.009, y0, s * (z0 + 0.004)]]; if (s > 0) q.reverse(); strip.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); }
    const gap = new BufferGeometry();
    gap.setAttribute("position", new BufferAttribute(new Float32Array(strip), 3));
    parts.push(painted(gap, BLACK), ...[-1, 1].map((s) => box(0.17, 0.03, 0.03, x + 0.16, side[5][0] - 0.05, s * (side[5][1] + 0.012), METAL)));
  }
  for (const [x, r] of arches) parts.push(box(r * 1.9, r * 1.5, Math.max(...ribs.map((rib) => rib[4])) * 1.55, x, r * 1.12, 0, BLACK)); // dark behind the wheels
  return mergeGeometries(parts);
}
const wheels = (axles, side, radius = 0.33) => axles.flatMap((x) => [-1, 1].flatMap((s) => {
  const flat = (shape, z) => shape.rotateX(Math.PI / 2).translate(x, radius, s * z), spokes = Array.from({ length: 5 }, (_, i) => painted(new BoxGeometry(radius * 0.6, radius * 0.15, 0.03).translate(radius * 0.33, 0, 0).rotateZ((i / 5) * Math.PI * 2).translate(x, radius, s * (side + 0.02)), METAL));
  return [
    painted(flat(new CylinderGeometry(radius, radius, 0.22, 18), side - 0.1), RUBBER),
    painted(flat(new CylinderGeometry(radius * 0.7, radius * 0.7, 0.02, 14), side + 0.008), own(0.03, 0.03, 0.032)),
    painted(flat(new CylinderGeometry(radius * 0.72, radius * 0.72, 0.03, 14, 1, true), side + 0.012), METAL), ...spokes, painted(flat(new CylinderGeometry(radius * 0.16, radius * 0.16, 0.05, 8), side + 0.02), METAL),
  ];
}));
/** Lamps, number plates, bumpers and mirrors; `front`, `back`: where the car ends; `mirror`: [x, y]. */
const fittings = (front, back, y, w, mirror) => [
  ...[-1, 1].flatMap((s) => [box(0.1, 0.12, 0.38, front - 0.07, y, s * (w - 0.27), LAMP), box(0.08, 0.13, 0.4, back + 0.045, y + 0.12, s * (w - 0.26), BRAKE), box(0.17, 0.12, 0.2, mirror[0], mirror[1], s * (w + 0.07), BODY)]),
  box(0.05, 0.2, w * 1.05, front + 0.005, y - 0.13, 0, BLACK), box(0.06, 0.12, w * 1.7, front - 0.01, y - 0.3, 0, BLACK), box(0.06, 0.13, w * 1.7, back + 0.01, y - 0.27, 0, BLACK),
  box(0.03, 0.11, 0.48, front + 0.04, y - 0.16, 0, PLATE), box(0.03, 0.11, 0.48, back - 0.01, y - 0.05, 0, PLATE),
];
export const join = (parts) => mergeGeometries(parts);

export function movingShapes() {
  const saloon = join([
    shell([[-2.32, 0.44, 0.78, 0.8, 0.66, 0.56], [-2.24, 0.3, 0.92, 0.95, 0.82, 0.7], [-1.72, 0.22, 0.97, 1.02, 0.9, 0.74], [-1.36, 0.22, 0.98, 1.05, 0.91, 0.72], [-0.72, 0.22, 0.98, 1.38, 0.92, 0.6], [-0.3, 0.22, 0.97, 1.44, 0.92, 0.58], [-0.22, 0.22, 0.97, 1.445, 0.92, 0.58], [0.36, 0.22, 0.95, 1.42, 0.92, 0.59], [1.12, 0.22, 0.92, 0.98, 0.91, 0.74], [1.7, 0.23, 0.84, 0.89, 0.89, 0.72], [2.14, 0.27, 0.72, 0.77, 0.82, 0.62], [2.3, 0.4, 0.62, 0.65, 0.66, 0.5]],
      (i) => (i === 3 || i === 7 ? "all" : i === 5 ? "pillar" : i > 3 && i < 7 ? "sides" : ""), { doors: [-0.98, -0.26, 0.9], arches: [[-1.36, 0.4], [1.4, 0.4]] }),
    ...wheels([-1.36, 1.4], 0.865), ...fittings(2.26, -2.3, 0.66, 0.9, [0.74, 1.0]),
  ]);
  const hatch = join([
    shell([[-1.94, 0.42, 0.86, 0.9, 0.68, 0.58], [-1.88, 0.28, 0.98, 1.06, 0.8, 0.68], [-1.52, 0.22, 1.0, 1.44, 0.87, 0.56], [-0.7, 0.22, 0.99, 1.5, 0.88, 0.56], [-0.2, 0.22, 0.98, 1.5, 0.88, 0.56], [-0.12, 0.22, 0.98, 1.5, 0.88, 0.56], [0.5, 0.22, 0.95, 1.44, 0.88, 0.57], [1.18, 0.22, 0.92, 0.98, 0.87, 0.7], [1.66, 0.24, 0.8, 0.85, 0.83, 0.64], [1.94, 0.38, 0.64, 0.67, 0.68, 0.5]],
      (i) => (i === 1 || i === 6 ? "all" : i === 4 ? "pillar" : i > 1 && i < 6 ? "sides" : ""), { doors: [-0.92, -0.16, 0.92], arches: [[-1.2, 0.38], [1.24, 0.38]] }),
    ...wheels([-1.2, 1.24], 0.825, 0.31), ...fittings(1.9, -1.92, 0.66, 0.86, [0.82, 1.0]),
  ]);
  const suv = join([
    shell([[-2.3, 0.5, 1.0, 1.04, 0.76, 0.66], [-2.24, 0.36, 1.1, 1.16, 0.88, 0.76], [-1.96, 0.3, 1.13, 1.6, 0.94, 0.66], [-1.2, 0.3, 1.12, 1.7, 0.95, 0.65], [-0.34, 0.3, 1.11, 1.71, 0.95, 0.65], [-0.25, 0.3, 1.11, 1.71, 0.95, 0.65], [0.42, 0.3, 1.09, 1.66, 0.95, 0.66], [1.1, 0.3, 1.07, 1.13, 0.94, 0.8], [1.8, 0.31, 1.0, 1.05, 0.92, 0.78], [2.16, 0.36, 0.86, 0.92, 0.86, 0.7], [2.28, 0.5, 0.74, 0.78, 0.74, 0.58]],
      (i) => (i === 1 || i === 6 ? "all" : i === 4 ? "pillar" : i > 1 && i < 6 ? "sides" : ""), { doors: [-1.02, -0.3, 0.86], arches: [[-1.38, 0.45], [1.42, 0.45]] }),
    ...wheels([-1.38, 1.42], 0.89, 0.37), ...fittings(2.24, -2.28, 0.82, 0.93, [0.74, 1.18]), ...[-1, 1].map((s) => box(1.9, 0.045, 0.045, -0.82, 1.705, s * 0.55, METAL)),
  ]);
  const van = join([
    shell([[-2.6, 0.45, 1.2, 2.0, 0.9, 0.84], [-2.55, 0.34, 1.22, 2.12, 0.98, 0.88], [0.7, 0.34, 1.22, 2.12, 0.99, 0.88], [0.78, 0.34, 1.22, 2.11, 0.99, 0.88], [1.42, 0.34, 1.2, 2.02, 0.99, 0.86], [2.14, 0.34, 1.15, 1.22, 0.97, 0.84], [2.55, 0.38, 0.98, 1.04, 0.92, 0.74], [2.66, 0.5, 0.8, 0.84, 0.8, 0.62]], (i) => (i === 4 ? "all" : i === 3 ? "sides" : ""), { doors: [-0.6, 0.72, 1.7], arches: [[-1.6, 0.43], [1.7, 0.43]] }),
    ...wheels([-1.6, 1.7], 0.97, 0.36), ...fittings(2.62, -2.58, 0.78, 0.96, [1.62, 1.36]), box(0.02, 0.62, 1.3, -2.58, 1.6, 0, GLASS),
  ]);
  const lorry = join([
    painted(new BoxGeometry(5.2, 2.5, 2.36).translate(-1.35, 2.15, 0), own(0.62, 0.63, 0.63)), box(5.3, 0.16, 2.2, -1.3, 0.82, 0, BLACK),
    shell([[1.5, 0.5, 1.55, 2.5, 1.08, 1.0], [2.5, 0.5, 1.55, 2.52, 1.1, 1.0], [2.62, 0.5, 1.55, 2.48, 1.1, 0.98], [3.3, 0.5, 1.4, 1.52, 1.08, 0.98], [3.42, 0.6, 1.2, 1.26, 1.0, 0.9]], (i) => (i === 2 ? "all" : i === 0 ? "sides" : ""), { doors: [1.62], arches: [[2.5, 0.54]] }),
    ...wheels([-3, -2.1, 2.5], 1.08, 0.46), ...fittings(3.4, -3.95, 0.9, 1.08, [2.9, 1.75]),
  ]);
  const bus = join([
    shell([[-5.8, 0.5, 1.3, 2.9, 1.18, 1.12], [-5.72, 0.36, 1.3, 3.02, 1.26, 1.18], [5.5, 0.36, 1.3, 3.02, 1.26, 1.18], [5.8, 0.4, 1.2, 2.94, 1.22, 1.12]], () => "", { arches: [[-3.4, 0.56], [3.3, 0.56]], fine: 26 }),
    ...Array.from({ length: 7 }, (_, i) => [-1, 1].map((s) => box(1.36, 0.98, 0.03, -4.75 + i * 1.5, 1.93, s * 1.235, GLASS))).flat(), box(0.05, 1.3, 2.16, 5.8, 1.9, 0, GLASS), box(0.05, 0.8, 1.9, -5.8, 2.2, 0, GLASS), box(0.06, 0.24, 1.5, 5.8, 2.7, 0, own(0.5, 0.28, 0.03)),
    box(2.6, 0.26, 1.7, -2.2, 3.1, 0, own(0.4, 0.4, 0.41)), box(1.2, 0.18, 1.5, 2.4, 3.06, 0, own(0.4, 0.4, 0.41)), ...wheels([-3.4, 3.3], 1.24, 0.48), ...fittings(5.78, -5.8, 0.72, 1.22, [5.6, 2.3]),
  ]);
  const farCar = join([
    shell([[-2.24, 0.34, 0.88, 0.92, 0.82, 0.7], [-1.5, 0.24, 0.98, 1.04, 0.91, 0.74], [-0.8, 0.24, 0.98, 1.44, 0.92, 0.6], [0.36, 0.24, 0.96, 1.46, 0.92, 0.6], [1.12, 0.24, 0.93, 0.99, 0.91, 0.74], [2.24, 0.34, 0.68, 0.72, 0.76, 0.6]], (i) => (i === 1 || i === 3 ? "all" : i === 2 ? "sides" : ""), { fine: 1 }),
    ...[-1.36, 1.4].map((x) => box(0.6, 0.5, 1.74, x, 0.26, 0, BLACK)), ...[-1, 1].map((s) => box(0.06, 0.13, 0.4, -2.23, 0.76, s * 0.6, BRAKE)),
  ]);

  const block = (long, wide, low, high, back, tone) => box(long, high - low, wide, back + long / 2, (low + high) / 2, 0, tone), tyres = (axles, wide, r) => axles.map((x) => box(r * 1.8, r * 1.5, wide, x, r * 0.78, 0, BLACK)), rear = (x, y, w) => [-1, 1].map((s) => box(0.06, 0.16, 0.34, x, y, s * w, BRAKE));
  const dotCar = join([block(4.4, 1.78, 0.25, 0.95, -2.2, BODY), block(2.5, 1.45, 0.95, 1.36, -1.5, GLASS), block(1.9, 1.3, 1.36, 1.44, -1.2, BODY)]);
  const farVan = join([block(4.3, 1.94, 0.34, 2.1, -2.6, BODY), block(0.75, 1.8, 1.2, 1.98, 1.68, GLASS), block(0.9, 1.88, 0.34, 1.2, 1.7, BODY), ...tyres([-1.6, 1.7], 1.98, 0.36), ...rear(-2.62, 0.95, 0.72)]);
  const farLorry = join([block(5.2, 2.36, 0.9, 3.4, -3.95, own(0.62, 0.63, 0.63)), block(1.7, 2.16, 0.5, 1.55, 1.5, BODY), block(1.25, 2.1, 1.55, 2.35, 1.6, GLASS), block(1.1, 2.12, 2.35, 2.5, 1.5, BODY), ...tyres([-3, -2.1, 2.5], 2.2, 0.46), ...rear(-3.98, 0.8, 0.8)]);
  const farBus = join([block(11.6, 2.5, 0.38, 1.44, -5.8, BODY), block(11.4, 2.44, 1.44, 2.42, -5.7, GLASS), block(11.6, 2.46, 2.42, 3.02, -5.8, BODY), block(2.6, 1.7, 3.02, 3.23, -3.5, own(0.4, 0.4, 0.41)), ...tyres([-3.4, 3.3], 2.52, 0.48), ...rear(-5.83, 0.95, 0.95)]);

  const limb = (rings, z, tone, sides = 8) => { // rings: [height, radius, how far to the front]
    const shape = new CylinderGeometry(1, 1, 1, sides, rings.length - 1), { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) { const [y, r, x] = rings[Math.min(rings.length - 1, Math.round((0.5 - position.getY(i)) * (rings.length - 1)))]; position.setXYZ(i, position.getX(i) * r + x, y, position.getZ(i) * r + z); }
    shape.computeVertexNormals();
    return painted(shape, tone);
  };
  const leg = (z, swing, slim = 1) => [limb([[0.95, 0.088, 0], [0.72, 0.084, 0.008], [0.52, 0.061, 0.012], [0.48, 0.059, 0.012], [0.33, 0.06, -0.008], [0.09, 0.046, 0]].map(([y, r, x]) => [y, r * slim, x]), z, SECOND), ball(0.062, 0.055, 0.048, z, BLACK, [2.05, 0.72, 0.8], 8), ball(0.05, 0, 0.09, z, BLACK, [1, 0.7, 1], 6)].map((shape) => swinging(shape, 0.92, swing));
  const arm = (z, swing, slim = 1) => { const side = Math.sign(z); return [limb([[1.43, 0.03, 0], [1.405, 0.062, 0], [1.33, 0.058, 0], [1.16, 0.049, -0.004], [1.12, 0.047, -0.004], [0.99, 0.045, 0.004], [0.87, 0.038, 0.008]].map(([y, r, x]) => [y, r * slim, x]), z + side * 0.008, BODY, 7), ball(0.042, 0.015, 0.825, z + side * 0.01, SKIN, [0.85, 1.35, 0.6], 6)].map((shape) => swinging(shape, 1.4, swing)); };
  const body = (rings, tone = BODY) => { const shape = limb(rings.map(([y, w]) => [y, w, 0]), 0, tone, 12), { position } = shape.attributes; for (let i = 0; i < position.count; i++) position.setX(i, position.getX(i) * 0.62 + (position.getY(i) > 1.2 ? 0.012 : 0)); shape.computeVertexNormals(); return shape; };
  const head = [limb([[1.53, 0.05, 0.005], [1.42, 0.062, -0.005]], 0, SKIN, 7), ball(0.098, 0.012, 1.635, 0, SKIN, [1.02, 1.2, 0.84], 10), ball(0.018, 0.112, 1.625, 0, SKIN, [1, 1.2, 0.8], 5), ...[-1, 1].map((side) => ball(0.022, 0, 1.635, side * 0.083, SKIN, [0.7, 1.3, 0.5], 5))];
  const short = ball(0.106, -0.014, 1.668, 0, HAIR, [1.02, 1.02, 0.9], 9), collar = limb([[1.485, 0.07, 0], [1.43, 0.085, 0]], 0, own(0.62, 0.61, 0.58), 9), belt = body([[0.99, 0.168], [0.945, 0.168]], BLACK);
  const man = join([...leg(0.088, 1), ...leg(-0.088, -1), ...arm(0.208, -0.8), ...arm(-0.208, 0.8), body([[1.475, 0.07], [1.45, 0.15], [1.4, 0.19], [1.28, 0.192], [1.12, 0.175], [0.99, 0.17], [0.86, 0.178]]), belt, collar, ...head, short]);
  const woman = join([...leg(0.076, 1, 0.86), ...leg(-0.076, -1, 0.86), ...arm(0.178, -0.75, 0.86), ...arm(-0.178, 0.75, 0.86), body([[1.465, 0.06], [1.44, 0.125], [1.39, 0.158], [1.29, 0.16], [1.12, 0.139], [0.98, 0.166], [0.8, 0.19], [0.64, 0.205]]), ...head, ball(0.112, -0.022, 1.655, 0, HAIR, [1, 1.08, 0.95], 9), ball(0.082, -0.07, 1.5, 0, HAIR, [0.55, 1.9, 1.05], 8), box(0.24, 0.2, 0.08, 0, 0.86, 0.29, own(0.16, 0.07, 0.04)), tube(0.008, 0.008, 0.5, 0, 1.16, 0.245, own(0.16, 0.07, 0.04), 4)]); // with a handbag
  const walker = join([...leg(0.088, 1), ...leg(-0.088, -1), ...arm(0.208, -0.8), ...arm(-0.208, 0.8), body([[1.475, 0.07], [1.45, 0.15], [1.4, 0.19], [1.28, 0.196], [1.12, 0.188], [0.97, 0.187], [0.9, 0.18]]), ...head, short, tube(0.112, 0.116, 0.085, -0.004, 1.718, 0, SECOND, 11), painted(new CylinderGeometry(0.075, 0.075, 0.012, 9).scale(1.25, 1, 1).translate(0.1, 1.685, 0), SECOND), ball(0.2, -0.19, 1.22, 0, own(0.05, 0.055, 0.07), [0.52, 1.18, 0.82], 9), box(0.05, 0.16, 0.22, -0.3, 1.13, 0, own(0.12, 0.05, 0.03))]); // with a cap and a backpack

  const simple = (z, swing) => swinging(tube(0.08, 0.06, 0.92, 0, 0.46, z, SECOND, 4), 0.92, swing), sleeve = (z, swing) => swinging(tube(0.055, 0.045, 0.62, 0, 1.1, z, BODY, 3), 1.4, swing);
  const farPerson = join([simple(0.085, 1), simple(-0.085, -1), sleeve(0.22, -0.8), sleeve(-0.22, 0.8), painted(new CylinderGeometry(0.19, 0.155, 0.56, 6).scale(0.68, 1, 1).translate(0, 1.18, 0), BODY), ball(0.1, 0.012, 1.62, 0, SKIN, [1, 1.2, 0.86], 5), ball(0.108, -0.018, 1.665, 0, HAIR, [1, 1.05, 0.92], 5)]);
  const wake = painted(new CylinderGeometry(0.5, 2, 11, 3, 1, true).rotateZ(-Math.PI / 2).scale(1, 0.015, 1).translate(-9.5, 0.12, 0), own(0.35, 0.38, 0.38));
  const boat = join([
    shell([[-4.3, 0.1, 1.0, 1.02, 1.2, 1.1], [-3, 0.05, 1.05, 1.07, 1.42, 1.3], [0.6, 0.05, 1.1, 1.12, 1.44, 1.3], [2.8, 0.1, 1.25, 1.27, 1.0, 0.88], [4.3, 0.5, 1.4, 1.42, 0.16, 0.12]], () => ""),
    shell([[-2.4, 1.05, 1.45, 2.2, 0.95, 0.8], [-0.4, 1.05, 1.45, 2.3, 1.0, 0.82], [0.9, 1.05, 1.42, 1.5, 0.95, 0.8]], (i) => (i ? "all" : "sides")), wake,
  ]);
  return { car: saloon, hatch, suv, van, lorry, bus, farCar, dotCar, farVan, farLorry, farBus, farPerson, man, woman, walker, boat };
}
/** Half length, half width and height, for shadows; and how much road a vehicle takes. */
export const SIZE = { car: [2.3, 0.9, 1.4], hatch: [1.93, 0.87, 1.45], suv: [2.28, 0.94, 1.68], van: [2.62, 0.98, 2.1], lorry: [3.7, 1.15, 3.2], bus: [5.8, 1.25, 3], man: [0.17, 0.2, 1.72], woman: [0.17, 0.18, 1.66], walker: [0.2, 0.2, 1.72] };
