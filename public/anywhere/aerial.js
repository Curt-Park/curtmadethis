// The real colours of a place, seen from above. Everywhere on Earth: the newest clear summer picture of the Sentinel-2 satellites, 10 metres to a pixel, which are measured
// reflectances. Where a country gives its aerial photos away, those too: they tell the colour of every single roof. Nothing here is shown as a picture of its own;
// it tells the painter how dark a roof is, where trees stand and what the ground between the houses looks like.
import { blob, json, part } from "./sources.js";

const R2D = Math.PI / 180;

/** A longitude and latitude in metres of a UTM zone (Krüger's series, exact to a few millimetres). */
function utm(zone, south) {
  const a = 6378137, f = 1 / 298.257223563, n = f / (2 - f), A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64), e = (2 * Math.sqrt(n)) / (1 + n), alpha = [n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16, (13 * n ** 2) / 48 - (3 * n ** 3) / 5, (61 * n ** 3) / 240], middle = (zone * 6 - 183) * R2D;
  return (lon, lat) => {
    const p = Math.sin(lat * R2D), t = Math.sinh(Math.atanh(p) - e * Math.atanh(e * p)), l = lon * R2D - middle, xi = Math.atan2(t, Math.cos(l)), eta = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t));
    let x = eta, y = xi; alpha.forEach((value, i) => { const k = 2 * (i + 1); x += value * Math.cos(k * xi) * Math.sinh(k * eta); y += value * Math.sin(k * xi) * Math.cosh(k * eta); });
    return [500000 + 0.9996 * A * x, (south ? 1e7 : 0) + 0.9996 * A * y];
  };
}

/** Reads blocks of a tiled GeoTIFF with three bytes per pixel, straight from where it lies. */
async function tiff(url) {
  let head = new DataView((await part(url, 0, 32768)).data); const levels = [];
  for (let at = head.getUint32(4, true); at && at + 200 < head.byteLength;) {
    const count = head.getUint16(at, true), tags = {};
    for (let i = 0; i < count; i++) { const p = at + 2 + i * 12, type = head.getUint16(p + 2, true), many = head.getUint32(p + 4, true); tags[head.getUint16(p, true)] = { many, value: type === 3 && many === 1 ? head.getUint16(p + 8, true) : head.getUint32(p + 8, true) }; }
    if (tags[324]) levels.push({ width: tags[256].value, height: tags[257].value, tile: tags[322].value, count: tags[324].many, offsets: tags[324].value, sizes: tags[325].value });
    at = head.getUint32(at + 2 + count * 12, true);
  }
  const blocks = new Map(), entry = (level, base, i) => (level.count === 1 ? base : head.getUint32(base + i * 4, true));
  const block = (level, column, row) => {
    const key = `${levels.indexOf(level)}/${column}/${row}`;
    if (!blocks.has(key)) blocks.set(key, (async () => {
      const i = row * Math.ceil(level.width / level.tile) + column, length = entry(level, level.sizes, i); if (!length) return null;
      const { data } = await part(url, entry(level, level.offsets, i), length), raw = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()), stride = level.tile * 3;
      for (let y = 0; y < level.tile; y++) for (let p = y * stride + 3, end = (y + 1) * stride; p < end; p++) raw[p] += raw[p - 3]; // each pixel is stored as the difference to the one before
      return raw;
    })().catch((error) => { blocks.delete(key); throw error; }));
    return blocks.get(key);
  };
  return { levels, block };
}

/** The last summer that is over, as a time range; `back`: years before that. Near the equator `part` picks a third of the last year, the time of dust from the desert last. */
function season(lat, back, part) {
  const now = new Date(), year = now.getUTCFullYear(), day = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  if (Math.abs(lat) < 20) { const start = day(now.getUTCMonth() > 9 ? year : year - 1, [4, 7, 1][part], 1); return [start, new Date(+start + 95 * 864e5)].map((time) => new Date(time - back * 365.25 * 864e5).toISOString().slice(0, 19) + "Z").join("/"); }
  let [from, to] = lat > 0 ? [day(year, 5, 20), day(year, 9, 12)] : [day(year - 1, 11, 20), day(year, 3, 12)];
  if (Math.abs(lat) >= 20 && now < to) { from = day(from.getUTCFullYear() - 1, from.getUTCMonth() + 1, 20); to = day(to.getUTCFullYear() - 1, to.getUTCMonth() + 1, 12); }
  return [from, to].map((time) => new Date(time.getTime() - back * 365.25 * 864e5).toISOString().slice(0, 19) + "Z").join("/");
}

/**
 * The satellite's picture around a point. Gives { date, read(toLonLat, pixels, coarse) }: `toLonLat(s, t)` tells where a point of the wanted square lies, s and t from 0 to 1;
 * the answer is a Float32Array of reflectances, three per pixel, below zero where nothing was seen.
 */
export async function satellite(lon, lat, coarse) {
  const cloudy = [];
  for (const [back, most, part] of Math.abs(lat) < 20 ? [[0, 15, 0], [0, 25, 1], [0, 10, 2], [1, 40, 1], [1, 40, 0]] : [[0, 12], [1, 12], [0, 70], [2, 60]]) {
    const { features = [] } = await json("https://earth-search.aws.element84.com/v1/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ collections: ["sentinel-2-l2a"], intersects: { type: "Point", coordinates: [lon, lat] }, limit: 6, datetime: season(lat, back, part), query: { "eo:cloud_cover": { lt: most }, "s2:nodata_pixel_percentage": { lt: 30 } }, sortby: [{ field: "properties.eo:cloud_cover", direction: "asc" }] }) });
    for (const feature of features.slice(0, 4)) {
      const { properties, assets } = feature, code = properties["proj:epsg"] ?? +String(properties["proj:code"]).split(":")[1], [step, , west, , , north] = assets.visual["proj:transform"], project = utm(code % 100, code > 32700), file = await tiff(assets.visual.href);
      const read = async (toLonLat, pixels, level) => {
        const grid = 12, points = new Float64Array((grid + 1) ** 2 * 2), from = file.levels[Math.min(level, file.levels.length - 1)], scale = file.levels[0].width / from.width, result = new Float32Array(pixels * pixels * 3).fill(-1);
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let j = 0; j <= grid; j++) for (let i = 0; i <= grid; i++) { const [e, n] = project(...toLonLat(i / grid, j / grid)), x = (e - west) / step / scale - 0.5, y = (north - n) / step / scale - 0.5, k = (j * (grid + 1) + i) * 2; points[k] = x; points[k + 1] = y; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const { tile } = from, across = Math.ceil(from.width / tile), down = Math.ceil(from.height / tile), held = new Map(), jobs = [];
        for (let r = Math.max(0, Math.floor(y0 / tile)); r <= Math.min(down - 1, Math.floor((y1 + 1) / tile)); r++) for (let c = Math.max(0, Math.floor(x0 / tile)); c <= Math.min(across - 1, Math.floor((x1 + 1) / tile)); c++) jobs.push(file.block(from, c, r).then((data) => held.set(r * 1000 + c, data)));
        await Promise.all(jobs);
        const spot = [0, 0, 0], pick = (x, y) => { if (x < 0 || y < 0 || x >= from.width || y >= from.height) return false; const data = held.get(Math.floor(y / tile) * 1000 + Math.floor(x / tile)); if (!data) return false; const p = ((y % tile) * tile + (x % tile)) * 3; if (!data[p] && !data[p + 1]) return false; spot[0] = data[p]; spot[1] = data[p + 1]; spot[2] = data[p + 2]; return true; };
        for (let j = 0; j < pixels; j++) for (let i = 0; i < pixels; i++) {
          const gx = ((i + 0.5) / pixels) * grid, gy = ((j + 0.5) / pixels) * grid, ci = Math.min(grid - 1, Math.floor(gx)), cj = Math.min(grid - 1, Math.floor(gy)), fx = gx - ci, fy = gy - cj, k = (cj * (grid + 1) + ci) * 2, k2 = k + (grid + 1) * 2;
          const x = (points[k] * (1 - fx) + points[k + 2] * fx) * (1 - fy) + (points[k2] * (1 - fx) + points[k2 + 2] * fx) * fy, y = (points[k + 1] * (1 - fx) + points[k + 3] * fx) * (1 - fy) + (points[k2 + 1] * (1 - fx) + points[k2 + 3] * fx) * fy, px = Math.floor(x), py = Math.floor(y), tx = x - px, ty = y - py;
          let r = 0, g = 0, b = 0, sum = 0;
          for (let n = 0; n < 4; n++) { const dx = n & 1, dy = n >> 1, weight = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty); if (weight > 0 && pick(px + dx, py + dy)) { r += spot[0] * weight; g += spot[1] * weight; b += spot[2] * weight; sum += weight; } }
          if (sum > 0.3) { const at = (j * pixels + i) * 3, unit = 0.3558 / 255 / sum; result[at] = r * unit; result[at + 1] = g * unit; result[at + 2] = b * unit; }
        }
        return result;
      };
      const reach = 0.022, look = await read((s, t) => [lon + ((s - 0.5) * 2 * reach) / Math.cos(lat * R2D), lat - (t - 0.5) * 2 * reach], 64, 1); // is it clear just here? These blocks are needed later anyway
      let lost = 0; const blues = []; for (let i = 0; i < look.length; i += 3) { if (look[i] < 0 || Math.min(look[i], look[i + 1], look[i + 2]) > 0.31) lost++; if (look[i] >= 0) blues.push(look[i + 2]); }
      const haze = blues.sort((a, b) => a - b)[Math.floor(blues.length * 0.03)] ?? 1, found = { date: properties.datetime.slice(0, 10), read, lost: lost / 4096 + Math.max(0, haze - 0.055) * 4 }; // there is always something dark, unless the air is thick
      if (found.lost < 0.06) return found;
      cloudy.push(found);
    }
    if (cloudy.length > 9 || (cloudy.length > 3 && cloudy.some(({ lost }) => lost < 0.12))) break;
  }
  cloudy.sort((a, b) => a.lost - b.lost);
  if (cloudy[0]?.lost < 0.5) return cloudy[0];
  throw new Error("The satellites have no clear picture of this place");
}

const xyz = (template) => (z, x, y) => template.replace("{z}", z).replace("{x}", x).replace("{y}", y), HALF = 20037508.342789244;
const wmts = (base, layer, set, more = "") => xyz(`${base}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&TILEMATRIXSET=${set}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg${more}`);
const wms = (base, layer) => (z, x, y) => { const s = (2 * HALF) / 2 ** z; return `${base}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:3857&LAYERS=${layer}&STYLES=&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg&BBOX=${-HALF + x * s},${HALF - (y + 1) * s},${-HALF + (x + 1) * s},${HALF - y * s}`; };

/** Aerial photos that anybody may use, without a key: [west, south, east, north] of where to try, smallest first; the first that has pictures of a place is taken. `most`: the closest zoom. */
const PHOTOS = [
  { credit: "Berlin 2024 (dl-de/zero)", box: [13.08, 52.33, 13.77, 52.68], most: 18, url: wms("https://gdi.berlin.de/services/wms/truedop_2024", "truedop_2024") },
  { credit: "Hong Kong Lands Department", box: [113.82, 22.13, 114.45, 22.57], most: 18, url: xyz("https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png") },
  { credit: "New York City Orthos 2022", box: [-74.26, 40.49, -73.7, 40.92], most: 18, url: xyz("https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2022/MapServer/tile/{z}/{y}/{x}") },
  { credit: "Luxembourg ACT (CC0)", box: [5.73, 49.44, 6.54, 50.19], most: 18, url: xyz("https://wmts1.geoportail.lu/opendata/wmts/ortho_latest/GLOBAL_WEBMERCATOR_4_V3/{z}/{x}/{y}.jpeg") },
  { credit: "Digitaal Vlaanderen", box: [2.53, 50.67, 5.93, 51.51], most: 18, url: wms("https://geo.api.vlaanderen.be/OMWRGBMRVL/wms", "Ortho") },
  { credit: "Beeldmateriaal / PDOK (CC BY)", box: [3.3, 50.74, 7.23, 53.6], most: 18, url: xyz("https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg") },
  { credit: "swisstopo", box: [5.95, 45.8, 10.5, 47.82], most: 18, url: xyz("https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg") },
  { credit: "basemap.at (CC BY)", box: [9.5, 46.37, 17.17, 49.03], most: 18, url: xyz("https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg") },
  { credit: "Bayerische Vermessungsverwaltung (CC BY)", box: [8.97, 47.27, 13.85, 50.57], most: 18, url: xyz("https://wmtsod1.bayernwolke.de/wmts/by_dop/smerc/{z}/{x}/{y}") },
  { credit: "ČÚZK (CC BY)", box: [12.09, 48.55, 18.87, 51.06], most: 18, url: wms("https://ags.cuzk.gov.cz/arcgis1/services/ORTOFOTO/MapServer/WMSServer", "0") },
  { credit: "Estonian Land Board", box: [21.7, 57.5, 28.22, 59.72], most: 18, url: xyz("https://tiles.maaamet.ee/tm/wmts/1.0.0/foto/default/GMC/{z}/{y}/{x}.jpg") },
  { credit: "IGN France (Etalab)", box: [-5.2, 41.3, 9.6, 51.1], most: 18, url: wmts("https://data.geopf.fr/wmts", "ORTHOIMAGERY.ORTHOPHOTOS", "PM", "&STYLE=normal") },
  { credit: "PNOA © Instituto Geográfico Nacional de España (CC BY)", box: [-9.4, 35.9, 4.4, 43.85], most: 18, url: wmts("https://www.ign.es/wmts/pnoa-ma", "OI.OrthoimageCoverage", "GoogleMapsCompatible", "&STYLE=default") },
  { credit: "PNOA © Instituto Geográfico Nacional de España (CC BY)", box: [-18.3, 27.5, -13.3, 29.5], most: 18, url: wmts("https://www.ign.es/wmts/pnoa-ma", "OI.OrthoimageCoverage", "GoogleMapsCompatible", "&STYLE=default") },
  { credit: "GSI Japan", box: [122.9, 24, 145.9, 45.6], most: 18, url: xyz("https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg") },
  { credit: "Spatial Services NSW (CC BY)", box: [140.99, -37.6, 153.7, -28.1], most: 18, url: xyz("https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/tile/{z}/{y}/{x}") },
  { credit: "State of Queensland (CC BY)", box: [138, -29.2, 153.6, -10], most: 18, url: xyz("https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer/tile/{z}/{y}/{x}") },
  { credit: "USGS The National Map", box: [-125, 24.4, -66.9, 49.4], most: 16, url: xyz("https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}") },
  { credit: "USGS The National Map", box: [-160.3, 18.8, -154.7, 22.3], most: 16, url: xyz("https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}") },
];
export const photosNear = (lon, lat) => PHOTOS.filter(({ box: [w, s, e, n] }) => lon > w && lon < e && lat > s && lat < n);

const LINEAR = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
export const encode = (v) => 255 * (v <= 0.0031308 ? Math.max(0, v) * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);

/** `across` by `across` squares of a photo service in one picture, from (x, y) on. Null when too many are missing. */
export async function mosaic({ url }, z, x, y, across) {
  const context = new OffscreenCanvas(across * 256, across * 256).getContext("2d", { willReadFrequently: across < 5 }); let missing = 0;
  await Promise.all(Array.from({ length: across * across }, async (_, i) => {
    const column = i % across, row = Math.floor(i / across);
    try { const bitmap = await createImageBitmap(await blob(url(z, x + column, y + row))); context.drawImage(bitmap, column * 256, row * 256, 256, 256); bitmap.close(); } catch { missing++; }
  }));
  return missing > across * across * 0.3 ? null : context.canvas;
}
/** The photo of one map tile (z, x, y), `deeper` zoom steps closer: { canvas, pixels, data (linear light, three per pixel, at most 1024 wide) }, or null when this service has nothing here. */
export async function photograph(source, z, x, y, deeper) {
  deeper = Math.min(deeper, source.most - z);
  const across = 2 ** deeper, canvas = await mosaic(source, z + deeper, x * across, y * across, across);
  if (!canvas) return null;
  const pixels = Math.min(1024, across * 256); let context = canvas.getContext("2d");
  if (pixels < across * 256) { context = new OffscreenCanvas(pixels, pixels).getContext("2d", { willReadFrequently: true }); context.imageSmoothingQuality = "high"; context.drawImage(canvas, 0, 0, pixels, pixels); }
  const { data: raw } = context.getImageData(0, 0, pixels, pixels), data = new Float32Array(pixels * pixels * 3); let empty = 0;
  for (let i = 0, k = 0; i < raw.length; i += 4, k += 3) {
    if (raw[i + 3] < 200 || (raw[i] > 250 && raw[i + 1] > 250 && raw[i + 2] > 250) || raw[i] + raw[i + 1] + raw[i + 2] < 4) { empty++; data[k] = -1; continue; }
    data[k] = LINEAR[raw[i]]; data[k + 1] = LINEAR[raw[i + 1]]; data[k + 2] = LINEAR[raw[i + 2]];
  }
  return empty > pixels * pixels * 0.35 ? null : { canvas, pixels, data };
}

/**
 * Cameras differ, haze differs, seasons differ: gives a photo the colours that the satellite measured in the same place, while every detail of the photo stays.
 * `seen`: the satellite's reflectances, `n` pixels wide. Both are compared as they look from far away, about 30 metres to a dot.
 */
export function calibrate(photo, seen, n) {
  const { pixels, data } = photo, dots = 80, cell = pixels / dots, wide = n / dots, dark = [0, 1, 2].map((k) => { const some = []; for (let p = k; p < data.length; p += 3 * 397) if (data[p - k] >= 0) some.push(data[p]); return some.sort((a, b) => a - b)[Math.floor(some.length * 0.01)] * 0.85 || 0; });
  const mean = (source, across, size, i, j, step, less) => { const sum = [0, 0, 0]; let many = 0; for (let b = Math.floor(j * size); b < (j + 1) * size && b < across; b += step) for (let a = Math.floor(i * size); a < (i + 1) * size && a < across; a += step) { const p = (b * across + a) * 3; if (source[p] < 0) continue; for (let k = 0; k < 3; k++) sum[k] += Math.max(0, source[p + k] - (less ? less[k] : 0)); many++; } return many ? sum.map((value) => value / many) : null; };
  const ratio = new Float32Array(dots * dots * 3).fill(1), lights = new Float32Array(dots * dots).fill(0.1);
  for (let j = 0; j < dots; j++) for (let i = 0; i < dots; i++) { const own = mean(data, pixels, cell, i, j, Math.max(1, Math.floor(cell / 7)), dark), other = mean(seen, n, wide, i, j, 1); if (own && other) { lights[j * dots + i] = other[0] * 0.3 + other[1] * 0.6 + other[2] * 0.1; const all = [0, 1, 2].map((k) => (other[k] + 0.006) / (own[k] + 0.006)), even = (all[0] + all[1] + all[2]) / 3; for (let k = 0; k < 3; k++) ratio[(j * dots + i) * 3 + k] = Math.min(5, Math.max(0.15, Math.min(even * 1.3, Math.max(even * 0.74, all[k])))); } }
  const soft = new Float32Array(ratio.length); // the two never lie exactly on top of each other
  for (let j = 0; j < dots; j++) for (let i = 0; i < dots; i++) for (let k = 0; k < 3; k++) { let sum = 0, total = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= dots || y >= dots) continue; const weight = a || b ? 0.5 : 1; sum += ratio[(y * dots + x) * 3 + k] * weight; total += weight; } soft[(j * dots + i) * 3 + k] = sum / total; }
  // the same for the shader, which does it to the full picture: on the left how much to brighten each colour, on the right the usual light. See `PHOTO` in materials.js.
  const image = new ImageData(dots * 2, dots);
  for (let j = 0; j < dots; j++) for (let i = 0; i < dots; i++) { const p = (j * dots + i) * 3, a = (j * dots * 2 + i) * 4, b = a + dots * 4; for (let k = 0; k < 3; k++) { image.data[a + k] = 255 * Math.sqrt(soft[p + k] / 5); image.data[b + k] = 255 * Math.sqrt(Math.min(1, lights[j * dots + i] * 2)); } image.data[a + 3] = image.data[b + 3] = 255; }
  photo.tint = new OffscreenCanvas(dots * 2, dots); photo.tint.getContext("2d").putImageData(image, 0, 0); photo.dark = dark;
  for (let y = 0; y < pixels; y++) for (let x = 0; x < pixels; x++) {
    const p = (y * pixels + x) * 3; if (data[p] < 0) continue;
    const u = Math.min(dots - 1.001, Math.max(0, x / cell - 0.5)), v = Math.min(dots - 1.001, Math.max(0, y / cell - 0.5)), u0 = Math.floor(u), v0 = Math.floor(v), s = u - u0, t = v - v0, a = (v0 * dots + u0) * 3, b = a + dots * 3;
    for (let k = 0; k < 3; k++) data[p + k] = Math.max(0.004, Math.max(0, data[p + k] - dark[k]) * ((soft[a + k] * (1 - s) + soft[a + 3 + k] * s) * (1 - t) + (soft[b + k] * (1 - s) + soft[b + 3 + k] * s) * t));
    const light = data[p] * 0.3 + data[p + 1] * 0.6 + data[p + 2] * 0.1, usual = lights[Math.min(dots - 1, Math.floor(y / cell)) * dots + Math.min(dots - 1, Math.floor(x / cell))], shade = Math.min(0.85, Math.max(0, 1.1 - light / (usual * 0.55 + 1e-4)));
    if (shade > 0) for (let k = 0; k < 3; k++) data[p + k] += (light * [1.02, 1, 0.94][k] - data[p + k]) * shade; // the blue of the sky lies in every shadow
    const least = 0.95 * Math.min(data[p], data[p + 2]); if (data[p + 1] < least) data[p + 1] = least; // hardly anything is violet, except shadows on a photo
  }
  return photo;
}

/** `sure`: how much is already known to grow here. Gives how green, 0 to 1, and how much like the crown of a tree rather than a lawn, 0 to 1. */
export const leafy = (r, g, b, sure = 0.02) => { const lead = (g - Math.max(r, b)) / (g + 0.004), green = Math.min(1, Math.max(0, (lead + sure) * 6.5)), light = r * 0.3 + g * 0.6 + b * 0.1; return [green, green * Math.min(1, Math.max(0, (0.125 - light) / 0.05))]; };

/** Fills what is missing (below zero) from around it: shrinks the picture step by step, then takes the holes from the smaller ones. */
export function heal(data, n) {
  const levels = [{ data, n }];
  while (levels.at(-1).n > 4) {
    const { data: from, n: m } = levels.at(-1), half = m >> 1, to = new Float32Array(half * half * 3).fill(-1);
    for (let j = 0; j < half; j++) for (let i = 0; i < half; i++) { let count = 0, r = 0, g = 0, b = 0; for (let k = 0; k < 4; k++) { const p = ((j * 2 + (k >> 1)) * m + i * 2 + (k & 1)) * 3; if (from[p] >= 0) { count++; r += from[p]; g += from[p + 1]; b += from[p + 2]; } } if (count) { const q = (j * half + i) * 3; to[q] = r / count; to[q + 1] = g / count; to[q + 2] = b / count; } }
    levels.push({ data: to, n: half });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { data: to, n: m } = levels[l], { data: from, n: half } = levels[l + 1];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const p = (j * m + i) * 3; if (to[p] >= 0) continue;
      const x = Math.min(half - 1, Math.max(0, (i - 0.5) / 2)), y = Math.min(half - 1, Math.max(0, (j - 0.5) / 2)), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(half - 1, x0 + 1), y1 = Math.min(half - 1, y0 + 1), fx = x - x0, fy = y - y0;
      for (let k = 0; k < 3; k++) to[p + k] = Math.max(0, (from[(y0 * half + x0) * 3 + k] * (1 - fx) + from[(y0 * half + x1) * 3 + k] * fx) * (1 - fy) + (from[(y1 * half + x0) * 3 + k] * (1 - fx) + from[(y1 * half + x1) * 3 + k] * fx) * fy); }
  }
  return data;
}

/** The light of a photo is a little bluer than what was measured, with the air taken out. */
const COOL = [0.95, 1, 1.07];
/** Reflectance to the colour from 0 to 255 that a thing is painted in. */
export const paintOf = (color, gain) => color.map((value, k) => encode(value * gain * COOL[k]));
/** As a picture that a canvas can draw. `gain`: brighter or darker; `alpha(r, g, b, i)`: how solid, 0 to 1. */
export function picture(data, n, gain = 1, alpha = null) {
  const canvas = new OffscreenCanvas(n, n), image = new ImageData(n, n);
  for (let i = 0, k = 0; k < data.length; i += 4, k += 3) { image.data[i] = encode(data[k] * gain * COOL[0]); image.data[i + 1] = encode(data[k + 1] * gain); image.data[i + 2] = encode(data[k + 2] * gain * COOL[2]); image.data[i + 3] = data[k] < 0 ? 0 : alpha ? 255 * alpha(data[k], data[k + 1], data[k + 2]) : 255; }
  canvas.getContext("2d").putImageData(image, 0, 0);
  return canvas;
}
