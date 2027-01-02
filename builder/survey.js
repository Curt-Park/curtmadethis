// What the open map knows about the building somebody points at.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const AGENT = "building-sketcher/0.1 (automated reader)", EARTH = 40075016.686;
const metresFrom = (lat, lon) => { const metres = EARTH * Math.cos((lat * Math.PI) / 180), v = (at) => (1 - Math.asinh(Math.tan((at * Math.PI) / 180)) / Math.PI) / 2; return ({ lat: a, lon: o }) => [((o - lon) / 360) * metres, (v(a) - v(lat)) * metres].map((value) => Math.round(value * 10) / 10); };
let turn = Promise.resolve();
/** Everything built within `wide` metres: { id, tags, lines: [[{ lat, lon }]] }. Asks one thing at a time and keeps the answers. */
export function survey(lat, lon, wide = 130) {
  const around = `(around:${Math.round(wide)},${lat.toFixed(6)},${lon.toFixed(6)})`, query = `[out:json][timeout:40];(wr${around}[building];wr${around}["building:part"];wr${around}[historic];wr${around}[barrier~"wall"];);out geom;`, file = `runs/cache/map-${createHash("sha1").update(query).digest("hex")}.json`;
  const ask = async (again = 3) => {
    for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) { const response = await fetch(host, { method: "POST", headers: { "User-Agent": AGENT, "Content-Type": "application/x-www-form-urlencoded" }, body: `data=${encodeURIComponent(query)}`, signal: AbortSignal.timeout(25000) }).catch(() => null); if (response?.ok) return response.json(); }
    if (!again) throw new Error("The map service does not answer. Try again in a minute."); await new Promise((resolve) => setTimeout(resolve, 3000)); return ask(again - 1);
  };
  const answer = turn.then(async () => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { const found = (await ask()).elements; mkdirSync("runs/cache", { recursive: true }); writeFileSync(file, JSON.stringify(found)); return found; } });
  turn = answer.catch(() => {});
  return answer.then((elements) => elements.map(({ type, id, tags = {}, geometry, members }) => ({ id: `${type}/${id}`, tags, lines: geometry ? [geometry] : (members ?? []).filter((m) => m.role !== "inner" && m.geometry).map((m) => m.geometry) })));
}

const inside = (ring, x, z) => { let is = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) is = !is; } return is; };
const size = (ring) => Math.abs(ring.reduce((sum, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return sum + x * b - a * z; }, 0) / 2);
/** Joins the loose lines of a big outline end to end. */
function join(lines) {
  const left = lines.map((line) => [...line]), rings = [], same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  while (left.length) { const ring = left.shift(); for (let found = true; found && !same(ring[0], ring.at(-1));) { found = false; for (let i = 0; i < left.length; i++) { const next = left[i]; if (same(next[0], ring.at(-1))) ring.push(...next.slice(1)); else if (same(next.at(-1), ring.at(-1))) ring.push(...next.reverse().slice(1)); else continue; left.splice(i, 1); found = true; break; } } rings.push(ring); }
  return rings;
}
/** Leaves out corners that change nothing. */
function thin(ring, most = 1) {
  if (ring.length < 5) return ring; const keep = [ring[0]];
  for (let i = 1; i < ring.length - 1; i++) { const [a, b] = keep.at(-1), [c, d] = ring[i + 1], [x, z] = ring[i], length = Math.hypot(c - a, d - b) || 1; if (Math.abs((c - a) * (b - z) - (a - x) * (d - b)) / length > most || Math.hypot(x - a, z - b) > 40) keep.push(ring[i]); }
  return keep;
}
/** The thing on the map called `id`, the ground it covers, and everything the map knows inside it, in metres from its middle. */
export async function site(lat, lon, id, wide) { return describe(await survey(lat, lon, wide), id); }
function describe(list, id) {
  const thing = list.find((one) => one.id === id); if (!thing) throw new Error(`${id} is not here`);
  const rings = join(thing.lines), points = rings.flat(), middle = (key) => (Math.min(...points.map((p) => p[key])) + Math.max(...points.map((p) => p[key]))) / 2, at = { lat: middle("lat"), lon: middle("lon") }, local = metresFrom(at.lat, at.lon);
  const all = list.map((one) => ({ ...one, local: one.lines.map((line) => line.map(local)) })), own = all.find((one) => one.id === id), ownRings = rings.map((ring) => ring.map(local));
  const useful = (tags) => Object.entries(tags).filter(([key]) => /^(name|name:en|building|building:part|historic|height|min_height|building:levels|building:colour|building:material|roof:\w+|barrier|castle_type|architect|start_date|tourism|wikipedia)$/.test(key)).map(([key, value]) => `${key}=${value}`).join("; ");
  const parts = all.filter((one) => one.id !== id && one.local.length).map((one) => ({ tags: useful(one.tags), ring: one.local.sort((a, b) => b.length - a.length)[0] })).filter(({ ring }) => { const x = ring.reduce((s, p) => s + p[0], 0) / ring.length, z = ring.reduce((s, p) => s + p[1], 0) / ring.length; return ownRings.some((own) => inside(own, x, z)); }).sort((a, b) => size(b.ring) - size(a.ring)), built = parts.filter(({ tags }) => /(^|; )building=/.test(tags)).reduce((sum, { ring }) => sum + size(ring), 0) / ownRings.reduce((sum, ring) => sum + size(ring), 0);
  const write = (ring, most) => JSON.stringify(thin(ring, most).map((p) => p.map((value) => Math.round(value * 10) / 10)));
  return { ...at, built, title: own.tags["name:en"] ?? own.tags.name ?? "", rings: rings.map((ring) => ring.map((p) => [p.lon, p.lat])), reach: Math.max(...ownRings.flat().map((p) => Math.hypot(...p))), facts: `The thing itself: ${useful(own.tags)}\n${ownRings.map((ring) => `outline ${write(ring, 1)}`).join("\n")}\nInside it the map knows:\n${parts.slice(0, 40).map(({ tags, ring }) => `- ${tags || "unnamed"}: ${write(ring, 0.8)}`).join("\n")}`.slice(0, 9000) };
}

const words = (raw) => Object.fromEntries(Object.entries({ name: raw["@name"], building: raw.class ?? raw.subtype ?? "yes", height: raw.height, min_height: raw.min_height, "building:levels": raw.num_floors, "building:colour": raw.facade_color, "building:material": raw.facade_material, "roof:shape": raw.roof_shape, "roof:height": raw.roof_height, "roof:colour": raw.roof_color, "roof:material": raw.roof_material }).filter(([, value]) => value !== undefined && value !== null).map(([key, value]) => [key, plainWords(value)]));
const plainWords = (value, most = 90) => String(value ?? "").replace(/[\n;<>]/g, " ").slice(0, most);
/** Checks a line that came from a page. */
const line = (points, least = 3) => { if (!Array.isArray(points) || points.length < least || points.length > 3000) throw new Error("Not an outline"); return points.map(([lon, lat]) => { if (!(Math.abs(lon) <= 180 && Math.abs(lat) <= 86)) throw new Error("Not on Earth"); return { lon, lat }; }); };
const name = (lat, lon) => `${lat.toFixed(5)}_${lon.toFixed(5)}`.replace(/[^\w.-]/g, "");

/** The building itself: what the map has there makes room. */
function house({ ring, tags, parts = [] }) {
  const list = [{ id: "own", tags: words(tags), lines: [line(ring)] }, ...parts.slice(0, 120).map((part) => ({ id: "part", tags: { ...words(part.tags), building: undefined, "building:part": "yes" }, lines: [line(part.ring)] }))], { built, ...found } = describe(list, "own");
  return { id: `house-${name(found.lat, found.lon)}`, mode: "replace", label: found.title || "This building", ...found };
}
/** The wing of a big building that is pointed at, if the map knows its wings: only that makes room. */
function wing({ ring, tags, parts = [] }, lat, lon) {
  const local = metresFrom(lat, lon), shape = (one) => line(one.ring).map(local), whole = size(shape({ ring })); if (whole < 1500) return [];
  const mine = parts.slice(0, 200).filter((part) => !(part.tags.min_height > 3)).map((part) => ({ part, own: shape(part) })).filter(({ own }) => size(own) > Math.max(250, Math.min(700, whole * 0.04)) && size(own) < whole * 0.6 && inside(own, 0, 0)).sort((a, b) => size(a.own) - size(b.own))[0]; if (!mine) return [];
  const found = house({ ...mine.part, tags: { ...mine.part.tags, class: mine.part.tags.class ?? tags.class } }), of = plainWords(tags["@name"]) || "a big building", near = metresFrom(found.lat, found.lon), beside = parts.slice(0, 200).filter((part) => part !== mine.part).map((part) => ({ part, own: line(part.ring).map(near) })).filter(({ own }) => Math.min(...own.map((p) => Math.hypot(...p))) < found.reach + 15).slice(0, 14);
  return [{ ...found, id: found.id.replace("house", "wing"), label: found.title || "Only this part", facts: `${found.facts}\nIt is one part of ${of}. Only this part is built anew; the others stay and may touch it, do not build them again:\n${beside.map(({ part, own }) => `- ${part.tags["@name"] ? `${plainWords(part.tags["@name"])}, ` : ""}${part.tags.height ? `${part.tags.height} m high` : "height unknown"}: ${JSON.stringify(thin(own, 1.5).map((p) => p.map(Math.round)))}`).join("\n")}`.slice(0, 9000) }];
}
/** Ground that gets something new, while everything around it stays. */
function spot({ lat, lon, ring, reach, label, title = "", kind, seen }) {
  const local = metresFrom(lat, lon), short = (points, most) => JSON.stringify(thin(points.map(local), most).map((p) => p.map((value) => Math.round(value * 10) / 10)));
  const near = (points) => Math.min(...points.map(local).map((p) => Math.hypot(...p))) < reach + 45, houses = (seen.houses ?? []).slice(0, 36).map((one) => ({ ring: line(one.ring), tags: words(one.tags) })).filter((one) => near(one.ring)).map((one) => `- ${Object.entries(one.tags).filter(([key]) => /^(name|building|height|building:levels)$/.test(key)).map(([key, value]) => `${key}=${value}`).join("; ") || "house"}: ${short(one.ring, 0.8)}`), streets = (seen.streets ?? []).slice(0, 24).map((one) => ({ kind: plainWords(one.kind, 24), points: line(one.line, 2) })).filter((one) => near(one.points)).map((one) => `- ${one.kind}: ${short(one.points, 1)}`);
  return { id: `spot-${name(lat, lon)}-${Math.round(reach)}`, mode: "add", label, title, lat, lon, reach, rings: [ring.map((p) => [p.lon, p.lat])],
    facts: `${kind}\nIts outline: ${short(ring, 0.4)}\nWhat stands around and stays (walls and heights; do not build it again):\n${houses.join("\n") || "- no houses"}\nStreets and paths, as middle lines:\n${streets.join("\n") || "- none"}`.slice(0, 9000) };
}
/** The nearest open ground: something new that is pointed at on a roof belongs in front of the house, not into its walls. Stays where it is if it is free there, or if nothing free is near. */
function openGround(lat, lon, reach, seen) {
  const local = metresFrom(lat, lon), rings = [seen.building, ...(seen.houses ?? []).slice(0, 36)].filter(Boolean).map((one) => line(one.ring).map(local)), need = Math.min(14, reach * 0.7);
  const room = (x, z) => { let least = 1e9; for (const ring of rings) { if (inside(ring, x, z)) return -1; for (let i = 0; i < ring.length; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); least = Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z)); } } return least; };
  if (!rings.length || room(0, 0) >= 0) return { lat, lon, moved: 0 };
  for (const wanted of [need, need * 0.6, need * 0.35]) for (let far = 4; far <= 95; far += 3) for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, x = Math.sin(a) * far, z = Math.cos(a) * far; if (room(x, z) >= wanted) return { lat: lat - z / 110574, lon: lon + x / (111320 * Math.cos((lat * Math.PI) / 180)), moved: far }; }
  return { lat, lon, moved: 0 };
}
const circle = (lat, lon, reach) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return { lat: lat - (Math.cos(a) * reach) / 110574, lon: lon + (Math.sin(a) * reach) / (111320 * Math.cos((lat * Math.PI) / 180)) }; });

const LANDS = { residential: "This block of homes", commercial: "This block of offices", retail: "This block of shops", industrial: "This works", grass: "The whole lawn", farmland: "The whole field", military: "The whole grounds", school: "The whole school grounds", hospital: "The whole hospital grounds", wood: "The whole wood", tree: "The whole wood", scrub: "All of this green" };
/** The same spot as something made before, to change it once more. */
export function sameAs({ id, mode, label, lat, lon, reach, rings, wish }) {
  const ring = rings[0].map(([o, a]) => ({ lat: a, lon: o })).map(metresFrom(lat, lon));
  return { id: `again-${id}`, mode, label: `“${[...wish].length > 24 ? `${[...wish].slice(0, 23).join("").trimEnd()}…` : wish}”`, title: label.startsWith("“") ? "" : label, lat, lon, reach, rings, before: wish, facts: `Its outline: ${JSON.stringify(thin(ring, 0.4))}\nSomebody asked for this here before: "${plainWords(wish, 280)}". It makes room now. If the new wish only names a change, build the thing from before again with that change.` };
}
/** What a visitor may mean who points here, the likeliest first. `seen` is what the visitor's own page knows about the spot. */
export async function sitesAt(lat, lon, seen = {}, quick = false) {
  if (!(Math.abs(lon) <= 180 && Math.abs(lat) <= 85)) throw new Error("Not on Earth");
  const out = [], thing = seen.thing && { name: plainWords(seen.thing.name), kind: plainWords(seen.thing.kind, 30) };
  if (seen.building) out.push(...wing(seen.building, lat, lon), house(seen.building));
  if (seen.land) { const ring = line(seen.land.ring), lats = ring.map((p) => p.lat), lons = ring.map((p) => p.lon), at = { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lon: (Math.min(...lons) + Math.max(...lons)) / 2 }, reach = Math.max(...ring.map(metresFrom(at.lat, at.lon)).map((p) => Math.hypot(...p))), kind = plainWords(seen.land.kind, 30).replace(/_/g, " "); if (reach < 200) out.push(spot({ ...at, ring, reach, label: LANDS[seen.land.kind] ?? `The whole ${kind}`, kind: `The visitor means this piece of land, on the map a ${kind}.`, seen })); }
  for (const [reach, label] of [[9, thing ? thing.name : "Just this spot"], [30, "Around here"], [75, "The whole neighbourhood"]]) { const at = openGround(lat, lon, reach, seen); out.push(spot({ lat: at.lat, lon: at.lon, ring: circle(at.lat, at.lon, reach), reach, label, title: reach === 9 && thing ? thing.name : "", kind: `The visitor points at [0, 0]${at.moved ? " (moved from the roof of a house to the open ground beside it)" : ""}${thing ? `, where the map has "${thing.name}" (${thing.kind})` : ""}. ${reach === 9 ? "One thing is meant that stands here, such as a statue, a sign, a tree or a fountain." : reach === 30 ? "What is meant is this corner, about 30 m around." : "What is meant is the mood of the whole place, about 75 m around: many small things, well spread."}`, seen })); }
  if (quick) return out;
  const bigger = (async () => { // a castle or a monastery that the building belongs to; the big map is slow, so it only gets a moment
    const local = metresFrom(lat, lon), hits = (await survey(lat, lon, 25)).map((one) => ({ one, ring: join(one.lines).map((ring) => ring.map(local)).find((ring) => ring.length > 3 && inside(ring, 0, 0)) })).filter(({ one, ring }) => ring && one.tags.historic && size(ring) < 200000).sort((a, b) => size(b.ring) - size(a.ring));
    const own = seen.building ? size(line(seen.building.ring).map(local)) : 0; if (!hits.length || size(hits[0].ring) < own * 1.3) return []; const all = await survey(lat, lon, Math.max(...hits[0].ring.map((p) => Math.hypot(...p))) + 20), { built, ...found } = describe(all, hits[0].one.id);
    if (hits[0].one.tags.barrier === "city_wall" && built > 0.38) return [{ id: `walls-${hits[0].one.id.replace("/", "-")}`, mode: "add", label: `The walls of ${found.title || "the old town"}`, ...found, facts: `What is meant are the walls around an old town, with their towers and gates, along this outline, and the fortress that belongs to them, if the map knows one. The houses inside all stay as they are: build none of them, no roofs and no ground between them, and leave the gates and streets open.\n${found.facts}`.slice(0, 9000) }]; // a town is no castle: its houses do not make room
    return [{ id: `big-${hits[0].one.id.replace("/", "-")}`, mode: "replace", label: `All of ${found.title || "it"}`, ...found }];
  })().catch(() => []);
  const more = (await Promise.race([bigger, new Promise((resolve) => setTimeout(resolve, 9000, []))])).filter((one) => one.reach < 330);
  return out[0].mode === "replace" ? [out[0], ...more, ...out.slice(1)] : [...more, ...out];
}
