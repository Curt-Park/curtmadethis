// What the agent's program finds ready besides `Model` from clay.js. Runs inside the sandbox, after clay.js, never in a visitor's page.
// Everything is in metres; +x is east, +y is up, +z is south; y = 0 is the ground at the middle of the site.

const LOOK = { stone: 7, metal: 9, lattice: 6, glass: 3, plain: 5, tiles: 11, roundTiles: 12, seams: 16, thatch: 34, flatRoof: 10, railing: 19, lawn: 35, earth: 36, water: 37, shine: 38, paving: 39, smooth: 40, polished: 41, photo: 42, windows: 26, sash: 22, flats: 1, office: 2, house: 0, mud: 23, boards: 29 };
const ROOFS = new Set([10, 11, 12, 16, 34]);
/** A word for a look that does not exist is no reason to lose a whole wing. */
function unknown(name) { const line = `There is no look "${name}", it became plain. There are: ${Object.keys(LOOK).join(", ")}`; if (!PRINTED.includes(line)) print(line); return "plain"; }
/** A look may be given by its name as well. */
const plainVertex = Model.prototype.vertex;
Model.prototype.vertex = function (point, normal, options = {}) {
  if (typeof options.style === "string") { if (!(options.style in LOOK)) options = { ...options, style: unknown(options.style) }; options = { ...options, style: LOOK[options.style] }; }
  const { color, uv } = options; if (!Array.isArray(point) || point.length < 3) throw new Error(`A point must be [x, y, z], this is ${JSON.stringify(point)}`);
  if (color !== undefined && !(Array.isArray(color) && color.length > 2 && color.slice(0, 3).every(Number.isFinite))) throw new Error(`A colour must be [r, g, b], this is ${JSON.stringify(color)}`);
  if (uv !== undefined && !(Array.isArray(uv) && uv.every(Number.isFinite))) throw new Error(`uv must be [u, v], this is ${JSON.stringify(uv)}`); if (!Array.isArray(normal)) throw new Error(`A direction must be [x, y, z], this is ${JSON.stringify(normal)}`);
  return plainVertex.call(this, point, normal, color?.length > 3 ? { ...options, color: color.slice(0, 3) } : options);
};
const PRINTED = [], print = (...values) => { if (PRINTED.length < 200) PRINTED.push(values.map((value) => (typeof value === "string" ? value : JSON.stringify(value))).join(" ")); };
const m = new Model([200, 192, 176], LOOK.stone);
/** Bent shells without a look of their own stay clean: rain marks only suit upright walls. */
const clean = (style) => (style === undefined || style === "plain" || style === LOOK.plain ? LOOK.smooth : style);
const plainSheet = m.sheet; m.sheet = function (at, across, up, options = {}) { return plainSheet.call(this, at, across, up, { ...options, style: options.style === undefined ? undefined : clean(options.style) }); };
const TAU = Math.PI * 2, deg = (value) => (value * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
let seeded = 1;
const rand = () => { seeded = (Math.imul(seeded, 1664525) + 1013904223) >>> 0; return seeded / 4294967296; };

/** How high the real ground is at a point, compared with the middle of the site. */
function ground(x, z) {
  const { size, step, heights } = GROUND_TABLE, at = (value) => Math.min(size - 1.001, Math.max(0, value / step + (size - 1) / 2)), u = at(x), v = at(z), i = Math.floor(u), j = Math.floor(v), h = (a, b) => heights[b * size + a];
  return lerp(lerp(h(i, j), h(i + 1, j), u - i), lerp(h(i, j + 1), h(i + 1, j + 1), u - i), v - j);
}

const area = (ring) => ring.reduce((sum, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return sum + x * b - a * z; }, 0) / 2;
const tidy = (ring) => { const open = ring.filter(([x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return Math.hypot(a - x, b - z) > 0.01; }); return area(open) < 0 ? open.reverse() : open; };
/** Triangles of a flat shape without holes, as triples of corner numbers. */
function ears(ring) {
  const left = ring.map((_, i) => i), out = [], cross = (a, b, c) => (ring[b][0] - ring[a][0]) * (ring[c][1] - ring[a][1]) - (ring[b][1] - ring[a][1]) * (ring[c][0] - ring[a][0]);
  for (let guard = 0; left.length > 3 && guard < 20000; guard++) {
    let cut = -1;
    for (let k = 0; k < left.length && cut < 0; k++) {
      const a = left[(k + left.length - 1) % left.length], b = left[k], c = left[(k + 1) % left.length];
      if (cross(a, b, c) <= 1e-9) continue;
      if (left.some((p) => p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0)) continue;
      cut = k;
    }
    if (cut < 0) cut = 0;
    out.push([left[(cut + left.length - 1) % left.length], left[cut], left[(cut + 1) % left.length]]); left.splice(cut, 1);
  }
  if (left.length === 3) out.push(left);
  return out;
}

/** A flat cap in the shape of `ring` at height y. */
function cap(ring, y, options = {}) {
  ring = tidy(ring);
  const isRoof = ROOFS.has(LOOK[options.style] ?? options.style), ids = ring.map(([x, z]) => m.vertex([x, y, z], [0, options.down ? -1 : 1, 0], { ...options, uv: isRoof ? [x, z] : [0, 0] }));
  for (const [a, b, c] of ears(ring)) m.triangle(ids[a], ids[b], ids[c]);
}
/**
 * Upright walls along `ring` from y0 to y1, closed by a flat roof. `bay` and `floor`: metres from window to window and from floor to floor, for looks with windows.
 * `roof`: options of the cap, or false. `shrink`: the top ring is this much smaller (1 = the same).
 */
function prism(ring, y0, y1, { roof = {}, bay = 3.2, floor = 3.4, shrink = 1, ...options } = {}) {
  ring = tidy(ring);
  const [cx, cz] = [0, 1].map((k) => ring.reduce((sum, point) => sum + point[k], 0) / ring.length), top = ring.map(([x, z]) => [cx + (x - cx) * shrink, cz + (z - cz) * shrink]), look = LOOK[options.style] ?? options.style ?? m.style, isStone = look === LOOK.stone || look === LOOK.metal;
  let along = 0;
  ring.forEach((a, i) => {
    const k = (i + 1) % ring.length, b = ring[k], length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / length, 0, -(b[0] - a[0]) / length], bays = Math.max(1, Math.round(length / bay)), floors = (y1 - y0) / floor;
    const us = isStone ? [-along / 4 - 0.01, -(along + length) / 4 - 0.01] : [0, bays]; along += length;
    m.flat([[a[0], y0, a[1]], [b[0], y0, b[1]], [top[k][0], y1, top[k][1]], [top[i][0], y1, top[i][1]]], n, { ...options, uvs: [[us[0], 0], [us[1], 0], [us[1], floors], [us[0], floors]] });
  });
  if (roof !== false) cap(top, y1, { ...options, style: ROOFS.has(look) ? look : LOOK.flatRoof, ...roof });
}
const rectangle = (w, d, x = 0, z = 0) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
const polygon = (sides, r, x = 0, z = 0, turn = 0) => Array.from({ length: sides }, (_, i) => [x + Math.sin(turn + (i / sides) * TAU) * r, z + Math.cos(turn + (i / sides) * TAU) * r]);

/** A roof with two slopes on `at` (middle of its base). [width across the ridge, height, length along the ridge]; the ridge runs along z. `hip`: 0 = gables, 1 = slopes on all sides. */
function gable([x, y, z], [w, h, d], { hip = 0, over = 0.4, walls, ...options } = {}) {
  const look = { color: [150, 84, 60], style: LOOK.tiles, ...options }, hw = w / 2 + over, hd = d / 2 + over, back = Math.min(hd, hip * hw), slope = Math.hypot(hw, h), low = y - (over * h) / (w / 2);
  for (const side of [-1, 1]) m.flat([[x + side * hw, low, z - hd], [x + side * hw, low, z + hd], [x, y + h, z + hd - back], [x, y + h, z - hd + back]], [side * h, hw, 0], { ...look, uvs: [[0, 0], [2 * hd, 0], [2 * hd - back, slope], [back, slope]] });
  for (const side of [-1, 1]) {
    if (hip) m.flat([[x - hw, low, z + side * hd], [x + hw, low, z + side * hd], [x, y + h, z + side * (hd - back)]], [0, back || 0.01, side * h], { ...look, uvs: [[0, 0], [2 * hw, 0], [hw, Math.hypot(back, h)]] });
    else m.flat([[x - w / 2, y, z + (side * d) / 2], [x + w / 2, y, z + (side * d) / 2], [x, y + h, z + (side * d) / 2]], [0, 0, side], walls ?? {});
  }
}
/** A pointed roof with flat sides: 4 makes a pyramid, 8 a church spire, 32 a cone. `r` is the distance to a corner. */
function spire([x, y, z], r, h, { sides = 8, turn = Math.PI / sides, ...options } = {}) {
  const ring = polygon(sides, r, x, z, turn), look = { color: [110, 110, 114], style: LOOK.tiles, ...options };
  ring.forEach((a, i) => { const b = ring[(i + 1) % sides], [mx, mz] = [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z], flat = Math.hypot(mx, mz), wide = Math.hypot(a[0] - b[0], a[1] - b[1]); m.flat([[a[0], y, a[1]], [b[0], y, b[1]], [x, y + h, z]], [(mx / flat) * h, flat, (mz / flat) * h], { ...look, uvs: [[0.01, 0], [wide, 0], [wide / 2, Math.hypot(flat, h)]] }); });
}

/** The outline of an opening, from its lower left corner: kind is "flat", "round" or "pointed". */
function opening(w, h, kind) {
  const hw = w / 2, points = [[-hw, 0], [hw, 0]];
  if (kind === "flat") return [...points, [hw, h], [-hw, h]];
  const rise = Math.min(h * 0.8, kind === "pointed" ? w * 0.95 : hw), spring = h - rise, steps = 8;
  for (let i = 0; i <= steps * 2; i++) { const t = i / steps - 1, s = -Math.sign(t) || 1, a = Math.abs(t); points.push(kind === "pointed" ? [s * hw * a ** 0.62, spring + rise * (1 - a ** 1.9)] : [hw * Math.cos((i / steps / 2) * Math.PI), spring + rise * Math.sin((i / steps / 2) * Math.PI)]); }
  return points;
}
/**
 * A window, door or arch laid on a wall. `at`: the middle of its sill, on the wall; `face`: the way the wall looks, in degrees clockwise from north (0 north, 90 east, 180 south, 270 west).
 * `frame`: thickness of the stone around it (0 = none); `bars`: number of upright bars.
 */
function arch([x, y, z], face, w, h, { kind = "pointed", color = [44, 42, 44], style = LOOK.plain, frame = 0.18, frameColor = m.color, bars = 0, proud = 0.06 } = {}) {
  m.within({ at: [x, y, z], turn: Math.PI - deg(face) }, () => {
    const line = opening(w, h, kind);
    m.flat(line.map(([a, b]) => [a, b, proud]), [0, 0, 1], { color, style, uvs: line.map(([a, b]) => [a / 1.2 + 0.01, b / 1.6]) });
    if (frame) m.tube([...line.slice(1), line[0]].map(([a, b]) => [a, b, proud]), frame, { sides: 5, color: frameColor });
    for (let i = 1; i <= bars; i++) m.block([(-w / 2) + (w * i) / (bars + 1), 0, proud + 0.04], [0.1, h * (kind === "flat" ? 1 : 0.86), 0.1], { color: frameColor });
  });
}

/** Teeth along a line of [x, z] points; `y` is a height or a function of (x, z). */
function battlements(points, y, { h = 1.1, w = 1.2, gap = 0.9, thick = 0.6, closed = false, ...options } = {}) {
  const line = closed ? [...points, points[0]] : points, top = typeof y === "function" ? y : () => y;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), count = Math.max(1, Math.round((length + gap) / (w + gap)));
    for (let k = 0; k < count; k++) { const t = (k + 0.5) / count, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); m.within({ at: [x, top(x, z), z], turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }, () => m.block([0, 0, 0], [(length / count) * (w / (w + gap)), h, thick], options)); }
  }
}
/**
 * A thick wall along [x, z] points that stands on the real ground. `height`: above the ground; `level`: instead, one height for its whole top.
 * `teeth`: battlements on its outer edge, false for none; `batter`: how much wider it is at its foot, in metres.
 */
function rampart(points, { height = 8, level, thick = 2, closed = false, teeth = true, batter = 0.6, ...options } = {}) {
  const line = []; (closed ? [...points, points[0]] : points).forEach((point, i, all) => { if (!i) return line.push(point); const before = all[i - 1], steps = Math.max(1, Math.ceil(Math.hypot(point[0] - before[0], point[1] - before[1]) / 7)); for (let k = 1; k <= steps; k++) line.push([lerp(before[0], point[0], k / steps), lerp(before[1], point[1], k / steps)]); });
  const top = (x, z) => level ?? ground(x, z) + height, turn = closed && area(points) < 0 ? -1 : 1; let along = 0;
  const side = line.map((p, i) => { const a = line[i - 1] ?? (closed ? line[line.length - 2] : p), b = line[i + 1] ?? (closed ? line[1] : p), length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [((b[1] - a[1]) / length) * turn, (-(b[0] - a[0]) / length) * turn]; });
  for (let i = 1; i < line.length; i++) {
    const ends = [i - 1, i].map((k) => { const [x, z] = line[k], [nx, nz] = side[k], t = thick / 2; return { x, z, nx, nz, y: top(x, z), low: Math.min(ground(x, z), ground(x + nx * (t + batter), z + nz * (t + batter)), ground(x - nx * t, z - nz * t)) - 2, out: t, foot: t + batter }; }), [a, b] = ends, length = Math.hypot(b.x - a.x, b.z - a.z);
    const uv = (e, k) => [-(along + k * length) / 4 - 0.01, e]; // below 0: cut blocks without piers
    for (const s of [1, -1]) { const foot = s > 0 ? "foot" : "out", at = (e, reach, y) => [e.x + e.nx * s * e[reach], y, e.z + e.nz * s * e[reach]]; m.flat([at(a, foot, a.low), at(b, foot, b.low), at(b, "out", b.y), at(a, "out", a.y)], [a.nx * s, 0.05, a.nz * s], { ...options, uvs: [uv(0, 0), uv(0, 1), uv(1, 1), uv(1, 0)] }); }
    m.flat([[a.x + a.nx * a.out, a.y, a.z + a.nz * a.out], [b.x + b.nx * b.out, b.y, b.z + b.nz * b.out], [b.x - b.nx * b.out, b.y, b.z - b.nz * b.out], [a.x - a.nx * a.out, a.y, a.z - a.nz * a.out]], [0, 1, 0], options);
    along += length;
  }
  if (!closed) for (const k of [0, line.length - 1]) { const [x, z] = line[k], [nx, nz] = side[k], t = thick / 2, out = k ? 1 : -1; m.flat([[x + nx * t, top(x, z), z + nz * t], [x - nx * t, top(x, z), z - nz * t], [x - nx * t, ground(x, z) - 2, z - nz * t], [x + nx * t, ground(x, z) - 2, z + nz * t]], [-nz * out, 0, nx * out], options); }
  if (teeth) battlements(line.map(([x, z], k) => [x + side[k][0] * (thick / 2 - 0.3), z + side[k][1] * (thick / 2 - 0.3)]), top, options);
}

/** A three-cornered piece of a sphere: sails, shells, domes on three feet, petals. Bulges outwards and up from its three corners; `r` is the radius of the sphere, the smaller the rounder. */
function sail([a, b, c], r, { pieces = 18, thick = 0, rim = 0, rimColor, ...given } = {}) {
  const options = { ...given, style: clean(given.style) }, minus = (p, q) => p.map((value, i) => value - q[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const u = minus(b, a), w = minus(c, a), n = cross(u, w), nn = dot(n, n) || 1e-9, flat = cross(n, u).map((value, i) => (value * dot(w, w) + cross(w, n)[i] * dot(u, u)) / (2 * nn)), around = a.map((value, i) => value + flat[i]), wide = Math.hypot(...flat); r = Math.max(r, wide * 1.001);
  const lift = Math.sqrt(r * r - wide * wide), unit = n.map((value) => value / Math.sqrt(nn)), side = unit[1] > 1e-3 ? -1 : unit[1] < -1e-3 ? 1 : dot(unit, [around[0], 0, around[2]]) > 0 ? -1 : 1, middle = around.map((value, i) => value + unit[i] * lift * side);
  const put = (s, t, far) => { const q = a.map((value, i) => value * (1 - s - t) + b[i] * s + c[i] * t - middle[i]), k = far / Math.hypot(...q); return q.map((value, i) => middle[i] + value * k); };
  for (const [far, way] of thick ? [[r, 1], [r - thick, -1]] : [[r, 1]]) { const ids = []; for (let i = 0; i <= pieces; i++) for (let j = 0; j <= pieces - i; j++) { const p = put(i / pieces, j / pieces, far); (ids[i] ??= [])[j] = m.vertex(p, minus(p, middle).map((value) => value * way), options); } for (let i = 0; i < pieces; i++) for (let j = 0; j < pieces - i; j++) { m.triangle(ids[i][j], ids[i + 1][j], ids[i][j + 1]); if (j < pieces - i - 1) m.triangle(ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]); } }
  if (rim) for (const edge of [(t) => put(t, 0, r), (t) => put(0, t, r), (t) => put(t, 1 - t, r)]) m.tube(Array.from({ length: 15 }, (_, i) => edge(i / 14)), rim === true ? 0.2 : rim, { ...options, sides: 6, color: rimColor ?? options.color });
}

/** Calls make(i, angle) n times around the upright axis through [x, z]; inside, +z points outwards and z = r is the rim. */
function around(n, make, { x = 0, y = 0, z = 0, from = 0, to = TAU } = {}) { for (let i = 0; i < n; i++) { const angle = from + ((to - from) * i) / n; m.within({ at: [x, y, z], turn: angle }, () => make(i, angle)); } }

// The same things under both names, so that nobody has to remember which is which.
Object.assign(m, { photo, sail, paint, stripe, lamp, lights, screen, prism, cap, gable, spire, arch, battlements, rampart, around });
const [block, turned, sheet, tube, flat, within] = ["block", "turned", "sheet", "tube", "flat", "within"].map((name) => (...args) => m[name](...args));

// ---- the ground

/** Lays a surface on the real ground, in the shape of `ring`. */
function paint(ring, { lift = 0.07, style = "lawn", color = [88, 112, 58], level, ...options } = {}) {
  ring = tidy(ring); const put = ([x, z]) => m.vertex([x, level ?? ground(x, z) + lift, z], [0, 1, 0], { ...options, style, color, uv: [x, z] }), known = new Map(), id = (p) => { const key = `${p[0].toFixed(2)},${p[1].toFixed(2)}`; if (!known.has(key)) known.set(key, put(p)); return known.get(key); };
  const split = (a, b, c, deep) => { const sides = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])), long = Math.max(...sides); if (long < 5 || deep > 11 || level !== undefined) return m.triangle(id(a), id(b), id(c)); const k = sides.indexOf(long), [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][k], h = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; split(p, h, r, deep + 1); split(h, q, r, deep + 1); };
  for (const [a, b, c] of ears(ring)) split(ring[a], ring[b], ring[c], 0);
}
/** A line painted on the ground along [x, z] points: markings, paths, kerbs, rails. */
function stripe(points, width = 0.12, { lift = 0.11, style = "earth", color = [240, 240, 236], closed = false, ...options } = {}) {
  const line = closed ? [...points, points[0]] : points;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 1e-4) continue; const steps = Math.ceil(long / 3), n = [(-(b[1] - a[1]) / long) * (width / 2), ((b[0] - a[0]) / long) * (width / 2)], grow = width / 2 / long;
    for (let k = 0; k < steps; k++) { const at = (t, side) => { const x = lerp(a[0], b[0], t) + n[0] * side, z = lerp(a[1], b[1], t) + n[1] * side; return [x, ground(x, z) + lift, z]; }, t0 = k ? k / steps : -grow, t1 = k === steps - 1 ? 1 + grow : (k + 1) / steps; m.flat([at(t0, -1), at(t1, -1), at(t1, 1), at(t0, 1)], [0, 1, 0], { ...options, style, color }); }
  }
}
/** Points of a circle or a part of it, for stripe and paint. */
const arc = (x, z, r, from = 0, to = 360, steps = 28) => Array.from({ length: steps + (to - from < 360 ? 1 : 0) }, (_, i) => { const a = deg(from + ((to - from) * i) / steps); return [x + Math.sin(a) * r, z - Math.cos(a) * r]; });

const TREES = [], KINDS_OF_TREES = ["broad", "fir", "bush", "rock", "slender", "palm"];
/** A real tree of the page. `size` 1 is a grown one (bushes and rocks too); `color` only for blossom, autumn and the like. */
function tree(x, z, { kind = "broad", size = 1, color } = {}) { if (!KINDS_OF_TREES.includes(kind)) throw new Error(`There is no tree "${kind}". There are: ${KINDS_OF_TREES.join(", ")}`); if (TREES.length < 400 * 9) { const at = m.frame, px = at.m[0] * x + at.m[2] * z + at.t[0], pz = at.m[6] * x + at.m[8] * z + at.t[2]; TREES.push(px, pz, KINDS_OF_TREES.indexOf(kind), Math.min(3, Math.max(0.1, size)), rand(), ...(color ? color.map((value) => value / 255) : [-1, -1, -1])); } }

// ---- light and pictures

/** A glowing ball: lamps, lanterns. Bright at night. */
function lamp([x, y, z], { size = 0.3, color = [255, 214, 150] } = {}) { m.turned([[0, y - size], [size * 0.7, y - size * 0.7], [size, y], [size * 0.7, y + size * 0.7], [0, y + size]], { at: [x, 0, z], sides: 8, color, style: "shine" }); }
/** Lamps on a cord through [x, y, z] points, which hangs through by `sag`. Several colours take turns. */
function lights(points, { every = 1, size = 0.12, sag = 0.5, colors = [[255, 214, 150]] } = {}) {
  let n = 0; for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), count = Math.max(1, Math.round(long / every)), at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; m.tube(Array.from({ length: 9 }, (_, k) => at(k / 8)), 0.02, { sides: 3, color: [40, 40, 42] }); for (let k = 0; k <= count; k++) lamp(at(k / count), { size, color: colors[n++ % colors.length] }); }
}

/**
 * A picture on a wall or a post: screens, billboards, signs, flags, murals. `at`: the middle of its lower edge; `face`: compass direction it looks; w and h in metres.
 * `draw(c)` paints on c.w by c.h dots, 0, 0 at the top left: c.fill(color), c.rect(x, y, w, h, color), c.circle(x, y, r, color), c.line(x0, y0, x1, y1, color, width), c.text(words, x, y, height, color, "left" | "center" | "right"), c.each((u, v, x, y) => color or null).
 * `lit`: it shines. `dots`: how many across, up to 220.
 */
function screen([x, y, z], face, w, h, draw, { dots = 140, lit = true, frame = 0.18, frameColor = [34, 35, 38], deep = 0.35 } = {}) {
  const cw = Math.max(8, Math.min(220, Math.round(dots))), ch = Math.max(4, Math.min(220, Math.round((cw * h) / w))), cells = new Int32Array(cw * ch).fill(0), code = (c) => { if (!Array.isArray(c)) throw new Error("A colour is [r, g, b]"); return (Math.min(255, Math.max(0, c[0])) << 16) | (Math.min(255, Math.max(0, c[1])) << 8) | Math.min(255, Math.max(0, c[2])); };
  const dot = (px, py, c) => { px = Math.floor(px); py = Math.floor(py); if (px >= 0 && py >= 0 && px < cw && py < ch) cells[py * cw + px] = c; };
  const c = { w: cw, h: ch,
    fill(color) { cells.fill(code(color)); return c; },
    rect(ax, ay, aw, ah, color) { const k = code(color); for (let j = Math.max(0, Math.round(ay)); j < Math.min(ch, Math.round(ay + ah)); j++) for (let i = Math.max(0, Math.round(ax)); i < Math.min(cw, Math.round(ax + aw)); i++) cells[j * cw + i] = k; return c; },
    circle(ax, ay, r, color) { const k = code(color); for (let j = Math.floor(ay - r); j <= ay + r; j++) for (let i = Math.floor(ax - r); i <= ax + r; i++) if (Math.hypot(i + 0.5 - ax, j + 0.5 - ay) <= r) dot(i, j, k); return c; },
    line(ax, ay, bx, by, color, width = 1) { const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1, k = code(color), r = width / 2; for (let s = 0; s <= steps; s++) { const px = lerp(ax, bx, s / steps), py = lerp(ay, by, s / steps); for (let j = Math.floor(py - r); j < py + r; j++) for (let i = Math.floor(px - r); i < px + r; i++) dot(i, j, k); } return c; },
    each(make) { for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const color = make((i + 0.5) / cw, (j + 0.5) / ch, i, j); if (color) cells[j * cw + i] = code(color); } return c; },
    measure(words, size) { return [...String(words)].reduce((sum, letter) => sum + (GLYPHS[letter]?.w ?? 12) * (size / 24), 0); },
    text(words, ax, ay, size, color, align = "left") {
      const k = code(color), s = size / 24, wide = c.measure(words, size); let left = align === "center" ? ax - wide / 2 : align === "right" ? ax - wide : ax;
      for (const letter of String(words)) { const g = GLYPHS[letter]; if (g) for (let j = 0; j < size; j++) for (let i = 0; i < g.w * s; i++) { const gx = Math.floor((i + 0.5) / s), gy = Math.floor((j + 0.5) / s); if (g.rows[gy]?.[gx] === "1") dot(left + i, ay + j, k); } left += (g?.w ?? 12) * s; }
      return c;
    } };
  cells.fill(code([12, 13, 16])); draw(c);
  m.within({ at: [x, y, z], turn: Math.PI - deg(face) }, () => {
    m.block([0, -frame, 0], [w + frame * 2, h + frame * 2, deep], { color: frameColor, style: "plain" });
    const front = deep / 2 + 0.03, dx = w / cw, dy = h / ch, done = new Uint8Array(cw * ch);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { // equal dots become one piece
      if (done[j * cw + i]) continue; const k = cells[j * cw + i]; let wide = 1, high = 1; while (i + wide < cw && cells[j * cw + i + wide] === k && !done[j * cw + i + wide]) wide++;
      grow: while (j + high < ch) { for (let q = 0; q < wide; q++) if (cells[(j + high) * cw + i + q] !== k || done[(j + high) * cw + i + q]) break grow; high++; }
      for (let b = 0; b < high; b++) for (let a = 0; a < wide; a++) done[(j + b) * cw + i + a] = 1;
      const x0 = -w / 2 + i * dx, x1 = x0 + wide * dx, y1 = h - j * dy, y0 = y1 - high * dy; m.flat([[x0, y0, front], [x1, y0, front], [x1, y1, front], [x0, y1, front]], [0, 0, 1], { color: [(k >> 16) & 255, (k >> 8) & 255, k & 255], style: lit ? "shine" : "plain" });
    }
  });
}

/**
 * The picture that the visitor added, sharp as it is. `at`: the middle of its lower edge; `face`: compass direction it looks; w: width in metres, the height follows from the picture (or `h`: then it is cut to fit).
 * `curve`: how far it bends around, in degrees, as on a round corner. `lit`: it shines like a screen.
 */
function photo([x, y, z], face, w, { h = w / PHOTO.ratio, curve = 0, frame = 0.2, frameColor = [34, 35, 38], deep = 0.35 } = {}) {
  if (!PHOTO.ratio) throw new Error("The visitor added no picture");
  const wanted = w / h, [cutU, cutV] = wanted > PHOTO.ratio ? [0, (1 - PHOTO.ratio / wanted) / 2] : [(1 - wanted / PHOTO.ratio) / 2, 0], bend = deg(curve), pieces = bend ? Math.max(6, Math.ceil(Math.abs(curve) / 5)) : 1, r = bend ? w / bend : 0;
  const at = (t, out) => { const a = (t - 0.5) * bend; return bend ? [Math.sin(a) * (r + out), (Math.cos(a) - 1) * r + Math.cos(a) * out, Math.sin(a), Math.cos(a)] : [(t - 0.5) * w, out, 0, 1]; };
  m.within({ at: [x, y, z], turn: Math.PI - deg(face) }, () => {
    for (let i = 0; i < pieces; i++) {
      const [t, s] = [i / pieces, (i + 1) / pieces], [ax, az, anx, anz] = at(t, 0.03), [bx, bz, bnx, bnz] = at(s, 0.03), n = [(anx + bnx) / 2, 0, (anz + bnz) / 2], uv = (k, v) => [cutU + k * (1 - 2 * cutU), cutV + v * (1 - 2 * cutV)];
      m.flat([[ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az]], n, { style: "photo", color: [255, 255, 255], uvs: [uv(t, 1), uv(s, 1), uv(s, 0), uv(t, 0)] });
      const [cx, cz] = at(t, -deep), [dx, dz] = at(s, -deep), back = { color: frameColor, style: "smooth" }; // the case behind it
      m.flat([[dx, -frame, dz], [cx, -frame, cz], [cx, h + frame, cz], [dx, h + frame, dz]], [-n[0], 0, -n[2]], back); const [ex, ez] = at(t, 0), [fx, fz] = at(s, 0);
      for (const [low, high] of [[-frame, 0], [h, h + frame]]) m.flat([[ex, low, ez], [fx, low, fz], [fx, high, fz], [ex, high, ez]], n, back).flat([[ex, high, ez], [fx, high, fz], [dx, high, dz], [cx, high, cz]], [0, 1, 0], back).flat([[ex, low, ez], [fx, low, fz], [dx, low, dz], [cx, low, cz]], [0, -1, 0], back);
    }
    for (const side of [0, 1]) { const [ax, az, nx, nz] = at(side, 0.02), [bx, bz] = at(side, -deep), k = side ? 1 : -1, over = [nz * frame * k, -nx * frame * k]; m.flat([[ax + over[0], -frame, az + over[1]], [bx + over[0], -frame, bz + over[1]], [bx + over[0], h + frame, bz + over[1]], [ax + over[0], h + frame, az + over[1]]], [nz * k, 0, -nx * k], { color: frameColor, style: "smooth" }).flat([[ax, -frame, az], [ax + over[0], -frame, az + over[1]], [ax + over[0], h + frame, az + over[1]], [ax, h + frame, az]], [nx, 0, nz], { color: frameColor, style: "smooth" }); }
  });
}

// ---- soft things: figures, animals, rock. Only written down here; the shaping happens outside, where it is quicker.
const SCULPTURES = [];
Clay = class extends Framed {
  constructor(color = [150, 150, 150], blend = 0) { super(); this.color = color; this.blend = blend; this.parts = []; }
  note(shape, ...args) { if (this.parts.length >= 500) throw new Error("A figure may have 500 pieces"); this.parts.push({ shape, args, frame: this.frame }); return this; }
  ball(...args) { return this.note("ball", ...args); } limb(...args) { return this.note("limb", ...args); } path(...args) { return this.note("path", ...args); } box(...args) { return this.note("box", ...args); } ring(...args) { return this.note("ring", ...args); } turned(...args) { return this.note("turned", ...args); }
};
Model.prototype.add = function (clay, cell, { style = "stone" } = {}) { if (!clay.parts.length) return this; if (!(style in LOOK)) style = unknown(style); SCULPTURES.push({ color: clay.color, blend: clay.blend, parts: clay.parts, cell, style: LOOK[style], frame: this.frame }); return this; };

/** What goes out of the sandbox: numbers, nothing else. */
function RESULT() {
  const count = m.positions.length / 3;
  return [new Float32Array(m.positions), new Float32Array(m.normals), new Float32Array(m.uvs), new Float32Array(m.looks), new Uint32Array(m.index)].map((array) => array.buffer).concat(count, JSON.stringify(SCULPTURES), new Float32Array(TREES).buffer);
}
