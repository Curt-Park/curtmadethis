// Sculpting in code. `Clay` is soft: lumps that melt into each other and get carved, turned into a surface at the end (for bodies, robes, rock).
// `Model` is hard: boxes, turned columns, tubes and bent sheets (for plinths, towers, shells). A model can take in clay.
// Everything is in metres, y up, and looks along +z, so a statue's right hand is at -x.

/** Named here, drawn in `materials.js`. */
export const STONE = 7, METAL = 9, STEEL = 6;

const START = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0], small: 1, large: 1 };
const times = (a, b) => [0, 3, 6].flatMap((row) => [0, 1, 2].map((column) => a[row] * b[column] + a[row + 1] * b[column + 3] + a[row + 2] * b[column + 6]));
const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const invert = ([a, b, c, d, e, f, g, h, i]) => {
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((value) => value / det);
};
/** `turn` spins around the upright axis, `nod` tips forward, `lean` tips towards the statue's left; `size` may differ per axis. */
function move(frame, { at = [0, 0, 0], turn = 0, nod = 0, lean = 0, size = 1 }) {
  const [sx, sy, sz] = Array.isArray(size) ? size : [size, size, size], [c, s, cn, sn, cl, sl] = [Math.cos(turn), Math.sin(turn), Math.cos(nod), Math.sin(nod), Math.cos(-lean), Math.sin(-lean)];
  const spin = times(times([c, 0, s, 0, 1, 0, -s, 0, c], [1, 0, 0, 0, cn, -sn, 0, sn, cn]), [cl, -sl, 0, sl, cl, 0, 0, 0, 1]), [x, y, z] = apply(frame.m, at);
  return { m: times(times(frame.m, spin), [sx, 0, 0, 0, sy, 0, 0, 0, sz]), t: [frame.t[0] + x, frame.t[1] + y, frame.t[2] + z], small: frame.small * Math.min(sx, sy, sz), large: frame.large * Math.max(sx, sy, sz) };
}

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const speck = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Smooth random lumps between -1 and 1, one per unit of length. */
export const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const row = (b, c) => mix(speck(i, j + b, k + c), speck(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
};

class Framed {
  frame = START;
  /** Everything made inside `make` is moved, turned and scaled together. */
  within(change, make) { const before = this.frame; this.frame = move(before, change); make(this); this.frame = before; return this; }
  /** Once as it is and once mirrored; `make` gets 1 and -1. */
  both(make) { make(1); make(-1); return this; }
}

export class Clay extends Framed {
  /** `blend`: how far new lumps melt into what is there, in metres. */
  constructor(color, blend = 0) { super(); this.color = color; this.blend = blend; this.parts = []; }

  part(shape, [cx, cy, cz], reach, { color = this.color, blend = this.blend, cut = false, folds, deep = 0 } = {}) {
    const { m, t, small, large } = this.frame, [x, y, z] = apply(m, [cx, cy, cz]);
    this.parts.push({ shape: folds ? (px, py, pz) => { const d = shape(px, py, pz); return d > deep * 4 ? d - deep : d < deep * -4 ? d + deep : d + folds(px, py, pz); } : shape, inverse: invert(m), t, small, x: x + t[0], y: y + t[1], z: z + t[2], reach: (reach + deep) * large, color, blend: Math.max(1e-6, blend * small), cut, deep: deep * large });
    return this;
  }

  ball(at, size, options) {
    const [rx, ry, rz] = Array.isArray(size) ? size : [size, size, size], [ax, ay, az] = at;
    return this.part((x, y, z) => {
      x = (x - ax) / rx; y = (y - ay) / ry; z = (z - az) / rz;
      const k = Math.hypot(x, y, z), g = Math.hypot(x / rx, y / ry, z / rz);
      return g < 1e-9 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / g;
    }, at, Math.max(rx, ry, rz), options);
  }

  /** A round bar that may get thinner. */
  limb(a, b, ra, rb = ra, options) {
    const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, length = dx * dx + dy * dy + dz * dz || 1e-9;
    return this.part((x, y, z) => {
      x -= ax; y -= ay; z -= az;
      const t = clamp((x * dx + y * dy + z * dz) / length);
      return Math.hypot(x - dx * t, y - dy * t, z - dz * t) - mix(ra, rb, t);
    }, [ax + dx / 2, ay + dy / 2, az + dz / 2], Math.sqrt(length) / 2 + Math.max(ra, rb), options);
  }
  path(points, radii, options) { for (let i = 1; i < points.length; i++) this.limb(points[i - 1], points[i], radii[i - 1], radii[i], options); return this; }

  box(at, [w, h, d], round = 0, options) {
    const [ax, ay, az] = at, hw = w / 2 - round, hh = h / 2 - round, hd = d / 2 - round;
    return this.part((x, y, z) => {
      const qx = Math.abs(x - ax) - hw, qy = Math.abs(y - ay) - hh, qz = Math.abs(z - az) - hd;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
    }, at, Math.hypot(w, h, d) / 2, options);
  }

  /** A ring lying flat. */
  ring(at, radius, thick, options) {
    const [ax, ay, az] = at;
    return this.part((x, y, z) => Math.hypot(Math.hypot(x - ax, z - az) - radius, y - ay) - thick, at, radius + thick, options);
  }

  /** Turned on a lathe: profile = [[radius, y], …] from the bottom up. */
  turned(profile, options) {
    const line = [[0, profile[0][1]], ...profile, [0, profile.at(-1)[1]]], low = profile[0][1], high = profile.at(-1)[1];
    return this.part((x, y, z) => {
      const r = Math.hypot(x, z); let best = 1e18, within = 0;
      for (let i = 1; i < line.length; i++) {
        const [r0, y0] = line[i - 1], [r1, y1] = line[i], dr = r1 - r0, dy = y1 - y0, t = clamp(((r - r0) * dr + (y - y0) * dy) / (dr * dr + dy * dy || 1e-9)), er = r - r0 - dr * t, ey = y - y0 - dy * t;
        best = Math.min(best, er * er + ey * ey);
        if (dy > 0 && y >= y0 && y < y1) within = r0 + (dr * (y - y0)) / dy;
      }
      return y > low && y < high && r < within ? -Math.sqrt(best) : Math.sqrt(best);
    }, [0, (low + high) / 2, 0], Math.hypot((high - low) / 2, Math.max(...profile.map(([r]) => r))), options);
  }

  /** How far a point is from the surface; below zero inside. */
  field(parts, x, y, z) {
    let d = 1e9;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i], { inverse: m, t, blend, cut } = part;
      if (!cut && Math.hypot(x - part.x, y - part.y, z - part.z) - part.reach > d + blend) continue;
      const px = x - t[0], py = y - t[1], pz = z - t[2];
      let e = part.shape(m[0] * px + m[1] * py + m[2] * pz, m[3] * px + m[4] * py + m[5] * pz, m[6] * px + m[7] * py + m[8] * pz) * part.small;
      if (cut) { e = -e; const h = Math.max(blend - Math.abs(d - e), 0) / blend; d = Math.max(d, e) + (h * h * blend) / 4; }
      else { const h = Math.max(blend - Math.abs(d - e), 0) / blend; d = Math.min(d, e) - (h * h * blend) / 4; }
    }
    return d;
  }

  colorAt(parts, x, y, z) {
    let best = 1e9, color = this.color;
    for (const part of parts) {
      if (part.cut) continue;
      const { inverse: m, t } = part, px = x - t[0], py = y - t[1], pz = z - t[2];
      const e = part.shape(m[0] * px + m[1] * py + m[2] * pz, m[3] * px + m[4] * py + m[5] * pz, m[6] * px + m[7] * py + m[8] * pz) * part.small;
      if (e < best) { best = e; color = part.color; }
    }
    return color;
  }

  /** The surface, as triangles about `cell` metres wide ("surface nets"). Only the blocks of space near the surface are looked at. */
  surface(cell) {
    const solid = this.parts.filter((part) => !part.cut), low = ["x", "y", "z"].map((axis) => Math.min(...solid.map((part) => part[axis] - part.reach)) - cell * 2), high = ["x", "y", "z"].map((axis) => Math.max(...solid.map((part) => part[axis] + part.reach)) + cell * 2);
    const B = 8, blocks = low.map((from, i) => Math.ceil((high[i] - from) / cell / B)), [nx, ny, nz] = blocks.map((count) => count * B + 1), values = new Float32Array(nx * ny * nz).fill(1e9), ids = new Int32Array(nx * ny * nz).fill(-1);
    const half = (B * cell * Math.sqrt(3)) / 2, near = (x, y, z, room) => this.parts.filter((part) => Math.hypot(x - part.x, y - part.y, z - part.z) - part.reach < room + part.blend), active = [];
    const tall = high[1] - low[1], shade = [0.006, 0.018, 0.045].map((share) => share * tall);
    for (let bz = 0; bz < blocks[2]; bz++) for (let by = 0; by < blocks[1]; by++) for (let bx = 0; bx < blocks[0]; bx++) {
      const x = low[0] + (bx + 0.5) * B * cell, y = low[1] + (by + 0.5) * B * cell, z = low[2] + (bz + 0.5) * B * cell, parts = near(x, y, z, half + cell);
      if (!parts.some((part) => !part.cut)) continue;
      const loose = Math.max(0, ...parts.map((part) => part.deep + part.blend * 0.5));
      if (Math.abs(this.field(parts, x, y, z)) > half * 1.15 + loose) continue;
      active.push([bx, by, bz, near(x, y, z, half + shade[2] * 2)]);
      for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) {
        const at = ((bz * B + k) * ny + by * B + j) * nx + bx * B + i;
        if (values[at] === 1e9) values[at] = this.field(parts, low[0] + (bx * B + i) * cell, low[1] + (by * B + j) * cell, low[2] + (bz * B + k) * cell);
      }
    }
    const position = [], normal = [], color = [], index = [], step = [1, nx, nx * ny], corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [bx, by, bz, parts] of active) for (let k = bz * B; k < bz * B + B; k++) for (let j = by * B; j < by * B + B; j++) for (let i = bx * B; i < bx * B + B; i++) {
      const at = (k * ny + j) * nx + i; let inside = 0;
      for (const corner of corners) if (values[at + corner] < 0) inside++;
      if (!inside || inside === 8) continue;
      let x = 0, y = 0, z = 0, count = 0;
      for (const [a, b] of edges) {
        const va = values[at + corners[a]], vb = values[at + corners[b]];
        if (va < 0 === vb < 0) continue;
        const t = va / (va - vb); count++;
        x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      }
      x = low[0] + (i + x / count) * cell; y = low[1] + (j + y / count) * cell; z = low[2] + (k + z / count) * cell;
      const e = cell * 0.6, slope = () => [this.field(parts, x + e, y, z) - this.field(parts, x - e, y, z), this.field(parts, x, y + e, z) - this.field(parts, x, y - e, z), this.field(parts, x, y, z + e) - this.field(parts, x, y, z - e)];
      const [gx, gy, gz] = slope(), steep = Math.hypot(gx, gy, gz) || 1, off = clamp(this.field(parts, x, y, z) / Math.max(0.3, steep / (2 * e)), -cell * 0.5, cell * 0.5);
      x -= (gx / steep) * off; y -= (gy / steep) * off; z -= (gz / steep) * off;
      const n = [gx / steep, gy / steep, gz / steep]; let light = 1;
      shade.forEach((reach, s) => { light -= clamp((reach - this.field(parts, x + n[0] * reach, y + n[1] * reach, z + n[2] * reach)) / reach) * [0.16, 0.2, 0.2][s]; }); // hollows are darker
      ids[at] = position.length / 3;
      position.push(x, y, z); normal.push(...n);
      color.push(...this.colorAt(parts, x, y, z).map((value) => clamp(value * light, 0, 255)));
    }
    for (const [bx, by, bz] of active) for (let k = bz * B; k < bz * B + B; k++) for (let j = by * B; j < by * B + B; j++) for (let i = bx * B; i < bx * B + B; i++) {
      const at = (k * ny + j) * nx + i, own = values[at] < 0;
      for (let axis = 0; axis < 3; axis++) {
        if (values[at + step[axis]] < 0 === own) continue;
        const u = step[(axis + 1) % 3], v = step[(axis + 2) % 3], [a, b, c, d] = [ids[at], ids[at - u], ids[at - u - v], ids[at - v]];
        if (a < 0 || b < 0 || c < 0 || d < 0 || a === undefined || b === undefined || c === undefined || d === undefined) continue;
        own ? index.push(a, b, c, a, c, d) : index.push(a, c, b, a, d, c);
      }
    }
    return { position, normal, color, index };
  }
}

export class Model extends Framed {
  positions = []; normals = []; uvs = []; looks = []; index = [];
  constructor(color, style = STONE) { super(); this.color = color; this.style = style; }

  vertex(point, normal, { color = this.color, style = this.style, uv = [0, 0] } = {}) {
    const { m, t } = this.frame, [x, y, z] = apply(m, point), n = apply((this.frame.turns ??= invert([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]])), normal), length = Math.hypot(...n) || 1;
    this.positions.push(x + t[0], y + t[1], z + t[2]);
    this.normals.push(n[0] / length, n[1] / length, n[2] / length);
    this.uvs.push(...uv);
    this.looks.push(...color, style);
    return this.positions.length / 3 - 1;
  }
  /** The side a triangle shows follows from its normals. */
  triangle(a, b, c) {
    const p = this.positions, n = this.normals, [ux, uy, uz, vx, vy, vz] = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]).concat([0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]));
    const facing = (uy * vz - uz * vy) * (n[a * 3] + n[b * 3] + n[c * 3]) + (uz * vx - ux * vz) * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) + (ux * vy - uy * vx) * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    facing < 0 ? this.index.push(a, c, b) : this.index.push(a, b, c);
  }
  /** A flat piece with any number of corners, seen from outside its `normal`. */
  flat(points, normal, options = {}) {
    const ids = points.map((point, i) => this.vertex(point, normal, options.uvs ? { ...options, uv: options.uvs[i] } : options));
    for (let i = 2; i < ids.length; i++) this.triangle(ids[0], ids[i - 1], ids[i]);
    return this;
  }

  /** A block standing on `at`; `top` makes it wider or narrower towards the top. */
  block([x, y, z], [w, h, d], { top = 1, ...options } = {}) {
    const corner = (sx, sz, up) => [x + (sx * w * (up ? top : 1)) / 2, y + (up ? h : 0), z + (sz * d * (up ? top : 1)) / 2], slant = (width) => (width * (1 - top)) / 2 / h;
    for (const [a, b, normal] of [[[-1, 1], [1, 1], [0, slant(d), 1]], [[1, 1], [1, -1], [1, slant(w), 0]], [[1, -1], [-1, -1], [0, slant(d), -1]], [[-1, -1], [-1, 1], [-1, slant(w), 0]]]) this.flat([corner(...a, 0), corner(...b, 0), corner(...b, 1), corner(...a, 1)], normal, options);
    return this.flat([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => corner(a, b, 1)), [0, 1, 0], options).flat([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => corner(a, b, 0)), [0, -1, 0], options);
  }

  /** Turned on a lathe: profile = [[radius, y], …]. Corners sharper than about 40 degrees stay sharp. `wave(angle, y)` changes the radius, `paint` gives the colour, `grid` the windows. */
  turned(profile, { at: [ax, ay, az] = [0, 0, 0], sides = 32, from = 0, to = Math.PI * 2, wave, paint, grid, ...options } = {}) {
    const slopes = profile.slice(1).map(([r, y], i) => { const dr = r - profile[i][0], dy = y - profile[i][1], length = Math.hypot(dr, dy) || 1; return [dy / length, -dr / length]; });
    for (let i = 0; i < slopes.length; i++) {
      const soft = (other) => (other && slopes[i][0] * other[0] + slopes[i][1] * other[1] > 0.76 ? [slopes[i][0] + other[0], slopes[i][1] + other[1]] : slopes[i]), ends = [soft(slopes[i - 1]), soft(slopes[i + 1])];
      const rows = [0, 1].map((end) => Array.from({ length: sides + 1 }, (_, s) => {
        const angle = from + ((to - from) * s) / sides, [r, y] = profile[i + end], radius = r * (wave ? wave(angle, y) : 1), tilt = wave && r > 0 ? (wave(angle + 0.01, y) - wave(angle - 0.01, y)) / 0.02 : 0, [c, z] = [Math.sin(angle), Math.cos(angle)], [out, up] = ends[end];
        return this.vertex([ax + c * radius, ay + y, az + z * radius], [out * (c - z * tilt), up, out * (z + c * tilt)], { ...options, ...(paint && { color: paint(angle, y) }), ...(grid && { uv: grid(angle, y) }) });
      }));
      for (let s = 0; s < sides; s++) { this.triangle(rows[0][s], rows[0][s + 1], rows[1][s + 1]); this.triangle(rows[0][s], rows[1][s + 1], rows[1][s]); }
    }
    return this;
  }

  /** Any bent surface: point(u, v) with u and v from 0 to 1. `inwards` turns it inside out; `around` is a point it must turn its back to. */
  sheet(point, across, up, { inwards = false, around, paint, map, ...options } = {}) {
    const e = 1e-3, rows = Array.from({ length: up + 1 }, (_, j) => Array.from({ length: across + 1 }, (_, i) => {
      const u = i / across, v = j / up, a = point(Math.min(1, u + e), v), b = point(Math.max(0, u - e), v), c = point(u, Math.min(1, v + e)), d = point(u, Math.max(0, v - e));
      const [ux, uy, uz, vx, vy, vz] = [a[0] - b[0], a[1] - b[1], a[2] - b[2], c[0] - d[0], c[1] - d[1], c[2] - d[2]], here = point(u, v);
      const way = around ? Math.sign((uy * vz - uz * vy) * (here[0] - around[0]) + (uz * vx - ux * vz) * (here[1] - around[1]) + (ux * vy - uy * vx) * (here[2] - around[2])) || 1 : inwards ? -1 : 1;
      return this.vertex(here, [(uy * vz - uz * vy) * way, (uz * vx - ux * vz) * way, (ux * vy - uy * vx) * way].map((value) => value * 1e4), { ...options, ...(paint && { color: paint(u, v) }), ...(map && { uv: map(u, v) }) });
    }));
    for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { this.triangle(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]); this.triangle(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]); }
    return this;
  }

  /** A round bar through points; `radii` may be one number. */
  tube(points, radii, { sides = 8, ...options } = {}) {
    const radius = (i) => (Array.isArray(radii) ? radii[i] : radii);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]], way = [0, 1, 2].map((k) => b[k] - a[k]), length = Math.hypot(...way) || 1, [dx, dy, dz] = way.map((value) => value / length), helper = Math.abs(dy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let p = [dy * helper[2] - dz * helper[1], dz * helper[0] - dx * helper[2], dx * helper[1] - dy * helper[0]]; const size = Math.hypot(...p); p = p.map((value) => value / size);
      const q = [dy * p[2] - dz * p[1], dz * p[0] - dx * p[2], dx * p[1] - dy * p[0]], rows = [a, b].map((point, end) => Array.from({ length: sides + 1 }, (_, s) => { const angle = (s / sides) * Math.PI * 2, n = [0, 1, 2].map((k) => p[k] * Math.cos(angle) + q[k] * Math.sin(angle)); return this.vertex(n.map((value, k) => point[k] + value * radius(i - 1 + end)), n, options); }));
      for (let s = 0; s < sides; s++) { this.triangle(rows[0][s], rows[0][s + 1], rows[1][s + 1]); this.triangle(rows[0][s], rows[1][s + 1], rows[1][s]); }
    }
    return this;
  }

  add(clay, cell, { style = this.style } = {}) {
    const { position, normal, color, index } = clay.surface(cell), first = this.positions.length / 3;
    for (let i = 0; i < position.length; i += 3) this.vertex(position.slice(i, i + 3), normal.slice(i, i + 3), { color: color.slice(i, i + 3), style });
    for (const i of index) this.index.push(first + i);
    return this;
  }
  /** Another finished model, moved by the current frame. */
  copy({ positions, normals, uvs, looks, index }) {
    const first = this.positions.length / 3;
    for (let i = 0, k = 0; i < positions.length; i += 3, k++) this.vertex([positions[i], positions[i + 1], positions[i + 2]], [normals[i], normals[i + 1], normals[i + 2]], { color: looks.slice(k * 4, k * 4 + 3), style: looks[k * 4 + 3], uv: [uvs[k * 2], uvs[k * 2 + 1]] });
    for (const i of index) this.index.push(first + i);
    return this;
  }

  /** As buffers for the renderer. `place` moves a local point to where it stands: { x, y, z, facing (radians, clockwise from north) }. */
  buffers({ x: ox, y: oy, z: oz, facing, size = 1, delay, seed }) {
    const count = this.positions.length / 3, c = Math.cos(Math.PI - facing), s = Math.sin(Math.PI - facing), position = new Float32Array(count * 3), normal = new Int8Array(count * 4), info = new Float32Array(count * 3), { positions: p, normals: n } = this;
    for (let i = 0; i < count; i++) {
      const [x, y, z, nx, ny, nz] = [p[i * 3] * size, p[i * 3 + 1] * size, p[i * 3 + 2] * size, n[i * 3], n[i * 3 + 1], n[i * 3 + 2]];
      position.set([ox + x * c + z * s, oy + y, oz - x * s + z * c], i * 3);
      normal.set([(nx * c + nz * s) * 127, ny * 127, (nz * c - nx * s) * 127, 0], i * 4);
      info.set([Math.max(0.01, y), delay, seed], i * 3);
    }
    return { position, normal, uv: new Float32Array(this.uvs), look: new Uint8Array(this.looks), info, index: new Uint32Array(this.index) };
  }
}
