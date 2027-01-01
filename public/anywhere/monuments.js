// Famous buildings whose shape the map does not know. Metres, y up, front along +z.
import { Clay, METAL, Model, noise, STEEL, STONE } from "./clay.js";

const GLASS = 3, ORANGE = [214, 74, 38], PALE = [238, 236, 230], dim = (color, by) => color.map((value) => value * by);
const curtain = (bays, floor) => (angle, y) => [(angle / (Math.PI * 2)) * bays, y / floor];

/** A square steel tower: `half(h)` is half its width at height h; the legs stand apart until they meet. */
function lattice(model, half, leg, from, to, steps, color, turn = 0) {
  model.within({ turn }, () => {
    const at = (i) => from + ((to - from) * i) / steps;
    for (let i = 0; i < steps; i++) for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [low, high] = [at(i), at(i + 1)], joined = half(high) - leg(high) < 0.8, inner = (h) => (joined ? 0 : half(h) - leg(h)), paint = { color: color((low + high) / 2), style: STEEL }, cells = joined ? 1 : 2;
      const side = (point, normal) => model.flat([[low, 0], [low, 1], [high, 1], [high, 0]].map(([h, end]) => { const [a, b] = point(half(h), inner(h), end); return [a * sa, h, b * sb]; }), [normal[0] * sa, 0.1, normal[1] * sb], { ...paint, uvs: [[0, i], [cells, i], [cells, i + 1], [0, i + 1]] });
      side((o, n, end) => [o, end ? n : o], [1, 0]); side((o, n, end) => [end ? n : o, o], [0, 1]);
      if (!joined) { side((o, n, end) => [n, end ? n : o], [-1, 0]); side((o, n, end) => [end ? n : o, n], [0, -1]); }
    }
  });
}

function namsan() {
  const model = new Model([204, 202, 196]), glass = { color: [62, 82, 94], style: GLASS, sides: 48 }, band = { sides: 48, color: PALE };
  model.turned([[14, -4], [14, 6.4], [15, 6.6], [15, 7.4], [0, 7.4]], { ...glass, grid: curtain(52, 3.7) }).turned([[15.1, 6.5], [15.1, 7.5], [6, 8.4]], band);
  model.turned([[5.1, 7], [4.7, 20], [4.5, 60], [4.6, 84]], { sides: 40 });
  for (let i = 0; i < 8; i++) model.within({ turn: (i / 8) * Math.PI * 2 }, () => model.block([0, 7, 4.7], [0.7, 76, 0.7], { color: [186, 184, 178] }));
  model.turned([[4.9, 44], [5.8, 45], [5.8, 49], [4.9, 50]], band);
  model.turned([[4.6, 82], [8.8, 86.6], [11.4, 88.2]], band).turned([[11.6, 88.2], [11.6, 91]], { ...glass, grid: curtain(44, 2.8) }).turned([[11.6, 91], [12.4, 91.2], [12.4, 92.2], [11.6, 92.4]], band).turned([[11.6, 92.4], [11.6, 95.2]], { ...glass, grid: curtain(44, 2.8) }).turned([[11.6, 95.2], [12.4, 95.4], [12.4, 96.4], [11.6, 96.6]], band).turned([[11.6, 96.6], [11.2, 99.6]], { ...glass, grid: curtain(44, 3) }).turned([[11.2, 99.6], [11.9, 99.8], [11.6, 100.8], [8.4, 101.4]], band);
  model.turned([[8.3, 101.4], [8.3, 105]], { ...glass, grid: curtain(32, 3.6) }).turned([[8.3, 105], [9.2, 105.3], [9.2, 106.3], [8.2, 106.6]], band).turned([[8.2, 106.6], [8, 109.6]], { ...glass, grid: curtain(32, 3) }).turned([[8, 109.6], [8.7, 109.9], [8.4, 111], [5.6, 112.6], [4.4, 116], [4.2, 126], [3.2, 127], [0, 127.4]], band);
  for (let i = 0; i < 20; i++) model.within({ turn: (i / 20) * Math.PI * 2 }, () => model.block([0, 100.8, 10.8], [0.1, 1.3, 0.1], { color: [90, 92, 94] }));
  lattice(model, (h) => 2.1 - (h - 127) * 0.013, () => 9, 127, 205, 34, (h) => (Math.floor((h - 127) / 11.2) % 2 ? PALE : [206, 60, 44]));
  model.tube([[0, 127, 0], [0, 205, 0]], 0.35, { color: [150, 60, 50] }).tube([[0, 205, 0], [0, 222, 0], [0, 236.7, 0]], [0.75, 0.5, 0.15], { color: [206, 60, 44] });
  for (const h of [138, 150, 163, 176, 190]) for (let i = 0; i < 4; i++) model.within({ turn: (i * Math.PI) / 2 }, () => model.block([0, h, 2.2], [1.6, 3.4, 0.5], { color: PALE }));
  return model;
}

/** Sydney: every shell stands on its own three points, which the map does know. Here +x is east and +z is south. */
function opera() {
  const model = new Model([236, 232, 220]), deck = 11;
  const shell = (apex, rear, feet, h) => {
    const sides = feet.map(([fx, fz]) => (u, v) => {
      const lift = Math.sin(u * 1.5) ** 0.92, x = rear[0] + (apex[0] - rear[0]) * u, z = rear[1] + (apex[1] - rear[1]) * u, y = deck + (h - deck) * lift, [dx, dy, dz] = [fx - x, deck - y, fz - z], flat = Math.hypot(dx, dz) || 1, bend = Math.sin(Math.PI * v) * 0.17 * Math.hypot(flat, dy);
      return [x + dx * v + (dx / flat) * bend * 0.75, y + dy * v + bend * 0.62, z + dz * v + (dz / flat) * bend * 0.75];
    });
    const inside = [(feet[0][0] + feet[1][0]) / 2, deck, (feet[0][1] + feet[1][1]) / 2];
    for (const point of sides) model.sheet(point, 26, 22, { around: inside, paint: (u, v) => { const rib = Math.abs(Math.sin(u * 40)) < 0.16 ? 0.9 : 1, tile = (Math.floor(v * 22) + Math.floor(u * 26)) % 2 ? 1 : 0.975; return [240 * rib * tile, 236 * rib * tile, 224 * rib * tile]; } });
    model.sheet((s, v) => { const [a, b] = sides.map((point) => point(0.84, v)); return a.map((value, k) => value + (b[k] - value) * s); }, 14, 12, { around: [(rear[0] + inside[0]) / 2, deck + 5, (rear[1] + inside[2]) / 2], color: [96, 88, 74], style: GLASS, map: (s, v) => [s * 13, (1 - v) * 9] }); // the glass wall in its mouth
    const edge = (point) => Array.from({ length: 15 }, (_, i) => point(1, i / 14)); for (const point of sides) model.tube(edge(point), 0.55, { sides: 6, color: [214, 208, 194] }); model.tube(Array.from({ length: 19 }, (_, i) => sides[0](i / 18, 0)), 0.5, { sides: 6, color: [222, 216, 202] });
  };
  shell([-27.5, -51], [-27.2, -22], [[-3, -31], [-51, -31]], 39);
  shell([-27.8, -28], [-28, 0], [[-1, -10], [-55, -11]], 54);
  shell([-28, -9], [-29.6, 37], [[-4, 11], [-53, 9]], 67);
  shell([-30, 77], [-29.8, 38], [[-15, 60], [-46, 60]], 41);
  shell([40.5, -27], [32.6, -6], [[17, -19], [49, -9]], 33);
  shell([33.4, -10], [25.6, 8], [[8, -6], [48, 10]], 45);
  shell([27, 4], [13, 37], [[4, 9], [38, 24]], 56);
  shell([0, 66], [11.4, 38], [[-6, 50], [14.5, 55]], 35);
  shell([-60, 58], [-56, 44], [[-51, 53], [-65, 48]], 21); // the restaurant
  shell([-53, 36], [-56, 46], [[-49, 43], [-62, 40]], 18);
  for (let i = 0; i < 18; i++) model.block([-34 + i * 0.1, deck - 0.6 - i * 0.6, 107 + i * 1.15], [84, 0.6, 1.4], { color: [182, 158, 138] }); // the great stair
  return model;
}

/** Pisa. The lean is given where it is placed. */
function pisa() {
  const model = new Model([226, 220, 204]), shade = [168, 160, 142];
  model.turned([[9.4, -3], [9.4, 0.4], [8.2, 0.5], [7.7, 0.6], [7.7, 10.6], [8.3, 10.9], [8.3, 11.6], [7.6, 11.7]], { sides: 60 });
  for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2, p = [Math.sin(a) * 7.8, 0, Math.cos(a) * 7.8]; model.turned([[0.42, 0.6], [0.36, 1], [0.34, 8], [0.5, 8.6]], { at: p, sides: 10 }); model.within({ turn: a + Math.PI / 15 }, () => model.block([0, 1.4, 7.66], [1.6, 6.2, 0.14], { color: shade })); }
  for (let level = 0; level < 6; level++) {
    const y = 11.7 + level * 5.95;
    model.turned([[6.3, y], [6.3, y + 5.2]], { sides: 48, color: shade });
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, r = 7.45; model.turned([[0.3, y], [0.19, y + 0.35], [0.17, y + 3.2], [0.34, y + 3.7]], { at: [Math.sin(a) * r, 0, Math.cos(a) * r], sides: 7 }); }
    for (let i = 0; i < 30; i++) for (let k = 0; k < 6; k++) { // round arches from column to column
      const point = (t) => { const a = ((i + t) / 30) * Math.PI * 2; return [a, y + 3.7 + Math.sin(Math.PI * t) * 0.78]; }, [a, ya] = point(k / 6), [b, yb] = point((k + 1) / 6), at = (angle, h, r = 7.62) => [Math.sin(angle) * r, h, Math.cos(angle) * r];
      model.flat([at(a, ya), at(b, yb), at(b, y + 5.0), at(a, y + 5.0)], [Math.sin(a), 0, Math.cos(a)]).flat([at(a, ya), at(b, yb), at(b, yb, 6.4), at(a, ya, 6.4)], [0, -1, 0]);
    }
    model.turned([[7.6, y + 4.9], [8.1, y + 5.15], [8.1, y + 5.65], [7.5, y + 5.95], [6, y + 5.95]], { sides: 60 });
  }
  const top = 47.4;
  model.turned([[5.9, top], [5.9, top + 1], [5.6, top + 1], [5.6, top + 6.6], [6.2, top + 7], [6.2, top + 7.7], [0, top + 8.4]], { sides: 48 });
  for (let i = 0; i < 12; i++) model.within({ turn: (i / 12) * Math.PI * 2 }, () => model.block([0, top + 1.5, 5.55], [i % 2 ? 1.1 : 1.7, i % 2 ? 2.8 : 4.2, 0.14], { color: [74, 68, 58] }));
  return model;
}

function stonehenge() {
  const c = new Clay([146, 142, 132], 0.12), model = new Model([146, 142, 132]);
  const worn = (seed) => ({ folds: (x, y, z) => 0.13 * noise(x * 1.1 + seed, y * 0.8, z * 1.1) + 0.05 * noise(x * 3.4, y * 3.4 + seed, z * 3.4), deep: 0.2, color: dim([150, 146, 134], 0.86 + 0.24 * Math.abs(Math.sin(seed * 5))) });
  const stone = (angle, r, [w, h, d], seed, lean = 0) => c.within({ at: [Math.sin(angle) * r, 0, Math.cos(angle) * r], turn: angle, nod: lean }, () => c.box([0, h / 2 - 0.4, 0], [w, h + 0.8, d], 0.34, worn(seed)));
  const lintel = (angle, r, y, [w, h, d], seed) => c.within({ at: [Math.sin(angle) * r, y, Math.cos(angle) * r], turn: angle }, () => c.box([0, h / 2, 0], [w, h, d], 0.26, { ...worn(seed), blend: 0.03 }));
  const step = (Math.PI * 2) / 30, standing = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 16, 21, 22, 23, 27, 28, 29];
  for (const i of standing) stone(i * step, 15, [2.1 - (i === 11 ? 0.8 : 0), i === 11 ? 2.6 : 4.2, 1.1], i + 1, i === 22 ? 0.06 : 0);
  for (const i of [0, 1, 4, 21, 28, 29]) lintel((i + 0.5) * step, 14.9, 4.15, [3.2, 0.8, 1], i + 40);
  for (const [i, h] of [[0, 6], [1, 6.4], [2, 7.2], [3, 6.4], [4, 6]]) { // the five great gates, open towards the front
    const middle = Math.PI + (i - 2) * 0.92, r = 7.4; for (const side of [-1, 1]) if (!(i === 2 && side < 0)) stone(middle + side * 0.19, r, [2.2, h, 1.2], i * 2 + side + 60); if (i !== 2 && i !== 4) lintel(middle, r, h - 0.1, [4.7, 1, 1.2], i + 80);
  }
  for (let i = 0; i < 20; i++) if (i % 5 !== 3) stone(i * 0.314 + 0.1, 11.6, [0.8, 1.2 + (i % 3) * 0.5, 0.6], i + 90, (i % 4) * 0.04);
  for (const [x, z, turn] of [[5, 11, 0.4], [-9, 9, 1.2], [-2, -3, 0.2], [12, -8, 0.9]]) c.within({ at: [x, 0.35, z], turn }, () => c.box([0, 0, 0], [3.8, 1, 1.4], 0.3, worn(x)));
  return model.add(c, 0.17);
}

function gatewayArch() {
  const model = new Model([186, 192, 196], METAL), A = 68.7672, L = 91.2; // the published curve, in feet: y = 693.8597 - 68.7672 cosh(0.0100333 x)
  const curve = (t) => { const x = L * (t * 2 - 1); return [x, 0.3048 * (693.8597 - A * Math.cosh((0.0100333 * x) / 0.3048))]; };
  return model.sheet((u, v) => {
    const [x, y] = curve(v), [x1, y1] = curve(Math.min(1, v + 1e-3)), [x0, y0] = curve(Math.max(0, v - 1e-3)), length = Math.hypot(x1 - x0, y1 - y0), out = [-(y1 - y0) / length, (x1 - x0) / length], wide = 16.5 - 11.3 * (1 - Math.abs(v * 2 - 1) ** 1.6);
    const corner = (k) => { const a = (k * Math.PI * 2) / 3; return [-Math.cos(a), Math.sin(a)]; }, side = u * 3, k = Math.min(2, Math.floor(side)), f = side - k, [p0, q0] = corner(k), [p1, q1] = corner(k + 1), p = (p0 + (p1 - p0) * f) * wide * 0.577, q = (q0 + (q1 - q0) * f) * wide * 0.577;
    return [x + out[0] * p, y + out[1] * p, q];
  }, 24, 90, { inwards: true });
}

function tokyoTower() {
  const model = new Model(ORANGE), half = (h) => 44 * Math.exp(-h / 88) + 2.4 * (1 - h / 333), leg = (h) => Math.max(3, 12.5 - h * 0.055), paint = (h) => (h < 150 ? ORANGE : [ORANGE, PALE][Math.floor((h - 150) / 26) % 2]);
  lattice(model, half, leg, 0, 145, 20, paint); lattice(model, half, () => 20, 152, 250, 26, paint); lattice(model, (h) => 1.6 - (h - 258) * 0.012, () => 9, 256, 318, 26, paint);
  for (const h of [38, 74, 108]) model.block([0, h, 0], [half(h) * 2.05, 1.6, half(h) * 2.05], { color: ORANGE });
  const glass = { color: [58, 74, 86], style: GLASS };
  for (const [y, w, h] of [[145, 26, 9], [249, 11, 6]]) { model.block([0, y, 0], [w, 1, w], { color: PALE }).block([0, y + h - 1, 0], [w + 0.6, 1.2, w + 0.6], { color: PALE }); for (let i = 0; i < 4; i++) model.within({ turn: (i * Math.PI) / 2 }, () => model.flat([[-w / 2, y + 1, w / 2 - 0.2], [w / 2, y + 1, w / 2 - 0.2], [w / 2, y + h - 1, w / 2 - 0.2], [-w / 2, y + h - 1, w / 2 - 0.2]], [0, 0, 1], { ...glass, uvs: [[0, 0], [w / 2, 0], [w / 2, 2], [0, 2]] })); }
  model.tube([[0, 318, 0], [0, 333, 0]], [0.8, 0.2]).block([0, -2, 0], [56, 20, 50], { color: [196, 192, 184] });
  return model;
}

function atomium() {
  const model = new Model([190, 196, 200], METAL), edge = 47.5, up = 11.2, balls = []; // a cube on its corner, with one more ball in the middle
  for (let i = 0; i < 8; i++) { // stand the diagonal upright
    const [a, b, c] = [i & 1, (i >> 1) & 1, i >> 2].map((value) => value * edge); balls.push([(a - b) / Math.SQRT2, up + (a + b + c) / Math.sqrt(3), (a + b - 2 * c) / Math.sqrt(6)]);
  }
  const middle = [0, up + (edge * Math.sqrt(3)) / 2, 0];
  for (const [x, y, z] of [...balls, middle]) model.turned(Array.from({ length: 19 }, (_, i) => [9.2 * Math.sin((i / 18) * Math.PI), -9.2 * Math.cos((i / 18) * Math.PI)]), { at: [x, y, z], sides: 36, paint: (angle, h) => (Math.abs(Math.sin(angle * 4)) < 0.05 || Math.abs(h) < 0.5 ? [120, 126, 130] : [192, 198, 202]) });
  for (let i = 0; i < 8; i++) { for (const bit of [1, 2, 4]) if (!(i & bit)) model.tube([balls[i], balls[i | bit]], 1.65, { sides: 14, color: [176, 180, 184] }); model.tube([balls[i], middle], 1.5, { sides: 14, color: [176, 180, 184] }); }
  model.turned([[14, -2], [14, 3.4], [15, 3.6], [15, 4.4], [0, 4.4]], { sides: 40, color: [204, 202, 196], style: STONE });
  for (let i = 1; i < 7; i++) if (balls[i][1] < 45) { const [x, y, z] = balls[i]; for (const side of [-1, 1]) model.tube([[x * 0.9, y - 6, z * 0.9], [x * 1.25 - z * 0.1 * side, 0, z * 1.25 + x * 0.1 * side]], 0.7, { sides: 8, color: [150, 154, 158] }); }
  return model;
}

export const monuments = { namsan, opera, pisa, stonehenge, gatewayArch, tokyoTower, atomium };
