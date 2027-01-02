// Fetches one place on Earth and turns it into meshes and pictures, off the main thread.
import { bridgeModel, clipLine, deck, famousNear, makeDecks, showsAs } from "./bridges.js";
import { buildMesh, guessHeight, heightLookup, inside, readPolygons, sacred } from "./buildings.js";
import { clearance, crossings, fillGaps, missingHouses, random, routes, strolls } from "./decor.js";
import { paintGround, paintMask, readGround } from "./ground.js";
import { Clay, METAL, Model } from "./clay.js";
import { countryOf, gates as famousGates, groundsNear, hallKind, isDeck, isGate, wall, within } from "./halls.js";
import { commonModel, landmarkModel, landmarks, statueFor } from "./landmarks.js";
import { furnish, isWithinVenue, readSport, sportsGrounds, stadiumsNear, venueModel } from "./stadiums.js";
import { paintAds } from "./ads.js";
import { sceneNear } from "./scenes.js";
import { hangSigns } from "./signs.js";
import { calibrate, heal, leafy, mosaic, paintOf, photograph, photosNear, picture, satellite } from "./aerial.js";
import { FACE, quarterAt, styleAt } from "./styles.js";
import { wires } from "./trimmings.js";
import { builtHeights, osmTile, overtureTile, terrainTile } from "./sources.js";

const EARTH = 40075016.686, NEAR = 14, FAR = 12, PIXELS = 512;
let place = null;

const mercator = (lon, lat) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2];
const unproject = (u, v) => [u * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180) / Math.PI];
const wrap = (x, zoom) => ((x % 2 ** zoom) + 2 ** zoom) % 2 ** zoom;
const optional = (promise, fallback) => promise.catch((error) => { console.warn(error); return fallback; });

async function open({ id, lon, lat, textures }) {
  const [u, v] = mercator(lon, lat), metres = EARTH * Math.cos((lat * Math.PI) / 180);
  const farSize = metres / 2 ** FAR, size = metres / 2 ** NEAR, fx = Math.floor(u * 2 ** FAR), fy = Math.floor(v * 2 ** FAR);
  const west = (fx - 1) / 2 ** FAR, north = (fy - 1) / 2 ** FAR;
  const mine = place = { id, lon, lat, u, v, metres, size, farSize, fx, fy, textures, tiles: new Map(), loaded: new Map(), left: (west - u) * metres, top: (north - v) * metres };
  mine.sight = optional(satellite(lon, lat), null); mine.photos = photosNear(lon, lat);
  const nx = Math.floor(u * 2 ** NEAR), ny = Math.floor(v * 2 ** NEAR), first = load(mine, nx, ny); // the first tile can be on its way already
  first.osm(); first.overture(); mine.first = optional(see(mine, nx, ny), null);
  const [lonWest, latNorth] = unproject(west, north), [lonEast, latSouth] = unproject(west + 3 / 2 ** FAR, north + 3 / 2 ** FAR);
  const grid = [0, 1, 2].flatMap((row) => [0, 1, 2].map((column) => [column, row, row * 3 + column]));
  let steps = 0;
  const step = (value) => { postMessage({ type: "step", id, done: ++steps / (grid.length + 1) }); return value; };
  const wide = grid.map(([column, row]) => optional(osmTile(FAR, wrap(fx - 1 + column, FAR), fy - 1 + row), {})); // the map from further away: ground pictures, and whole bridges
  const [average, ...terrain] = await Promise.all([
    optional(Promise.race([builtHeights(Math.max(-180, lonWest), latSouth, Math.min(180, lonEast), latNorth), new Promise((_, reject) => setTimeout(reject, 12000, new Error("The height service is too slow")))]), null).then(step),
    ...grid.map(([column, row]) => optional(terrainTile(FAR, wrap(fx - 1 + column, FAR), fy - 1 + row), null).then(step)),
  ]);
  const guess = average ? null : roughHeights(await Promise.all(wide), mine);
  if (place !== mine) return;
  mine.marks = landmarks.map((mark) => { // the famous things nearby
    const [east, south] = mercator(mark.lon, mark.lat), across = east - u;
    return { ...mark, x: (across - Math.round(across)) * metres, z: (south - v) * metres };
  }).filter(({ x, z }) => Math.abs(x) < farSize * 2 && Math.abs(z) < farSize * 2);
  mine.country = countryOf(lon, lat);
  mine.look = styleAt(lon, lat);
  mine.quarterAt = (x, z) => quarterAt(...unproject(mine.u + x / mine.metres, mine.v + z / mine.metres));
  mine.grounds = groundsNear((east, south) => { const [eu, sv] = mercator(east, south); return [(eu - u) * metres, (sv - v) * metres]; }, farSize * 2);
  mine.average = guess ?? ((x, z) => average(...unproject(u + x / metres, v + z / metres)));
  mine.heights = smoothCity(joinTerrain(grid, terrain), mine);
  for (const mark of mine.marks) if (mark.peak) raise(mine, mark);
  mine.heightAt = (x, z) => sample(mine.heights, ((x - mine.left) / farSize) * PIXELS - 0.5, ((z - mine.top) / farSize) * PIXELS - 0.5);
  mine.famous = famousNear((east, south) => { const [eu, sv] = mercator(east, south), across = eu - u; return [(across - Math.round(across)) * metres, (sv - v) * metres]; }, farSize * 1.4, mine.heightAt);
  mine.stadiums = stadiumsNear((east, south) => { const [eu, sv] = mercator(east, south), across = eu - u; return [(across - Math.round(across)) * metres, (sv - v) * metres]; }, farSize * 1.6);
  mine.scene = sceneNear((east, south) => { const [eu, sv] = mercator(east, south), across = eu - u; return [(across - Math.round(across)) * metres, (sv - v) * metres]; }, 700);
  if (mine.scene) { const image = paintAds(mine.scene.english), { name, hour, lights, kerb, corners, pairs, zebras, box, glow, steps, strolls, stay, traffic, x, z } = mine.scene; postMessage({ type: "scene", id, image, scene: { name, hour, lights, kerb, corners, pairs, zebras, box, glow, steps, strolls, stay, traffic, x, z } }, [image]); }
  else if (mine.look.signs?.roofs) { const image = paintAds(mine.look.name !== "japan"); postMessage({ type: "ads", id, image }, [image]); }
  mine.decks = Promise.all(wide).then((layers) => { mine.names = layers.flatMap((layer, i) => names(layer, farSize, mine.left + (i % 3) * farSize, mine.top + Math.floor(i / 3) * farSize)); return survey(layers, mine); });
  const { heights, left, top } = mine, flat = (x, z) => Math.hypot(mine.heightAt(x + 45, z) - mine.heightAt(x - 45, z), mine.heightAt(x, z + 45) - mine.heightAt(x, z - 45)) < 6;
  mine.fields = { // farmland is often missing on the map: assume it on level, green, open land with people nearby
    turn: random(fx, fy) * 1.2 - 0.6,
    isLikely: (x, z) => climate() === 0 && !mine.average(x, z) && [[600, 0], [-600, 0], [0, 600], [0, -600]].some(([dx, dz]) => mine.average(x + dx, z + dz)) && flat(x, z),
  };
  const chosen = mine.marks.filter(({ x, z, wide, clear }) => Math.hypot(x, z) < Math.max(wide, clear) + 25).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  const palace = within(mine.grounds, 0, 0), seen = palace?.main && Math.hypot(...palace.main) < 240;
  const gate = famousGates.map(([name, south, east, facing, tall = 25]) => { const [eu, sv] = mercator(east, south); return { name, x: (eu - u) * metres, z: (sv - v) * metres, tall, front: (facing * Math.PI) / 180 + 0.45, tilt: 1.15 }; }).find(({ x, z }) => Math.hypot(x, z) < 45);
  const bridge = !chosen && !gate && mine.famous.find((one) => Math.abs(one.along(0, 0)) < Math.max(40, (one.span * (one.like.count ?? 1)) / 2 + (one.like.side ?? 0)) && Math.abs(one.across(0, 0)) < one.wide / 2 + 45);
  const { scene } = mine, isScene = scene && Math.hypot(scene.x, scene.z) < 120;
  const arena = !chosen && !gate && !bridge && mine.stadiums.find(({ x, z }) => Math.hypot(x, z) < 190);
  mine.chosen = (isScene && scene.name) || (chosen?.name ?? gate?.name ?? bridge?.name ?? arena?.name ?? palace?.name);
  postMessage({ type: "terrain", id, mark: isScene ? { x: scene.x + scene.view.x, z: scene.z + scene.view.z, tall: scene.view.away / 4.5, exactly: [scene.view.turn, scene.view.tilt] } : bridge ? { x: bridge.x, z: bridge.z, tall: showsAs(bridge), front: bridge.turn + Math.PI + bridge.view, tilt: 1.22 } : arena ? { x: arena.x, z: arena.z, tall: 122, front: Math.PI + 0.5, tilt: 0.92 } : !chosen && gate ? gate : !chosen && seen ? { x: palace.main[0], z: palace.main[1], tall: 50, front: Math.PI + 0.32, tilt: 1.08 } : chosen && { x: chosen.x, z: chosen.z, tall: Math.max(chosen.tall, chosen.wide * 0.55), front: chosen.facing + (chosen.view ?? 0.5) }, climate: climate(), flora: mine.look.flora, taxi: mine.look.taxi, cabs: mine.look.cabs, heights, across: PIXELS * 3, left, top, farSize, size, metres });
  grid.sort((a, b) => Math.hypot(a[0] - 1, a[1] - 1) - Math.hypot(b[0] - 1, b[1] - 1)).forEach(async ([column, row, at]) => {
    const [layers, seen] = await Promise.all([wide[at], seeFar(mine, column, row, textures.far)]);
    if (place !== mine) return;
    const tile = { x: left + column * farSize, z: top + row * farSize, size: farSize, ground: readGround(layers, farSize / 4096) };
    if (seen) tile.ground.seen = seen;
    const { image, mask } = paint([tile], { left: tile.x, top: tile.z, size: farSize }, textures.far, 512, true);
    postMessage({ type: "far", id, column, row, image, mask, seen: !!seen }, [image, mask]);
  });
}

/** How high a block is built, judged by how the map says its land is used. For when the satellite estimate does not come. */
function roughHeights(layers, { farSize, left, top }) {
  const pixels = 768, scale = pixels / (farSize * 3), context = new OffscreenCanvas(pixels, pixels).getContext("2d", { willReadFrequently: true }), HEIGHTS = { residential: 6, commercial: 13, retail: 10, industrial: 6, school: 5, university: 6, college: 6, hospital: 9, railway: 3, stadium: 5, garages: 3 };
  layers.forEach(({ landuse }, i) => {
    context.setTransform((farSize * scale) / 4096, 0, 0, (farSize * scale) / 4096, (i % 3) * farSize * scale, Math.floor(i / 3) * farSize * scale);
    for (let k = 0; k < (landuse?.length ?? 0); k++) {
      const feature = landuse.feature(k), height = HEIGHTS[feature.properties.class], path = new Path2D();
      if (!height || feature.type !== 3) continue;
      for (const ring of feature.loadGeometry()) { ring.forEach(({ x, y }, j) => (j ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); }
      context.fillStyle = `rgb(${height * 10},0,0)`;
      context.fill(path, "evenodd");
    }
  });
  const { data } = context.getImageData(0, 0, pixels, pixels);
  return (x, z) => { const px = Math.floor((x - left) * scale), pz = Math.floor((z - top) * scale); return px < 0 || pz < 0 || px >= pixels || pz >= pixels ? 0 : data[(pz * pixels + px) * 4] / 10; };
}

/** Finds all bridges of the wider area, so that each piece of one knows how far its ends are. Gives `(points, layer) => (x, z) => height of the deck`. */
function survey(layers, { farSize, left, top, heightAt, famous }) {
  const lines = [], pixels = 1024, across = farSize * 3, scale = pixels / across, context = new OffscreenCanvas(pixels, pixels).getContext("2d", { willReadFrequently: true });
  context.fillStyle = "#fff";
  layers.forEach(({ transportation, water }, i) => {
    const column = i % 3, row = Math.floor(i / 3), unit = farSize / 4096;
    for (let k = 0; k < (transportation?.length ?? 0); k++) {
      const feature = transportation.feature(k), { brunnel, class: kind, layer = 0 } = feature.properties;
      if (brunnel !== "bridge" || feature.type !== 2 || layer < 0) continue;
      for (const source of feature.loadGeometry()) for (const piece of clipLine(source.map(({ x, y }) => [x * unit, y * unit]), farSize)) {
        const open = [piece[0], piece.at(-1)].map((point) => point.some((value) => value < 0.5 || value > farSize - 0.5));
        lines.push({ kind, layer, open, points: piece.map(([x, z]) => [left + column * farSize + x, top + row * farSize + z]) });
      }
    }
    context.setTransform(farSize * scale / 4096, 0, 0, farSize * scale / 4096, column * farSize * scale, row * farSize * scale);
    for (let k = 0; k < (water?.length ?? 0); k++) {
      const feature = water.feature(k), path = new Path2D();
      if (feature.type !== 3 || feature.properties.brunnel === "tunnel") continue;
      for (const ring of feature.loadGeometry()) { ring.forEach(({ x, y }, j) => (j ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); }
      context.fill(path);
    }
  });
  const picture = context.getImageData(0, 0, pixels, pixels).data, land = new Uint8Array(pixels * pixels).map((_, i) => (picture[i * 4 + 3] < 128 ? 1 : 0)), { at } = clearance(land, pixels, across / pixels);
  return makeDecks(lines, heightAt, (x, z) => at(x - left, z - top), famous);
}

function joinTerrain(grid, tiles) {
  const across = PIXELS * 3, heights = new Float32Array(across * across);
  grid.forEach(([column, row], i) => {
    if (tiles[i]) for (let y = 0; y < PIXELS; y++) heights.set(tiles[i].subarray(y * PIXELS, (y + 1) * PIXELS), (row * PIXELS + y) * across + column * PIXELS);
  });
  return heights;
}

/** The worldwide terrain was measured from above and includes rooftops. Where a city stands, press it down to the streets. */
function smoothCity(heights, { left, top, farSize, average }) {
  const across = PIXELS * 3, step = farSize / PIXELS, reach = Math.max(2, Math.round(80 / step)), n = across * across;
  const pass = (source, size, down, combine) => {
    const result = new Float32Array(n), stride = down ? across : 1, other = down ? 1 : across;
    for (let line = 0; line < across; line++) for (let i = 0; i < across; i++) {
      let value = source[line * other + i * stride];
      const from = Math.max(0, i - size), to = Math.min(across - 1, i + size);
      if (combine === "mean") { value = 0; for (let k = from; k <= to; k++) value += source[line * other + k * stride]; value /= to - from + 1; }
      else for (let k = from; k <= to; k++) { const next = source[line * other + k * stride]; if (combine === "min" ? next < value : next > value) value = next; }
      result[line * other + i * stride] = value;
    }
    return result;
  };
  const both = (source, size, combine) => pass(pass(source, size, false, combine), size, true, combine);
  let built = new Float32Array(n), any = false;
  for (let y = 0; y < across; y += 4) for (let x = 0; x < across; x += 4) {
    const value = Math.min(1, average(left + (x + 2) * step, top + (y + 2) * step) / 5);
    any ||= value > 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) built[(y + j) * across + x + i] = value;
  }
  if (!any) return heights;
  built = both(built, 6, "mean");
  const street = both(both(both(heights, reach, "min"), reach, "max"), Math.max(2, Math.round(50 / step)), "mean");
  for (let i = 0; i < n; i++) heights[i] += (street[i] - heights[i]) * Math.min(1, built[i] * 1.6);
  return heights;
}

/** The world's terrain misses a few sharp peaks: puts one back below a landmark. */
function raise({ heights, left, top, farSize }, { x, z, peak: [height, steep] }) {
  const across = PIXELS * 3, step = farSize / PIXELS;
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    const dx = left + (i + 0.5) * step - x, dz = top + (j + 0.5) * step - z, away = Math.hypot(dx, dz), rough = 1 + 0.18 * Math.sin(Math.atan2(dz, dx) * 5 + away * 0.02) + 0.1 * Math.sin(Math.atan2(dz, dx) * 11);
    const wanted = height - Math.max(0, away - 26) * steep * rough, k = 30, own = heights[j * across + i], h = Math.max(k - Math.abs(own - wanted), 0) / k;
    if (wanted > own - k) heights[j * across + i] = Math.max(own, wanted) + (away > 40 ? (h * h * k) / 4 : 0);
  }
}

function sample(heights, x, y) {
  const across = PIXELS * 3, limit = across - 1.001;
  x = Math.min(limit, Math.max(0, x)); y = Math.min(limit, Math.max(0, y));
  const column = Math.floor(x), row = Math.floor(y), fx = x - column, fy = y - row, at = row * across + column;
  return (heights[at] * (1 - fx) + heights[at + 1] * fx) * (1 - fy) + (heights[at + across] * (1 - fx) + heights[at + across + 1] * fx) * fy;
}

function names(layers, size, left, top) {
  const result = [], layer = layers.place;
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const feature = layer.feature(i), { extent, properties } = feature;
    const [[point]] = feature.loadGeometry(), name = properties["name:en"] || properties.name_en || properties["name:latin"] || properties.name;
    if (name) result.push({ name, kind: properties.class, rank: properties.rank ?? 20, x: left + (point.x / extent) * size, z: top + (point.y / extent) * size });
  }
  return result;
}

function title(extra) {
  const all = [...(place.names ?? []), ...extra], nearest = (kinds, limit, weigh = () => 1) => all.filter(({ kind }) => kinds.includes(kind)).map((entry) => ({ ...entry, away: Math.hypot(entry.x, entry.z) }))
    .filter(({ away }) => away < limit).sort((a, b) => a.away * weigh(a) - b.away * weigh(b))[0]?.name;
  const small = nearest(["neighbourhood", "quarter", "suburb", "hamlet", "village", "island"], 2500), large = nearest(["city", "town"], 16000, ({ rank }) => rank ** 1.15); // a big city reaches further than a small one
  return place.chosen?.includes(large) ? place.chosen : [...new Set([place.chosen ?? small, large].filter(Boolean))].join(", ");
}

function paint(tiles, { left, top, size }, pixels, maskPixels, far = false) {
  const ground = new OffscreenCanvas(pixels, pixels), mask = new OffscreenCanvas(maskPixels, maskPixels);
  const built = builtLayer(left, top, size);
  paintGround(ground.getContext("2d"), tiles, { left, top, scale: pixels / size }, { base: baseColor(), far, built, fields: place.fields });
  paintMask(mask.getContext("2d"), tiles, { left, top, scale: maskPixels / size }, !far, built);
  return { image: ground.transferToImageBitmap(), mask: mask.transferToImageBitmap() };
}

/** Paved city ground, from the satellite estimate of what is built. A tiny picture: one dot per 60 m or more, blurred by scaling. */
function builtLayer(left, top, size) {
  const dots = 36, step = size / (dots - 2), canvas = new OffscreenCanvas(dots, dots), town = new OffscreenCanvas(dots, dots), image = new ImageData(dots, dots), blue = new ImageData(dots, dots);
  const { paved, lawns } = place.look.street, yard = yards();
  for (let y = 0; y < dots; y++) for (let x = 0; x < dots; x++) {
    const px = left + (x - 0.5) * step, pz = top + (y - 0.5) * step, height = Math.max(place.average(px, pz), ...[[110, 0], [-110, 0], [0, 110], [0, -110]].map(([dx, dz]) => place.average(px + dx, pz + dz) * 0.85)), dense = Math.min(1, Math.max(0, (height - lawns) / 3.5));
    image.data.set([...paved.map((value, i) => yard[i] + (value - yard[i]) * dense), Math.min(1, height / 4) * 255], (y * dots + x) * 4);
    blue.data.set([0, 0, dense * 90, 255], (y * dots + x) * 4);
  }
  canvas.getContext("2d").putImageData(image, 0, 0);
  town.getContext("2d").putImageData(blue, 0, 0);
  return { canvas, town, margin: 1 / (dots - 2) };
}

/** What lies between low houses: lawns, or bare earth in dry and hot places. */
const yards = () => { const { lat, lon, look } = place, away = Math.abs(lat); return look.street.yard ?? (away > 36 || lon < -70 || (lon > 95 && away < 24) ? [86, 97, 62] : [146, 130, 105]); };

/** 0 green, 1 desert, 2 snow */
const climate = () => {
  const { lat, lon } = place, desert = Math.abs(lat) > 12 && Math.abs(lat) < 34 && ((lon > -18 && lon < 75) || (lon > 112 && lon < 150 && lat < 0) || (lon > -118 && lon < -102)) || (lat > 33 && lat < 38.5 && lon > -118.5 && lon < -107);
  return desert ? 1 : Math.abs(lat) > 70 ? 2 : 0;
};
const baseColor = () => ["#6e754e", "#c6b089", "#e4e9ec"][climate()]; // open land without any mapped cover

/** The map data of a tile, as two promises. Kept, because its neighbours may need it too. */
function load({ loaded }, x, y) {
  const key = `${x}/${y}`, keep = (name, fetched) => { const entry = loaded.get(key) ?? {}; loaded.set(key, entry); return (entry[name] ??= optional(fetched(), null).then((data) => { if (!data) delete entry[name]; return data; })); };
  if (loaded.size > 24) loaded.delete(loaded.keys().next().value);
  return { osm: () => keep("osm", () => osmTile(NEAR, wrap(x, NEAR), y)), overture: () => keep("overture", () => overtureTile(NEAR, wrap(x, NEAR), y)) };
}

/** Sports grounds in and around a tile. Those that its edge cuts are completed from the tile next to it. */
async function sport(mine, x, y, left, top) {
  const { size, lat, lon, country, stadiums } = mine, read = async (column, row, all) => { const data = load(mine, column, row), [osm, overture] = await Promise.all([data.osm(), all ? data.overture() : null]); return readSport({ osm: osm ?? {}, overture }, readPolygons, size, left + (column - x) * size, top + (row - y) * size, stadiums); };
  const own = await read(x, y, true), needed = new Map(), near = ({ ring: [[px, pz]] }) => [...own.stands.map(({ ring: [[sx, sz]] }) => [sx, sz]), ...stadiums.map((spot) => [spot.x, spot.z])].some(([sx, sz]) => Math.hypot(sx - px, sz - pz) < 350);
  for (const shape of [...own.stands, ...own.pitches, ...own.shells.filter(near)]) if (shape.kind !== "pitch" || shape.area > 700) for (const [axis, at] of shape.edges) {
    const key = axis ? `${x}/${y + (at > top + 1 ? 1 : -1)}` : `${x + (at > left + 1 ? 1 : -1)}/${y}`;
    needed.set(key, needed.get(key) || shape.kind === "stand" || shape.kind === "shell" || near(shape));
  }
  const parts = await Promise.all([own, ...[...needed].map(([key, all]) => read(...key.split("/").map(Number), all))]);
  return { ...sportsGrounds(parts, stadiums, { country: lon > -170 && lon < -52 && lat > 24 ? "us" : country, sandy: country === "korea" || country === "japan" }), schools: own.schools };
}

async function tile({ id, x, y }) {
  const mine = place;
  if (mine?.id !== id) return;
  const { size, metres, u, v, look } = mine, left = (x / 2 ** NEAR - u) * metres, top = (y / 2 ** NEAR - v) * metres;
  const data = load(mine, x, y), seeing = x === Math.floor(mine.u * 2 ** NEAR) && y === Math.floor(mine.v * 2 ** NEAR) ? mine.first : see(mine, x, y), [osmLayers, overture, deckOf] = await Promise.all([data.osm(), data.overture(), mine.decks]);
  if (place !== mine) return;
  postMessage({ type: "fetched", id, x, y });
  if (!osmLayers && !overture) throw new Error("No map service answered");
  const osm = osmLayers ?? {}, { fields, venues, schools } = await sport(mine, x, y, left, top);
  if (place !== mine) return;

  const known = [...readPolygons(osm.building, size)], complete = overture?.building?.length > 0;
  const knownHeight = heightLookup(known), footprints = new Path2D(), buildings = [];
  const sources = complete ? [...readPolygons(overture.building, size), ...readPolygons(overture.building_part, size)] : known;
  const parts = complete ? [...readPolygons(overture.building_part, size)].map(({ rings: [ring], properties: { building_id: of, min_height: from = 0 } }) => {
    let area = 0, x = 0, z = 0;
    ring.forEach(([px, pz], i) => { const [qx, qz] = ring[(i + 1) % ring.length]; area += px * qz - qx * pz; x += px / ring.length; z += pz / ring.length; });
    return { x, z, of, from, area: Math.abs(area) / 2 };
  }) : [];
  const partsWithin = ([ring], id) => parts.reduce((sum, part) => sum + (part.of === id || inside(ring, part.x, part.z) ? part.area : 0), 0); // some buildings promise parts that are not there
  const marks = mine.marks.map((mark) => ({ ...mark, px: mark.x - left, pz: mark.z - top })), points = poi(osm, size), shrines = points.filter(({ kind, sub }) => kind === "place_of_worship" && ["buddhist", "shinto", "confucian", "taoist"].includes(sub));
  const parents = new Map(), solemn = (properties, ring) => { // churches, temples and monuments must not look like flats
    const kind = sacred(properties.class) ?? (mine.lon > -12 && mine.lon < 45 && mine.lat > 36 && !(properties.min_height > 0) && GRAND.test(properties["@name"] ?? "") && !(properties.height > 90) ? (/^(palais|palazzo|palacio|palace|hôtel de ville|rathaus|parliament)/i.test(properties["@name"]) ? "stone" : "nave") : null);
    if (kind || !properties.has_parts || ["office", "apartments", "hotel", "commercial", "retail", "civic", "government"].includes(properties.class)) return kind;
    return points.some(({ kind, sub, x: px, z: pz }) => (["monument", "castle", "place_of_worship"].includes(kind) || (sub === "attraction" && !(properties.height > 90) && !(properties.num_floors > 2))) && inside(ring, px, pz)) ? "stone" : null;
  };
  if (complete) for (const { rings, properties } of readPolygons(overture.building, size)) if (properties.has_parts) { const look = solemn(properties, rings[0]) ?? mine.solemnBy?.get(properties.id) ?? null; if (look) (mine.solemnBy ??= new Map()).set(properties.id, look); parents.set(properties.id, look); } // the next tile may not see what stands in the middle of it
  const recorded = sources.filter(({ properties }) => properties.height > 2.5 && !properties.building_id).map(({ properties }) => properties.height).sort((a, b) => a - b), usual = recorded.length > 25 ? Math.max(14, recorded[Math.floor(recorded.length * 0.8)] * 1.5) : Infinity;
  const owners = new Map(), heightsOf = new Map(); // what is known about the whole building counts for its parts
  if (complete) { for (const { rings, whole, properties } of readPolygons(overture.building, size)) if (properties.has_parts) owners.set(properties.id, { ...properties, floor: (whole ?? rings[0]).reduce((sum, [px, pz], i, ring) => sum + mine.heightAt(left + px, top + pz) / ring.length, 0) }); for (const { rings, properties } of readPolygons(overture.building_part, size)) if (properties.height > 0) { const list = heightsOf.get(properties.building_id) ?? []; list.push({ ring: rings[0], height: properties.height }); heightsOf.set(properties.building_id, list); } }
  const middle = (ring) => ring.reduce(([x, z], point) => [x + point[0] / ring.length, z + point[1] / ring.length], [0, 0]);
  const asHall = (ring, properties) => { const [x, z] = middle(ring); return hallKind(properties["@name"], properties.class ?? properties.subtype, 100, within(mine.grounds, left + x, top + z), mine.country, false); };
  const decks = [], gates = [], whole = new Set(); // halls are built as one, whatever parts the map has
  if (complete && mine.country) for (const { rings, properties } of readPolygons(overture.building, size)) {
    if (properties.has_parts && asHall(rings[0], properties)) whole.add(properties.id);
    if (isGate(properties["@name"])) gates.push(middle(rings[0]));
  }
  const frames = []; // steel towers such as the Eiffel Tower: one pyramid from the ground to the top
  if (complete) for (const { rings, properties } of readPolygons(overture.building, size)) if (properties.has_parts && properties.height > 90 && properties.roof_height > properties.height * 0.9) {
    const xs = rings[0].map((point) => point[0]), zs = rings[0].map((point) => point[1]);
    frames.push({ west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs), ring: rings[0] });
  }
  for (let { rings, cut, whole: outline, properties } of sources) {
    if (properties.is_underground || properties.hide_3d) continue;
    const [outer] = rings;
    let area = 0, cx = 0, cz = 0;
    outer.forEach(([px, pz], i) => { const [qx, qz] = outer[(i + 1) % outer.length]; area += px * qz - qx * pz; cx += px; cz += pz; });
    area = Math.abs(area) / 2; cx /= outer.length; cz /= outer.length;
    const owner = owners.get(properties.building_id), siblings = heightsOf.get(properties.building_id);
    if (owner) properties = { class: owner.class, subtype: owner.subtype, facade_material: owner.facade_material, facade_color: owner.facade_color, ...properties };
    if (siblings && !properties.height && !properties.num_floors && siblings.some(({ ring }) => inside(ring, cx, cz))) continue; // nobody knows how high this part is, and others that are known stand there: a guess would only cover them
    const column = area < 6 && properties.building_id && properties.height > 1.5 ? Math.max(0.35, Math.sqrt(area / Math.PI)) : 0;
    const frame = frames.find(({ west, east, north, south }) => cx > west && cx < east && cz > north && cz < south), isFrame = frame?.ring.length === outer.length && properties.has_parts;
    if (isFrame ? false : frame ? (properties.height ?? 50) > 20 || properties.min_height : (area < 6 && !column) || (properties.has_parts && !asHall(outer, properties) && partsWithin(rings, properties.id) > area * 0.6) || (properties.building_id && whole.has(properties.building_id))) continue; // its parts are drawn instead, or it is a part of something drawn whole
    const average = mine.average(left + cx, top + cz), chance = owner ? parseInt(properties.building_id.slice(0, 6), 16) / 0x1000000 : random(Math.round(cx + left), Math.round(cz + top)), kind = properties.class ?? properties.subtype;
    const base = properties.min_height ?? properties.render_min_height ?? (properties.min_floor ? properties.min_floor * 3.3 : 0);
    let height = complete ? properties.height || knownHeight(cx, cz) || (properties.num_floors ? properties.num_floors * 3.3 + 1 : 0) : properties.render_height === 5 ? 0 : properties.render_height;
    const measured = height > 0;
    const quarter = mine.quarterAt(left + cx, top + cz), rise = (quarter ?? mine.look).rise;
    if (!measured) height = Math.min(guessHeight(average, area, chance, kind), usual, rise && area < 420 ? rise * (0.9 + 0.2 * chance) : Infinity); // one cathedral raises the average of its whole block
    if (height <= base) continue;
    if (properties.has_parts && complete && !isFrame) { const raised = parts.filter(({ of, from }) => of === properties.id && from > 4), foot = Math.min(...raised.map(({ from }) => from)); if (foot < height && raised.reduce((sum, part) => sum + part.area, 0) > area * 0.08) height = foot; } // its height is that of what stands on it, such as a dome
    const ground = within(mine.grounds, left + cx, top + cz), deck = isDeck(properties["@name"], area, outer.length, ground), hall = !deck && !properties.building_id && hallKind(properties["@name"], kind, area, ground, mine.country, shrines.some((shrine) => Math.hypot(shrine.x - cx, shrine.z - cz) < 170));
    if (venues.length && isWithinVenue(venues, left + cx, top + cz)) continue;
    const mark = marks.find(({ px, pz, clear }) => Math.hypot(cx - px, cz - pz) < clear); // a famous thing stands here: it brings its own shape
    let look = solemn(properties, outer) ?? parents.get(properties.building_id), told = properties;
    if (deck) { height = 6.5; look = "stone"; told = { facade_color: "#d9d5ca", roof_color: "#cfcbc0", roof_shape: "flat" }; decks.push(outer); }
    if (!hall && !kind && !properties["@name"] && area < 400 && gates.some(([x, z]) => Math.hypot(x - cx, z - cz) < 24)) { height = 5; look = "stone"; told = { roof_shape: "flat" }; } // what is left of the town wall beside a gate
    if (mark?.flat && area > 3000 && !base && !properties.building_id) { height = mark.flat; look = "stone"; told = { facade_color: "#c4a58c", roof_color: "#c8ad97", roof_shape: "flat" }; }
    else if (mark && height > (mark.above ?? 0)) continue;
    if (mine.famous.some((bridge) => bridge.ends.some(([px, pz]) => Math.hypot(left + cx - px, top + cz - pz) < bridge.clear) || (Math.abs(bridge.across(left + cx, top + cz)) < bridge.wide / 2 + 9 && Math.abs(bridge.along(left + cx, top + cz)) < (bridge.whole ? bridge.long + 14 : bridge.core) && (!bridge.whole || area < 160 || Math.abs(bridge.along(left + cx, top + cz)) < bridge.long * 0.8) && height > (bridge.whole ? 0 : bridge.deck - 5)))) continue; // its towers, drawn better below
    for (const ring of rings) { ring.forEach(([px, pz], i) => (i ? footprints.lineTo(px, pz) : footprints.moveTo(px, pz))); footprints.closePath(); }
    buildings.push({ quarter, id: properties.building_id ?? properties.id, floor: owner?.floor, whole: outline ?? undefined, column, tall: siblings && Math.max(...siblings.map((one) => one.height)), rings, cut, hall: hall && !mark ? hall : null, properties: told, solemn: look, family: look && properties.building_id && parseInt(properties.building_id.slice(0, 6), 16) / 0xffffff, height, base, average, area, chance, measured, frame: isFrame });
  }

  const scene = mine.scene && mine.scene.x > left - mine.scene.reach && mine.scene.z > top - mine.scene.reach && mine.scene.x < left + size + mine.scene.reach && mine.scene.z < top + size + mine.scene.reach ? { ...mine.scene, x: mine.scene.x - left, z: mine.scene.z - top } : null;
  if (scene?.clear) for (let i = buildings.length; i--;) { const [bx, bz] = middle(buildings[i].rings[0]); if (scene.clear.some(([cx, cz, near]) => Math.hypot(bx - scene.x - cx, bz - scene.z - cz) < near)) buildings.splice(i, 1); }
  if (scene) for (const building of buildings) { // offices and shops, not flats; and the famous ones in dark glass
    const [ring] = building.rings, [bx, bz] = middle(ring), hero = scene.heroes.find(({ x: hx, z: hz }) => inside(ring, hx + scene.x, hz + scene.z));
    if (hero?.blank) { building.height = hero.height; building.properties = { class: "tower", facade_color: hero.wall, roof_shape: "flat", roof_color: "#55565a" }; }
    else if (hero) building.properties = { ...building.properties, class: "office", facade_material: hero.glass ? "glass" : "concrete", facade_color: hero.wall ?? "#1d2329", roof_shape: "flat", roof_color: "#55565a" };
    else if (scene.towers && building.height > 95 && Math.hypot(bx - scene.x, bz - scene.z) < scene.reach + 200 && random(bx, bz) < 0.8) building.properties = { ...building.properties, class: "office", facade_material: "glass", facade_color: scene.towers[Math.floor(random(bz, bx) * scene.towers.length)] };
    else if (!building.properties.class && Math.hypot(bx - scene.x, bz - scene.z) < scene.reach) building.properties = { ...building.properties, class: "commercial" };
  }
  const walls = new Path2D();
  walls.addPath(footprints, new DOMMatrix().scale(4096 / size));
  const here = marks.filter(({ px, pz }) => px >= 0 && pz >= 0 && px < size && pz < size), statues = [], fountains = [];
  for (const { px, pz, wide, flat, bare } of here) if (!flat && !bare) { footprints.moveTo(px + wide, pz); footprints.arc(px, pz, wide, 0, Math.PI * 2); }
  for (const { kind, sub, name, x: px, z: pz } of points.filter(({ sub }) => sub === "artwork" || (sub === "monument")).sort((a, b) => Math.hypot(left + a.x, top + a.z) - Math.hypot(left + b.x, top + b.z))) {
    if (statues.length > 90) break;
    if (px < 1 || pz < 1 || px > size - 1 || pz > size - 1 || marks.some((mark) => Math.hypot(mark.px - px, mark.pz - pz) < Math.max(mark.clear, mark.wide) + 3) || statues.some((other) => Math.hypot(other.x - px, other.z - pz) < 5) || buildings.some(({ rings: [ring] }) => inside(ring, px, pz))) continue;
    const seed = random(px * 1.7 + left, pz + top), model = statueFor(name, kind === "art_gallery", seed);
    if (model === "fountain") fountains.push([px, pz]); else if (model) { statues.push({ x: px, z: pz, model, seed }); footprints.moveTo(px + 1.7, pz); footprints.arc(px, pz, 1.7, 0, Math.PI * 2); }
  }

  const shops = points.filter(({ kind }) => !NO_SHOP.test(kind)), prayers = points.filter(({ kind }) => kind === "place_of_worship"), rows = new Map(), ROW = 64; // which house a shop is in
  for (const building of buildings) {
    const [ring] = building.rings, xs = ring.map((point) => point[0]), zs = ring.map((point) => point[1]);
    building.edge = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    for (let i = Math.floor(building.edge[0] / ROW); i <= building.edge[2] / ROW; i++) for (let j = Math.floor(building.edge[1] / ROW); j <= building.edge[3] / ROW; j++) { const key = i * 1000 + j; rows.has(key) ? rows.get(key).push(building) : rows.set(key, [building]); }
  }
  const houseAt = (px, pz) => rows.get(Math.floor(px / ROW) * 1000 + Math.floor(pz / ROW))?.find(({ edge, rings: [ring] }) => px >= edge[0] && pz >= edge[1] && px <= edge[2] && pz <= edge[3] && inside(ring, px, pz));
  for (const { name, x: px, z: pz } of shops) { const house = houseAt(px, pz) ?? [[4, 0], [-4, 0], [0, 4], [0, -4]].map(([dx, dz]) => houseAt(px + dx, pz + dz)).find(Boolean); if (house) (house.shops ??= []).push(name ?? ""); }
  for (const { sub, x: px, z: pz } of prayers) { const house = houseAt(px, pz); if (house && !house.properties.building_id && !house.solemn?.startsWith("stone") && !house.hall) house.prayer = sub === "muslim" ? "mosque" : sub === "christian" ? "church" : null; }
  for (const one of buildings) { // something narrow that stands alone is a kiosk, an air shaft or the way down to the subway, not a slice of the towers around it
    const { edge: [west, north, east, south], rings: [ring], area } = one; if (one.measured || one.base || one.properties.building_id || one.height < 6 || area > 200 || west < 5 || north < 5 || east > size - 5 || south > size - 5) continue;
    const long = Math.max(...ring.map(([ax, az]) => Math.max(...ring.map(([bx, bz]) => Math.hypot(bx - ax, bz - az))))), narrow = area / long; if (narrow < 6 && !buildings.some((other) => other !== one && other.edge[0] < east + 4 && other.edge[2] > west - 4 && other.edge[1] < south + 4 && other.edge[3] > north - 4)) one.height = Math.max(3.4, narrow * 1.1);
  }
  for (const building of buildings) { const { class: kind, has_parts } = building.properties; if (!building.hall && !building.base && !has_parts && !building.properties.building_id) building.prayer ??= kind === "mosque" ? "mosque" : ["church", "cathedral", "chapel"].includes(kind) ? "church" : null; if (building.prayer && building.height > 60) building.prayer = null; }

  const estates = look.estates || [FACE.slab, FACE.panel].includes(look.faces.tower) ? estatesOf(buildings) : [];
  const photo = await seeing; if (place !== mine) return;
  if (photo) for (const building of buildings) building.seen = roofSeen(photo, building);
  const ground = readGround(osm, size / 4096), unitPath = new Path2D();
  for (const road of ground.roads) if (road.kind === "minor" || road.kind === "service") { road.color = look.street.alley ?? road.color; road.plain = !look.street.walks; }
  if (!photo && look.street.open) { // grass, except close to a building
    const open = new Path2D(), cell = 40, all = new Path2D(); all.addPath(footprints, new DOMMatrix().scale(1 / ground.unit));
    for (let pz = 0; pz <= size; pz += cell) for (let px = 0; px <= size; px += cell) if (mine.average(left + px, top + pz) > 2.2) { open.moveTo((px + 32) / ground.unit, pz / ground.unit); open.arc(px / ground.unit, pz / ground.unit, 32 / ground.unit, 0, 7); }
    for (const area of ground.areas) if (["school", "university", "college", "hospital", "commercial", "retail", "industrial", "playground", "stadium", "railway", "garages"].includes(area.kind)) area.bare = true;
    ground.areas.unshift({ path: open, kind: "open", color: look.street.open }, { path: all, kind: "yard", around: 12, color: `rgb(${look.street.paved})`, bare: true });
  }
  if (!photo && look.estates) for (const [kind, reach] of [["estate", 0], ["pavement", 1.7]]) for (const modern of [false, true]) { // old ones leave their cars between the houses, new ones below the ground
    const path = new Path2D();
    for (const { rings: [ring], estate } of estates) if (estate.high > 58 === modern) { ring.forEach(([px, pz], i) => path[i ? "lineTo" : "moveTo"](px / ground.unit, pz / ground.unit)); path.closePath(); }
    ground.areas.push({ path, kind, around: reach || (modern ? 19 : 8) });
  }
  ground.centre = look.street.centre;
  unitPath.addPath(footprints, new DOMMatrix().scale(1 / ground.unit));
  ground.footprints = unitPath;
  ground.walls = walls;
  const here2 = (ring) => ring.map(([px, pz]) => [px - left, pz - top]);
  ground.fields = fields.filter(({ x: px, z: pz, l }) => px > left - l && pz > top - l && px < left + size + l && pz < top + size + l).sort((a, b) => b.area - a.area).map((field) => ({ ...field, x: field.x - left, z: field.z - top, rings: field.rings.map(here2), holes: field.holes.map(here2), seed: random(field.x, field.z) }));
  ground.venues = new Path2D();
  for (const { rings } of venues) for (const ring of rings) { here2(ring).forEach(([px, pz], i) => ground.venues[i ? "lineTo" : "moveTo"](px / ground.unit, pz / ground.unit)); ground.venues.closePath(); }
  if (scene) { ground.scene = scene; ground.paving = new Path2D(); (scene.square ?? scene.kerb).forEach(([px, pz], i) => ground.paving[i ? "lineTo" : "moveTo"]((px + scene.x) / ground.unit, (pz + scene.z) / ground.unit)); ground.paving.closePath(); }
  const nearLine = (line, px, pz) => line.some(([ax, az], i) => { if (!i) return false; const [bx, bz] = line[i - 1], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - dx * t, pz - az - dz * t) < nearLine.reach; });
  const onAsphalt = scene && (scene.streets ? (px, pz) => scene.streets.some(([line, wide]) => { nearLine.reach = wide / 2; return nearLine(line, px - scene.x, pz - scene.z); }) : (px, pz) => inside(scene.kerb, px - scene.x, pz - scene.z));
  const entry = { x: left, z: top, size, ground };
  mine.tiles.set(`${x}/${y}`, entry);
  if (look.street.infill) {
    const pixels = 1024, scale = pixels / size, context = new OffscreenCanvas(pixels, pixels).getContext("2d", { willReadFrequently: true }), closed = schools.map(({ ring }) => here2(ring)), quiet = [...shrines, ...buildings.filter(({ hall }) => hall).map(({ edge }) => ({ x: (edge[0] + edge[2]) / 2, z: (edge[1] + edge[3]) / 2 }))];
    paintMask(context, [entry], { left, top, scale }, true, null, true);
    const mask = context.getImageData(0, 0, pixels, pixels).data, taken = new Uint8Array(pixels * pixels).map((_, i) => (mask[i * 4] > 40 || mask[i * 4 + 1] > 30 || mask[i * 4 + 2] > 60 ? 1 : 0)), added = new Path2D(), { share, most, ...sizes } = look.street.infill;
    const towers = new Set(); for (const { height, edge } of buildings) if (height > 28) for (let i = Math.floor(edge[0] / 40) - 1; i <= edge[2] / 40 + 1; i++) for (let j = Math.floor(edge[1] / 40) - 1; j <= edge[3] / 40 + 1; j++) towers.add(i * 1000 + j); // blocks of flats stand in gardens
    const homes = new Map(), large = []; for (const { height, area, edge } of buildings) { if (height < 14 && area < 300) { const key = Math.floor(edge[0] / 50) * 1000 + Math.floor(edge[1] / 50); homes.set(key, (homes.get(key) ?? 0) + 1); } else if (height > 24 || area > 1600) large.push(edge); }
    const amongHomes = (px, pz) => { let count = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) count += homes.get((Math.floor(px / 50) + i) * 1000 + Math.floor(pz / 50) + j) ?? 0; return count >= look.street.infill.among && !large.some((edge) => px > edge[0] - 22 && px < edge[2] + 22 && pz > edge[1] - 22 && pz < edge[3] + 22); };
    const wanted = (px, pz, room) => (room > most || (photo && photo.leafNear(px, pz)[0] > 0.3) || (look.street.infill.seen && !photo?.busy(px, pz)) || (look.street.infill.among && !amongHomes(px, pz)) || (look.estates && estates.some(({ edge }) => px > edge[0] - 26 && px < edge[2] + 26 && pz > edge[1] - 26 && pz < edge[3] + 26)) || (room > 6 && towers.has(Math.floor(px / 40) * 1000 + Math.floor(pz / 40))) || mine.average(left + px, top + pz) < 3.2 || (scene && Math.hypot(px - scene.x, pz - scene.z) < 160) || within(mine.grounds, left + px, top + pz) || marks.some((mark) => Math.hypot(mark.px - px, mark.pz - pz) < mark.wide + 40) || closed.some((ring) => inside(ring, px, pz)) || quiet.some((spot) => Math.hypot(spot.x - px, spot.z - pz) < 65) ? 0 : share);
    for (const { x: px, z: pz, area, ring } of missingHouses(size, clearance(taken, pixels, size / pixels), wanted, sizes)) {
      const average = mine.average(left + px, top + pz), chance = random(px + left, pz + top);
      const quarter = mine.quarterAt(left + px, top + pz); buildings.push({ quarter, rings: [ring], cut: false, properties: {}, height: Math.min(look.street.infill.high ?? 12, guessHeight(average, area, chance), (quarter ?? look).rise ?? Infinity), base: 0, average, area, chance, measured: false });
      ring.forEach(([ax, az], i) => (i ? added.lineTo(ax, az) : added.moveTo(ax, az))); added.closePath();
    }
    footprints.addPath(added); ground.footprints.addPath(added, new DOMMatrix().scale(1 / ground.unit)); ground.walls.addPath(added, new DOMMatrix().scale(1 / ground.unit));
  }

  if (photo) {
    ground.seen = groundSeen(photo, footprints, size, look.street.soil);
    const mean = (spots) => spots.map(([px, pz]) => photo.at(px, pz)).reduce((sum, color) => sum.map((value, k) => value + color[k] / spots.length), [0, 0, 0]);
    for (const field of ground.fields) { // the grass that really grows there
      const { x: px, z: pz, l, w, turn } = field, c = Math.cos(turn), s = Math.sin(turn), color = mean([[0, 0], [0.25, 0.2], [-0.25, 0.2], [0.25, -0.2], [-0.25, -0.2], [0.1, 0], [-0.1, 0]].map(([a, b]) => [px + a * l * c - b * w * s, pz + a * l * s + b * w * c]));
      if (px > 0 && pz > 0 && px < size && pz < size && leafy(...color)[0] > 0.1) field.tones = [1.05, 0.95].map((light) => `rgb(${paintOf(color, GAIN * light)})`);
    }
    for (const road of ground.roads) if (road.lines && road.kind !== "raceway") { // asphalt is black in one town and nearly white in the next
      const spots = road.lines.flatMap((line) => line.filter((_, i) => i % 2 === 0).map(({ x: px, y: pz }) => [px * ground.unit, pz * ground.unit])).filter(([px, pz]) => px > 0 && pz > 0 && px < size && pz < size).slice(0, 24); if (spots.length < 2) continue;
      const tones = spots.map(([px, pz]) => photo.at(px, pz)).filter((color) => leafy(...color)[0] < 0.25).sort((a, b) => a[1] - b[1]); if (!tones.length) continue;
      const seen = paintOf(tones[Math.floor(tones.length / 2)], GAIN), own = [1, 3, 5].map((i) => parseInt(road.color.slice(i, i + 2), 16)); road.color = `rgb(${own.map((value, k) => (value + (Math.min(160, seen[k]) - value) * 0.55) * 0.82)})`;
    }
  }
  const { lat, lon } = mine, box = (w, s, e, n) => lon > w && lon < e && lat > s && lat < n;
  const delayAt = (px, pz) => Math.min(2.4, Math.hypot(left + px, top + pz) / 900);
  for (const { hall, rings: [ring] } of buildings) if (hall) hall.onDeck = decks.some((deck) => inside(deck, ...middle(ring))) ? 6.5 : 0;
  const solid = palaceWalls(mine, left, top, size), lamps = raiseRoads(solid, ground, deckOf, mine, left, top, size);
  for (const field of ground.fields) if (field.x > 0 && field.z > 0 && field.x < size && field.z < size) furnish(solid, field, (px, pz) => mine.heightAt(left + px, top + pz));
  const gap = Math.hypot(Math.max(0, left, -left - size), Math.max(0, top, -top - size)), detail = Math.max(0.22, 1 - gap / 900); // metres from the chosen point to this tile
  const isBuilt = plan(footprints, size), isStreet = streetsOf(ground);
  const { mesh, blocks } = buildMesh(buildings, size, {
    groundAt: (px, pz) => mine.heightAt(left + px, top + pz), delayAt, walls: solid, country: mine.country, facing: (px, pz) => { const ground = within(mine.grounds, left + px, top + pz); return [ground ? Math.sign((ground.west + ground.east) / 2 - left - px) * 0.3 : 0, 1]; }, look, isBuilt, isStreet, detail, south: lat < 0 ? -1 : 1, extras: look.street.poles && gap < 700 ? (cellAt) => wires(cellAt, ground, size, look.street.poles, (px, pz) => mine.heightAt(left + px, top + pz), delayAt, (px, pz) => !isBuilt(px, pz)) : null,
  });
  for (const { area, style, court } of mine.grounds) if (court) { const path = new Path2D(); area.forEach(([x, z], i) => path[i ? "lineTo" : "moveTo"]((x - left) / ground.unit, (z - top) / ground.unit)); path.closePath(); ground.areas.unshift({ path, kind: style === "china" ? "pavement" : "court" }); }
  const { trees, parked, boats, props } = settle(entry, mine, delayAt, box, buildings, [...marks, ...statues.map(({ x: px, z: pz }) => ({ px, pz, wide: 2.5 }))], schools.map(({ ring, ...school }) => ({ ...school, ring: here2(ring) })), scene, onAsphalt, photo);
  const heightHere = (px, pz) => mine.heightAt(left + px, top + pz);
  if (scene) for (const [px, pz, turn] of scene.poles) { const qx = px + scene.x, qz = pz + scene.z; if (qx > 0 && qz > 0 && qx < size && qz < size) props.push(qx, heightHere(qx, qz), qz, turn, 1.15, 1, delayAt(qx, qz)); }
  for (const [px, py, pz, turn] of lamps) props.push(px, py, pz, turn, 1, 0, delayAt(px, pz));
  for (const [px, pz] of fountains) props.push(px, heightHere(px, pz) + 0.02, pz, 0, 1.6, 6, delayAt(px, pz));
  const lines = [...routes(ground.roads, ground.unit, size, heightHere, (px, pz) => mine.average(left + px, top + pz)), ...strolls(ground.pieces, heightHere)];
  ground.crossings = crossings(lines).filter(({ x: px, z: pz }) => !scene || (scene.square ? !inside(scene.square, px - scene.x, pz - scene.z) : Math.hypot(px - scene.x, pz - scene.z) > 66));
  for (const { x: px, z: pz, turn, width } of ground.crossings) if (width >= 7.5) for (const side of [-1, 1]) { const off = side * (width / 2 + 0.9), qx = px - Math.sin(turn) * off + Math.cos(turn) * 2.2 * side, qz = pz + Math.cos(turn) * off + Math.sin(turn) * 2.2 * side; props.push(qx, heightHere(qx, qz), qz, turn, 1, 1, delayAt(qx, qz)); }
  const { image, mask } = paint([entry], { left, top, size }, mine.textures.near, mine.textures.mask);
  const across = Math.ceil(size / 8), roofs = new Uint16Array(across * across); // how high the camera has to stay, per 8 m
  for (const { rings: [ring], height } of buildings) {
    const xs = ring.map((point) => point[0]), zs = ring.map((point) => point[1]);
    const raise = (i, j) => { if (i >= 0 && j >= 0 && i < across && j < across && height > roofs[j * across + i]) roofs[j * across + i] = height; }; let isSeen = false;
    for (let j = Math.max(0, Math.floor(Math.min(...zs) / 8)); j <= Math.min(across - 1, Math.max(...zs) / 8); j++) for (let i = Math.max(0, Math.floor(Math.min(...xs) / 8)); i <= Math.min(across - 1, Math.max(...xs) / 8); i++) {
      if (inside(ring, i * 8 + 4, j * 8 + 4)) { isSeen = true; raise(i, j); }
    }
    if (!isSeen) ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 4) || 1; for (let k = 0; k < steps; k++) raise(Math.floor((ax + ((bx - ax) * k) / steps) / 8), Math.floor((az + ((bz - az) * k) / steps) / 8)); }); // so narrow that it slips between the middles
  }
  for (const { rings, x: vx, z: vz, field, closed, height } of venues) for (const ring of rings) { // the camera stays above the stands as well
    const own = here2(ring), xs = own.map((point) => point[0]), zs = own.map((point) => point[1]), high = Math.max(18, height, closed ? 40 : 0);
    for (let j = Math.max(0, Math.floor(Math.min(...zs) / 8)); j <= Math.min(across - 1, Math.max(...zs) / 8); j++) for (let i = Math.max(0, Math.floor(Math.min(...xs) / 8)); i <= Math.min(across - 1, Math.max(...xs) / 8); i++) if (high > roofs[j * across + i] && inside(own, i * 8 + 4, j * 8 + 4) && (closed || Math.hypot(left + i * 8 + 4 - vx, top + j * 8 + 4 - vz) > field.w / 2)) roofs[j * across + i] = high;
  }
  const arena = !mine.chosen && venues.find(({ rings, name }) => name && rings.some((ring) => inside(ring, 0, 0)));
  if (arena) mine.chosen = arena.name;
  const local = names(osm, size, left, top);
  postMessage({
    type: "tile", id, x, y, left, top, mesh, blocks: [...blocks, ...gather(statues, size, heightHere, delayAt)], trees, parked, foliage: photo?.foliage, above: photo?.sharp ? { image: (photo.above = photo.raw.canvas.transferToImageBitmap()), tint: (photo.tint = photo.raw.tint.transferToImageBitmap()), dark: photo.raw.dark } : null, props: new Float32Array(props), boats, lines, roofs, image, mask, title: title(local),
    stats: { buildings: buildings.length, measured: buildings.filter((building) => building.measured).length, complete },
  }, [image, mask, ...(photo?.above ? [photo.above, photo.tint] : []), trees.buffer, parked.buffer, ...[mesh, ...blocks].flatMap((part) => Object.values(part).filter((value) => value.buffer).map((array) => array.buffer))]);
  if (photo?.sharp && x === Math.floor(mine.u * 2 ** NEAR) && y === Math.floor(mine.v * 2 ** NEAR) && mine.textures.near > 1024) sharpen(mine, x, y, left, top); // goes on by itself
  const near = scene ?? { x: -left, z: -top, reach: 460, boards: [], heroes: [] };
  if (scene || (look.signs && shops.length > 12 && near.x > -near.reach && near.z > -near.reach && near.x < size + near.reach && near.z < size + near.reach)) {
    const model = new Model([60, 62, 66]);
    const isOwn = !!scene && scene.x > 0 && scene.z > 0 && scene.x < size && scene.z < size, signs = hangSigns({ isOwn, buildings, scene: near, isScene: !!scene, look: look.signs, isStreet, groundAt: heightHere, delayAt, model });
    if (isOwn) { dress(model, scene, heightHere); if (scene.steps) furnishSquare(model, scene, heightHere); }
    if (signs.index.length) postMessage({ type: "signs", id, x, y, ...signs }, [signs.picture, ...["position", "normal", "uv", "info", "rise", "index"].map((name) => signs[name].buffer)]);
    if (model.index.length) { const part = model.buffers({ x: 0, y: 0, z: 0, facing: Math.PI, delay: 0, seed: 4 }); for (let i = 0; i < part.info.length; i += 3) part.info[i] = Math.max(0.01, part.position[i + 1] - heightHere(part.position[i], part.position[i + 2])); postMessage({ type: "mark", id, x, y, part }, Object.values(part).map((array) => array.buffer)); }
  }
  for (const venue of venues) if (venue.x >= left && venue.z >= top && venue.x < left + size && venue.z < top + size) {
    const model = venueModel(venue, random(venue.x, venue.z)), { field } = venue, reach = field ? field.l * 0.4 : venue.box.w * 0.4, spots = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => mine.heightAt(venue.x + a * reach, venue.z + b * reach));
    if (!model?.index.length) continue;
    const part = model.buffers({ x: venue.x - left, y: spots.reduce((sum, value) => sum + value, 0) / 5, z: venue.z - top, facing: Math.PI, delay: 0, seed: 5 });
    postMessage({ type: "mark", id, x, y, part }, Object.values(part).map((array) => array.buffer));
  }
  for (const bridge of mine.famous) if (bridge.x >= left && bridge.z >= top && bridge.x < left + size && bridge.z < top + size) {
    const model = bridgeModel(bridge);
    for (let i = 0; i < model.positions.length; i += 3) model.positions[i + 1] += model.positions[i] * bridge.tilt;
    const part = model.buffers({ x: bridge.x - left, y: bridge.base, z: bridge.z - top, facing: Math.PI + bridge.turn, delay: 0, seed: 3 });
    postMessage({ type: "mark", id, x, y, part }, Object.values(part).map((array) => array.buffer));
  }
  for (const mark of here) { // sculpting takes up to a second: the town comes first
    await new Promise((resolve) => setTimeout(resolve));
    if (place !== mine || !mine.tiles.has(`${x}/${y}`)) return;
    const { px, pz, facing, wide } = mark, spots = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => heightHere(px + dx * Math.min(wide, 20) * 0.6, pz + dz * Math.min(wide, 20) * 0.6));
    const part = landmarkModel(mark).buffers({ x: px, y: (spots[0] + Math.max(...spots)) / 2 + (mark.lift ?? 0), z: pz, facing, delay: 0, seed: 7 });
    postMessage({ type: "mark", id, x, y, part }, Object.values(part).map((array) => array.buffer));
  }
}

const GRAND = /^(op[eé]ra|teatro|theater|théâtre|palais|palazzo|palacio|palace|museum|musée|museo|biblioth|hôtel de ville|rathaus|parliament)\b/i;
const NO_SHOP = /bus|parking|entrance|gate|toilet|office|railway|waste|recycling|information|bollard|artwork|attraction|place_of_worship|park|playground|school|monument|cemetery|drinking|bench|shelter|swimming|pitch|garden|fuel|picnic|campsite|harbor|viewpoint|castle|stadium|atm|post_box|telephone|charging/;

/** Tells whether a house stands at a point, to about a metre. */
function plan(footprints, size) {
  const pixels = 2048, scale = pixels / size, context = new OffscreenCanvas(pixels, pixels).getContext("2d", { willReadFrequently: true });
  context.scale(scale, scale); context.fill(footprints);
  const { data } = context.getImageData(0, 0, pixels, pixels), taken = new Uint8Array(pixels * pixels);
  for (let i = 0; i < taken.length; i++) taken[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  return (x, z) => x >= 0 && z >= 0 && x < size && z < size && taken[Math.floor(z * scale) * pixels + Math.floor(x * scale)] === 1;
}
/** Tells whether a street or footpath runs within a few metres of a point. */
function streetsOf({ roads, unit }) {
  const step = 3, streets = new Set();
  for (const { points: all, area, kind } of roads) if (!area && kind !== "service" && kind !== "rail" && kind !== "transit" && kind !== "motorway") for (const line of all) for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1].x * unit, az = line[i - 1].y * unit, bx = line[i].x * unit, bz = line[i].y * unit, count = Math.ceil(Math.hypot(bx - ax, bz - az) / 2) || 1;
    for (let k = 0; k <= count; k++) streets.add(Math.floor((ax + ((bx - ax) * k) / count) / step) * 10000 + Math.floor((az + ((bz - az) * k) / count) / step));
  }
  return (px, pz) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (streets.has((Math.floor(px / step) + i) * 10000 + Math.floor(pz / step) + j)) return true; return false; };
}

/** Builds the decks of all bridges in a tile and leaves their heights with the roads, for the traffic. Returns where lamps stand: [x, y, z, turn]. */
function raiseRoads(model, { roads, unit }, deckOf, { famous, heightAt }, left, top, size) {
  const taken = new Set(), lamps = [], CELL = 7, groundAt = (x, z) => heightAt(left + x, top + z);
  for (const road of roads) if (!road.level && road.rank > 1) for (const points of road.points) for (let i = 1; i < points.length; i++) { // no pier on a street
    const ax = points[i - 1].x * unit, az = points[i - 1].y * unit, dx = points[i].x * unit - ax, dz = points[i].y * unit - az, steps = Math.ceil(Math.hypot(dx, dz) / 5) || 1;
    for (let k = 0; k <= steps; k++) taken.add(`${Math.floor((ax + (dx * k) / steps) / CELL)}/${Math.floor((az + (dz * k) / steps) / CELL)}`);
  }
  for (const road of roads) {
    if (!road.level || road.area) continue;
    road.heights = road.points.map((source) => {
      const points = source.map(({ x, y }) => [x * unit, y * unit]);
      if (points.length < 2) return groundAt;
      const surface = deckOf(points.map(([x, z]) => [left + x, top + z]), road.layer), at = (x, z) => surface(left + x, top + z);
      for (const piece of clipLine(points, size)) {
        const [mx, mz] = piece[Math.floor(piece.length / 2)], ax = (piece[0][0] + piece.at(-1)[0]) / 2 + left, az = (piece[0][1] + piece.at(-1)[1]) / 2 + top;
        if (famous.some((bridge) => bridge.whole && ([[mx + left, mz + top], [ax, az]].some(([x, z]) => Math.abs(bridge.across(x, z)) < bridge.wide / 2 + 5 && Math.abs(bridge.along(x, z)) < bridge.long)))) continue;
        deck(model, piece, { kind: road.kind, twoWay: road.twoWay, wide: road.width, heightAt: at, groundAt, isFree: (x, z) => !taken.has(`${Math.floor(x / CELL)}/${Math.floor(z / CELL)}`) && !famous.some((bridge) => Math.abs(bridge.across(left + x, top + z)) < bridge.wide && Math.abs(bridge.along(left + x, top + z)) < bridge.free) });
        if (road.isRoad && road.rank > 4) for (let i = 1, rest = 14, count = 0; i < piece.length; i++) {
          const [[ax, az], [bx, bz]] = [piece[i - 1], piece[i]], length = Math.hypot(bx - ax, bz - az), turn = Math.atan2(bz - az, bx - ax);
          for (; rest < length; rest += 30) { const side = count++ % 2 ? -1 : 1, off = side * (road.width / 2 + 0.7), x = ax + ((bx - ax) * rest) / length - ((bz - az) / length) * off, z = az + ((bz - az) * rest) / length + ((bx - ax) / length) * off; if (x > 0 && z > 0 && x < size && z < size) lamps.push([x, at(x, z), z, turn - (side * Math.PI) / 2]); }
          rest -= length;
        }
      }
      return at;
    });
  }
  return lamps;
}

/** What stands at the Shibuya crossing itself: the dog that waits for its master, and the round tower at the fork of the road. */
function dress(model, { x, z, dog, drum }, groundAt) {
  if (dog) {
    const [px, pz] = [x + dog[0], z + dog[1]], bronze = new Clay([84, 74, 58], 0.12);
    bronze.limb([0, 0.55, -0.35], [0, 1.15, 0.18], 0.36, 0.29).ball([0, 0.4, -0.38], [0.36, 0.38, 0.4]).limb([0, 1.15, 0.16], [0, 1.5, 0.3], 0.24, 0.22).ball([0, 1.62, 0.34], [0.25, 0.24, 0.27]).limb([0, 1.55, 0.52], [0, 1.52, 0.74], 0.12, 0.085)
      .both((side) => bronze.limb([side * 0.17, 1.0, 0.26], [side * 0.17, 0.1, 0.36], 0.12, 0.09).ball([side * 0.17, 0.07, 0.42], [0.1, 0.08, 0.15]).ball([side * 0.27, 0.26, -0.1], [0.14, 0.26, 0.3]).limb([side * 0.14, 1.78, 0.3], [side * 0.19, 2.0, 0.27], 0.085, 0.03)).path([[0, 0.35, -0.72], [0.05, 0.75, -0.86], [0.08, 0.95, -0.66]], [0.12, 0.13, 0.08]);
    model.within({ at: [px, groundAt(px, pz), pz], turn: -0.9 }, () => model.block([0, 0, 0], [1.9, 1.5, 2.3], { color: [150, 142, 130], top: 0.94 }).block([0, 1.5, 0], [1.5, 0.12, 1.9], { color: [128, 120, 110] }).within({ at: [0, 1.6, 0] }, () => model.add(bronze, 0.05)));
  }
  if (drum) {
    const [px, pz, r, high] = [x + drum[0], z + drum[1], drum[2], drum[3]], ground = groundAt(px, pz);
    model.turned([[r + 0.5, 0], [r + 0.5, high], [r + 0.9, high + 0.2], [r + 0.9, high + 0.8], [0, high + 0.8]], { at: [px, ground, pz], sides: 40, style: METAL, paint: (_, y) => (Math.floor(y / 2.6) % 2 ? [186, 190, 194] : [170, 174, 180]) });
  }
}

/** The red steps with the ticket office below them, tables and chairs, striped steam pipes, and the ball that comes down at New Year. */
function furnishSquare(model, { x, z, steps: { low, high, rise, count }, tables, ball, stacks }, groundAt) {
  const at = ([px, pz], y = 0) => [x + px, groundAt(x + px, z + pz) + y, z + pz], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], base = groundAt(x + low[0][0], z + low[0][1]);
  const row = (t) => [mix(low[0], high[0], t), mix(low[1], high[1], t)], put = ([px, pz], y) => [x + px, base + y, z + pz], south = [low[0][0] - high[0][0], low[0][1] - high[0][1]], away = Math.hypot(...south), n = [south[0] / away, 0, south[1] / away];
  for (let i = 0; i < count; i++) {
    const [a, b] = row(i / count), [c, d] = row((i + 1) / count), y = (rise * i) / count, up = (rise * (i + 1)) / count;
    model.flat([put(a, y), put(b, y), put(b, up), put(a, up)], n, { color: [226, 22, 26] }).flat([put(a, up), put(b, up), put(d, up), put(c, up)], [0, 1, 0], { color: [196, 24, 28] });
  }
  for (const side of [0, 1]) { // glass at the sides, with a rail; below it the lit office
    const a = low[side], b = high[side], out = side ? [0.87, 0, 0.49] : [-0.87, 0, -0.49], shift = ([px, pz], by) => [px + out[0] * by, pz + out[2] * by];
    model.flat([put(shift(a, 0.05), 0), put(shift(b, 0.05), 0), put(shift(b, 0.05), rise)], out, { color: [206, 222, 226] });
    model.tube([put(a, 1.1), put(b, rise + 1.1)], 0.05, { sides: 5, color: [214, 226, 230] }); for (let i = 0; i < 9; i++) { const p = mix(a, b, i / 8); model.tube([put(p, (rise * i) / 8), put(p, (rise * i) / 8 + 1.1)], 0.035, { sides: 4, color: [214, 226, 230] }); }
  }
  model.flat([put(high[0], 0), put(high[1], 0), put(high[1], rise), put(high[0], rise)], [-n[0], 0, -n[2]], { color: [216, 226, 228] });
  for (const [from, to, many] of tables) for (let i = 0; i < many; i++) { // red chairs, and now and then a parasol
    const seed = random(from[0] + i, from[1]), [px, py, pz] = at([from[0] + (to[0] - from[0]) * ((i % 3) / 2.4) + seed * 1.6, from[1] + Math.floor(i / 3) * 3.4 + seed * 1.4]);
    model.block([px, py + 0.68, pz], [0.72, 0.05, 0.72], { color: [196, 40, 36] }).tube([[px, py, pz], [px, py + 0.7, pz]], 0.04, { sides: 5, color: [90, 92, 96] });
    for (let k = 0; k < 3; k++) { const angle = seed * 9 + k * 2.09, cx = px + Math.cos(angle) * 0.75, cz = pz + Math.sin(angle) * 0.75; model.within({ at: [cx, py, cz], turn: -angle }, () => model.block([0, 0.42, 0], [0.42, 0.05, 0.42], { color: [206, 34, 32] }).block([0.2, 0.45, 0], [0.04, 0.42, 0.42], { color: [206, 34, 32] }).block([0, 0, 0], [0.34, 0.42, 0.05], { color: [120, 30, 30] })); }
    if (seed < 0.4) model.tube([[px, py, pz], [px, py + 2.5, pz]], 0.04, { sides: 5, color: [220, 220, 216] }).turned([[1.45, 2.15], [0, 2.75]], { at: [px, py, pz], sides: 8, color: seed < 0.2 ? [204, 52, 40] : [226, 222, 212] });
  }
  for (const spot of stacks) { const [px, py, pz] = at(spot); model.turned([[0.55, 0], [0.55, 4.4], [0.42, 4.4]], { at: [px, py, pz], sides: 16, color: [232, 104, 32] }); for (const y of [1.2, 2.5, 3.8]) model.turned([[0.565, y], [0.565, y + 0.5]], { at: [px, py, pz], sides: 16, color: [240, 238, 232] }); }
  const [bx, by, bz] = at(ball, ball[2]); model.tube([[bx, by - 4, bz], [bx, by + 24, bz]], [0.5, 0.18], { sides: 8, color: [200, 204, 210] }).turned(Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * Math.PI) * 1.9, by + 19 - by - Math.cos((i / 10) * Math.PI) * 1.9]), { at: [bx, by, bz], sides: 20, paint: (angle, y) => [[255, 240, 200], [160, 210, 255], [255, 170, 210]][Math.abs(Math.floor(angle * 3.2) + Math.floor(y * 1.6)) % 3] });
}

const within6 = (promise, wait) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, wait, null))]);
/** What the satellite and, where there is one, an aerial photo show of a near tile: { n, data, sharp, at(x, z), leaf(x, z), leafNear(x, z) }, colours as reflectances. */
async function see(mine, x, y) {
  mine.camera ??= mine.photos.length ? (async () => { for (const source of mine.photos) { const from = performance.now(); if (await photograph(source, 16, Math.floor(mine.u * 2 ** 16), Math.floor(mine.v * 2 ** 16), 0)) return { ...source, quick: performance.now() - from < 450 }; } return null; })() : Promise.resolve(null);
  const { size } = mine, span = 2 ** NEAR, toLonLat = (s, t) => unproject((x + s) / span, (y + t) / span), jobs = [within6(mine.sight, 12000).then(async (sight) => sight && optional(sight.read(toLonLat, 256, (await mine.camera) || mine.textures.near <= 1024 ? 1 : 0), null))], own = x === Math.floor(mine.u * span) && y === Math.floor(mine.v * span);
  jobs.push(optional(mine.camera.then((source) => source && within6(photograph(source, NEAR, wrap(x, NEAR), y, own && source.quick && mine.textures.near > 1024 ? 3 : mine.textures.near > 1024 || own ? 2 : 1), 7000)), null));
  const [seen, photo] = await Promise.all(jobs);
  if (!seen || seen.reduce((count, value) => count + (value < 0 ? 1 : 0), 0) > seen.length * 0.5) return null;
  heal(seen, 256); // the edge of the satellite's picture
  if (photo) { calibrate(photo, seen, 256); mine.credit = (await mine.camera).credit; }
  const n = photo?.pixels ?? 256, data = photo ? heal(photo.data, n) : seen, scale = n / size;
  const at = (px, pz) => { const i = (Math.min(n - 1, Math.max(0, Math.floor(pz * scale))) * n + Math.min(n - 1, Math.max(0, Math.floor(px * scale)))) * 3; return [data[i], data[i + 1], data[i + 2]]; }, green256 = (px, pz) => { const i = (Math.min(255, Math.max(0, Math.floor((pz / size) * 256))) * 256 + Math.min(255, Math.max(0, Math.floor((px / size) * 256)))) * 3; return leafy(seen[i], seen[i + 1], seen[i + 2])[0]; }, leaf = photo ? (px, pz) => leafy(...at(px, pz), 0.02 + 0.07 * Math.min(1, green256(px, pz) * 2.5)) : (px, pz) => leafy(...at(px, pz)), step = photo ? 3 : 7;
  const leafNear = (px, pz) => [[0, 0], [step, 0], [-step, 0], [0, step], [0, -step]].map(([dx, dz]) => leaf(px + dx, pz + dz)).reduce((best, value) => (value[0] > best[0] ? value : best));
  const crowns = [0, 0, 0, 0]; for (let i = 0; i < seen.length; i += 3) if (leafy(seen[i], seen[i + 1], seen[i + 2])[1] > 0.6) { for (let k = 0; k < 3; k++) crowns[k] += seen[i + k]; crowns[3]++; }
  const foliage = crowns[3] > 60 ? crowns.slice(0, 3).map((value) => value / crowns[3]) : null; // the green of the trees here
  const busy = (px, pz) => { // houses make a restless picture, a square or a field an even one
    const c = Math.floor((px / size) * 256), r = Math.floor((pz / size) * 256); let sum = 0, square = 0, count = 0;
    for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { if (r + j < 0 || c + i < 0 || r + j > 255 || c + i > 255) continue; const k = ((r + j) * 256 + c + i) * 3, light = seen[k] * 0.3 + seen[k + 1] * 0.6 + seen[k + 2] * 0.1; sum += light; square += light * light; count++; }
    return Math.sqrt(Math.max(0, square / count - (sum / count) ** 2)) > (sum / count) * 0.1;
  };
  return { raw: photo, foliage, n, data, seen, scale, busy, at, leaf, leafNear, sharp: !!photo };
}
/** Once the town stands: a closer photo of what is right around the chosen point. */
async function sharpen(mine, x, y, left, top) {
  const source = await mine.camera, z = Math.min(source.most, 18), across = 2 ** (z - NEAR), many = Math.min(8, across), cell = mine.size / across;
  const column = Math.min(across - many, Math.max(0, Math.round(-left / cell - many / 2))), row = Math.min(across - many, Math.max(0, Math.round(-top / cell - many / 2)));
  const canvas = await optional(mosaic(source, z, wrap(x, NEAR) * across + column, y * across + row, many), null);
  if (!canvas || place !== mine) return;
  const image = canvas.transferToImageBitmap(); postMessage({ type: "nearer", id: mine.id, image, left: left + column * cell, top: top + row * cell, size: many * cell }, [image]);
}
/** The same for a tile of the wider land, as a finished picture. */
async function seeFar(mine, column, row, pixels) {
  const { fx, fy } = mine, span = 2 ** FAR, sight = await within6(mine.sight, 15000);
  const data = sight && (await optional(sight.read((s, t) => unproject((fx - 1 + column + s) / span, (fy - 1 + row + t) / span), pixels, pixels > 600 ? 1 : 2), null));
  return data && { picture: picture(data, pixels, GAIN), green: greens(data, pixels) };
}
/** Reflectance to the colour that a thing is painted in. */
const GAIN = 0.76, ROOF = 0.7;
/** Where grass and leaves are, as the green part of the mask: see `GREEN` in ground.js. */
const greens = (data, n) => { const canvas = new OffscreenCanvas(n, n), image = new ImageData(n, n); for (let i = 0, k = 0; k < data.length; i += 4, k += 3) { const [green, crown] = data[k] < 0 ? [0, 0] : leafy(data[k], data[k + 1], data[k + 2]); image.data[i + 1] = green * 110 + crown * 145; image.data[i + 3] = data[k] < 0 ? 0 : 255; } canvas.getContext("2d").putImageData(image, 0, 0); return canvas; };

/** The colour of a roof: { color (0 to 255), sure (0 to 1) }. The satellite only sees large ones well; of small ones it tells what the roofs around are like together. */
function roofSeen({ data, n, scale, sharp }, { rings: [ring], edge, area }) {
  const found = [], step = Math.max(1 / scale, Math.sqrt(area) / 9), rim = sharp ? Math.min(1.2, Math.sqrt(area) * 0.12) : 0;
  for (let z = edge[1] + step / 2; z < edge[3]; z += step) for (let x = edge[0] + step / 2; x < edge[2]; x += step) if (inside(ring, x, z) && (!rim || (inside(ring, x + rim, z) && inside(ring, x - rim, z) && inside(ring, x, z + rim) && inside(ring, x, z - rim)))) { const i = (Math.min(n - 1, Math.floor(z * scale)) * n + Math.min(n - 1, Math.floor(x * scale))) * 3; found.push([data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1, i]); }
  if (!found.length) { const i = (Math.min(n - 1, Math.max(0, Math.floor(((edge[1] + edge[3]) / 2) * scale))) * n + Math.min(n - 1, Math.max(0, Math.floor(((edge[0] + edge[2]) / 2) * scale)))) * 3; found.push([0, i]); }
  found.sort((a, b) => a[0] - b[0]);
  const lit = found.slice(Math.floor(found.length * 0.35), Math.ceil(found.length * 0.85)), sum = [0, 0, 0]; for (const [, i] of lit) for (let k = 0; k < 3; k++) sum[k] += data[i + k]; // without what lies in shade, and without what glares
  return { color: paintOf(sum.map((value) => value / lit.length), ROOF), sure: sharp ? Math.min(0.95, 0.5 + found.length * 0.03) : Math.min(0.9, 0.25 + area / 900), red: sum[0] / (sum[1] + 1e-6), sharp };
}

/** The ground between the houses, as if they had never been there; and what is green on it. */
function groundSeen({ data, n, sharp }, footprints, size, soil) {
  const m = sharp ? Math.min(n, 1024) : 512, context = new OffscreenCanvas(m, m).getContext("2d", { willReadFrequently: true }), copy = new Float32Array(m * m * 3);
  context.scale(m / size, m / size); context.fillStyle = context.strokeStyle = "#fff"; context.lineWidth = sharp ? 5 : 7; context.fill(footprints); context.stroke(footprints);
  const taken = context.getImageData(0, 0, m, m).data;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const to = (j * m + i) * 3; if (taken[to / 3 * 4 + 3] > 90) { copy[to] = -1; continue; }
    if (m === n) { copy[to] = data[to]; copy[to + 1] = data[to + 1]; copy[to + 2] = data[to + 2]; continue; }
    const x = Math.min(n - 1.001, Math.max(0, ((i + 0.5) * n) / m - 0.5)), y = Math.min(n - 1.001, Math.max(0, ((j + 0.5) * n) / m - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0, a = (y0 * n + x0) * 3, b = a + n * 3;
    for (let k = 0; k < 3; k++) copy[to + k] = (data[a + k] * (1 - tx) + data[a + 3 + k] * tx) * (1 - ty) + (data[b + k] * (1 - tx) + data[b + 3 + k] * tx) * ty;
  }
  if (sharp) { // shadows are made by our own sun
    const small = 64, cell = m / small, mean = new Float32Array(small * small), many = new Float32Array(small * small), light = (p) => copy[p] * 0.3 + copy[p + 1] * 0.6 + copy[p + 2] * 0.1;
    for (let j = 0; j < m; j += 2) for (let i = 0; i < m; i += 2) { const p = (j * m + i) * 3; if (copy[p] >= 0) { const q = Math.floor(j / cell) * small + Math.floor(i / cell); mean[q] += light(p); many[q]++; } }
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const p = (j * m + i) * 3; if (copy[p] < 0) continue; const q = Math.floor(j / cell) * small + Math.floor(i / cell), usual = mean[q] / (many[q] || 1), own = light(p), [green] = leafy(copy[p], copy[p + 1], copy[p + 2]); if (own < usual * 0.7 && green < 0.4) { const lift = Math.min(3, (usual * 0.7 + own * 0.25) / (own + 1e-4)); for (let k = 0; k < 3; k++) copy[p + k] *= lift; } }
  }
  if (soil && !sharp) for (let p = 0; p < copy.length; p += 3) { const share = 0.8 * Math.min(1, Math.max(0, (copy[p] * 0.3 + copy[p + 1] * 0.6 + copy[p + 2] * 0.1 - 0.13) / 0.14)); if (copy[p] >= 0) for (let k = 0; k < 3; k++) copy[p + k] += (soil[k] - copy[p + k]) * share; } // white houses are smaller than a dot of the satellite, and make the ground around them look white
  heal(copy, m);
  return { picture: picture(copy, m, GAIN), green: greens(copy, m), sharp };
}

/** Blocks of flats that stand together were built together: every one gets `estate`: { seed, high (metres, of the highest) }. Gives those blocks. */
function estatesOf(buildings) {
  const blocks = buildings.filter(({ height, area, base, hall, solemn, properties: { class: kind, building_id: part } }) => height > (kind === "apartments" ? 11 : 28) && area > 150 && area < 4200 && !base && !hall && !solemn && !part && (!kind || kind === "apartments" || kind === "residential")), leader = blocks.map((_, i) => i), first = (i) => { while (leader[i] !== i) i = leader[i] = leader[leader[i]]; return i; };
  blocks.forEach(({ edge: a, height: high }, i) => { for (let j = i + 1; j < blocks.length; j++) { const { edge: b, height: other } = blocks[j]; if (Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3])) < 36 && Math.max(high, other) < Math.min(high, other) * 1.7) leader[first(j)] = first(i); } });
  const groups = Map.groupBy(blocks, (_, i) => first(i));
  for (const group of groups.values()) if (group.length > 2) { const estate = { seed: random(group[0].edge[0], group[0].edge[1]), high: Math.max(...group.map(({ height }) => height)) }; for (const block of group) block.estate = estate; }
  return blocks.filter(({ estate }) => estate);
}

/** The walls of palaces that cross this tile, cut at its edges. */
function palaceWalls({ grounds, heightAt }, left, top, size) {
  const model = new Model([190, 182, 168]), here = ([x, z]) => x >= left && z >= top && x < left + size && z < top + size;
  for (const { walls, style, fort } of grounds) for (const { points, height } of walls) for (let i = 1; i < points.length; i++) {
    if (here([(points[i - 1][0] + points[i][0]) / 2, (points[i - 1][1] + points[i][1]) / 2])) wall(model, [points[i - 1], points[i]].map(([x, z]) => [x - left, z - top]), height, style, (x, z) => heightAt(left + x, top + z), fort);
  }
  return model;
}

/** Points of interest: what they are called and where they are. */
function poi({ poi: layer }, size) {
  return Array.from({ length: layer?.length ?? 0 }, (_, i) => {
    const feature = layer.feature(i), { class: kind, subclass: sub, name } = feature.properties, [[point]] = feature.loadGeometry();
    return { kind, sub, name, x: (point.x / feature.extent) * size, z: (point.y / feature.extent) * size };
  });
}

/** Joins the common statues of a tile into a few meshes, by block, so that far ones need not be drawn. */
function gather(statues, size, groundAt, delayAt) {
  const BLOCKS = 5, cells = Map.groupBy(statues, ({ x, z }) => Math.floor((z / size) * BLOCKS) * BLOCKS + Math.floor((x / size) * BLOCKS));
  return [...cells].map(([cell, list]) => {
    const parts = list.map(({ x, z, model, seed }) => commonModel(model).buffers({ x, y: groundAt(x, z), z, facing: 2 + seed * 2.4, size: 0.85 + ((seed * 13) % 1) * 0.4, delay: delayAt(x, z) + 0.4, seed: seed * 50 }));
    const joined = Object.fromEntries(["position", "normal", "uv", "look", "info"].map((name) => { const all = new parts[0][name].constructor(parts.reduce((sum, part) => sum + part[name].length, 0)); let at = 0; for (const part of parts) { all.set(part[name], at); at += part[name].length; } return [name, all]; }));
    const index = new Uint32Array(parts.reduce((sum, part) => sum + part.index.length, 0)); let at = 0, first = 0;
    for (const part of parts) { index.set(part.index.map((value) => value + first), at); at += part.index.length; first += part.position.length / 3; }
    return { ...joined, index, x: (cell % BLOCKS + 0.5) * (size / BLOCKS), z: (Math.floor(cell / BLOCKS) + 0.5) * (size / BLOCKS), until: 420 };
  });
}

/**
 * Fills the open land: trees (rarely on open maps, so invented: dense in woods, loose in parks, in rows along streets), pieces between the buildings, parked cars, bushes, rocks, boats.
 * Every plant or rock is 7 numbers: x, y, z, size, seed, delay, kind (0 tree, 1 bush, 2 rock).
 */
function settle(entry, { size, average, heightAt, textures, look: { street } }, delayAt, box, buildings, marks, schools, scene, onAsphalt, photo) {
  const pixels = 1024, scale = pixels / size, canvas = new OffscreenCanvas(pixels, pixels), context = canvas.getContext("2d", { willReadFrequently: true });
  paintMask(context, [entry], { left: entry.x, top: entry.z, scale }, true, null, true);
  const mask = context.getImageData(0, 0, pixels, pixels).data, trees = [], limit = Math.hypot(entry.x + size / 2, entry.z + size / 2) < size ? textures.trees : textures.trees * 0.36;
  const at = (x, z, channel) => mask[(Math.min(pixels - 1, Math.max(0, Math.floor(z * scale))) * pixels + Math.min(pixels - 1, Math.max(0, Math.floor(x * scale)))) * 4 + channel];
  const isBusy = (x, z) => scene && Math.hypot(x - scene.x, z - scene.z) < scene.reach; // no lawns, car parks or rows of trees among shops
  const plant = (x, z, big, kind = 0, wanted = false) => {
    if (!wanted && isBusy(x, z) && at(x, z, 1) < 200) return;
    if (photo && !wanted && kind !== 2 && at(x, z, 1) < 90) { const [green] = photo.leafNear(x, z); if (green < 0.12 + random(x * 1.3, z) * 0.45) return; } // a tree only where something green was seen
    if (at(x, z, 1) < 60 && within(place.grounds, entry.x + x, entry.z + z)?.court) return; // the yards of a palace are bare
    if (marks.some(({ px, pz, wide, open }) => Math.hypot(x - px, z - pz) < (open ?? wide + 4))) return; // nothing grows in front of a famous thing
    const seed = random(x * 3.1, z * 1.7), scaleBy = big * (0.7 + seed * 0.6);
    trees.push(x, heightAt(entry.x + x, entry.z + z) - 0.15, z, scaleBy, seed, delayAt(x, z), kind);
  };
  const props = [], put = (kind, x, z, turn, size = 1) => { if (onAsphalt?.(x, z)) return; if (x > 0 && z > 0 && x < size && z < size) props.push(x, heightAt(entry.x + x, entry.z + z) + 0.02, z, turn, size, kind, delayAt(x, z)); };
  const cars = [], park = (x, z, turn) => isBusy(x, z) || cars.push(x, heightAt(entry.x + x, entry.z + z), z, turn, random(x, z * 1.3), delayAt(x, z)), here = (x, z) => average(entry.x + x, entry.z + z);
  const taken = new Uint8Array(pixels * pixels), dry = new Uint8Array(pixels * pixels);
  for (let i = 0; i < taken.length; i++) { taken[i] = mask[i * 4] > 40 || mask[i * 4 + 1] > 40 || mask[i * 4 + 2] > 130 ? 1 : 0; dry[i] = mask[i * 4] < 200 ? 1 : 0; }
  const BLOCK = 75, blocks = new Set(); // where houses really stand, unlike the satellite estimate
  for (const { rings: [ring] } of buildings) blocks.add(Math.floor(ring[0][0] / BLOCK) * 1000 + Math.floor(ring[0][1] / BLOCK));
  const isLivedIn = (x, z) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (blocks.has((Math.floor(x / BLOCK) + i) * 1000 + Math.floor(z / BLOCK) + j)) return true; return false; };
  const lots = 512, plot = new OffscreenCanvas(lots, lots).getContext("2d", { willReadFrequently: true }); // red: the strip along big roads and their ramps; green: right beside a house
  plot.scale(lots / size, lots / size); plot.globalCompositeOperation = "lighter"; plot.lineJoin = plot.lineCap = "round";
  plot.fillStyle = plot.strokeStyle = "#0f0"; plot.lineWidth = 24; for (const { rings: [ring] } of buildings) { plot.beginPath(); ring.forEach(([px, pz], i) => (i ? plot.lineTo(px, pz) : plot.moveTo(px, pz))); plot.closePath(); plot.fill(); plot.stroke(); }
  plot.scale(entry.ground.unit, entry.ground.unit); plot.strokeStyle = "#f00"; for (const { path, kind, ramp, level, isRoad, width, area } of entry.ground.roads) if (!area && isRoad && (ramp || level || kind === "motorway" || kind === "trunk")) { plot.lineWidth = (width + 64) / entry.ground.unit; plot.stroke(path); }
  const plots = plot.getImageData(0, 0, lots, lots).data, lot = (x, z, channel) => x >= 0 && z >= 0 && x < size && z < size && plots[(Math.floor((z / size) * lots) * lots + Math.floor((x / size) * lots)) * 4 + channel] > 100;
  const verge = (x, z) => lot(x, z, 0), beside = (x, z, r) => [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([a, b]) => lot(x + a * r, z + b * r, 1));
  const metres = size / pixels, free = yardsOf(schools, entry, taken, pixels, metres), pieces = entry.ground.pieces = fillGaps(size, free, isLivedIn, here, (x, z) => at(x, z, 2) > 60, (x, z, r) => !verge(x, z) && beside(x, z, r), { pools: climate() < 2 && (box(-125, 24, -66, 42) || box(-10, 35, 30, 45) || box(112, -40, 155, -10) || box(34, 12, 60, 32)) }).filter(({ x, z, seed, r }) => !within(place.grounds, entry.x + x, entry.z + z) && !isBusy(x, z) && ((seed * 7.7) % 1 < street.fill || (r > 14 && here(x, z) < 8))).filter(({ x, z, kind }) => !photo || (!photo.sharp && kind !== "beds" && (kind !== "square" || at(x, z, 2) > 60) && (kind === "garden") === photo.leaf(x, z)[0] > 0.3));
  if (scene) for (const [x, z, big] of scene.trees) if (x + scene.x > 0 && z + scene.z > 0 && x + scene.x < size && z + scene.z < size) plant(x + scene.x, z + scene.z, big, 0, true);
  const placeAt = ({ x, z, turn }, along, across) => [x + Math.cos(turn) * along - Math.sin(turn) * across, z + Math.sin(turn) * along + Math.cos(turn) * across];
  for (const piece of pieces) {
    const { x, z, kind, w, d, r, seed, turn } = piece;
    if (kind === "parking") {
      for (let at = -w / 2 + 2.35; at < w / 2 - 1; at += 2.7) for (const side of d > 13 ? [-1, 1] : [-1]) if (random(at + seed * 50, side + piece.x) < 0.68) park(...placeAt(piece, at, side * (d / 2 - 2.6)), turn + (side * Math.PI) / 2);
    } else if (kind === "garden") {
      const count = Math.min(7, 1 + Math.floor((r * r) / 45));
      for (let i = 0; i < count; i++) { const angle = seed * 9 + (i / count) * 6.28; plant(...placeAt(piece, Math.cos(angle) * w * 0.36, Math.sin(angle) * d * 0.34), 0.5 + random(i, seed) * 0.4); }
      for (let i = 0; i < count * 2; i++) plant(...placeAt(piece, (random(i, seed * 3) - 0.5) * w * 0.85, (random(seed * 5, i) - 0.5) * d * 0.8), 0.8, 1);
      if (r > 7) { put(2, ...placeAt(piece, w * 0.12, d * 0.2), turn - Math.PI / 2); put(3, ...placeAt(piece, w * 0.12 + 1.5, d * 0.22), turn); }
    } else if (kind === "square") {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) plant(...placeAt(piece, a * w * 0.4, b * d * 0.38), 0.55);
      if ((seed * 10) % 1 < 0.45 && r > 6) put(6, x, z, turn, r * 0.27);
      for (let i = 0; i < 4; i++) { const angle = (i / 4) * 6.283 + 0.785, [px, pz] = placeAt(piece, Math.cos(angle) * r * 0.4, Math.sin(angle) * r * 0.4); put(2, px, pz, turn + angle + Math.PI); if (!i) put(3, px + 1.4, pz, 0); }
      if (r > 8) for (let i = 0; i < 6; i++) if (random(i, seed) < 0.75) put(5, ...placeAt(piece, (i % 3 - 1) * 3.4 + w * 0.02, (i < 3 ? -1 : 1) * d * 0.39), seed * 9 + i);
      for (const side of [-1, 1]) put(7, ...placeAt(piece, side * w * 0.47, 0), turn);
    } else if (kind === "pool") for (let i = 0; i < 2; i++) put(8, ...placeAt(piece, (i - 0.5) * w * 0.3, d * 0.36), turn - Math.PI / 2);
  }
  for (const road of entry.ground.roads) { // cars left at the kerb
    if (!road.lines || !["tertiary", "minor", "secondary"].includes(road.kind)) continue;
    const { unit } = entry.ground, offset = road.width / 2 + 0.7;
    for (const points of road.lines) for (let i = 1; i < points.length; i++) {
      const ax = points[i - 1].x * unit, az = points[i - 1].y * unit, dx = points[i].x * unit - ax, dz = points[i].y * unit - az, length = Math.hypot(dx, dz), turn = Math.atan2(dz, dx);
      for (let at = 9; at < length - 9; at += 6.2) {
        const side = random(at, ax) < 0.5 ? -1 : 1, x = ax + (dx * at) / length - (dz / length) * offset * side, z = az + (dz * at) / length + (dx / length) * offset * side;
        if (x > 2 && z > 2 && x < size - 2 && z < size - 2 && random(x, z) < Math.min(0.24, here(x, z) / 40)) park(x, z, turn);
      }
    }
  }
  for (const road of entry.ground.roads) {
    if (!road.lines || !["primary", "secondary", "tertiary", "minor"].includes(road.kind)) continue;
    const { unit } = entry.ground, offset = road.width / 2 + 1.5, gap = road.kind === "minor" ? 26 : 12;
    for (const points of road.lines) for (let i = 1, rest = gap / 2; i < points.length; i++) {
      const ax = points[i - 1].x * unit, az = points[i - 1].y * unit, dx = points[i].x * unit - ax, dz = points[i].y * unit - az, length = Math.hypot(dx, dz);
      for (; rest < length; rest += gap) {
        for (const side of [-1, 1]) {
          const x = ax + (dx * rest) / length - (dz / length) * offset * side, z = az + (dz * rest) / length + (dx / length) * offset * side, seed = random(x, z);
          if (x < 0 || z < 0 || x > size || z > size || seed > street.trees[road.kind === "minor" ? 1 : 0] || at(x, z, 0) > 90 || !average(entry.x + x, entry.z + z)) continue;
          const outX = x - (dz / length) * side * 1.2, outZ = z + (dx / length) * side * 1.2;
          if (at(outX, outZ, 2) > 200) continue;
          plant(outX, outZ, road.kind === "minor" ? 0.7 : 0.95);
        }
      }
      rest -= length;
    }
  }
  for (const road of entry.ground.roads) { // lamps, and here and there a bus stop
    if (!road.lines || road.kind === "raceway" || road.kind === "motorway") continue;
    const { unit } = entry.ground, offset = road.width / 2 + 1.1, gap = road.kind === "minor" ? 34 : 27;
    let count = 0;
    for (const points of road.lines) for (let i = 1, rest = 11; i < points.length; i++) {
      const ax = points[i - 1].x * unit, az = points[i - 1].y * unit, dx = points[i].x * unit - ax, dz = points[i].y * unit - az, length = Math.hypot(dx, dz), turn = Math.atan2(dz, dx);
      for (; rest < length; rest += gap) {
        const side = count++ % 2 ? -1 : 1, x = ax + (dx * rest) / length - (dz / length) * offset * side, z = az + (dz * rest) / length + (dx / length) * offset * side, outX = x - (dz / length) * side * 1.4, outZ = z + (dx / length) * side * 1.4;
        if (at(outX, outZ, 2) > 200 || at(x, z, 0) > 90 || !here(x, z)) continue;
        put(0, x, z, turn - (side * Math.PI) / 2);
        if (road.kind !== "minor" && random(x, z) < 0.11) put(4, x - (dz / length) * side * 1.1 + (dx / length) * 7, z + (dx / length) * side * 1.1 + (dz / length) * 7, turn - (side * Math.PI) / 2);
      }
      rest -= length;
    }
  }
  const leafy = yards()[0] < 160;
  for (let z = 8; z < size; z += 16) for (let x = 8; x < size; x += 16) { // gardens
    const px = x + (random(x + 5, z) - 0.5) * 15, pz = z + (random(z, x + 5) - 0.5) * 15, height = average(entry.x + px, entry.z + pz);
    if (height > 1.5 && height < 9 && isLivedIn(px, pz) && random(px, pz) < (leafy ? 0.34 : 0.12) * street.trees[2] && !at(px, pz, 0) && !at(px, pz, 1) && ![[-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dz]) => at(px + dx, pz + dz, 2))) plant(px, pz, 0.85);
  }
  const tracks = new Set(); for (const { kind, points, level } of entry.ground.roads) if (kind === "rail" && !level) for (const line of points) for (let i = 1; i < line.length; i++) { const { unit } = entry.ground, long = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y) * unit, count = Math.ceil(long / 3) || 1; for (let k = 0; k <= count; k++) tracks.add(Math.floor(((line[i - 1].x + ((line[i].x - line[i - 1].x) * k) / count) * unit) / 6) * 10000 + Math.floor(((line[i - 1].y + ((line[i].y - line[i - 1].y) * k) / count) * unit) / 6)); }
  const rails = (px, pz) => [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].some(([dx, dz]) => tracks.has(Math.floor((px + dx) / 6) * 10000 + Math.floor((pz + dz) / 6)));
  const onField = (px, pz) => entry.ground.fields.some(({ x, z, l, w, turn }) => { const dx = px - x, dz = pz - z, c = Math.cos(turn), s = Math.sin(turn); return Math.abs(dx * c + dz * s) < l / 2 + 2 && Math.abs(dz * c - dx * s) < w / 2 + 2; });
  if (!photo?.sharp && climate() === 0) for (let z = 4; z < size; z += 8) for (let x = 4; x < size; x += 8) { // what grows wild beside big roads: bushes, now and then a group of trees
    const px = x + (random(x + 3, z) - 0.5) * 8, pz = z + (random(z, x + 3) - 0.5) * 8; if (!verge(px, pz) || at(px, pz, 2) > 40 || at(px, pz, 0) > 40 || free.at(px, pz) < 2.5) continue;
    const chance = random(px * 1.3, pz * 0.9), wood = random(Math.floor(px / 34) + 0.5, Math.floor(pz / 34)) < 0.32, green = photo ? 0.25 + photo.leafNear(px, pz)[0] : 0.6;
    if (chance < (wood ? 0.55 : 0.05) * green * 1.4) plant(px, pz, 0.5 + random(pz, px) * 0.45, 0, true); else if (chance > 1 - 0.4 * green) plant(px, pz, 0.7 + random(pz, px), 1, true);
  }
  const step = Math.max(photo?.sharp ? 6.2 : 7.6, size / (photo?.sharp ? 300 : 250));
  for (let z = step / 2; z < size; z += step) for (let x = step / 2; x < size; x += step) {
    const px = x + (random(x, z) - 0.5) * step, pz = z + (random(z, x) - 0.5) * step, green = at(px, pz, 1);
    if (photo && !photo.sharp && green > 25 && green <= 200 && at(px, pz, 2) < 60 && at(px, pz, 0) < 60) { const chance = random(px * 1.1, pz), [lush, crown] = photo.leaf(px, pz); if (chance < lush * 0.16 + crown * 0.8) plant(px, pz, 0.7 + chance, 0, true); else if (chance > 0.9) plant(px, pz, 0.8, 1); continue; }
    if (photo?.sharp) { if (at(px, pz, 2) < 200 && at(px, pz, 0) < 60 && !rails(px, pz) && !onField(px, pz)) { const [lush, crown] = photo.leaf(px, pz), chance = random(px * 1.1, pz); if (chance < crown * 1.15) plant(px, pz, 0.42 + random(pz, px * 1.7) ** 1.6 * 0.95, 0, true); else if (lush > 0.3 && chance > 0.93) plant(px, pz, 0.8, 1, true); } continue; }
    if (green < 90 || at(px, pz, 2) > 60 || at(px, pz, 0) > 60) continue;
    if (green > 200) plant(px, pz, 1.25);
    else if (green > 160) { const chance = random(px, pz); if (chance < 0.4) plant(px, pz, 0.8 + chance * 0.8); else if (chance < 0.72) plant(px, pz, 0.8, 1); }
    else if (random(px, pz) < (green > 130 ? 0.2 : 0.12)) plant(px, pz, 1.05);
  }
  const kind = climate(), wild = kind === 0 ? 17 : 24; // bushes and rocks on open land, more rocks where it is steep
  for (let z = wild / 2; z < size; z += wild) for (let x = wild / 2; x < size; x += wild) {
    const px = x + (random(x + 9, z) - 0.5) * wild, pz = z + (random(z, x + 9) - 0.5) * wild, chance = random(px * 1.9, pz);
    if (chance > 0.5 || free.at(px, pz) < 2.5 || isLivedIn(px, pz) || place.fields.isLikely(entry.x + px, entry.z + pz)) continue;
    const steep = Math.hypot(heightAt(entry.x + px + 12, entry.z + pz) - heightAt(entry.x + px - 12, entry.z + pz), heightAt(entry.x + px, entry.z + pz + 12) - heightAt(entry.x + px, entry.z + pz - 12)) / 24;
    if (chance < 0.06 + steep * 0.3) plant(px, pz, 0.6 + random(pz, px) * 1.4, 2);
    else if (kind < 2 && chance < (kind ? 0.2 : 0.42)) plant(px, pz, 0.7 + random(pz, px) * 0.9, 1);
  }
  const boats = [], open = clearance(dry, pixels, metres);
  for (let i = 0; i < 60 && boats.length < 6; i++) {
    const x = random(i, entry.x) * size, z = random(entry.z, i) * size, room = open.at(x, z);
    if (room > 22 && !boats.some((boat) => Math.hypot(boat.x - x, boat.z - z) < boat.r + 40)) boats.push({ x, z, y: heightAt(entry.x + x, entry.z + z), r: Math.min(room * 0.6, 130), seed: random(x, z) });
  }
  const thin = (list, width, most) => {
    const count = list.length / width;
    if (count <= most) return new Float32Array(list);
    const kept = new Float32Array(most * width);
    for (let i = 0; i < most; i++) { const from = Math.floor((i * count) / most) * width; for (let k = 0; k < width; k++) kept[i * width + k] = list[from + k]; }
    return kept;
  };
  return { trees: thin(trees, 7, Math.floor(limit)), parked: thin(cars, 6, Math.floor(limit / 8)), boats, props };
}

/** The map often forgets the grounds of a school: lays one out in the largest gap of its yard. Gives the free room that is left. */
function yardsOf(schools, { x, z, ground }, taken, pixels, metres) {
  let free = clearance(taken, pixels, metres), any = false;
  for (const { ring, area } of schools) {
    if (area < 4000 || ground.fields.some((field) => field.l > 30 && inside(ring, field.x, field.z))) continue;
    const xs = ring.map((point) => point[0]), zs = ring.map((point) => point[1]); let best = [0];
    for (let pz = Math.min(...zs) + 6; pz < Math.max(...zs); pz += 7) for (let px = Math.min(...xs) + 6; px < Math.max(...xs); px += 7) { const room = free.at(px, pz); if (room > best[0] && inside(ring, px, pz)) best = [room, px, pz]; }
    const [room, px, pz] = best;
    if (room < 15) continue;
    const seed = random(x + px, z + pz), asian = place.country === "korea" || place.country === "japan", l = Math.min(118, room * 1.72), w = l * 0.62;
    let turn = 0, longest = 0; // along the edge of the school
    ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], length = Math.hypot(bx - ax, bz - az); if (length > longest) { longest = length; turn = Math.atan2(bz - az, bx - ax); } });
    ground.fields.push({ x: px, z: pz, turn, l, w, area: l * w, sport: l > 46 && asian ? "track" : l > 40 ? "soccer" : "basketball", kind: "track", sand: asian && seed < 0.6, rings: [], holes: [], count: 1, seed });
    any = true;
    for (let j = Math.max(0, Math.floor((pz - l / 2) / metres)); j < Math.min(pixels, (pz + l / 2) / metres); j++) for (let i = Math.max(0, Math.floor((px - l / 2) / metres)); i < Math.min(pixels, (px + l / 2) / metres); i++) { const dx = i * metres - px, dz = j * metres - pz; if (Math.abs(dx * Math.cos(turn) + dz * Math.sin(turn)) < l / 2 + 1 && Math.abs(dz * Math.cos(turn) - dx * Math.sin(turn)) < w / 2 + 1) taken[j * pixels + i] = 1; }
  }
  if (any) free = clearance(taken, pixels, metres);
  return free;
}

function detail({ id, left, top, size }) {
  if (place?.id !== id) return;
  const { image, mask } = paint([...place.tiles.values()], { left, top, size }, place.textures.detail, place.textures.mask * 2);
  postMessage({ type: "detail", id, left, top, size, image, mask }, [image, mask]);
}

const jobs = { what, open, tile, detail, drop: ({ id, x, y }) => { if (place?.id === id) place.tiles.delete(`${x}/${y}`); } };
/** What the map knows about a point: the building there with its parts, the piece of land, a thing with a name, and what stands around. Outlines as longitude and latitude. */
async function what({ id, x, z }) {
  const mine = place, { size } = mine, column = Math.floor((mine.u + x / mine.metres) * 2 ** NEAR), row = Math.floor((mine.v + z / mine.metres) * 2 ** NEAR), left = (column / 2 ** NEAR - mine.u) * mine.metres, top = (row / 2 ** NEAR - mine.v) * mine.metres, px = x - left, pz = z - top;
  const data = load(mine, column, row), [osm, overture] = await Promise.all([data.osm(), data.overture()]), { building, building_part: part } = overture ?? {}, { landuse, landcover, park, transportation, poi: names } = osm ?? {};
  const globe = (line) => line.map(([ax, az]) => unproject(mine.u + (left + ax) / mine.metres, mine.v + (top + az) / mine.metres).map((value) => Math.round(value * 1e7) / 1e7)), width = (ring) => Math.abs(ring.reduce((sum, [ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; return sum + ax * bz - bx * az; }, 0) / 2);
  const off = (ring) => (inside(ring, px, pz) ? 0 : Math.min(...ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - px, az + dz * t - pz); })));
  const tags = (properties) => Object.fromEntries(Object.entries(properties).filter(([key, value]) => /^(@name|class|subtype|height|min_height|num_floors|facade_color|facade_material|roof_\w+)$/.test(key) && value !== null && value !== "")), tell = ({ rings, whole, properties }) => ({ id: properties.id, ring: globe(whole ?? rings[0]), tags: tags(properties) });
  const houses = [...readPolygons(building, size)].map((one) => ({ one, far: off(one.whole ?? one.rings[0]) })).sort((a, b) => a.far - b.far || width(b.one.rings[0]) - width(a.one.rings[0])), hit = houses[0]?.far < 2.5 ? houses[0].one : null; // a tap beside a house means the house
  const lands = [landuse, landcover, park].flatMap((layer) => [...readPolygons(layer, size)]).filter(({ rings, whole }) => inside(whole ?? rings[0], px, pz) && width(whole ?? rings[0]) < 70000 && width(whole ?? rings[0]) > 30).sort((a, b) => width(a.rings[0]) - width(b.rings[0]));
  const streets = []; for (let i = 0; i < (transportation?.length ?? 0); i++) { const feature = transportation.feature(i), { class: kind, subclass, brunnel } = feature.properties; if (feature.type !== 2 || brunnel === "tunnel" || kind === "transit") continue; for (const line of feature.loadGeometry()) { const points = line.map((point) => [(point.x / feature.extent) * size, (point.y / feature.extent) * size]), near = points.filter(([ax, az], k) => [points[k - 1], [ax, az], points[k + 1]].some((point) => point && Math.hypot(point[0] - px, point[1] - pz) < 130)); if (near.length > 1) streets.push({ kind: subclass ?? kind, line: globe(near) }); } }
  const named = poi({ poi: names }, size).filter(({ name, x: ax, z: az }) => name && Math.hypot(ax - px, az - pz) < 16).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0];
  postMessage({ type: "what", id, found: {
    building: hit && { ...tell(hit), parts: [...readPolygons(part, size)].filter(({ properties }) => properties.building_id === hit.properties.id).map(tell) },
    land: lands[0] && { kind: lands[0].properties.subclass ?? lands[0].properties.class, ring: globe(lands[0].whole ?? lands[0].rings[0]) }, thing: named && { name: named.name, kind: named.sub ?? named.kind },
    houses: houses.filter(({ far }) => far < 75).slice(0, 36).map(({ one }) => tell(one)), streets: streets.slice(0, 24),
  } });
}

onmessage = async ({ data }) => {
  try { await jobs[data.type](data); } catch (error) {
    console.error(error);
    postMessage({ type: "failed", id: data.id, job: data.type, x: data.x, y: data.y, message: String(error.message ?? error) });
  }
};
