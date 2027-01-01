// Fills the land that the map leaves empty, and lays out where cars and people move. All of it is invented,
// but it follows the real streets: every piece lines up with the road or wall next to it.
export const random = (x, y) => { const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return value - Math.floor(value); };
const STEP = 6; // metres between the points of a route

/** Distance in metres from every pixel to the nearest one that is taken. */
export function clearance(taken, pixels, metres) {
  const far = 1e6, distance = new Float32Array(pixels * pixels), diagonal = Math.SQRT2;
  for (let i = 0; i < distance.length; i++) { const x = i % pixels, y = (i / pixels) | 0; distance[i] = taken[i] || !x || !y || x === pixels - 1 || y === pixels - 1 ? 0 : far; }
  for (let y = 1; y < pixels - 1; y++) for (let x = 1; x < pixels - 1; x++) { const i = y * pixels + x; distance[i] = Math.min(distance[i], distance[i - 1] + 1, distance[i - pixels] + 1, distance[i - pixels - 1] + diagonal, distance[i - pixels + 1] + diagonal); }
  for (let y = pixels - 2; y > 0; y--) for (let x = pixels - 2; x > 0; x--) { const i = y * pixels + x; distance[i] = Math.min(distance[i], distance[i + 1] + 1, distance[i + pixels] + 1, distance[i + pixels + 1] + diagonal, distance[i + pixels - 1] + diagonal); }
  const at = (x, z) => distance[Math.min(pixels - 1, Math.max(0, Math.floor(z / metres))) * pixels + Math.min(pixels - 1, Math.max(0, Math.floor(x / metres)))] * metres;
  const angle = (x, z) => { const reach = metres * 2; return Math.atan2(at(x, z + reach) - at(x, z - reach), at(x + reach, z) - at(x - reach, z)); };
  return { at, angle };
}

/** Parking lots, gardens, squares, courts and pools, packed into the gaps between streets and buildings. */
/** `belongs(x, z)`: is there a house right beside, and no big road; only there people lay something out. Sports courts are never invented: the map knows them. */
export function fillGaps(size, free, isLivedIn, averageAt, isPlaza, belongs, { pools }) {
  const pieces = [], cells = new Map(), CELL = 50, key = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL), spots = [];
  for (let z = 5; z < size; z += 9) for (let x = 5; x < size; x += 9) {
    const px = x + (random(x, z + 3) - 0.5) * 8, pz = z + (random(z + 3, x) - 0.5) * 8, room = free.at(px, pz);
    if (room > 4.5) spots.push([px, pz, Math.min(room - 1, 8 + random(px, pz) * 13)]);
  }
  spots.sort((a, b) => b[2] - a[2]);
  for (const [x, z, r] of [...spots]) if (r > 6) spots.push([x + random(x, z) * 5, z + random(z, x) * 5, 4 + random(z, x) * 2.5]); // small ones for what is left between the large ones
  for (const [x, z, r] of spots) {
    const average = averageAt(x, z);
    if (!average || pieces.length > 1500 || !isLivedIn(x, z) || !belongs(x, z, r)) continue;
    let clear = true;
    for (let i = -1; i < 2 && clear; i++) for (let j = -1; j < 2 && clear; j++) clear = !cells.get(key(x + i * CELL, z + j * CELL))?.some((piece) => Math.hypot(piece.x - x, piece.z - z) < (piece.r + r) * 0.93);
    if (!clear) continue;
    const seed = random(x * 1.7, z * 2.3), dense = average > 8;
    const kind = isPlaza(x, z) ? (seed < 0.6 ? "square" : "garden") : dense ? (r > 8 && seed < 0.36 ? "parking" : seed < 0.76 ? "garden" : "square") : r > 9 && seed < 0.12 ? "parking" : seed < 0.72 ? "garden" : pools && r < 14 && seed < 0.84 ? "pool" : seed < 0.95 ? "beds" : "garden";
    const piece = { x, z, r, kind, seed, turn: free.angle(x, z) + Math.PI / 2, w: r * 1.6, d: r * 1.18 };
    pieces.push(piece);
    const cell = key(x, z);
    cells.has(cell) ? cells.get(cell).push(piece) : cells.set(cell, [piece]);
  }
  return pieces;
}

/** Houses where the map has none although the satellites see a town: rectangles as [x, z] rings, along the streets. `wanted(x, z, r)`: 0 to 1. */
export function missingHouses(size, free, wanted, { small = 3.4, large = 7.5, tight = 0.84 } = {}) {
  const spots = [], houses = [], cells = new Map(), CELL = 20, key = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL), step = small * 1.25;
  for (let z = 6; z < size - 6; z += step) for (let x = 6; x < size - 6; x += step) {
    const px = x + (random(x, z + 7) - 0.5) * step, pz = z + (random(z + 7, x) - 0.5) * step, room = free.at(px, pz);
    if (room > small && random(px * 0.7, pz) < wanted(px, pz, room)) spots.push([px, pz, Math.min(room * 0.92, small + (large - small) * random(pz, px) ** 1.5)]);
  }
  spots.sort((a, b) => b[2] - a[2]);
  for (const [x, z, r] of spots) {
    let clear = houses.length < 5200;
    for (let i = -1; i < 2 && clear; i++) for (let j = -1; j < 2 && clear; j++) clear = !cells.get(key(x + i * CELL, z + j * CELL))?.some((other) => Math.hypot(other.x - x, other.z - z) < (other.r + r) * tight);
    if (!clear) continue;
    const turn = free.angle(x, z), w = r * 0.84, d = r * 0.68, cos = Math.cos(turn), sin = Math.sin(turn), house = { x, z, r, area: w * d * 4, ring: [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + a * cos - b * sin, z + a * sin + b * cos]) };
    houses.push(house);
    const cell = key(x, z);
    cells.has(cell) ? cells.get(cell).push(house) : cells.set(cell, [house]);
  }
  return houses;
}

/** Draws the pieces. `c` is set up in metres; `fine`: pixels are small enough for lines on the ground. */
export function drawPieces(c, pieces, fine, inView) {
  for (const { x, z, r, kind, seed, turn, w, d } of pieces) {
    if (!inView(x, z, r)) continue;
    c.save();
    c.translate(x, z);
    c.rotate(turn);
    const rect = (color, wide, deep, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(-wide / 2, -deep / 2, wide, deep, round); c.fill(); };
    const lines = (color, width) => { c.strokeStyle = color; c.lineWidth = width; };
    if (kind === "parking") {
      rect("#6c6a66", w + 0.8, d + 0.8, 1);
      rect("#515256", w, d, 0.8);
      if (fine) { lines("rgba(208,208,202,.75)", 0.16); c.beginPath(); for (let at = -w / 2 + 1; at < w / 2; at += 2.7) for (const side of d > 13 ? [-1, 1] : [-1]) { c.moveTo(at, (side * d) / 2); c.lineTo(at, side * (d / 2 - 4.8)); } c.stroke(); }
    } else if (kind === "garden") {
      rect("#77736a", w + 0.7, d + 0.7, r * 0.3);
      rect(["#5f6d3b", "#576736", "#6b7443"][Math.floor(seed * 37) % 3], w, d, r * 0.3);
      if (r > 9) { lines("#978f81", 1.5); c.beginPath(); if (seed * 10 % 1 < 0.5) { c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.moveTo(0, -d / 2); c.lineTo(0, d / 2); } else { c.moveTo(-w / 2, -d / 3); c.bezierCurveTo(-w / 8, -d / 2, w / 8, d / 2, w / 2, d / 3); } c.stroke(); }
    } else if (kind === "square") {
      rect("#918879", w, d, 0.5);
      if (fine) { lines("rgba(60,54,46,.45)", 0.14); c.beginPath(); for (let at = -w / 2 + 2; at < w / 2; at += 2) { c.moveTo(at, -d / 2); c.lineTo(at, d / 2); } for (let at = -d / 2 + 2; at < d / 2; at += 2) { c.moveTo(-w / 2, at); c.lineTo(w / 2, at); } c.stroke(); }
      c.fillStyle = "#726a5e"; c.beginPath(); c.arc(0, 0, r * 0.3, 0, 7); c.fill();
      c.fillStyle = seed * 10 % 1 < 0.45 ? "#2f5a62" : "#576736"; c.beginPath(); c.arc(0, 0, r * 0.25, 0, 7); c.fill();
    } else if (kind === "court") {
      const color = ["#47654f", "#7f4a37", "#3c566b"][Math.floor(seed * 53) % 3], long = Math.min(w, 26), short = Math.min(d, 14);
      rect("#5f6b45", w, d, 1);
      rect(color, long, short);
      if (fine) { lines("rgba(245,245,240,.85)", 0.18); c.strokeRect(-long / 2 + 1, -short / 2 + 1, long - 2, short - 2); c.beginPath(); c.moveTo(0, -short / 2 + 1); c.lineTo(0, short / 2 - 1); c.moveTo(1.8, 0); c.arc(0, 0, 1.8, 0, 7); c.stroke(); }
    } else if (kind === "pool") {
      rect("#a89f8e", w * 0.62, d * 0.62, 1);
      rect("#3a8e9e", w * 0.46, d * 0.42, 1.6);
    } else { // vegetable beds
      rect("#63553a", w * 0.8, d * 0.8, 0.5);
      if (fine) { c.save(); c.lineCap = "butt"; c.setLineDash([1, 0.9]); lines(seed * 10 % 1 < 0.5 ? "#4a5f2c" : "#5c6c33", d * 0.7); c.beginPath(); c.moveTo(-w * 0.37, 0); c.lineTo(w * 0.37, 0); c.stroke(); c.restore(); }
    }
    c.restore();
  }
}

/** A patchwork of fields in strips. The same everywhere for one place, so that neighbouring pictures meet. */
export function drawFields(c, { left, top, right, bottom }, turn, fine, alpha, isField) {
  const cos = Math.cos(turn), sin = Math.sin(turn), corners = [[left, top], [right, top], [left, bottom], [right, bottom]].map(([x, z]) => [x * cos + z * sin, z * cos - x * sin]);
  const [uMin, uMax, vMin, vMax] = [Math.min(...corners.map((p) => p[0])), Math.max(...corners.map((p) => p[0])), Math.min(...corners.map((p) => p[1])), Math.max(...corners.map((p) => p[1]))];
  const colors = ["#72763f", "#5b6a34", "#a29557", "#8b7d4c", "#4c5e2c", "#b3a266", "#69733c", "#786144"], STRIP = 92;
  c.save();
  c.rotate(turn);
  c.globalAlpha = alpha;
  c.lineCap = "butt";
  for (let row = Math.floor(vMin / STRIP); row <= vMax / STRIP; row++) {
    const block = 330, first = Math.floor(uMin / block);
    for (let part = first; part <= uMax / block; part++) {
      const cuts = 2 + Math.floor(random(row, part) * 4);
      for (let i = 0; i < cuts; i++) {
        const u = (part + i / cuts) * block + (row % 2) * 60, w = block / cuts, v = row * STRIP, mu = u + w / 2, mv = v + STRIP / 2, x = mu * cos - mv * sin, z = mu * sin + mv * cos, seed = random(row * 7.1 + i, part * 3.3);
        if (!isField(x, z)) continue;
        c.fillStyle = "#48522d";
        c.fillRect(u, v, w, STRIP);
        c.fillStyle = colors[Math.floor(seed * colors.length)];
        c.fillRect(u + 1.2, v + 1.2, w - 2.4, STRIP - 2.4);
        if (fine) { c.save(); c.setLineDash([1.5, 1.7]); c.lineWidth = STRIP - 5; c.strokeStyle = seed > 0.5 ? "rgba(70,82,34,.24)" : "rgba(96,74,40,.2)"; c.beginPath(); c.moveTo(u + 3, mv); c.lineTo(u + w - 3, mv); c.stroke(); c.restore(); }
      }
    }
  }
  c.restore();
}

/** Zebra crossings where a street of the city ends at another one: { x, z, turn, width }. */
export function crossings(lines) {
  const found = [];
  for (const line of lines) {
    if (line.walk || line.raised || !line.people || line.width < 6) continue;
    [0, line.points.length / 3 - 1].forEach((last, end) => {
      if (!line.next[end].length) return;
      const gap = Math.max(...line.next[end].map(([other]) => lines[other].width)) / 2 + 3.4, count = Math.round(gap / line.step), i = end ? last - count : count;
      if (i < 1 || i * line.step > line.length - 3) return;
      const { points } = line, a = (i - 1) * 3, b = Math.min(i + 1, points.length / 3 - 1) * 3;
      const x = points[i * 3], z = points[i * 3 + 2];
      if (!found.some((other) => Math.hypot(other.x - x, other.z - z) < 7)) found.push({ x, z, turn: Math.atan2(points[b + 2] - points[a + 2], points[b] - points[a]), width: line.width });
    });
  }
  return found;
}

/** People strolling around the squares. */
export function strolls(pieces, heightAt) {
  return pieces.filter(({ kind, r }) => kind === "square" && r > 6).slice(0, 90).map(({ x, z, r, seed }) => {
    const count = 25, points = new Float32Array(count * 3), wide = r * (0.62 + seed * 0.2);
    for (let i = 0; i < count; i++) { const angle = (i / (count - 1)) * Math.PI * 2 + seed * 6, px = x + Math.cos(angle) * wide, pz = z + Math.sin(angle) * wide * 0.8; points.set([px, heightAt(px, pz), pz], i * 3); }
    const length = wide * 5.65;
    return { points, step: length / (count - 1), length, walk: true, width: 3, oneWay: false, speed: 1.1, cars: 0, people: 0.16, next: [[], []] };
  });
}

/** Streets and footpaths as evenly spaced points, with the ways to go on at each end. */
export function routes(roads, unit, size, heightAt, averageAt) {
  const SPEED = { motorway: 25, trunk: 19, primary: 14, secondary: 12, tertiary: 10, busway: 11, minor: 7 }, DENSITY = { motorway: 0.024, trunk: 0.026, primary: 0.028, secondary: 0.022, tertiary: 0.015, busway: 0.004, minor: 0.004 };
  const lines = [], ends = new Map(), key = (x, z) => `${Math.round(x / 2)}/${Math.round(z / 2)}`;
  for (const road of roads) {
    const walk = road.kind === "path" || road.kind === "track";
    if (road.area || (road.level && !road.heights) || !(road.kind in SPEED || walk)) continue;
    for (const [part, points] of road.points.entries()) {
      let run = [];
      const flush = () => { if (run.length > 1) add(run, road, walk, road.level ? (x, z) => road.heights[part](x, z) + 0.02 : heightAt); run = []; };
      for (const { x, y } of points) { const px = x * unit, pz = y * unit; if (px < 0 || pz < 0 || px > size || pz > size) flush(); else run.push([px, pz]); }
      flush();
    }
  }
  function add(run, road, walk, heightAt) {
    const lengths = [0];
    for (let i = 1; i < run.length; i++) lengths.push(lengths[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]));
    const length = lengths.at(-1);
    if (length < 14) return;
    const count = Math.max(2, Math.round(length / STEP) + 1), step = length / (count - 1), points = new Float32Array(count * 3);
    let city = 0;
    for (let i = 0, at = 1; i < count; i++) {
      const along = i * step;
      while (at < run.length - 1 && lengths[at] < along) at++;
      const t = (along - lengths[at - 1]) / (lengths[at] - lengths[at - 1] || 1), x = run[at - 1][0] + (run[at][0] - run[at - 1][0]) * t, z = run[at - 1][1] + (run[at][1] - run[at - 1][1]) * t;
      points.set([x, heightAt(x, z), z], i * 3);
      if (i % 5 === 0) city = Math.max(city, averageAt(x, z));
    }
    const busy = city ? 0.35 + Math.min(1, city / 14) * 0.65 : road.kind === "motorway" || road.kind === "trunk" ? 0.4 : 0;
    const line = { points, step, length, walk, raised: !!road.level, width: road.width, oneWay: !road.twoWay, speed: walk ? 1.35 : SPEED[road.kind], cars: walk ? 0 : DENSITY[road.kind] * busy, people: city ? (walk ? 0.05 : road.kind === "motorway" || road.kind === "trunk" ? 0 : 0.055) * busy : 0, next: [[], []] };
    const index = lines.push(line) - 1;
    if (!walk) for (let i = 0; i < count; i++) { const at = key(points[i * 3], points[i * 3 + 2]); ends.has(at) ? ends.get(at).push([index, i]) : ends.set(at, [[index, i]]); }
  }
  lines.forEach((line, index) => {
    if (line.walk) return;
    [0, line.points.length / 3 - 1].forEach((i, end) => {
      const x = line.points[i * 3], z = line.points[i * 3 + 2];
      for (let dx = -2; dx < 3; dx += 2) for (let dz = -2; dz < 3; dz += 2) for (const [other, at] of ends.get(key(x + dx, z + dz)) ?? []) {
        if (other === index || line.next[end].length > 5) continue;
        const { length, step, oneWay } = lines[other], along = at * step;
        if (Math.abs(lines[other].points[at * 3 + 1] - line.points[i * 3 + 1]) > 3) continue; // one runs over the other
        if (along < length - 12) line.next[end].push([other, along, 1]);
        if (along > 12 && !oneWay) line.next[end].push([other, along, -1]);
      }
    });
  });
  return lines;
}
