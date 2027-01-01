// Stadiums and sports grounds. The map knows where the field lies and how far the stands reach; everything between is built here, ring by ring around the middle of the field.
import { Model, smooth, STEEL, STONE } from "./clay.js";

export const SEATS = 17;
const GLASS = 3, N = 144, TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value)), mix = (a, b, t) => a + (b - a) * t, dim = (color, by) => color.map((value) => Math.min(255, value * by));
const WHITE = [232, 232, 228], CONCRETE = [176, 172, 163], GREY = [142, 146, 150], DARK = [74, 78, 84];
const COLORS = [[[44, 84, 150]], [[164, 44, 44]], [[52, 112, 82]], [[92, 98, 108]], [[188, 92, 40]], [[52, 92, 160], [212, 208, 198]]];

/**
 * [name, lat, lon, what is special]. seats: colours, sector by sector; wall: colour outside; glass: a glass front; tall: height in metres; cover: how much of the stands the roof covers, 0 to 1; roof: its shape and colour;
 * size: [long, wide, heading of the long side in degrees], for those whose stands the map lacks; mapped: the map already has it in every detail, so it is left alone.
 */
const LIST = [
  ["Seoul World Cup Stadium", 37.568256, 126.897241, { seats: [[196, 60, 48], [206, 150, 56]], tall: 40, cover: 0.95, roof: "kite", wall: [206, 200, 188] }],
  ["Jamsil Olympic Stadium", 37.515876, 127.072808, { seats: [[60, 104, 160], [204, 176, 72], [172, 60, 52]], tall: 42, cover: 0.52, roof: "wave", wall: [204, 200, 190] }],
  ["Jamsil Baseball Stadium", 37.512181, 127.071911, { seats: [[42, 72, 132], [184, 56, 52], [206, 120, 48]], tall: 30, cover: 0.2, wall: [188, 180, 168] }],
  ["Suwon World Cup Stadium", 37.286556, 127.036944, { seats: [[44, 88, 168], [44, 88, 168], [206, 206, 200], [180, 52, 48]], tall: 34, cover: 0.9, roof: "wings", wall: [204, 204, 200] }],
  ["Gocheok Sky Dome", 37.498222, 126.867083, { roof: "dome", color: [206, 210, 212], tall: 58 }],
  ["Tokyo Dome", 35.705639, 139.751889, { roof: "dome", color: [236, 236, 232], tall: 56, quilt: true }],
  ["Japan National Stadium", 35.677806, 139.714722, { seats: [[108, 132, 92], [204, 200, 186], [120, 96, 74]], tall: 47, cover: 0.9, roof: "ring", wall: [148, 112, 80], roofColor: [220, 220, 214] }],
  ["National Stadium (Bird's Nest)", 39.99165, 116.39055, { seats: [[178, 48, 44], [178, 48, 44], [206, 200, 190]], tall: 52, roof: "nest", size: [333, 296, 0] }],
  ["Allianz Arena", 48.218775, 11.624753, { seats: [[150, 34, 40]], tall: 50, cover: 0.92, roof: "ring", quilted: true, roofColor: [226, 228, 230] }],
  ["Wembley Stadium", 51.556021, -0.279519, { seats: [[168, 40, 44]], tall: 48, cover: 0.95, roof: "ring", arch: true, glass: true }],
  ["Camp Nou", 41.380896, 2.12282, { seats: [[38, 62, 122], [130, 34, 62]], tall: 44, cover: 0.2, wall: [186, 176, 160] }],
  ["Santiago Bernabéu", 40.453054, -3.688344, { seats: [[36, 62, 140]], tall: 52, cover: 0.95, roof: "ring", bands: true, wall: [196, 200, 204], roofColor: [206, 210, 214] }],
  ["San Siro", 45.478124, 9.123996, { seats: [[172, 52, 48], [196, 152, 60], [60, 120, 84], [52, 84, 146]], tall: 56, cover: 0.95, roof: "beams", wall: [186, 180, 170], mapped: true }],
  ["Old Trafford", 53.463056, -2.291389, { seats: [[180, 34, 40]], tall: 42, cover: 0.94, roof: "ring", wall: [150, 84, 66], roofColor: [220, 222, 224] }],
  ["Maracanã", -22.912111, -43.230181, { seats: [[210, 176, 60], [64, 110, 170], [214, 212, 204]], tall: 34, cover: 0.96, roof: "ring", ribs: true, wall: [206, 202, 194], roofColor: [240, 240, 236] }],
  ["Yankee Stadium", 40.829643, -73.926175, { seats: [[38, 58, 108]], tall: 42, cover: 0.22, wall: [206, 196, 176], frieze: true }],
  ["Fenway Park", 42.346676, -71.097218, { seats: [[158, 44, 44], [48, 90, 74]], tall: 22, cover: 0.3, wall: [146, 84, 66] }],
  ["Wrigley Field", 41.948438, -87.655333, { seats: [[52, 96, 74]], tall: 24, cover: 0.4, wall: [186, 180, 168] }],
  ["Dodger Stadium", 34.073851, -118.239958, { seats: [[206, 180, 104], [196, 120, 64], [96, 150, 168]], tall: 38, cover: 0.12, wall: [206, 200, 186], home: 26 }],
  ["Singapore National Stadium", 1.304389, 103.874444, { seats: [[176, 48, 46], [226, 224, 216]], tall: 24, roof: "shell", color: [222, 224, 226] }],
  ["Stade de France", 48.924475, 2.360127, { seats: [[60, 90, 150], [196, 60, 52], [214, 210, 200]], tall: 42, cover: 0.98, roof: "disc", wall: [196, 200, 204] }],
  ["Olympiastadion Berlin", 52.514722, 13.239444, { seats: [[130, 134, 136]], tall: 30, cover: 0.9, roof: "ring", wall: [190, 176, 150], roofColor: [222, 224, 222] }],
  ["FNB Stadium", -26.234767, 27.982559, { seats: [[206, 110, 44]], tall: 54, cover: 0.9, roof: "ring", mosaic: true, roofColor: [196, 160, 112] }],
  ["Lusail Stadium", 25.420833, 51.490444, { seats: [[206, 176, 104]], tall: 66, cover: 0.95, roof: "disc", wall: [206, 170, 96] }],
  ["Melbourne Cricket Ground", -37.819967, 144.983449, { seats: [[60, 84, 130], [196, 176, 80]], tall: 44, cover: 0.6, roof: "ring", glass: true, oval: true }],
];
/** The famous stadiums near a place, in metres. */
export const stadiumsNear = (locate, reach) => LIST.map(([name, lat, lon, more]) => { const [x, z] = locate(lon, lat); return { name, x, z, more }; }).filter(({ x, z }) => Math.abs(x) < reach && Math.abs(z) < reach);

// ---- What the map knows

const areaOf = (ring) => { let sum = 0; ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; sum += x * v - u * z; }); return Math.abs(sum) / 2; };
const holds = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit; } return hit; };
const STANDS = new Set(["stadium", "grandstand", "bleachers"]), NAMED = /stadi|\bstade\b|estadi|estádi|ballpark|경기장|운동장|야구장|축구장|競技場|球場|体育场|體育場|球场|سٹاد|стадион/i;

/** The sports grounds of one map tile, in metres from the place. `readPolygons` is that of buildings.js, which cuts at the edges of the tile. */
export function readSport({ osm = {}, overture }, readPolygons, size, left, top, famous) {
  const move = (ring) => ring.map(([x, z]) => [x + left, z + top]), edges = (ring) => [[0, left], [0, left + size], [1, top], [1, top + size]].map(([axis, at]) => { const on = ring.filter((point) => Math.abs(point[axis] - at) < 0.4).map((point) => point[1 - axis]); return on.length > 1 ? [axis, at, Math.min(...on), Math.max(...on)] : null; }).filter(Boolean);
  const shape = (rings, more) => { const moved = rings.map(move); return { ring: moved[0], holes: moved.slice(1), edges: edges(moved[0]), area: areaOf(moved[0]), ...more }; }, stands = [], pitches = [], schools = [], shells = [];
  const sports = [];
  for (let i = 0; i < (osm.poi?.length ?? 0); i++) { const feature = osm.poi.feature(i), { class: kind, subclass: sub } = feature.properties; if (kind === "pitch" || kind === "stadium") { const [[point]] = feature.loadGeometry(); sports.push({ kind, sub, x: left + (point.x / feature.extent) * size, z: top + (point.y / feature.extent) * size }); } }
  for (const { rings, properties } of overture?.building ? readPolygons(overture.building, size) : []) {
    if (properties.is_underground) continue;
    const area = areaOf(rings[0]), name = properties["@name"], hole = Math.max(0, ...rings.slice(1).map(areaOf)), isRing = hole > 5500 && sports.some(({ x, z }) => holds(rings[0], x - left, z - top)); // many a stadium is only called one, or is a ring with a field inside
    if (STANDS.has(properties.class) || (area > 3500 && NAMED.test(name ?? "")) || isRing) stands.push(shape(rings, { kind: "stand", name, height: properties.height || 0 }));
    else if (area > 9000) shells.push(shape(rings, { kind: "shell", height: properties.height || 0 })); // often a stadium is mapped as one outline within another
  }
  for (const { rings, properties: { class: kind } } of readPolygons(osm.landuse, size)) if (kind === "pitch" || kind === "track") pitches.push(shape(rings, { kind })); else if (kind === "school") schools.push(shape(rings, { kind }));
  return { stands, pitches, schools, sports, shells: stands.length || famous.some(({ x, z }) => x > left - 200 && z > top - 200 && x < left + size + 200 && z < top + size + 200) ? shells : [] };
}

/** Joins shapes that were cut by the edges of map tiles: [[shape, …], …]. */
function stitch(shapes) {
  const groups = shapes.map((shape) => [shape]), touch = (a, b) => a.kind === b.kind && a.edges.some(([axis, at, from, to]) => b.edges.some(([other, there, low, high]) => axis === other && Math.abs(at - there) < 0.5 && Math.min(to, high) - Math.max(from, low) > 0.5));
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) if (groups[i].some((a) => groups[j].some((b) => touch(a, b)))) { groups[i].push(...groups[j]); groups.splice(j, 1); j = i; }
  return groups;
}

/** The smallest box around some points: { x, z, turn, l, w }, the long side along `turn`. */
function boxAround(points) {
  let best = null;
  const angles = new Set(Array.from({ length: 18 }, (_, i) => (i * Math.PI) / 36));
  points.forEach(([x, z], i) => { const [u, v] = points[(i + 1) % points.length]; if (points.length < 60 && Math.hypot(u - x, v - z) > 6) angles.add(((Math.atan2(v - z, u - x) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)); });
  for (const turn of angles) {
    const c = Math.cos(turn), s = Math.sin(turn), us = points.map(([x, z]) => x * c + z * s), vs = points.map(([x, z]) => z * c - x * s), [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    if (!best || (u1 - u0) * (v1 - v0) < best.l * best.w - 0.5) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { x: u * c - v * s, z: u * s + v * c, turn, l: u1 - u0, w: v1 - v0 }; }
  }
  return best.l < best.w ? { ...best, turn: best.turn + Math.PI / 2, l: best.w, w: best.l } : best;
}

/** What is played here. */
function sportOf({ l, w, share, area }, kind, hint, country) {
  if (kind === "track") return w > 34 && l > 60 ? "track" : "runway";
  const told = { soccer: "soccer", football: "soccer", futsal: "futsal", baseball: "baseball", softball: "baseball", tennis: "tennis", basketball: "basketball", american_football: "gridiron", volleyball: "futsal", badminton: "futsal", running: "track", athletics: "track", cricket: "cricket", rugby: "soccer", rugby_union: "soccer", field_hockey: "soccer", multi: null }[hint];
  if (told && !(told === "soccer" && l < 38) && !(told === "tennis" && area > 4000)) return told;
  if (share < 0.86 && l / w < 1.5 && l > 45) return l > 130 && share > 0.72 ? "cricket" : "baseball";
  if (l > 84) return w < 62 && l > 104 && country === "us" ? "gridiron" : "soccer";
  if (l > 45) return "soccer";
  return l > 30 && l / w > 1.7 ? "tennis" : l > 16 ? "basketball" : "plain";
}

/**
 * Puts together what belongs together. `parts`: from `readSport`, of a tile and those of its neighbours that it needs.
 * Gives fields (to be painted) and venues (to be built), in metres from the place.
 */
export function sportsGrounds(parts, famous, { country, sandy }) {
  const all = (name) => parts.flatMap((part) => part[name]), sports = all("sports"), schools = all("schools");
  const fields = stitch(all("pitches")).map((group) => {
    const box = boxAround(group.flatMap(({ ring }) => ring)), area = group.reduce((sum, shape) => sum + shape.area - shape.holes.reduce((all, hole) => all + areaOf(hole), 0), 0), rings = group.map(({ ring }) => ring);
    const inside = sports.filter(({ kind, x, z }) => kind === "pitch" && rings.some((ring) => holds(ring, x, z))), field = { ...box, rings, holes: group.flatMap(({ holes }) => holes), area, share: area / (box.l * box.w), kind: group[0].kind };
    const isSchool = schools.some(({ ring }) => holds(ring, box.x, box.z));
    return { ...field, sport: sportOf(field, field.kind, inside[0]?.sub, country), sand: sandy && isSchool && box.l > 38, count: field.kind === "pitch" && box.l < 90 ? inside.length : 1 };
  }).filter(({ area }) => area > 60);
  const stands = stitch(all("stands")).map((group) => ({ rings: group.map(({ ring }) => ring), holes: group.flatMap(({ holes }) => holes), area: group.reduce((sum, { area }) => sum + area, 0), height: Math.max(...group.map(({ height }) => height)), name: group.find(({ name }) => name)?.name, box: boxAround(group.flatMap(({ ring }) => ring)) })).sort((a, b) => b.area - a.area);
  const shells = stitch(all("shells")).map((group) => ({ rings: group.map(({ ring }) => ring), area: group.reduce((sum, { area }) => sum + area, 0), box: boxAround(group.flatMap(({ ring }) => ring)) })).filter(({ area, box }) => area < 110000 && box.l < 380);
  const venues = [], used = new Set(famous.filter(({ more }) => more.mapped).flatMap(({ x, z }) => stands.filter(({ box }) => Math.hypot(box.x - x, box.z - z) < 200))), covers = ({ rings, box, joined }, x, z) => (joined && Math.hypot(joined.x - x, joined.z - z) < 40) || rings.some((ring) => holds(ring, x, z)) || (rings.length > 1 && Math.hypot(box.x - x, box.z - z) < box.w * 0.2);
  for (const spot of famous) if (!spot.more.mapped && !spot.more.size && !stands.some((stand) => stand.area > 3500 && covers(stand, spot.x, spot.z))) { // four stands make one stadium
    const own = stands.filter(({ box }) => Math.hypot(box.x - spot.x, box.z - spot.z) < 190);
    if (own.length < 2) continue;
    own.forEach((stand) => used.add(stand));
    stands.unshift({ rings: own.flatMap(({ rings }) => rings), holes: [], area: own.reduce((sum, { area }) => sum + area, 0), height: Math.max(...own.map(({ height }) => height)), name: spot.name, box: boxAround(own.flatMap(({ rings }) => rings.flat())), joined: spot });
  }
  for (const spot of famous) if (!spot.more.mapped && !stands.some(({ joined }) => joined === spot) && !stands.some((stand) => stand.area > 3500 && covers(stand, spot.x, spot.z))) { // known here, while the map calls it something else
    const shell = shells.filter((other) => covers(other, spot.x, spot.z)).sort((a, b) => a.area - b.area)[0];
    if (shell) stands.unshift({ ...shell, holes: [], height: 0, name: spot.name });
  }
  for (const stand of stands) { // stands all around, or a hall
    if (used.has(stand) || stand.area < 3500) continue;
    const field = fields.filter(({ x, z, l, w }) => covers(stand, x, z) && l * w > 1800 && l < stand.box.l * 1.05).sort((a, b) => b.area - a.area)[0], known = famous.find(({ x, z }) => Math.hypot(x - stand.box.x, z - stand.box.z) < 130), hole = stand.holes.map((ring) => ({ ring, area: areaOf(ring) })).sort((a, b) => b.area - a.area)[0];
    for (const other of stands) if (other !== stand && covers(stand, other.box.x, other.box.z)) used.add(other);
    if (known?.more.roof !== "dome" && !field && !(hole?.area > 2500) && !(known?.more.seats)) { if (stand.area > 6000 && stand.box.l / stand.box.w < 1.9) venues.push({ ...stand, x: stand.box.x, z: stand.box.z, closed: true, known }); continue; }
    const made = field ?? { ...(hole?.area > 2500 ? boxAround(hole.ring) : { ...stand.box, l: Math.min(125, stand.box.l * 0.55), w: Math.min(82, stand.box.w * 0.5) }), sport: "soccer", rings: [], holes: [], kind: "pitch", share: 1, area: 7000, count: 1 };
    if (!field && !hole) { made.l = Math.max(105, made.l * 0.8); made.w = Math.max(68, made.w * 0.8); }
    if (field && known?.more.oval) field.sport = "cricket";
    const heading = known?.more.home ?? (/야구|위즈파크|라이온즈|랜더스|이글스|챔피언스 ?필드|baseball|ballpark|野球|棒球/i.test(stand.name ?? "") ? 40 : undefined), isBall = heading !== undefined && field?.sport !== "baseball", spot = known ?? stand.box;
    if (isBall) { // from home plate to the middle of the outfield
      const way = ((heading - 90) * Math.PI) / 180, home = [spot.x - Math.cos(way) * 62, spot.z - Math.sin(way) * 62], fan = [home, ...Array.from({ length: 13 }, (_, i) => { const angle = way + (i / 12 - 0.5) * 1.66, reach = 104 + 19 * Math.cos((i / 12 - 0.5) * 3); return [home[0] + Math.cos(angle) * reach, home[1] + Math.sin(angle) * reach]; })];
      Object.assign(made, { ...boxAround(fan), rings: [fan], holes: [], sport: "baseball", kind: "pitch", area: 11000 });
    }
    if (field && known && !known.more.oval && field.sport !== "baseball" && (field.sport === "cricket" || field.l > 195 || field.w > 125)) Object.assign(field, { l: 176, w: 92, sport: "track", kind: "track", rings: [], holes: [] }); // one lawn with everything on it
    if (!field && known?.more.roof !== "dome") { if (isBall); else if (made.l > 140) Object.assign(made, { l: 176, w: 92, sport: "track", kind: "track" }); else Object.assign(made, { l: Math.min(made.l, 112), w: Math.min(made.w, 74) }); fields.push(made); }
    const edge = fields.filter((other) => other !== made && other.kind === "track" && other.l < 230 && Math.hypot(other.x - made.x, other.z - made.z) < 30 && covers(stand, other.x, other.z))[0];
    const shell = shells.filter((other) => other.area > stand.area && covers(other, made.x, made.z)).sort((a, b) => b.area - a.area)[0];
    venues.push({ ...stand, ...shell, x: made.x, z: made.z, field: made, edge: edge ?? made, closed: known?.more.roof === "dome", known, around: true });
    for (const other of [...fields]) if (covers(stand, other.x, other.z)) { other.sand = false; if (known && other !== made && other !== edge && (other.l < 60 || other.kind === "pitch")) fields.splice(fields.indexOf(other), 1); }
  }
  for (const spot of famous) if (spot.more.size && !venues.some(({ known }) => known === spot)) { // the map lacks its stands
    const [l, w, heading] = spot.more.size, turn = ((heading - 90) * Math.PI) / 180, ring = Array.from({ length: 48 }, (_, i) => { const angle = (i / 48) * TAU, u = (Math.cos(angle) * l) / 2, v = (Math.sin(angle) * w) / 2; return [spot.x + u * Math.cos(turn) - v * Math.sin(turn), spot.z + u * Math.sin(turn) + v * Math.cos(turn)]; });
    let field = fields.filter((other) => other.l > 80 && Math.hypot(other.x - spot.x, other.z - spot.z) < 60).sort((a, b) => b.area - a.area)[0];
    if (!field) fields.push((field = { x: spot.x, z: spot.z, turn, l: 176, w: 92, sport: "track", kind: "track", rings: [], holes: [], share: 1, area: 15000, count: 1 }));
    venues.push({ rings: [ring], holes: [], area: areaOf(ring), height: 0, box: { x: spot.x, z: spot.z, turn, l, w }, x: field.x, z: field.z, field, edge: field, known: spot, around: true, name: spot.name });
  }
  for (const stand of stands) { // single stands beside a field
    if (used.has(stand) || venues.some(({ rings }) => rings === stand.rings) || stand.area < 80) continue;
    const field = fields.filter(({ l, w }) => l > 44 && w > 30).map((other) => ({ other, away: Math.hypot(other.x - stand.box.x, other.z - stand.box.z) - other.l / 2 })).sort((a, b) => a.away - b.away)[0];
    if (!field || field.away > 38 || venues.some(({ around, field: taken }) => around && taken === field.other)) continue;
    const venue = venues.find((other) => other.field === field.other), round = fields.find((other) => other.kind === "track" && Math.hypot(other.x - field.other.x, other.z - field.other.z) < 30);
    if (venue) { venue.rings.push(...stand.rings); venue.height = Math.max(venue.height, stand.height); } else venues.push({ ...stand, rings: [...stand.rings], x: field.other.x, z: field.other.z, field: field.other, edge: round ?? field.other });
  }
  return { fields, venues };
}

/** Does this building give way to the stadium around it? */
export const isWithinVenue = (venues, x, z) => venues.some(({ rings, holes, closed, around, x: cx, z: cz, box }) => rings.some((ring) => holds(ring, x, z)) || (around && !closed && (holes.some((ring) => holds(ring, x, z)) || Math.hypot(x - cx, z - cz) < box.w * 0.3)));

// ---- Building it

/** Where a ray from the middle meets some rings: distances, near to far. */
function meets(rings, x, z, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), found = [];
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0] - x, az = ring[j][1] - z, bx = ring[i][0] - x, bz = ring[i][1] - z, u = az * c - ax * s, v = bz * c - bx * s;
    if (u > 0 === v > 0) continue;
    const t = u / (u - v), away = (ax + (bx - ax) * t) * c + (az + (bz - az) * t) * s;
    if (away > 0) found.push(away);
  }
  return found.sort((a, b) => a - b);
}
const settle = (values, times = 1) => { for (; times > 0; times--) values = values.map((value, i) => (values.at(i - 1) + 2 * value + values[(i + 1) % values.length]) / 4); return values; };

class Bowl {
  /** `from` and `to` are distances from the middle per angle; null where there is no stand. */
  constructor(model, angles, from, to) { Object.assign(this, { model, angles, from, to, count: angles.length }); this.along = angles.map(() => 0); for (let i = 1, sum = 0; i <= this.count; i++) { const k = i % this.count, r = ((from[k] ?? 60) + (to[k] ?? 60)) / 2; sum += r * Math.abs(((angles[k] - angles[i - 1] + TAU) % TAU)); if (k) this.along[k] = sum; else this.round = sum; } }
  has(i) { return this.from[i] !== null && this.to[i] !== null && this.to[i] - this.from[i] > 2; }
  at(i, r, y) { return [Math.cos(this.angles[i]) * r, y, Math.sin(this.angles[i]) * r]; }
  /** A strip all around between two lines; each line gives [distance, height] per angle. `towards`: which way it looks, [outwards, up]. `uv(i, end)`, `color(i)`. */
  strip(low, high, [out, up], { uv, color, keep = () => true, ...options } = {}) {
    for (let i = 0; i < this.count; i++) {
      const k = (i + 1) % this.count;
      if (!this.has(i) || !this.has(k) || !keep(i)) continue;
      const a = this.at(i, ...low(i)), b = this.at(k, ...low(k)), c = this.at(k, ...high(k)), d = this.at(i, ...high(i));
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - a[0], d[1] - a[1], d[2] - a[2]], normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], middle = this.angles[i], way = Math.sign((normal[0] * Math.cos(middle) + normal[2] * Math.sin(middle)) * out + normal[1] * up) || 1;
      const first = this.along[i], last = k ? this.along[k] : this.round;
      this.model.flat([a, b, c, d], normal.map((value) => value * way), { ...options, ...(color && { color: color(i) }), ...(uv && { uvs: [uv(first, 0, i), uv(last, 0, k), uv(last, 1, k), uv(first, 1, i)] }) });
    }
    return this;
  }
}

/** The whole stadium as a model around the middle of its field, x east and z south. */
export function venueModel(venue, seed) {
  const { x, z, rings, field, edge, closed, around, known } = venue, more = known?.more ?? {};
  if (closed) return hall(venue, more, seed);
  const base = field.turn, angles = Array.from({ length: N }, (_, i) => { const t = (i / N) * TAU; return base + Math.atan2(Math.sin(t) * (field.w + 60), Math.cos(t) * (field.l + 60)); }), isRound = around && field.sport !== "baseball" && field.sport !== "cricket";
  const halfL = edge.l / 2 + (edge.kind === "track" ? 3 : 7), halfW = edge.w / 2 + (edge.kind === "track" ? 3 : 6), sharp = edge.kind === "track" ? 2.7 : 4.2;
  const field2 = angles.map((angle) => meets(edge.rings.length ? edge.rings : field.rings, x, z, angle).at(-1) ?? 0), oval = angles.map((angle) => { const c = Math.abs(Math.cos(angle - base)) / halfL, s = Math.abs(Math.sin(angle - base)) / halfW; return 1 / (c ** sharp + s ** sharp) ** (1 / sharp); });
  let from = [], to = [];
  angles.forEach((angle, i) => {
    const hits = meets(rings, x, z, angle), start = isRound ? oval[i] : field2[i] + 2;
    if (around) { const far = hits.at(-1); from.push(start); to.push(far ?? null); }
    else { const near = hits[0], far = hits.at(-1), has = hits.length > 1 && far - near > 3; from.push(has ? Math.max(near, 4) : null); to.push(has ? Math.min(far, near + 60) : null); }
  });
  if (around) {
    const known2 = to.filter((value) => value !== null); if (!known2.length) return null;
    const usual = known2.reduce((sum, value) => sum + value, 0) / known2.length;
    to = to.map((value) => value ?? usual);
    if (isRound) to = to.map((value, i) => Math.min(value, 1.08 * Array.from({ length: 41 }, (_, k) => to[(i + k - 20 + N) % N]).sort((a, b) => a - b)[18])); // without ramps and gates that stick out
    else to = to.map((value, i) => Math.min(value, 1.2 * Array.from({ length: 31 }, (_, k) => to[(i + k - 15 + N) % N]).sort((a, b) => a - b)[13]));
    to = settle(to, isRound ? 3 : 1);
    if (!isRound) from = settle(from, 2);
    from = from.map((value, i) => (to[i] - value < 7 && isRound ? Math.max(field2[i] + 0.5, Math.min(value, to[i] - 7)) : value));
  }
  let depths = to.map((value, i) => (value === null ? 0 : value - from[i])), deep = depths.filter((value) => value > 2).sort((a, b) => a - b), usual = deep[Math.floor(deep.length / 2)] ?? 0;
  if (usual < 2) return null;
  const tall = more.tall ?? clamp(venue.height > 5 ? venue.height * 0.92 : usual * 0.52 + 2, 3.5, 56), size = (i) => clamp(depths[i] / usual, 0.35, 1.15), H = (i) => (around ? tall * (0.45 + 0.55 * smooth(0.2, 0.9, size(i))) : Math.min(tall, depths[i] * 0.6 + 2));
  const outer = to;
  if (more.roof === "nest") { to = to.map((value, i) => from[i] + (value - from[i]) * 0.72); depths = to.map((value, i) => value - from[i]); }
  const model = new Model(CONCRETE), bowl = new Bowl(model, angles, from, to), two = usual > 27, luck = Math.floor(seed * COLORS.length * 7) % COLORS.length, colors = more.seats ?? COLORS[luck], sector = (i) => colors[Math.floor((((i + N / 16) % N) / N) * Math.max(colors.length, 1) * (colors.length > 2 ? 2 : colors.length === 2 ? 4 : 1)) % colors.length];
  const r = (i, t) => from[i] + depths[i] * t, seat = (low, high, length) => ({ style: SEATS, color: sector, uv: (along, end, i) => [along, end ? length * depths[i] : 0], low, high });
  const tier = (a, b, ya, yb) => bowl.strip((i) => [r(i, a), ya(i)], (i) => [r(i, b), yb(i)], [-0.6, 1], seat(0, 0, (b - a) * 1.15));
  const plain = (a, b, ya, yb, towards, options) => bowl.strip((i) => [r(i, a), ya(i)], (i) => [r(i, b), yb(i)], towards, options), boards = [[196, 62, 54], [226, 226, 220], [48, 92, 160], [226, 226, 220], [60, 128, 88]];
  plain(0, 0, () => -4, () => 1.3, [-1, 0], { color: (i) => (around ? boards[Math.floor(i / 5) % 5] : CONCRETE) });
  if (two) {
    tier(0, 0.44, () => 1.3, (i) => H(i) * 0.33);
    plain(0.44, 0.44, (i) => H(i) * 0.33, (i) => H(i) * 0.4, [-1, 0], { color: () => DARK });
    plain(0.44, 0.38, (i) => H(i) * 0.4, (i) => H(i) * 0.43, [-1, -0.2], { color: () => WHITE });
    tier(0.38, 0.93, (i) => H(i) * 0.45, (i) => H(i) * 0.96);
  } else tier(0, 0.93, () => 1.3, (i) => H(i) * 0.94);
  plain(0.93, 0.93, (i) => H(i) * 0.94, (i) => H(i), [-1, 0], { color: () => dim(CONCRETE, 0.9) });
  plain(0.93, 1, (i) => H(i), (i) => H(i), [0, 1], { color: () => dim(CONCRETE, 1.05) });
  // outside
  const wall = more.wall ?? [[190, 184, 174], [172, 176, 178], [200, 192, 178], [150, 156, 162]][Math.floor(seed * 31) % 4], glass = more.glass || (around && !more.wall && seed > 0.62 && tall > 24);
  if (more.quilted) { // Munich: air cushions, bulging
    const rows = 7, bulge = (i, t) => [r(i, 1) + 7 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1)) - 5 * t ** 3, mix(4, tall + 6, t)];
    for (let k = 0; k < rows; k++) bowl.strip((i) => bulge(i, k / rows), (i) => bulge(i, (k + 0.94) / rows), [1, 0.1], { color: (i) => dim([228, 230, 232], (Math.floor(i / 2) + k) % 2 ? 1.06 : 0.9) });
    bowl.strip((i) => [r(i, 1) - 2, -6], (i) => [r(i, 1) - 1, 5], [1, 0], { color: () => DARK });
  } else if (more.roof !== "nest") {
    const shades = more.mosaic ? [[176, 104, 58], [206, 160, 104], [140, 78, 48], [190, 130, 76]] : null, lean = more.bands || more.mosaic ? 5 : 0, rows = more.bands ? 9 : more.mosaic ? 6 : 1;
    for (let k = 0; k < rows; k++) {
      const at = (i, t) => [r(i, 1) + lean * Math.sin(Math.PI * t), mix(-6, H(i), t)];
      bowl.strip((i) => at(i, k / rows), (i) => at(i, (k + (more.bands ? 0.86 : 1)) / rows), [1, 0], { style: glass ? GLASS : STONE, color: (i) => (shades ? shades[(i * 7 + k * 5) % 4] : more.bands ? dim(wall, k % 2 ? 0.94 : 1.08) : glass ? [96, 118, 130] : wall), uv: glass ? (along, end, i) => [along / 1.7, (end ? H(i) + 6 : 0) / 3.9 + 1] : undefined });
    }
    if (!glass && !more.bands && !more.mosaic) for (let i = 0; i < N; i += 2) if (bowl.has(i)) model.within({ at: [0, 0, 0], turn: -angles[i] }, () => model.block([to[i] + 0.5, -6, 0], [2.2, H(i) + 6, 1], { color: dim(wall, 1.07) })); // piers
  }
  if (!around) for (let i = 0; i < N; i++) for (const k of [(i + 1) % N, (i + N - 1) % N]) if (bowl.has(i) && !bowl.has(k)) model.flat([bowl.at(i, from[i], -4), bowl.at(i, from[i], 1.3), bowl.at(i, r(i, 0.93), H(i)), bowl.at(i, to[i], H(i)), bowl.at(i, to[i], -4)], [Math.cos(angles[k]) - Math.cos(angles[i]), 0, Math.sin(angles[k]) - Math.sin(angles[i])], { color: wall });
  const cover = more.cover ?? (around ? (tall > 22 ? 0.55 + seed * 0.4 : tall > 15 ? 0.4 : 0) : usual > 9 ? 0.75 : 0), top = { model, bowl, angles, base, r, H, tall, from, outer, depths, cover, more, seed, N };
  if (more.roof === "nest") nest(top); else if (more.roof === "shell") shell(top); else if (cover) roof(top);
  if (more.arch) arch(top, field);
  if (more.roof === "beams") beams(top);
  if (around && cover < 0.5 && more.roof !== "nest") lights(top);
  if (around && usual > 14 && more.roof !== "nest" && more.roof !== "shell") screens(top, field);
  return model;
}

/** A roof that hangs over the stands, open above the field. */
function roof({ model, bowl, angles, base, r, H, tall, cover, more, seed }) {
  const shape = more.roof ?? "ring", color = more.roofColor ?? (seed > 0.5 || shape !== "ring" ? WHITE : [188, 194, 198]), turn = (i) => angles[i] - base;
  const peak = { kite: (i) => tall * 0.16 + tall * 0.4 * Math.abs(Math.cos(((i / N) * TAU * 16) / 2)) ** 1.4 * 0.7, wave: (i) => tall * (0.04 + 0.1 * Math.abs(Math.sin(turn(i)))) + (i % 4 < 2 ? 1.6 : 0), wings: (i) => 4 + tall * 0.55 * Math.abs(Math.sin(turn(i))) ** 2, disc: () => 6 }[shape] ?? (() => tall * 0.09 + 1.5);
  const keep = shape === "wings" ? (i) => Math.abs(Math.sin(turn(i))) > 0.62 : () => true, out = (i) => r(i, 1) + (shape === "disc" ? 13 : 2.5), inner = (i) => out(i) - (out(i) - r(i, 0)) * cover, high = (i) => H(i) + peak(i), low = (i) => H(i) + (shape === "kite" ? tall * 0.2 : shape === "disc" ? 7 : tall * 0.05 + 2.5), dip = 0;
  const half = (i) => [mix(out(i), inner(i), 0.55), mix(low(i), high(i), 0.72) + dip];
  bowl.strip((i) => [out(i), low(i)], half, [0.2, 1], { color: (i) => dim(color, shape === "wave" || more.ribs ? (i % 4 < 2 ? 1.04 : 0.88) : 1), keep });
  bowl.strip(half, (i) => [inner(i), high(i)], [0.2, 1], { color: (i) => dim(color, shape === "wave" || more.ribs ? (i % 4 < 2 ? 1.05 : 0.9) : 1.03), keep });
  const thick = shape === "disc" ? 4 : 1.4;
  bowl.strip((i) => [out(i), low(i) - thick], (i) => [inner(i), high(i) - thick], [0, -1], { color: () => dim(color, 0.62), keep });
  bowl.strip((i) => [out(i), low(i) - thick], (i) => [out(i), low(i)], [1, 0], { color: () => dim(color, 0.96), keep });
  bowl.strip((i) => [inner(i), high(i) - thick * 1.4], (i) => [inner(i), high(i)], [-1, 0], { color: () => dim(color, 0.9), keep });
  for (let i = 0; i < N; i += 3) if (bowl.has(i) && keep(i)) {
    model.tube([bowl.at(i, r(i, 0.98), H(i) - 1), bowl.at(i, out(i) - 1, low(i) - 0.6)], 0.5, { sides: 6, color: GREY });
    if (shape === "ring" && tall > 20 && !more.ribs && i % 6 === 0) model.tube([bowl.at(i, out(i) - 1, low(i) + 1), bowl.at(i, mix(out(i), inner(i), 0.5), mix(low(i), high(i), 0.6) + 3.4), bowl.at(i, inner(i) + 1, high(i) + 0.6)], 0.42, { sides: 6, color: dim(color, 0.92) });
  }
  if (shape === "kite") for (let k = 0; k < 16; k++) { // masts that lean out, with cables to the roof
    const i = Math.round((k * N) / 16) % N, foot = bowl.at(i, out(i) + 9, -2), head = bowl.at(i, out(i) + 1, tall * 1.75);
    if (!bowl.has(i)) continue;
    model.tube([foot, head], [1.3, 0.6], { color: WHITE }).tube([head, bowl.at(i, inner(i) + 3, high(i))], 0.22, { sides: 4 }).tube([head, bowl.at(i, mix(out(i), inner(i), 0.5), mix(low(i), high(i), 0.72))], 0.22, { sides: 4 }).tube([head, bowl.at(i, out(i) + 26, -1)], 0.22, { sides: 4 });
  }
  if (shape === "disc") for (let i = 0; i < N; i += 8) if (bowl.has(i)) model.tube([bowl.at(i, out(i) - 7, -3), bowl.at(i, out(i) - 9, H(i) + 26), bowl.at(i, inner(i) + 8, high(i))], [0.9, 0.5, 0.3], { sides: 6, color: WHITE });
  if (more.frieze) bowl.strip((i) => [inner(i) - 0.1, high(i) - 4.4], (i) => [inner(i) - 0.1, high(i) - 1], [-1, 0], { style: STEEL, color: () => WHITE, uv: (along, end) => [along / 3.2, end], keep });
}

/** Beijing: a saddle of steel branches around a red bowl. */
function nest({ model, bowl, angles, base, r, tall, from, outer, depths }) {
  const rim = (angle) => tall * (1.08 + 0.2 * Math.cos(2 * (angle - base))), steel = [186, 188, 186], out = (angle) => { const i = Math.round((((angle - angles[0]) / TAU) % 1 + 1) * N) % N; return [outer[i], from[i] + depths[i] * 0.12]; };
  const point = (angle, t) => { const [wide, open] = out(angle); return t < 1 ? [Math.cos(angle) * wide * (0.95 + 0.05 * t), (rim(angle) - 4) * t, Math.sin(angle) * wide * (0.95 + 0.05 * t)] : [Math.cos(angle) * mix(wide, open, (t - 1) * 0.98), rim(angle) + 4 * Math.sin((t - 1) * 2.4), Math.sin(angle) * mix(wide, open, (t - 1) * 0.98)]; };
  for (let k = 0; k < 96; k++) {
    const start = (k / 96) * TAU, slant = ((k % 2 ? 1 : -1) * (0.22 + 0.34 * ((k * 0.618) % 1))), points = [];
    for (let s = 0; s <= 9; s++) points.push(point(start + slant * (s / 9) * 1.6, (s / 9) * 2));
    model.tube(points, k % 4 ? 1 : 1.5, { sides: 6, color: dim(steel, 0.92 + ((k * 7) % 5) * 0.03) });
  }
  for (const t of [1, 1.98]) model.tube(Array.from({ length: 73 }, (_, i) => point((i / 72) * TAU, t)), 1.5, { sides: 6, color: steel });
  bowl.strip((i) => { const p = point(angles[i], 1.12); return [Math.hypot(p[0], p[2]), p[1] - 2]; }, (i) => { const p = point(angles[i], 1.9); return [Math.hypot(p[0], p[2]), p[1] - 2]; }, [0, 1], { color: () => [206, 206, 200] }); // the skin between the branches
  bowl.strip((i) => { const p = point(angles[i], 1.12); return [Math.hypot(p[0], p[2]), p[1] - 2.4]; }, (i) => { const p = point(angles[i], 1.9); return [Math.hypot(p[0], p[2]), p[1] - 2.4]; }, [0, -1], { color: () => [150, 146, 140] });
  bowl.strip((i) => [r(i, 1), -4], (i) => [r(i, 1), tall * 0.98], [1, 0], { color: () => [160, 54, 48] });
}

/** Singapore: a shallow dome with an opening above the field. */
function shell({ bowl, r, more }) {
  const at = (i, t) => { const wide = r(i, 1) + 9; return [wide * Math.cos(t * 1.24), 80 * Math.sin(t * 1.24) - 1]; };
  for (let k = 0; k < 9; k++) bowl.strip((i) => at(i, k / 9), (i) => at(i, (k + 1) / 9), [0.5, 1], { color: (i) => dim(more.color, i % 6 < 1 ? 0.78 : k % 2 ? 0.97 : 1.03) }).strip((i) => { const [a, b] = at(i, k / 9); return [a - 1, b - 1]; }, (i) => { const [a, b] = at(i, (k + 1) / 9); return [a - 1, b - 1]; }, [-0.5, -1], { color: () => dim(more.color, 0.6) });
}

/** London: the arch over the north stand. */
function arch({ model, base, tall, depths }, field) {
  const span = 315, high = 133, c = Math.cos(base), s = Math.sin(base), side = c < 0 ? 1 : -1, off = field.w / 2 + depths[Math.round(N / 4)] * 0.55, points = Array.from({ length: 41 }, (_, i) => { const t = i / 40, u = (t - 0.5) * span, up = high * (1 - (2 * t - 1) ** 2), v = side * (off - up * 0.36 + 18); return [u * c - v * s, up, u * s + v * c]; });
  model.tube(points, 3.6, { sides: 10, color: WHITE });
  for (let i = 5; i < 36; i += 2) { const u = (i / 40 - 0.5) * span * 0.6, v = side * (field.w / 2 + 6); model.tube([points[i], [u * c - v * s, tall * 1.1, u * s + v * c]], 0.3, { sides: 4, color: WHITE }); }
}

/** Milan: round stair towers and red beams. */
function beams({ model, bowl, base, r, tall, N: count }) {
  for (let k = 0; k < 12; k++) { const i = Math.round(((k + 0.5) * count) / 12) % count, [x, , z] = bowl.at(i, r(i, 1) + 5, 0), corner = k % 3 === 1; model.turned([[6, -5], [6, tall * (corner ? 1.35 : 0.98)], [0, tall * (corner ? 1.38 : 1)]], { at: [x, 0, z], sides: 20, paint: (_, y) => (Math.floor(y / 2.6) % 2 ? [176, 170, 160] : [204, 198, 186]) }); }
  const reach = r(0, 1) + 14, wide = r(Math.round(count / 4), 1) - 8;
  for (const v of [-1, 1]) model.within({ turn: -base }, () => model.block([0, tall * 1.28, v * wide], [reach * 2, 8, 5], { color: [178, 52, 46] }));
  for (const u of [-1, 1]) model.within({ turn: -base }, () => model.block([u * (reach - 26), tall * 1.28, 0], [5, 7, wide * 2], { color: [178, 52, 46] }));
}

function lights({ model, bowl, r, H, tall }) {
  for (let k = 0; k < 4; k++) {
    const i = Math.round(((k + 0.5) * N) / 4) % N, [x, , z] = bowl.at(i, r(i, 1) + 3, 0), up = Math.max(tall * 1.7, H(i) + 16);
    model.tube([[x, -2, z], [x, up, z]], [0.9, 0.5], { sides: 7, color: GREY }).within({ at: [x, up, z], turn: Math.atan2(-x, -z), nod: 0.35 }, () => model.block([0, 0, 0], [9, 6, 0.9], { color: DARK }).block([0, 0.4, 0.5], [8.2, 5.2, 0.3], { color: [250, 248, 236] }));
  }
}
function screens({ model, bowl, r, H, cover }, field) {
  if (field.sport === "baseball") return;
  for (const k of [0, N / 2]) { const [x, , z] = bowl.at(k, r(k, cover > 0.6 ? 0.55 : 0.97), 0); model.within({ at: [x, H(k) * (cover > 0.6 ? 0.72 : 1), z], turn: Math.atan2(-x, -z) }, () => model.block([0, 0, 0], [20, 9, 1.2], { color: DARK }).flat([[-9.2, 0.8, 0.7], [9.2, 0.8, 0.7], [9.2, 8.2, 0.7], [-9.2, 8.2, 0.7]], [0, 0, 1], { color: [70, 128, 190] }).block([-5, -8, 0], [0.8, 8, 0.8], { color: GREY }).block([5, -8, 0], [0.8, 8, 0.8], { color: GREY })); }
}

/** A closed arena: walls and one big roof. */
function hall({ x, z, rings, height, box }, more, seed) {
  const angles = Array.from({ length: 96 }, (_, i) => (i / 96) * TAU), far = angles.map((angle) => meets(rings, x, z, angle).at(-1) ?? null), known = far.filter((value) => value !== null), usual = known.reduce((sum, value) => sum + value, 0) / (known.length || 1);
  if (!known.length) return null;
  const to = settle(far.map((value) => value ?? usual), 2), top = more.tall ?? clamp(height || box.w * 0.24, 10, 64), wall = top * (more.roof === "dome" ? 0.42 : 0.6), color = more.color ?? [[214, 216, 216], [168, 176, 182], [196, 190, 178]][Math.floor(seed * 17) % 3], model = new Model(color), bowl = new Bowl(model, angles, to.map(() => 0), to);
  bowl.strip((i) => [to[i], -6], (i) => [to[i], wall], [1, 0], { style: seed > 0.4 ? GLASS : STONE, color: () => (seed > 0.4 ? [92, 112, 124] : [184, 178, 168]), uv: seed > 0.4 ? (along, end) => [along / 1.7, end ? (wall + 6) / 3.9 : 0] : undefined });
  bowl.strip((i) => [to[i], wall], (i) => [to[i] + 2.5, wall + 1.6], [0, -1], { color: () => dim(color, 0.8) }).strip((i) => [to[i] + 2.5, wall], (i) => [to[i] + 2.5, wall + 2], [1, 0], { color: () => dim(color, 1.04) });
  const line = (t) => (i) => [(to[i] + 2.5) * (1 - t), wall + 2 + (top - wall) * Math.sin((t * Math.PI) / 2) ** 0.9];
  for (let k = 0; k < 8; k++) bowl.strip(line(k / 8), line((k + 1) / 8 - (k === 7 ? 0.0001 : 0)), [0.4, 1], { color: (i) => dim(color, more.quilt ? ((Math.floor(i / 4) + k) % 2 ? 1.03 : 0.95) : i % 8 < 1 ? 0.84 : 1) });
  return model;
}

/** Goals on a football field, nets on a tennis court, hoops at a basketball court. `at`: groundAt(x, z) in the same metres. */
export function furnish(model, { x, z, turn, l, w, sport, count = 1 }, groundAt) {
  const put = (u, v, face, make) => { const px = x + u * Math.cos(turn) - v * Math.sin(turn), pz = z + u * Math.sin(turn) + v * Math.cos(turn); model.within({ at: [px, groundAt(px, pz), pz], turn: -turn + face }, make); };
  const post = { color: [240, 240, 236] };
  if (sport === "soccer" || sport === "futsal") {
    const scale = Math.min(1, l / 90), [wide, high] = [Math.max(3, 7.32 * scale), Math.max(2, 2.44 * scale)], reach = Math.min(l / 2, 56) - 2;
    for (const side of [-1, 1]) put(side * reach, 0, 0, () => {
      for (const s of [-1, 1]) model.tube([[side * 1.8, 0, (s * wide) / 2], [0, high, (s * wide) / 2], [0, 0, (s * wide) / 2]], 0.09, { sides: 5, ...post });
      model.tube([[0, high, -wide / 2], [0, high, wide / 2]], 0.09, { sides: 5, ...post });
      model.flat([[0, high, -wide / 2], [0, high, wide / 2], [side * 1.8, 0, wide / 2], [side * 1.8, 0, -wide / 2]], [side, 0.6, 0], { style: STEEL, color: [226, 226, 222], uvs: [[0, 0], [wide * 2.4, 0], [wide * 2.4, 6], [0, 6]] });
    });
  } else if (sport === "tennis") {
    const courts = courtsIn(l, w);
    for (const [u, v, flip] of courts) put(u, v, flip ? Math.PI / 2 : 0, () => model.flat([[0, 0, -6], [0, 0, 6], [0, 1, 6], [0, 1, -6]], [1, 0, 0], { color: [226, 226, 220], style: STEEL, uvs: [[0, 0], [30, 0], [30, 2], [0, 2]] }));
  } else if (sport === "basketball" && count < 9) for (const side of [-1, 1]) put(side * (Math.min(l, 29) / 2 - 1), 0, 0, () => model.tube([[side * 0.6, 0, 0], [side * 0.6, 3, 0], [-side * 0.4, 3.3, 0]], 0.1, { sides: 5, color: DARK }).block([-side * 0.45, 2.9, 0], [0.08, 1.1, 1.8], post));
}

/** How courts of 24 by 11 m fit into a paved area: [[along, across, turned], …]. */
export function courtsIn(l, w) {
  const pack = (long, short) => [Math.max(0, Math.floor((long + 3) / 35)), Math.max(0, Math.floor((short + 2) / 16.5))], [a, b] = pack(l, w), [c, d] = pack(w, l), flip = c * d > a * b, [columns, rows] = flip ? [d, c] : [Math.max(1, a), Math.max(1, b)], result = [];
  for (let i = 0; i < Math.min(columns, 9); i++) for (let j = 0; j < Math.min(rows, 6); j++) result.push([((i + 0.5) / columns - 0.5) * l, ((j + 0.5) / rows - 0.5) * w, flip]);
  return result;
}

/** One famous stadium on its own, with an oval footprint: for looking at it while working on it. */
export const preview = (name) => {
  const [, , , more] = LIST.find(([other]) => other === name) ?? [0, 0, 0, {}], ring = Array.from({ length: 60 }, (_, i) => { const angle = (i / 60) * TAU; return [Math.cos(angle) * 142, Math.sin(angle) * 118]; }), rect = [[-54, -35], [54, -35], [54, 35], [-54, 35]], field = { x: 0, z: 0, turn: 0, l: 108, w: 70, sport: "soccer", kind: "pitch", rings: [rect], share: 1 };
  return venueModel({ x: 0, z: 0, rings: [ring], holes: [], height: 0, box: { x: 0, z: 0, turn: 0, l: 284, w: 236 }, field, edge: field, closed: more.roof === "dome" || name === "hall", around: true, known: { more } }, Number(name) || 0.3);
};
