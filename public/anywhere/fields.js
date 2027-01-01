// Draws playing fields on the ground, with their lines. Everything in metres; the long side of a field runs along x.
import { courtsIn } from "./stadiums.js";

const GRASS = ["#48593a", "#4f6240"], TURF = ["#3f5a3a", "#466341"], CLAY = "#a5633f", SAND = "#ab9674", LINE = "rgba(244,244,238,.9)";
/** `true` for fields where grass grows. */
export const isGreen = ({ sport, sand }) => !sand && ["soccer", "baseball", "gridiron", "cricket", "track"].includes(sport);

/** `c` is set up in metres; `fine`: pixels are small enough for lines. */
export function drawField(c, { x, z, turn, l, w, sport, sand, rings, kind, holes = [], seed = 0, tones }, fine) {
  c.save();
  const shape = new Path2D(), trace = (ring) => { ring.forEach(([px, pz], i) => (i ? shape.lineTo(px, pz) : shape.moveTo(px, pz))); shape.closePath(); }, own = rings?.length && (kind !== "track" || sport === "runway");
  if (own) { rings.forEach(trace); holes.forEach(trace); }
  if (own) c.clip(shape, "evenodd");
  c.translate(x, z);
  c.rotate(turn);
  c.lineCap = "butt"; c.lineJoin = "miter";
  const rect = (color, u, v, long, wide) => { c.fillStyle = color; c.fillRect(u - long / 2, v - wide / 2, long, wide); }, lines = (width = 0.14, color = LINE) => { c.strokeStyle = color; c.lineWidth = fine ? width : Math.max(width, 0.4); }, ring = (long, wide) => { c.beginPath(); c.roundRect(-long / 2, -wide / 2, Math.max(0, long), Math.max(0, wide), Math.max(0, wide / 2)); };
  const stripes = ([a, b], long, wide, step) => { const count = Math.max(4, Math.round(long / step / 2) * 2); for (let i = 0; i < count; i++) rect(i % 2 ? a : b, -long / 2 + ((i + 0.5) * long) / count, 0, long / count + 0.05, wide); };
  const football = (long, wide, color) => {
    lines(0.16, color); const box = (deep, high) => { for (const s of [-1, 1]) c.strokeRect(s > 0 ? long / 2 - deep : -long / 2, -high / 2, deep, high); }, scale = Math.min(1, long / 100);
    c.strokeRect(-long / 2, -wide / 2, long, wide);
    c.beginPath(); c.moveTo(0, -wide / 2); c.lineTo(0, wide / 2); c.moveTo(9.15 * scale, 0); c.arc(0, 0, 9.15 * scale, 0, 7); c.stroke();
    box(16.5 * scale, Math.min(40.3 * scale, wide * 0.8)); box(5.5 * scale, 18.3 * scale);
    for (const s of [-1, 1]) { const u = s * (long / 2 - 11 * scale); c.fillStyle = color ?? LINE; c.beginPath(); c.arc(u, 0, 0.25, 0, 7); c.fill(); c.beginPath(); c.arc(u, 0, 9.15 * scale, s > 0 ? Math.PI - 0.93 : -0.93, s > 0 ? Math.PI + 0.93 : 0.93); c.stroke(); }
  };
  if (sport === "track") {
    const lanes = Math.min(9.8, w * 0.14); ring(l, w); c.fillStyle = sand ? "#b9875f" : "#a34e38"; c.fill();
    ring(l - lanes * 2, w - lanes * 2); c.fillStyle = sand ? SAND : (tones ?? GRASS)[0]; c.fill();
    if (fine) { lines(0.09, "rgba(246,240,232,.8)"); for (let k = 0; k <= 8; k++) { ring(l - (lanes * 2 * k) / 8 - 0.1, w - (lanes * 2 * k) / 8 - 0.1); c.stroke(); } c.beginPath(); c.moveTo(l * 0.24, w / 2); c.lineTo(l * 0.24, w / 2 - lanes); c.stroke(); }
    const wide = Math.min(68, (w - lanes * 2) * 0.9), long = Math.min(105, wide * 1.54);
    if (!sand) { ring(l - lanes * 2 - 2, w - lanes * 2 - 2); c.save(); c.clip(); stripes(tones ?? GRASS, long + 6, w, 6); c.restore(); }
    football(long, wide, sand ? "rgba(250,246,236,.55)" : LINE);
  } else if (sport === "soccer" || sport === "gridiron") {
    if (sand) rect(SAND, 0, 0, l + 2, w + 2); else stripes(tones ?? (seed > 0.5 ? TURF : GRASS), l + 2, w + 2, 6);
    if (sport === "soccer") football(Math.min(l - 3, 106), Math.min(w - 3, 70), sand ? "rgba(250,246,236,.6)" : LINE);
    else {
      const long = Math.min(l - 2, 110), wide = Math.min(w - 2, 49), end = long / 12;
      for (const s of [-1, 1]) rect(["#3c5a8c", "#8c3c3c"][Math.floor(seed * 9) % 2], s * (long / 2 - end / 2), 0, end, wide);
      lines(0.2); c.strokeRect(-long / 2, -wide / 2, long, wide); c.beginPath(); for (let k = 0; k <= 20; k++) { const u = -long / 2 + end + (k * (long - 2 * end)) / 20; c.moveTo(u, -wide / 2); c.lineTo(u, wide / 2); } c.stroke();
      if (fine) for (const v of [-0.14, 0.14]) { c.setLineDash([0.12, 0.8]); c.lineWidth = 0.6; c.beginPath(); c.moveTo(-long / 2 + end, v * wide); c.lineTo(long / 2 - end, v * wide); c.stroke(); }
    }
  } else if (sport === "cricket") {
    stripes(GRASS, l + 4, w + 4, 8); rect("#c9b283", 0, 0, 20.1, 3.05); lines(0.3); c.beginPath(); c.ellipse(0, 0, l * 0.46, w * 0.46, 0, 0, 7); c.stroke();
  } else if (sport === "baseball") {
    // home plate lies where the field narrows to a corner: the place from which its edges are furthest away in all directions
    const cos = Math.cos(turn), sin = Math.sin(turn), points = (rings?.flat() ?? []).map(([px, pz]) => [(px - x) * cos + (pz - z) * sin, (pz - z) * cos - (px - x) * sin]), corners = [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map(([u, v]) => { let near = [u, v], away = 1e9; for (const [pu, pv] of points) { const d = Math.hypot(pu - u, pv - v); if (d < away) { away = d; near = [pu, pv]; } } return { near, away }; }).sort((a, b) => a.away - b.away);
    const middle = points.reduce(([u, v], point) => [u + point[0] / points.length, v + point[1] / points.length], [0, 0]), home = (points.length ? corners.map((corner) => ({ ...corner, far: Math.hypot(corner.near[0] - middle[0], corner.near[1] - middle[1]) })).sort((a, b) => b.far - a.far)[0].near : [-l / 2, 0]), way = Math.atan2(middle[1] - home[1], middle[0] - home[0]), scale = Math.min(1, Math.max(0.45, Math.sqrt(l * w) / 118));
    rect(sand ? SAND : GRASS[0], 0, 0, l * 1.1, w * 1.1);
    c.translate(...home); c.rotate(way); c.scale(scale, scale); c.translate(9, 0);
    if (!sand) for (let k = 0; k < 16; k += 2) { c.strokeStyle = GRASS[1]; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 40 + k * 9, -0.79, 0.79); c.stroke(); }
    c.fillStyle = CLAY; c.beginPath(); c.moveTo(-3, 0); c.arc(18.4, 0, 29, -1.95, 1.95); c.closePath(); c.fill();
    c.save(); c.rotate(-Math.PI / 4); c.fillStyle = sand ? SAND : GRASS[1]; c.fillRect(3, 3, 22.4, 22.4); c.fillStyle = CLAY; for (const [u, v] of [[0, 0], [27.4, 0], [27.4, 27.4], [0, 27.4]]) { c.beginPath(); c.arc(u, v, u || v ? 3.6 : 4.6, 0, 7); c.fill(); } c.beginPath(); c.arc(13.2, 13.2, 2.7, 0, 7); c.fill();
    lines(0.2); c.beginPath(); c.moveTo(108, 0); c.lineTo(0, 0); c.lineTo(0, 108); c.stroke(); c.fillStyle = "#f4f4ee"; for (const [u, v] of [[0, 0], [27.4, 0], [27.4, 27.4], [0, 27.4], [13.2, 13.2]]) c.fillRect(u - 0.35, v - 0.35, 0.7, 0.7); c.restore();
  } else if (sport === "tennis") {
    const [out, inside] = [["#4d7350", "#3c5c86"], ["#6e8a62", "#a55a3c"], ["#47654f", "#47654f"]][Math.floor(seed * 13) % 3]; rect(out, 0, 0, l + 1, w + 1);
    for (const [u, v, flip] of courtsIn(l, w)) { c.save(); c.translate(u, v); if (flip) c.rotate(Math.PI / 2); const k = Math.min(1, (flip ? w : l) / 25); c.scale(k, k); c.fillStyle = inside; c.fillRect(-11.9, -5.5, 23.8, 11); lines(0.12); c.strokeRect(-11.9, -5.5, 23.8, 11); c.strokeRect(-11.9, -4.1, 23.8, 8.2); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 6.4, -4.1); c.lineTo(s * 6.4, 4.1); } c.moveTo(-6.4, 0); c.lineTo(6.4, 0); c.moveTo(0, -5.5); c.lineTo(0, 5.5); c.stroke(); c.restore(); }
  } else if (sport === "basketball" || sport === "futsal") {
    const [out, inside] = [["#5c6f7c", "#a3573c"], ["#4f7358", "#35557c"], ["#8c8a84", "#8c8a84"]][Math.floor(seed * 13) % 3], long = Math.min(l - 1, sport === "futsal" ? 40 : 28), wide = Math.min(w - 1, sport === "futsal" ? 20 : 15); rect(out, 0, 0, l + 1, w + 1); rect(inside, 0, 0, long, wide);
    if (sport === "futsal") football(long, wide); else { lines(0.12); c.strokeRect(-long / 2, -wide / 2, long, wide); c.beginPath(); c.moveTo(0, -wide / 2); c.lineTo(0, wide / 2); c.moveTo(1.8, 0); c.arc(0, 0, 1.8, 0, 7); for (const s of [-1, 1]) { c.moveTo(s * (long / 2 - 1.5) + 0, -wide * 0.44); c.arc(s * (long / 2 - 1.5), 0, wide * 0.44, s > 0 ? -Math.PI / 2 : -Math.PI / 2, Math.PI / 2, s > 0); } c.stroke(); for (const s of [-1, 1]) c.strokeRect(s > 0 ? long / 2 - 5.8 : -long / 2, -2.4, 5.8, 4.8); }
  } else if (sport === "runway") rect("#a34e38", 0, 0, l + 1, w + 1);
  else rect(sand ? SAND : "#6d8058", 0, 0, l + 1, w + 1);
  c.restore();
}
