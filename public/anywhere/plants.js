// Trees, bushes and rocks, all made here. A tree is a trunk that forks into limbs and branches; pictures of leafy twigs hang on the branches,
// lit as parts of one round crown. Each plant comes in three weights: close up, further away, and as a dot in a wood.
import { BufferAttribute, BufferGeometry, CanvasTexture, IcosahedronGeometry, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, Vector3 } from "./vendor/three.js";

const chance = (seed) => { let state = seed * 7919 + 13; return () => { state = (state * 16807) % 2147483647; return state / 2147483647; }; };
const CELL = 512; // the picture has 4 x 2 cells: big leaves, small leaves, needles, a palm frond / bark, palm bark, stone, a tuft
const CELLS = { broad: [0, 1], small: [1, 1], needles: [2, 1], frond: [3, 1], bark: [0, 0], rings: [1, 0], stone: [2, 0], tuft: [3, 0] };

/** Two pictures with the same drawing: colours, and which way every leaf is turned. */
export function leafPictures() {
  const canvases = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: CELL * 4, height: CELL * 2 })), [c, n] = canvases.map((canvas) => canvas.getContext("2d")), next = chance(3);
  n.fillStyle = "rgb(128,128,255)";
  const both = (draw) => { draw(c); draw(n); };
  const inCell = (name, draw) => { const [x, y] = CELLS[name]; both((context) => { context.save(); context.translate(x * CELL, (1 - y) * CELL); context.beginPath(); context.rect(2, 2, CELL - 4, CELL - 4); context.clip(); }); draw(); both((context) => context.restore()); };
  const turned = (x, y, z = 1) => { const long = Math.hypot(x, y, z); return `rgb(${128 + (x / long) * 127},${128 - (y / long) * 127},${128 + (z / long) * 127})`; };

  /** One leaf with a fold along its middle. `light` 0 to 1. */
  const leaf = (x, y, long, wide, turn, light, warm = 0) => {
    const tone = 62 + light * 150, tint = (value) => `rgb(${value * (0.93 + warm * 0.3)},${value},${value * (0.62 + (1 - warm) * 0.16)})`, leanX = (next() - 0.5) * 0.9, leanY = (next() - 0.5) * 0.9;
    const half = (side) => (context) => { context.beginPath(); context.moveTo(0, 0); context.bezierCurveTo(side * wide * 0.9, -long * 0.18, side * wide * 0.95, -long * 0.62, 0, -long); context.closePath(); context.fill(); };
    both((context) => { context.save(); context.translate(x, y); context.rotate(turn); });
    for (const side of [-1, 1]) {
      c.fillStyle = tint(tone * (side > 0 ? 1.1 : 0.86));
      half(side)(c);
      n.fillStyle = turned(Math.cos(turn) * side * 0.5 + leanX, -Math.sin(turn) * side * 0.5 + leanY);
      half(side)(n);
    }
    c.strokeStyle = tint(Math.min(255, tone * 1.32)); c.lineWidth = Math.max(0.8, long * 0.03); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -long * 0.93); c.stroke();
    if (long > 30) { c.globalAlpha = 0.45; c.lineWidth = 0.8; c.beginPath(); for (let k = 1; k < 5; k++) for (const side of [-1, 1]) { c.moveTo(0, -long * 0.17 * k); c.lineTo(side * wide * 0.5, -long * (0.17 * k + 0.13)); } c.stroke(); c.globalAlpha = 1; }
    both((context) => context.restore());
  };
  const stick = (points, width) => { c.strokeStyle = "#6b5d4a"; n.strokeStyle = "rgb(128,128,255)"; both((context) => { context.lineCap = "round"; context.lineWidth = width; context.beginPath(); points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y))); context.stroke(); }); };

  /** A twig that grows up from the middle of the lower edge. */
  const twig = (long, wide, side, perTwig, warm) => {
    const shoots = [[CELL / 2, CELL - 4, -Math.PI / 2, CELL * 0.86]];
    for (let i = 0; i < side; i++) { const t = 0.12 + (i / side) * 0.72, flank = i % 2 ? 1 : -1; shoots.push([CELL / 2 + (next() - 0.5) * 14, CELL * (1 - t * 0.86), -Math.PI / 2 + flank * (0.75 + next() * 0.45), CELL * (0.46 - Math.abs(t - 0.4) * 0.3) * (0.85 + next() * 0.3)]); }
    const leaves = [];
    for (const [x, y, angle, length] of shoots) {
      const end = [x + Math.cos(angle) * length, y + Math.sin(angle) * length + length * 0.06];
      stick([[x, y], [(x + end[0]) / 2, (y + end[1]) / 2 - 6], end], length > CELL * 0.6 ? 7 : 3.5);
      const count = Math.round((perTwig * length) / (CELL * 0.45));
      for (let k = 0; k < count; k++) { const t = 0.12 + 0.88 * ((k + next()) / count), flank = next() < 0.5 ? -1 : 1; leaves.push([x + (end[0] - x) * t, y + (end[1] - y) * t, angle + Math.PI / 2 + flank * (0.45 + next() * 0.95) * (1.15 - t * 0.7), next()]); }
    }
    leaves.sort((a, b) => a[3] - b[3]); // the darker ones lie behind
    for (const [x, y, turn, depth] of leaves) { const size = 0.72 + next() * 0.5; leaf(x, y, long * size, wide * size, turn, 0.12 + depth * 0.62 + next() * 0.26, warm + next() * 0.25); }
  };
  inCell("broad", () => twig(66, 33, 9, 17, 0.1));
  inCell("small", () => twig(38, 19, 13, 27, 0.2));
  inCell("tuft", () => { for (let i = 0; i < 150; i++) { const x = CELL * (0.12 + 0.76 * next()), lean = (x / CELL - 0.5) * 1.3 + (next() - 0.5) * 0.5; leaf(x * 0.5 + CELL * 0.25, CELL - 4, 190 + next() * 270, 10 + next() * 8, lean, 0.2 + (i / 150) * 0.75, 0.3); } });
  inCell("needles", () => {
    const needles = (x, y, angle, length, light) => {
      stick([[x, y], [x + Math.cos(angle) * length, y + Math.sin(angle) * length]], 4);
      for (let k = 0; k < length / 2.1; k++) for (const side of [-1, 1]) {
        const t = (k * 2.1) / length, px = x + Math.cos(angle) * length * t, py = y + Math.sin(angle) * length * t, way = angle + side * (0.85 + next() * 0.35), long = (15 + next() * 9) * (1.05 - t * 0.55), tone = 62 + (light + next() * 0.4) * 110;
        c.strokeStyle = `rgb(${tone * 0.86},${tone},${tone * 0.8})`; n.strokeStyle = turned(Math.cos(way) * 0.7, -Math.sin(way) * 0.7);
        both((context) => { context.lineWidth = 2.7; context.beginPath(); context.moveTo(px, py); context.lineTo(px + Math.cos(way) * long, py + Math.sin(way) * long); context.stroke(); });
      }
    };
    for (let i = 0; i < 15; i++) for (const side of [-1, 1]) { const t = i / 15; needles(CELL / 2, CELL * (0.97 - t * 0.86), -Math.PI / 2 + side * (0.95 - t * 0.35), CELL * 0.46 * (1 - t * 0.82) * (0.8 + next() * 0.3), next() * 0.5); }
    needles(CELL / 2, CELL - 4, -Math.PI / 2, CELL * 0.95, 0.5);
  });
  inCell("frond", () => {
    for (let i = 0; i < 64; i++) for (const side of [-1, 1]) { const t = i / 64, long = CELL * 0.47 * Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.7; leaf(CELL / 2, CELL * (0.98 - t * 0.93), long, 9, side * (1.25 - t * 0.75) + (next() - 0.5) * 0.12, 0.3 + next() * 0.55, 0.15); }
    c.strokeStyle = "#a9a165"; c.lineWidth = 7; c.beginPath(); c.moveTo(CELL / 2, CELL); c.lineTo(CELL / 2, CELL * 0.05); c.stroke();
  });
  inCell("bark", () => {
    c.fillStyle = "#7d6f60"; c.fillRect(0, 0, CELL, CELL); n.fillRect(0, 0, CELL, CELL);
    for (let i = 0; i < 900; i++) { // plates between deep cracks
      const x = next() * CELL, y = next() * CELL, w = 9 + next() * 20, h = 26 + next() * 70, tone = 84 + next() * 74;
      for (const dx of [-CELL, 0, CELL]) { c.fillStyle = `rgb(${tone * 1.05},${tone * 0.95},${tone * 0.83})`; c.beginPath(); c.roundRect(x + dx, y, w, h, 5); c.fill(); c.strokeStyle = "rgba(30,24,18,.55)"; c.lineWidth = 2.4; c.stroke(); for (const [side, at] of [[-1, 0], [1, w - 4]]) { n.fillStyle = turned(side * 0.75, 0); n.fillRect(x + dx + at, y, 4, h); } n.fillStyle = turned((next() - 0.5) * 0.3, (next() - 0.5) * 0.3); n.fillRect(x + dx + 4, y, w - 8, h); }
    }
  });
  inCell("rings", () => {
    c.fillStyle = "#8d7d69"; c.fillRect(0, 0, CELL, CELL); n.fillRect(0, 0, CELL, CELL);
    for (let y = 0; y < CELL; y += 32) { const tone = 105 + next() * 45; c.fillStyle = `rgb(${tone * 1.06},${tone * 0.95},${tone * 0.8})`; c.fillRect(0, y, CELL, 25); c.fillStyle = "rgba(38,29,20,.6)"; for (let x = 0; x < CELL; x += 21) c.fillRect(x + next() * 9, y + 18, 11, 12); n.fillStyle = turned(0, -0.7); n.fillRect(0, y + 21, CELL, 10); n.fillStyle = turned(0, 0.5); n.fillRect(0, y, CELL, 6); }
  });
  inCell("stone", () => {
    c.fillStyle = "#c9c6bf"; c.fillRect(0, 0, CELL, CELL); n.fillRect(0, 0, CELL, CELL);
    for (let i = 0; i < 2600; i++) { const x = next() * CELL, y = next() * CELL, r = 2 + next() ** 3 * 34, tone = 128 + next() * 118; c.fillStyle = `rgba(${tone},${tone * 0.98},${tone * 0.93},.4)`; c.beginPath(); c.ellipse(x, y, r, r * 0.6, next() * 3, 0, 7); c.fill(); if (r > 5) { n.globalAlpha = 0.4; n.fillStyle = turned((next() - 0.5) * 1.1, (next() - 0.5) * 1.1); n.beginPath(); n.ellipse(x, y, r, r * 0.6, next() * 3, 0, 7); n.fill(); n.globalAlpha = 1; } }
  });
  return canvases.map((canvas, i) => Object.assign(new CanvasTexture(canvas), { colorSpace: i ? NoColorSpace : SRGBColorSpace, minFilter: LinearMipmapLinearFilter, anisotropy: 8 }));
}

class Plant {
  positions = []; normals = []; uvs = []; colors = []; index = [];
  vertex(p, normal, [cx, cy], u, v, tone) {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.uvs.push((cx + 0.006 + u * 0.988) / 4, (cy + 0.006 + v * 0.988) / 2);
    this.colors.push(tone, tone, tone);
    return this.positions.length / 3 - 1;
  }
  quad(a, b, c, d) { this.index.push(a, b, c, a, c, d); }

  /** A round, tapering, bent piece of wood. */
  wood(points, radii, sides, cell, tone = 1) {
    const rings = points.map((point, i) => {
      const way = new Vector3().subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize(), across = new Vector3(way.y, -way.x, 0.01).normalize(), other = new Vector3().crossVectors(way, across), ring = [];
      for (let k = 0; k <= sides; k++) { const angle = (k / sides) * Math.PI * 2, normal = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle)); ring.push(this.vertex(point.clone().addScaledVector(normal, radii[i]), normal, CELLS[cell], k / sides, i % 2, tone)); }
      return ring;
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) this.quad(rings[i - 1][k], rings[i][k], rings[i][k + 1], rings[i - 1][k + 1]);
  }

  /** A picture of a twig: starts at `from`, grows along `way` and hangs down by `droop`. `shade(point)` gives [normal, brightness]. */
  spray(from, way, face, long, wide, droop, parts, cell, shade) {
    const side = new Vector3().crossVectors(way, face).normalize(), rows = [];
    for (let i = 0; i <= parts; i++) {
      const t = i / parts, middle = from.clone().addScaledVector(way, long * t);
      middle.y -= droop * t * t * long;
      rows.push([-1, 1].map((s) => { const point = middle.clone().addScaledVector(side, s * wide), [normal, tone] = shade(point, face); return this.vertex(point, normal, CELLS[cell], (s + 1) / 2, t, tone); }));
    }
    for (let i = 1; i < rows.length; i++) this.quad(rows[i - 1][0], rows[i - 1][1], rows[i][1], rows[i][0]);
  }

  get shape() {
    const result = new BufferGeometry();
    for (const [name, list, size] of [["position", this.positions, 3], ["normal", this.normals, 3], ["uv", this.uvs, 2], ["color", this.colors, 3]]) result.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
    return result.setIndex(this.index);
  }
}

const v = (x, y, z) => new Vector3(x, y, z);
const curve = (from, way, length, rise, parts, next, wild) => { // a branch bends towards the light
  const points = [from.clone()], step = way.clone().normalize();
  for (let i = 0; i < parts; i++) { step.y += rise / parts; step.x += (next() - 0.5) * wild; step.z += (next() - 0.5) * wild; step.normalize(); points.push(points.at(-1).clone().addScaledVector(step, length / parts)); }
  return points;
};

/** Leafy tree. `radius`, `height`, `low`: the crown; `leaves`: which twig; `weight`: 0 close up, 1 further away, 2 a dot. */
function leafy(weight, { seed, radius, height, low, trunk, leaves, twigs, size }) {
  const next = chance(seed), tree = new Plant(), middle = low + (height - low) * 0.52, tall = (height - low) / 2, top = low + (height - low) * 0.62, count = [twigs, Math.round(twigs * 0.27), Math.round(twigs * 0.09), 13][weight], grow = (twigs / count) ** 0.4;
  const stem = curve(v(0, -0.3, 0), v(0, 1, 0), top + 0.3, 0.2, 6, next, 0.07);
  const bole = weight < 2 ? stem : [stem[0], stem[3], stem[6]];
  tree.wood(bole, bole.map((_, i) => trunk * (i ? 1 - (i / (bole.length - 1)) * 0.68 : 1.3)), [9, 6, 3, 3][weight], "bark");
  const tips = [], limbs = 8;
  for (let i = 0; i < limbs; i++) {
    const t = 0.36 + 0.6 * (i / (limbs - 1)), at = t * 6, node = stem[Math.floor(at)].clone().lerp(stem[Math.min(6, Math.floor(at) + 1)], at % 1), angle = i * 2.4 + next() * 0.7, steep = 0.35 + t * 0.75;
    const limb = curve(node, v(Math.cos(angle), steep, Math.sin(angle)), radius * (1.02 - Math.abs(t - 0.52) * 0.75), 0.5, 4, next, 0.32);
    if (weight < 2) tree.wood(limb, limb.map((_, k) => trunk * 0.42 * (1 - k * 0.2) + 0.015), weight ? 3 : 5, "bark");
    for (let k = 1; k < 5; k++) for (let fork = 0; fork < 2; fork++) {
      const way = v(Math.cos(angle + (fork ? 0.95 : -0.95) + next() * 0.4), 0.35 + next() * 0.7, Math.sin(angle + (fork ? 0.95 : -0.95) + next() * 0.4)), branch = curve(limb[k], way, radius * (0.52 - k * 0.055), 0.35, 2, next, 0.35);
      if (!weight) tree.wood(branch, [0.055, 0.035, 0.012], 3, "bark");
      tips.push(branch[1], branch[2]);
    }
    tips.push(limb[4]);
  }
  const inward = (point) => Math.hypot(point.x / radius, (point.y - middle) / tall, point.z / radius);
  const shade = (point, face) => {
    const out = v(point.x / radius, (point.y - middle) / tall, point.z / radius), deep = Math.min(1.1, out.length()), up = (point.y - low) / (height - low);
    return [out.normalize().multiplyScalar(0.8).addScaledVector(face, 0.38).add(v(0, 0.18, 0)).normalize(), (0.22 + 0.78 * deep ** 1.5) * (0.6 + 0.45 * up)];
  };
  for (let i = 0; i < count; i++) {
    const tip = tips[Math.floor(((i * 0.6180339) % 1) * tips.length)], from = tip.clone().add(v(next() - 0.5, next() - 0.5, next() - 0.5).multiplyScalar(size * 0.9)), reach = inward(from);
    if (reach > 0.86) { from.y -= middle; from.multiplyScalar(0.86 / reach); from.y += middle; }
    const out = v(from.x / radius, (from.y - middle) / tall + 0.15, from.z / radius).normalize(), way = out.clone().multiplyScalar(0.85).add(v(next() - 0.5, next() - 0.35, next() - 0.5).multiplyScalar(1.5)).normalize();
    const face = v(next() - 0.5, next() * 0.9, next() - 0.5).addScaledVector(out, 0.7).normalize(), long = size * grow * (0.8 + next() * 0.45);
    tree.spray(from, way, face, long, long * 0.52, 0.12 + next() * 0.22, weight ? 1 : 2, weight > 1 ? "small" : leaves, shade);
  }
  return tree.shape;
}

function fir(weight) {
  const next = chance(8), tree = new Plant(), height = 13.4, radius = 3, tiers = [21, 12, 6, 4][weight], each = [9, 6, 4, 3][weight];
  const stem = [0, 0.3, 0.65, 1].map((t) => v(Math.sin(t * 3) * 0.05, -0.3 + t * height, 0));
  tree.wood(stem, [0.3, 0.2, 0.1, 0.02], [8, 5, 3, 3][weight], "bark", 0.8);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = 1.3 + t * (height - 2), reach = radius * (1 - t) ** 0.82 * (0.88 + next() * 0.2) + 0.35;
    for (let k = 0; k < each; k++) {
      const angle = i * 1.7 + (k / each) * 6.283 + next() * 0.3, out = v(Math.cos(angle), 0, Math.sin(angle)), way = out.clone().add(v(0, 0.16 + t * 0.75, 0)).normalize(), long = reach * (0.86 + next() * 0.26);
      const face = v(-out.z, 0, out.x).multiplyScalar((next() - 0.5) * 1.1).add(v(-way.y * out.x, 1, -way.y * out.z)).normalize();
      tree.spray(v(0, y, 0), way, face, long, long * (weight > 1 ? 0.85 : 0.46) * (1 + t * 0.2), 0.42 * (1 - t * 0.6), weight ? 1 : 3, "needles", (point) => {
        const far = Math.min(1, Math.hypot(point.x, point.z) / (reach + 0.01));
        return [v(point.x, 1.1 + far * 0.6, point.z).normalize().lerp(v(out.x, 0.7, out.z).normalize(), 0.4).normalize(), (0.25 + 0.75 * far) * (0.68 + 0.36 * t)];
      });
    }
  }
  return tree.shape;
}

function palm(weight) {
  const next = chance(21), tree = new Plant(), height = 8.6, stem = curve(v(0, -0.3, 0), v(0.12, 1, 0.05), height, 0.05, 8, next, 0.09), crown = stem.at(-1), fronds = [26, 16, 9, 7][weight];
  tree.wood(stem, stem.map((_, i) => (i ? 0.19 - i * 0.007 : 0.32)), [9, 6, 3, 3][weight], "rings");
  for (let i = 0; i < fronds; i++) {
    const t = i / fronds, angle = i * 2.4, way = v(Math.cos(angle), 1.5 - t * 2, Math.sin(angle)).normalize(), side = v(-way.z, 0, way.x).normalize(), face = new Vector3().crossVectors(side, way).normalize(), long = 3 + next() * 0.7;
    tree.spray(crown, way, face, long, long * (weight > 1 ? 0.42 : 0.3), 0.42 + t * 0.3, [6, 3, 2, 1][weight], "frond", (point) => [v(point.x - crown.x, (point.y - crown.y) * 0.6 + 1.8, point.z - crown.z).normalize(), 1 - t * 0.45]);
  }
  return tree.shape;
}

function bush(weight) {
  const next = chance(2), plant = new Plant(), count = [44, 14, 5, 3][weight], size = 0.95 * (44 / count) ** 0.4;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4, r = Math.sqrt(next()) * 0.62, from = v(Math.cos(angle) * r, next() * 0.35, Math.sin(angle) * r), way = v(from.x * 0.9 + (next() - 0.5) * 0.7, 0.75, from.z * 0.9 + (next() - 0.5) * 0.7).normalize();
    plant.spray(from, way, v(next() - 0.5, 0.35, next() - 0.5).normalize(), size, size * 0.5, 0.25, 1, "small", (point) => [v(point.x, point.y * 0.8 + 0.4, point.z).normalize(), 0.3 + Math.min(0.75, point.y * 0.42 + Math.hypot(point.x, point.z) * 0.3)]);
  }
  return plant.shape;
}

function rock(weight) {
  const stone = new IcosahedronGeometry(1, [4, 2, 1, 0][weight]), { position, uv } = stone.attributes, colors = new Float32Array(position.count * 3), [cx, cy] = CELLS.stone;
  const bump = (x, y, z) => Math.sin(x * 4 + 1) * Math.cos(z * 3.3) * 0.16 + Math.abs(Math.sin(x * 6.1 + y * 5.3)) * 0.1 + Math.sin(y * 13 + x * 9) * Math.sin(z * 12) * 0.035;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), k = 0.82 + bump(x, y, z), cut = Math.min(y * k * 0.75, 0.52); // split flat on top
    position.setXYZ(i, x * k * 1.2, cut + 0.3, z * k);
    uv.setXY(i, (cx + 0.1 + (x * 0.4 + 0.4)) / 4, (cy + 0.1 + (z * 0.4 + 0.4)) / 2);
    colors.fill(0.75 + bump(x, y, z) * 1.6, i * 3, i * 3 + 3);
  }
  stone.setAttribute("color", new BufferAttribute(colors, 3));
  stone.computeVertexNormals();
  return stone.setIndex([...Array(position.count).keys()]);
}

/** Every kind of plant, each in three weights. Sizes are in metres. */
export const KINDS = ["broad", "fir", "bush", "rock", "slender", "palm"];
export function plantShapes(rich) {
  const all = (make) => (rich ? [0, 1, 2, 3] : [1, 1, 2, 3]).map(make), k = rich ? 1 : 0.7;
  return {
    broad: all((weight) => leafy(weight, { seed: 5, radius: 3.7, height: 10.4, low: 2.7, trunk: 0.27, leaves: "broad", twigs: 430 * k, size: 1.5 })),
    slender: all((weight) => leafy(weight, { seed: 11, radius: 2.3, height: 11.6, low: 2.2, trunk: 0.22, leaves: "small", twigs: 380 * k, size: 1.25 })),
    fir: all(fir), palm: all(palm), bush: all(bush), rock: all(rock),
  };
}
