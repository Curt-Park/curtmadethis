// Where the famous things stand, and what to do with the many statues that are on the map by name only.
import { monuments } from "./monuments.js";
import { common, statues } from "./statues.js";

/**
 * [name, latitude, longitude, facing in degrees from north, what, more]
 * more: args for the maker; clear: map buildings this close (metres) give way, but only what is higher than `above`; lift: stands this high up; flat: a big building stays as a base of this height;
 * lean: tips over by this many radians; wide: how much ground it covers, as a radius; open: no trees within this radius; bare: the ground around it stays as it is; peak: [height, steepness] of a mountain that the terrain data lacks; tall and view: how high it is and from what side it is shown first (radians from its front).
 */
const LIST = [
  ["Statue of Liberty", 40.689253, -74.044533, 147, "liberty", { clear: 22, above: 10.2, wide: 16, tall: 93 }],
  ["Statue of Liberty", 48.850025, 2.279701, 215, "liberty", { args: { base: false }, clear: 6, wide: 4, tall: 22, open: 16 }],
  ["Statue of Liberty", 35.627861, 139.771854, 145, "liberty", { args: { base: false }, clear: 6, wide: 4, tall: 22, open: 16 }],
  ["Christ the Redeemer", -22.951917, -43.210457, 88, "christ", { peak: [704, 1], clear: 15, wide: 13, tall: 38, open: 24 }],
  ["Cristo Rei", 38.678605, -9.171334, 0, "christ", { args: { gate: 82, high: 28 }, clear: 16, wide: 16, tall: 110 }],
  ["Cristo de la Concordia", -17.384307, -66.134954, 285, "christ", { args: { high: 40, color: [226, 224, 216] }, clear: 10, wide: 12, tall: 40 }],
  ["Christ of Vũng Tàu", 10.326504, 107.084523, 180, "christ", { args: { high: 36, color: [214, 212, 204] }, clear: 14, wide: 12, tall: 36 }],
  ["Ahu Tongariki", -27.125805, -109.276805, 301, "tongariki", { clear: 32, wide: 31, tall: 14, bare: true, open: 60 }],
  ["Great Sphinx of Giza", 29.97528, 31.13754, 90, "sphinx", { clear: 45, wide: 34, tall: 24, bare: true, open: 70 }],
  ["Merlion", 1.286811, 103.854535, 80, "merlion", { clear: 5, wide: 4, tall: 9, open: 14, view: 1.0 }],
  ["The Motherland Calls", 48.742359, 44.537126, 115, "motherlandCalls", { clear: 16, wide: 13, tall: 88, open: 40 }],
  ["Mother Ukraine", 50.42655, 30.563063, 45, "motherlandKyiv", { clear: 12, above: 42.5, lift: 42, wide: 30, tall: 128 }],
  ["Great Buddha of Kamakura", 35.31685, 139.535723, 205, "kamakura", { clear: 14, wide: 8, tall: 13, open: 46 }],
  ["Tian Tan Buddha", 22.25396, 113.905013, 0, "tiantan", { clear: 30, wide: 34, tall: 36, open: 45 }],
  ["Big Buddha of Phuket", 7.827729, 98.312809, 100, "phuket", { clear: 20, wide: 18, tall: 45 }],
  ["Ushiku Daibutsu", 35.982647, 140.220247, 90, "standing", { args: { size: 100, base: 20, color: [112, 122, 112] }, clear: 30, wide: 23, tall: 120 }],
  ["Sendai Daikannon", 38.300599, 140.819992, 123, "standing", { args: { size: 92, base: 8, color: [232, 230, 224], veil: true }, clear: 12, wide: 18, tall: 100 }],
  ["Spring Temple Buddha", 33.775125, 112.450953, 175, "standing", { args: { size: 108, base: 45, color: [158, 128, 88] }, clear: 60, wide: 26, tall: 153 }],
  ["Guanyin of Nanshan", 18.292332, 109.208581, 180, "standing", { args: { size: 98, base: 10, color: [236, 234, 228], veil: true }, clear: 24, wide: 22, tall: 108 }],
  ["Statue of Unity", 21.837968, 73.719158, 110, "unity", { clear: 26, wide: 30, tall: 182 }],
  ["King Sejong", 37.572883, 126.976912, 180, "sejong", { clear: 9, wide: 6, tall: 11, open: 16 }],
  ["Admiral Yi Sun-sin", 37.570969, 126.97695, 180, "yi", { clear: 6, wide: 5, tall: 17, open: 14 }],
  ["Genghis Khan", 47.808138, 107.529823, 90, "genghis", { clear: 24, wide: 22, tall: 40, open: 40 }],
  ["Angel of the North", 54.914116, -1.58952, 175, "angel", { clear: 6, wide: 4, tall: 20, open: 34 }],
  ["Nelson's Column", 51.507757, -0.12793, 164, "nelson", { clear: 10, above: 1.9, wide: 8, tall: 52 }],
  ["Mount Rushmore", 43.87895, -103.45895, 112, "rushmore", { clear: 40, wide: 46, tall: 60, bare: true, open: 60, lift: -15, view: 0.25 }],
  ["Virgin of El Panecillo", -0.228856, -78.518579, 8, "piety", { clear: 12, wide: 9, tall: 45, open: 24 }],
  ["Charging Bull", 40.705563, -74.013444, 20, "bull", { clear: 4, wide: 3, tall: 5, open: 10 }],
  ["N Seoul Tower", 37.551198, 126.988221, 0, "namsan", { clear: 18, wide: 15, tall: 237 }],
  ["Sydney Opera House", -33.85678, 151.21529, 180, "opera", { clear: 105, flat: 11, wide: 95, tall: 90, view: -2.3 }],
  ["Leaning Tower of Pisa", 43.723007, 10.396632, 180, "pisa", { clear: 9, lean: 0.069, wide: 9, tall: 56, open: 20, view: 1.35 }],
  ["Stonehenge", 51.178828, -1.826182, 50, "stonehenge", { clear: 20, wide: 17, tall: 16, bare: true, open: 110 }],
  ["Gateway Arch", 38.624702, -90.184945, 108, "gatewayArch", { clear: 110, wide: 8, tall: 192 }],
  ["Tokyo Tower", 35.658591, 139.745444, 34, "tokyoTower", { clear: 60, wide: 44, tall: 333 }],
  ["Atomium", 50.89492, 4.341445, 0, "atomium", { clear: 58, wide: 16, tall: 102 }],
];
export const landmarks = LIST.map(([name, lat, lon, facing, kind, more]) => ({ name, lat, lon, facing: (facing * Math.PI) / 180, kind, ...more }));

const built = new Map();
export function landmarkModel({ kind, args, lean }) {
  const key = kind + JSON.stringify(args ?? "") + (lean ?? "");
  if (!built.has(key)) {
    let model = (statues[kind] ?? monuments[kind])(args);
    if (lean) { const upright = model; model = new upright.constructor(upright.color).within({ nod: lean }, (tipped) => tipped.copy(upright)); }
    if (built.size > 5) built.delete(built.keys().next().value);
    built.set(key, model);
  }
  return built.get(key);
}

const NAMES = [ // most telling first; names on the map come in every language
  ["skip", /mural|graffiti|mosaic|fresco|plaque|stolperstein|gedenktafel|relief|벽화|표석|현판|안내|터$|壁画|モザイク|屏風|vitrail|azulejo|külliye|medrese|türbe|\bkule|\btor$|\bgate$|기념관/i],
  ["fountain", /fountain|fontaine|fontana|brunnen|fuente|fonte\b|분수|噴水|фонтан|çeşme/i],
  ["horseman", /equestri|reiter|ecuestre|équestre|equestre|기마|騎馬|骑马|конн/i],
  ["buddha", /buddha|bouddha|대불|불상|大仏|大佛|佛像|地蔵|พระพุทธ/i],
  ["obelisk", /obelis|column|colonne|columna|colonna|coluna|säule|sütun|dikilitaş|column|zuil|기념탑|충혼탑|현충탑|추모탑|記念塔|纪念碑|обелиск|стела/i],
  ["bust", /\bbust|büste|흉상|두상|얼굴|胸像|бюст/i],
  ["robed", /madonna|virgin|virgen|vierge|maria|marie|saint|sankt|\bst\.|santa|santo|heilige|notre.dame|jesus|jesús|christ|cristo|예수|성모|소녀상|angel|ange\b|engel|觀音|观音|観音|богородиц/i],
  ["stone", /memorial|mémorial|denkmal für|mahnmal|gedenkstein|stele|stèle|비$|비석|기념비|추모비|시비|碑|мемориал|cenotaph|war |guerre|gefallen|caduti|caídos|cross|croix|kreuz/i],
  ["figure", /statue|estatua|estátua|statua|동상|상$|장군|선생|열사|銅像|像|статуя|памятник|denkmal|monument|monumento|pomnik|socha|szobor|standbeeld|heykel/i],
];
const FREE = ["figure", "robed", "figure", "robed", "bust", "spire", "loop", "pebbles"];
/** Which common statue suits a name; null for things that lie flat or hang on a wall. */
export function statueFor(name, isArtwork, seed) {
  for (const [kind, words] of NAMES) if (name && words.test(name)) return kind === "skip" ? null : kind;
  if (!isArtwork) return seed < 0.7 ? "stone" : seed < 0.82 ? "obelisk" : "figure";
  if (!name && seed < 0.5) return null; // nobody even named it: often a painted wall
  return FREE[Math.floor(seed * 97) % FREE.length];
}
const small = new Map();
export const commonModel = (kind) => { if (!small.has(kind)) small.set(kind, common[kind]()); return small.get(kind); };
