// Bridges. Every bridge of the map gets a real deck that climbs from its banks, with piers, railings and lanes; the famous ones also get their towers, cables and arches.
import { Clay, METAL, Model, smooth, STEEL } from "./clay.js";

export const ROAD = 18;
const CONCRETE = [176, 172, 164], ASPHALT = [92, 93, 97], SLOPE = 0.05;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value)), mix = (a, b, t) => a + (b - a) * t, dim = (color, by) => color.map((value) => value * by);

/** Cuts a line to a box; returns the pieces inside, points as [x, z]. */
export function clipLine(points, size) {
  const pieces = []; let piece = null;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]]; let from = 0, to = 1;
    for (const [start, way] of [[ax, bx - ax], [az, bz - az]]) {
      if (Math.abs(way) < 1e-9) { if (start < 0 || start > size) to = -1; continue; }
      const [p, q] = [-start / way, (size - start) / way]; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q));
    }
    if (from >= to) { piece = null; continue; }
    const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
    if (!piece || from > 0) pieces.push((piece = [at(from)]));
    piece.push(at(to));
    if (to < 1) piece = null;
  }
  return pieces;
}

/**
 * Knows how high every bridge near a place is. lines = [{ kind, layer, points: [[x, z], …], open: [is the first end cut by the map tile, is the last] }], all in metres from the place.
 * `groundAt(x, z)`; `shoreAway(x, z)`: metres of water between a point and the nearest land, 0 on land; `famous`: from `famousNear`.
 */
export function makeDecks(lines, groundAt, shoreAway, famous) {
  const parent = lines.map((_, i) => i), root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; }, joints = new Map(), REACH = 9, key = (x, z) => `${Math.round(x / REACH)}/${Math.round(z / REACH)}`;
  lines.forEach(({ points, layer }, i) => [points[0], points.at(-1)].forEach(([x, z], end) => { const at = `${key(x, z)}`; joints.has(at) ? joints.get(at).push([i, end, x, z, layer]) : joints.set(at, [[i, end, x, z, layer]]); }));
  const near = ([x, z]) => { const found = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) found.push(...(joints.get(`${Math.round(x / REACH) + i}/${Math.round(z / REACH) + j}`) ?? []).filter((joint) => Math.hypot(joint[2] - x, joint[3] - z) < REACH)); return found; };
  const loose = [];
  lines.forEach((line, i) => [line.points[0], line.points.at(-1)].forEach((point, end) => {
    const others = near(point).filter(([other]) => other !== i);
    for (const [other] of others) parent[root(other)] = root(i);
    if (!others.length && !line.open[end]) loose.push([i, point]);
  }));
  const groups = new Map(), of = (i) => { const id = root(i); if (!groups.has(id)) groups.set(id, { ends: [], long: 0 }); return groups.get(id); };
  lines.forEach(({ points }, i) => { of(i).long = Math.max(of(i).long, 0) + points.reduce((sum, [x, z], k) => (k ? sum + Math.hypot(x - points[k - 1][0], z - points[k - 1][1]) : 0), 0); });
  const low = (x, z) => Math.min(groundAt(x, z), groundAt(x + 26, z), groundAt(x - 26, z), groundAt(x, z + 26), groundAt(x, z - 26));
  for (const [i, [x, z]] of loose) if (shoreAway(x, z) < 20) of(i).ends.push([x, z, groundAt(x, z)]); // an end above water is only a gap in the map
  const cells = new Map(), CELL = 120; // to find the line that a piece of road belongs to
  lines.forEach(({ points }, i) => { for (let k = 1; k < points.length; k++) { const [[ax, az], [bx, bz]] = [points[k - 1], points[k]], steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 60) || 1; for (let s = 0; s <= steps; s++) { const at = `${Math.floor(mix(ax, bx, s / steps) / CELL)}/${Math.floor(mix(az, bz, s / steps) / CELL)}`; if (!cells.has(at)) cells.set(at, new Set()); cells.get(at).add(i); } } });
  const lineAt = (x, z, layer) => {
    let best = null, away = 16;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const index of cells.get(`${Math.floor(x / CELL) + i}/${Math.floor(z / CELL) + j}`) ?? []) {
      const { points, layer: other } = lines[index], odd = other === layer ? 0 : 9;
      for (let k = 1; k < points.length; k++) { const [[ax, az], [bx, bz]] = [points[k - 1], points[k]], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) + odd; if (d < away) { away = d; best = index; } }
    }
    return best;
  };
  const height = ({ ends, long, slope = SLOPE }, layer) => (x, z) => {
    const water = shoreAway(x, z), floor = low(x, z), deep = groundAt(x, z), known = famous.find((bridge) => bridge.deck && Math.abs(bridge.across(x, z)) < 45 && Math.abs(bridge.along(x, z)) < bridge.long);
    let level = 0, weights = 0, rise = Infinity, steep = Infinity;
    for (const [ex, ez, ground] of ends) { const away = Math.hypot(ex - x, ez - z), weight = 1 / (away + 1) ** 2; level += ground * weight; weights += weight; rise = Math.min(rise, ground + away * slope); if (!known || Math.abs(known.along(ex, ez)) > known.core * 0.8) steep = Math.min(steep, ground + away * 0.14); }
    const base = floor + (long > 140 || water > 6 ? 5.5 : 2.5) + Math.min(12, water * 0.045) + (layer > 1 ? (layer - 1) * 6.5 : 0);
    let result = Math.min(rise, Math.max(base, weights ? level / weights : base));
    if (known) {
      const along = known.along(x, z), t = smooth(known.core, known.long, Math.abs(along)), wanted = known.base + known.deck + known.tilt * along + known.hump * Math.max(0, 1 - (along / known.long) ** 2);
      result = Math.min(steep, wanted + (result - wanted) * t);
    }
    return Math.max(result, deep + 0.28);
  };
  /** The height of the deck of the bridge that runs through these points. */
  return (points, layer) => {
    const [x, z] = points[Math.floor(points.length / 2)], index = lineAt(x, z, layer);
    if (index !== null) return height(of(index), layer);
    const ends = [points[0], points.at(-1)].map(([ex, ez]) => { const joins = lineAt(ex, ez, layer); return [ex, ez, joins === null ? groundAt(ex, ez) : height(of(joins), layer)(ex, ez)]; }).filter(([ex, ez]) => shoreAway(ex, ez) < 20 || lineAt(ex, ez, layer) !== null); // a small one that only the detailed map has
    const long = Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]);
    return height({ ends, long, slope: ends.length < 2 ? SLOPE : Math.max(SLOPE, Math.abs(ends[0][2] - ends[1][2]) / (long || 1)) }, layer);
  };
}

/** Even steps along a line: [[x, z, metres along], …]. */
const walk = (points, step) => {
  const result = [[...points[0], 0]]; let along = 0;
  for (let i = 1; i < points.length; i++) { const [[ax, az], [bx, bz]] = [points[i - 1], points[i]], length = Math.hypot(bx - ax, bz - az), count = Math.max(1, Math.round(length / step)); for (let k = 1; k <= count; k++) result.push([mix(ax, bx, k / count), mix(az, bz, k / count), along + (length * k) / count]); along += length; }
  return result;
};

/** The deck of one road, into `model`. `heightAt(x, z)`: its surface; `isFree(x, z)`: no pier may stand here. */
export function deck(model, points, { kind, heightAt, groundAt, isFree, wide, color = CONCRETE, twoWay = true }) {
  const spots = walk(points, 9), half = wide / 2 + (kind === "path" || kind === "track" ? 0 : 0.9), isRail = kind === "rail" || kind === "transit", isPath = kind === "path" || kind === "track", thick = isPath ? 0.6 : 1.5;
  if (spots.length < 2) return;
  const sides = spots.map(([x, z], i) => { const [px, pz] = spots[Math.max(0, i - 1)], [qx, qz] = spots[Math.min(spots.length - 1, i + 1)], length = Math.hypot(qx - px, qz - pz) || 1; return [-(qz - pz) / length, (qx - px) / length]; }), levels = spots.map(([x, z]) => heightAt(x, z));
  const at = (i, off, up) => [spots[i][0] + sides[i][0] * off, levels[i] + up, spots[i][1] + sides[i][1] * off];
  for (let i = 1; i < spots.length; i++) {
    const [a, b] = [i - 1, i], [nx, nz] = sides[i], from = spots[a][2], to = spots[b][2], mode = isPath ? 2 : isRail ? 1 : twoWay ? 0 : 3;
    model.flat([at(a, -half, 0), at(b, -half, 0), at(b, half, 0), at(a, half, 0)], [0, 1, 0], { style: ROAD, color: isPath ? [158, 148, 132] : isRail ? [120, 112, 102] : ASPHALT, uvs: [[-half, from], [-half, to], [half, to], [half, from]].map(([u, v]) => [u + 100 * mode, v]) });
    for (const side of [-1, 1]) {
      model.flat([at(a, half * side, 0.18), at(b, half * side, 0.18), at(b, half * side, -thick), at(a, half * side, -thick)], [nx * side, 0, nz * side], { color });
      model.flat([at(a, half * side, 0.1), at(b, half * side, 0.1), at(b, half * side, 1.15), at(a, half * side, 1.15)], [nx * side, 0, nz * side], { style: STEEL, color: dim(color, 0.86), uvs: [[from / 1.5, 0], [to / 1.5, 0], [to / 1.5, 1], [from / 1.5, 1]] });
    }
    model.flat([at(a, -half, -thick), at(b, -half, -thick), at(b, half, -thick), at(a, half, -thick)], [0, -1, 0], { color: dim(color, 0.8) });
  }
  const gap = isPath ? 24 : 42; let next = gap * 0.5;
  spots.forEach(([x, z, along], i) => {
    if (along < next) return;
    next += gap;
    const ground = groundAt(x, z), top = levels[i] - thick;
    if (top - ground < 2.6 || !isFree(x, z)) return;
    model.within({ at: [x, 0, z], turn: Math.atan2(sides[i][0], sides[i][1]) }, () => {
      model.block([0, top - 1.1, 0], [isPath ? 1 : 2.2, 1.1, half * 1.9], { color });
      if (isPath || half < 4) model.block([0, ground - 8, 0], [isPath ? 0.7 : 1.7, top - 1 - ground + 8, isPath ? 0.7 : half], { color });
      else for (const side of [-1, 1]) model.block([0, ground - 8, side * half * 0.55], [1.7, top - 1 - ground + 8, 1.9], { color });
      if (!isPath) model.block([0, ground - 7, 0], [4.4, 8, half * 2 + 1.5], { color: dim(color, 0.92) }); // its foot in the water
    });
  });
}

// The famous ones. A model lies along x, its middle at 0, water at y = 0. `deck`: height of the road above the water.
const hang = (model, x, y0, y1, z, color, r = 0.14) => { if (y1 - y0 > 0.6) model.tube([[x, y0, z], [x, y1, z]], r, { sides: 4, color }); };

function suspension({ span, side, sideB = side, deck: level, top, wide = 28, color, cable = color, tower = "frame", sag = 3, truss = true, stone }) {
  const model = new Model(color), half = span / 2;
  for (const s of [-1, 1]) {
    const x = s * half;
    if (tower === "gothic") { // Brooklyn: two pointed arches in stone
      const w = wide * 1.28, d = 11, arch = level + 21, mid = 5;
      model.block([x, -6, 0], [d * 1.7, level + 2, w * 1.12], { color: stone });
      for (const z of [-w / 2 + 3, 0, w / 2 - 3]) model.block([x, level - 5, z], [d, arch - level + 5, z ? 6 : mid], { color: stone });
      model.block([x, arch, 0], [d, top - arch, w], { color: stone, top: 0.96 }).block([x, top - 3, 0], [d * 1.14, 3.4, w * 1.05], { color: dim(stone, 1.05) });
      for (const z of [-1, 1]) for (const face of [-1, 1]) model.flat([[x + face * (d / 2 + 0.08), arch - 0.2, z * (mid / 2)], [x + face * (d / 2 + 0.08), arch - 0.2, z * (w / 2 - 6)], [x + face * (d / 2 + 0.08), arch + 8, z * (w / 4 - 0.6)]], [face, 0, 0], { color: [52, 48, 44] });
    } else if (tower === "portal") { // small stone gateways, as in Budapest and Bristol
      const w = wide * 1.35, d = wide * 0.7;
      for (const z of [-1, 1]) model.block([x, -8, (z * (w + wide * 0.62)) / 4], [d, top + 8, (w - wide * 0.62) / 2 + 1], { color: stone, top: 0.9 });
      model.block([x, top * 0.72, 0], [d * 0.94, top * 0.28, w * 0.9], { color: stone }).block([x, top, 0], [d * 1.1, top * 0.06, w], { color: dim(stone, 1.06) });
    } else {
      for (const z of [-wide / 2, wide / 2]) model.block([x, -8, z], [9, 8 + top * 0.33, 6.4], { top: 0.9 }).block([x, top * 0.33, z], [8, top * 0.34, 5.6], { top: 0.88 }).block([x, top * 0.67, z], [6.9, top * 0.33, 4.8], { top: 0.88 });
      const beams = tower === "cross" ? [level - 5, top - 5] : [level - 6, level + (top - level) * 0.27, level + (top - level) * 0.52, level + (top - level) * 0.76, top - 5];
      for (const y of beams) model.block([x, y, 0], [5.4, tower === "cross" ? 7 : 8 - (y / top) * 3, wide]);
      if (tower === "cross") for (const [from, to] of [[level + 3, level + (top - level) * 0.48], [level + (top - level) * 0.48, top - 6]]) for (const z of [-1, 1]) model.tube([[x, from, (z * wide) / 2], [x, to, (-z * wide) / 2]], 1.5, { sides: 6 });
      model.block([x, -9, 0], [24, 13, wide + 20], { color: CONCRETE });
    }
  }
  const main = (x) => level + sag + (top - level - sag) * (x / half) ** 2, outer = (t, end) => mix(top, end, t) - Math.sin(Math.PI * t) * (top - end) * 0.17;
  for (const z of [-wide / 2, wide / 2]) {
    const count = Math.max(24, Math.min(72, Math.round(span / 18)));
    model.tube(Array.from({ length: count + 1 }, (_, i) => { const x = -half + (span * i) / count; return [x, main(x), z]; }), clamp(span / 1300, 0.32, 1.1), { sides: 7, color: cable });
    for (const [s, reach] of [[-1, side], [1, sideB]]) if (reach) model.tube(Array.from({ length: 15 }, (_, i) => [s * (half + (reach * i) / 14), outer(i / 14, level + 1.5), z]), clamp(span / 1300, 0.32, 1.1), { sides: 7, color: cable });
    const step = clamp(span / 70, 5, 17);
    for (let x = -half + step; x < half - step / 2; x += step) hang(model, x, level, main(x), z, cable, clamp(span / 4200, 0.09, 0.3));
    for (const [s, reach] of [[-1, side], [1, sideB]]) for (let d = step; d < reach - step; d += step) hang(model, s * (half + d), level, outer(d / reach, level + 1.5), z, cable, clamp(span / 4200, 0.09, 0.3));
    if (truss) trussBand(model, -half - side, half + sideB, level - clamp(span / 160, 2, 8), level + 0.4, z, clamp(span / 100, 5, 11), color);
  }
  return model;
}

/** A band of steel triangles along the side of a deck. */
function trussBand(model, from, to, low, high, z, bay, color) {
  const count = Math.max(1, Math.round((to - from) / bay)), step = (to - from) / count, h = high - low;
  for (let i = 0; i < count; i++) { const x = from + i * step; model.flat([[x, low, z], [x + step, low, z], [x + step, high, z], [x, high, z]], [0, 0, Math.sign(z) || 1], { style: STEEL, color, uvs: [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]] }); }
  for (const y of [low, high]) model.block([(from + to) / 2, y - h * 0.05, z], [to - from, h * 0.12, h * 0.12], { color });
}

function stayed({ span, side, deck: level, top, wide = 26, color = [214, 212, 206], cable = [226, 226, 222], shape = "H", rows = 14, planes = 2 }) {
  const model = new Model(color), half = span / 2;
  for (const s of [-1, 1]) {
    const x = s * half, knee = level * 0.96;
    if (shape === "H") { for (const z of [-1, 1]) model.block([x, -8, z * (wide / 2 + 2)], [9, top + 8, 7], { top: 0.62 }); model.block([x, level - 7, 0], [6, 5, wide + 4]); if (planes === 2) model.block([x, level + (top - level) * 0.55, 0], [4.5, 5, wide + 2]); }
    else for (const z of [-1, 1]) { // legs that lean together above the road
      model.tube([[x, -8, z * (wide * 0.42)], [x, knee, z * (wide / 2 + 4)], [x, level + (top - level) * 0.6, z * 1.6], [x, top, z * 1.2]], [4.4, 3.9, 2.8, 2.2], { sides: 8 });
    }
    model.block([x, -9, 0], [30, 13, wide + 16], { color: CONCRETE });
    for (let i = 1; i <= rows; i++) for (const way of [-1, 1]) {
      const reach = ((way === s ? side : half) * (i + 0.4)) / (rows + 0.6), y = level + (top - level) * (0.5 + 0.46 * (i / rows));
      for (const z of planes === 2 ? [-1, 1] : [0]) model.tube([[x, y, shape === "H" ? z * (wide / 2 + 0.6) : z * 1.4], [x + way * reach, level, (z * wide) / 2]], clamp(span / 1900, 0.2, 0.36), { sides: 4, color: cable });
    }
  }
  return model;
}

/** Steel arches over (or beside) the road, one after the other. */
function arches({ count = 1, span, rise, deck: level, wide = 24, color, start = 0, ribs = 2, stone, foot = 0 }) {
  const model = new Model(color);
  for (let k = 0; k < count; k++) {
    const middle = start + (k - (count - 1) / 2) * span, base = level + foot, y = (t) => base + rise * (1 - (2 * t - 1) ** 2);
    for (const z of [-wide / 2, wide / 2]) {
      const spots = Array.from({ length: 29 }, (_, i) => [middle + (i / 28 - 0.5) * span * 0.985, y(i / 28), z]);
      model.tube(spots, clamp(span / 130, 0.5, 1.6), { sides: 8 });
      if (ribs > 1) { const deep = clamp(rise * 0.22, 1.4, 17); model.tube(spots.map(([x, h], i) => [x, h - deep * (1.35 - 0.6 * Math.sin((i / 28) * Math.PI)), z]), clamp(span / 190, 0.4, 1.3), { sides: 6 }); for (let i = 0; i < 28; i++) { const low = (j) => spots[j][1] - deep * (1.35 - 0.6 * Math.sin((j / 28) * Math.PI)); model.flat([[spots[i][0], low(i), z], [spots[i + 1][0], low(i + 1), z], [spots[i + 1][0], spots[i + 1][1], z], [spots[i][0], spots[i][1], z]], [0, 0, Math.sign(z)], { style: STEEL, uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }); } }
      for (let i = 2; i < 27; i += span > 200 ? 1 : 2) hang(model, spots[i][0], level, spots[i][1] - (ribs > 1 ? 3 : 0), z, dim(color, 1.05), clamp(span / 2000, 0.09, 0.26));
    }
    for (let i = 5; i < 24; i += 3) { const t = i / 28; model.tube([[middle + (t - 0.5) * span * 0.985, y(t), -wide / 2], [middle + (t - 0.5) * span * 0.985, y(t), wide / 2]], clamp(span / 260, 0.3, 0.9), { sides: 6 }); }
  }
  if (stone) for (const s of [-1, 1]) for (const z of [-1, 1]) model.block([s * (span / 2 + 14), -6, z * (wide / 2 + 8)], [19, 95, 13], { color: stone, top: 0.82 }).block([s * (span / 2 + 14), 88, z * (wide / 2 + 8)], [17, 3, 11.6], { color: dim(stone, 1.05) });
  return model;
}

const bridgesBy = {
  suspension, stayed, arches,

  /** London: two Gothic towers, walkways between them, the road in two leaves, chains to the banks. */
  tower: ({ span = 82, deck: level = 9 }) => {
    const stone = [196, 184, 160], blue = [96, 142, 170], slate = [92, 98, 104], model = new Model(stone);
    for (const s of [-1, 1]) {
      const x = (s * span) / 2;
      model.turned([[17, -6], [17, 5], [14.5, 5.6], [0, 5.6]], { at: [x, 0, 0], sides: 8, color: [176, 168, 150] });
      for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) model.turned([[3, 5], [3, 45], [3.5, 46], [3.5, 47.5], [2.8, 48], [2.6, 52], [0.1, 62]], { at: [x + px * 8, 0, pz * 9], sides: 8 }).turned([[2.9, 52], [0.1, 62.4]], { at: [x + px * 8, 0, pz * 9], sides: 8, color: slate });
      for (const z of [-1, 1]) model.block([x, 5, z * 8.4], [16, 13, 6]);
      model.block([x, 18, 0], [16, 28, 18]);
      for (const face of [0, 1, 2, 3]) model.within({ at: [x, 0, 0], turn: (face * Math.PI) / 2 }, () => { const off = face % 2 ? 8.08 : 9.08; for (const y of [21, 29, 37]) for (const wx of [-3.4, 0, 3.4]) model.flat([[wx - 1, y, off], [wx + 1, y, off], [wx + 1, y + 4, off], [wx, y + 5.6, off], [wx - 1, y + 4, off]], [0, 0, 1], { color: [62, 66, 72] }); });
      model.block([x, 46, 0], [15, 2, 17], { color: dim(stone, 1.06) }).block([x, 48, 0], [13, 15, 15], { top: 0.12, color: slate }).tube([[x, 62, 0], [x, 67, 0]], [0.4, 0.1], { color: [214, 176, 90] });
      for (const z of [-1, 1]) { // the hanging chains of the side spans
        const curve = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [x + s * (8 + 82 * t), mix(41, level + 1.5, t) - Math.sin(Math.PI * t) * 11, z * 8]; });
        model.tube(curve, 0.75, { sides: 6, color: blue }); for (let i = 1; i < 12; i++) hang(model, curve[i][0], level, curve[i][1], z * 8, blue, 0.2);
        model.block([x + s * 96, -5, z * 9], [9, level + 21, 7], { top: 0.9 }).block([x + s * 96, level + 16, z * 9], [7, 6, 5.4], { top: 0.2, color: slate });
      }
    }
    for (const z of [-5, 5]) { model.block([0, 41.5, z], [span - 14, 3.4, 3.6], { color: [226, 230, 230] }); trussBand(model, -span / 2 + 7, span / 2 - 7, 41.2, 45.2, z + Math.sign(z) * 1.9, 4, blue); }
    for (const s of [-1, 1]) trussBand(model, -span / 2 + 9, span / 2 - 9, level - 3.4, level + 1.1, s * 8, 4, blue);
    return model;
  },

  /** The Forth: three towers of tubes, each with two arms, and light spans between the arms. */
  cantilever: ({ span = 580, deck: level = 48, top = 110, color = [150, 62, 50] }) => {
    const model = new Model(color), arm = 207;
    for (const k of [-1, 0, 1]) {
      const x = k * span, legs = k ? 22 : 40;
      for (const z of [-1, 1]) {
        for (const s of [-1, 1]) {
          model.tube([[x + s * legs, 2, z * 18], [x + s * legs, top, z * 5]], 2.6, { sides: 10 }).tube([[x + s * legs, top, z * 5], [x + s * (legs + arm), level + 12, z * 5]], 1.5, { sides: 8 });
          model.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [x + s * (legs + arm * t), mix(2, level - 4, Math.sin((t * Math.PI) / 2)), mix(18, 5, t) * z]; }), 2.1, { sides: 10 });
          const topAt = (t) => mix(top, level + 12, t), lowAt = (t) => mix(2, level - 4, Math.sin((t * Math.PI) / 2)), wideAt = (t) => mix(18, 5, t) * z;
          for (let i = 0; i < 6; i++) { const [t, u] = [1 - 0.72 ** i, 1 - 0.72 ** (i + 1)], xa = x + s * (legs + arm * t), xb = x + s * (legs + arm * u); model.tube([[xa, lowAt(t), wideAt(t)], [xb, topAt(u), 5 * z]], 1.1, { sides: 6 }).tube([[xa, topAt(t), 5 * z], [xb, lowAt(u), wideAt(u)]], 1.1, { sides: 6 }); }
          model.turned([[8, -8], [7, 4], [0, 4]], { at: [x + s * legs, 0, z * 18], sides: 16, color: [170, 160, 146] });
        }
        model.tube([[x - legs, 2, z * 18], [x + legs, top, z * 5]], 1.6, { sides: 8 }).tube([[x + legs, 2, z * 18], [x - legs, top, z * 5]], 1.6, { sides: 8 }).tube([[x - legs, top, z * 5], [x + legs, top, z * 5]], 1.5, { sides: 8 });
      }
      trussBand(model, x - legs - arm, x + legs + arm, level - 4, level + 1, 5, 9, color); trussBand(model, x - legs - arm, x + legs + arm, level - 4, level + 1, -5, 9, color);
    }
    for (const k of [-0.5, 0.5]) for (const z of [-5, 5]) trussBand(model, k * span - 54, k * span + 54, level - 4, level + 13, z, 13, color);
    return model;
  },

  /** Millau: seven masts on very tall piers, one fan of cables each. */
  masts: ({ count = 7, deck: level, top, color = [220, 218, 212] }) => {
    const span = 342, bend = (x) => (-x * x) / 40000; // the road is a wide curve
    const model = new Model(color);
    for (let k = 0; k < count; k++) {
      const x = (k - (count - 1) / 2) * span;
      model.block([x, level - 270, 0], [16, 180, 15], { top: 0.75 }); for (const s of [-1, 1]) { model.block([x + s * 4, level - 90, 0], [4.2, 88, 11], { top: 0.8 }).tube([[x + s * 7, level, 0], [x, level + (top - level) * 0.45, 0]], 1.6, { sides: 8 }); }
      model.tube([[x, level + (top - level) * 0.44, 0], [x, top, 0]], [1.8, 1], { sides: 8 });
      for (let i = 1; i <= 11; i++) for (const way of [-1, 1]) for (const z of [-0.6, 0.6]) model.tube([[x, level + (top - level) * (0.47 + 0.045 * i), z], [x + way * (18 + i * 13), level, z * 2]], 0.36, { sides: 4 });
    }
    return model;
  },

  /** One leaning or upright mast in the middle: the Olympic Bridge in Seoul (four legs) and the Erasmus Bridge (a bent, white one). */
  mast: ({ deck: level, top, reach = 150, wide = 30, color = [212, 210, 204], bent = false }) => {
    const model = new Model(color);
    if (bent) {
      for (const z of [-1, 1]) model.tube([[-14, level - 6, z * (wide / 2 + 3)], [-26, level + (top - level) * 0.55, z * 4], [-10, top, 0]], [3.4, 3, 1.6], { sides: 10 });
      for (let i = 1; i <= 16; i++) for (const z of [-1, 1]) model.tube([[-24 + i * 0.85, level + (top - level) * (0.56 + 0.026 * i), z * (4 - i * 0.22)], [12 + i * (reach / 16), level, (z * wide) / 2]], 0.26, { sides: 4, color: [232, 232, 228] });
      for (const z of [-1, 1]) for (const k of [0, 3]) model.tube([[-12, top - 3 - k * 3, 0], [-78, level, (z * wide) / 2 + k]], 0.6, { sides: 6 });
      return model;
    }
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) model.tube([[x * 13, -6, z * (wide / 2 + 5)], [x * 12, level, z * (wide / 2 + 3)], [x * 3, level + (top - level) * 0.72, z * 3], [x * 1.6, top - 8, z * 1.6]], [3, 2.8, 2.2, 1.5], { sides: 8 });
    model.block([0, level + (top - level) * 0.7, 0], [8, 9, 8]).tube([[0, top - 9, 0], [0, top, 0]], [1.4, 0.4]);
    for (let i = 1; i <= 12; i++) for (const way of [-1, 1]) for (const z of [-1, 1]) model.tube([[way * 2, level + (top - level) * (0.62 + 0.024 * i), z * 1.5], [way * (16 + (i * (reach - 16)) / 12), level, z * wide * 0.36]], 0.26, { sides: 4, color: [228, 226, 220] });
    return model;
  },

  /** Seongsan: steel half-moons hang along both sides. */
  scallops: ({ count = 6, span = 120, deck: level, wide = 24, color }) => {
    const model = new Model(color);
    for (let k = 0; k < count; k++) for (const z of [-wide / 2, wide / 2]) {
      const x0 = (k - count / 2) * span, low = (t) => level + 1.4 - 2.2 - 8.6 * (2 * t - 1) ** 2;
      for (let i = 0; i < 20; i++) { const [t, u] = [i / 20, (i + 1) / 20], [xa, xb] = [x0 + t * span, x0 + u * span]; model.flat([[xa, low(t), z], [xb, low(u), z], [xb, level + 1.4, z], [xa, level + 1.4, z]], [0, 0, Math.sign(z)], { style: STEEL, uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }); model.tube([[xa, low(t), z], [xb, low(u), z]], 0.55, { sides: 6 }); }
      model.block([x0 + span / 2, level + 1.1, z], [span, 0.7, 0.7]);
      if (z > 0) model.block([x0, -8, 0], [5, level + 1, wide * 0.9], { color: CONCRETE });
    }
    return model;
  },

  /** Old stone bridges: round arches between boats of stone. `houses` builds shops on it, `saints` puts statues along its walls. */
  stone: ({ count, span, deck: level, wide, color = [172, 154, 122], houses = false, saints = false, gold = false, hump = 0 }) => {
    const model = new Model(color), long = count * span, off = gold ? 0 : 200, up = (x) => level + hump * (1 - (2 * x / long) ** 2);
    for (let k = 0; k < count; k++) {
      const x0 = (k - count / 2) * span, open = span * 0.4;
      for (const side of [-1, 1]) for (let i = 0; i < 18; i++) {
        const [xa, xb] = [x0 + (i / 18) * span, x0 + ((i + 1) / 18) * span], arch = (x) => { const d = Math.abs(x - x0 - span / 2) / open; return d < 1 ? Math.min(up(x) - 1.1, Math.sqrt(1 - d * d) * Math.min(open, level - 1.4 + hump * 0.8)) : -4; };
        model.flat([[xa, arch(xa), (side * wide) / 2], [xb, arch(xb), (side * wide) / 2], [xb, up(xb) + 1.1, (side * wide) / 2], [xa, up(xa) + 1.1, (side * wide) / 2]], [0, 0, side], { uvs: [[xa / 4 + 500, 0], [xb / 4 + 500, 0], [xb / 4 + 500, 1], [xa / 4 + 500, 1]] });
        model.flat([[xa, up(xa) + 1.1, (side * wide) / 2], [xb, up(xb) + 1.1, (side * wide) / 2], [xb, up(xb) + 1.1, side * (wide / 2 - 0.5)], [xa, up(xa) + 1.1, side * (wide / 2 - 0.5)]], [0, 1, 0], { color: dim(color, 1.06) }).flat([[xa, up(xa) - 0.2, side * (wide / 2 - 0.5)], [xb, up(xb) - 0.2, side * (wide / 2 - 0.5)], [xb, up(xb) + 1.1, side * (wide / 2 - 0.5)], [xa, up(xa) + 1.1, side * (wide / 2 - 0.5)]], [0, 0, -side]);
        if (side > 0) { const [ya, yb] = [arch(xa), arch(xb)]; if (ya > -3 || yb > -3) model.flat([[xa, ya, -wide / 2], [xb, yb, -wide / 2], [xb, yb, wide / 2], [xa, ya, wide / 2]], [0, -1, 0], { color: dim(color, 0.7) }); model.flat([[xa, up(xa), -wide / 2], [xb, up(xb), -wide / 2], [xb, up(xb), wide / 2], [xa, up(xa), wide / 2]], [0, 1, 0], { style: ROAD, color: gold ? ASPHALT : [150, 142, 128], uvs: [[off - wide / 2, xa], [off - wide / 2, xb], [off + wide / 2, xb], [off + wide / 2, xa]] }); }
      }
      if (k) for (const side of [-1, 1]) model.turned([[span * 0.12, -4], [span * 0.12, level * 0.62], [0, level * 0.86]], { at: [x0, 0, (side * wide) / 2], sides: 3, from: side > 0 ? -Math.PI / 2 : Math.PI / 2, to: side > 0 ? Math.PI / 2 : Math.PI * 1.5 });
      if (saints && k) for (const side of [-1, 1]) { const c = new Clay([92, 86, 76], 0.1); c.limb([0, 0, 0], [0, 1.7, 0], 0.55, 0.32).ball([0, 2.25, 0], 0.25).limb([-0.3, 1.5, 0], [-0.55, 1.0, 0.3], 0.16, 0.12).limb([0.3, 1.5, 0], [0.5, 2.1, 0.2], 0.16, 0.1); model.within({ at: [x0, up(x0) + 1.1, side * (wide / 2 + 0.4)] }, () => model.block([0, 0, 0], [1.9, 2, 1.5]).within({ at: [0, 2, 0], size: 1.25 }, () => model.add(c, 0.17))); }
      if (houses) for (const side of [-1, 1]) for (let i = 0; i < Math.round(span / 4.6); i++) {
        const x = x0 + (i + 0.5) * 4.6, tint = houses === "white" ? [226, 222, 212] : [[200, 172, 124], [190, 150, 110], [210, 192, 152], [180, 138, 108]][(i * 7 + k * 3 + (side > 0 ? 1 : 0)) % 4], tall = houses === "white" ? 4.6 : 5.4 + ((i * 5 + k) % 3) * 0.8;
        if (Math.abs(x) < span * 0.13 && count % 2) continue;
        model.block([x, up(x), side * (wide / 2 - 1.2)], [4.62, tall, 5.2], { color: tint }).block([x, up(x) + tall, side * (wide / 2 - 1.2)], [4.62, 1.3, 5.8], { top: 0.62, color: [150, 98, 76] });
        for (const face of [-1, 1]) model.block([x, up(x) + 1 + (face > 0 ? 1.6 : 0), side * (wide / 2 - 1.2) + face * 2.55], [1.3, 1.6, 0.14], { color: [70, 74, 72] });
      }
    }
    if (gold) for (const s of [-1, 1]) for (const side of [-1, 1]) model.block([s * (long / 2), level - 3, side * (wide / 2 + 3)], [5.4, 14, 5.4], { color: [206, 198, 180] }).block([s * (long / 2), level + 11, side * (wide / 2 + 3)], [6.2, 1.4, 6.2], { color: [214, 206, 190] }).within({ at: [s * (long / 2), level + 12.4, side * (wide / 2 + 3)], size: 1.5 }, () => { const c = new Clay([214, 174, 84], 0.16); c.limb([0, 1.3, -0.8], [0, 1.4, 0.8], 0.5, 0.45).path([[0, 1.6, 0.8], [0, 2.5, 1.2], [0, 2.4, 1.7]], [0.35, 0.26, 0.16]).both((w) => c.path([[w * 0.2, 1.8, 0], [w * 1.0, 2.8, -0.5]], [0.2, 0.08]).limb([w * 0.25, 1.1, 0.7], [w * 0.25, 0.2, 0.9], 0.18, 0.12).limb([w * 0.25, 1.1, -0.7], [w * 0.25, 0.1, -0.9], 0.22, 0.13)); model.add(c, 0.16); });
    return model;
  },

  /** Banpo: a curtain of coloured water falls from both sides of the bridge. */
  rainbow: ({ long = 570, deck: level, wide = 27 }) => {
    const model = new Model([200, 220, 230], METAL), hue = (t) => [0, 1 / 3, 2 / 3].map((off) => 150 + 100 * Math.cos((t + off) * Math.PI * 2));
    for (const side of [-1, 1]) for (let i = 0; i < 95; i++) {
      const x = -long / 2 + (i + 0.5) * (long / 95), color = hue(i / 95 * 2.2), curve = Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [x + Math.sin(i * 1.7) * t * 1.2, level - 1 - (level - 0.6) * t * t, side * (wide / 2 + 0.5 + 17 * t)]; });
      model.tube(curve, [0.2, 0.3, 0.42, 0.55, 0.68, 0.8, 0.95], { sides: 5, color });
    }
    return model;
  },
};

const RED = [196, 74, 50], GREY = [150, 158, 164], PALE = [212, 212, 206], TEAL = [126, 158, 158], BLUE = [118, 140, 158], GRANITE = [170, 156, 132], SAND = [186, 164, 124];
/** [name, two points on its axis (lat, lon), kind, what it is like, more]. The points are its two towers, unless `span` is given: then only the middle between them and the direction count. more: long: how far from the middle the deck height counts; clear: map buildings this near the towers go; view: from what side it is shown first, 0 is straight from the side; whole: the model brings the road; banks: two points on land that the deck joins, instead of a height above the water. */
const LIST = [
  ["Golden Gate Bridge", [37.814014, -122.477891], [37.825502, -122.479234], "suspension", { side: 343, deck: 67, top: 227, wide: 27, color: RED, sag: 4 }],
  ["Brooklyn Bridge", [40.704103, -73.994354], [40.707268, -73.998335], "suspension", { side: 284, deck: 41, top: 84, wide: 26, color: [150, 140, 122], cable: [186, 184, 178], tower: "gothic", stone: [186, 164, 132] }],
  ["Manhattan Bridge", [40.705116, -73.989436], [40.708812, -73.991489], "suspension", { side: 221, deck: 41, top: 102, wide: 36, color: BLUE, tower: "cross" }],
  ["George Washington Bridge", [40.850467, -73.946531], [40.852866, -73.958774], "suspension", { side: 190, deck: 65, top: 184, wide: 36, color: GREY, tower: "cross" }],
  ["Verrazzano-Narrows Bridge", [40.604056, -74.052506], [40.608619, -74.038377], "suspension", { side: 370, deck: 69, top: 211, wide: 32, color: GREY }],
  ["Tower Bridge", [51.505175, -0.075597], [51.505857, -0.075132], "tower", { deck: 9 }, { long: 190, clear: 45 }],
  ["Sydney Harbour Bridge", [-33.854539, 151.20926], [-33.850026, 151.212091], "arches", { rise: 84, foot: -36, deck: 52, wide: 49, color: [118, 124, 124], stone: [196, 178, 146] }, { inset: 14, clear: 60 }],
  ["Akashi Kaikyō Bridge", [34.609406, 135.01468], [34.624017, 135.027242], "suspension", { side: 960, deck: 72, top: 298, wide: 36, color: TEAL, tower: "cross" }],
  ["Rainbow Bridge", [35.635641, 139.766091], [35.637505, 139.760228], "suspension", { side: 114, deck: 52, top: 126, wide: 29, color: PALE }],
  ["Bosphorus Bridge", [41.0418, 29.038207], [41.049452, 29.03027], "suspension", { side: 0, deck: 64, top: 165, wide: 33, color: GREY, truss: false }],
  ["25 de Abril Bridge", [38.685007, -9.176082], [38.693999, -9.178075], "suspension", { side: 483, deck: 70, top: 190, wide: 24, color: RED, tower: "cross" }],
  ["Forth Road Bridge", [55.996954, -3.404261], [56.005989, -3.403832], "suspension", { side: 408, deck: 46, top: 156, wide: 30, color: GREY, tower: "cross" }],
  ["Humber Bridge", [53.70164, -0.449575], [53.714312, -0.450637], "suspension", { side: 530, sideB: 280, deck: 32, top: 156, wide: 28, color: PALE, truss: false }],
  ["Great Belt Bridge", [55.340325, 11.023287], [55.343531, 11.048273], "suspension", { side: 535, deck: 65, top: 254, wide: 31, color: PALE, truss: false }],
  ["Clifton Suspension Bridge", [51.454448, -2.629123], [51.455478, -2.626483], "suspension", { span: 214, side: 60, deck: 75, top: 101, wide: 10, color: [120, 112, 100], tower: "portal", stone: [178, 158, 128], sag: 1.4 }, { banks: [[51.454448, -2.629123], [51.455478, -2.626483]] }],
  ["Széchenyi Chain Bridge", [47.498728, 19.042359], [47.49923, 19.044944], "suspension", { side: 85, deck: 11, top: 36, wide: 14, color: [112, 116, 112], tower: "portal", stone: [198, 184, 154], sag: 1.6 }],
  ["Gwangan Bridge", [35.147433, 129.130057], [35.143891, 129.126634], "suspension", { side: 200, deck: 38, top: 105, wide: 25, color: PALE, tower: "cross" }],
  ["Forth Bridge", [56.001364, -3.389038], [55.999629, -3.388206], "cantilever", { span: 580 }, { long: 1300, deck: 48 }],
  ["Millau Viaduct", [44.080739, 3.022313], [44.078953, 3.022585], "masts", { deck: 270, top: 357 }, { clear: 14, banks: [[44.088571, 3.02138], [44.068972, 3.0246]] }],
  ["Incheon Bridge", [37.412668, 126.568839], [37.413611, 126.566913], "stayed", { span: 800, side: 340, deck: 74, top: 238, wide: 33, shape: "A", rows: 18 }],
  ["Øresund Bridge", [55.575977, 12.823394], [55.574375, 12.83063], "stayed", { side: 190, deck: 57, top: 204, wide: 30, rows: 10 }],
  ["Erasmus Bridge", [51.909577, 4.485566], [51.908603, 4.488014], "mast", { deck: 13, top: 139, reach: 250, wide: 33, color: [230, 230, 226], bent: true }, { long: 420 }],
  ["Olympic Bridge", [37.534543, 127.103408], [37.533148, 127.104835], "mast", { deck: 17, top: 88, reach: 150, wide: 30 }, { long: 760 }],
  ["Seogang Bridge", [37.540307, 126.927184], [37.538714, 126.926135], "arches", { span: 150, rise: 27, deck: 15, wide: 25, color: [204, 88, 58], ribs: 1 }, { long: 820 }],
  ["Hangang Bridge", [37.513896, 126.956248], [37.5169, 126.958394], "arches", { span: 64, rise: 11.5, deck: 14, wide: 20, color: [158, 170, 176], count: 6, ribs: 1 }, { long: 560 }],
  ["Seongsan Bridge", [37.551383, 126.890737], [37.553004, 126.891714], "scallops", { deck: 15, count: 8, span: 100, wide: 27, color: [196, 82, 60] }, { long: 760 }],
  ["Banpo Bridge Rainbow Fountain", [37.516, 126.99579], [37.5146, 126.99647], "rainbow", { deck: 16 }, { long: 700 }],
  ["Charles Bridge", [50.086763, 14.409213], [50.086184, 14.413548], "stone", { count: 10, span: 31.6, deck: 10.5, wide: 10.5, color: [166, 146, 112], saints: true }, { long: 160, whole: true }],
  ["Ponte Vecchio", [43.768413, 11.253455], [43.767607, 11.252854], "stone", { count: 3, span: 29, deck: 9, wide: 24, color: [186, 158, 114], houses: true, hump: 1.2 }, { long: 48, whole: true, clear: 44 }],
  ["Rialto Bridge", [45.437863, 12.33618], [45.4382, 12.335665], "stone", { count: 1, span: 42, deck: 4.4, wide: 21, color: [218, 212, 198], houses: "white", hump: 4.4 }, { long: 24, whole: true, clear: 22, view: 3.3 }],
  ["Pont Neuf", [48.856753, 2.341011], [48.856216, 2.340539], "stone", { count: 5, span: 13.8, deck: 9, wide: 21, color: [204, 190, 158] }, { long: 36, whole: true }],
  ["Pont Neuf", [48.858376, 2.342384], [48.857318, 2.341526], "stone", { count: 7, span: 19.2, deck: 9, wide: 21, color: [204, 190, 158] }, { long: 68, whole: true }],
  ["Pont Alexandre III", [48.862979, 2.313459], [48.864305, 2.313631], "stone", { count: 1, span: 109, deck: 8, wide: 39, color: [196, 190, 174], gold: true, hump: 1 }, { long: 56, whole: true }],
];

/** The famous bridges near a place, placed in metres; `locate(lon, lat)` gives [x, z]. */
export function famousNear(locate, reach, groundAt) {
  return LIST.map(([name, a, b, kind, like, more = {}]) => {
    const p = locate(a[1], a[0]), q = locate(b[1], b[0]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
    if (Math.max(Math.abs(x), Math.abs(z)) > reach) return null;
    const turn = Math.atan2(q[1] - p[1], q[0] - p[0]), span = like.span ?? Math.hypot(q[0] - p[0], q[1] - p[1]) - 2 * (more.inset ?? 0), c = Math.cos(turn), s = Math.sin(turn), count = like.count ?? 1, whole = span * count;
    const free = { suspension: span / 2, stayed: span / 2, tower: 45, cantilever: 1100, masts: 1250, mast: (like.reach ?? 0) * 0.92, scallops: 400 }[kind] ?? (kind === "arches" ? whole / 2 : 0), ends = like.span ? [[x, z]] : [p, q];
    const deck = like.deck ?? more.deck ?? 0, core = more.long ? more.long * 0.8 : kind === "masts" ? 1200 : kind === "cantilever" ? 820 : span / 2 + (like.side ?? 0) * 0.9;
    let base = Math.min(...[0, -0.2, 0.2].map((t) => groundAt(x + c * whole * t, z + s * whole * t))), tilt = 0;
    if (more.banks) { const [e, f] = more.banks.map(([lat, lon]) => locate(lon, lat)), [low, high] = [groundAt(...e), groundAt(...f)]; tilt = (high - low) / Math.hypot(f[0] - e[0], f[1] - e[1]); base = (low + high) / 2 + 0.5 - deck; }
    return {
      name, kind, x, z, turn, span, view: more.view ?? 0.55, whole: more.whole, clear: more.clear ?? 38, ends, free, wide: like.wide ?? 26, like: { ...like, span }, deck, hump: like.hump ?? 0, core, long: more.long ?? core + Math.max(80, deck / 0.05), tilt, base,
      along: (px, pz) => (px - x) * c + (pz - z) * s, across: (px, pz) => (pz - z) * c - (px - x) * s,
    };
  }).filter(Boolean);
}
/** How high a famous bridge is to look at, for the first view of it. */
export const showsAs = ({ kind, like, span }) => ({ masts: 420, cantilever: 330, scallops: 110, rainbow: 110, tower: 62 })[kind] ?? (kind === "stone" ? Math.min(74, 14 + span * like.count * 0.24) : kind === "mast" ? like.top * 0.95 : span * (like.count ?? 1) * (span > 700 ? 0.36 : 0.42));

export const bridgeModel = ({ kind, like }) => bridgesBy[kind](like);

/** One famous bridge by name, on its own: for looking at it while working on it. */
export const preview = (name) => { const [, [lat, lon]] = LIST.find(([other]) => other === name), wide = Math.cos((lat * Math.PI) / 180) * 111320; return bridgeModel(famousNear((east, south) => [(east - lon) * wide, (lat - south) * 110900], 5000, () => 0).find((bridge) => bridge.name === name)); };
