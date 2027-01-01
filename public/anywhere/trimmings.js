// What makes a house belong to its town: railings, fire escapes, chimney pots, dormers, tanks, dishes, minarets, wires. How much of it there is says styles.js.
import { STYLE, box, drum } from "./buildings.js";

const BARS = 19, IRON = [38, 39, 42], random = (x, y) => { const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return value - Math.floor(value); };

/** An upright strip between two points; `style` 19 shows it as a railing. */
function strip(mesh, [ax, az], [bx, bz], y, h, [nx, nz], color, { ground, delay, seed }, style = BARS, lift = 0) {
  const length = Math.hypot(bx - ax, bz - az), put = (x, z, u, up) => mesh.vertex(x, y + (u ? lift : 0) + up * h, z, [nx, 0, nz], (u * length) / 0.17, up, color, style, y + up * h - ground, delay, seed);
  mesh.quad(put(ax, az, 0, 0), put(ax, az, 0, 1), put(bx, bz, 1, 1), put(bx, bz, 1, 0));
}
/** A flat plate on a wall, seen from above and below. */
function plate(mesh, points, y, thick, color, { ground, delay, seed }) {
  const put = ([x, z], up, normal) => mesh.vertex(x, y + up, z, normal, 0, 0, color, STYLE.blank, y + up - ground, delay, seed);
  mesh.quad(...points.map((point) => put(point, thick, [0, 1, 0])));
  const [p, q, r, s] = points;
  for (const [a, b] of [[p, q], [q, r], [r, s]]) { const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1, normal = [dz / length, 0, -dx / length]; mesh.quad(put(a, 0, normal), put(a, thick, normal), put(b, thick, normal), put(b, 0, normal)); }
}

/** edge: { a, dx, dz, out, length }. A long balcony with an iron railing. */
export function railing(mesh, { a, dx, dz, out, length }, y, deep, color, info) {
  const at = (along, off) => [a[0] + dx * along + out[0] * off, a[1] + dz * along + out[1] * off];
  plate(mesh, [at(0.1, 0), at(0.1, deep), at(length - 0.1, deep), at(length - 0.1, 0)], y - 0.18, 0.18, color, info);
  strip(mesh, at(0.12, deep - 0.05), at(length - 0.12, deep - 0.05), y, 0.98, out, IRON, info);
}

/** Iron platforms with ladders between them, in front of the windows. `steps`: a whole staircase instead, as beside small Japanese flats. */
export function escape(mesh, { a, dx, dz, out, length }, from, floors, floor, color, info, steps = false) {
  const wide = Math.min(length - 0.4, steps ? 4.4 : 3.3), deep = steps ? 1.25 : 1.05, at = (along, off) => [a[0] + dx * (from + along) + out[0] * off, a[1] + dz * (from + along) + out[1] * off], { ground } = info;
  for (let level = 1; level < floors; level++) {
    const y = ground + level * floor + (steps ? 0 : 0.35), next = level + 1 < floors, flip = level % 2 ? [0.35, wide - 0.35] : [wide - 0.35, 0.35];
    plate(mesh, [at(0, 0.02), at(0, deep), at(wide, deep), at(wide, 0.02)], y, 0.07, color, info);
    strip(mesh, at(0, deep), at(wide, deep), y + 0.05, 0.95, out, color, info);
    strip(mesh, at(0, 0), at(0, deep), y + 0.05, 0.95, [-dx, -dz], color, info);
    strip(mesh, at(wide, deep), at(wide, 0), y + 0.05, 0.95, [dx, dz], color, info);
    if (next || steps) { const low = steps ? y - floor : y; for (const off of [deep * 0.45, deep * 0.9]) strip(mesh, at(flip[0], off), at(flip[1], off), low + 0.05, 0.2, out, color, info, STYLE.blank, floor); }
  }
}

/** A chimney wall across the roof, with its row of clay pots. `at`: the middle; `along`: which way it runs. */
export function pots(mesh, [x, z], along, wide, y, h, wall, info) {
  box(mesh, x, z, along, wide, 0.55, y, h, wall, info);
  box(mesh, x, z, along, wide + 0.16, 0.7, y + h, 0.14, wall.map((value) => value * 0.86), info);
  const count = Math.max(2, Math.round(wide / 0.46));
  for (let i = 0; i < count; i++) { const t = ((i + 0.5) / count - 0.5) * wide; drum(mesh, x + along[0] * t, z + along[1] * t, 0.13, y + h + 0.14, 0.42 + random(x + i, z) * 0.22, [178 + random(i, x) * 24, 92, 56], info, 5); }
}

/** A window that looks out of a steep roof: its own little house. (x, z) lies on the wall below, `out` points away from it. */
export function dormer(mesh, [x, z], [dx, dz], out, y, h, deep, tone, pale, info) {
  const { ground, delay, seed } = info, wide = 1.15, at = (s, off) => [x + (dx * wide * s) / 2 - out[0] * off, z + (dz * wide * s) / 2 - out[1] * off], front = 0.22, put = ([px, pz], py, normal, color) => mesh.vertex(px, py, pz, normal, 0, 0, color, STYLE.blank, py - ground, delay, seed);
  const face = (s0, s1, y0, y1, off, color) => { const n = [out[0], 0, out[1]]; mesh.quad(put(at(s0, off), y0, n, color), put(at(s0, off), y1, n, color), put(at(s1, off), y1, n, color), put(at(s1, off), y0, n, color)); };
  face(-1, 1, y, y + h, front, pale);
  face(-0.68, 0.68, y + 0.14, y + h - 0.16, front - 0.03, [30, 34, 40]);
  face(-0.06, 0.06, y + 0.14, y + h - 0.16, front - 0.05, pale);
  for (const s of [-1, 1]) { const n = [dx * s, 0, dz * s]; mesh.quad(put(at(s, front), y, n, tone), put(at(s, front), y + h, n, tone), put(at(s, deep), y + h, n, tone), put(at(s, deep), y, n, tone)); }
  const n = [out[0] * 0.2, 0.97, out[1] * 0.2]; mesh.quad(put(at(-1.2, front - 0.12), y + h, n, tone), put(at(-1.2, deep), y + h + 0.12, n, tone), put(at(1.2, deep), y + h + 0.12, n, tone), put(at(1.2, front - 0.12), y + h, n, tone));
}

/** A satellite dish that looks to the equator. */
export function dish(mesh, x, z, y, south, info) {
  const { ground, delay, seed } = info, r = 0.52, put = (px, py, pz, normal) => mesh.vertex(px, py, pz, normal, 0, 0, [214, 212, 206], STYLE.blank, py - ground, delay, seed), turn = 0.5 * (random(x, z) - 0.5), nx = Math.sin(turn) * 0.75, nz = Math.cos(turn) * 0.75 * south, ny = 0.66, cy = y + 1.1;
  box(mesh, x, z, [1, 0], 0.07, 0.07, y, 1.1, [90, 90, 90], info);
  const side = [Math.cos(turn), 0, -Math.sin(turn) * south], up = [-ny * nx / 0.75, 0.75, -ny * nz / 0.75], hub = put(x - nx * 0.16, cy - ny * 0.16, z - nz * 0.16, [nx, ny, nz]), rim = Array.from({ length: 10 }, (_, i) => { const c = Math.cos(i * 0.6283) * r, s = Math.sin(i * 0.6283) * r; return put(x + side[0] * c + up[0] * s, cy + up[1] * s, z + side[2] * c + up[2] * s, [nx, ny, nz]); });
  rim.forEach((one, i) => mesh.indices.push(hub, one, rim[(i + 1) % 10]));
  box(mesh, x + nx * 0.4, z + nz * 0.4, [1, 0], 0.09, 0.09, cy + ny * 0.4 - 0.05, 0.1, [70, 70, 72], info);
}

/** A tank of wood on a steel frame, as above the houses of New York. */
export function waterTower(mesh, x, z, y, luck, along, info) {
  const r = 1.45 + luck * 0.5, legs = 2.2 + luck * 1.3, wood = [112 - luck * 26, 82 - luck * 18, 60 - luck * 12];
  for (const [s, t] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(mesh, x + (along[0] * s - along[1] * t) * r * 0.66, z + (along[1] * s + along[0] * t) * r * 0.66, along, 0.2, 0.2, y, legs, [52, 48, 46], info);
  box(mesh, x, z, along, r * 1.9, r * 1.9, y + legs, 0.18, [60, 54, 50], info);
  drum(mesh, x, z, r, y + legs + 0.18, r * 1.75, wood, info, 14, r * 0.62);
  for (const t of [0.25, 0.55, 0.85]) drum(mesh, x, z, r + 0.03, y + legs + 0.18 + r * 1.75 * t, 0.07, [48, 46, 44], info, 14);
}

/** What towers above a house of prayer. `kind`: square (Morocco), pencil (Turkey), minaret, dome, onion, steeple, campanile. (x, z): the corner or end where it stands; `size`: how wide the building is. */
export function tower(mesh, kind, [x, z], along, y, height, size, wall, info) {
  const pale = wall.map((value) => Math.min(255, value * 1.08)), lead = [116, 128, 128];
  if (kind === "square") {
    const w = Math.min(7, Math.max(3.4, size * 0.22)), h = Math.max(20, height * 2.4);
    box(mesh, x, z, along, w, w, y, h, wall, info);
    for (const t of [0.36, 0.62, 0.84]) for (const [s, u] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box(mesh, x + (along[0] * s - along[1] * u) * w * 0.48, z + (along[1] * s + along[0] * u) * w * 0.48, along, s ? 0.3 : w * 0.32, s ? w * 0.32 : 0.3, y + h * t, h * 0.09, [70, 44, 34], info);
    box(mesh, x, z, along, w + 0.4, w + 0.4, y + h * 0.95, h * 0.05, [92, 142, 122], info); // a band of green tiles
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) box(mesh, x + (along[0] * i - along[1] * j) * w * 0.44, z + (along[1] * i + along[0] * j) * w * 0.44, along, w * 0.17, w * 0.17, y + h, 0.9, wall, info);
    box(mesh, x, z, along, w * 0.5, w * 0.5, y + h, h * 0.16, wall, info);
    drum(mesh, x, z, w * 0.27, y + h * 1.16, 0.4, pale, info, 10, w * 0.3);
    drum(mesh, x, z, 0.07, y + h * 1.16 + w * 0.3, 1.8, [196, 160, 70], info, 5);
  } else if (kind === "pencil" || kind === "minaret") {
    const slim = kind === "pencil", h = Math.max(24, height * 2.4), r = slim ? 1.15 : 1.5;
    box(mesh, x, z, along, r * 2.6, r * 2.6, y, h * 0.2, wall, info);
    drum(mesh, x, z, r, y + h * 0.2, h * 0.62, pale, info, 12);
    for (const t of slim ? [0.55, 0.74] : [0.6]) { drum(mesh, x, z, r * 1.55, y + h * t, 0.5, pale, info, 12); drum(mesh, x, z, r * 1.65, y + h * t + 0.5, 0.8, wall, info, 12); }
    drum(mesh, x, z, r * 0.78, y + h * 0.82, h * 0.08, pale, info, 12, 0);
    drum(mesh, x, z, r * (slim ? 1 : 0.95), y + h * 0.9, 0.2, lead, info, 12, slim ? h * 0.15 : r * 1.6);
  } else if (kind === "steeple" || kind === "campanile" || kind === "onion") {
    const w = Math.min(9, Math.max(3.2, size * 0.34)), h = Math.max(13, height * 1.7);
    box(mesh, x, z, along, w, w, y, h, wall, info);
    for (const [s, u] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box(mesh, x + (along[0] * s - along[1] * u) * w * 0.485, z + (along[1] * s + along[0] * u) * w * 0.485, along, s ? 0.3 : w * 0.36, s ? w * 0.36 : 0.3, y + h * 0.76, h * 0.15, [44, 42, 42], info);
    box(mesh, x, z, along, w + 0.6, w + 0.6, y + h, 0.4, pale, info);
    if (kind === "steeple") drum(mesh, x, z, w * 0.6, y + h + 0.4, 0.05, [104, 114, 116], info, 8, w * 2.1);
    else if (kind === "campanile") drum(mesh, x, z, w * 0.68, y + h + 0.4, 0.05, [150, 92, 66], info, 4, w * 0.55);
    else { drum(mesh, x, z, w * 0.36, y + h + 0.4, w * 0.3, pale, info, 12); for (const [r0, r1, a, b] of [[0.36, 0.5, 0.3, 0.5], [0.5, 0.42, 0.5, 0.75], [0.42, 0.2, 0.75, 0.98], [0.2, 0.05, 0.98, 1.25]]) ring(mesh, x, z, w * r0, w * r1, y + h + 0.4 + w * a, w * (b - a), [186, 148, 62], info); }
  }
}
function ring(mesh, x, z, low, high, y, h, color, { ground, delay, seed }, sides = 12) {
  const put = (angle, r, py) => mesh.vertex(x + Math.cos(angle) * r, py, z + Math.sin(angle) * r, [Math.cos(angle) * 0.9, (low - high) / (h || 1), Math.sin(angle) * 0.9].map((value) => Math.max(-1, Math.min(1, value))), 0, 0, color, STYLE.blank, py - ground, delay, seed);
  for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2; mesh.quad(put(b, low, y), put(b, high, y + h), put(a, high, y + h), put(a, low, y)); }
}
/** A round roof: over a mosque, or where a church has its crossing. */
export function dome(mesh, x, z, r, y, color, info) {
  ring(mesh, x, z, r, r, y, r * 0.35, color.map((value) => Math.min(255, value * 1.12)), info, 18);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 0.5, b = ((i + 1) / 6) * Math.PI * 0.5; ring(mesh, x, z, Math.cos(a) * r, Math.cos(b) * r, y + r * 0.35 + Math.sin(a) * r, (Math.sin(b) - Math.sin(a)) * r, color, info, 18); }
  drum(mesh, x, z, 0.08, y + r * 1.35, 1.6, [196, 160, 70], info, 5);
}

/**
 * Poles along the small streets, with their wires. `cellAt(x, z)` gives the mesh to put them in; `isFree(x, z)`: no house stands there.
 */
export function wires(cellAt, { roads, unit }, size, share, groundAt, delayAt, isFree) {
  let left = 1500;
  for (const road of roads) {
    if (!road.lines || road.kind === "motorway" || road.kind === "trunk" || road.kind === "raceway" || road.kind === "primary") continue;
    for (const points of road.lines) {
      let before = null, rest = 9, count = 0;
      const side = random(points[0].x, points[0].y) < 0.5 ? -1 : 1, off = road.width / 2 + 0.55, wanted = random(points[0].y, points[0].x) < share;
      if (!wanted) continue;
      for (let i = 1; i < points.length; i++) {
        const ax = points[i - 1].x * unit, az = points[i - 1].y * unit, dx = points[i].x * unit - ax, dz = points[i].y * unit - az, length = Math.hypot(dx, dz) || 1;
        for (; rest < length; rest += 29) {
          const x = ax + (dx * rest) / length - (dz / length) * off * side, z = az + (dz * rest) / length + (dx / length) * off * side;
          if (x < 0 || z < 0 || x > size || z > size || !isFree(x, z) || left-- < 0) { before = null; continue; }
          const ground = groundAt(x, z), info = { ground, delay: delayAt(x, z) + 0.3, seed: 5 }, mesh = cellAt(x, z), along = [dx / length, dz / length], across = [-along[1], along[0]], high = 9.4 + random(x, z) * 1.6, top = ground + high;
          drum(mesh, x, z, 0.15, ground - 0.2, high + 0.2, [142, 138, 131], info, 6);
          for (const [h, w] of [[0.35, 1.9], [1.15, 1.5]]) box(mesh, x, z, across, w, 0.1, top - h, 0.1, [96, 96, 96], info);
          if (count++ % 3 === 0) drum(mesh, x + across[0] * 0.42, z + across[1] * 0.42, 0.27, top - 2.6, 0.95, [150, 152, 152], info, 8);
          if (before) for (const [sideways, h] of [[-0.85, 0.2], [0, 0.2], [0.85, 0.2], [-0.6, 1.02], [0.3, 2.9]]) { // five wires that hang a little
            const from = [before.x + before.across[0] * sideways, before.z + before.across[1] * sideways, before.top - h], to = [x + across[0] * sideways, z + across[1] * sideways, top - h], span = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, n = [-(to[1] - from[1]) / span, 0, (to[0] - from[0]) / span], thick = h > 2 ? 0.09 : 0.045;
            const ids = Array.from({ length: 5 }, (_, k) => { const t = k / 4, y = from[2] + (to[2] - from[2]) * t - Math.sin(t * Math.PI) * span * 0.022; return [y, y + thick].map((py) => mesh.vertex(from[0] + (to[0] - from[0]) * t, py, from[1] + (to[1] - from[1]) * t, n, 0, 0, [34, 34, 36], STYLE.blank, py - ground, info.delay, 5)); });
            for (let k = 1; k < 5; k++) mesh.quad(ids[k - 1][0], ids[k - 1][1], ids[k][1], ids[k][0]);
          }
          before = { x, z, top, across };
        }
        rest -= length;
      }
    }
  }
}
