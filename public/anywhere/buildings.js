// Turns building footprints into one triangle mesh per map tile.
import { buildHall, tiledRoof } from "./halls.js";
import { boxAround, raiseRoof, shapeOf } from "./roofs.js";
import { BAYS, FACE, FLOORS } from "./styles.js";
import { dish, dome, dormer, escape, pots, railing, tower, waterTower } from "./trimmings.js";
import { classifyRings, earcut } from "./vendor/geo.js";

export const STYLE = { house: 0, flats: 1, office: 2, glass: 3, shed: 4, blank: 5, lattice: 6, stone: 7, nave: 8, roof: 10, tiles: 11, rows: 12, metal: 16, thatch: 34 };
/** Added to the number of a wall that has no shop on the ground floor. */
const QUIET = 64;
const FLOOR = Object.assign([3, 3, 3.7, 3.9, 6, 4, 9, 4, 9], FLOORS), BAY = Object.assign([3.4, 3.3, 3.2, 1.7, 6, 4, 9, 4, 5.4], BAYS);
const WALLS = [
  ["#cfc8bb", "#d8d3c8", "#bfb29d", "#8d6654", "#7b5547", "#c4ae95", "#b9b8b3", "#d0b27c", "#a9b8b4", "#86594a", "#d9c7a0", "#b98d74", "#b4c0a4"],
  ["#c6c2b9", "#b5b1a9", "#d0ccc4", "#ada496", "#9c9385", "#bcb3a3", "#a3a6a7", "#8b6152", "#8d8b86", "#cdb98f", "#7c5347", "#b9c3c2", "#d8c9ab", "#977062"],
  ["#a9a59c", "#8f8c85", "#b9b5ab", "#7f776c", "#9f9482", "#74797c", "#c3bfb6", "#735045", "#5e6164", "#c7ad84", "#93a3a6", "#94695a"],
  ["#5f727d", "#4c5f6b", "#738389", "#3f525e", "#667571", "#838f93", "#33424c"],
  ["#a3a6a5", "#8c9293", "#b6b3ab", "#7f8a90", "#9b907e"],
  ["#b3afa6", "#9d9991", "#8d8a83"],
  ["#5e4c3b"],
  ["#cfc6b2", "#c2b8a4", "#d6cfbe", "#b8ad98", "#c9b795"],
  ["#cfc6b4", "#bfb8a8", "#d9d3c6", "#a8a296", "#c9bea6", "#938e84", "#e0dccf"],
];
const BLOCKS = 5;
const AWNINGS = [[176, 52, 44], [44, 98, 72], [38, 82, 122], [206, 146, 46], [122, 44, 58], [204, 98, 48]];
const NAVES = new Set(["church", "cathedral", "chapel", "basilica", "synagogue", "mosque"]), CARVED = new Set(["monastery", "temple", "shrine", "religious", "monument", "triumphal_arch", "castle", "fort", "ruins", "tomb", "mausoleum", "city_gate"]);
/** What a building of this class, or a part of one, is made to look like: "nave" has tall arched windows, "stone" has none. */
export const sacred = (kind) => (NAVES.has(kind) ? "nave" : CARVED.has(kind) ? "stone" : null);
const COLOR_NAMES = { white: "#f0efeb", black: "#33343a", grey: "#9a9a98", gray: "#9a9a98", red: "#a8483a", brown: "#80604a", green: "#5f8a64", blue: "#5a7fa3", yellow: "#dcc271", beige: "#ddcfb2", silver: "#bcc0c2", orange: "#c9804a", tan: "#cdb28c" };
const SMALL = new Set(["shed", "garage", "garages", "carport", "hut", "greenhouse", "roof", "outbuilding", "kiosk", "toilets", "guardhouse", "bungalow", "static_caravan"]);
const TOWERS = new Set(["tower", "communication", "monument", "chimney", "water_tower", "lighthouse", "minaret", "obelisk", "attraction"]);
const HOMES = new Set(["house", "detached", "semidetached_house", "terrace", "cabin", "farm", "bungalow", "houseboat", "villa", "allotment_house"]);
const HALLS = new Set(["industrial", "warehouse", "hangar", "barn", "farm_auxiliary", "factory", "manufacture", "parking", "stadium", "sports_hall", "sports_centre", "train_station", "supermarket", "greenhouse", "cowshed", "stable", "silo", "storage_tank"]);
const CIVIC = new Set(["government", "civic", "public", "townhall", "courthouse", "library", "museum", "embassy", "parliament"]), PALE = ["#cdc7ba", "#d8d3c6", "#c3bdaf", "#bab5a9", "#d2c9b6"];
const MATERIALS = { concrete: "#bbb7ad", stone: "#cbc3b2", marble: "#e4e0d6", granite: "#b3ada3", limestone: "#d4cab4", sandstone: "#c9b18a", brick: "#94584a", wood: "#86664a", timber_framing: "#cfc3ab", metal: "#a2a7a9", plaster: "#dad3c5", stucco: "#dad0bc", clay: "#b98d6c", mud: "#b08a66" };
const COVERS = { copper: "#7ea696", slate: "#585c62", glass: "#9fb4bc", metal: "#9ba1a4", zinc: "#9ba1a4", concrete: "#a9a69e", tar_paper: "#6a6866", grass: "#6f8a4e", thatch: "#8d7a55", stone: "#b3ada0", wood: "#86664a", gold: "#c9a24a" };
const POINTED = { pyramidal: 1, cone: 1, conical: 1, spire: 1, dome: 8, onion: 7, spherical: 6 }, PITCHED = new Set(["gabled", "hipped", "gambrel", "saltbox", "half_hipped", "mansard", "half-hipped"]);

const random = (x, y) => { const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return value - Math.floor(value); };
const pick = (list, value) => list[Math.min(list.length - 1, Math.floor(value * list.length))];
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const tagged = (color, strong = 0.4) => { // mapped colours are often pure red or blue: calm them down
  const hex = /^#[0-9a-f]{6}$/i.test(color ?? "") ? color : COLOR_NAMES[color];
  if (!hex) return undefined;
  const parts = rgb(hex), grey = parts[0] * 0.3 + parts[1] * 0.59 + parts[2] * 0.11; if (Math.max(...parts) - Math.min(...parts) > 190) strong = Math.min(strong, 0.26); // "green" means some green
  return parts.map((value) => 24 * (1.4 - strong) + (grey + (value - grey) * strong) * 0.86);
};
const calm = (color, share = 0.66) => { const grey = color[0] * 0.3 + color[1] * 0.59 + color[2] * 0.11; return color.map((value) => (grey + (value - grey) * share) * 0.97); }; // sunlight makes colours stronger than they are on a chart
const signedArea = (ring) => { let sum = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; return sum / 2; };
export const inside = (ring, x, y) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

/** Cuts a ring to the tile, so that a building on the border is drawn once, half by each tile. */
function clip(ring, size) {
  for (const [axis, limit, sign] of [[0, 0, 1], [0, size, -1], [1, 0, 1], [1, size, -1]]) {
    const result = [], keep = (point) => (point[axis] - limit) * sign >= 0;
    ring.forEach((point, i) => {
      const before = ring[(i + ring.length - 1) % ring.length];
      if (keep(point) !== keep(before)) {
        const t = (limit - before[axis]) / (point[axis] - before[axis]), cut = [before[0] + (point[0] - before[0]) * t, before[1] + (point[1] - before[1]) * t];
        cut[axis] = limit;
        result.push(cut);
      }
      if (keep(point)) result.push(point);
    });
    ring = result;
    if (ring.length < 3) return [];
  }
  return ring;
}

/** Reads a tile layer into [{ rings, properties }], in metres from the tile's north-west corner. */
export function* readPolygons(layer, size) {
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const feature = layer.feature(i);
    if (feature.type !== 3) continue;
    const unit = size / feature.extent;
    for (const polygon of classifyRings(feature.loadGeometry())) {
      let cut = false, whole = null;
      const rings = [];
      for (const source of polygon) {
        let ring = source.map(({ x, y }) => [x * unit, y * unit]);
        const [first, last] = [ring[0], ring.at(-1)];
        if (first[0] === last[0] && first[1] === last[1]) ring.pop();
        if (ring.some(([x, y]) => x < 0 || y < 0 || x > size || y > size)) { if (!rings.length) whole = signedArea(ring) > 0 ? ring : [...ring].reverse(); ring = clip(ring, size); cut = true; }
        if (ring.length < 3) { if (!rings.length) break; continue; }
        const isOuter = !rings.length;
        if (signedArea(ring) > 0 !== isOuter) ring.reverse();
        rings.push(ring);
      }
      if (rings.length) yield { rings, cut, whole, properties: feature.properties };
    }
  }
}

/** Finds the known height of the OpenStreetMap building that covers a point. */
export function heightLookup(polygons) {
  const cells = new Map(), CELL = 40;
  for (const { rings: [ring], properties: { render_height: height, hide_3d: hidden } } of polygons) {
    if (!(height > 0) || height === 5 || hidden) continue; // 5 is the default for "unknown"
    let [west, north, east, south] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of ring) { west = Math.min(west, x); east = Math.max(east, x); north = Math.min(north, y); south = Math.max(south, y); }
    for (let cx = Math.floor(west / CELL); cx <= east / CELL; cx++) for (let cy = Math.floor(north / CELL); cy <= south / CELL; cy++) {
      const key = cx * 1000 + cy;
      cells.has(key) ? cells.get(key).push({ ring, height }) : cells.set(key, [{ ring, height }]);
    }
  }
  return (x, y) => (cells.get(Math.floor(x / CELL) * 1000 + Math.floor(y / CELL)) ?? []).reduce((best, entry) => (entry.height > best && inside(entry.ring, x, y) ? entry.height : best), 0);
}

/** A believable height for a building nobody measured: the average of its block, more for big footprints, less for small ones. */
export function guessHeight(average, area, chance, kind) {
  if (SMALL.has(kind)) return 3;
  const spread = Math.min(1.5, Math.max(0.5, (Math.sqrt(area) / 15) ** 0.6)) * (0.8 + 0.4 * chance);
  const height = (average || 4.5) * spread;
  return Math.max(3, Math.min(height, Math.sqrt(area) * 4.5, area < 60 ? 9 : 300, HALLS.has(kind) ? 14 : 300));
}

class Mesh {
  positions = []; normals = []; uvs = []; colors = []; infos = []; indices = [];
  vertex(x, y, z, normal, u, v, color, style, rise, delay, seed) {
    this.positions.push(x, y, z);
    this.normals.push(normal[0] * 127, normal[1] * 127, normal[2] * 127, 0);
    this.uvs.push(u, v);
    this.colors.push(color[0], color[1], color[2], style);
    this.infos.push(rise, delay, seed);
    return this.positions.length / 3 - 1;
  }
  /** Takes in a finished model that stands at (x, z). `groundAt` tells how high the ground is there. */
  add({ positions, normals, uvs, looks, index }, x, z, groundAt, delayAt, seed) {
    const first = this.positions.length / 3;
    for (let i = 0, k = 0; i < positions.length; i += 3, k++) {
      const px = positions[i] + x, pz = positions[i + 2] + z, [ground, level] = groundAt(px, pz), y = positions[i + 1] + level;
      this.vertex(px, y, pz, [normals[i], normals[i + 1], normals[i + 2]], uvs[k * 2], uvs[k * 2 + 1], [looks[k * 4], looks[k * 4 + 1], looks[k * 4 + 2]], looks[k * 4 + 3], y - ground, delayAt(px, pz), seed);
    }
    for (const i of index) this.indices.push(first + i);
  }
  quad(a, b, c, d) { this.indices.push(a, b, c, a, c, d); }
  get buffers() {
    return { position: new Float32Array(this.positions), normal: new Int8Array(this.normals), uv: new Float32Array(this.uvs), look: new Uint8Array(this.colors), info: new Float32Array(this.infos), index: new Uint32Array(this.indices) };
  }
}

const direction = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1; return [dx / length, dy / length, length]; };

function simplify(ring) { // drops points on a straight line, to recognise plain rectangles
  return ring.filter((point, i) => {
    const [ax, ay] = direction(ring[(i + ring.length - 1) % ring.length], point), [bx, by] = direction(point, ring[(i + 1) % ring.length]);
    return Math.abs(ax * by - ay * bx) > 0.12;
  });
}

/**
 * buildings = [{ rings, cut, properties, height, base, average, chance, solemn ("nave" or "stone"), family (0 to 1, the same for all parts of one building) }]
 * world = { groundAt(x, z), delayAt(x, z), look (an entry of styles.js), isBuilt(x, z), isStreet(x, z), south (1, or -1 in the southern half of the world), facing(x, z) (where a hall looks to), walls (a model), extras(cellAt) (puts more small things in) }
 * detail: how many of the small parts are wanted, 0 to 1.
 * `shops` of a building: the names of the shops in it. `prayer`: "mosque" or "church", with a tower of its own unless the map has one.
 */
export function buildMesh(buildings, size, world) {
  const mesh = new Mesh(), stock = { curved: 1400, balconies: 6000, awnings: 2600, cornices: 14000, railings: 5200, escapes: 900, dormers: 5200, pots: 1500, coolers: 3200, dishes: 1500, roofs: 6500, units: 7000 };
  for (const kind in stock) stock[kind] = Math.round(stock[kind] * (world.detail ?? 1)); // less in tiles further away // the buildings nearest to the chosen point come first
  const cells = Array.from({ length: BLOCKS * BLOCKS }, () => new Mesh()), block = size / BLOCKS, cellAt = (x, z) => cells[Math.min(BLOCKS - 1, Math.max(0, Math.floor(z / block))) * BLOCKS + Math.min(BLOCKS - 1, Math.max(0, Math.floor(x / block)))]; // small parts are kept apart, by block: far away they are not drawn
  buildings = buildings.map((building) => [building, world.delayAt(...building.rings[0][0])]).sort((a, b) => a[1] - b[1]).map(([building]) => building);
  for (const building of buildings) {
    const look = building.quarter ?? world.look;
    const { properties, height, base, average, area, chance, cut, shops, estate, seen } = building; let { rings } = building; const [outer] = rings;
    const kind = properties.class ?? properties.subtype, seed = chance * 100, luck = (n) => random(seed + n, n * 3.7);
    let cx = 0, cz = 0, low = Infinity, ground = 0;
    for (const [x, z] of outer) { const y = world.groundAt(x, z); cx += x; cz += z; ground += y; low = Math.min(low, y); }
    cx /= outer.length; cz /= outer.length; ground = building.floor ?? ground / outer.length; if (building.floor !== undefined) low = Math.min(low, ground); // all parts of a building stand on one level
    const delay = world.delayAt(cx, cz), isPart = base > 0, small = cellAt(cx, cz);
    if (building.hall) { for (const { model, x, z } of buildHall(building, world.facing)) mesh.add(model, x, z, () => [ground, ground + building.hall.onDeck], () => delay, seed); continue; }
    if (building.column) { drum(mesh, cx, cz, building.column, isPart ? ground + base : low, height - base + (isPart ? 0 : ground - low), (tagged(properties.facade_color) ?? rgb(MATERIALS[properties.facade_material] ?? "#cfcabd")), { ground, delay, seed }, 14); continue; }
    if (building.frame) { steelTower(mesh, outer, height, { ground, delay, seed }); continue; }

    const tall = building.tall ?? height; let classical = false; let style = STYLE.flats;
    if (isPart && height - base < 3.3) style = STYLE.blank; // a slab
    else if (TOWERS.has(kind) || (isPart && base > height * 0.6) || height > Math.sqrt(area) * 9) style = STYLE.blank;
    else if (SMALL.has(kind) || (height < 4 && area < 45)) style = STYLE.blank;
    else if (HALLS.has(kind) || (area > 1800 && height < 13 && (kind || !building.quarter))) style = STYLE.shed; // in an old quarter a whole block may be drawn as one
    else if (HOMES.has(kind) || (height < 13 && area < 420 && !["commercial", "retail", "office"].includes(kind))) style = STYLE.house;
    else if (CIVIC.has(kind)) { style = STYLE.office; if (!world.country && height < 34 && !/glass|metal|concrete/.test(properties.facade_material ?? "")) classical = true; }
    else if (kind === "office" || kind === "commercial" || kind === "retail" || kind === "hotel") style = tall > 45 && luck(1) < 0.7 * look.glass ? STYLE.glass : STYLE.office;
    else if (kind === "apartments" || kind === "residential" || kind === "dormitory") style = STYLE.flats;
    else if (tall > 60) style = luck(1) < 0.5 * look.glass ? STYLE.glass : luck(2) < look.offices ? STYLE.office : STYLE.flats;
    else if (tall > 16) style = luck(1) < 0.12 * look.glass ? STYLE.glass : luck(2) < look.offices ? STYLE.office : STYLE.flats;
    if (properties.facade_material === "glass") style = STYLE.glass; else if (estate) style = STYLE.flats;
    const residence = building.solemn === "stone" && !world.country && !building.prayer && area > 260 && height - base > 12 && height < 60 && !/temple|shrine|religious|monument|arch|fort|ruins|tomb|mausoleum|gate/.test(kind ?? ""); // the wings of a palace: rows of plain tall windows under a pitched roof, no church
    if (residence) { style = STYLE.office; classical = true; } else if (building.solemn) style = building.solemn === "nave" && !(isPart && height - base < 9) && Math.sqrt(area) > 7 && height < 60 || building.solemn === "stone" && area > 900 && height - base > 18 ? STYLE.nave : STYLE.stone;

    if (style === STYLE.house && shops?.length > 1 && height > 5) style = STYLE.flats;
    if (style === STYLE.blank && look.faces.house === FACE.mud && !TOWERS.has(kind) && !isPart && height < 9) style = STYLE.house;
    const group = style === STYLE.house ? "house" : style === STYLE.flats ? (height > 28 ? "tower" : "flats") : style === STYLE.office ? "office" : null, face = classical && style === STYLE.office ? FACE.stone : group ? look.faces[group] : style, quiet = style < STYLE.shed && !shops?.length ? QUIET : 0;

    const tint = 0.94 + luck(3) * 0.1;
    const [estateWall, accent] = estate ? (look.estates ? pick(look.estates[estate.high > 58 ? "modern" : "old"], estate.seed) : [pick(look.walls.tower, estate.seed)]).map((color) => rgb(color)) : [], facadeSeed = estate ? estate.seed * 10 + 10 * Math.floor(chance * 9) : seed; // one estate, one pattern, but not the same lamps
    const wall = (tagged(properties.facade_color ?? properties.colour) ?? (MATERIALS[properties.facade_material] && rgb(MATERIALS[properties.facade_material])) ?? estateWall ?? (CIVIC.has(kind) && !building.solemn && style === STYLE.office ? rgb(pick(PALE, luck(4))) : undefined) ?? (group && !building.family ? (color) => calm(color) : (color) => color)(rgb(pick(!building.family && group ? look.walls[group] : building.prayer && ["square", "bare"].includes(look.prayer) ? look.walls.house : WALLS[building.family ? STYLE.nave : style], building.family || luck(4))))).map((value) => Math.min(255, value * tint));
    const corners = simplify(outer), isRound = (ring) => { const n = ring.length, [mx, mz] = ring.reduce(([x, z], p) => [x + p[0] / n, z + p[1] / n], [0, 0]), far = Math.max(...ring.map(([x, z]) => Math.hypot(x - mx, z - mz))); return n > 7 && Math.abs(signedArea(ring)) > 0.78 * Math.PI * far * far; };
    const shape = properties.roof_shape ?? (properties.roof_height > 1.2 && isRound(building.whole ?? outer) ? "dome" : undefined), pointed = POINTED[shape];
    // a recorded roof, over whatever outline. Kinds that the map does not know lose their name on the way: what is left of a hip-and-gable roof is how high it is
    const { roof_height: recorded, roof_material: matter } = properties, whole = building.whole ?? outer, named = shapeOf(shape), guessed = !shape && recorded > 1.2 && simplify(whole).length === 4 ? (properties.roof_direction !== undefined ? "skillion" : "hipped") : undefined, box = (named || guessed) && boxAround(whole), fills = box && Math.abs(signedArea(whole)) / (4 * box.A * box.B) > 0.72;
    const shaped = rings.length === 1 && fills && (guessed || isPart || cut || corners.length !== 4 || !["gabled", "hipped"].includes(named)) ? named ?? guessed : undefined, curved = shaped === "hipped" && guessed && world.country && /tile/.test(matter ?? ""), [wx, wz] = whole.reduce(([x, z], point) => [x + point[0] / whole.length, z + point[1] / whole.length], [0, 0]), isMine = !cut || (wx >= 0 && wz >= 0 && wx < size && wz < size); // a dome on the border between two tiles is drawn by one of them
    const canPitch = !shaped && !cut && rings.length === 1 && !isPart && (corners.length === 4 || (look.roof.curved && style === STYLE.house && ((around) => Math.abs(signedArea(outer)) / (4 * around.A * around.B) > 0.74)(boxAround(outer))));
    const wantsPitch = PITCHED.has(shape) || (!shape && style === STYLE.house && height < 14 && area > 25 && luck(5) < look.roof.pitched * (average < 9 ? 1 : 0.63) * (!seen?.sharp ? 1 : seen.red > 1.28 ? 1.8 : 0.85));
    const wantsSlope = (residence && !shaped && !cut && !pointed && rings.length === 1) || !shaped && !cut && !isPart && !pointed && !(canPitch && wantsPitch) && building.prayer !== "mosque"
      && (wantsPitch || PITCHED.has(shape) || (!shape && height < 34 && area < (look.roof.mansard ? 6000 : 1800) && (group ? (!look.roof.cover || style === STYLE.house) && luck(9) < look.roof.sloped : building.prayer && look.roof.pitched > 0.3)));
    // where houses stand wall to wall, or face the street
    const walls = outer.map((a, i) => { const b = outer[(i + 1) % outer.length], [dx, dz, length] = direction(a, b), out = [dz, -dx], side = (t, off) => [a[0] + (b[0] - a[0]) * t + out[0] * off, a[1] + (b[1] - a[1]) * t + out[1] * off]; return { a, dx, dz, out, length, middle: side(0.5, 0), open: cut || [0.25, 0.5, 0.75].filter((t) => world.isBuilt(...side(t, 1.5))).length < 2, street: length > 2.4 && [4, 8, 12].some((off) => world.isStreet(...side(0.5, off))) }; });
    const isMansard = look.roof.mansard && group && wantsSlope && height > 8 && style !== STYLE.house && (!shape || PITCHED.has(shape));
    const steep = isMansard && inset(outer, walls.map(({ open }) => (open ? 1.35 : 0))), yardRoof = !steep && wantsSlope && rings.length > 1 && slopedRings(rings, height > 14 ? 4.2 : 3), slope = steep || yardRoof || (wantsSlope && rings.length === 1 && shrink(corners, residence ? 5.5 : building.prayer ? Math.min(11, Math.sqrt(area) * 0.3) : style === STYLE.house ? Math.sqrt(area) * 0.34 : 2.2));
    if (look.parts.court && group && !cut && !isPart && rings.length === 1 && area > 130 && height < 13 && luck(21) < look.parts.court) { const yard = shrink(corners, Math.sqrt(area) * 0.31); if (yard && yard.depth > 2.4 && Math.abs(signedArea(yard.ring)) > 9) rings = [outer, [...yard.ring].reverse()]; } // houses around a yard
    const top = ground + height;
    let eaves = top, roofHeight = 0;
    if (shaped) { roofHeight = Math.min(recorded || box.B * (shaped === "skillion" ? 0.3 : 0.62), (height - base) * (isPart ? 1 : 0.7)); eaves = top - roofHeight; }
    else if (pointed || (canPitch && wantsPitch)) {
      const [, , sideA] = direction(corners[0], corners[1] ?? corners[0]), [, , sideB] = direction(corners[1] ?? corners[0], corners[2] ?? corners[0]);
      roofHeight = Math.min(properties.roof_height || (pointed ? Math.sqrt(area) * (pointed > 1 ? 0.5 : 0.6) : (look.roof.curved ? boxAround(outer).B * 2 * 1.3 : Math.min(sideA, sideB)) * 0.34 * (look.roof.steep ?? 1)), (height - base) * (pointed ? (isPart ? 1 : 0.95) : look.roof.steep > 2 ? 0.72 : 0.55));
      eaves = top - roofHeight;
    } else if (slope) {
      roofHeight = steep ? 2.9 : Math.min(slope.depth * (style === STYLE.house || building.prayer || yardRoof ? 0.62 : 1.4), building.prayer ? 8 : 4, height * 0.4);
      eaves = top - roofHeight;
    }
    const parapet = !roofHeight && !isPart && (height > 6 && area > 70 || (look.roof.parapet > 1 && height > 3.4 && area > 24)) ? look.roof.parapet : 0;
    const bottom = isPart ? ground + base : low - 1, levels = properties.num_floors - (properties.min_floor ?? 0), told = levels > 0 && (eaves - bottom) / levels > 2.3 && (eaves - bottom) / levels < 9 && !estate ? Math.round(((eaves - ground) * levels) / (eaves - bottom)) : 0, floors = Math.max(1, told || Math.round((eaves - ground) / (residence ? 5.4 : FLOOR[face]))), floor = (eaves - ground) / floors;

    // Walls. Short edges that follow a curve share one run of windows.
    for (const ring of rings) {
      const count = ring.length, edges = ring.map((point, i) => direction(point, ring[(i + 1) % count]));
      const turns = edges.map((edge, i) => { const before = edges[(i + count - 1) % count]; return edge[0] * before[0] + edge[1] * before[1] < 0.92; });
      const start = Math.max(0, turns.indexOf(true));
      for (let k = 0; k < count;) {
        let run = 0, n = 0;
        do { run += edges[(start + k + n) % count][2]; n++; } while (k + n < count && !turns[(start + k + n) % count]);
        const bays = Math.max(1, Math.round(run / BAY[face])), perMetre = (run < 1.6 ? 0 : bays) / run;
        for (let along = 0; n > 0; n--, k++) {
          const i = (start + k) % count, a = ring[i], b = ring[(i + 1) % count], [dx, dz, length] = edges[i];
          const u = along * perMetre, u2 = (along + length) * perMetre;
          along += length;
          if ((a[0] === b[0] && (a[0] === 0 || a[0] === size)) || (a[1] === b[1] && (a[1] === 0 || a[1] === size))) continue; // the cut between two tiles
          const blank = ring === outer && ((look.party && group && height < 30 && !walls[i].open) || (face === FACE.slab && run < (estate?.high > 58 ? 6.4 : 14.5))); // no windows in the wall to the neighbour, nor at the narrow end of a slab
          const normal = [dz, 0, -dx], put = (point, y, uAt) => mesh.vertex(point[0], y, point[1], normal, blank ? -1 : uAt, (y - ground) / floor, accent && (blank || (estate.high > 58 && run < 15 && random(run * 7.3, estate.seed * 91) < 0.42)) ? accent : wall, face + quiet, y - ground, delay, facadeSeed);
          mesh.quad(put(a, bottom, u), put(a, eaves, u), put(b, eaves, u2), put(b, bottom, u2));
        }
      }
    }

    if (!isPart && !cut && style < STYLE.stone) relief(small, walls, { look, stock, style, face, luck, wall, eaves, floor, floors, height, area, shops, flat: !roofHeight, info: { ground, delay, seed } });

    const asSeen = (tone) => (seen && !look.roof.cover ? tone.map((value, k) => value + (seen.color[k] - value) * seen.sure) : tone), roofTone = tagged(properties.roof_color, 0.6)?.map((value) => value * 0.82) ?? (COVERS[matter] && !(matter === "copper" && !roofHeight) && calm(rgb(COVERS[matter]))), tileTone = asSeen(calm(rgb(pick(look.roof.tiles, luck(6))), 0.6).map((value) => value * (0.88 + luck(33) * 0.2))), cover = STYLE[look.roof.cover] ?? (look.roof.metal && !roofTone ? STYLE.metal : STYLE.tiles);
    if (shaped) {
      const info = { ground, delay, seed }, tone = roofTone ?? tileTone;
      if (curved) { if (isMine) mesh.add(turnModel(tiledRoof(world.country, box.A, box.B, roofHeight, roofTone), box.way), box.mid[0], box.mid[1], () => [ground, eaves], () => delay, seed); }
      else raiseRoof({ ring: outer, whole, shape: shaped, eaves, rise: roofHeight, bearing: properties.roof_direction, across: properties.roof_orientation === "across", earcut, triangle: (a, b, c) => mesh.indices.push(a, b, c),
        put: (x, y, z, normal, along, up, isWall) => (isWall ? mesh.vertex(x, y, z, normal, along / BAY[face], (y - ground) / floor, wall, STYLE.blank, y - ground, delay, seed) : mesh.vertex(x, y, z, normal, along, up, tone, ["round", "skillion", "sawtooth"].includes(shaped) && !/tile/.test(matter ?? "") ? STYLE.metal : cover, y - ground, delay, seed)) });
    } else if (steep) { // a mansard: a steep storey with windows in it, a nearly flat roof of metal, and chimneys where two houses meet
      const info = { ground, delay, seed }, tone = roofTone ?? tileTone, lead = tone.map((value) => Math.min(255, value * 1.22 + 10)), pale = [222, 219, 210];
      outer.forEach((a, i) => {
        const j = (i + 1) % outer.length, b = outer[j], a2 = steep.ring[i], b2 = steep.ring[j], { dx, dz, out, open, length, street } = walls[i], lean = open ? Math.hypot(roofHeight, 1.35) : 1;
        const normal = open ? [(dz * roofHeight) / lean, 1.35 / lean, (-dx * roofHeight) / lean] : [dz, 0, -dx], put = (point, y) => mesh.vertex(point[0], y, point[1], normal, open ? point[0] * dx + point[1] * dz : -1, open ? (y - eaves) * 1.6 : 0, open ? tone : wall, open ? cover : STYLE.blank, y - ground, delay, seed);
        mesh.quad(put(a, eaves), put(a2, top), put(b2, top), put(b, eaves));
        if (open && length > 3 && luck(i + 70) < look.parts.dormer) { const count = Math.floor((length - 1.2) / 2.9), gap = length / (count + 1); for (let k = 1; k <= count && stock.dormers > 0; k++) { stock.dormers--; dormer(small, [a[0] + dx * gap * k, a[1] + dz * gap * k], [dx, dz], out, eaves + 0.45, 1.75, 1.35, tone, pale, info); } }
        if (!open && length > 4 && luck(i + 40) < 0.75 * look.parts.pots && stock.pots-- > 0) { const wide = Math.min(length * 0.5, 2 + luck(i + 41) * 2.6), t = 0.25 + luck(i + 42) * 0.5; pots(small, [a[0] + dx * length * t - out[0] * 0.35, a[1] + dz * length * t - out[1] * 0.35], [dx, dz], wide, top - 0.4, 1.7 + luck(i + 43) * 0.9, luck(44) < 0.45 ? [146, 92, 70] : [206, 194, 170], info); }
      });
      const ridge = inset(steep.ring, walls.map(({ open }) => (open ? 3.6 : 0)));
      if (ridge && rings.length === 1) {
        steep.ring.forEach((a, i) => { const j = (i + 1) % outer.length, b = steep.ring[j], { dx, dz } = walls[i], put = (point, y) => mesh.vertex(point[0], y, point[1], [dz * 0.2, 0.97, -dx * 0.2], point[0] * dx + point[1] * dz, 0, lead, cover, y - ground, delay, seed); mesh.quad(put(a, top), put(ridge.ring[i], top + 0.9), put(ridge.ring[j], top + 0.9), put(b, top)); });
        lid(mesh, [ridge.ring], top + 0.9, lead, info, cover);
      } else lid(mesh, [steep.ring, ...rings.slice(1)], top, lead, info, cover);
      for (const ring of rings.slice(1)) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], [dx, dz] = direction(a, b), put = (point, y) => mesh.vertex(point[0], y, point[1], [dz, 0, -dx], point[0] * dx + point[1] * dz, 0, tone, cover, y - ground, delay, seed); mesh.quad(put(a, eaves), put(a, top), put(b, top), put(b, eaves)); });
    } else if (yardRoof) { // a roof that slopes to the street and to the yard
      const info = { ground, delay, seed }, tone = roofTone ?? tileTone;
      rings.forEach((ring, n) => ring.forEach((a, i) => {
        const j = (i + 1) % ring.length, b = ring[j], a2 = yardRoof.rings[n][i], b2 = yardRoof.rings[n][j], [dx, dz] = direction(a, b), lean = Math.hypot(roofHeight, yardRoof.depth), put = (point, y) => mesh.vertex(point[0], y, point[1], [(dz * roofHeight) / lean, yardRoof.depth / lean, (-dx * roofHeight) / lean], point[0] * dx + point[1] * dz, (y - eaves) * 1.6, tone, cover, y - ground, delay, seed);
        mesh.quad(put(a, eaves), put(a2, top), put(b2, top), put(b, eaves));
      }));
      lid(mesh, yardRoof.rings, top, tone.map((value) => value * 0.95), info, cover === STYLE.tiles ? STYLE.roof : cover);
    } else if (slope) {
      const info = { ground, delay, seed }, tone = roofTone ?? tileTone;
      corners.forEach((a, i) => {
        const j = (i + 1) % corners.length, b = corners[j], a2 = slope.ring[i], b2 = slope.ring[j], [dx, dz] = direction(a, b), lean = Math.hypot(roofHeight, slope.depth);
        const normal = [(dz * roofHeight) / lean, slope.depth / lean, (-dx * roofHeight) / lean], put = (point, y) => mesh.vertex(point[0], y, point[1], normal, point[0] * dx + point[1] * dz, (y - eaves) * 1.6, tone, cover, y - ground, delay, seed);
        mesh.quad(put(a, eaves), put(a2, top), put(b2, top), put(b, eaves));
      });
      lid(mesh, [slope.ring], top, tone.map((value) => value * 0.94), info, cover === STYLE.tiles ? STYLE.roof : cover);
    } else if (roofHeight && !pointed && look.roof.curved && stock.curved-- > 0) {
      curvedRoof(mesh, boxAround(outer), eaves, roofHeight, roofTone ?? tileTone, wall, cover, look.roof.curved === "korea" ? 1 : 0.6, { ground, delay, seed });
    } else if (roofHeight && !pointed) pitchedRoof(mesh, corners, eaves, roofHeight, roofTone ?? tileTone, wall, shape, { ground, delay, seed, floor, style, luck, small, cover, chimney: look.parts.chimney ?? 0.75, hips: look.roof.hip ?? 0.35, out: look.roof.reach ?? 0.45 });
    else if (pointed && !isMine) { /* the other tile has it */ }
    else if (pointed) pointedRoof(mesh, whole, wx, wz, eaves, roofHeight, pointed, roofTone ?? rgb("#8d9a94"), { ground, delay, seed }, shape, matter === "glass");
    else {
      const { old } = look.roof, color = roofTone ?? asSeen(calm(rgb(pick(old && height < old.most && area < 450 && (group === "house" || group === "flats") && luck(12) < old.share ? old.flat : look.roof.flat, luck(8))), 0.8)), y = eaves - parapet, isTin = look.roof.tin && group && height < 9 && luck(10) < look.roof.tin;
      lid(mesh, rings, y, isTin ? rgb(pick(look.roof.tiles, luck(6))) : color, { ground, delay, seed }, isTin ? STYLE.metal : STYLE.roof);
      if (parapet && !isTin && area > 42 && !cut && style < STYLE.stone && (area > 110 || stock.roofs-- > 0)) rooftop(mesh, small, rings, area, height, y, luck, { ground, delay, seed, wall }, look, seen?.sharp ? { ...stock, units: 0, dishes: 0 } : stock, world.south); // on a photo the small things are there already
    }
    if (building.prayer && !isPart && !cut) sanctuary(mesh, building.prayer, look, { outer, walls, cx, cz, area, height, top, ground, wall, isPlain: !roofHeight }, { ground, delay, seed });
  }
  world.extras?.(cellAt);
  if (world.walls) mesh.add(world.walls, 0, 0, (x, z) => [world.groundAt(x, z), 0], world.delayAt, 3);
  return { mesh: mesh.buffers, blocks: cells.map((cell, i) => ({ ...cell.buffers, x: ((i % BLOCKS) + 0.5) * block, z: (Math.floor(i / BLOCKS) + 0.5) * block })).filter(({ index }) => index.length) };
}

/** A lattice tower on four legs that bend inwards, for places where the map only has a pyramid (the Eiffel Tower). */
function steelTower(mesh, ring, height, { ground, delay, seed }) {
  let along = [1, 0, 0];
  ring.forEach((point, i) => { const edge = direction(point, ring[(i + 1) % ring.length]); if (edge[2] > along[2]) along = edge; });
  const spans = [along, [-along[1], along[0]]].map(([dx, dz]) => { const all = ring.map(([x, z]) => x * dx + z * dz); return [Math.min(...all), Math.max(...all)]; });
  const [s, t] = spans.map(([a, b]) => (a + b) / 2), x0 = along[0] * s - along[1] * t, z0 = along[1] * s + along[0] * t, half = Math.max(...spans.map(([a, b]) => b - a)) / 2, color = [124, 104, 84];
  const outerAt = (h) => half * (Math.exp((-3.45 * h) / height) * 0.985 + 0.015), legAt = (h) => Math.min(outerAt(h), half * (0.4 - 0.42 * (h / height)));
  const put = (a, b, h, normal, u, style) => mesh.vertex(x0 + along[0] * a - along[1] * b, ground + h, z0 + along[1] * a + along[0] * b, [along[0] * normal[0] - along[1] * normal[1], 0.1, along[1] * normal[0] + along[0] * normal[1]], u, h / (height / 34), color, style, h, delay, seed);
  const levels = Array.from({ length: 35 }, (_, i) => (i / 34) * height * 0.93);
  for (let i = 1; i < levels.length; i++) for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const [low, high] = [levels[i - 1], levels[i]], corner = (h) => [outerAt(h), Math.max(0, outerAt(h) - legAt(h) * 1)], joined = corner(high)[1] < 1.2, cells = joined ? 1 : 2;
    const side = (pick, normal) => mesh.quad(...[[low, 0], [high, 0], [high, 1], [low, 1]].map(([h, end]) => { const [o, n] = joined ? [outerAt(h), 0] : corner(h), [a, b] = pick(o, n, end); return put(a * sa, b * sb, h, [normal[0] * sa, normal[1] * sb], end * cells, STYLE.lattice); }));
    side((o, n, end) => [o, end ? n : o], [1, 0]);
    side((o, n, end) => [end ? n : o, o], [0, 1]);
    if (!joined) { side((o, n, end) => [n, end ? n : o], [-1, 0]); side((o, n, end) => [end ? n : o, n], [0, -1]); }
  }
  for (const [h, thick, reach] of [[0.173, 0.016, 1.08], [0.35, 0.013, 1.14], [0.837, 0.022, 1.7]]) box(mesh, x0, z0, along, outerAt(h * height) * 2 * reach, outerAt(h * height) * 2 * reach, ground + h * height, thick * height, color, { ground, delay, seed });
  box(mesh, x0, z0, along, half * 0.03, half * 0.03, ground + height * 0.9, height * 0.1, color, { ground, delay, seed });
  const foot = half * 0.62, top = height * 0.165; // the arches between the legs
  for (let i = 0; i < 16; i++) for (const [sideA, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const points = [i, i + 1].map((k) => { const angle = (k / 16) * Math.PI; return [Math.cos(angle) * foot, Math.sin(angle) * (top - height * 0.012)]; });
    const at = ([p, h], thick) => { const o = outerAt(h) * sign; return put(sideA ? o : p, sideA ? p : o, Math.min(top + 2, h + thick), sideA ? [sign, 0] : [0, sign], 0, STYLE.blank); };
    mesh.quad(at(points[0], 0), at(points[0], height * 0.014), at(points[1], height * 0.014), at(points[1], 0));
  }
}

/** The towers and domes that houses of prayer have in a region. */
function sanctuary(mesh, prayer, look, { outer, walls, cx, cz, area, height, top, ground, wall, isPlain }, info) {
  if (area < 60) return;
  const wide = Math.sqrt(area), longest = walls.reduce((best, one) => (one.length > best.length ? one : best)), along = [longest.dx, longest.dz], islam = prayer === "mosque", kind = islam ? { square: "square", pencil: "pencil" }[look.prayer] ?? "minaret" : ["onion", "campanile"].includes(look.prayer) ? look.prayer : "steeple";
  const reach = outer.reduce((best, [x, z]) => { const t = (x - cx) * along[0] + (z - cz) * along[1]; return [Math.min(best[0], t), Math.max(best[1], t)]; }, [0, 0]), side = info.seed % 2 < 1 ? 0 : 1, spot = islam ? outer[Math.floor(info.seed) % outer.length] : [cx + along[0] * (reach[side] - Math.sign(reach[side]) * wide * 0.16), cz + along[1] * (reach[side] - Math.sign(reach[side]) * wide * 0.16)];
  if (islam || look.prayer !== "bare") tower(mesh, kind, islam ? [spot[0] + (cx - spot[0]) * 0.09, spot[1] + (cz - spot[1]) * 0.09] : spot, along, ground, Math.max(6, height), wide, wall, info);
  if ((islam ? kind !== "square" : look.domes) && isPlain) dome(mesh, cx, cz, Math.min(wide * 0.27, islam ? 14 : 4.5), top - 0.9, kind === "pencil" ? [122, 134, 134] : look.domes ?? [168, 160, 138], info);
}

function lid(mesh, rings, y, color, { ground, delay, seed }, style = STYLE.roof) {
  const flat = rings.flat(), holes = [];
  for (let i = 1, at = rings[0].length; i < rings.length; at += rings[i++].length) holes.push(at);
  const first = flat.map(([x, z]) => mesh.vertex(x, y, z, [0, 1, 0], x, z, color, style, y - ground, delay, seed))[0];
  const triangles = earcut(flat.flat(), holes);
  for (let i = 0; i < triangles.length; i += 3) mesh.indices.push(first + triangles[i], first + triangles[i + 2], first + triangles[i + 1]);
}

/** A tiled roof of East Asia: hollow slopes, corners that rise, a heavy ridge with a pale line of mortar. `bent`: how much the corners rise. */
function curvedRoof(mesh, { mid, way, A, B }, eaves, rise, color, wall, cover, bent, { ground, delay, seed }) {
  const reach = Math.min(1.1, B * 0.35), a = A + reach * 0.75, b = B + reach, drop = rise * 0.24, lift = Math.min(0.75, b * 0.16) * bent, ACROSS = 8, UP = 3;
  const at = (u, v, side) => { const s = u * a, t = side * b * (1 - v); return [mid[0] + way[0] * s - way[1] * t, eaves - drop + (rise + drop) * (0.62 * v + 0.38 * v * v) + lift * Math.abs(u) ** 2.6 * (1 - v * 0.7), mid[1] + way[1] * s + way[0] * t]; };
  const turned = (along, up, across) => [way[0] * along - way[1] * across, up, way[1] * along + way[0] * across];
  const put = ([x, y, z], normal, along, down, tone, kind) => mesh.vertex(x, y, z, normal, along, down, tone, kind, y - ground, delay, seed);
  for (const side of [-1, 1]) {
    const ids = [];
    for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) {
      const u = (i / ACROSS) * 2 - 1, v = j / UP, steep = ((rise + drop) * (0.62 + 0.76 * v)) / b, lean = (-Math.sign(u) * lift * 2.6 * Math.abs(u) ** 1.6 * (1 - v * 0.7)) / a, l = Math.hypot(steep, 1, lean);
      ids.push(put(at(u, v, side), turned(lean / l, 1 / l, (side * steep) / l), u * a, (1 - v) * b * 1.2, color, cover));
    }
    for (let j = 0; j < UP; j++) for (let i = 0; i < ACROSS; i++) { const p = j * (ACROSS + 1) + i, quad = [ids[p], ids[p + 1], ids[p + ACROSS + 2], ids[p + ACROSS + 1]]; mesh.quad(...(side > 0 ? quad : quad.reverse())); }
    const pale = color.map((value) => value * 0.4 + 118), dark = color.map((value) => value * 0.86);
    for (let i = 0; i < ACROSS; i++) for (const [y0, y1, tone] of [[-0.1, 0.13, pale], [0.13, 0.36, dark]]) { // the ridge
      const [p, q] = [i, i + 1].map((k) => at((k / ACROSS) * 2 - 1, 1, side)), off = turned(0, 0, side * 0.16), normal = turned(0, 0.2, side), corner = ([x, y, z], h) => put([x + off[0], y + h, z + off[2]], normal, 0, 0, tone, STYLE.blank), quad = [corner(p, y0), corner(q, y0), corner(q, y1), corner(p, y1)];
      mesh.quad(...(side > 0 ? quad : quad.reverse()));
    }
    const end = (t, y) => [mid[0] + way[0] * side * A - way[1] * t, y, mid[1] + way[1] * side * A + way[0] * t], normal = turned(side, 0, 0); // the gables
    mesh.indices.push(...[end(-B, eaves), end(0, eaves + rise * 0.94), end(B, eaves)].map((point) => put(point, normal, 0, 0, wall, STYLE.blank)));
  }
  for (let i = 0; i < ACROSS; i++) { const [p, q] = [i, i + 1].map((k) => at((k / ACROSS) * 2 - 1, 1, 1)), corner = ([x, y, z], t) => { const off = turned(0, 0, t * 0.16); return put([x + off[0], y + 0.36, z + off[2]], [0, 1, 0], 0, 0, color, STYLE.blank); }; mesh.quad(corner(p, 1), corner(q, 1), corner(q, -1), corner(p, -1)); }
}

/** Moves every wall inwards by the same depth, less if the shape is too narrow for it. */
function shrink(ring, wanted) {
  const count = ring.length;
  if (count < 3 || count > 40) return null;
  const edges = ring.map((point, i) => direction(point, ring[(i + 1) % count]));
  for (let depth = wanted; depth > 0.7; depth *= 0.72) {
    const moved = ring.map(([x, z], i) => {
      const [ax, az] = edges[(i + count - 1) % count], [bx, bz] = edges[i], k = depth / Math.max(0.25, 1 + ax * bx + az * bz);
      return [x - (az + bz) * k, z + (ax + bx) * k];
    });
    if (moved.every((point, i) => { const [dx, dz, length] = direction(point, moved[(i + 1) % count]); return length > 0.15 && dx * edges[i][0] + dz * edges[i][1] > 0.9 && inside(ring, ...point); })) return { ring: moved, depth };
  }
  return null;
}

/** Moves each wall inwards by its own depth; the same corners in the same order, or null if the shape does not allow it. */
function inset(ring, depths) {
  const count = ring.length, edges = ring.map((point, i) => direction(point, ring[(i + 1) % count]));
  if (count < 3 || count > 90) return null;
  for (let share = 1; share > 0.3; share *= 0.7) {
    const moved = ring.map(([x, z], i) => {
      const k = (i + count - 1) % count, [ax, az] = edges[k], [bx, bz] = edges[i], da = depths[k] * share, db = depths[i] * share, det = az * -bx + ax * bz; // outward normals: (az, -ax) and (bz, -bx)
      if (Math.abs(det) < 0.2) { const d = (da + db) / 2; return [x - ((az + bz) / 2) * d, z + ((ax + bx) / 2) * d]; }
      const mx = (da * bx - db * ax) / det, mz = (da * bz - db * az) / det, tame = Math.min(1, (Math.max(da, db) * 1.9) / (Math.hypot(mx, mz) || 1)); // a sharp corner would shoot far out
      return [x + mx * tame, z + mz * tame];
    });
    if (moved.every((point, i) => { const [dx, dz, length] = direction(point, moved[(i + 1) % count]); return length < 0.05 || edges[i][2] < 0.4 || dx * edges[i][0] + dz * edges[i][1] > 0.6; }) && signedArea(moved) * signedArea(ring) > 0) return { ring: moved, depth: share };
  }
  return null;
}

/** Moves the outer wall and those of the yards towards each other; null where the wings are too narrow. */
function slopedRings(rings, wanted) {
  for (let depth = wanted; depth > 1.4; depth *= 0.75) {
    const moved = rings.map((ring) => inset(ring, ring.map(() => depth)));
    if (moved.some((one) => !one || one.depth < 1)) continue;
    const [outer, ...yards] = moved.map(({ ring }) => ring);
    if (yards.every((yard, i) => yard.every((point) => inside(outer, ...point)) && outer.every((point) => !inside(yard, ...point)) && yards.every((other, k) => k <= i || !other.some((point) => inside(yard, ...point))))) return { rings: [outer, ...yards], depth };
  }
  return null;
}

export function box(mesh, x, z, along, w, d, y, h, color, { ground, delay, seed }) {
  const across = [-along[1], along[0]], corner = (s, t) => [x + (along[0] * w * s + across[0] * d * t) / 2, z + (along[1] * w * s + across[1] * d * t) / 2];
  const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const put = (point, py, normal) => mesh.vertex(point[0], py, point[1], normal, 0, 0, color, STYLE.blank, py - ground, delay, seed);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4], [dx, dz] = direction(a, b), normal = [dz, 0, -dx];
    mesh.quad(put(a, y, normal), put(a, y + h, normal), put(b, y + h, normal), put(b, y, normal));
  });
  const [p, q, r, s] = ring.map((point) => put(point, y + h, [0, 1, 0]));
  mesh.quad(p, s, r, q);
}

/** Stair heads and air conditioners, so that flat roofs are not empty. Invented, like the windows. */
function rooftop(large, mesh, [ring, yard], area, height, y, luck, info, { parts }, stock, south) {
  let longest = [1, 0, 0];
  ring.forEach((point, i) => { const edge = direction(point, ring[(i + 1) % ring.length]); if (edge[2] > longest[2]) longest = edge; });
  const xs = ring.map((point) => point[0]), zs = ring.map((point) => point[1]), west = Math.min(...xs), north = Math.min(...zs), wide = Math.max(...xs) - west, deep = Math.max(...zs) - north;
  const free = (x, z, reach) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => inside(ring, x + dx * reach, z + dz * reach) && !(yard && inside(yard, x + dx * reach, z + dz * reach)));
  const spot = (n, reach) => { for (let k = 0; k < 5; k++) { const x = west + wide * (0.12 + 0.76 * luck(n + k)), z = north + deep * (0.12 + 0.76 * luck(n + 50 + k)); if (free(x, z, reach)) return [x, z]; } };
  if (luck(500) < parts.dish) for (let i = 0; i < 1 + Math.min(4, area / 90) && stock.dishes > 0; i++) { const at = spot(510 + i * 7, 0.7); if (at) { stock.dishes--; dish(mesh, ...at, y, south, info); } }
  if (parts.wooden === 1 && height > 14 && area > 130 && luck(560) < parts.tank) { const at = spot(570, 2.4); if (at) waterTower(mesh, ...at, y, luck(580), longest, info); }
  if (!parts.wooden && luck(560) < parts.tank * 1.3 && height < 26) { const at = spot(570, 1.2); if (at) { drum(mesh, ...at, 0.85, y + 0.3, 1.7, luck(581) < 0.45 ? [206, 168, 52] : luck(581) < 0.75 ? [62, 104, 160] : [186, 190, 192], info, 10, 0.3); box(mesh, ...at, longest, 1.7, 1.7, y, 0.3, [120, 118, 114], info); } }
  if (area < 110 && luck(590) > parts.room) return;
  const room = parts.room > 0.4 && height < 20, boxes = [[Math.min(9, Math.sqrt(area) * (room ? 0.4 : 0.3)), Math.min(7, Math.sqrt(area) * (room ? 0.32 : 0.22)), height > 12 || room ? 2.8 : 2.4]];
  for (let i = 0; i < Math.min(9, area / 90 - 1) && stock.units-- > 0; i++) boxes.push([1.3 + luck(20 + i) * 1.6, 1.2 + luck(40 + i), 1 + luck(60 + i) * 0.8]);
  boxes.forEach(([w, d, h], i) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const x = west + wide * (0.15 + 0.7 * luck(100 + i * 7 + attempt)), z = north + deep * (0.15 + 0.7 * luck(200 + i * 5 + attempt)), reach = Math.hypot(w, d) / 2 + 0.6;
      if (!free(x, z, reach)) continue;
      const tone = 95 + luck(300 + i) * 95;
      if (!i) { box(large, x, z, longest, w, d, y, h, info.wall && parts.room > 0.4 ? info.wall : [tone, tone, tone * 0.97], info); box(mesh, x, z, longest, w + 0.5, d + 0.5, y + h, 0.16, [tone * 0.8, tone * 0.8, tone * 0.78], info); break; }
      const what = luck(400 + i);
      if (what < 0.13 && height > 14 && parts.tank && parts.wooden > 0 && parts.wooden < 1) { // a water tank on legs
        const r = 1.1 + luck(420 + i) * 0.7, wood = luck(430 + i) < parts.wooden ? [120, 88, 62] : [168, 172, 174];
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(mesh, x + a * r * 0.6, z + b * r * 0.6, longest, 0.16, 0.16, y, 1.5, [60, 58, 56], info);
        drum(mesh, x, z, r, y + 1.5, r * 1.9, wood, info, 14, r * 0.55);
      } else if (what < 0.3) { // solar panels in a row
        for (let k = 0; k < 4; k++) { const px = x + longest[0] * (k - 1.5) * 1.25, pz = z + longest[1] * (k - 1.5) * 1.25; if (inside(ring, px, pz)) { box(mesh, px, pz, longest, 1.12, 1.9, y + 0.35, 0.07, [26, 38, 66], info); box(mesh, px, pz, longest, 0.1, 1.5, y, 0.36, [120, 122, 124], info); } }
      } else if (what < 0.42) { drum(mesh, x, z, 0.32, y, 1.1, [150, 152, 152], info, 9); drum(mesh, x, z, 0.46, y + 1.1, 0.16, [130, 132, 132], info, 9, 0.2); } // a vent
      else { // an air conditioner with fans on top
        const pale = 165 + luck(300 + i) * 60, fans = w > 2 ? 2 : 1;
        box(mesh, x, z, longest, w, d, y + 0.18, h, [pale, pale, pale * 0.98], info);
        box(mesh, x, z, longest, w * 0.9, d * 0.9, y, 0.2, [50, 50, 50], info);
        for (let k = 0; k < fans; k++) { const off = fans > 1 ? (k - 0.5) * w * 0.48 : 0; drum(mesh, x + longest[0] * off, z + longest[1] * off, Math.min(d, w / fans) * 0.36, y + 0.18 + h, 0.12, [44, 46, 48], info, 10); }
      }
      break;
    }
  });
}

function pitchedRoof(mesh, corners, eaves, rise, color, wall, shape, { ground, delay, seed, floor, style, luck, small, cover, chimney, hips, out }) {
  let [a, b, c, d] = corners;
  if (direction(a, b)[2] < direction(b, c)[2]) [a, b, c, d] = [b, c, d, a]; // a-b and c-d are the long sides
  const middle = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], hip = shape === "hipped" || (!shape && random(seed, 9) < hips);
  let left = middle(d, a), right = middle(b, c);
  const along = direction(left, right), inset = hip ? Math.min(along[2] * 0.42, direction(b, c)[2] / 2) : 0;
  const ridgeLeft = [left[0] + along[0] * inset, left[1] + along[1] * inset], ridgeRight = [right[0] - along[0] * inset, right[1] - along[1] * inset];
  const drop = rise * (out / (direction(b, c)[2] / 2 || 1)), across = [-along[1], along[0]]; // the roof reaches a little past the walls
  const push = (point, s, t) => [point[0] + along[0] * out * s * (hip ? 1 : 0.7) + across[0] * out * t, point[1] + along[1] * out * s * (hip ? 1 : 0.7) + across[1] * out * t];
  const side = (point) => Math.sign((point[0] - left[0]) * across[0] + (point[1] - left[1]) * across[1]) || 1;
  const [A, B, C, D] = [push(a, -1, side(a)), push(b, 1, side(b)), push(c, 1, side(c)), push(d, -1, side(d))];
  const L = hip ? ridgeLeft : push(ridgeLeft, -1, 0), R = hip ? ridgeRight : push(ridgeRight, 1, 0), low = eaves - drop, high = eaves + rise;
  const face = (points, tone, kind) => {
    const [p, q, r] = points, ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    let normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...normal) || 1;
    normal = normal.map((value) => value / length);
    if (kind === cover && normal[1] < 0) { points = [...points].reverse(); normal = normal.map((value) => -value); }
    const ids = points.map(([x, y, z]) => mesh.vertex(x, y, z, normal, kind === cover ? x * along[0] + z * along[1] : 0, kind === cover ? (y - low) * 1.6 : (y - ground) / floor, tone, kind, y - ground, delay, seed));
    for (let i = 2; i < ids.length; i++) mesh.indices.push(ids[0], ids[i - 1], ids[i]);
  };
  if (style === STYLE.house && luck(15) < chimney) { // a chimney by the ridge
    const t = 0.18 + luck(16) * 0.64, k = 0.5 + luck(17) * 0.3, x = left[0] + (right[0] - left[0]) * t + across[0] * k, z = left[1] + (right[1] - left[1]) * t + across[1] * k, brick = luck(18) < 0.6 ? [132, 76, 58] : [178, 170, 156], info = { ground, delay, seed };
    box(small, x, z, along, 0.95, 0.62, eaves + rise * 0.55, rise * 0.45 + 0.95, brick, info);
    box(small, x, z, along, 1.1, 0.76, eaves + rise + 0.93, 0.12, brick.map((value) => value * 0.75), info);
    for (const side of [-0.24, 0.24]) drum(small, x + along[0] * side, z + along[1] * side, 0.13, eaves + rise + 1.05, 0.34, [150, 84, 58], info, 7);
  }
  const at = (point, y) => [point[0], y, point[1]];
  face([at(A, low), at(B, low), at(R, high), at(L, high)], color, cover);
  face([at(C, low), at(D, low), at(L, high), at(R, high)], color, cover);
  if (hip) {
    face([at(B, low), at(C, low), at(R, high)], color, cover);
    face([at(D, low), at(A, low), at(L, high)], color, cover);
  } else { // gable walls
    face([at(b, eaves), at(right, high - 0.05), at(c, eaves)], wall, STYLE.blank);
    face([at(d, eaves), at(left, high - 0.05), at(a, eaves)], wall, STYLE.blank);
  }
}

/** What sticks out of a wall: balconies on flats, awnings over shops, a cornice below a flat roof. */
function relief(mesh, walls, { look, stock, style, face, luck, wall, eaves, floor, floors, height, area, shops, flat, info }) {
  const { ground, delay, seed } = info, count = walls.length, { parts } = look, facades = walls.filter(({ open, length }) => open && length > 2);
  if (style <= STYLE.office && height > 7) {
    if (luck(22) < parts.railing && floors > 3) for (const one of facades) if ((one.street || luck(one.length) < 0.4) && one.length > 4) for (const level of [2, floors - 1]) if (stock.railings-- > 0) railing(mesh, one, ground + level * floor, 0.62, wall, info);
    if (luck(23) < parts.escape && height > 10 && height < 27 && style !== STYLE.office) for (const one of facades) if (one.street && one.length > 4.6) for (let from = Math.min(1.2, (one.length - 3.3) / 2), n = 0; from + 3.3 < one.length && n < 4 && stock.escapes-- > 0; from += 8.6, n++) escape(mesh, one, from, floors, floor, luck(24) < 0.6 ? [34, 35, 37] : luck(24) < 0.8 ? [92, 48, 36] : [58, 72, 64], info);
    if (luck(25) < parts.stairs && height < 17 && area < 420 && floors > 1) { const one = facades.filter(({ length }) => length > 4.8).sort((a, b) => a.length - b.length)[0]; if (one && stock.escapes-- > 0) escape(mesh, one, 0.2, floors, floor, luck(26) < 0.6 ? [196, 196, 192] : [122, 92, 70], info, true); }
  }
  if (count > 24) return;
  const put = (x, y, z, normal, color) => mesh.vertex(x, y, z, normal, 0, 0, color, STYLE.blank, y - ground, delay, seed);
  const hasBalconies = (style === STYLE.flats || (style === STYLE.house && parts.balcony > 0.8 && height > 5)) && face !== FACE.slab && height > (parts.balcony > 0.8 ? 5 : 9) && luck(11) < parts.balcony, sunny = parts.balcony > 0.8, hasShops = shops?.length && (style === STYLE.flats || style === STYLE.office) && luck(12) < parts.awning, cloths = look.signs?.cloth ?? AWNINGS, cloth = cloths[Math.floor(luck(13) * cloths.length)], striped = luck(27) < (look.signs?.cloth ? 0.25 : 0.8), rail = luck(14) < 0.45 ? wall.map((value) => value * 0.95) : [52, 54, 58];
  walls.forEach(({ a, dx, dz, length, out, open, street }, i) => {
    if (length < 2 || !open) return;
    const at = (along, off) => [a[0] + dx * along + out[0] * off, a[1] + dz * along + out[1] * off];
    /** A box on the wall from `from` to `to`, `off` metres deep. */
    const shelf = (from, to, y0, y1, off, color, closed = true) => {
      const [p, q, r, s] = [at(from, 0), at(from, off), at(to, off), at(to, 0)], face = (points, normal) => mesh.quad(...points.map(([point, y]) => put(point[0], y, point[1], normal, color)));
      face([[q, y0], [q, y1], [r, y1], [r, y0]], [out[0], 0, out[1]]);
      face([[p, y0], [p, y1], [q, y1], [q, y0]], [-dx, 0, -dz]);
      face([[r, y0], [r, y1], [s, y1], [s, y0]], [dx, 0, dz]);
      if (closed) { face([[p, y1], [s, y1], [r, y1], [q, y1]], [0, 1, 0]); face([[p, y0], [q, y0], [r, y0], [s, y0]], [0, -1, 0]); }
    };
    if ((flat || face === FACE.stone) && height > 7 && style !== STYLE.glass && style !== STYLE.blank && luck(28) < parts.cornice && stock.cornices > 0) {
      stock.cornices--;
      const deep = parts.escape ? 0.62 : 0.3, high = parts.escape ? 0.75 : 0.35, y1 = flat ? eaves - (parts.escape ? 0.1 : 0.8) : eaves + 0.05;
      if (!parts.escape || street) shelf(parts.escape ? 0 : -0.28, length + (parts.escape ? 0 : 0.28), y1 - high, y1, deep, parts.escape && luck(29) < 0.55 ? [[52, 64, 56], [78, 48, 38], [44, 44, 46]][Math.floor(luck(32) * 3)] : wall.map((value) => Math.min(255, value * 1.06)));
      if (style === STYLE.flats && floors > 2) shelf(0, length, ground + floor * 0.98, ground + floor * 1.04, 0.14, wall.map((value) => Math.min(255, value * 1.04)));
    }
    const bays = Math.max(1, Math.round(length / BAY[face])), wide = length / bays;
    if (parts.cooler && style <= STYLE.office) for (let level = 1; level < floors; level++) for (let bay = 0; bay < bays; bay++) if (random(seed + bay * 3.1 + i, level * 1.7) < parts.cooler * (street ? 0.12 : 0.34) && stock.coolers-- > 0) { const from = (bay + 0.08) * wide, y = ground + level * floor + 0.1; shelf(from, from + 0.78, y, y + 0.56, 0.34, [206, 206, 200]); } // air conditioners
    if (hasBalconies && (sunny ? out[1] > 0.55 && length > 4 : length > 8 && luck(30 + i) < 0.7)) for (let bay = sunny ? 0 : Math.floor(luck(50 + i) * 2); bay < bays; bay += sunny ? 1 : 2 + Math.floor(luck(60 + i) * 1.6)) for (let level = 1; level < floors && stock.balconies > 0; level++) {
      stock.balconies--;
      const from = bay * wide + wide * 0.04, to = (bay + 1) * wide - wide * 0.04, y = ground + level * floor + 0.1;
      shelf(from, to, y - 0.16, y, 1.15, wall);
      shelf(from + 0.04, to - 0.04, y, y + 0.95, 1.1, rail, false);
    }
    if (hasShops && street && length > 3.4) for (let bay = 0; bay < bays && stock.awnings > 0; bay++) {
      if (random(seed + bay, i) < 0.35) continue;
      stock.awnings--;
      const from = bay * wide + 0.15, to = (bay + 1) * wide - 0.15, y = ground + floor * 0.79, stripes = Math.max(4, Math.round((to - from) / 0.42)), step = (to - from) / stripes, normal = [out[0] * 0.5, 0.86, out[1] * 0.5];
      for (let k = 0; k < stripes; k++) {
        const color = striped && k % 2 ? [236, 230, 216] : cloth, [p, q, r, s] = [at(from + k * step, 0.02), at(from + k * step, 1.25), at(from + (k + 1) * step, 1.25), at(from + (k + 1) * step, 0.02)];
        mesh.quad(put(p[0], y, p[1], normal, color), put(s[0], y, s[1], normal, color), put(r[0], y - 0.62, r[1], normal, color), put(q[0], y - 0.62, q[1], normal, color));
        mesh.quad(put(q[0], y - 0.86, q[1], [out[0], 0, out[1]], color), put(q[0], y - 0.62, q[1], [out[0], 0, out[1]], color), put(r[0], y - 0.62, r[1], [out[0], 0, out[1]], color), put(r[0], y - 0.86, r[1], [out[0], 0, out[1]], color));
      }
    }
  });
}

/** An upright round thing with a flat or pointed top. */
export function drum(mesh, x, z, radius, y, h, color, { ground, delay, seed }, sides = 12, tip = 0) {
  const put = (angle, r, py, normal) => mesh.vertex(x + Math.cos(angle) * r, py, z + Math.sin(angle) * r, normal, 0, 0, color, STYLE.blank, py - ground, delay, seed);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, na = [Math.cos(a), 0, Math.sin(a)], nb = [Math.cos(b), 0, Math.sin(b)], lean = tip ? [Math.cos((a + b) / 2) * 0.6, 0.8, Math.sin((a + b) / 2) * 0.6] : [0, 1, 0];
    mesh.quad(put(b, radius, y, nb), put(b, radius, y + h, nb), put(a, radius, y + h, na), put(a, radius, y, na));
    mesh.indices.push(put(b, radius * (tip ? 1.08 : 1), y + h, lean), put(0, 0, y + h + tip, lean), put(a, radius * (tip ? 1.08 : 1), y + h, lean));
  }
}

/** A model turned so that its length lies along `way`. */
function turnModel({ positions, normals, uvs, looks, index }, [c, s]) {
  const turn = (list) => { const out = [...list]; for (let i = 0; i < out.length; i += 3) { const x = list[i], z = list[i + 2]; out[i] = x * c - z * s; out[i + 2] = x * s + z * c; } return out; };
  return { positions: turn(positions), normals: turn(normals), uvs, looks, index };
}

const ONION = [[1, 0], [1.1, 0.12], [1.13, 0.24], [1.0, 0.4], [0.7, 0.56], [0.36, 0.7], [0.13, 0.84], [0, 1]];
function pointedRoof(mesh, ring, cx, cz, eaves, rise, steps, color, { ground, delay, seed }, shape, isGlass) {
  const isRound = steps > 1 && ring.length > 7, level = (step) => (shape === "onion" ? ONION[step] : steps === 1 ? [1 - step, step] : [Math.cos((step / steps) * Math.PI / 2), Math.sin((step / steps) * Math.PI / 2)]);
  for (let step = 0; step < steps; step++) {
    const [r0, h0] = level(step), [r1, h1] = level(step + 1);
    const roundly = (point, h) => { const x = point[0] - cx, z = point[1] - cz, l = Math.hypot(x, z) || 1, up = Math.min(1, h), flat = Math.sqrt(1 - up * up); const n = [(x / l) * flat * rise, up * l, (z / l) * flat * rise], m = Math.hypot(...n) || 1; return n.map((value) => value / m); }; // smooth, like a dome
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], [dx, dz] = direction(a, b), slope = rise / (Math.hypot(a[0] - cx, a[1] - cz) || 1);
      const lean = steps === 1 ? 1 / Math.hypot(1, slope) : Math.cos(((step + 0.5) / steps) * Math.PI / 2), normal = [dz * lean, Math.sqrt(Math.max(0, 1 - lean * lean)), -dx * lean];
      const put = (point, r, h) => mesh.vertex(cx + (point[0] - cx) * r, eaves + rise * h, cz + (point[1] - cz) * r, isRound ? roundly(point, h) : normal, isGlass ? (point === a ? i : i + 1) * 0.9 : 0, isGlass ? h * rise / 2.4 : 0, color, isGlass ? STYLE.glass + QUIET : STYLE.roof, eaves + rise * h - ground, delay, seed);
      mesh.quad(put(a, r0, h0), put(a, r1, h1), put(b, r1, h1), put(b, r0, h0));
    });
  }
}
