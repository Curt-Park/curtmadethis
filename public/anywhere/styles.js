// How ordinary towns look in different parts of the world. Open maps know where a house stands and how high it is, but hardly ever its colour, its windows or its roof.
// So this is a dictionary: every region has one entry, written by hand, and every building, street and shop there follows it.

/**
 * The walls of a region, by the number that `facade` in materials.js knows them by. 0 to 4 are the plain ones.
 * stone: cut limestone with French windows and iron railings; slab: a tower block with glazed balconies; sash: brick with narrow windows below stone lintels; mud: plaster with hardly any window;
 * tile: small pale tiles with wide aluminium windows; villa: brick with a pale band at each floor; shutters: plaster with coloured shutters; panel: concrete panels; bare: a concrete frame filled with brick;
 * boards: wood, over a plastered ground floor where it is dark; tropic: stained plaster with wide barred windows; terrace: brick with white sash windows; posts: a wooden frame with paper doors in white plaster, or with lattices where the wood is dark; gypsum: brown brick with white bands and window frames.
 */
export const FACE = { house: 0, flats: 1, office: 2, glass: 3, stone: 20, slab: 21, sash: 22, mud: 23, tile: 24, villa: 25, shutters: 26, panel: 27, bare: 28, boards: 29, tropic: 30, terrace: 31, posts: 32, gypsum: 33 };
/** Metres: how high a floor and how wide a bay is. The same numbers as in `cellOf` in materials.js. */
export const FLOORS = { 20: 3.3, 21: 2.9, 22: 3.2, 23: 3.3, 24: 2.95, 25: 2.9, 26: 3.2, 27: 2.8, 28: 2.9, 29: 2.9, 30: 3.4, 31: 3.1, 32: 3, 33: 3.3 }, BAYS = { 20: 2.1, 21: 3.6, 22: 1.8, 23: 3.9, 24: 2.8, 25: 3.1, 26: 2.7, 27: 3.1, 28: 3.4, 29: 3.2, 30: 3.8, 31: 2.4, 32: 2.4, 33: 2.6 };

const SLATE = ["#57534f", "#47494d", "#665c53", "#716d69", "#54483f", "#5f4d40"], CLAY = ["#93614a", "#87553f", "#9c7158", "#7d503f", "#a37f65"], MIXED = ["#774836", "#80543f", "#613e34", "#524f4c", "#484b4f", "#5c473d"];

/**
 * estates: blocks of flats that were built together share one pair of colours, [walls, narrow ends]: `modern` ones are those above 58 metres. Lawns and trees lie between them, and no invented houses. Regions of slabs and panels without this share one of the colours of `walls.tower`.
 * roof.old: { share, most, flat }: some of the houses up to `most` metres high have a roof in one of these colours: in Korea the green coat against rain, seen on what was built before the nineties, hardly ever on blocks of flats.
 * roof.curved: tiled roofs that bend upwards, as in "korea", "china" or "japan"; steep: how much steeper than usual; hip: share of pitched roofs that slope on all four sides; reach: metres that the roof stands out; cover: "rows" of round tiles, or "thatch". pitched: 2 leaves nothing to chance.
 * rise: metres; houses whose height nobody knows are about this high.
 * What an entry can say; whatever it leaves out comes from here. All shares are 0 to 1. In lists of colours a colour that comes twice is twice as common.
 * walls, faces: for houses, flats, towers (flats above 28 m) and offices.
 */
const PLAIN = {
  walls: {
    house: ["#cfc8bb", "#d8d3c8", "#bfb29d", "#8d6654", "#7b5547", "#c4ae95", "#b9b8b3", "#d0b27c", "#a9b8b4", "#86594a", "#d9c7a0", "#b98d74", "#b4c0a4"],
    flats: ["#c6c2b9", "#b5b1a9", "#d0ccc4", "#ada496", "#9c9385", "#bcb3a3", "#a3a6a7", "#8b6152", "#8d8b86", "#cdb98f", "#7c5347", "#b9c3c2", "#d8c9ab", "#977062"],
    tower: ["#c6c2b9", "#b5b1a9", "#d0ccc4", "#ada496", "#bcb3a3", "#a3a6a7"],
    office: ["#a9a59c", "#8f8c85", "#b9b5ab", "#7f776c", "#9f9482", "#74797c", "#c3bfb6", "#735045", "#5e6164", "#c7ad84", "#93a3a6", "#94695a"],
  },
  faces: { house: FACE.house, flats: FACE.flats, tower: FACE.flats, office: FACE.office },
  offices: 0.5, glass: 1, // how many of the unknown larger houses are offices; how common glass towers are
  party: false, // houses stand wall to wall, and those walls have no windows
  roof: { flat: ["#8b8881", "#77756f", "#a09c94", "#62615d", "#8a6f5e", "#918b80", "#c9c7c0", "#4c4e53", "#6d7f86", "#8d6c5f", "#d6d3cb"], tiles: SLATE, pitched: 0, sloped: 0, metal: false, tin: 0, mansard: 0, parapet: 0.9 },
  /** Shares: of houses with cornices, balconies, iron railings along whole floors, fire escapes, outside stairs, boxes of air conditioners on the wall, awnings; on the roof: chimneys (of houses with a pitched roof), rows of pots, dormers, tanks (of wood or not), dishes, rooms; court: houses around a yard. */
  parts: { cornice: 1, balcony: 0.6, railing: 0, escape: 0, stairs: 0, cooler: 0, awning: 0.55, pots: 0, dormer: 0, tank: 0.12, wooden: 0.5, dish: 0, room: 0, court: 0 },
  /** paved: the ground of a dense town, where houses are higher than `lawns` metres on average; yard: between low houses; alley: colour of small streets; walks: have small streets sidewalks; centre: the line in the middle; soil: the colour of open ground (reflectance) where white houses hide it from the satellite; trees: along large and small streets, and in yards; fill: how much of the gaps becomes car parks and gardens; poles: with wires; open: colour of the ground more than a dozen metres away from any building, where the map says nothing about it (else it is paved like the rest); infill: { share, most, small, large, high, among, seen }: houses in gaps of up to `most` metres to the next street, where at least `among` mapped houses stand around, and the map has none though a town is there; `seen`: only with a picture from the satellite that looks like houses */
  street: { paved: [119, 118, 114], lawns: 5.5, yard: null, alley: null, walks: true, centre: "#c49834", trees: [0.72, 0.72, 1], fill: 1, poles: 0 },
  flora: null, // { palm, fir, slender }: shares; otherwise it depends on the latitude
  signs: null,
  taxi: ["#dfe0de", "#c9a227"], cabs: 0.28,
  prayer: "steeple",
};
const entry = ({ walls, faces, roof, parts, street, signs, ...rest }, base = PLAIN) => ({ ...base, ...rest, walls: { ...base.walls, ...walls }, faces: { ...base.faces, ...faces }, roof: { ...base.roof, ...roof }, parts: { ...base.parts, ...parts }, street: { ...base.street, ...street }, signs: signs === undefined ? base.signs : signs && { ...base.signs, ...signs } });

/**
 * signs: words: what a shop is called when the map has no name; tones: [ground, letters]; font; band: how often a shop has its name above the door; wide: that board spans the whole shop; stack: how full the floors above are with boards;
 * numbers: tower blocks have their number painted on the end wall; column: signs that stick out into the street; roofs: billboards; awning: cloth over the door instead of a board.
 */
const LOUD = [["#d3121f", "#fff"], ["#ffd21a", "#161616"], ["#fff", "#cf1020"], ["#14265c", "#fff"], ["#0b86d6", "#fff"], ["#0b8f4e", "#fff"], ["#ec3f8c", "#fff"], ["#121212", "#e9bd5a"], ["#fff", "#17306e"], ["#0c0d10", "#ffe9c4"], ["#10141b", "#fff"], ["#f26a12", "#fff"], ["#fff", "#141414"], ["#5b2a86", "#fff"]];
const SOBER = [["#17231c", "#e8d9ac"], ["#3a1014", "#f0e3c4"], ["#121a30", "#f2ecdc"], ["#141414", "#e9dcb8"], ["#5d1218", "#fff4dc"], ["#e9e2d2", "#2a2320"], ["#24382f", "#fff"], ["#1b1b1c", "#fff"]];

export const styles = {
  plain: PLAIN,
  korea: entry({
    walls: {
      house: ["#8a5b4a", "#7d5343", "#946652", "#b5a894", "#cfc8ba", "#b3b0a8", "#74493c", "#d9d5cb", "#9b9a96"],
      flats: ["#85584a", "#8f6353", "#c9c3b6", "#b8b5ad", "#d6d2c9", "#c4b69f", "#8f8d89", "#a89a88", "#e0ddd5", "#74706c"],
      tower: ["#dedad0", "#e6e2d9", "#d8d0c0", "#e2ddd0", "#d3cfc8", "#dcd2bd", "#cdd0d0"],
      office: ["#c4c0b6", "#a7a49c", "#d3cfc5", "#8c8a86", "#b7a58c", "#6f7376", "#dcd8ce", "#9c6a55", "#b9bfc0"],
    },
    faces: { house: FACE.villa, flats: FACE.villa, tower: FACE.slab, office: FACE.tile }, offices: 0.45, glass: 0.8,
    roof: { flat: ["#9b9994", "#a9a7a1", "#8b8985", "#b5b3ad", "#7f807f", "#c0beb8"], old: { share: 0.36, most: 17, flat: ["#4a7560", "#56806a", "#3f6a55", "#4f7d63"] }, pitched: 0.16, sloped: 0, metal: true, tiles: ["#46484b", "#3b3d40", "#5a5552", "#7a4238", "#3f6f94"], parapet: 1.1 },
    estates: {
      old: [["#e3ddcf", "#b9ab97"], ["#dfe0dc", "#9aabb3"], ["#e6dccb", "#c0a184"], ["#dadad5", "#a3a79f"], ["#e8e4da", "#8496a6"]],
      modern: [["#e6e6e3", "#5d6167"], ["#dcdcd9", "#6a6c70"], ["#e9e6df", "#8b8780"], ["#d8dadb", "#565b62"], ["#e4e1d9", "#97908a"], ["#efefec", "#5d6167"]],
    },
    parts: { cornice: 0.15, balcony: 0.15, cooler: 0.35, awning: 0.15, tank: 0.5, wooden: 0, room: 0.5, chimney: 0 },
    street: { paved: [128, 126, 121], yard: [118, 114, 102], walks: false, alley: "#626265", centre: "#d8a63a", trees: [0.8, 0.05, 0.3], fill: 0.45, poles: 0.75, open: "#525d3c", infill: { seen: true, among: 7, share: 0.85, most: 11, small: 4.2, large: 6.6, high: 12 } },
    flora: { palm: 0, fir: 0.14, slender: 0.4 }, taxi: ["#b9581c", "#b7babb", "#dfe0de", "#b9581c"],
    signs: { words: ["치킨", "호프", "노래방", "삼겹살", "미용실", "부동산", "약국", "김밥", "PC방", "당구장", "커피", "분식", "세탁소", "학원", "치과", "한의원", "국밥", "곱창", "족발", "안경", "정육점", "피자", "횟집", "헬스", "태권도", "피아노", "편의점", "옷수선", "문구", "꽃집"], tones: LOUD, font: "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif", band: 0.95, wide: true, stack: 0.8, column: 0.6, roofs: 0.12, awning: 0, numbers: true },
  }),
  japan: entry({
    walls: {
      house: ["#dcd9d2", "#e6e3dc", "#cfc9be", "#c9c0b0", "#d9d2c4", "#b9b4aa", "#a89a88", "#8f8982", "#e9e7e2", "#c4bba8", "#6f6a65"],
      flats: ["#d8d5ce", "#e3e0d9", "#c6c1b7", "#b9b0a1", "#cfc6b6", "#a79f94", "#e8e6e1", "#8c7a6b", "#b4b3b0", "#9a6f5a"],
      tower: ["#d5d1c8", "#c9c3b7", "#b7b0a4", "#e0ddd6", "#a69c90"],
      office: ["#c9c7c2", "#b4b2ad", "#dad8d3", "#9b9a97", "#7f8183", "#c2b8a8", "#8e7466", "#e2e0dc", "#5f6265"],
    },
    faces: { house: FACE.tile, flats: FACE.tile, tower: FACE.tile, office: FACE.tile }, offices: 0.55, glass: 0.7,
    roof: { flat: ["#c4c3bf", "#b3b2ae", "#d4d3cf", "#a3a29e", "#8f908f", "#dcdbd8", "#9aa3a0", "#7f8a84"], pitched: 0.62, sloped: 0.12, tiles: ["#4a4d52", "#565a5e", "#3f4247", "#5f5a55", "#6b5548", "#50585f", "#6f7478"], parapet: 0.8 },
    parts: { cornice: 0, balcony: 0.9, cooler: 0.5, awning: 0.15, stairs: 0.4, tank: 0.14, wooden: 0, room: 0.25, chimney: 0 },
    street: { paved: [126, 126, 124], yard: [116, 116, 108], walks: false, alley: "#68696b", centre: "#d9d7ce", trees: [0.6, 0.02, 0.4], fill: 0.35, poles: 1, infill: { among: 5, share: 0.92, most: 17, small: 3.7, large: 6.4, high: 9 } },
    flora: { palm: 0, fir: 0.12, slender: 0.25 }, taxi: ["#101418", "#1c2b22", "#101418", "#c9a227", "#dfe0de"],
    signs: { words: ["居酒屋", "カラオケ", "ラーメン", "くすり", "カフェ", "焼肉", "寿司", "本", "古着", "ゲーム", "美容室", "ネイル", "まんが喫茶", "占い", "整体", "酒場", "定食", "そば", "もつ鍋", "バー", "歯科", "英会話", "めがね", "靴", "質", "焼鳥", "珈琲", "中華", "ビリヤード", "個室", "食べ放題", "24時間", "三階", "地下一階"], tones: LOUD, font: "'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic', sans-serif", band: 0.85, wide: false, stack: 0.35, column: 0.8, roofs: 0.3, awning: 0.1 },
  }),
  newyork: entry({
    walls: {
      house: ["#8a4a38", "#7a4334", "#96573f", "#6b3f33", "#a5684c", "#b99a78", "#8a4a38"],
      flats: ["#8a4a38", "#7a4334", "#96573f", "#6b3f33", "#a56a50", "#b59673", "#c9b797", "#cfc8ba", "#8a4a38", "#9c5b45", "#74665a"],
      tower: ["#a5735a", "#b99a78", "#c4ab86", "#8f5a47", "#d3cbbb", "#b7ab98", "#9c6650", "#c9bda6"],
      office: ["#c6b594", "#b7a68a", "#cfc4ae", "#a8967c", "#b5b0a5", "#8f7a66", "#a39c90", "#d6cfbf", "#8a5a47"],
    },
    faces: { house: FACE.sash, flats: FACE.sash, tower: FACE.sash, office: FACE.office }, offices: 0.4, glass: 0.8, party: true,
    roof: { flat: ["#5a5a5a", "#6b6a68", "#8d8c89", "#b9b9b6", "#4a4a4b", "#7a7873", "#c9c9c6", "#64605a"], pitched: 0, sloped: 0, parapet: 1.1 },
    parts: { cornice: 1, balcony: 0.05, escape: 0.85, awning: 0.35, tank: 0.6, wooden: 1, room: 0.8 },
    street: { paved: [116, 115, 112], yard: [104, 106, 88], centre: "#d8a02a", trees: [0.3, 0.55, 0.8], fill: 0.45 },
    taxi: ["#e0a106"], cabs: 0.8, flora: { palm: 0, fir: 0.03, slender: 0.4 },
    signs: { words: ["DELI", "PIZZA", "LAUNDROMAT", "NAILS", "LIQUOR", "BAGELS", "PHARMACY", "BARBER", "COFFEE", "TATTOO", "DINER", "HARDWARE", "FLOWERS", "BAR", "BODEGA", "TAILOR", "BOOKS", "THRIFT"], tones: [...SOBER, ["#b3121d", "#fff"], ["#0f5132", "#fff"], ["#123a7a", "#fff"], ["#e2b112", "#161616"], ["#f3efe4", "#b3121d"]], font: "'Helvetica Neue', Arial, sans-serif", band: 0.9, wide: true, stack: 0.03, column: 0.12, roofs: 0.05, awning: 0.45 },
  }),
  paris: entry({
    walls: {
      house: ["#e0d5bd", "#d9ccb1", "#e6dcc7", "#d3c4a6", "#ddd2bb"],
      flats: ["#e2d6bd", "#dccfb3", "#e7ddc8", "#d5c7aa", "#e0d5c0", "#d9ccb1", "#e9e1d0", "#cfc2a8"],
      tower: ["#d5d0c5", "#c9c3b6", "#dedad0", "#bdb6a8"],
      office: ["#ddd1b9", "#d3c7ae", "#e3dac6", "#cabfa8", "#b9b3a6"],
    },
    faces: { house: FACE.stone, flats: FACE.stone, tower: FACE.flats, office: FACE.stone }, offices: 0.06, glass: 0.25, party: true,
    roof: { flat: ["#8d979e", "#98a2a8", "#7f8a92", "#a3abb0", "#b9b6ad"], tiles: ["#667a90", "#70859a", "#5b6f86", "#7b8fa2", "#505f70"], metal: true, pitched: 0.3, sloped: 1, mansard: 1, parapet: 0.6 },
    parts: { cornice: 1, balcony: 0, railing: 1, awning: 0.7, pots: 1, dormer: 1, tank: 0, room: 0 },
    street: { paved: [142, 138, 128], yard: [112, 114, 92], centre: "#dcdad2", trees: [0.95, 0.1, 0.5], fill: 0.4 },
    flora: { palm: 0, fir: 0.02, slender: 0.3 }, taxi: ["#0e0f12", "#2b2e32", "#dfe0de"],
    signs: { words: ["BOULANGERIE", "CAFÉ", "BRASSERIE", "TABAC", "PHARMACIE", "FROMAGERIE", "LIBRAIRIE", "COIFFEUR", "BISTROT", "PRESSING", "FLEURISTE", "BOUCHERIE", "CAVE À VINS", "PÂTISSERIE", "OPTICIEN", "HÔTEL", "TRAITEUR", "ÉPICERIE"], tones: SOBER, font: "Didot, 'Bodoni 72', Georgia, 'Times New Roman', serif", band: 0.95, wide: true, stack: 0, column: 0.04, roofs: 0, awning: 0.4, cloth: [[122, 26, 32], [122, 26, 32], [30, 60, 44], [28, 40, 78], [196, 178, 140]] },
  }),
  marrakech: entry({
    walls: {
      house: ["#c48a6a", "#bd8061", "#cb9674", "#b87a5b", "#c99a7c", "#d0a283", "#b57355"],
      flats: ["#c88f70", "#c08465", "#d09c7d", "#ba7c5e", "#d3a78b", "#c48a6a"],
      tower: ["#c99476", "#c08465", "#d3a78b"], office: ["#cb9576", "#c08465", "#d6ad92", "#b87a5b"],
    },
    faces: { house: FACE.mud, flats: FACE.tropic, tower: FACE.tropic, office: FACE.tropic }, offices: 0.1, glass: 0,
    roof: { flat: ["#c9a187", "#bf9478", "#d3b49d", "#b98b6f", "#c4a891", "#ad8a72", "#d9c2ae"], pitched: 0, sloped: 0, parapet: 1.2 },
    parts: { cornice: 0.2, balcony: 0.3, awning: 0.2, tank: 0.1, wooden: 0, dish: 0.8, room: 0.9, court: 0.75, cooler: 0.15 },
    street: { paved: [178, 146, 120], yard: [176, 146, 118], alley: "#a98d76", walks: false, centre: "#dcdad2", trees: [0.6, 0.04, 0.12], fill: 0.12, infill: { share: 0.97, most: 26, small: 3.5, large: 8, tight: 0.78, high: 11 } },
    flora: { palm: 0.72, fir: 0.05, slender: 0.1 }, taxi: ["#cbb38a"], prayer: "square",
    signs: { words: ["مقهى", "CAFÉ", "صيدلية", "مطعم", "RIAD", "مخبزة", "HAMMAM", "بقالة", "ÉPICES", "حلاق", "TAPIS", "جزارة"], tones: [["#f1ead8", "#7a2f1c"], ["#1d5a3c", "#fff"], ["#f1ead8", "#1d4a7a"], ["#7a2f1c", "#f4e6cc"], ["#1d4a7a", "#fff"]], font: "'Geeza Pro', 'Noto Sans Arabic', Arial, sans-serif", band: 0.55, wide: false, stack: 0, column: 0.03, roofs: 0, awning: 0.5, cloth: [[176, 120, 70], [120, 60, 40], [70, 96, 70]] },
  }),
};

const { korea, japan, newyork, paris, marrakech } = styles;
const LATIN = "'Helvetica Neue', Arial, sans-serif", PAINTED = [["#c8202a", "#fff"], ["#1c4fa0", "#fff"], ["#f4efe2", "#1c3f7a"], ["#0f7a4a", "#fff"], ["#f2c21a", "#20201e"], ["#f4efe2", "#b3121d"], ["#e0671a", "#fff"], ["#202226", "#f3d27a"]];
const CREAM = ["#e3d8c0", "#d9ccb0", "#e8dfcc", "#d2c3a5", "#dccdae"], GREY = ["#c9c6bf", "#b8b5ae", "#d6d3cc", "#a8a59f", "#c0b9ab"], BRICK = ["#8a4a38", "#96573f", "#7a4334", "#a5684c", "#8d5240"];

// The countries, one below the other in families: most differ from their neighbours in colours, roofs and the writing on their shops.
Object.assign(styles, {
  // East and South-East Asia
  china: entry({
    walls: { house: ["#c9c4ba", "#b9b3a8", "#d6d1c6", "#a89c8c", "#9a6a55", "#cfc3ad"], flats: ["#d3c9b6", "#c8bfae", "#dcd6ca", "#c4a98f", "#b98a72", "#cfcac0", "#d9c3a5"], tower: ["#d6c8b0", "#cdb79a", "#dcd6cb", "#c9a48a", "#e0dbd0", "#c4bfb5"], office: ["#c6c3bc", "#b0aeaa", "#d6d3cc", "#8f9699", "#cbb9a0"] },
    faces: { house: FACE.villa, flats: FACE.panel, tower: FACE.slab, office: FACE.tile }, offices: 0.4,
    roof: { flat: ["#a9a69f", "#98958e", "#b8b4aa", "#8a8781", "#8f5f50", "#7f8a86"], tiles: ["#5a5e62", "#6b6d6e", "#8a5244", "#4c5054", "#3f6f94"], pitched: 0.45, sloped: 0.15 },
    parts: { cornice: 0.2, balcony: 0.4, cooler: 0.7, awning: 0.1, tank: 0.2, wooden: 0, room: 0.4, chimney: 0 },
    street: { paved: [132, 129, 122], yard: [126, 120, 104], centre: "#d8a63a", trees: [0.95, 0.5, 0.5], fill: 0.6, infill: { among: 5, share: 0.75, most: 16, small: 5, large: 10, high: 20 } }, taxi: ["#2c6a49", "#c9a227", "#1f5fa0", "#c8202a"], flora: { palm: 0, fir: 0.08, slender: 0.4 },
    signs: { words: ["火锅", "药店", "超市", "面馆", "理发", "烟酒", "水果", "宾馆", "小吃", "手机", "银行", "饺子", "茶", "烧烤", "五金", "服装", "牙科", "快餐", "网吧", "便利店", "奶茶", "眼镜"], tones: [["#c8202a", "#ffe28a"], ["#c8202a", "#fff"], ["#d8a21a", "#a01018"], ["#1c4fa0", "#fff"], ["#0f7a4a", "#fff"], ["#f4efe2", "#c8202a"], ["#202226", "#f3d27a"]], font: "'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif", band: 0.95, wide: true, stack: 0.22, column: 0.15, roofs: 0.15, awning: 0.1 },
  }),
});
styles.beijing = entry({ walls: { house: ["#8f8d88", "#9b9891", "#85827c", "#a8a49a"] }, roof: { pitched: 0.95, tiles: ["#5c5f61", "#66696a", "#54575a", "#6f7170"] } }, styles.china);
styles.hongkong = entry({
  walls: { flats: ["#d9cdbb", "#c9d2cc", "#e0d2c4", "#d6c2b4", "#c4cfd4", "#dcd7cb", "#cbb9a6"], tower: ["#dccfbf", "#cdd6d0", "#e2d4c8", "#d8c4b6", "#c8d2d8", "#e2ddd2"], office: ["#c3c1bb", "#aeb4b6", "#d3cec4"] },
  faces: { house: FACE.tropic, flats: FACE.tropic, tower: FACE.panel }, parts: { cooler: 0.95, balcony: 0.2 }, street: { trees: [0.3, 0.08, 0.6], infill: null, centre: "#d9d7ce" }, taxi: ["#a8201c"], cabs: 0.6, flora: { palm: 0.25, fir: 0, slender: 0.2 },
  signs: { words: ["茶餐廳", "藥房", "海鮮", "酒家", "當押", "金行", "麻雀", "冰室", "燒臘", "粥麵", "涼茶", "髮廊", "時裝", "足浴", "餅店", "地產", "跌打", "五金"], tones: LOUD, font: "'PingFang HK', 'PingFang TC', 'Noto Sans HK', sans-serif", stack: 0.45, column: 0.85, roofs: 0.2 },
}, styles.china);
styles.taiwan = entry({ walls: { flats: ["#cfc9bd", "#b9b3a6", "#d9d2c4", "#a89584", "#9fa39f", "#c4b7a2"] }, faces: { house: FACE.tile, flats: FACE.tile, tower: FACE.tile }, roof: { tin: 0.3, tiles: ["#3f7a5c", "#a04a3c", "#4a7f96", "#8d9496"] }, street: { poles: 0.4, infill: null }, taxi: ["#e2b112"], signs: { words: ["牛肉麵", "藥局", "早餐", "便當", "機車", "眼科", "珍珠奶茶", "火鍋", "檳榔", "書局", "髮型", "旅社", "滷肉飯", "診所"], stack: 0.6, column: 0.75 } }, styles.hongkong);
styles.thailand = entry({
  walls: { house: ["#dcd3c0", "#c9d0c4", "#d8c6a4", "#cfc7b8", "#e2dccd", "#b9c4c8"], flats: ["#d6cdba", "#c4bfb3", "#dcc9a8", "#c9d3d0", "#d9b9a4", "#b8b2a4", "#e0dacb"], tower: ["#dcd6ca", "#cfc8b9", "#e2ddd3", "#c4c8c8"], office: ["#c9c4b9", "#b3b0a8", "#d6cfbf", "#a3adb0"] },
  faces: { house: FACE.tropic, flats: FACE.tropic, tower: FACE.flats, office: FACE.tile }, offices: 0.3,
  roof: { flat: ["#a8a49b", "#94908a", "#b9b3a7", "#83807a", "#a3968a"], tiles: ["#9a5340", "#7d8a8f", "#4d7f74", "#a86a4a", "#8f9698", "#3f6f94"], pitched: 0.65, sloped: 0, tin: 0.45 },
  parts: { cornice: 0.1, balcony: 0.5, cooler: 0.5, awning: 0.5, tank: 0.3, wooden: 0, dish: 0.2, room: 0.5, chimney: 0 },
  street: { paved: [130, 125, 114], yard: [104, 112, 78], walks: false, centre: "#d9d7ce", trees: [0.4, 0.15, 1], fill: 0.5, poles: 0.95 }, flora: { palm: 0.35, fir: 0, slender: 0.15 }, taxi: ["#d6468c", "#2c8a4a", "#e2b112"], prayer: "minaret",
  signs: { words: ["ร้านอาหาร", "ก๋วยเตี๋ยว", "กาแฟ", "ร้านยา", "ซักรีด", "นวดไทย", "ตัดผม", "มือถือ", "ทอง", "ผลไม้", "7 วัน", "คลินิก"], tones: PAINTED, font: "Thonburi, 'Noto Sans Thai', sans-serif", band: 0.95, wide: true, stack: 0.3, column: 0.35, roofs: 0.2, awning: 0.3, cloth: [[60, 110, 80], [60, 90, 140], [176, 70, 50]] },
});
styles.vietnam = entry({
  walls: { house: ["#dcc27e", "#c9d3c0", "#d9a98a", "#b9ccd0", "#e2dcc9", "#d8cf9a", "#cfa6a0"], flats: ["#dcc27e", "#c4d0c0", "#d9b08f", "#b4c8cc", "#e0dac6", "#d2c894", "#c99c90"] }, party: true, roof: { tiles: ["#9a5340", "#a86a4a", "#7f8a8c", "#8c4a3a"], pitched: 0.35, tin: 0.4 }, taxi: ["#dfe0de", "#1f8a58"],
  signs: { words: ["PHỞ", "CÀ PHÊ", "NHÀ THUỐC", "BÁNH MÌ", "BIA HƠI", "CƠM TẤM", "TẠP HÓA", "VÀNG BẠC", "ĐIỆN THOẠI", "CẮT TÓC", "KHÁCH SẠN", "BÚN CHẢ"], font: LATIN, stack: 0.4 },
}, styles.thailand);
styles.philippines = entry({ roof: { tiles: ["#8d9698", "#9a5340", "#4d7f74", "#7a4a3c", "#a3a9aa"], tin: 0.75, pitched: 0.7 }, taxi: ["#dfe0de"], signs: { words: ["SARI-SARI", "BAKERY", "BOTIKA", "PAWNSHOP", "LECHON", "WATER REFILLING", "SALON", "HARDWARE", "CARINDERIA", "LAUNDRY"], font: LATIN }, prayer: "campanile" }, styles.thailand);
styles.indonesia = entry({ walls: { house: ["#dcd3c0", "#cfd6c4", "#e0cfa8", "#d6b9a0", "#e4decf", "#b9cbc0"] }, roof: { tiles: ["#9c5239", "#a65c40", "#8c4a34", "#7d4636", "#a86a4a"], pitched: 0.92, sloped: 0.6, tin: 0.15 }, taxi: ["#4a8fb8", "#dfe0de"], signs: { words: ["WARUNG", "APOTEK", "BAKSO", "KOPI", "LAUNDRY", "PULSA", "SALON", "NASI GORENG", "TOKO", "MASJID", "SATE", "BENGKEL"], font: LATIN, stack: 0.12, column: 0.1 } }, styles.thailand);
styles.singapore = entry({ walls: { flats: ["#e2ddd2", "#d6cfc2", "#dcc9b4", "#cfd6d6"], tower: ["#e6e2da", "#dcd6cc", "#dcc6b4", "#cfd8dc", "#e0d2c0"] }, faces: { flats: FACE.shutters, tower: FACE.panel }, street: { walks: true, poles: 0, trees: [1, 0.9, 1], fill: 0.8, paved: [122, 124, 112] }, roof: { tin: 0, tiles: ["#9c5239", "#a65c40", "#8c4a34"], pitched: 0.8, sloped: 0.4 }, glass: 1.2, taxi: ["#2a62a8", "#e2b112", "#dfe0de"], signs: { words: ["KOPITIAM", "CLINIC", "BAKERY", "SALON", "MINIMART", "TAILOR", "CAFÉ", "DENTAL"], font: LATIN, stack: 0.05, column: 0.05 } }, styles.thailand);

// South Asia
styles.india = entry({
  walls: { house: ["#d9c9a8", "#c9b99c", "#b9c9c4", "#d9b28c", "#c4a58a", "#dcd6c4", "#a87a62", "#cfc08a", "#b0b9a4"], flats: ["#d6c6a6", "#c8b79c", "#d9cdb6", "#c4a98c", "#b8c0b8", "#d9b796", "#cfc7b4", "#b59a84"], tower: ["#dcd0ba", "#d2c4aa", "#c9beac", "#e0d8c8", "#c9a98e"], office: ["#c9bfac", "#b3aa9a", "#d6ccb8", "#a89a88"] },
  faces: { house: FACE.tropic, flats: FACE.tropic, tower: FACE.tropic, office: FACE.tropic }, offices: 0.25, glass: 0.4,
  roof: { flat: ["#b0a595", "#9f9486", "#beb3a2", "#94897c", "#a89078", "#8a8178"], pitched: 0.06, sloped: 0, tin: 0.16, tiles: ["#8f9698", "#7f8a8c", "#9a6a50", "#5f86a0"], parapet: 1.1 },
  parts: { cornice: 0.2, balcony: 0.6, cooler: 0.3, awning: 0.4, tank: 0.75, wooden: 0, dish: 0.35, room: 0.8, chimney: 0 },
  street: { paved: [150, 136, 114], yard: [146, 132, 102], alley: "#86796a", walks: false, centre: "#d9d7ce", trees: [0.55, 0.25, 0.8], fill: 0.3, poles: 0.7 }, flora: { palm: 0.16, fir: 0, slender: 0.15 }, taxi: ["#c79a1c", "#dfe0de", "#2c6a49"], prayer: "minaret",
  signs: { words: ["MEDICAL", "चाय", "MOBILE", "मिठाई", "HOTEL", "दवाई", "TAILORS", "किराना", "JEWELLERS", "ढाबा", "SAREES", "STATIONERY", "ELECTRICALS", "पान", "SALON"], tones: PAINTED, font: "'Kohinoor Devanagari', 'Noto Sans Devanagari', Arial, sans-serif", band: 0.9, wide: true, stack: 0.35, column: 0.12, roofs: 0.18, awning: 0.4, cloth: [[60, 90, 140], [176, 110, 50], [150, 50, 50]] },
});
styles.jaipur = entry({ walls: { house: ["#c98a70", "#d09a80", "#c07f66", "#d6a68e"], flats: ["#c98a70", "#d09a80", "#c48570", "#dab09a"], office: ["#cc9078", "#d6a68e"] } }, styles.india);
styles.jodhpur = entry({ walls: { house: ["#8fa9cc", "#a3b8d4", "#7f9cc4", "#c9c0b0", "#b4c4d8", "#94abcb"], flats: ["#9db3d0", "#c9b79c", "#8aa4c8"] } }, styles.india);
styles.kathmandu = entry({ walls: { house: [...BRICK, "#d9b28c", "#c9c0a8"], flats: [...BRICK, "#d6c08f", "#b9c4b8"] }, faces: { house: FACE.bare, flats: FACE.tropic } }, styles.india);

// The Middle East and North Africa
styles.arabia = entry({
  walls: { house: ["#dccdb0", "#d2c2a4", "#e4d8c0", "#c9b795", "#e0d2b6"], flats: ["#ddcfb4", "#d0c0a2", "#e4dac4", "#c6b696", "#d9c9ac"], tower: ["#dcd0ba", "#d0c3ab", "#e2dacb", "#c9c4ba"], office: ["#d3c7b0", "#c2b7a2", "#ddd3c0", "#b0aca4"] },
  faces: { house: FACE.mud, flats: FACE.shutters, tower: FACE.flats, office: FACE.office }, offices: 0.35, glass: 1.2,
  roof: { flat: ["#cdc0a8", "#bfb299", "#d8ccb6", "#b3a68e"], pitched: 0, sloped: 0, parapet: 1.2 },
  parts: { cornice: 0.2, balcony: 0.3, cooler: 0.6, awning: 0.2, tank: 0.6, wooden: 0, dish: 0.7, room: 0.7, chimney: 0, court: 0.15 },
  street: { paved: [178, 162, 134], yard: [186, 168, 136], alley: "#9c8f7a", walks: true, centre: "#e2dfd4", trees: [0.6, 0.08, 0.2], fill: 0.35, infill: { share: 0.6, most: 11, small: 4.5, large: 8, high: 13 } }, flora: { palm: 0.75, fir: 0, slender: 0.1 }, taxi: ["#dfe0de", "#d8c9a0"], prayer: "minaret",
  signs: { words: ["صيدلية", "مطعم", "بقالة", "مقهى", "خياط", "مخبز", "جوالات", "حلاق", "عطور", "مغسلة", "ذهب", "مكتبة"], tones: PAINTED, font: "'Geeza Pro', 'Noto Sans Arabic', Arial, sans-serif", band: 0.9, wide: true, stack: 0.15, column: 0.05, roofs: 0.08, awning: 0.1, cloth: [[60, 90, 110], [150, 110, 60]] },
});
styles.maghreb = entry({ walls: { house: ["#e2dccf", "#d9d0be", "#ece7dc", "#d3c4a8", "#dccab0"], flats: ["#e2dccf", "#d8cdb8", "#e8e2d6", "#d6c2a4"], tower: ["#e2dccf", "#d9cfbd"], office: ["#d9d0be", "#c9bfac", "#e4ddd0"] }, faces: { flats: FACE.shutters }, roof: { flat: ["#cbbfae", "#d8cebf", "#bcae9b", "#c4a891"] }, street: { paved: [164, 150, 128], yard: [150, 140, 104], fill: 0.3, infill: { share: 0.8, most: 14, small: 4, large: 8, high: 11 } }, taxi: ["#c8202a", "#2a62a8", "#cbb38a"] }, marrakech);
styles.casablanca = entry({ walls: { house: ["#ece8de", "#e2dccf", "#f0ece4"], flats: ["#ece8de", "#e4ded2", "#f0ece4", "#dcd2c0"], tower: ["#e8e3d8"] }, taxi: ["#c8202a"] }, styles.maghreb);
styles.chefchaouen = entry({ walls: { house: ["#8fb0d6", "#a6c0de", "#7da2cf", "#c4d2e2", "#e2e4e4"], flats: ["#a6c0de", "#d8dee4"] }, roof: { tiles: CLAY, pitched: 0.6 } }, styles.maghreb);
styles.egypt = entry({ walls: { house: ["#a86a4c", "#b07a5a", "#9c5f45", "#c4a583", "#b98d6a"], flats: ["#a86a4c", "#b07a5a", "#c9b08c", "#bfa27c", "#a3664a", "#cdbb98"], tower: ["#c9b594", "#bda683", "#b3835f", "#d3c4a6"] }, faces: { house: FACE.bare, flats: FACE.bare, tower: FACE.tropic, office: FACE.tropic }, roof: { flat: ["#a89a84", "#b5a68e", "#988a75", "#8f8270"] }, street: { paved: [156, 140, 114], fill: 0.15, trees: [0.35, 0.05, 0.1], infill: { share: 0.92, most: 20, small: 4, large: 8, high: 22 } }, parts: { balcony: 0.6, dish: 0.95 }, taxi: ["#dfe0de"] }, styles.arabia);
styles.levant = entry({ walls: { house: ["#e0d2b4", "#d8c8a8", "#e6dabf", "#d2c09c"], flats: ["#e0d2b4", "#d9caac", "#e6dcc4", "#d0be9a"], tower: ["#dfd3ba", "#e4dac6"], office: ["#dccdae", "#cfc0a2"] }, faces: { house: FACE.stone, flats: FACE.stone }, parts: { dish: 0.5, tank: 0.7, court: 0 }, street: { paved: [168, 156, 132], yard: [150, 142, 106], trees: [0.5, 0.2, 0.6] }, flora: { palm: 0.15, fir: 0.3, slender: 0.4 } }, styles.arabia);
styles.telaviv = entry({ walls: { flats: ["#e8e4da", "#ddd6c8", "#efebe2", "#d3cbbb"], house: ["#e8e4da", "#ddd6c8"] }, faces: { house: FACE.flats, flats: FACE.flats }, parts: { balcony: 0.85 }, signs: { words: ["קפה", "מאפייה", "בית מרקחת", "פלאפל", "מספרה", "חומוס", "אופטיקה", "ספרים"], font: "'Arial Hebrew', 'Noto Sans Hebrew', Arial, sans-serif" } }, styles.levant);
styles.iran = entry({ walls: { house: ["#cdb58f", "#c2a981", "#d6c3a2", "#b89c76"], flats: ["#d3c4a8", "#c9b797", "#ddd2bc", "#b9a68a", "#c0a27e"], tower: ["#d9cfbd", "#cdc0a9", "#e0d9cc"] }, parts: { court: 0.4, dish: 0.3 }, street: { trees: [0.95, 0.45, 0.5] }, flora: { palm: 0, fir: 0.2, slender: 0.5 }, prayer: "pencil", domes: [72, 142, 156], taxi: ["#e2b112", "#2c8a4a"] }, styles.arabia);
styles.turkey = entry({
  walls: { house: ["#ddcfb8", "#d9b9a0", "#c9c4b6", "#e2d8c4", "#d3a98e", "#c4ccc8"], flats: ["#d9cdb6", "#dcb9a0", "#cfd0c6", "#e2d9c8", "#d3b08f", "#c9bfae", "#d9c79a"], tower: ["#dcd3c4", "#d0c4b2", "#d9bba6"], office: ["#cdc5b7", "#bab3a6", "#dbd3c5"] },
  faces: { house: FACE.flats, flats: FACE.flats, office: FACE.office }, offices: 0.25, glass: 0.5, party: true,
  roof: { tiles: ["#a25c42", "#ad6749", "#94523b", "#a86a50"], flat: ["#a79f93", "#95908a", "#b5ada0"], pitched: 0.9, sloped: 0.8 }, parts: { cornice: 0.4, balcony: 0.7, cooler: 0.3, awning: 0.4, dish: 0.5, tank: 0.1, wooden: 0, chimney: 0.5 },
  street: { paved: [136, 130, 118], yard: [118, 118, 86], centre: "#dcdad2", trees: [0.6, 0.15, 0.7], fill: 0.4 }, flora: { palm: 0.03, fir: 0.22, slender: 0.4 }, taxi: ["#e2b112"], prayer: "pencil",
  signs: { words: ["LOKANTA", "ECZANE", "KEBAP", "BAKKAL", "KUAFÖR", "FIRIN", "ÇAY", "KASAP", "MARKET", "BERBER", "KİTABEVİ", "BALIK"], tones: PAINTED, font: LATIN, band: 0.95, wide: true, stack: 0.18, column: 0.2, roofs: 0.05, awning: 0.3, cloth: [[150, 40, 44], [40, 70, 110], [60, 96, 70]] },
});

// Europe
const SOUTH = { tiles: ["#a3603f", "#b06e4c", "#96573c", "#ac7a58", "#9c6a4c"], flat: ["#b0a797", "#a39a8b", "#bdb4a4", "#96604a"] };
styles.italy = entry({
  walls: { house: ["#d9b483", "#d2a06f", "#e0c8a0", "#cf9a78", "#dcc4a4", "#c98f6a", "#e6d8bc"], flats: ["#d9b483", "#d3a274", "#e2cba6", "#cc9676", "#dcc09a", "#c78d68", "#e6d9c0", "#d6b08a"], tower: ["#d9c9ae", "#cdbba0", "#dcb894"], office: ["#d6c4a4", "#c9b491", "#e0d2b8", "#c9a07c"] },
  faces: { house: FACE.shutters, flats: FACE.shutters, tower: FACE.shutters, office: FACE.shutters }, offices: 0.12, glass: 0.2, party: true,
  roof: { ...SOUTH, pitched: 0.95, sloped: 0.92 }, parts: { cornice: 0.9, balcony: 0.18, cooler: 0.12, awning: 0.35, dish: 0.25, tank: 0, chimney: 0.55 },
  street: { paved: [148, 138, 120], yard: [116, 116, 82], centre: "#dcdad2", trees: [0.45, 0.08, 0.7], fill: 0.35 }, flora: { palm: 0.04, fir: 0.3, slender: 0.45 }, taxi: ["#dfe0de"], prayer: "campanile",
  signs: { words: ["BAR", "TRATTORIA", "FARMACIA", "GELATERIA", "PIZZERIA", "PANIFICIO", "TABACCHI", "LIBRERIA", "ENOTECA", "MACELLERIA", "OTTICA", "ALIMENTARI"], tones: SOBER, font: "Optima, Georgia, serif", band: 0.85, wide: false, stack: 0, column: 0.12, roofs: 0, awning: 0.35, cloth: [[120, 40, 36], [44, 78, 58], [206, 190, 156], [170, 120, 60]] },
});
styles.bologna = entry({ walls: { flats: ["#c47a56", "#cf8a62", "#b96c4c", "#d6a070"], house: ["#c47a56", "#cf8a62", "#d6a070"] } }, styles.italy);
styles.venice = entry({ walls: { flats: ["#c98566", "#d9b08a", "#c47860", "#dcc4a0", "#b98a72", "#e0d2b8"], house: ["#c98566", "#d9b08a", "#dcc4a0"] }, street: { alley: "#a09684", trees: [0, 0, 0.3], fill: 0.2 } }, styles.italy);
styles.spain = entry({ walls: { house: ["#e4d8c0", "#dcc8a4", "#ece4d4", "#d3b48c", "#d9c2a0"], flats: ["#dccaa8", "#d0b48e", "#e4d8c2", "#c4a07c", "#d9c4a0", "#b98668", "#e8e0d0"], tower: ["#d3b898", "#c49a7c", "#dcd0bc", "#b9806a"] }, parts: { balcony: 0.55, railing: 0.35, cooler: 0.25 }, taxi: ["#dfe0de"], signs: { words: ["BAR", "FARMACIA", "PANADERÍA", "FRUTERÍA", "TAPAS", "ESTANCO", "PELUQUERÍA", "LIBRERÍA", "CERVECERÍA", "ÓPTICA", "MERCADO", "ZAPATERÍA"], font: LATIN } }, styles.italy);
styles.barcelona = entry({ walls: { flats: ["#d9c6a2", "#cfae84", "#e0d2b6", "#c99a78", "#dcbf98", "#c4b090"] }, roof: { flat: ["#a8705a", "#b5a38c", "#a08c7a", "#bdb0a0", "#9c6a56", "#a39a8c"], pitched: 0.1, sloped: 0.08 }, parts: { railing: 0.7, balcony: 0.3, cornice: 1, room: 0.5, dish: 0.3 }, street: { trees: [0.95, 0.6, 0.6] }, flora: { palm: 0.08, fir: 0.02, slender: 0.25 }, taxi: ["#0d0e10"] }, styles.spain);
styles.andalusia = entry({ walls: { house: ["#f0ece2", "#e8e2d4", "#f2efe8", "#ece2cc"], flats: ["#ece6da", "#f0ece2", "#e0cfa8", "#e4dccb"] }, roof: { pitched: 0.7, sloped: 0.4 }, flora: { palm: 0.25, fir: 0.15, slender: 0.3 } }, styles.spain);
styles.lisbon = entry({ walls: { flats: ["#e6dcc4", "#d9b98a", "#d6a08c", "#c4d0d0", "#e8e2d4", "#dcc08a", "#a9bfc4"], house: ["#ece6d8", "#e0c79a", "#d9ab94", "#e8e2d4"] }, faces: { flats: FACE.stone, house: FACE.shutters }, parts: { railing: 0.4 }, taxi: ["#16281f", "#cbb38a"], signs: { words: ["PASTELARIA", "CAFÉ", "FARMÁCIA", "TALHO", "TASCA", "PADARIA", "LIVRARIA", "SAPATARIA", "MERCEARIA", "BARBEARIA"] } }, styles.spain);
styles.greece = entry({ walls: { house: ["#ece6da", "#e4dcca", "#f0ece2", "#dccbac"], flats: ["#e2dacb", "#d6cdbd", "#e8e2d6", "#d9c4a2", "#ccc6ba"], tower: ["#dcd6ca"] }, faces: { house: FACE.shutters, flats: FACE.flats }, roof: { ...SOUTH, flat: ["#bdb7ab", "#aca69b", "#cbc5b9"], pitched: 0.4, sloped: 0.1 }, parts: { balcony: 0.95, tank: 0.5, wooden: 0, room: 0.6, dish: 0.3, cooler: 0.4 }, taxi: ["#e2b112"], signs: { words: ["ΤΑΒΕΡΝΑ", "ΦΑΡΜΑΚΕΙΟ", "ΚΑΦΕ", "ΦΟΥΡΝΟΣ", "ΟΥΖΕΡΙ", "ΒΙΒΛΙΑ", "ΚΡΕΟΠΩΛΕΙΟ", "ΚΟΜΜΩΤΗΡΙΟ", "ΨΑΡΙΑ"], font: LATIN } }, styles.italy);
styles.cyclades = entry({ walls: { house: ["#f6f4ef", "#f2f0ea", "#f8f7f3", "#f0ece4"], flats: ["#f6f4ef", "#f2f0ea"], tower: ["#f2f0ea"], office: ["#f4f2ec"] }, faces: { house: FACE.mud, flats: FACE.mud, office: FACE.mud }, roof: { flat: ["#f6f4ef", "#f2f0ea", "#f8f7f3"], pitched: 0, sloped: 0, parapet: 1.1 }, parts: { balcony: 0, cornice: 0, court: 0.2, tank: 0.03, room: 0.3, dish: 0, cooler: 0 }, street: { soil: [0.19, 0.145, 0.105], paved: [138, 120, 102], yard: [134, 114, 92], alley: "#d6cebf", walks: false, trees: [0.1, 0.02, 0.15], fill: 0.2 }, flora: { palm: 0.2, fir: 0, slender: 0.5 }, domes: [44, 92, 176], prayer: "bare", rise: 5 }, styles.greece);
styles.balkans = entry({ walls: { house: ["#e0d6c2", "#d3c6ae", "#e6dfd0", "#d9b394", "#c9bba0"], flats: ["#d0c8b9", "#c2b8a6", "#ddd6c8", "#d3b498", "#b5aa99"], tower: ["#c9c2b4", "#b9b1a2", "#d6d0c4"] }, faces: { flats: FACE.flats, tower: FACE.panel }, party: false, taxi: ["#dfe0de", "#e2b112"], prayer: "campanile", signs: { words: ["PEKARA", "KAFE", "APOTEKA", "PIVNICA", "MARKET", "FRIZER", "MESARA", "KNJIŽARA"], font: LATIN } }, styles.italy);
styles.france = entry({ walls: { house: ["#e0d6c2", "#d6c8ac", "#e6dfd0", "#cfc0a4", "#dccbae"], flats: ["#dfd3bb", "#d3c4a6", "#e6dccb", "#c9bba0", "#dcc6a6"], tower: ["#d3cdc1", "#c4bdb0", "#dcd6cb"] }, faces: { house: FACE.shutters, flats: FACE.shutters, tower: FACE.panel }, roof: { tiles: ["#5f656c", "#6a7077", "#8a5a46", "#7d5140", "#565b62"], metal: false, mansard: 0, pitched: 0.95, sloped: 0.9 }, parts: { railing: 0.25, dormer: 0, pots: 0, chimney: 0.8 }, street: { lawns: 7.5, paved: [140, 134, 122], yard: [98, 108, 70], fill: 0.7 } }, paris);
styles.provence = entry({ walls: { house: ["#e0c49a", "#d6b084", "#e6d3b0", "#dcb896", "#cfa27c"], flats: ["#dcc09a", "#d3ab80", "#e4d0ac", "#d9b494"] }, roof: SOUTH, flora: { palm: 0.08, fir: 0.3, slender: 0.4 } }, styles.france);
styles.britain = entry({
  walls: { house: [...BRICK, "#a5684c", "#b9a888", "#d9d3c6", "#9c6650", "#c4a583"], flats: [...BRICK, "#b59673", "#a88a68", "#c9b797", "#d6cfc2"], tower: ["#b3aca0", "#c4bdb0", "#9a6a55", "#a8a29a"], office: ["#d0c6b2", "#bfb5a2", "#a5735a", "#a9a59c", "#d8d0c0"] },
  faces: { house: FACE.terrace, flats: FACE.terrace, tower: FACE.panel, office: FACE.terrace }, offices: 0.4, glass: 0.8, party: true,
  roof: { tiles: ["#4c4f54", "#565a5e", "#6b4a3e", "#5f5048", "#44484d"], flat: ["#8b8881", "#77756f", "#9a968e", "#66666a"], pitched: 0.97, sloped: 0.55 }, parts: { cornice: 0.5, balcony: 0.05, awning: 0.12, chimney: 1, pots: 0.6, tank: 0 },
  street: { lawns: 8, paved: [122, 120, 114], yard: [84, 100, 58], centre: "#dcdad2", trees: [0.55, 0.4, 1.3], fill: 0.8 }, flora: { palm: 0, fir: 0.08, slender: 0.3 }, taxi: ["#08080a"], prayer: "steeple",
  signs: { words: ["BAKERY", "FISH & CHIPS", "CHEMIST", "THE CROWN", "BOOKS", "OFF LICENCE", "CAFÉ", "BUTCHER", "BARBER", "NEWSAGENT", "TEA ROOM", "CHARITY SHOP"], tones: SOBER, font: "Georgia, 'Times New Roman', serif", band: 0.97, wide: true, stack: 0, column: 0.12, roofs: 0, awning: 0.1, cloth: [[36, 60, 50], [110, 30, 34], [34, 44, 76]] },
});
styles.scotland = entry({ walls: { house: ["#b9aa92", "#a89a84", "#c9bca4", "#9c8f7c", "#d3cdc0"], flats: ["#b5a68e", "#a39580", "#c4b69e", "#978b78"], office: ["#b9ab93", "#a89a84"] }, parts: { pots: 0.9 } }, styles.britain);
styles.ireland = entry({ walls: { house: [...BRICK, "#e0dace", "#d6cfc0", "#c9b89a", "#a8b4a8", "#d9c08a"] }, taxi: ["#2b2e32", "#dfe0de"] }, styles.britain);
styles.lowlands = entry({ walls: { house: [...BRICK, "#6b4034", "#5e3d34", "#d6cfc2", "#9c6a52"], flats: [...BRICK, "#6b4034", "#4f3a34", "#cfc6b6", "#a87a60", "#7a5242"], tower: ["#b9b2a6", "#a37a64", "#c9c4ba"] }, roof: { tiles: ["#8a4a38", "#96543e", "#54565a", "#7a4638", "#4a4d52"], sloped: 0.8 }, parts: { chimney: 0.7, pots: 0.15 }, street: { alley: "#8a6a58", trees: [0.8, 0.45, 0.9] }, taxi: ["#17181b", "#dfe0de"], signs: { words: ["BAKKERIJ", "CAFÉ", "APOTHEEK", "FIETSEN", "SLAGER", "BLOEMEN", "KAAS", "KAPPER", "BOEKEN", "EETHUIS"] } }, styles.britain);
styles.germany = entry({
  walls: { house: ["#e4decf", "#dcd0b8", "#ece8de", "#d9c49c", "#cfc8ba", "#d6b496", "#c4ccc0"], flats: ["#ddd4c2", "#d3c4a4", "#e4ded2", "#d9b99a", "#c9c2b4", "#cfd0c4", "#d6c08f", "#b9b0a2"], tower: ["#d6d1c6", "#c4beb2", "#dcd6cc", "#b9b5ac"], office: ["#cfc8ba", "#bab4a8", "#d9d2c4", "#a8a49c"] },
  faces: { house: FACE.house, flats: FACE.flats, tower: FACE.panel, office: FACE.office }, offices: 0.3, glass: 0.6, party: true,
  roof: { tiles: ["#8a4b3a", "#94533f", "#7a4436", "#5a4c48", "#4c4d50", "#9c5f48"], flat: ["#8d8a83", "#a09c94", "#7d7b76", "#6f7a5c"], pitched: 0.97, sloped: 0.92 }, parts: { cornice: 0.7, balcony: 0.3, awning: 0.3, chimney: 0.8, tank: 0 },
  street: { lawns: 9, paved: [126, 122, 114], yard: [86, 102, 58], centre: "#dcdad2", trees: [0.8, 0.5, 1.3], fill: 0.85 }, flora: { palm: 0, fir: 0.18, slender: 0.32 }, taxi: ["#d8cda6"], prayer: "steeple",
  signs: { words: ["BÄCKEREI", "APOTHEKE", "CAFÉ", "FRISEUR", "METZGEREI", "BUCHHANDLUNG", "IMBISS", "GASTHAUS", "OPTIKER", "BLUMEN", "SPARKASSE", "KIOSK"], tones: SOBER, font: LATIN, band: 0.85, wide: false, stack: 0, column: 0.1, roofs: 0.02, awning: 0.25, cloth: [[160, 40, 40], [40, 80, 60], [40, 60, 100], [200, 180, 130]] },
});
styles.nordic = entry({ walls: { house: ["#8c3a30", "#9a4438", "#d9c08a", "#e8e4da", "#7a3a32", "#c9cfd0", "#b9a27c", "#5f6b6a"], flats: ["#d9b483", "#d3a07c", "#e2d3b4", "#cf9c8a", "#d9c79a", "#b9b0a0", "#c98f70"], tower: ["#d6d0c4", "#c4beb2"] }, faces: { house: FACE.boards }, roof: { tiles: ["#4a4c50", "#7a4436", "#3f4246", "#5a5d60", "#8a4b3a"] }, street: { yard: [78, 98, 60] }, flora: { palm: 0, fir: 0.42, slender: 0.4 }, taxi: ["#17181b", "#dfe0de"], signs: { words: ["KONDITORI", "KAFÉ", "APOTEK", "FRISÖR", "BOKHANDEL", "BLOMMOR", "RESTAURANG", "OPTIKER"] } }, styles.germany);
styles.iceland = entry({ walls: { house: ["#e8e6e0", "#a8483a", "#5f7f94", "#d9c67a", "#e2dfd6", "#6f8a72"], flats: ["#e2dfd6", "#d3cfc4", "#c9c4ba"] }, roof: { metal: true, tiles: ["#a83a30", "#3f6a8c", "#3f7a5a", "#4c5054", "#8c3a34"] }, street: { yard: [96, 104, 70], trees: [0.05, 0.08, 0.3] } }, styles.nordic);
styles.east = entry({
  walls: { house: ["#d3c7ae", "#c9b48f", "#dcd4c2", "#b9a88c", "#9c7258", "#c4c8bc", "#b0bcc0"], flats: ["#cfc7b8", "#bdb5a6", "#d9c9a4", "#c4a88a", "#b3aa9b", "#d0b48c", "#a56a50", "#c9c4ba"], tower: ["#d0cbc0", "#c0bab0", "#dcd8ce", "#c9c2b0", "#b4bcc0", "#d3c3a8"], office: ["#cdbf9f", "#bfb097", "#d9cdb0", "#a9a59c", "#c4a07e"] },
  faces: { house: FACE.house, flats: FACE.panel, tower: FACE.panel, office: FACE.office }, offices: 0.25, glass: 0.6,
  roof: { tiles: ["#6b7276", "#7a4a3e", "#5f6a66", "#8a5446", "#587064", "#76797a"], metal: true, flat: ["#6f6d69", "#5f5e5c", "#85827b", "#7a7772"], pitched: 0.95, sloped: 0.35 }, parts: { cornice: 0.6, balcony: 0.5, cooler: 0.18, awning: 0.1, chimney: 0.7, tank: 0, dish: 0.12 },
  street: { lawns: 20, paved: [124, 121, 113], yard: [94, 104, 66], centre: "#dcdad2", trees: [0.85, 0.6, 1.4], fill: 0.95 }, flora: { palm: 0, fir: 0.24, slender: 0.55 }, taxi: ["#e2b112", "#dfe0de"], prayer: "onion",
  signs: { words: ["АПТЕКА", "ПРОДУКТЫ", "КАФЕ", "ПЕКАРНЯ", "ЦВЕТЫ", "КНИГИ", "САЛОН", "ОПТИКА", "РЕСТОРАН", "ОБУВЬ", "ПИЦЦА", "МАГАЗИН"], tones: PAINTED, font: LATIN, band: 0.9, wide: true, stack: 0.04, column: 0.05, roofs: 0.06, awning: 0.05 },
});
styles.petersburg = entry({ walls: { flats: ["#dcc08a", "#d6b483", "#cfc8a8", "#d3a88a", "#c4ccb4", "#e0d2ac", "#d9c4a0"], office: ["#dcc08a", "#d6c49c", "#c9ccb8"] }, faces: { flats: FACE.sash, office: FACE.sash }, party: true, roof: { sloped: 0.95 }, parts: { cornice: 1, balcony: 0.1 } }, styles.east);
styles.poland = entry({ walls: { house: ["#e0d6c2", "#d9c49c", "#e6dfd0", "#c9a88c", "#cfd3c4"], flats: ["#d9cdb6", "#d6b98f", "#e0d8c8", "#d0a88c", "#c9d0c4", "#cbb9a0"] }, roof: { metal: false, tiles: ["#94533f", "#8a4b3a", "#6a4a42", "#54565a"], sloped: 0.7 }, prayer: "steeple", taxi: ["#dfe0de", "#2b2e32"], signs: { words: ["PIEKARNIA", "APTEKA", "KAWIARNIA", "KWIATY", "FRYZJER", "KSIĘGARNIA", "SKLEP", "OPTYK", "LÉKÁRNA", "PIVNICE"], tones: SOBER } }, styles.east);
styles.caucasus = entry({ walls: { house: ["#c9b08c", "#b98d6e", "#d6c6a8", "#a86a52", "#c4b8a4"], flats: ["#c9b594", "#d3a98e", "#b9a184", "#cfc0a6"] }, roof: { tiles: ["#7a8084", "#8f5a48", "#6b7276", "#94604c"], sloped: 0.8 }, parts: { balcony: 0.8, dish: 0.4 }, prayer: "steeple" }, styles.east);
styles.centralasia = entry({ walls: { house: ["#d3bf9a", "#c9b48f", "#dccfb4", "#bfa782"] }, faces: { house: FACE.mud }, roof: { pitched: 0.6, tiles: ["#8d9496", "#7f8688", "#9aa0a2"] }, parts: { court: 0.4 }, street: { paved: [156, 142, 116], yard: [152, 136, 102] }, prayer: "minaret", domes: [62, 140, 160] }, styles.east);

// Africa south of the Sahara
styles.africa = entry({
  walls: { house: ["#c9b08a", "#b99a78", "#d6c6a6", "#a88468", "#cfbfa4", "#b0b4a4", "#c4906a"], flats: ["#d3c4a8", "#c4b090", "#dcd0ba", "#b99c80", "#c9bfa8", "#d9b488"], tower: ["#d3c9b6", "#c4baa6", "#dcd3c2"], office: ["#cdc2ac", "#b9ae9a", "#d8cdb8"] },
  faces: { house: FACE.mud, flats: FACE.tropic, tower: FACE.tropic, office: FACE.tropic }, offices: 0.3, glass: 0.5,
  roof: { flat: ["#a3968a", "#b0a392", "#94887a", "#8a7f74"], tiles: ["#8f7f74", "#9c6a52", "#a3a4a2", "#8a5a48", "#7f8688", "#a87a5e"], metal: true, tin: 0.9, pitched: 0.85, sloped: 0.5 },
  parts: { cornice: 0.05, balcony: 0.35, cooler: 0.2, awning: 0.4, tank: 0.2, wooden: 0, dish: 0.25, room: 0.3, chimney: 0 },
  street: { paved: [166, 128, 94], yard: [160, 120, 84], alley: "#a07a5a", walks: false, centre: "#d9d7ce", trees: [0.4, 0.2, 1], fill: 0.25, poles: 0.35 }, flora: { palm: 0.25, fir: 0, slender: 0.2 }, taxi: ["#e2b112", "#dfe0de"], prayer: "minaret",
  signs: { words: ["PHARMACY", "BARBER", "MOBILE MONEY", "FASHION", "RESTAURANT", "CHEMIST", "BUTCHERY", "HARDWARE", "SALON", "PROVISIONS", "PHONE REPAIR", "COLD DRINKS"], tones: PAINTED, font: LATIN, band: 0.85, wide: true, stack: 0.08, column: 0.05, roofs: 0.15, awning: 0.35, cloth: [[40, 90, 150], [170, 60, 50], [200, 150, 60]] },
});
styles.lagos = entry({ roof: { tiles: ["#8a6a58", "#94705c", "#7d5c4c", "#9c8474", "#85807a"] }, taxi: ["#e2b112"] }, styles.africa);
styles.southafrica = entry({ walls: { house: ["#dcd2be", "#cdbfa6", "#a86a50", "#e2dccd", "#c4a07e", "#b9b0a0"] }, faces: { house: FACE.house, flats: FACE.flats, tower: FACE.flats, office: FACE.office }, roof: { tiles: ["#8f5a46", "#7a7f82", "#6b5348", "#9a6a52", "#54565a"], metal: false, tin: 0.4, pitched: 0.95 }, street: { lawns: 8, paved: [134, 126, 112], yard: [112, 114, 74], alley: "#5f6062", walks: true, trees: [0.6, 0.5, 1.4], fill: 0.8, poles: 0.3 }, flora: { palm: 0.12, fir: 0.08, slender: 0.3 }, taxi: ["#dfe0de"], prayer: "steeple" }, styles.africa);

// The Americas
styles.usa = entry({
  walls: { house: ["#dcd8ce", "#c9d0d2", "#d3c7ae", "#b9b09c", "#e6e3da", "#a8b4a4", "#8f9ba4", "#c4a88c", "#d9cfb4", "#8a4a38"], flats: ["#8a4a38", "#a5684c", "#c4b59a", "#d3cbbb", "#b9a88c", "#c9c0ae", "#9c8f7e"], tower: ["#c4b8a2", "#d3cbbb", "#b5aa98", "#a37a62", "#c9c4ba"], office: ["#c4b9a4", "#b0a694", "#d3cabb", "#9a6a55", "#a8a49c", "#8f8c86"] },
  faces: { house: FACE.boards, flats: FACE.flats, tower: FACE.flats, office: FACE.office }, offices: 0.55, glass: 1.1,
  roof: { tiles: ["#5a5652", "#4c4a48", "#6b635a", "#5f5a56", "#544a44", "#6f6a66"], flat: ["#b9b9b6", "#a3a29e", "#cfcfcc", "#8d8c89", "#6b6a68"], pitched: 0.98, sloped: 0.3 }, parts: { cornice: 0.5, balcony: 0.35, awning: 0.3, chimney: 0.6, tank: 0.04, wooden: 0, cooler: 0.03 },
  street: { lawns: 9, paved: [120, 119, 114], yard: [88, 104, 58], centre: "#d8a02a", trees: [0.5, 0.65, 1.5], fill: 1, poles: 0.5 }, flora: { palm: 0, fir: 0.16, slender: 0.3 }, taxi: ["#e2b112", "#dfe0de"], prayer: "steeple",
  signs: { words: ["DINER", "PIZZA", "AUTO PARTS", "BARBER", "COFFEE", "PHARMACY", "TACOS", "NAILS", "HARDWARE", "BBQ", "LIQUOR", "BOOKS", "BANK", "LAUNDRY"], tones: PAINTED, font: LATIN, band: 0.9, wide: true, stack: 0.02, column: 0.08, roofs: 0.08, awning: 0.3, cloth: [[36, 70, 56], [120, 34, 38], [36, 48, 90]] },
});
styles.northeast = entry({ walls: { house: ["#dcd8ce", "#c9c4b6", "#8a4a38", "#96573f", "#b9c0c0", "#d3c7ae", "#7a4334", "#a8b0a4"], flats: [...BRICK, "#b59673", "#c9b797", "#cfc8ba"] }, faces: { flats: FACE.sash }, party: true, roof: { pitched: 0.85 }, parts: { escape: 0.2, cornice: 0.9 } }, styles.usa);
styles.brownstones = entry({ walls: { house: [...BRICK, "#6b4a3c", "#74503f", "#b99a78"], flats: [...BRICK, "#6b4a3c", "#b59673", "#c9b797"] }, faces: { house: FACE.sash, flats: FACE.sash }, roof: { pitched: 0.1, sloped: 0 } }, styles.northeast);
styles.sanfrancisco = entry({ walls: { house: ["#e2dccb", "#c9d3d6", "#d9c9a4", "#d3b4a8", "#c4d0bc", "#e6e2d8", "#b4c0cc", "#dcc49a"], flats: ["#e0d8c6", "#cdd3d3", "#d9c8a8", "#d3bcae", "#e4dfd3"] }, party: true, roof: { pitched: 0.35, sloped: 0 }, flora: { palm: 0.1, fir: 0.2, slender: 0.2 }, street: { poles: 0.9, trees: [0.4, 0.4, 0.6], fill: 0.5 } }, styles.usa);
styles.southwest = entry({ walls: { house: ["#dccbaa", "#d3bc96", "#e4d9c2", "#c9ab84", "#e8e2d4", "#d6b896"], flats: ["#dccbaa", "#e4d9c4", "#d0b48e", "#d9c2a4", "#e6dfd0"], tower: ["#d9ccb4", "#cfc3ac", "#dcd6ca"] }, faces: { house: FACE.house, flats: FACE.flats }, roof: { tiles: ["#a3603f", "#96573c", "#8c7f74", "#ac7a58", "#7f7468", "#6b635a"], pitched: 0.92, sloped: 0.35 }, street: { yard: [138, 126, 92], paved: [140, 133, 120], trees: [0.6, 0.5, 0.9] }, flora: { palm: 0.4, fir: 0.03, slender: 0.15 } }, styles.usa);
styles.florida = entry({ walls: { house: ["#ece4d2", "#dcd0b4", "#d6dcd8", "#e4c9b0", "#e0dcd0", "#cfdcd4"], flats: ["#ece6da", "#e0cfb4", "#dcd8cc", "#e6cdb9"] }, faces: { house: FACE.house }, roof: { tiles: ["#a8765a", "#8c8378", "#b0a898", "#9c6a50", "#75706a"] }, flora: { palm: 0.55, fir: 0.02, slender: 0.1 } }, styles.usa);
styles.mexico = entry({
  walls: { house: ["#d9a066", "#c96f52", "#dcc08a", "#b9c4b0", "#e0d6c0", "#c98f94", "#8fb0b4", "#d3b07c", "#c4a88c"], flats: ["#d3b890", "#c98f6a", "#dccdb0", "#b98a72", "#d9b07c", "#c9bfae", "#c4a084"], tower: ["#d3c9b6", "#c4b8a2", "#dcd3c2"], office: ["#cdc0a8", "#b9ac96", "#d9cdb8", "#b98a72"] },
  faces: { house: FACE.tropic, flats: FACE.tropic, tower: FACE.flats, office: FACE.office }, offices: 0.3, glass: 0.7, party: true,
  roof: { flat: ["#b3a28f", "#a8907c", "#bfb1a0", "#9c5f4a", "#97897a"], tiles: ["#a3603f", "#96573c", "#8f9698"], pitched: 0.1, sloped: 0, tin: 0.12, parapet: 1.1 }, parts: { cornice: 0.35, balcony: 0.3, railing: 0.15, awning: 0.3, tank: 0.85, wooden: 0, dish: 0.25, room: 0.6, chimney: 0, court: 0.2 },
  street: { paved: [140, 130, 114], yard: [138, 126, 92], centre: "#d8a02a", trees: [0.65, 0.3, 0.6], fill: 0.3, poles: 0.6 }, flora: { palm: 0.12, fir: 0.08, slender: 0.25 }, taxi: ["#c84a78", "#dfe0de"], prayer: "campanile",
  signs: { words: ["TAQUERÍA", "FARMACIA", "ABARROTES", "PANADERÍA", "TORTILLERÍA", "ESTÉTICA", "FERRETERÍA", "PAPELERÍA", "MARISCOS", "CARNICERÍA", "ZAPATERÍA", "JUGOS"], tones: PAINTED, font: LATIN, band: 0.9, wide: true, stack: 0.08, column: 0.08, roofs: 0.15, awning: 0.3, cloth: [[170, 50, 60], [44, 100, 70], [210, 150, 50]] },
});
styles.caribbean = entry({ walls: { house: ["#d6c48a", "#a8c9c4", "#d9a08c", "#b9ccd9", "#e6e0d0", "#c9d39c", "#dcb48c"] }, roof: { pitched: 0.6, tin: 0.6, metal: true, tiles: ["#a34a3c", "#8f9698", "#a8aeb0", "#4d7f74"] }, party: false, flora: { palm: 0.5, fir: 0, slender: 0.1 }, street: { yard: [102, 112, 70] } }, styles.mexico);
styles.havana = entry({ walls: { house: ["#d9c08a", "#a8c0b9", "#d3a08c", "#c9b89c", "#b4c4cc", "#cfa98c"], flats: ["#d9c49a", "#b0c0b8", "#cfa694", "#c4b498", "#d9b98c"] }, faces: { flats: FACE.shutters, house: FACE.shutters }, parts: { balcony: 0.7, railing: 0.5, cornice: 1 }, taxi: ["#c8202a", "#4a8fb8", "#d6468c", "#e2b112"], flora: { palm: 0.5, fir: 0, slender: 0.1 } }, styles.mexico);
styles.andes = entry({ walls: { house: ["#a86248", "#b06e50", "#9c5a42", "#b9785a", "#c4a583", "#a3684e"], flats: ["#a86248", "#b57a5c", "#c9b594", "#9c5f48", "#d3c4a6", "#b98a6c"], tower: ["#c4ab8c", "#a86a50", "#d0c0a4", "#b98468"] }, faces: { house: FACE.bare, flats: FACE.bare, tower: FACE.flats }, roof: { tin: 0.5, tiles: ["#a86a50", "#8f9698", "#9c5f48", "#a3a8aa"], pitched: 0.4 }, taxi: ["#e2b112"], flora: { palm: 0.05, fir: 0.1, slender: 0.4 } }, styles.mexico);
styles.brazil = entry({ walls: { house: ["#d9cdb6", "#a86248", "#c9b08c", "#dcc49a", "#b06e50", "#c4ccc0", "#e0dacb"], flats: ["#dcd3c2", "#cdbfa6", "#a86248", "#d3b894", "#c4bcae", "#e2dccf"], tower: ["#e0dacd", "#d6cfc0", "#dcc9ae", "#cfd3d0", "#c9b49a", "#e6e2d8"] }, faces: { house: FACE.bare, flats: FACE.tropic, tower: FACE.flats }, roof: { ...SOUTH, tin: 0.25, pitched: 0.72, sloped: 0.4 }, parts: { balcony: 0.6, tank: 0.7 }, street: { yard: [110, 112, 70], trees: [0.6, 0.45, 1], centre: "#d8a02a" }, flora: { palm: 0.22, fir: 0.02, slender: 0.15 }, taxi: ["#dfe0de", "#e2b112"], signs: { words: ["PADARIA", "FARMÁCIA", "LANCHONETE", "AÇOUGUE", "MERCADO", "SALÃO", "BOTECO", "PIZZARIA", "SAPATARIA", "PAPELARIA", "AÇAÍ", "ÓTICA"] } }, styles.mexico);
styles.argentina = entry({ walls: { flats: ["#d6cab4", "#c9bca4", "#dfd6c4", "#bfae92", "#cfc4b2"], house: ["#dccdb0", "#cfb48e", "#a86a50", "#e2d9c6"] }, faces: { house: FACE.house, flats: FACE.shutters, tower: FACE.flats }, parts: { balcony: 0.75, railing: 0.3, tank: 0.3, cornice: 0.8 }, street: { trees: [0.95, 0.8, 0.9], fill: 0.5, poles: 0.2, paved: [130, 126, 116] }, flora: { palm: 0.04, fir: 0.05, slender: 0.4 }, taxi: ["#17181b", "#e2b112"], signs: { words: ["PARRILLA", "KIOSCO", "FARMACIA", "PANADERÍA", "HELADERÍA", "LIBRERÍA", "CAFÉ", "PELUQUERÍA", "VERDULERÍA", "PIZZERÍA"] } }, styles.mexico);
styles.australia = entry({ walls: { house: ["#a5684c", "#b9785a", "#dcd2be", "#e4ded0", "#c9b89c", "#96573f", "#cfd3d0"], flats: ["#a5684c", "#c9bba0", "#dcd6c8", "#b3866a", "#c4beb2"] }, faces: { house: FACE.house }, roof: { tiles: ["#94583f", "#6f7679", "#8a8f90", "#a3694c", "#54585c", "#7a4c3c"], metal: true, pitched: 0.98, sloped: 0.6 }, parts: { chimney: 0.35 }, street: { yard: [118, 118, 76], centre: "#dcdad2", poles: 0.7 }, flora: { palm: 0.1, fir: 0.03, slender: 0.55 }, taxi: ["#dfe0de", "#e2b112"] }, styles.usa);

// Towns that look like nothing around them
styles.alps = entry({ walls: { house: ["#5a4030", "#6b4c38", "#4c372b", "#7a5a42", "#6f523c", "#e4dccb", "#5f4634"], flats: ["#e4dccb", "#6b4c38", "#d9cfba", "#7a5a42", "#ece6d8", "#5f4634"] }, faces: { house: FACE.boards, flats: FACE.boards }, roof: { tiles: ["#5b5752", "#6a655e", "#4a4744", "#77716a", "#5f4d40"], pitched: 2, sloped: 1, hip: 0.05, reach: 1.1 }, parts: { balcony: 0.85, cornice: 0 }, flora: { palm: 0, fir: 0.7, slender: 0.15 } }, styles.germany);
styles.london = entry({ walls: { house: ["#b39c75", "#a68e69", "#bfa880", "#8f6049", "#e9e4d6", "#9a7355", "#ece7da"], flats: ["#b39c75", "#a68e69", "#8a4a38", "#e6e0d0", "#c4b08a", "#9a6a50", "#ece7da"] } }, styles.britain);
styles.nottinghill = entry({ walls: { house: ["#f2efe6", "#f2efe6", "#efe9da", "#e6b8b4", "#a9c8dc", "#ecd88c", "#bcd4b0", "#cfa9c4", "#e8a88c"], flats: ["#f2efe6", "#efe9da", "#f2efe6", "#e9d9b0", "#c4d6e0"] } }, styles.london);
styles.bruges = entry({ walls: { house: [...BRICK, "#e0d8c6", "#c9a88c", "#b57a5c"], flats: [...BRICK, "#e0d8c6", "#c9a88c"] }, roof: { tiles: ["#a3553c", "#95493a", "#b0654a", "#8a4a38"], steep: 1.5, hip: 0 } }, styles.lowlands);
styles.riviera = entry({ walls: { house: ["#e6a06a", "#dd8468", "#eac874", "#dc6f62", "#f0d898", "#d98a98", "#e8b488"], flats: ["#e6a06a", "#dd8468", "#eac874", "#dc6f62", "#f0d898", "#d98a98", "#e8b488"] } }, styles.italy);
styles.burano = entry({ walls: { house: ["#528ac6", "#dc5d50", "#ecbf40", "#68b168", "#dd72a0", "#e68748", "#966abc", "#59b7b6", "#eeeade"], flats: ["#528ac6", "#dc5d50", "#ecbf40", "#68b168", "#dd72a0", "#e68748"] }, rise: 7 }, styles.italy);
styles.jaisalmer = entry({ walls: { house: ["#dab36f", "#d3ab67", "#e0bc7c", "#cfa460"], flats: ["#dab36f", "#d3ab67", "#e0bc7c", "#cfa460"], tower: ["#dab36f"], office: ["#dab36f", "#e0bc7c"] }, faces: { house: FACE.mud, flats: FACE.mud }, roof: { flat: ["#d9b878", "#cfab68", "#e2c48a"], tin: 0, pitched: 0 }, street: { paved: [206, 184, 148], yard: [204, 180, 142], alley: "#c9b48e" } }, styles.india);
styles.sanaa = entry({ walls: { house: ["#9c6844", "#8e5c3c", "#ab7650", "#835438"], flats: ["#9c6844", "#8e5c3c", "#ab7650", "#835438"], tower: ["#9c6844", "#8e5c3c"], office: ["#ab7650", "#9c6844"] }, faces: { house: FACE.gypsum, flats: FACE.gypsum, tower: FACE.gypsum, office: FACE.gypsum }, roof: { flat: ["#b0906e", "#a58462", "#bc9d7c"] } }, styles.arabia);
styles.colonial = entry({ walls: { house: ["#e5ae47", "#cf644d", "#548ab1", "#eadbb1", "#dd8554", "#efebe0", "#81af97", "#da969e"], flats: ["#e5ae47", "#cf644d", "#eadbb1", "#dd8554", "#efebe0", "#548ab1"] }, faces: { house: FACE.shutters, flats: FACE.shutters }, roof: { tiles: ["#a8583a", "#b56a48", "#984e34", "#a3603f"], pitched: 2, sloped: 1, tin: 0, hip: 0 }, parts: { balcony: 0.6, railing: 0.3, tank: 0.1, court: 0.6 }, rise: 7.5 }, styles.mexico);
styles.guanajuato = entry({ walls: { house: ["#e4b45b", "#d17760", "#6ba2b3", "#dd9266", "#da83a5", "#90b577", "#a380b3", "#e8dab3"], flats: ["#e4b45b", "#d17760", "#dd9266", "#e8dab3", "#6ba2b3"] }, faces: { house: FACE.tropic, flats: FACE.shutters }, roof: { pitched: 0, tin: 0 }, rise: 8 }, styles.mexico);
styles.cusco = entry({ walls: { house: ["#f0ece2", "#ece6da", "#e6ddca", "#f2efe8"], flats: ["#f0ece2", "#ece6da", "#e6ddca"] }, faces: { house: FACE.shutters, flats: FACE.shutters }, roof: { tiles: ["#a8583a", "#9c5236", "#b0654a"], pitched: 2, sloped: 1, tin: 0, hip: 0.1 }, parts: { tank: 0, court: 0.7, balcony: 0.4 }, rise: 7.5 }, styles.andes);
styles.bokaap = entry({ walls: { house: ["#e06197", "#eeb843", "#56a8d1", "#71be70", "#e97d4f", "#986dbc", "#56bbaa", "#dc6052"] }, roof: { pitched: 0, sloped: 0, tin: 0, parapet: 1.1 }, parts: { cornice: 1, tank: 0 }, rise: 4.6 }, styles.southafrica);
styles.frenchquarter = entry({ walls: { house: ["#dca084", "#cf8a5c", "#ecdcae", "#9cc0b0", "#8a4a38", "#dcc678", "#acc8dc"], flats: ["#dca084", "#8a4a38", "#ecdcae", "#96573f", "#cf8a5c"] }, faces: { house: FACE.shutters, flats: FACE.shutters }, roof: { tiles: ["#54565a", "#6b5a50", "#7a4c3c"], pitched: 2, sloped: 1 }, parts: { railing: 1, balcony: 0.85, tank: 0 }, party: true }, styles.usa);
styles.hanok = entry({ walls: { house: ["#ece7da", "#e6dfcf", "#f0ece2", "#ded5c2"] }, faces: { house: FACE.posts }, roof: { tiles: ["#43464a", "#4b4e52", "#3b3e42", "#54565a"], old: null, cover: "rows", pitched: 2, sloped: 2, curved: "korea" }, estates: null, parts: { cornice: 0, balcony: 0, cooler: 0, tank: 0, room: 0 }, rise: 5.2 }, styles.korea);
styles.machiya = entry({ walls: { house: ["#54402f", "#47382c", "#624b38", "#3d332b", "#6e5641"] }, faces: { house: FACE.posts }, roof: { tiles: ["#4a4d52", "#565a5e", "#3f4247", "#5c6065"], cover: "rows", pitched: 2, sloped: 2, hip: 0.1, reach: 0.8 }, parts: { balcony: 0, cooler: 0, tank: 0, room: 0, stairs: 0 }, rise: 7 }, styles.japan);
styles.gassho = entry({ walls: { house: ["#5f4a3a", "#6b5544", "#54412f"] }, faces: { house: FACE.posts }, roof: { tiles: ["#75644c", "#685842", "#80705a"], cover: "thatch", pitched: 2, sloped: 2, hip: 0, steep: 3, reach: 0.9 }, parts: { balcony: 0, cooler: 0, tank: 0, room: 0, stairs: 0 }, rise: 10.5 }, styles.japan);
styles.oldchina = entry({ walls: { house: ["#8a6a4e", "#7a5c42", "#96785a", "#d9d2c4", "#8f8d88"], flats: ["#96785a", "#d9d2c4", "#8a6a4e"] }, faces: { house: FACE.posts, flats: FACE.posts }, roof: { tiles: ["#55585a", "#616466", "#4b4e50", "#6a6c6c"], pitched: 2, sloped: 2, hip: 0, cover: "rows", curved: "china" }, parts: { balcony: 0, cooler: 0, tank: 0, room: 0 }, rise: 6.5 }, styles.china);
styles.hoian = entry({ walls: { house: ["#e0a832", "#d69c2c", "#e6b64c", "#cf9440"], flats: ["#e0a832", "#e6b64c"] }, faces: { house: FACE.shutters, flats: FACE.shutters }, roof: { tiles: ["#6b584a", "#5f5046", "#786452", "#84604a"], cover: "rows", pitched: 2, sloped: 2, hip: 0, tin: 0 }, parts: { tank: 0, balcony: 0.4 }, rise: 6.5 }, styles.vietnam);

/** Quarters in the middle of ordinary towns: only the houses change, streets and shops stay those of the town. [entry, west, south, east, north]. */
const QUARTERS = [
  ["hanok", 126.9805, 37.5785, 126.9885, 37.5868], ["hanok", 126.9883, 37.573, 126.9906, 37.5762], ["hanok", 126.932, 37.6395, 126.9385, 37.6435], ["hanok", 127.1485, 35.811, 127.157, 35.8185], ["hanok", 129.205, 35.826, 129.218, 35.84], ["hanok", 128.512, 36.535, 128.524, 36.543],
  ["machiya", 135.7705, 34.9935, 135.7855, 35.0085], ["machiya", 136.664, 36.57, 136.67, 36.5755], ["machiya", 137.256, 36.138, 137.264, 36.146], ["machiya", 135.826, 34.674, 135.835, 34.681], ["gassho", 136.9, 36.25, 136.912, 36.264],
  ["oldchina", 100.228, 26.864, 100.244, 26.884], ["oldchina", 112.165, 37.192, 112.19, 37.212], ["oldchina", 109.595, 27.942, 109.61, 27.955], ["hoian", 108.322, 15.872, 108.335, 15.883],
  ["nottinghill", -0.212, 51.507, -0.187, 51.52], ["burano", 12.41, 45.48, 12.424, 45.489], ["bokaap", 18.411, -33.9245, 18.4175, -33.917], ["frenchquarter", -90.072, 29.953, -90.057, 29.966],
  ["colonial", -75.556, 10.418, -75.542, 10.432], ["colonial", -79.992, 21.795, -79.975, 21.812], ["colonial", -90.745, 14.548, -90.723, 14.568], ["colonial", -100.755, 20.905, -100.73, 20.925], ["guanajuato", -101.27, 21.005, -101.24, 21.025], ["cusco", -71.99, -13.527, -71.965, -13.508],
];
/** The entry for the houses of a quarter that differs from its town, if this spot lies in one. */
export function quarterAt(lon, lat) {
  const found = QUARTERS.find(([, w, s, e, n]) => lon > w && lon < e && lat > s && lat < n);
  return found && styles[found[0]];
}

/** Where each entry holds: [entry, west, south, east, north] in degrees. The first that fits counts, so towns come before their countries. */
const PLACES = [
  // towns that differ from the country around them
  ["newyork", -74.03, 40.698, -73.905, 40.882], ["brownstones", -74.1, 40.55, -73.75, 40.92], ["brownstones", -71.13, 42.33, -71.03, 42.38], ["brownstones", -75.2, 39.92, -75.13, 39.99], ["sanfrancisco", -122.53, 37.7, -122.35, 37.83],
  ["paris", 2.2, 48.8, 2.48, 48.92], ["barcelona", 2.05, 41.33, 2.25, 41.47], ["lisbon", -9.6, 36.9, -6.6, 42.1], ["venice", 12.2, 45.38, 12.45, 45.5], ["bologna", 11.2, 44.4, 11.45, 44.56], ["scotland", -7.6, 55, -1.7, 61],
  ["marrakech", -8.2, 31.4, -7.8, 31.8], ["casablanca", -7.8, 33.45, -7.4, 33.65], ["chefchaouen", -5.35, 35.1, -5.2, 35.22], ["jaipur", 75.65, 26.75, 75.95, 27.05], ["jodhpur", 72.95, 26.2, 73.1, 26.36], ["kathmandu", 80.1, 27.4, 88.1, 29.5],
  ["beijing", 115.4, 39.4, 117.5, 41], ["hongkong", 113.52, 22.1, 114.5, 22.56], ["taiwan", 119.9, 21.8, 122.1, 25.4], ["singapore", 103.6, 1.2, 104.05, 1.47], ["petersburg", 29.7, 59.75, 30.7, 60.1], ["cyclades", 24.3, 36.3, 26, 37.7], ["alps", 6.7, 45.85, 10.6, 46.72], ["alps", 10.5, 46.5, 14, 47.72], ["riviera", 7.5, 43.75, 9.95, 44.45], ["london", -0.5, 51.28, 0.25, 51.69], ["bruges", 3.19, 51.19, 3.26, 51.23], ["jaisalmer", 70.7, 26.7, 71.1, 27.05], ["sanaa", 44.1, 15.2, 44.35, 15.5], ["havana", -82.55, 23, -82.2, 23.2], ["telaviv", 34.7, 31.95, 34.92, 32.25], ["andalusia", -7.4, 36, -1.6, 38.2], ["provence", 3, 42.3, 7.6, 44.4],
  ["usa", -100.3, 28.2, -88, 32.5], ["florida", -161, 18.5, -154, 22.6], ["balkans", 14.8, 42.3, 18.8, 45.2], ["balkans", 25.3, 43.6, 29.8, 45.4], ["arabia", 42, 29, 46.2, 36.4], ["east", 130.6, 42.3, 140, 53],
  // East and South-East Asia
  ["korea", 125, 33, 129.6, 38.7], ["korea", 124.4, 37.6, 130, 41.6], ["japan", 129.3, 30, 146, 46], ["japan", 122.5, 24, 131, 30], ["philippines", 117, 4.5, 127, 19], ["vietnam", 105.6, 8.3, 109.6, 16.8], ["vietnam", 103.8, 16.8, 108, 23.3], ["thailand", 92, 5.7, 107.6, 21.5], ["indonesia", 95, -11, 141, 7.5], ["china", 97.5, 18, 125, 42], ["china", 80, 30, 98, 37], ["china", 118, 38.7, 135, 53.5],
  // South Asia
  ["india", 68, 5, 97.5, 30.2], ["india", 66.5, 24, 78, 35],
  // the Middle East and North Africa
  ["levant", 34.2, 29.4, 39, 33.4], ["levant", 35, 33, 42, 37], ["greece", 32.2, 34.5, 34.7, 35.75], ["turkey", 25.9, 35.9, 44.8, 42.1], ["egypt", 25, 22, 34.9, 31.7], ["maghreb", -17.2, 27, 12, 37.4], ["maghreb", 12, 24, 25, 34], ["iran", 44, 25.3, 63.3, 39.7], ["arabia", 34.5, 12, 60, 37.4],
  // Europe
  ["greece", 19.3, 34.7, 28.3, 41], ["italy", 6.6, 36.5, 13.7, 46.6], ["italy", 13.7, 36.6, 18.6, 43], ["spain", -9.4, 36, 3.2, 43.4], ["spain", 1, 38.5, 4.4, 40.2], ["ireland", -10.7, 51.3, -5.9, 55.4], ["britain", -8, 49.8, 1.8, 61], ["lowlands", 2.5, 50.6, 7.1, 53.6], ["lowlands", 2.9, 50, 6.1, 50.6], ["france", -5.2, 42.3, 7.6, 51.1], ["iceland", -25, 63, -13, 67], ["nordic", 4.4, 57.6, 31.5, 71.5], ["nordic", 8, 54.6, 15.3, 57.8],
  ["germany", 5.8, 45.7, 15, 55.1], ["germany", 13, 46.3, 17.1, 48.8], ["poland", 12, 48.5, 24, 55], ["poland", 16.9, 45.7, 22.8, 49], ["balkans", 13.4, 39.6, 23, 46.6], ["caucasus", 41, 38.8, 50.5, 43.6], ["centralasia", 52, 36, 78, 46], ["east", 20, 43.5, 180, 78], ["balkans", 22, 41, 29, 48],
  // Africa
  ["lagos", 2.7, 4.2, 14.5, 9], ["southafrica", 11.5, -35, 33.1, -17], ["africa", -18, -35, 52, 27],
  // the Americas
  ["southwest", -125, 31, -114.5, 37.2], ["southwest", -114.6, 31.2, -103, 37], ["florida", -87.6, 24.3, -79.8, 30.7], ["northeast", -80.6, 38.7, -66.5, 47.5], ["caribbean", -85, 10.5, -59, 24], ["mexico", -118.5, 14.4, -86.6, 32.2], ["mexico", -92.5, 7, -77.2, 18.6], ["usa", -170, 24, -52, 72],
  ["andes", -81.5, -4.5, -66.9, 12.6], ["andes", -73.5, 1, -59.8, 12.3], ["andes", -81.5, -22.9, -68.6, -0], ["andes", -69.7, -22.9, -62, -9.7], ["argentina", -76, -56, -53, -30], ["argentina", -71.5, -30.2, -57.5, -22], ["brazil", -74, -34, -34, 6],
  ["australia", 112, -48, 180, -9],
];

/** The entry for a place. Where none is written yet, a plain one that follows the climate and what is known of the continent. */
export function styleAt(lon, lat) {
  const box = (w, s, e, n) => lon > w && lon < e && lat > s && lat < n, found = PLACES.find(([, ...area]) => box(...area));
  if (found) return { name: found[0], ...styles[found[0]] };
  const steep = box(-12, 36, 45, 72) || box(-130, 24, -55, 62) || box(112, -48, 180, -10) || box(-76, -56, -53, -30), old = !(lon < -30 || lon > 110);
  return { name: "plain", ...entry({ roof: { pitched: steep ? 0.95 : 0, sloped: steep && old ? 0.8 : 0, tiles: !box(-18, 27, 45, 72) && !box(-90, -56, -30, 23) ? SLATE : lat < 45.5 ? CLAY : MIXED } }) };
}
