// Signs: what shops hang on their houses. The names and places of the shops come from the map; how the signs look, and on which floor they hang, is invented.
import { inside } from "./buildings.js";
import { random } from "./decor.js";

const HIGH = 2048, FLOOR = 3.6;
/** What a panel shows. */
const SIGN = 0, LIVE = 1, AD = 2;

/** Paints signs next to each other into one picture. */
class Atlas {
  x = 8; y = 0; row = 0; known = new Map();
  /** `tones` and `font`: from styles.js. */
  constructor(wide, { tones, font }) { Object.assign(this, { wide, tones, font }); this.canvas = new OffscreenCanvas(wide, HIGH); this.c = this.canvas.getContext("2d"); this.c.fillStyle = "#17181b"; this.c.fillRect(0, 0, wide, HIGH); }
  /** A free spot of w by h pixels, as [x, y], or null when the picture is full. */
  room(w, h) {
    if (this.x + w + 4 > this.wide) { this.x = 8; this.y += this.row + 4; this.row = 0; }
    if (this.y + h + 4 > HIGH) return null;
    const spot = [this.x, this.y]; this.x += w + 4; this.row = Math.max(this.row, h);
    return spot;
  }
  /** Draws once for each `key`; gives the corners in the picture, 0 to 1. */
  draw(key, w, h, paint) {
    if (this.known.has(key)) return this.known.get(key);
    w = Math.min(1000, Math.max(16, Math.round(w))); h = Math.min(700, Math.max(16, Math.round(h)));
    const spot = this.room(w, h); let area = null;
    if (spot) { const { c } = this; c.save(); c.beginPath(); c.rect(...spot, w, h); c.clip(); c.translate(...spot); paint(c, w, h); c.restore(); area = [(spot[0] + 1) / this.wide, (spot[1] + 1) / HIGH, (spot[0] + w - 1) / this.wide, (spot[1] + h - 1) / HIGH]; }
    this.known.set(key, area);
    return area;
  }
  sign(text, w, h, tone, tall = h > w * 1.6, fine = 34) {
    const own = Array.isArray(tone) && tone; if (own) tone = 2;
    tone ??= [...text].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 9973; // a shop always has the same sign
    const scale = Math.min(fine, 460 / Math.max(w, h));
    return this.draw(`${text}/${tone}/${tall ? Math.round((h / w) * 1.5) : Math.round((w / h) * 1.5)}/${tall}`, w * scale, h * scale, (c, pw, ph) => {
      const [back, ink] = own || (tone < 0) ? own || ["#d9d5ca", "#41526e"] : this.tones[tone % this.tones.length]; c.fillStyle = back; c.fillRect(0, 0, pw, ph);
      const seed = text.length * 7 + tone; if (seed % 5 === 0) { c.fillStyle = ink; c.globalAlpha = 0.9; tall ? c.fillRect(0, ph - pw * 0.5, pw, pw * 0.5) : c.fillRect(0, ph * 0.86, pw, ph * 0.14); c.globalAlpha = 1; } else if (seed % 5 === 1) { c.strokeStyle = ink; c.lineWidth = Math.min(pw, ph) * 0.05; c.strokeRect(c.lineWidth, c.lineWidth, pw - c.lineWidth * 2, ph - c.lineWidth * 2); }
      c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle";
      const latin = /^[\x20-ɏ]+$/.test(text);
      if (tall && latin) { c.translate(pw / 2, ph / 2); c.rotate(Math.PI / 2); c.font = `800 ${pw * 0.62}px ${this.font}`; c.fillText(text, 0, 0, ph * 0.9); }
      else if (tall) { const letters = [...text].slice(0, 12), step = Math.min(pw * 0.94, (ph * 0.94) / letters.length); c.font = `900 ${step * 0.86}px ${this.font}`; letters.forEach((letter, i) => { const y = ph / 2 + (i - (letters.length - 1) / 2) * step; if (letter === "ー") { c.save(); c.translate(pw / 2, y); c.rotate(Math.PI / 2); c.fillText(letter, 0, 0); c.restore(); } else c.fillText(letter, pw / 2, y); }); }
      else { c.font = `900 ${ph * 0.64}px ${this.font}`; c.fillText(text, pw / 2, ph * 0.52, pw * 0.92); }
    });
  }
  /** A lit shop behind glass, 6 by 3 metres. */
  shop(kind) {
    return this.draw(`shop ${kind}`, 480, 200, (c, w, h) => {
      const [back, floor, accent] = [["#ffe9c8", "#c98f55", "#8b4a22"], ["#ffcf7a", "#a8651f", "#5c2d0c"], ["#f3f6ff", "#b9c2d6", "#d3121f"], ["#ffd9b0", "#7a3b1e", "#2a1408"], ["#eafff5", "#9fc9b4", "#0b8f4e"], ["#ffe3ee", "#d99ab4", "#8e2a58"]][kind % 6], luck = (i) => random(i * 1.3 + kind, i + kind * 7.7);
      c.fillStyle = back; c.fillRect(0, 0, w, h); c.fillStyle = floor; c.fillRect(0, h * 0.82, w, h * 0.18);
      for (let i = 0; i < 9; i++) { c.fillStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.arc((i + 0.5) * (w / 9), h * 0.1, 7, 0, 7); c.fill(); }
      for (let row = 0; row < 3; row++) { c.fillStyle = accent; c.fillRect(w * 0.05, h * (0.36 + row * 0.16), w * 0.52, 4); for (let i = 0; i < 26; i++) { c.fillStyle = `hsl(${Math.floor(luck(i + row * 40) * 360)} 65% ${40 + luck(i) * 25}%)`; const tall = h * (0.05 + luck(i + row * 11) * 0.07); c.fillRect(w * 0.06 + i * w * 0.0195, h * (0.36 + row * 0.16) - tall, w * 0.014, tall); } }
      for (let i = 0; i < 6; i++) { const x = w * (0.1 + luck(i + 80) * 0.8), s = h * 0.0052; c.fillStyle = ["#241c22", "#3a2f45", "#5b2a2a", "#22324a"][i % 4]; c.beginPath(); c.arc(x, h * 0.45, 10 * s, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - 15 * s, h * 0.45 + 11 * s, 30 * s, 76 * s, 11 * s); c.fill(); }
      c.fillStyle = "rgba(40,36,34,.95)"; for (const x of [0, 0.2, 0.4, 0.6, 0.745, 0.89, 0.985]) c.fillRect(w * x, 0, w * 0.014, h); c.fillRect(0, 0, w, h * 0.03);
      c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(w * 0.62, h * 0.1, w * 0.12, h * 0.84); c.fillRect(w * 0.76, h * 0.1, w * 0.12, h * 0.84);
    });
  }
}

/** Collects flat panels for the renderer. */
class Panels {
  position = []; normal = []; uv = []; info = []; index = [];
  /** Corners a, b along the bottom, seen from the side of `n`. info: what it shows, which one, width / height, when it grows; rise: how high above the ground its foot is. */
  add([ax, az], [bx, bz], y, h, [nx, nz], [u0, v0, u1, v1], [what, which, shape, delay], ground) {
    const first = this.position.length / 3, right = (bx - ax) * nz - (bz - az) * nx > 0; // so that writing never comes out mirrored
    for (const [x, z, top, u] of [[ax, az, 0, u0], [bx, bz, 0, u1], [bx, bz, 1, u1], [ax, az, 1, u0]]) { this.position.push(x, ground + y + top * h, z); this.normal.push(nx * 127, 0, nz * 127, 0); this.uv.push(right ? u : u0 + u1 - u, top ? v0 : v1); this.info.push(what, which, shape, delay, y + top * h); }
    this.index.push(...(right ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => first + i));
  }
}

/**
 * Hangs signs on the houses of a tile. All in metres of the tile.
 * scene: from scenes.js, with x and z in the tile, or, where isScene is false, just a middle and a reach; isOwn: is its middle in this tile; look: the signs of this region, from styles.js; buildings know their `shops`; isStreet(x, z): do people walk here; model: a `Model` that takes what is solid (frames, legs).
 */
export function hangSigns({ buildings, scene, isScene, look, isStreet, groundAt, delayAt, model, isOwn }) {
  const { words: usual, band, wide: spans, stack, column, roofs } = look, words = scene.words ?? usual, atlas = new Atlas(isScene ? 4096 : 2048, look), panels = new Panels(), away = (x, z) => Math.hypot(x - scene.x, z - scene.z), boxes = [];
  for (const building of buildings) {
    const [ring] = building.rings, xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), box = { building, ring, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs), shops: (building.shops ?? []).filter(Boolean).map((name) => name.split(/[（(|／]/)[0].trim().slice(0, 18)) };
    box.x = (box.west + box.east) / 2; box.z = (box.north + box.south) / 2;
    if (away(box.x, box.z) < scene.reach + 40) boxes.push(box);
  }
  const at = (x, z) => boxes.find((box) => x > box.west && x < box.east && z > box.north && z < box.south && inside(box.ring, x, z));
  const whole = [0, 0, 1, 1], steel = isScene ? [60, 62, 66] : [128, 130, 132], groundOf = ({ ring }) => ring.reduce((sum, [x, z]) => sum + groundAt(x, z), 0) / ring.length;
  /** A box behind a panel, so that it is not thin as paper. */
  const frame = ([ax, az], [bx, bz], y, h, [nx, nz], ground, deep = 0.3) => model.within({ at: [(ax + bx) / 2 - nx * (deep / 2 + 0.03), ground + y - 0.12, (az + bz) / 2 - nz * (deep / 2 + 0.03)], turn: -Math.atan2(bz - az, bx - ax) }, () => model.block([0, 0, 0], [Math.hypot(bx - ax, bz - az) + 0.24, h + 0.24, deep], { color: steel }));

  // the boards that belong to this place
  for (const board of isOwn ? scene.boards : []) {
    const line = board.at.map(([x, z]) => [x + scene.x, z + scene.z]), lengths = [0]; for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const long = lengths.at(-1), shape = long / board.h, middle = Math.floor((line.length - 1) / 2), [[ax, az], [bx, bz]] = [line[middle], line[middle + 1]], mx = (ax + bx) / 2, mz = (az + bz) / 2, side = (sx, sz) => (at(mx + sx * 2, mz + sz * 2) ? 1 : 0) + (at(mx + sx * 5, mz + sz * 5) ? 1 : 0), one = [(bz - az) / (lengths[middle + 1] - lengths[middle]), -(bx - ax) / (lengths[middle + 1] - lengths[middle])], front = side(...one), behind = side(-one[0], -one[1]), own = at(mx + one[0] * 2, mz + one[1] * 2) ?? at(mx - one[0] * 2, mz - one[1] * 2), way = front !== behind ? (front < behind ? 1 : -1) : own && (mx - own.x) * one[0] + (mz - own.z) * one[1] < 0 ? -1 : 1;
    const ground = groundAt(mx, mz), area = board.show === "text" ? atlas.sign(board.text, long, board.h, board.tone, !!board.tall, 60) : board.show === "shop" ? atlas.shop(board.shop) : whole, what = { live: LIVE, ad: AD }[board.show] ?? SIGN, which = board.seed ?? board.ad ?? 0;
    if (!area) continue;
    const flip = (one[0] * way) * (bz - az) - (one[1] * way) * (bx - ax) < 0;
    for (const back of board.both ? [1, -1] : [1]) for (let i = 1; i < line.length; i++) {
      const length = lengths[i] - lengths[i - 1], n = [((line[i][1] - line[i - 1][1]) / length) * way * back, (-(line[i][0] - line[i - 1][0]) / length) * way * back], out = board.show === "shop" ? 0.14 : 0.45, shift = ([x, z]) => [x + n[0] * out, z + n[1] * out];
      let [t0, t1] = [lengths[i - 1] / long, lengths[i] / long]; if (flip !== back > 0) [t0, t1] = [1 - t0, 1 - t1];
      const [lo, hi] = [Math.min(t0, t1), Math.max(t0, t1)], uv = [area[0] + (area[2] - area[0]) * lo, area[1], area[0] + (area[2] - area[0]) * hi, area[3]];
      panels.add(shift(line[i - 1]), shift(line[i]), board.y, board.h, n, uv, [what, which, shape, delayAt(mx, mz) + 0.5], ground);
      if (board.show !== "shop" && back > 0) frame(shift(line[i - 1]), shift(line[i]), board.y, board.h, n, ground, board.stands ? 0.8 : 0.35);
      if (board.stands && back > 0) for (let k = 1; k < 5; k++) { const x = line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / 5 - n[0] * 0.3, z = line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / 5 - n[1] * 0.3; model.tube([[x - n[0] * (board.both ? 0 : 4), ground + board.y - 3, z - n[1] * (board.both ? 0 : 4)], [x, ground + board.y + board.h * 0.7, z]], 0.16, { sides: 5, color: steel }); }
    }
  }

  // everybody else
  boxes.sort((a, b) => away(a.x, a.z) - away(b.x, b.z)); // the nearest first: the picture has room for about a thousand signs
  const heroes = new Set(scene.heroes.map(({ x, z }) => at(x + scene.x, z + scene.z)));
  for (const box of boxes) {
    const { building: { height, base, cut }, ring, shops: own } = box, far = away(box.x, box.z), seed = random(box.x * 1.3, box.z);
    if (look.numbers && height > 28 && !base && !cut && ring.length < 13 && !box.building.shops?.length && far < scene.reach) { // the number of a block of flats, high on its narrow walls
      const text = `${101 + Math.floor(seed * 24)}`, ends = ring.map((a, i) => [a, ring[(i + 1) % ring.length]]).filter(([a, b]) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); return long > 7 && long < 14.5; });
      for (const [[ax, az], [bx, bz]] of ends.slice(0, 4)) { const length = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / length, dz = (bz - az) / length, n = [dz, -dx], area = atlas.sign(text, 5, 2.6, -1, false, 26); if (area) panels.add([ax + dx * (length / 2 - 2.5) + n[0] * 0.08, az + dz * (length / 2 - 2.5) + n[1] * 0.08], [ax + dx * (length / 2 + 2.5) + n[0] * 0.08, az + dz * (length / 2 + 2.5) + n[1] * 0.08], height - 8, 2.6, n, area, [SIGN, 0, 2, delayAt(box.x, box.z) + 0.5], groundOf(box)); }
      continue;
    }
    if (heroes.has(box) || base || height < (isScene ? 5 : 3) || far > scene.reach || (!isScene && !box.building.shops?.length)) continue;
    const ground = groundOf(box), delay = delayAt(box.x, box.z) + 0.5, floors = Math.max(1, Math.floor(height / FLOOR)), busy = isScene ? Math.min(1, Math.max(0.12, 1.25 - far / scene.reach)) : Math.min(1, 0.35 + own.length * 0.16), names = [...new Set(own)];
    let turn = Math.floor(seed * 50), used = 0, hung = 0; const next = () => (used < names.length ? names[used++] : words[Math.floor(random(turn++, box.x) * words.length)]); // every shop once, then what such houses usually have
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length], length = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / length, dz = (bz - az) / length, n = [dz, -dx], mx = (ax + bx) / 2, mz = (az + bz) / 2, luck = (k) => random(mx * 0.7 + k * 3.1, mz + k);
      if (length < 2.6 || (!isScene && hung && used >= names.length && luck(7) > busy * 0.6) || at(mx + n[0] * 1.6, mz + n[1] * 1.6) || (cut && ([ax, bx].every((x) => x < 0.5) || [az, bz].every((z) => z < 0.5)))) return;
      if (![2.5, 5, 8, 11].some((step) => isStreet(mx + n[0] * step, mz + n[1] * step))) return;
      const wall = (from, to, out) => [[ax + dx * from + n[0] * out, az + dz * from + n[1] * out], [ax + dx * to + n[0] * out, az + dz * to + n[1] * out]];
      const hang = (area, from, to, y, h, out, what = SIGN, which = 0, deep = 0.22) => { if (!area) return; const [a, b] = wall(from, to, out); panels.add(a, b, y, h, n, area, [what, which, (to - from) / h, delay], ground); if (deep) frame(a, b, y, h, n, ground, deep); };
      const units = Math.max(1, Math.round(length / 6.4)), wide = length / units;
      for (let k = 0; k < units; k++) { // the ground floor: a lit shop and its name above
        if (isScene ? luck(k) > busy + 0.35 : used >= names.length && luck(k) > busy * 0.7) continue;
        hang(atlas.shop(Math.floor(luck(k + 5) * 6)), k * wide + 0.25, (k + 1) * wide - 0.25, 0.15, 2.75, 0.1, SIGN, 0, 0);
        if (luck(k + 11) > band) continue;
        const name = next(), high = height < 4.2 ? 0.7 : 0.95, w = spans ? wide - 0.35 : Math.min(wide - 0.5, 1.4 + name.length * 0.62), from = k * wide + (wide - w) / 2; hang(atlas.sign(name, w, high), from, from + w, Math.min(3.05, height - high - 0.1), high, 0.32);
      }
      hung++;
      for (let floor = 1; floor < Math.min(floors, 9); floor++) { // names in the windows above
        if (luck(floor + 20) > (isScene ? (0.3 + names.length * 0.05) * busy + 0.12 : stack * busy * (floor < 5 ? 1 : 0.4))) continue;
        const name = next(), w = spans && luck(floor + 40) < 0.6 ? Math.min(length * 0.94, 11) : Math.min(length * 0.92, Math.max(2.2, 1.2 + name.length * 0.95)), from = (length - w) * (0.15 + luck(floor + 30) * 0.7); hang(atlas.sign(name, w, 1.25), from, from + w, floor * FLOOR + 1.15, 1.25, 0.22);
      }
      if (height > (isScene ? 8 : 6.5) && luck(60) < (isScene ? 0.35 + 0.6 * busy : column * busy * 1.1)) { // a column of signs that sticks out into the street
        const top = Math.min(height - 1, isScene ? 30 : 5 + 3.4 * Math.max(1, names.length)), spot = luck(61) < 0.5 ? 0.35 : length - 0.35, p = [ax + dx * spot, az + dz * spot];
        for (let y = 4.4; y < top - 1.5;) {
          const name = next(), h = Math.min(top - y, Math.max(1.5, Math.min(4.6, [...name].length * 0.82 + 0.3))), w = 1.15, area = atlas.sign(name, w, h, undefined, h > 1.7);
          if (area && luck(y + 80) < 0.92) { const a = [p[0] + n[0] * 0.3, p[1] + n[1] * 0.3], b = [p[0] + n[0] * (0.3 + w), p[1] + n[1] * (0.3 + w)]; for (const s of [-1, 1]) { const shift = ([x, z]) => [x + dx * 0.14 * s, z + dz * 0.14 * s]; panels.add(shift(a), shift(b), y, h - 0.12, [dx * s, dz * s], area, [SIGN, 0, 1, delay], ground); } model.within({ at: [(a[0] + b[0]) / 2, ground + y - 0.05, (a[1] + b[1]) / 2], turn: -Math.atan2(n[1], n[0]) }, () => model.block([0, 0, 0], [w + 0.08, h - 0.02, 0.24], { color: steel })); }
          y += h;
        }
      }
      if (height > 13 && length > 6 && luck(90) < (isScene ? 0.42 : roofs) * busy) { const w = Math.min(length * 0.9, 13), h = Math.min(7, w * 0.62), from = (length - w) / 2; hang(whole, from, from + w, height + 0.7, h, -0.6, luck(91) < 0.2 ? LIVE : AD, Math.floor(luck(92) * 16), 0.5); }
    });
  }
  const count = panels.position.length / 3, info = new Float32Array(count * 4), rise = new Float32Array(count);
  for (let i = 0; i < count; i++) { info.set(panels.info.slice(i * 5, i * 5 + 4), i * 4); rise[i] = panels.info[i * 5 + 4]; }
  return { position: new Float32Array(panels.position), normal: new Int8Array(panels.normal), uv: new Float32Array(panels.uv), info, rise, index: new Uint32Array(panels.index), picture: atlas.canvas.transferToImageBitmap() };
}
