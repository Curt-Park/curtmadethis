// Everything that comes from the network: open map data, read straight from its public hosts.
import { PMTiles, PbfReader, VectorTile } from "./vendor/geo.js";

const retry = async (load, times = 2) => {
  for (let attempt = 0; ; attempt++) {
    try { return await load(); } catch (error) {
      if (attempt >= times) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
};
/** Now and then a single connection hangs. After a while the same is asked again on the side, and whichever ends first counts. */
const impatient = (load, waits = [0, 2500, 6000]) => {
  const stop = new AbortController(), timers = [];
  return Promise.race(waits.map((wait, attempt) => new Promise((resolve, reject) => { timers.push(setTimeout(() => load(AbortSignal.any([stop.signal, AbortSignal.timeout(20000)]), attempt).then(resolve, reject), wait)); })))
    .finally(() => { timers.forEach(clearTimeout); stop.abort(); });
};
const check = (response, wanted, url) => { if (wanted ? response.status !== wanted : !response.ok) throw new Error(`${response.status} from ${new URL(url).host}`); return response; };
const get = (url, options) => retry(() => impatient(async (signal) => (check(await fetch(url, { ...options, signal }), 0, url)).arrayBuffer()));
export const json = async (url, options) => JSON.parse(new TextDecoder().decode(await get(url, options)));
export const blob = async (url) => (check(await fetch(url, { signal: AbortSignal.timeout(9000) }), 0, url)).blob();
/** A part of a big file. Browsers fetch parts of the same address one after the other, so each part gets an address of its own. */
export const part = (url, at, length) => retry(() => impatient(async (signal, attempt) => {
  const response = check(await fetch(`${url}?part=${at}${attempt ? `&again=${attempt}` : ""}`, { headers: { Range: `bytes=${at}-${at + length - 1}` }, signal }), 206, url);
  return { data: await response.arrayBuffer(), etag: response.headers.get("ETag") || undefined };
}));
const decode = (data) => new VectorTile(new PbfReader(new Uint8Array(data))).layers;
const once = (load) => { let result; return () => (result ??= load().catch((error) => { result = undefined; throw error; })); };

// OpenFreeMap: OpenStreetMap as vector tiles (roads, water, parks, buildings)
const osmTemplate = once(async () => (await json("https://tiles.openfreemap.org/planet")).tiles[0]);
export async function osmTile(z, x, y) {
  const url = (await osmTemplate()).replace("{z}", z).replace("{x}", x).replace("{y}", y);
  const data = await get(url);
  return data.byteLength ? decode(data) : {};
}

// Overture Maps: the most complete building footprints. Releases are deleted after 60 days, so look the newest one up.
const overture = once(async () => {
  const catalog = await json("https://stac.overturemaps.org/catalog.json");
  const releases = catalog.links.filter((link) => link.rel === "child").map((link) => link.href.split("/").at(-2)).sort().reverse();
  for (const release of releases) {
    const url = `https://overturemaps-extras-us-west-2.s3.amazonaws.com/tiles/${release}/buildings.pmtiles`, archive = new PMTiles({ getKey: () => url, getBytes: (at, length) => part(url, at, length) });
    try { await archive.getHeader(); return archive; } catch { /* this release has no tiles yet: try the one before */ }
  }
  throw new Error("Overture has no building tiles");
});
export async function overtureTile(z, x, y) {
  const tile = await (await overture()).getZxy(z, x, y);
  return tile ? decode(tile.data) : {};
}

// Mapterhorn: terrain heights, 512 px tiles, metres packed in the colour
export async function terrainTile(z, x, y) {
  const blob = await impatient(async (signal) => { const response = await fetch(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`, { signal }); return response.ok ? response.blob() : null; });
  if (!blob) return null; // open sea has no tile
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0);
  const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  const heights = new Float32Array(bitmap.width * bitmap.height);
  for (let i = 0; i < heights.length; i++) heights[i] = pixels[i * 4] * 256 + pixels[i * 4 + 1] + pixels[i * 4 + 2] / 256 - 32768;
  return heights;
}

// GHS-BUILT-H (European Commission, JRC): average building height per ~90 m cell, worldwide, estimated from satellites.
// One huge GeoTIFF; only the 512 x 512 blocks that are needed get read.
const HEIGHTS = "https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-built-h-anbh/r2023a/4326/3asec/2018/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss_V1_0.tif";
const bytes = async (at, length) => new DataView((await part(HEIGHTS, at, length)).data);
const heightIndex = once(async () => {
  const view = await bytes(0, 16384), big = view.getUint16(2, true) === 43;
  const long = (at) => (big ? Number(view.getBigUint64(at, true)) : view.getUint32(at, true));
  const directory = long(big ? 8 : 4), count = big ? Number(view.getBigUint64(directory, true)) : view.getUint16(directory, true);
  const tags = {};
  for (let i = 0; i < count; i++) {
    const at = directory + (big ? 8 : 2) + i * (big ? 20 : 12), type = view.getUint16(at + 2, true), value = at + (big ? 12 : 8);
    tags[view.getUint16(at, true)] = { wide: type === 16, first: type === 3 ? view.getUint16(value, true) : long(value), pointer: long(value) };
  }
  const double = (tag, index) => view.getFloat64(tags[tag].pointer + index * 8, true);
  return { tags, width: tags[256].first, tile: tags[322].first, wideFloat: tags[258].first === 64, west: double(33922, 3), north: double(33922, 4), stepX: double(33550, 0), stepY: double(33550, 1) };
});
const heightBlock = async (index, column, row) => {
  const number = row * Math.ceil(index.width / index.tile) + column;
  const entry = async (tag) => {
    const { wide, pointer } = index.tags[tag], view = await bytes(pointer + number * (wide ? 8 : 4), wide ? 8 : 4);
    return wide ? Number(view.getBigUint64(0, true)) : view.getUint32(0, true);
  };
  const [offset, length] = await Promise.all([entry(324), entry(325)]);
  if (!length) return null;
  const packed = await bytes(offset, length);
  const raw = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
  return index.wideFloat ? new Float64Array(raw) : new Float32Array(raw);
};
/** Returns (lon, lat) => average building height in metres, 0 where nothing is built. */
export async function builtHeights(west, south, east, north) {
  const index = await heightIndex(), { tile } = index, blocks = new Map();
  const column = (lon) => Math.floor((lon - index.west) / index.stepX), row = (lat) => Math.floor((index.north - lat) / index.stepY);
  const jobs = [];
  for (let r = Math.floor(row(north) / tile); r <= Math.floor(row(south) / tile); r++) {
    for (let c = Math.floor(column(west) / tile); c <= Math.floor(column(east) / tile); c++) jobs.push(heightBlock(index, c, r).then((block) => blocks.set(`${c}/${r}`, block)));
  }
  await Promise.all(jobs);
  return (lon, lat) => {
    const c = column(lon), r = row(lat), value = blocks.get(`${Math.floor(c / tile)}/${Math.floor(r / tile)}`)?.[(r % tile) * tile + (c % tile)];
    return value > 0 && value < 1000 ? value : 0;
  };
}
