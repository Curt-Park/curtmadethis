// Paints the ground of a map tile: land, water, roads. Everything is drawn in metres.
import { drawFields, drawPieces } from "./decor.js";
import { drawField, isGreen } from "./fields.js";

const LAND = {
  wood: "#2f3a24", grass: "#4f6035", farmland: "#8a8555", sand: "#cdbb93", rock: "#827b71", ice: "#eef3f6", wetland: "#56633f",
  commercial: "#85817a", retail: "#87827a", industrial: "#7e7c77", railway: "#736d65", school: "#8c8573", university: "#87836f", college: "#87836f",
  hospital: "#8a857f", military: "#7f7b62", cemetery: "#677352", stadium: "#87847d", pitch: "#5b7040", track: "#94553f", playground: "#a38c62", garages: "#7f7c76", court: "#b9a688", pavement: "#8f8a80", estate: "#4d5e35",
};
const GREEN = { wood: 255, grass: 150, wetland: 120, cemetery: 110, pitch: 1, ice: 45, court: 0, pavement: 0, estate: 170, open: 100 };
const ROADS = { // width in metres, colour, order
  motorway: [11, "#55565a", 9], trunk: [10, "#525357", 8], primary: [10, "#4d4e52", 7], secondary: [9, "#505155", 6], tertiary: [8, "#54555a", 5], busway: [7, "#505155", 5],
  minor: [6, "#5a5b5e", 4], service: [3.6, "#646465", 3], raceway: [10, "#4d4e52", 4], track: [2.8, "#8d7f63", 2], path: [2, "#938b7d", 1], rail: [3.2, "#6d655d", 2], transit: [3.2, "#6d655d", 2],
};
const order = (road) => road.level * 100 + road.rank;

const line = (path, rings, closed) => {
  for (const ring of rings) {
    ring.forEach((point, i) => (i ? path.lineTo(point.x, point.y) : path.moveTo(point.x, point.y)));
    if (closed) path.closePath();
  }
};
const features = function* (layer) { for (let i = 0; i < (layer?.length ?? 0); i++) yield layer.feature(i); };

// Water, farmland and footprints are joined shapes that may overlap: they are filled by winding, because even-odd would cut the overlaps out.
/** Reads the parts of a vector tile that lie on the ground. Paths stay in tile units; `unit` is metres per tile unit. An area with `around` is not the path itself but so many metres on both sides of it. */
export function readGround(layers, unit) {
  const areas = [], roads = [], streams = [], water = new Path2D(), farms = new Path2D();
  for (const name of ["landuse", "landcover"]) for (const feature of features(layers[name])) {
    const kind = feature.properties.class;
    if (feature.type !== 3 || !LAND[kind]) continue;
    const path = new Path2D();
    line(path, feature.loadGeometry(), true);
    areas.push({ path, kind });
    if (kind === "farmland") farms.addPath(path);
  }
  for (const feature of features(layers.water)) if (feature.type === 3 && feature.properties.brunnel !== "tunnel") line(water, feature.loadGeometry(), true);
  for (const feature of features(layers.waterway)) {
    if (feature.type !== 2 || feature.properties.brunnel === "tunnel") continue;
    const path = new Path2D();
    line(path, feature.loadGeometry());
    streams.push({ path, width: { river: 9, canal: 8 }[feature.properties.class] ?? 2.5 });
  }
  for (const feature of features(layers.transportation)) {
    const { class: kind, subclass, brunnel, oneway, ramp, layer = 0 } = feature.properties, style = ROADS[kind];
    if (!style || brunnel === "tunnel" || (kind === "transit" && subclass === "subway") || layer < 0) continue;
    const geometry = feature.loadGeometry(), path = new Path2D();
    line(path, geometry, feature.type === 3);
    let width = style[0] * (ramp ? 0.6 : 1);
    if (kind === "minor" && oneway) width = 5;
    if (subclass === "pedestrian") width = 6;
    if (subclass === "steps") width = 2.4;
    const isRoad = style[2] >= 4;
    roads.push({ path, kind, ramp: !!ramp, width, area: feature.type === 3, color: style[1], rank: style[2], layer, level: brunnel === "bridge" ? Math.max(1, layer) : 0, isRoad, twoWay: !oneway, points: feature.type === 2 ? geometry : [], lines: isRoad && brunnel !== "bridge" ? geometry : null });
  }
  roads.sort((a, b) => order(a) - order(b));
  return { areas, roads, streams, water, farms, unit };
}

/** Colours. `view` = { left, top, scale (px per m) }; tiles = [{ x, z, size, ground }] in metres. */
export function paintGround(context, tiles, view, { base, far = false, built, fields }) {
  const { width, height } = context.canvas;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);
  const fine = view.scale > 1.6, patchwork = (alpha, isField) => {
    context.save();
    context.setTransform(view.scale, 0, 0, view.scale, -view.left * view.scale, -view.top * view.scale);
    drawFields(context, { left: view.left, top: view.top, right: view.left + width / view.scale, bottom: view.top + height / view.scale }, fields.turn, fine, alpha, isField);
    context.restore();
  };
  patchwork(0.5, fields.isLikely);
  context.imageSmoothingQuality = "high";
  context.drawImage(built.canvas, -width * built.margin, -height * built.margin, width * (1 + 2 * built.margin), height * (1 + 2 * built.margin));
  each(context, tiles, view, ({ areas, streams, water, farms, unit, roads: all, walls, pieces, crossings, fields: games, scene, seen, centre = "#c49834" }, tile) => {
    const roads = far ? all : all.filter((road) => !road.level || road.area); // bridges are built, not painted
    const px = 1 / (view.scale * unit), wide = (metres) => Math.max(metres / unit, far ? px * 0.7 : px * 0.5);
    for (const { path, kind, around, color } of areas) { context.fillStyle = context.strokeStyle = color ?? LAND[kind]; if (around) { context.lineWidth = (around * 2) / unit; context.stroke(path); } else context.fill(path, kind === "open" ? "nonzero" : "evenodd"); }
    if (seen) context.drawImage(seen.picture, 0, 0, 4096, 4096);
    else {
      context.save();
      context.clip(farms);
      patchwork(0.85, () => true);
      context.restore();
    }
    if (games && !seen?.sharp) { // else the photo shows them
      context.save();
      context.scale(1 / unit, 1 / unit);
      for (const game of games) drawField(context, game, fine);
      context.restore();
    }
    if (pieces) {
      context.save();
      context.scale(1 / unit, 1 / unit);
      const right = view.left + width / view.scale, bottom = view.top + height / view.scale;
      drawPieces(context, pieces, fine, (x, z, r) => tile.x + x + r > view.left && tile.x + x - r < right && tile.z + z + r > view.top && tile.z + z - r < bottom);
      context.restore();
    }
    context.fillStyle = context.strokeStyle = "#1f3a40";
    if (!seen) context.fill(water);
    if (!seen) for (const { path, width: w } of streams) { context.lineWidth = wide(w); context.stroke(path); }
    if (!far) { // sidewalks under every road first, so that crossings stay open
      context.strokeStyle = "#918d85";
      for (const road of roads) if (road.isRoad && !road.area && !road.plain && road.kind !== "motorway") { context.lineWidth = wide(road.width + 4.4); context.stroke(road.path); }
      for (const [color, more] of [["#7d7a73", 1.15], ["#b7b3a9", 0.8], ["#434345", 0.3]]) { // kerb and gutter
        context.strokeStyle = color;
        for (const road of roads) if (road.isRoad && !road.area && !road.plain) { context.lineWidth = wide(road.width + more); context.stroke(road.path); }
      }
    }
    for (const road of roads) {
      if (far && (seen || road.rank < 5)) continue;
      if (seen?.sharp && !road.isRoad && !road.area) continue;
      if (road.area) { if (!seen) { context.fillStyle = "#948e83"; context.fill(road.path, "evenodd"); } continue; }
      context.strokeStyle = far ? "#5e5f61" : road.color;
      context.lineWidth = wide(road.width);
      context.stroke(road.path);
      if (road.kind === "rail" && !far) { context.save(); context.setLineDash([0.5 / unit, 1.2 / unit]); context.strokeStyle = "#443e38"; context.lineWidth = wide(2.4); context.stroke(road.path); context.restore(); }
    }
    if (crossings && !far) {
      context.save();
      context.scale(1 / unit, 1 / unit);
      context.fillStyle = "rgba(212,212,206,.85)";
      for (const { x, z, turn, width } of crossings) { context.save(); context.translate(x, z); context.rotate(turn); for (let at = -width / 2 + 0.5; at < width / 2 - 0.3; at += 0.95) context.fillRect(-1.6, at, 3.2, 0.5); context.restore(); }
      context.restore();
    }
    if (walls) { // soft shade where walls meet the ground
      context.save();
      context.shadowColor = "rgba(24,28,36,.6)";
      context.shadowBlur = 7 * view.scale;
      context.fillStyle = "#4c4a46";
      context.fill(walls);
      context.restore();
    }
    if (view.scale > 0.8 && !far) {
      context.save();
      context.lineCap = "butt";
      for (const road of roads) {
        if (!road.isRoad || road.area || road.width < 6) continue;
        if (road.plain) continue;
        context.globalAlpha = 0.8;
        context.strokeStyle = road.twoWay ? centre : "#d6d6d0";
        context.lineWidth = wide(0.22);
        context.setLineDash(road.twoWay && road.rank > 5 ? [] : [3 / unit, 4 / unit]);
        context.stroke(road.path);
      }
      context.restore();
    }
    if (scene && !far) { context.save(); context.scale(1 / unit, 1 / unit); context.translate(scene.x, scene.z); drawScene(context, scene, fine); context.restore(); }
  });
}

/** The asphalt, sidewalks and markings of a place from scenes.js. `c` is set up in metres from its middle. */
function drawScene(c, scene, fine) {
  if (!scene.square) return drawCrossing(c, scene, fine);
  const { square, streets, zebras, dashes } = scene, trace = (points) => { c.beginPath(); points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); };
  c.save(); c.lineJoin = "round"; c.lineCap = "butt";
  trace(square); c.closePath(); c.fillStyle = "#83827f"; c.fill();
  c.save(); c.clip(); c.translate(0, 0); c.rotate(0.507); // slabs of granite in two greys, laid along the numbered streets
  for (let z = -300; z < 300; z += 1.5) for (let x = -300 + ((z * 7) % 5); x < 300; x += 6) { const tone = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1; if (tone < 0.34 || !fine) { if (tone < 0.34) { c.fillStyle = tone < 0.17 ? "#6f6e6d" : "#98968f"; c.fillRect(x, z, 5.94, 1.44); } } }
  c.restore();
  for (const [extra, color] of [[4.6, "#8e8b84"], [0.7, "#b9b5ab"], [0, "#404146"]]) { c.strokeStyle = color; for (const [line, wide] of streets) { trace(line); c.lineWidth = wide + extra; c.stroke(); } }
  c.strokeStyle = "#dedbd2"; c.lineWidth = 0.16; c.setLineDash([3, 6]); for (const line of dashes) { trace(line); c.stroke(); }
  for (const [[ax, az], [bx, bz], wide] of zebras) { trace([[ax, az], [bx, bz]]); c.strokeStyle = "#ebe8df"; c.lineWidth = wide; c.setLineDash([0.6, 0.6]); c.stroke(); }
  c.restore();
}
function drawCrossing(c, { kerb, zebras, stops, lanes, dashes, island }, fine) {
  const trace = (points, close) => { c.beginPath(); points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); if (close) c.closePath(); }, line = (points, color, width, dash = []) => { trace(points); c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.stroke(); c.setLineDash([]); };
  c.lineJoin = "round"; c.lineCap = "butt";
  trace(kerb, true); c.strokeStyle = "#8b857c"; c.lineWidth = 17; c.stroke();
  if (fine) { c.save(); trace(kerb, true); c.lineWidth = 17; c.setLineDash([0.06, 1.14]); c.strokeStyle = "rgba(60,54,48,.55)"; c.stroke(); c.restore(); for (const wide of [15.6, 13.2, 10.8, 8.4, 6]) { trace(kerb, true); c.lineWidth = wide; c.strokeStyle = "rgba(60,54,48,.4)"; c.stroke(); c.lineWidth = wide - 0.12; c.strokeStyle = "#8b857c"; c.stroke(); } }
  trace(kerb, true); c.strokeStyle = "#b48a2c"; c.lineWidth = 3.1; c.setLineDash([13, 5]); c.stroke(); c.setLineDash([]); c.strokeStyle = "#8b857c"; c.lineWidth = 2.4; c.stroke(); // yellow studs for those who cannot see
  c.strokeStyle = "#b9b4aa"; c.lineWidth = 0.7; c.stroke();
  c.fillStyle = "#3d3e42"; c.fill();
  trace(island, true); c.fillStyle = "#8b857c"; c.fill(); c.strokeStyle = "#c4bfb5"; c.lineWidth = 0.35; c.stroke();
  c.save(); trace(kerb, true); c.clip();
  for (const points of lanes) line(points, "#d9d6cc", 0.22); for (const points of dashes) line(points, "#d9d6cc", 0.18, [3, 4]); for (const points of stops) line(points, "#e6e3da", 0.5);
  c.restore();
  for (const [[ax, az], [bx, bz], wide] of zebras) line([[ax, az], [bx, bz]], "#ebe8df", wide, [0.46, 0.46]);
}

/** Data for the shader: red = water, green = plants, blue = paved or built (nothing may grow there); a little blue = open city ground, from `built`. `raised`: bridges count as paved. */
export function paintMask(context, tiles, view, buildings = true, built = null, raised = !buildings) {
  const { width, height } = context.canvas;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  if (built) context.drawImage(built.town, -width * built.margin, -height * built.margin, width * (1 + 2 * built.margin), height * (1 + 2 * built.margin));
  each(context, tiles, view, ({ areas, streams, water, unit, roads, footprints, pieces, fields, venues, paving, seen }) => {
    for (const { path, kind, around, bare } of areas) if (bare || kind in GREEN) { context.fillStyle = context.strokeStyle = `rgb(0,${GREEN[kind] ?? 0},${bare ? 60 : 0})`; if (around) { context.lineWidth = (around * 2) / unit; context.stroke(path); } else context.fill(path, kind === "open" ? "nonzero" : "evenodd"); }
    if (seen) context.drawImage(seen.green, 0, 0, 4096, 4096);
    if (!seen?.sharp) for (const { x, z, l, w, turn, ...game } of fields ?? []) {
      context.save();
      context.translate(x / unit, z / unit);
      context.rotate(turn);
      context.fillStyle = isGreen(game) ? "rgb(0,60,0)" : "rgb(0,0,140)";
      context.fillRect(-l / 2 / unit, -w / 2 / unit, l / unit, w / unit);
      context.restore();
    }
    context.fillStyle = context.strokeStyle = "#f00";
    context.fill(water);
    for (const { path, width: w } of streams) { context.lineWidth = w / unit; context.stroke(path); }
    context.fillStyle = context.strokeStyle = "#00f";
    for (const road of roads) {
      if (road.level && !road.area && !raised) continue;
      if (seen?.sharp && !road.isRoad) continue;
      if (road.area) { context.fillStyle = "rgb(0,0,100)"; context.fill(road.path, "evenodd"); continue; }
      context.lineWidth = (road.width + (road.isRoad ? 1.5 : 0.5)) / unit;
      context.stroke(road.path);
    }
    if (paving) { context.fillStyle = "#00f"; context.fill(paving); }
    if (pieces) for (const { x, z, w, d, turn, kind } of pieces) { // lawns get the texture of grass, the rest that of paving
      context.save();
      context.translate(x / unit, z / unit);
      context.rotate(turn);
      context.fillStyle = kind === "garden" ? "rgb(0,120,0)" : "rgb(0,0,150)";
      context.fillRect(-w / 2 / unit, -d / 2 / unit, w / unit, d / unit);
      context.restore();
    }
    context.fillStyle = "#0c00ff"; // a trace of red: the floor of a house
    if (buildings && footprints) context.fill(footprints);
    context.fillStyle = "#00f";
    if (raised && venues) context.fill(venues);
  });
}

function each(context, tiles, view, draw) {
  for (const tile of tiles) {
    const scale = view.scale * tile.ground.unit, x = (tile.x - view.left) * view.scale, y = (tile.z - view.top) * view.scale, size = tile.size * view.scale;
    if (x > context.canvas.width || y > context.canvas.height || x + size < 0 || y + size < 0) continue;
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.beginPath();
    context.rect(x - 0.5, y - 0.5, size + 1, size + 1);
    context.clip();
    context.setTransform(scale, 0, 0, scale, x, y);
    context.lineCap = context.lineJoin = "round";
    draw(tile.ground, tile);
    context.restore();
  }
}
