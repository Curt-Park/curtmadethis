// Palaces and temples of East Asia: halls with curved tiled roofs, gates, pagodas and walls, built onto the footprints of the map.
import { Model, STONE } from "./clay.js";
import { palaces } from "./palaces.js";

const TILES = 12, LOOKS = {
  korea: { wall: 13, wood: [122, 66, 54], tiles: [84, 87, 92], ridge: [112, 113, 114], grand: [214, 210, 200], stone: [184, 177, 164], gable: [134, 92, 78], lift: 1, wallTiles: [92, 94, 98], plaster: [196, 184, 162] },
  china: { wall: 14, wood: [138, 66, 56], tiles: [178, 146, 92], ridge: [186, 154, 98], grand: [186, 154, 98], stone: [214, 210, 200], gable: [146, 76, 64], lift: 0.7, wallTiles: [178, 146, 92], plaster: [146, 84, 72] },
  japan: { wall: 15, wood: [104, 78, 58], tiles: [98, 100, 104], ridge: [84, 86, 90], grand: [84, 86, 90], stone: [168, 163, 152], gable: [214, 208, 196], lift: 0.6, wallTiles: [90, 92, 96], plaster: [222, 214, 196] },
};
const VERMILION = [164, 86, 66], BLUE = [76, 94, 124], GOLD = [196, 164, 96];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value)), smooth = (t) => t * t * (3 - 2 * t);

/** A bar with a square section along points; it sits on the roof. */
function bar(model, points, wide, high, color) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], [dx, dz] = [b[0] - a[0], b[2] - a[2]], length = Math.hypot(dx, dz) || 1, nx = (-dz / length) * wide * 0.5, nz = (dx / length) * wide * 0.5;
    const at = (p, side, up) => [p[0] + nx * side, p[1] + up, p[2] + nz * side];
    for (const side of [1, -1]) model.flat([at(a, side, -0.12), at(b, side, -0.12), at(b, side, high), at(a, side, high)], [nx * side, 0, nz * side], { color });
    model.flat([at(a, -1, high), at(b, -1, high), at(b, 1, high), at(a, 1, high)], [0, 1, 0], { color });
  }
  for (const [end, other] of [[points[0], points[1]], [points.at(-1), points.at(-2)]]) { // both ends
    const [dx, dz] = [end[0] - other[0], end[2] - other[2]], length = Math.hypot(dx, dz) || 1, nx = (-dz / length) * wide * 0.5, nz = (dx / length) * wide * 0.5;
    model.flat([[end[0] - nx, end[1] - 0.12, end[2] - nz], [end[0] + nx, end[1] - 0.12, end[2] + nz], [end[0] + nx, end[1] + high, end[2] + nz], [end[0] - nx, end[1] + high, end[2] - nz]], [dx, 0, dz], { color });
  }
}

/**
 * A tiled roof over the rectangle ±A, ±B whose eaves are at `y`. `turn`: how far up the hips go before the gable starts (0 gabled, 0.5 hip-and-gable, 1 hipped).
 * `stop` below 1 leaves the middle open for the storey above.
 */
function roof(model, A, B, y, { rise, lift, turn, stop = 1, look, grand, tone, inner }) {
  const X = (t) => A - B * Math.min(t, turn), up = (t) => rise * (0.42 * t + 0.58 * t * t), across = clamp(Math.ceil(A / 1.5), 6, 20) * 2, high = B > 5 ? 8 : 5, tiles = { style: TILES, color: tone ?? look.tiles };
  const corner = (u, t) => lift * Math.abs(u) ** 4.5 * (1 - t) ** 2, ends = (u) => 0.16 * lift * u * u;
  const long = (side) => (u, t) => { u = u * 2 - 1; return [u * X(t), y + up(t) + (turn ? corner(u, t) : corner(u, t) * 0.35) + ends(u) * t, side * B * (1 - t)]; };
  const short = (side) => (u, t) => { u = u * 2 - 1; t = Math.min(t, turn); return [side * (A - B * t), y + up(t) + corner(u, t), u * B * (1 - t)]; };
  const middle = [0, y - B, 0];
  for (const side of [1, -1]) {
    const point = long(side), end = short(side), low = Math.min(turn, stop);
    model.sheet((u, v) => point(u, v * stop), across, high, { ...tiles, around: middle, map: (u, v) => [1000 + point(u, v * stop)[0], v * stop * Math.hypot(B, rise)] });
    if (low) model.sheet((u, v) => end(u, v * low), clamp(Math.ceil(B / 1.5), 4, 14) * 2, Math.max(2, Math.round(high * low)), { ...tiles, around: middle, map: (u, v) => [1000 + end(u, v * low)[2], v * low * Math.hypot(B, rise)] });
    for (const [edge, count, reach] of [[(u) => point(u, 0), across, (u) => [clamp((u * 2 - 1) * A, -inner[0], inner[0]), side * inner[1]]], ...(turn ? [[(u) => end(u, 0), 12, (u) => [side * inner[0], clamp((u * 2 - 1) * B, -inner[1], inner[1])]]] : [])]) {
      model.sheet((u, v) => { const [px, py, pz] = edge(u); return [px, py - v * 0.24, pz]; }, count, 1, { around: middle, color: tiles.color.map((value) => value * 0.62) }); // the thick edge
      model.sheet((u, v) => { const [px, py, pz] = edge(u), [qx, qz] = reach(u); return [px + (qx - px) * v, py - 0.24 + (inner[2] - py + 0.24) * v, pz + (qz - pz) * v]; }, count, 1, { around: [0, y + 40, 0], style: look.wall, color: look.wood, map: (u, v) => { const [px, , pz] = edge(u); return [1000 + (reach === undefined ? 0 : Math.abs(pz) === B ? px : pz), 2.05 + v * 0.9]; } }); // rafters
    }
  }
  const pale = grand ? look.grand : look.ridge, thick = clamp(B * 0.05, 0.22, 0.62), tall = clamp(B * 0.055, 0.2, 0.62), steps = (from, to, count, make) => Array.from({ length: count + 1 }, (_, i) => make(from + ((to - from) * i) / count));
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    if (turn) bar(model, steps(0.02, Math.min(turn, stop), 5, (t) => { const p = short(sx)((sz + 1) / 2, t); return p; }), thick, tall, pale); // over the hips
    if (turn < 1 && stop === 1) bar(model, steps(turn, 1, 4, (t) => long(sz)((sx + 1) / 2, t)), thick, tall, pale); // down the gable
  }
  if (stop < 1) return;
  if (X(1) > 0.3) bar(model, steps(0, 1, 8, (u) => long(1)(u, 1)), thick * 1.35, tall * 1.7, pale);
  for (const side of [1, -1]) {
    const top = long(1)((side + 1) / 2, 1), x = side * (X(1) - (turn ? 0.3 : 0.7));
    if (B > 4) model.block([top[0] - side * thick, top[1], 0], [thick * 1.9, tall * 3, thick * 1.7], { top: 0.7, color: pale });
    if (turn < 1) { const line = steps(1, turn, 5, (t) => [B * (1 - t) * 0.97, y + up(t) - 0.1]); model.flat([[x, line[0][1], 0], ...line.slice(1).map(([z, h]) => [x, h, z]), ...line.slice(1).reverse().map(([z, h]) => [x, h, -z])], [side, 0, 0], { color: look.gable, style: STONE }); }
  }
}

/** Only the roof of a hall, for a newer building that wears one: a model whose walls end at height 0. `a`, `b`: half its length and width. */
export function tiledRoof(country, a, b, rise, tone) {
  const look = LOOKS[country] ?? LOOKS.korea, model = new Model(look.stone), B = b, A = a;
  roof(model, A, B, 0, { rise, lift: Math.min(1.6, B * 0.09) * look.lift, turn: country === "china" ? 1 : 0.52, look: { ...look, ...(tone && { ridge: tone.map((value) => value * 0.82), gable: [206, 200, 188] }) }, grand: false, tone, inner: [A * 0.94, B * 0.92, -0.1] });
  return model;
}

/** Walls with doors between columns, and the painted brackets above. */
function storey(model, a, b, y, h, brackets, look, columns) {
  const wall = { style: look.wall, color: look.wood };
  for (const [half, off, along] of [[a, b, 0], [b, a, Math.PI / 2]]) {
    let bays = Math.max(1, Math.round((half * 2) / 3.1)); if (!along && bays % 2 === 0) bays++;
    for (const flip of [0, Math.PI]) model.within({ turn: along + flip }, () => {
      model.flat([[-half, y, off], [half, y, off], [half, y + h, off], [-half, y + h, off]], [0, 0, 1], { ...wall, uvs: [[0, 0], [bays, 0], [bays, 1], [0, 1]].map(([u, v]) => [u + 0.001, v * 0.998 + 0.001]) });
      const modules = Math.max(2, Math.round(half * 2 / 1.05)), out = brackets * 0.75;
      model.flat([[-half, y + h, off], [half, y + h, off], [half + out, y + h + brackets, off + out], [-half - out, y + h + brackets, off + out]], [0, -0.5, 1], { ...wall, uvs: [[0, 1.01], [modules, 1.01], [modules, 1.99], [0, 1.99]] });
      if (columns) for (let i = 0; i < bays; i++) model.tube([[-half + (i / bays) * half * 2, y - 0.05, off + 0.04], [-half + (i / bays) * half * 2, y + h * 0.99, off + 0.04]], clamp(b * 0.045, 0.14, 0.42), { sides: 8, color: look.wood });
    });
  }
}

function terrace(model, a, b, levels, step, look, spread = 1.9) { // stone platforms with railings and stairs
  for (let i = 0; i < levels; i++) {
    const out = (levels - i) * spread + 2, y = i * step, top = y + step, w = a + out, d = b + out + 1.5;
    model.block([0, i ? y : -3, 0], [w * 2, i ? step : step + 3, d * 2], { color: look.stone }).block([0, top - 0.22, 0], [w * 2 + 0.4, 0.22, d * 2 + 0.4], { color: look.stone.map((value) => value * 1.06) });
    for (const turn of [0, 1, 2, 3]) model.within({ turn: (turn * Math.PI) / 2 }, () => {
      const [half, off] = turn % 2 ? [d, w] : [w, d], count = Math.round(half / 1.3);
      for (let k = -count; k <= count; k++) if (turn % 2 || Math.abs((k / count) * half) > 3.2) model.block([(k / count) * half, top, off - 0.25], [0.26, 1.05, 0.26], { color: look.stone });
      for (const side of [-1, 1]) { const from = turn % 2 ? 0 : 3.2; model.block([side * (from + half) / 2, top + 0.62, off - 0.25], [half - from, 0.16, 0.16], { color: look.stone }); }
      if (turn % 2 === 0) for (let k = 0; k < 6; k++) model.block([0, y - (i ? 0 : 0.4), off + 0.3 + k * 0.42], [5.6, step * (1 - k / 6), 0.44], { color: look.stone.map((value) => value * (0.94 + (k % 2) * 0.05)) });
    });
  }
  return levels * step;
}

/** One building on a rectangle of the map, long side along x, front towards +z. */
function hall(model, long, short, { look, shape, tiers = 1, grand = false, terraces = 0, gate = 0, tone, corridor = false }) {
  const A = long / 2, B = short / 2, over = clamp(B * 0.3, 0.55, 2.7), lift = clamp(0.16 + B * 0.13, 0.25, 1.7) * look.lift, turn = shape === "gabled" ? 0 : shape === "hipped" || shape === "pyramidal" || A < B * 1.12 ? 1 : 0.5;
  let a = A - over, b = B - over, y;
  if (gate) { // a stone base with arched ways through, as in a city gate
    const d = b + 1.6, w = a + 2.4; y = gate;
    model.block([0, -3, 0], [w * 2 + 1.2, gate + 3, d * 2 + 1.2], { top: 0.965, color: look.stone }).block([0, gate - 0.1, 0], [w * 2 + 0.7, 0.9, d * 2 + 0.7], { color: look.stone.map((value) => value * 0.86) });
    for (const x of w > 13 ? [-w * 0.46, 0, w * 0.46] : [0]) for (const flip of [0, Math.PI]) model.within({ at: [x, 0, 0], turn: flip }, () => { const r = x ? 1.9 : 2.4, base = gate * 0.42; model.flat([[-r, 0, 0], [r, 0, 0], ...Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * Math.PI) * r, base + Math.sin((i / 10) * Math.PI) * r, 0])].map(([px, py]) => [px, py, d + 0.62 - (py / gate) * 0.02 * d]), [0, 0, 1], { color: [46, 40, 36] }); });
  } else y = terraces ? terrace(model, a, b, terraces, short > 25 ? 1.5 : 0.95, look, short > 25 ? 3.4 : 1.9) : 0;
  const base = clamp(0.35 + b * 0.09, 0.4, 1.3);
  model.block([0, gate || terraces ? y : -2.5, 0], [(a + over * 0.6) * 2, base + (gate || terraces ? 0 : 2.5), (b + over * 0.6) * 2], { color: look.stone });
  if (!corridor && !gate) for (let k = 0; k < 3; k++) model.block([0, y, b + over * 0.6 + 0.2 + k * 0.36], [Math.min(4.4, a), base * (1 - (k + 0.3) / 3.4), 0.4], { color: look.stone });
  y += base;
  const column = clamp(2.2 + b * 0.3, 2.3, 5.8) * (grand ? 1.12 : 1);
  for (let tier = 0; tier < tiers; tier++) {
    const last = tier === tiers - 1, h = tier ? column * (tiers > 2 ? 0.5 : 0.42) : column, brackets = clamp(b * 0.13, 0.28, 1.35), eaves = y + h + brackets * 0.75, half = [a + over, b + over], rise = (half[1] * 0.66 + 0.3) * (tone === "bark" ? 0.9 : 1);
    storey(model, a, b, y, h, brackets, look, b > 2.2 && !tier);
    const stop = last ? 1 : clamp((over + (tiers > 2 ? 0.12 : 0.2) * b) / half[1], 0.2, 0.75);
    roof(model, ...half, eaves, { rise: last ? rise : rise * 0.92, lift, turn: last ? turn : 1, stop, look, grand, tone: Array.isArray(tone) ? tone : undefined, inner: [a + brackets * 0.7, b + brackets * 0.7, y + h + brackets] });
    if (last) { if (tiers > 2) { const top = eaves + rise; model.tube([[0, top - 0.4, 0], [0, top + b * 1.5, 0]], [0.16, 0.06], { color: [96, 92, 80] }); for (let k = 0; k < 7; k++) model.turned([[0.1, 0], [0.5 - k * 0.035, 0.06], [0.1, 0.14]], { at: [0, top + 0.5 + k * b * 0.13, 0], sides: 12, color: [96, 92, 80] }); } break; }
    y = eaves + rise * 0.92 * (0.42 * stop + 0.58 * stop * stop) - 0.1;
    a = half[0] - half[1] * stop; b = half[1] * (1 - stop);
  }
}

const KEEP = /天守|城$|城跡$|櫓$|\bCastle$/;
/** A Japanese castle keep: a base of sloping stone, white storeys that get smaller, a tiled roof around each, little gables in between. */
function keep(model, long, short, height, dark) {
  const look = { ...LOOKS.japan, wall: STONE, wood: dark ? [58, 54, 52] : [226, 222, 212], gable: dark ? [58, 54, 52] : [226, 222, 212] }, tiers = clamp(Math.round(height / 6.6), 1, 5), base = tiers > 2 ? height * 0.2 : 1.4, over = clamp(short * 0.055, 0.8, 1.7);
  let a = long / 2 - over, b = short / 2 - over, y = base; const step = (height - base) / (tiers + 0.55);
  model.block([0, -4, 0], [(a + base * 0.42) * 2, base + 4, (b + base * 0.42) * 2], { top: 1 - (base * 0.84) / (Math.max(a, b) * 2 + base), color: [150, 146, 138] });
  for (let tier = 0; tier < tiers; tier++) {
    const last = tier === tiers - 1, h = step * (last ? 0.72 : 0.62), shrink = last ? 0 : Math.min(a, b) * 0.2, half = [a + over, b + over], rise = last ? half[1] * 0.72 : step * 0.5;
    model.block([0, y, 0], [a * 2, h + 0.3, b * 2], { color: look.wood });
    for (const [side, off, along] of [[a, b, 0], [b, a, Math.PI / 2]]) for (const flip of [0, Math.PI]) model.within({ turn: along + flip }, () => { const n = Math.max(2, Math.round(side / 2.1)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * side * 1.7; model.block([x, y + h * 0.36, off], [0.85, h * 0.34, 0.12], { color: [44, 40, 38] }); for (const bar of [-0.22, 0, 0.22]) model.block([x + bar, y + h * 0.36, off + 0.05], [0.09, h * 0.34, 0.1], { color: look.wood }); } });
    if (last) { roof(model, ...half, y + h, { rise, lift: 0.5, turn: 0.5, look, inner: [a, b, y + h] }); for (const s of [1, -1]) model.block([s * (half[0] - half[1] * 0.5), y + h + rise, 0], [0.3, 1.5, 0.5], { top: 0.4, color: [188, 158, 88] }); break; } // the two golden fish
    const stop = clamp((over + shrink) / half[1], 0.15, 0.7); roof(model, ...half, y + h, { rise: rise / (0.42 * stop + 0.58 * stop * stop), lift: 0.5, turn: 1, stop, look, inner: [a, b, y + h] });
    if (tier < tiers - 1 && tiers > 2) for (const flip of [0, Math.PI]) model.within({ turn: flip + (tier % 2 ? Math.PI / 2 : 0) }, () => { const off = tier % 2 ? half[0] : half[1], w = Math.min(a, b) * 0.62, top = y + h + step * 0.72, low = y + h + 0.15; for (const s of [1, -1]) model.flat([[s * w, low, off * 0.98], [0, top, off * 0.98], [0, top, off * 0.5], [s * w, low, off * 0.5]], [s * 0.6, 0.8, 0], { style: TILES, color: look.tiles, uvs: [[0, 0], [0, 4], [3, 4], [3, 0]] }); model.flat([[-w * 0.86, low, off * 0.95], [w * 0.86, low, off * 0.95], [0, top - 0.25, off * 0.95]], [0, 0, 1], { color: look.gable }); }); // a gable in the slope
    y += step; a -= shrink; b -= shrink;
  }
}

/** The round Hall of Prayer in Beijing: three round roofs, one above the other. */
function roundHall(model, radius, look) {
  let y = 0, r = radius * 0.8;
  for (let i = 0; i < 3; i++) { // round marble terraces
    const out = radius + 15 - i * 4.5, top = (y += 1.8);
    model.turned([[out, i ? top - 1.8 : -3], [out, top - 0.25], [out + 0.3, top - 0.2], [out + 0.3, top], [0, top]], { sides: 72 });
    for (let k = 0; k < 64; k++) { const angle = (k / 64) * Math.PI * 2; model.block([Math.sin(angle) * (out - 0.3), top, Math.cos(angle) * (out - 0.3)], [0.3, 1.1, 0.3]); }
    model.turned([[out - 0.15, top + 0.65], [out - 0.15, top + 0.85], [out - 0.45, top + 0.85]], { sides: 72 });
    for (let turn = 0; turn < 4; turn++) model.within({ turn: (turn * Math.PI) / 2 }, () => { for (let k = 0; k < 6; k++) model.block([0, top - 1.8, out + 0.2 + k * 0.5], [6, 1.8 * (1 - k / 6), 0.52]); });
  }
  for (let tier = 0; tier < 3; tier++) {
    const h = tier ? 2.2 : 5.4, out = r + 3.2, rise = tier === 2 ? r * 1.05 + 2.5 : 3.4;
    model.turned([[r, y], [r, y + h]], { sides: 48, style: look.wall, color: look.wood, grid: (angle, py) => [(angle / 6.2832) * 24 + 0.001, ((py - y) / h) * 0.998 + 0.001] }).turned([[r, y + h], [r + 0.9, y + h + 1]], { sides: 48, style: look.wall, color: look.wood, grid: (angle, py) => [(angle / 6.2832) * 60, 1.01 + (py - y - h) * 0.98] });
    model.turned([[r + 0.9, y + h + 1], [out, y + h + 0.6], [out, y + h + 0.95]], { sides: 48, color: BLUE.map((value) => value * 0.7) });
    const inner = tier === 2 ? 0.3 : r * 0.78, curve = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [out + (inner - out) * t, y + h + 0.95 + rise * (0.42 * t + 0.58 * t * t)]; });
    model.turned(curve, { sides: 64, style: TILES, color: BLUE, grid: (angle, py) => [1000 + angle * out, py] });
    y += h + 0.95 + rise - 0.4; r *= 0.78;
  }
  model.turned([[0.5, y], [0.9, y + 0.7], [0.5, y + 1.3], [0.75, y + 1.9], [0, y + 2.8]], { sides: 16, color: [222, 170, 70] });
}

const cross = (ring) => ring.reduce((sum, [x, z], i) => { const [px, pz] = ring[(i + ring.length - 1) % ring.length]; return sum + px * z - x * pz; }, 0) / 2;
const holds = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit; } return hit; };

/** Cuts a footprint with square corners into straight wings: [{ x, z, turn, long, short }]. Wings may cross at the corners. */
export function wings(rings) {
  const [outer] = rings; let best = [0, 0];
  const angles = new Map(); // the direction most of the walls run in
  outer.forEach(([x, z], i) => { const [px, pz] = outer[(i + 1) % outer.length], length = Math.hypot(px - x, pz - z), angle = ((Math.atan2(pz - z, px - x) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), key = Math.round(angle / 0.05) % 31; const sum = (angles.get(key)?.[0] ?? 0) + length; angles.set(key, [sum, length > (angles.get(key)?.[2] ?? 0) ? angle : angles.get(key)?.[1] ?? angle, Math.max(length, angles.get(key)?.[2] ?? 0)]); });
  for (const [sum, angle] of angles.values()) if (sum > best[0]) best = [sum, angle];
  const c = Math.cos(best[1]), s = Math.sin(best[1]), flat = rings.map((ring) => ring.map(([x, z]) => [x * c + z * s, z * c - x * s]));
  const lines = (axis) => { const all = flat.flat().map((point) => point[axis]).sort((p, q) => p - q), kept = []; for (const value of all) if (!kept.length || value - kept.at(-1) > 1.3) kept.push(value); else if (value === all.at(-1)) kept[kept.length - 1] = value; return kept; };
  let xs = lines(0), zs = lines(1);
  if (xs.length > 26 || zs.length > 26) { const span = (all) => [all[0], all.at(-1)]; xs = span(xs); zs = span(zs); }
  const full = xs.slice(1).map((x, i) => zs.slice(1).map((z, j) => { const px = (x + xs[i]) / 2, pz = (z + zs[j]) / 2; return xs.length === 2 && zs.length === 2 ? true : holds(flat[0], px, pz) && !flat.slice(1).some((hole) => holds(hole, px, pz)); })), done = full.map((column) => column.map((value) => !value)), found = [];
  for (let guard = 0; guard < 14; guard++) {
    let top = null;
    for (let i0 = 0; i0 < full.length; i0++) for (let j0 = 0; j0 < full[0].length; j0++) {
      if (!full[i0][j0]) continue;
      let j1 = full[0].length;
      for (let i1 = i0; i1 < full.length && full[i1][j0]; i1++) { // the biggest block from this corner
        let fresh = 0; for (let j = j0; j < j1; j++) if (!full[i1][j]) { j1 = j; break; }
        for (let i = i0; i <= i1; i++) for (let j = j0; j < j1; j++) if (!done[i][j]) fresh += (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]);
        const long = Math.max(xs[i1 + 1] - xs[i0], zs[j1] - zs[j0]); if (fresh > 6 && (!top || fresh + long * 0.5 > top.score)) top = { score: fresh + long * 0.5, i0, i1, j0, j1 };
      }
    }
    if (!top) break;
    for (let i = top.i0; i <= top.i1; i++) for (let j = top.j0; j < top.j1; j++) done[i][j] = true;
    const u = (xs[top.i0] + xs[top.i1 + 1]) / 2, v = (zs[top.j0] + zs[top.j1]) / 2, w = xs[top.i1 + 1] - xs[top.i0], d = zs[top.j1] - zs[top.j0];
    if (Math.min(w, d) > 1.6) found.push({ x: u * c - v * s, z: v * c + u * s, turn: best[1] + (d > w ? Math.PI / 2 : 0), long: Math.max(w, d), short: Math.min(w, d) });
  }
  return found;
}

const DOUBLE = /근정전|인정전|광화문|흥례문|근정문|돈화문|홍화문|숭례문|흥인지문|팔달문|장안문|화엄사 각황전|太和殿|保和殿|乾清宫|坤宁宫|皇极殿|午门|太和门|神武门|东华门|西华门|端门|天安门|正阳门|享殿|慈宁宫|体仁阁|弘义阁|宝蔵門|大仏殿|南大門|楼門|三門|應天門|応天門|경회루|규장각|주합루/;
const GRAND = /근정전|인정전|중화전|명정전|^정전$|대웅전|太和殿|中和殿|保和殿|乾清宫|坤宁宫|皇极殿|享殿|大仏殿|本殿/;
const GATE = /^(광화문|숭례문|흥인지문|팔달문|장안문|창룡문|화서문|신무문|영추문|건춘문|午门|神武门|东华门|西华门|天安门|端门|正阳门)/;
const MODERN = /박물관|미술관|기념관|화장실|주차|안내|매표|카페|식당|센터|빌딩|학교|사무|병원|석조전|중명전|정관헌|돈덕전|대온실|museum|toilet|office|トイレ|病院|会館|駐車|博物馆|卫生间|学校|検察|检察院|办公|城墙|城牆|성벽/i;
const TEMPLE = /대웅전|극락전|비로전|관음전|무설전|명부전|산신각|범종각|일주문|천왕문|적멸보궁|대적광전|殿$|堂$|塔$|門$|门$|阁$|閣$|楼$|鐘楼|宫$|宮$|亭$/;

/** The palace grounds near a place, in metres from it. `locate` turns longitude and latitude into metres. */
export function groundsNear(locate, reach) {
  return palaces.map((palace) => {
    const path = (list) => { const points = []; for (let i = 0; i < list.length; i += 2) points.push(locate(palace.lon + list[i] / 1e6, palace.lat + list[i + 1] / 1e6)); return points; };
    if (Math.max(...locate(palace.lon, palace.lat).map(Math.abs)) > reach) return null;
    const area = path(palace.area), xs = area.map(([x]) => x), zs = area.map(([, z]) => z);
    const main = palace.main && locate(palace.lon + palace.main[0] / 1e6, palace.lat + palace.main[1] / 1e6);
    return { ...palace, main, area, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs), walls: palace.walls.map(([height, ...list]) => ({ height, points: path(list) })) };
  }).filter(Boolean);
}
/** A big nameless outline inside a Chinese palace is the marble terrace that its halls stand on. */
export const isDeck = (name, area, corners, ground) => !name && ground?.style === "china" && !!ground.court && area > 3000 && corners >= 16;
export const within = (grounds, x, z) => grounds.find(({ area, west, east, north, south }) => x > west && x < east && z > north && z < south && holds(area, x, z));

const COUNTRIES = [["korea", 125.5, 33, 129.6, 43], ["japan", 129.5, 30, 146, 46], ["japan", 122, 24, 129.5, 30], ["china", 97, 21, 125.5, 46]];
export const countryOf = (lon, lat) => COUNTRIES.find(([, west, south, east, north]) => lon > west && lon < east && lat > south && lat < north)?.[0];

/** Gates worth a visit of their own: [name, latitude, longitude, facing in degrees from north, height]. */
export const gates = [
  ["Gwanghwamun Gate", 37.57602, 126.97683, 180], ["Sungnyemun Gate", 37.55999, 126.97536, 180], ["Heunginjimun Gate", 37.57116, 127.00957, 90], ["Paldalmun Gate", 37.27768, 127.01675, 180], ["Janganmun Gate", 37.28892, 127.01418, 0], ["Meridian Gate", 39.91228, 116.39102, 180, 62],
];
export const isGate = (name) => !!name && GATE.test(name);

/** What kind of hall stands on a footprint, or null for an ordinary building. */
export function hallKind(name, kind, area, ground, country, nearShrine) {
  if (country === "japan" && name && KEEP.test(name) && area > 30 && area < 4000 && !/駅|公園|ホテル|資料|売/.test(name)) return { name, country, place: "", isKeep: true };
  if (!country || area < 5 || area > 9000 || (name && MODERN.test(name) && !(ground?.court && area < 700))) return null; // even the ticket office of a palace has a tiled roof
  if (!ground && !["temple", "shrine"].includes(kind) && !(name && GATE.test(name)) && !(nearShrine && name && TEMPLE.test(name))) return null;
  if (["roof", "warehouse", "toilets", "service", "office", "retail"].includes(kind) && !ground) return null;
  return { name: name ?? "", country: ground?.style ?? country, place: ground?.name ?? "" };
}

/** Builds the halls on one footprint. Returns models with their middle: [{ model, x, z }]. */
export function buildHall({ rings, properties, hall: { name, country, place, onDeck }, area }, facing) {
  const red = /Heian|Fushimi|Kiyomizu/.test(place) || /稲荷|八幡/.test(name), look = { ...LOOKS[country], ...(red && { wood: VERMILION }), ...(/^(金閣|舎利殿)/.test(name) && place === "Kinkaku-ji" && { wood: GOLD, stone: GOLD }) }, parts = wings(rings), whole = parts.length ? Math.max(...parts.map((part) => part.long * part.short)) : 0;
  if (/祈年殿/.test(name)) { const [outer] = rings, x = outer.reduce((sum, point) => sum + point[0], 0) / outer.length, z = outer.reduce((sum, point) => sum + point[1], 0) / outer.length, model = new Model(look.stone); roundHall(model, Math.sqrt(area / Math.PI) * 0.8, look); return [{ model, x, z }]; }
  if (properties && KEEP.test(name) && country === "japan") return parts.filter((part) => part.long * part.short > whole * 0.2).map(({ x, z, turn, long, short }) => { const model = new Model([150, 146, 138]), isMain = long * short === whole, tall = /櫓$/.test(name) ? Math.min(13, short * 0.9) : Math.max(properties.height ?? 0, Math.min(40, short * 1.25)); model.within({ turn: -turn }, () => keep(model, long, short, isMain ? tall : tall * 0.5, /松本|岡山|熊本|広島|天守閣/.test(name) && !/大阪|名古屋/.test(name))); return { model, x, z }; });
  return parts.map(({ x, z, turn, long, short }) => {
    const model = new Model(look.stone), main = long * short === whole, slim = long > short * 4.2, isPagoda = /塔$|탑$|pagoda/i.test(name) && long < short * 1.3 && long < 24;
    const grand = main && GRAND.test(name) && short > 9, tone = place === "Temple of Heaven" ? BLUE : undefined;
    let front = -turn; const target = facing(x, z); // the long side that looks to the yard or the south
    if (Math.cos(front) * target[1] + Math.sin(front) * target[0] < 0) front += Math.PI;
    model.within({ turn: front }, () => hall(model, long, short, {
      look, grand, tone, corridor: slim, shape: isPagoda ? "pyramidal" : properties.roof_shape === "hipped" && main ? "hipped" : slim || !main || (short < 7.5 && !/문$|门$|門$/.test(name)) ? "gabled" : country === "china" && grand ? "hipped" : "both",
      tiers: isPagoda ? (/五|오층|5/.test(name) || properties.height > 30 ? 5 : 3) : main && (DOUBLE.test(name) || short > 21) && short > 6 ? 2 : 1, terraces: grand && !onDeck ? 2 : 0, gate: main && GATE.test(name) ? clamp(short * 0.42, 5, country === "china" ? 11 : 7.5) : 0,
    }));
    return { model, x, z };
  });
}

/** A garden or palace wall: stone or plaster below, a little tiled roof on top. `heightAt` is the ground. */
export function wall(model, points, height, style, heightAt, fort) {
  const look = LOOKS[style], thick = fort ? 1.8 : clamp(height * 0.24, 0.5, 1.1), cap = thick * 0.5 + 0.34, roofed = 0.42 + thick * 0.2;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]], length = Math.hypot(bx - ax, bz - az), count = Math.max(1, Math.ceil(length / 14)), nx = -(bz - az) / (length || 1), nz = (bx - ax) / (length || 1);
    if (length < 0.4) continue;
    for (let k = 0; k < count; k++) {
      const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t], [p, q] = [at(k / count), at((k + 1) / count)], [yp, yq] = [heightAt(...p), heightAt(...q)], along = [(k / count) * length, ((k + 1) / count) * length];
      const spot = ([x, z], y, off) => [x + nx * off, y, z + nz * off];
      for (const side of [1, -1]) {
        model.flat([spot(p, yp - 1.5, side * thick / 2), spot(q, yq - 1.5, side * thick / 2), spot(q, yq + height, side * thick / 2), spot(p, yp + height, side * thick / 2)], [nx * side, 0, nz * side], { color: style === "korea" && height >= 3.5 ? look.stone : look.plaster, uvs: along.concat([along[1], along[0]]).map((value, n) => [0.01 + value / 4, n > 1 ? 1 : 0]) });
        if (fort) { // battlements instead of tiles
          if (side > 0) model.flat([spot(p, yp + height, thick / 2), spot(q, yq + height, thick / 2), spot(q, yq + height, -thick / 2), spot(p, yp + height, -thick / 2)], [0, 1, 0], { color: look.stone });
          else for (let s = 0; s < (along[1] - along[0]) / 3.2; s++) { const t = (along[0] + s * 3.2 + 1.4) / length, [x, z] = at(Math.min(1, t)); model.within({ at: [x, heightAt(x, z) + height - 0.3, z], turn: Math.atan2(nx, nz) }, () => model.block([0, 0, thick * 0.32], [2.5, 1.35, 0.5], { color: look.stone })); }
          continue;
        }
        model.flat([spot(p, yp + height - 0.05, side * cap), spot(q, yq + height - 0.05, side * cap), spot(q, yq + height + roofed, 0), spot(p, yp + height + roofed, 0)], [nx * side * roofed, cap, nz * side * roofed], { style: TILES, color: look.wallTiles, uvs: [[1000 + along[0], 0], [1000 + along[1], 0], [1000 + along[1], 1], [1000 + along[0], 1]] });
      }
    }
  }
}
