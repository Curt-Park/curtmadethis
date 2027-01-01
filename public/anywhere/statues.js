// Famous statues, sculpted in code. Bodies are made as people of 1.8 m and scaled up; all of them look along +z, so the right hand is at -x.
import { Clay, METAL, Model, noise, smooth } from "./clay.js";

const PATINA = [142, 170, 158], SOAPSTONE = [208, 203, 190], BRONZE = [104, 80, 54], VERDIGRIS = [112, 124, 114], GOLD = [204, 156, 66], STEELY = [168, 174, 178], GRANITE = [164, 158, 148], WHITE = [232, 230, 222], SAND = [205, 168, 114], TUFF = [122, 112, 98], RUST = [118, 86, 70], CONCRETE = [186, 182, 172];
const dim = (color, by) => color.map((value) => value * by);

/** Cloth that falls straight down: rounded ridges with sharp valleys between them, no two alike. */
const pleats = (count, deep, { low = -9, high = 9, soft = 0.25, twist = 0, sway = 0.45, tall = 1.8 } = {}) => (x, y, z) => {
  const angle = Math.atan2(x, z), fade = smooth(low - soft, low, y) * (1 - smooth(high, high + soft, y));
  return fade ? -deep * fade * (0.72 + 0.28 * Math.sin(angle * 3 + y / tall)) * Math.abs(Math.sin((angle * count) / 2 + twist * y + sway * Math.sin((y / tall) * 4 + angle * 2))) : 0;
};
/** Cloth pulled to one side; the folds run together and fade out here and there. */
const swags = (often, deep, [ax, ay, curve = 0]) => (x, y, z) => {
  const along = (x * ax + y * ay + curve * x * x) * often, across = (y * ax - x * ay) * often;
  return -deep * (0.5 + 0.5 * Math.sin(across * 0.21 + along * 0.13 + z * often * 0.17)) * Math.abs(Math.sin(along * 0.72 + 0.9 * Math.sin(across * 0.16 + 1) + z * often * 0.12));
};
/** Weathered rock: lumps, ledges and cracks about `size` metres wide. */
const rock = (size, deep, ledges = 0.5) => (x, y, z) => {
  x /= size; y /= size; z /= size;
  const crack = Math.abs(noise(x * 1.3 + 7, y * 0.7, z * 1.3)), layer = noise(x * 0.25, y * 2.6, z * 0.25);
  return deep * (0.7 * noise(x, y, z) + 0.35 * noise(x * 2.3, y * 2.3, z * 2.3) + ledges * layer + 0.55 * Math.max(0, 0.16 - crack) * 6);
};

/** A head with its middle at the origin of the frame, chin at -0.115, for a body of 1.8 m. */
function head(c, { hair = "short", hairColor = c.color, beard = 0, smile = 0, long = 1 } = {}) {
  const fine = { blend: 0.012 };
  c.within({ size: [1, long, 1] }, () => {
    c.ball([0, 0.025, -0.012], [0.078, 0.094, 0.095], { blend: 0.01 }).ball([0, -0.042, 0.018], [0.062, 0.074, 0.073], { blend: 0.03 }).ball([0, -0.094, 0.056], [0.028, 0.021, 0.022], { blend: 0.03 });
    c.both((s) => {
      c.ball([s * 0.032, 0.012, 0.094], [0.023, 0.014, 0.02], { cut: true, blend: 0.018 }).ball([s * 0.031, 0.01, 0.068], [0.0165, 0.0085, 0.0145], { blend: 0.004 });
      c.limb([s * 0.016, 0.0365, 0.082], [s * 0.052, 0.032, 0.063], 0.006, 0.0045, { blend: 0.018 }).ball([s * 0.04, -0.024, 0.056], [0.024, 0.02, 0.02], { blend: 0.03 }).ball([s * 0.044, -0.07, 0.01], 0.026, { blend: 0.03 }).ball([s * 0.08, 0, 0], [0.011, 0.028, 0.017], fine);
    });
    c.limb([0, 0.03, 0.083], [0, -0.012, 0.1], 0.0075, 0.0105, fine).ball([0, -0.018, 0.093], [0.0165, 0.009, 0.013], fine);
    c.ball([0, -0.0475, 0.077], [0.027, 0.0068, 0.0145], { blend: 0.0045 }).ball([0, -0.0615, 0.0765], [0.022, 0.0078, 0.0145], { blend: 0.0045 }); // lips
    if (smile) c.both((s) => c.ball([s * 0.028, -0.05, 0.072], [0.006, 0.006, 0.008], { blend: 0.008 }));
  });
  const locks = { color: hairColor, blend: 0.016 };
  if (hair === "short") c.ball([0, 0.045, -0.026], [0.09, 0.092, 0.098], { ...locks, folds: swags(70, 0.004, [0.6, 1]) });
  if (hair === "long") c.ball([0, 0.045, -0.024], [0.091, 0.09, 0.098], { ...locks, folds: swags(60, 0.004, [1, 0.2]) }).both((s) => c.path([[s * 0.075, 0.04, 0.005], [s * 0.094, -0.06, 0], [s * 0.1, -0.17, 0.015]], [0.03, 0.035, 0.03], { ...locks, folds: swags(48, 0.006, [1, 0.35]) })).ball([0, -0.07, -0.07], [0.09, 0.13, 0.05], locks);
  if (hair === "bun") c.ball([0, 0.04, -0.03], [0.093, 0.09, 0.098], { ...locks, folds: swags(60, 0.005, [0.3, 1]) }).ball([0, 0.0, -0.13], [0.045, 0.05, 0.045], locks).both((s) => c.path([[s * 0.02, 0.095, 0.06], [s * 0.074, 0.05, 0.045], [s * 0.088, -0.02, -0.01]], [0.018, 0.024, 0.02], { ...locks, folds: swags(80, 0.004, [0.4, 1]) }));
  if (beard) c.ball([0, -0.092 - beard * 0.03, 0.052], [0.05, 0.045 + beard * 0.045, 0.036], { ...locks, folds: swags(90, 0.004, [1, 0]) }).both((s) => c.limb([s * 0.07, -0.02, 0.02], [s * 0.035, -0.09, 0.06], 0.014, 0.018, locks)).both((s) => c.limb([0, -0.036, 0.092], [s * 0.034, -0.05, 0.074], 0.009, 0.007, { ...locks, blend: 0.01 }));
}
const HEAD = [0, 1.675, 0.01];

function hand(c, [x, y, z], { turn = 0, nod = 0, lean = 0, open = true } = {}) {
  c.within({ at: [x, y, z], turn, nod, lean }, () => {
    if (!open) return c.ball([0, 0, 0], [0.045, 0.05, 0.05]).both((s) => c.ball([s * 0.014, -0.012, 0.03], [0.013, 0.036, 0.018], { blend: 0.008 }));
    c.ball([0, -0.04, 0], [0.043, 0.056, 0.02], { blend: 0.02 });
    [-0.03, -0.0105, 0.0105, 0.03].forEach((at, i) => c.limb([at, -0.07, 0], [at * 1.12, -0.145 + Math.abs(i - 1.6) * 0.012, 0.004], 0.0115, 0.008, { blend: 0.009 }));
    c.limb([0.035, -0.02, 0.008], [0.066, -0.072, 0.022], 0.013, 0.01, { blend: 0.012 });
  });
}
/** Arm from the shoulder over the elbow to the wrist; side -1 is the right one. */
const arm = (c, side, elbow, wrist, { shoulder = [side * 0.195, 1.44, 0], thick = 1, ...options } = {}) => c.path([shoulder, elbow, wrist], [0.062 * thick, 0.05 * thick, 0.034 * thick], options);

function torso(c, { wide = 1, deep = 1, ...options } = {}) {
  c.ball([0, 1.29, 0], [0.185 * wide, 0.19, 0.125 * deep], options).ball([0, 1.08, 0.005], [0.15 * wide, 0.16, 0.112 * deep], options).ball([0, 0.93, -0.005], [0.172 * wide, 0.13, 0.13 * deep], options);
  c.limb([-0.14 * wide, 1.45, -0.01], [0.14 * wide, 1.45, -0.01], 0.06, 0.06, options).limb([0, 1.45, -0.01], [0, 1.58, 0.005], 0.062, 0.05, options);
}
function legs(c, { right = [[-0.1, 0.5, 0.02], [-0.105, 0.09, 0]], left = [[0.1, 0.5, 0.02], [0.105, 0.09, 0]], thick = 1, boots, ...options } = {}) {
  for (const [side, [knee, ankle]] of [[-1, right], [1, left]]) {
    c.path([[side * 0.09, 0.9, 0], knee, ankle], [0.088 * thick, 0.058 * thick, 0.04 * thick], options).ball([ankle[0], ankle[1] + 0.22, ankle[2] - 0.02], [0.05 * thick, 0.12, 0.054 * thick], options);
    c.limb([ankle[0], ankle[1] - 0.045, ankle[2] - 0.02], [ankle[0] + side * 0.035, ankle[1] - 0.06, ankle[2] + 0.15], 0.042, 0.032, { ...options, ...(boots && { color: boots }) });
  }
}

/** A stepped plinth with a moulding above and below, `h` tall. */
export function plinth(model, w, h, d = w, options = {}) {
  model.block([0, -1.5, 0], [w * 1.5, 1.5 + h * 0.08, d * 1.5], options).block([0, h * 0.08, 0], [w * 1.25, h * 0.08, d * 1.25], options).block([0, h * 0.16, 0], [w, h * 0.7, d], { top: 0.96, ...options }).block([0, h * 0.86, 0], [w * 1.12, h * 0.06, d * 1.12], options).block([0, h * 0.92, 0], [w * 1.04, h * 0.08, d * 1.04], options);
  return model;
}

function liberty({ base = true } = {}) {
  const model = new Model([190, 180, 158]), stone = [186, 176, 152], up = base ? 47 : 11.5;
  if (base) {
    model.block([0, 2, 0], [30, 9, 30], { top: 0.93 }).block([0, 11, 0], [26.5, 8, 26.5], { top: 0.8 }).block([0, 19, 0], [22, 1.2, 22]).block([0, 20.2, 0], [20.4, 1.4, 20.4]);
    for (let i = 0; i < 4; i++) model.within({ turn: (i * Math.PI) / 2 }, () => {
      for (let k = -4; k <= 4; k++) model.within({ at: [k * 1.9, 24.4, 8.9 - 0.12], nod: Math.PI / 2 }, () => model.turned([[0.72, 0], [0.72, 0.22], [0.5, 0.42], [0, 0.46]], { sides: 14 }));
      for (const x of [-4.05, -1.35, 1.35, 4.05]) model.turned([[0.62, 28.2], [0.62, 28.7], [0.5, 28.8], [0.46, 36.4], [0.66, 36.9], [0.66, 37.3]], { at: [x, 0, 6.75], sides: 14 });
      model.block([0, 28, 5.95], [11, 9.4, 0.2], { color: [92, 84, 72] });
      for (const x of [-6.35, 6.35]) for (let k = 0; k < 8; k++) model.block([x, 22.4 + k * 1.98, 6.45], [2.6, 1.86, 2.6], { color: dim(stone, k % 2 ? 0.93 : 1) });
      model.block([0, 21.6, 6.6], [15.6, 1.2, 1.9]);
    });
    model.block([0, 21.6, 0], [15.4, 6.6, 15.4], { top: 0.97 }).block([0, 28, 0], [11.8, 10, 11.8]).block([0, 37.4, 0], [15.6, 1.6, 15.6]).block([0, 39, 0], [16.4, 0.7, 16.4]).block([0, 39.7, 0], [18, 0.9, 18]).block([0, 40.6, 0], [17.4, 1.3, 17.4], { color: dim(stone, 0.92) }).block([0, 41.9, 0], [13.4, 3.4, 13.4], { top: 0.94 }).block([0, 45.3, 0], [12.8, 1.7, 12.8]);
  } else plinth(model, 4.6, 11.5);
  const size = base ? 18.8 : 5.2, c = new Clay(PATINA, 0.035);
  c.within({ size: [1, 1, 0.86] }, () => {
    c.turned([[0.29, 0], [0.292, 0.2], [0.275, 0.62], [0.262, 0.95], [0.235, 1.18], [0.222, 1.34], [0.15, 1.46], [0.07, 1.53]], { folds: pleats(24, 0.032, { high: 1.0, soft: 0.5, sway: 0.5 }), deep: 0.04 });
    c.ball([0.02, 1.0, 0.02], [0.272, 0.4, 0.262], { folds: swags(17, 0.024, [0.75, 1, 0.8]), deep: 0.03, blend: 0.02 }); // the cloak, pulled to the left shoulder
  });
  c.ball([0.06, 0.02, 0.22], [0.05, 0.035, 0.08]).limb([-0.1, 0.85, 0.12], [-0.12, 0.35, 0.2], 0.11, 0.07, { blend: 0.12 }); // the knee under the cloth
  c.path([[0.19, 1.42, 0.02], [0.13, 1.2, 0.16], [-0.12, 0.98, 0.2]], [0.055, 0.05, 0.03], { folds: swags(42, 0.014, [0.9, 1]), deep: 0.02 }).path([[0.23, 1.36, 0.0], [0.3, 1.0, 0.06], [0.29, 0.62, 0.09]], [0.07, 0.08, 0.05], { folds: pleats(9, 0.02), deep: 0.02 });
  arm(c, -1, [-0.27, 1.7, 0.01], [-0.25, 2.01, 0.04], { shoulder: [-0.17, 1.42, 0], thick: 1.25 }).path([[-0.16, 1.36, 0], [-0.255, 1.62, 0]], [0.1, 0.078], { folds: swags(60, 0.012, [0.5, 1]), deep: 0.02 });
  c.within({ at: [-0.25, 2.045, 0.045] }, () => hand(c, [0, 0, 0], { open: false }));
  c.path([[0.2, 1.4, 0], [0.305, 1.13, 0.05], [0.24, 1.08, 0.24]], [0.075, 0.066, 0.034]).within({ at: [0.23, 1.05, 0.28] }, () => hand(c, [0, 0, 0], { open: false }));
  c.within({ at: [0.27, 1.21, 0.235], turn: 0.5, nod: -0.22, lean: 0.12 }, () => c.box([0, 0, 0], [0.235, 0.39, 0.04], 0.006, { blend: 0.004 }).box([0, 0, 0.022], [0.195, 0.345, 0.012], 0.003, { blend: 0.002 }));
  c.limb([0, 1.45, 0], [0, 1.6, 0.012], 0.064, 0.052).within({ at: [0, 1.695, 0.02], size: 1.04 }, () => head(c, { hair: "bun" }));
  c.within({ at: [0, 1.752, 0.012], nod: -0.24 }, () => c.ring([0, 0, 0], 0.1, 0.017, { blend: 0.006 }).ring([0, 0.022, 0], 0.103, 0.012, { blend: 0.006 }));
  c.within({ at: [-0.25, 0, 0.045] }, () => c.turned([[0.014, 1.96], [0.026, 2.1], [0.038, 2.19], [0.096, 2.21], [0.1, 2.25], [0.06, 2.252], [0.052, 2.28]], { blend: 0.004 }));
  model.within({ at: [0, up, 0], size }, () => {
    model.add(c, 0.0118);
    model.within({ at: [0, 1.755, 0.015], nod: -0.24 }, () => { for (let i = -3; i <= 3; i++) { const a = i * 0.43, way = [Math.sin(a), Math.cos(a) * 0.98, 0.2]; model.tube([way.map((value, k) => value * 0.1 + (k === 1 ? 0.005 : 0)), way.map((value) => value * 0.262)], [0.0145, 0.003], { sides: 6, color: PATINA }); } });
    model.turned([[0.052, 2.27], [0.075, 2.31], [0.066, 2.36], [0.036, 2.41], [0.008, 2.45]], { at: [-0.25, 0, 0.045], sides: 24, wave: (angle, y) => 1 + 0.16 * Math.sin(angle * 6 + y * 42), color: [244, 186, 74], style: METAL });
  });
  return model;
}

function christ({ gate = 0, color = SOAPSTONE, high = 38 } = {}) {
  const model = new Model([92, 90, 88]), scale = (high - (gate ? 0 : high * 0.21)) / 30, c = new Clay(color, 0.5);
  let up = 0;
  if (gate) { // Almada: four legs under a deck, 82 m
    const pale = [206, 202, 192]; up = gate;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) model.sheet((u, v) => { const w = 11 - 5 * v, a = u * Math.PI * 2, q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [x * (13 - 5.4 * v) + Math.sin(a) * q * w * 0.36, v * (gate - 7), z * (13 - 5.4 * v) + Math.cos(a) * q * w * 0.36]; }, 16, 12, { color: pale, inwards: false });
    model.block([0, gate - 9, 0], [22.5, 5, 22.5], { color: pale }).block([0, gate - 4, 0], [26, 2, 26], { color: pale }).block([0, gate - 2, 0], [10, 2, 10], { color: pale });
  } else { up = high * 0.21; model.turned([[17 * scale, -13], [13 * scale, -6], [9.6 * scale, -0.6], [9.6 * scale, 0.4], [0, 0.4]], { sides: 40, wave: (angle, y) => 1 + (y < -1 ? 0.09 : 0) * noise(Math.sin(angle) * 2.4, y * 0.3, Math.cos(angle) * 2.4), color: [142, 134, 120] }).block([0, 0.4, 0], [9.6 * scale, up * 0.12, 9.6 * scale]).block([0, up * 0.12, 0], [7.6 * scale, up * 0.76, 7.6 * scale], { top: 0.92 }).block([0, up * 0.88, 0], [7.6 * scale, up * 0.12, 7.6 * scale]); }
  c.within({ size: [1, 1, 0.8] }, () => c.turned([[3.15, 0], [3.2, 1.4], [2.8, 8], [2.7, 14], [2.95, 19], [3.1, 22], [2.5, 24.2], [1.3, 25.4]], { folds: pleats(19, 0.42, { high: 17, soft: 6, sway: 0.2, tall: 26 }), deep: 0.45 }));
  c.path([[-1.9, 22, 1.5], [0.2, 18, 2.4], [1.9, 13, 2.3], [2.4, 5, 1.7]], [0.6, 0.62, 0.62, 0.3], { folds: swags(2.4, 0.3, [0.9, 0.5]), deep: 0.35 });
  c.both((s) => {
    c.limb([s * 1.8, 22.9, 0], [s * 10.3, 22.85, 0.1], 1.72, 1.0, { folds: swags(1.6, 0.16, [0.35, 1]), deep: 0.2, blend: 0.9 });
    c.path([[s * 2.4, 20.2, 0], [s * 6.6, 21.4, 0], [s * 10.2, 21.75, 0.1]], [1.35, 0.9, 0.62], { folds: swags(1.9, 0.26, [0.7, 0.7]), deep: 0.3, blend: 1.1 }); // wide sleeves
    c.limb([s * 10, 22.9, 0.15], [s * 11.9, 22.9, 0.2], 0.62, 0.42, { blend: 0.1 }).within({ at: [s * 11.75, 22.9, 0.2], lean: s * 1.5708, size: 15.5 }, () => hand(c, [0, 0, 0], { turn: s < 0 ? 0 : Math.PI }));
  });
  c.limb([0, 24.6, 0], [0, 26.4, 0.35], 1.0, 0.85).within({ at: [0, 27.65, 0.75], nod: 0.24, turn: 0.1, size: 15.6 }, () => head(c, { hair: "long", beard: 0.7 }));
  c.ball([0, 0.2, 2.2], [1.6, 0.6, 1.2]);
  return model.within({ at: [0, up, 0], size: scale }, () => model.add(c, 0.155));
}

function moai({ hat = false, wide = 1, look = 0 } = {}) {
  const c = new Clay(TUFF, 0.28), rough = rock(0.7, 0.05, 0.2);
  c.within({ size: [wide, 1, 1] }, () => {
    c.box([0, 1.7, 0], [2.5, 4.2, 1.5], 0.6, { folds: rough, deep: 0.1 }).ball([0, 1.3, 0.5], [0.95, 1.3, 0.55], { blend: 0.5 }).both((s) => c.path([[s * 1.2, 3.4, 0], [s * 1.36, 1.8, 0.15], [s * 0.95, 0.75, 0.75], [s * 0.25, 0.7, 0.98]], [0.34, 0.26, 0.2, 0.12], { blend: 0.14 }));
    c.within({ at: [0, 5.35, 0.18], nod: -0.09 + look }, () => {
      c.box([0, 0, 0], [1.5, 3.1, 1.35], 0.42, { folds: rough, deep: 0.1, blend: 0.35 }).box([0, 0.62, 0.52], [1.5, 0.3, 0.62], 0.14, { blend: 0.12 }); // the brow
      c.both((s) => c.ball([s * 0.38, 0.28, 0.78], [0.29, 0.22, 0.26], { cut: true, blend: 0.1 }).box([s * 0.8, -0.05, -0.05], [0.2, 1.75, 0.42], 0.09, { blend: 0.07 }));
      c.limb([0, 0.55, 0.68], [0, -0.42, 1.02], 0.13, 0.2, { blend: 0.12 }).ball([0, -0.45, 0.96], [0.29, 0.13, 0.2], { blend: 0.1 }).box([0, -0.86, 0.7], [0.72, 0.13, 0.3], 0.06, { blend: 0.05 }).box([0, -1.04, 0.69], [0.66, 0.12, 0.28], 0.05, { blend: 0.05 }).ball([0, -1.4, 0.5], [0.5, 0.26, 0.4], { blend: 0.2 });
      if (hat) c.turned([[0.95, 1.5], [1.05, 1.75], [1.05, 2.5], [0.6, 2.62], [0.55, 2.95], [0.2, 3.05]], { color: [128, 66, 48], blend: 0.02, folds: rough, deep: 0.1 });
    });
  });
  return new Model(TUFF).add(c, 0.105);
}
function tongariki() {
  const model = new Model([108, 100, 88]), kinds = [moai({ wide: 1 }), moai({ hat: true, wide: 1.06 }), moai({ wide: 1.12, look: 0.05 })], heights = [5.6, 6.6, 6.0, 7.1, 6.4, 7.8, 5.9, 6.9, 8.4, 6.2, 7.3, 6.7, 5.7, 7.4, 6.1];
  model.block([0, -3, 0], [62, 5.4, 6], { top: 0.985 }).block([0, 2.4, 0], [60, 0.5, 4.4], { color: [122, 112, 98] });
  for (let i = 0; i < 26; i++) model.block([-30 + i * 2.4, -2, 3.2], [2.2, 3 + Math.sin(i * 7) * 0.5, 0.9 + Math.sin(i * 3) * 0.2], { color: dim([116, 106, 92], 0.88 + 0.12 * Math.sin(i * 5)) });
  heights.forEach((h, i) => model.within({ at: [-27.6 + i * 3.95, 2.8, 0], turn: Math.sin(i * 4) * 0.04, size: h / 7 }, () => model.copy(kinds[i === 13 ? 1 : i % 2 ? 0 : 2])));
  return model;
}

function sphinx() {
  const worn = { folds: rock(3.4, 0.42, 1.1), deep: 1.1 }, c = new Clay(SAND, 1.6);
  c.limb([0, 5.6, 6], [0, 6.0, -30], 5.0, 5.6, worn).box([0, 2.2, -13], [15, 5, 44], 1.6, { ...worn, blend: 2.5 }).ball([0, 8.6, 5], [4.6, 5.2, 6], worn);
  c.both((s) => { c.ball([s * 6, 5, -30], [3.8, 6.2, 8], worn).limb([s * 7, 1.6, -22], [s * 7.6, 1.4, -14], 1.8, 1.3, worn).path([[s * 4.4, 3.4, 4], [s * 4.2, 1.9, 16], [s * 4.2, 1.7, 30]], [2.8, 2.0, 1.75], { folds: (x, y) => 0.12 * Math.sin(y * 4), deep: 0.2, blend: 0.8 }); for (let i = -1; i < 2; i++) c.limb([s * 4.2 + i * 1.1, 1.0, 29.5], [s * 4.2 + i * 1.1, 0.9, 31.6], 0.8, 0.6, { blend: 0.25 }); });
  c.path([[7, 2, -36], [9.6, 1.4, -30], [9.8, 1.2, -22]], [0.9, 0.7, 0.6]);
  c.limb([0, 9.5, 7.5], [0, 13.5, 8.8], 3.3, 2.5, worn).within({ at: [0, 15.9, 10.2], size: 25 }, () => head(c, { hair: "none" }));
  c.within({ at: [0, 16, 9.2] }, () => { // the royal headcloth
    const cloth = { folds: (x, y) => 0.1 * Math.sin(y * 5.5), deep: 0.2, blend: 0.35 };
    c.ball([0, 1.1, -0.6], [2.75, 2.8, 2.9], cloth).both((s) => c.path([[s * 2.1, 1.2, 0], [s * 3.3, -1.6, -0.4], [s * 3.5, -4.2, -0.2]], [1.0, 1.25, 1.0], cloth)).box([0, 2.0, 2.0], [4.0, 0.5, 0.6], 0.2, { blend: 0.1 });
    c.ball([0, -0.55, 3.35], [0.5, 0.5, 0.5], { cut: true, blend: 0.3 }); // its lost nose
  });
  return new Model(SAND).add(c, 0.36);
}

function merlion() {
  const model = new Model(WHITE), c = new Clay(WHITE, 0.12), scales = (x, y, z) => { const a = Math.atan2(x, z) * 9, row = y * 3.1; return -0.045 * Math.abs(Math.sin(a + (Math.floor(row) % 2) * 1.57)) * (1 - (row - Math.floor(row))); };
  c.path([[0, 0.6, -0.1], [0, 2.2, -0.25], [0, 3.8, 0.05], [0, 5.2, 0.3]], [1.25, 1.35, 1.2, 0.95], { folds: scales, deep: 0.06, blend: 0.3 });
  c.path([[0, 0.7, -0.6], [0, 0.55, -2.0], [0, 1.5, -3.0], [0, 2.7, -3.0]], [1.0, 0.72, 0.42, 0.2], { folds: scales, deep: 0.06 }).both((s) => c.path([[0, 2.5, -3.0], [s * 0.7, 3.4, -3.1], [s * 1.2, 3.7, -3.3]], [0.22, 0.24, 0.06], { folds: swags(9, 0.05, [1, 0.6]), deep: 0.06 }));
  c.within({ at: [0, 6.35, 0.75] }, () => {
    c.ball([0, 0.1, 0], [0.86, 0.98, 0.92]).ball([0, -0.2, 0.72], [0.52, 0.42, 0.52], { blend: 0.2 }).ball([0, 0.02, 1.16], [0.24, 0.15, 0.15], { blend: 0.08 }).limb([0, 0.45, 0.72], [0, 0.05, 1.1], 0.2, 0.17).ball([0, -0.72, 0.62], [0.38, 0.17, 0.42], { blend: 0.12 }).ball([0, -0.52, 0.98], [0.3, 0.15, 0.4], { cut: true, blend: 0.06 });
    c.both((s) => c.ball([s * 0.36, 0.34, 0.76], [0.19, 0.13, 0.16], { cut: true, blend: 0.08 }).ball([s * 0.35, 0.32, 0.68], 0.115, { blend: 0.02 }).ball([s * 0.3, -0.16, 1.04], [0.25, 0.2, 0.2], { blend: 0.1 }).ball([s * 0.72, 0.86, 0.02], [0.22, 0.27, 0.13], { blend: 0.06 }).limb([s * 0.16, 0.56, 0.72], [s * 0.55, 0.62, 0.6], 0.1, 0.07));
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 15; i++) { // the mane
      const a = (i / 15) * Math.PI * 2 + ring * 0.2, r = 0.86 + ring * 0.16, z = -0.02 - ring * 0.42, p = [Math.sin(a) * r, Math.cos(a) * r * 1.04, z];
      if (Math.cos(a) < 0.95 || ring) c.path([p, [p[0] * 1.24, p[1] * 1.2 - 0.14, z - 0.2], [p[0] * 1.3, p[1] * 1.22 - 0.5, z - 0.16]], [0.23, 0.17, 0.05], { blend: 0.07 });
    }
  });
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 1.0 + (i % 4) * 0.42; c.ball([Math.sin(a) * r, 0.25 + ((i * 7) % 5) * 0.1, Math.cos(a) * r - 0.5], [0.5, 0.36, 0.5], { color: [176, 206, 214], blend: 0.16 }); }
  model.block([0, -2.5, -0.5], [6.4, 2.7, 7.4], { color: [156, 152, 144] }).add(c, 0.082);
  const jet = (t) => [0, 5.86 + t * 0.6 - t * t * 8.4, 1.7 + t * 9]; // the water it spouts
  return model.tube(Array.from({ length: 15 }, (_, i) => jet(i / 14)), Array.from({ length: 15 }, (_, i) => 0.15 + i * 0.017), { sides: 9, color: [226, 238, 242] });
}

function sword(model, from, way, length, wide, color) {
  const l = Math.hypot(...way), d = way.map((value) => value / l), side = [d[1], -d[0], 0], s = Math.hypot(...side) || 1, a = side.map((value) => value / s), at = (along, off, thick) => [0, 1, 2].map((k) => from[k] + d[k] * along + a[k] * off + (k === 2 ? thick : 0));
  for (const z of [1, -1]) for (const w of [1, -1]) model.flat([at(0, 0, z * wide * 0.16), at(0, w * wide * 0.5, 0), at(length * 0.93, w * wide * 0.34, 0), at(length, 0, 0), at(length * 0.93, 0, z * wide * 0.1)], [a[0] * w * 0.35, a[1] * w * 0.35, z], { color, style: METAL });
  model.tube([at(-length * 0.02, -wide * 1.5, 0), at(-length * 0.02, wide * 1.5, 0)], wide * 0.2, { sides: 8, color, style: METAL }).tube([at(-length * 0.17, 0, 0), at(0, 0, 0)], wide * 0.2, { sides: 8, color, style: METAL });
}

function motherlandCalls() {
  const model = new Model([150, 145, 134]), c = new Clay(CONCRETE, 0.04), size = 28.9;
  model.block([0, -2, 0], [22, 4, 24], { top: 0.95 }).block([0, 2, 0], [17, 2, 19]);
  c.within({ size: [1, 1, 0.92] }, () => c.turned([[0.36, 0], [0.33, 0.3], [0.265, 0.7], [0.2, 0.95], [0.155, 1.12], [0.18, 1.3], [0.12, 1.45], [0.05, 1.5]], { folds: pleats(15, 0.045, { high: 0.75, soft: 0.45, twist: 1.6 }), deep: 0.06 }));
  c.limb([0.09, 0.9, 0.03], [0.13, 0.42, 0.24], 0.11, 0.075, { blend: 0.08 }).limb([0.13, 0.42, 0.24], [0.14, 0.05, 0.2], 0.075, 0.05).ball([0.14, 0.03, 0.27], [0.05, 0.035, 0.11]).limb([-0.09, 0.9, 0], [-0.17, 0.05, -0.24], 0.1, 0.07, { blend: 0.08 });
  c.both((s) => c.ball([s * 0.075, 1.33, 0.09], [0.07, 0.07, 0.06], { blend: 0.05 })).limb([-0.14, 1.43, 0], [0.14, 1.43, 0], 0.062, 0.062);
  for (let i = 0; i < 5; i++) c.path([[0.05 - i * 0.05, 1.12 - i * 0.05, -0.1], [-0.1 - i * 0.06, 0.95 - i * 0.12, -0.34 - i * 0.03], [-0.14 - i * 0.09, 0.8 - i * 0.16, -0.62 + i * 0.03]], [0.07, 0.075, 0.03], { folds: swags(26, 0.02, [0.7, 1]), deep: 0.03, blend: 0.05 }); // the scarf in the wind
  c.path([[0.16, 1.42, -0.04], [0.02, 1.2, -0.16], [-0.12, 0.98, -0.3]], [0.05, 0.08, 0.08], { folds: swags(30, 0.016, [1, 0.5]), deep: 0.03 });
  arm(c, -1, [-0.36, 1.66, 0.04], [-0.4, 1.95, 0.1], { thick: 1.1 }).within({ at: [-0.405, 1.99, 0.11] }, () => hand(c, [0, 0, 0], { open: false }));
  arm(c, 1, [0.42, 1.5, -0.1], [0.68, 1.52, -0.14], { thick: 1.1 }).within({ at: [0.68, 1.52, -0.14], lean: 1.57 }, () => hand(c, [0, 0, 0]));
  c.limb([0, 1.45, 0], [0.01, 1.58, 0.01], 0.056, 0.05).within({ at: [0.015, 1.67, 0.015], turn: 0.75, nod: -0.05 }, () => { head(c, { hair: "bun" }); c.ball([0, -0.058, 0.09], [0.016, 0.014, 0.02], { cut: true, blend: 0.008 }); for (let i = 0; i < 4; i++) c.limb([0, 0.05 - i * 0.03, -0.09], [-0.05 - i * 0.01, 0.06 - i * 0.05, -0.2], 0.03, 0.012, { folds: swags(60, 0.006, [1, 1]), deep: 0.01, blend: 0.02 }); });
  model.within({ at: [0, 4, 0], size }, () => { model.add(c, 0.0118); sword(model, [-0.405, 2.0, 0.11], [-0.1, 1, 0.2], 1.02, 0.085, STEELY); });
  return model;
}

function motherlandKyiv() {
  const model = new Model([132, 128, 120]), c = new Clay(STEELY, 0.03), size = 23;
  model.turned([[24, -2], [23, 6], [17, 9], [13, 16], [9.5, 27], [8.6, 38], [9.6, 40], [9.6, 41.5], [0, 41.5]], { sides: 48, wave: (angle) => 1 + 0.05 * Math.sign(Math.sin(angle * 12)) });
  c.within({ size: [1, 1, 0.85] }, () => c.turned([[0.245, 0], [0.235, 0.3], [0.21, 0.75], [0.165, 1.02], [0.15, 1.12], [0.185, 1.32], [0.13, 1.45], [0.06, 1.51]], { folds: pleats(20, 0.028, { high: 0.85, soft: 0.2, sway: 0.15 }), deep: 0.04 }).ring([0, 1.07, 0], 0.15, 0.02, { blend: 0.01 }));
  c.both((s) => c.ball([s * 0.075, 1.31, 0.09], [0.072, 0.07, 0.058], { blend: 0.05 })).limb([-0.15, 1.44, 0], [0.15, 1.44, 0], 0.06, 0.06);
  arm(c, -1, [-0.31, 1.74, 0.02], [-0.33, 2.06, 0.05], { thick: 1.1 }).within({ at: [-0.332, 2.1, 0.05] }, () => hand(c, [0, 0, 0], { open: false }));
  arm(c, 1, [0.33, 1.73, 0.02], [0.35, 2.02, 0.04], { thick: 1.1 }).within({ at: [0.352, 2.06, 0.05] }, () => hand(c, [0, 0, 0], { open: false }));
  c.limb([0, 1.45, 0], [0, 1.59, 0.01], 0.056, 0.048).within({ at: HEAD }, () => head(c, { hair: "bun" })).ring([0, 1.735, 0], 0.092, 0.012, { blend: 0.005 });
  model.within({ at: [0, 41.5, 0], size }, () => {
    model.add(c, 0.0118, { style: METAL }); sword(model, [-0.332, 2.12, 0.05], [0, 1, 0], 0.62, 0.075, STEELY);
    model.within({ at: [0.37, 2.24, 0.09], nod: -0.06 }, () => { model.block([0, -0.28, -0.02], [0.35, 0.56, 0.04], { color: STEELY, style: METAL }).turned([[0.09, 0], [0.085, 0.012], [0, 0.02]], { sides: 5 }); for (let i = 0; i < 12; i++) model.within({ at: [0, 0, 0.022], lean: (i / 12) * Math.PI * 2 }, () => model.block([0, 0.09, 0], [0.018, 0.12, 0.012], { top: 0.6, color: dim(STEELY, 0.9), style: METAL })); });
  });
  return model;
}

/** A seated buddha on a lotus, about 1.5 high in body units; `raised`: the right hand is lifted. */
function seated(color, { raised = false, curls = [70, 74, 86] } = {}) {
  const c = new Clay(color, 0.045), robe = { folds: swags(34, 0.013, [0.8, 1, 1.2]), deep: 0.03 };
  c.ball([0, 0.13, 0.06], [0.52, 0.13, 0.36], { folds: swags(26, 0.012, [0.5, 1, 1.6]), deep: 0.03 }).both((s) => c.path([[s * 0.14, 0.2, 0], [s * 0.5, 0.15, 0.16], [s * -0.12, 0.13, 0.36]], [0.15, 0.115, 0.075], { folds: swags(36, 0.01, [1, 0.4]), deep: 0.02 }));
  c.ball([0, 0.36, -0.02], [0.24, 0.26, 0.19], robe).ball([0, 0.66, -0.02], [0.27, 0.25, 0.175], robe).limb([-0.19, 0.84, -0.03], [0.19, 0.84, -0.03], 0.09, 0.09, robe).limb([0, 0.86, -0.02], [0, 1.02, 0.01], 0.075, 0.068);
  c.path([[0.27, 0.83, -0.02], [0.39, 0.5, 0.02], [0.13, 0.29, 0.26]], [0.095, 0.085, 0.05], robe).ball([0.07, 0.27, 0.28], [0.1, 0.03, 0.055]);
  if (raised) c.path([[-0.27, 0.83, -0.02], [-0.37, 0.52, 0.08], [-0.27, 0.72, 0.29]], [0.095, 0.08, 0.044], robe).within({ at: [-0.27, 0.73, 0.3], nod: Math.PI, size: 1.35 }, () => hand(c, [0, 0, 0], { turn: Math.PI }));
  else c.path([[-0.27, 0.83, -0.02], [-0.39, 0.5, 0.02], [-0.13, 0.29, 0.26]], [0.095, 0.085, 0.05], robe).ball([-0.05, 0.285, 0.29], [0.1, 0.03, 0.055]).both((s) => c.limb([s * 0.045, 0.3, 0.31], [s * 0.01, 0.34, 0.32], 0.014, 0.012));
  c.path([[0.24, 0.92, 0.04], [0.1, 0.68, 0.16], [-0.05, 0.45, 0.17]], [0.032, 0.028, 0.024]).path([[-0.21, 0.92, 0.05], [-0.09, 0.7, 0.16], [-0.02, 0.5, 0.17]], [0.026, 0.026, 0.018]);
  c.within({ at: [0, 1.16, 0.035], nod: 0.13, size: 1.42 }, () => {
    head(c, { hair: "none", smile: 1 });
    const knobs = { color: curls, blend: 0.012, folds: (x, y, z) => -0.006 * Math.abs(Math.sin(x * 95) * Math.sin(y * 95) * Math.sin(z * 95 + 1)), deep: 0.01 };
    c.ball([0, 0.05, -0.024], [0.09, 0.086, 0.097], knobs).ball([0, 0.135, -0.03], [0.05, 0.045, 0.05], knobs).both((s) => c.path([[s * 0.084, 0.01, 0], [s * 0.088, -0.075, 0.005]], [0.016, 0.013])).ball([0, 0.046, 0.09], 0.006, { blend: 0.002 });
  });
  return c;
}
function lotus(model, radius, h, color, y = 0) {
  model.turned([[radius * 1.0, y - h * 0.05], [radius * 0.96, y + h * 0.4], [radius * 1.02, y + h * 0.95], [0, y + h * 0.95]], { color: dim(color, 0.8), sides: 40 });
  for (const [ring, count] of [[0, 20], [1, 20]]) for (let i = 0; i < count; i++) model.within({ at: [0, y, 0], turn: ((i + ring * 0.5) / count) * Math.PI * 2 }, () => model.sheet((u, v) => {
    const wide = radius * 0.2 * Math.sin(Math.PI * Math.min(1, 0.18 + v * 0.82)) ** 0.7, up = ring ? h * (0.4 + v * 0.66) : h * (0.48 - v * 0.44), out = radius * (0.9 + (ring ? 0.14 : 0.17) * Math.sin(v * 1.9)) + 0.03 * radius * (1 - (u * 2 - 1) ** 2);
    return [(u * 2 - 1) * wide, up, Math.sqrt(Math.max(0, out * out - ((u * 2 - 1) * wide) ** 2))];
  }, 4, 6, { color: ring ? color : dim(color, 0.9) }));
}

const buddhas = {
  kamakura: () => { const model = new Model([142, 136, 126]); model.block([0, -1, 0], [13, 1.7, 12]).block([0, 0.7, 0], [11.4, 1.3, 10.4], { top: 0.96 }); return model.within({ at: [0, 2, 0], size: 7.8 }, () => model.add(seated(VERDIGRIS, { curls: dim(VERDIGRIS, 0.82) }), 0.0115)); },
  tiantan: () => { // on a round altar of three terraces with a long stair
    const model = new Model([198, 192, 180]);
    for (const [r, y, h] of [[33, -6, 7.5], [26, 1.5, 3.5], [19, 5, 3.6]]) { model.turned([[r, y], [r, y + h - 0.6], [r + 0.7, y + h - 0.4], [r + 0.7, y + h], [0, y + h]], { sides: 64 }); for (let i = 0; i < 56; i++) model.block([Math.sin((i / 56) * 6.2832) * r, y + h, Math.cos((i / 56) * 6.2832) * r], [0.5, 1.2, 0.5]); model.turned([[r + 0.12, y + h + 0.8], [r + 0.12, y + h + 1.0], [r - 0.12, y + h + 1.0]], { sides: 64 }); }
    for (let i = 0; i < 26; i++) model.block([0, -14 + i * 0.6, 54 - i * 0.84], [8, 0.6, 1.1]);
    lotus(model, 11.5, 6, [150, 128, 92], 8.6);
    return model.within({ at: [0, 13.6, 0], size: 14.6 }, () => model.add(seated([138, 116, 82], { raised: true, curls: [96, 82, 62] }), 0.0118));
  },
  phuket: () => { const model = new Model([214, 210, 202]); model.turned([[17, -4], [17, 2], [15.5, 2], [15.5, 4]], { sides: 48 }); lotus(model, 15, 6, WHITE, 3.5); return model.within({ at: [0, 8.5, 0], size: 24.5 }, () => model.add(seated(WHITE, { curls: dim(WHITE, 0.9) }), 0.0118)); },
  /** Standing, robe falling in curves; `size` is its height without the base. */
  standing: ({ size = 100, base = 20, color = VERDIGRIS, veil = false } = {}) => {
    const model = new Model(dim(color, 1.05)), c = new Clay(color, 0.035);
    model.turned([[size * 0.22, -3], [size * 0.21, base * 0.45], [size * 0.17, base * 0.5], [size * 0.165, base * 0.62]], { sides: 48, color: [176, 170, 158] }); lotus(model, size * 0.165, base * 0.42, color, base * 0.6);
    c.within({ size: [1, 1, 0.8] }, () => c.turned([[0.2, 0.03], [0.215, 0.12], [0.235, 0.5], [0.24, 0.9], [0.225, 1.2], [0.215, 1.36], [0.13, 1.47], [0.07, 1.52]], { folds: (x, y, z) => (z > -0.05 ? -0.016 * Math.abs(Math.sin((y - 1.5 * x * x * (1 + y)) * 21)) : pleats(14, 0.02)(x, y, z)), deep: 0.03 }));
    c.both((s) => c.path([[s * 0.24, 1.1, 0.03], [s * 0.28, 0.75, 0.04], [s * 0.26, 0.42, 0.02]], [0.06, 0.055, 0.03], { folds: pleats(8, 0.014), deep: 0.02 }).ball([s * 0.07, 0.03, 0.17], [0.05, 0.035, 0.1]));
    arm(c, -1, [-0.285, 1.16, 0.05], [-0.22, 1.3, 0.22], { thick: 1.25 }).within({ at: [-0.22, 1.31, 0.23], nod: Math.PI, size: 1.05 }, () => hand(c, [0, 0, 0], { turn: Math.PI }));
    arm(c, 1, [0.285, 1.14, 0.03], [0.24, 0.98, 0.2], { thick: 1.25 }).within({ at: [0.24, 0.98, 0.21], nod: -0.4, size: 1.05 }, () => hand(c, [0, 0, 0]));
    c.limb([0, 1.45, 0], [0, 1.6, 0.01], 0.062, 0.055).within({ at: [0, 1.685, 0.02], nod: 0.12, size: 1.08 }, () => {
      head(c, { hair: "none", smile: 1 });
      const knobs = { color: dim(color, 0.86), blend: 0.012, folds: (x, y, z) => -0.006 * Math.abs(Math.sin(x * 95) * Math.sin(y * 95) * Math.sin(z * 95 + 1)), deep: 0.01 };
      c.ball([0, 0.05, -0.024], [0.09, 0.086, 0.097], knobs).ball([0, 0.135, -0.03], [0.048, 0.05, 0.048], knobs).both((s) => c.path([[s * 0.084, 0.01, 0], [s * 0.088, -0.075, 0.005]], [0.016, 0.013]));
      if (veil) c.path([[0, 0.12, -0.07], [0, -0.06, -0.12], [0, -0.35, -0.13]], [0.09, 0.115, 0.17], { folds: pleats(9, 0.012), deep: 0.02, blend: 0.03 }).ball([0, 0.115, 0.045], [0.05, 0.05, 0.02], { blend: 0.012 });
    });
    return model.within({ at: [0, base, 0], size: size / 1.84 }, () => model.add(c, 0.0118));
  },
};

function unity() {
  const model = new Model([188, 182, 170]), c = new Clay([124, 106, 88], 0.03), cloth = [130, 112, 92];
  model.turned([[30, -3], [30, 6], [24, 9], [24, 16], [17, 19], [17, 25], [0, 25]], { sides: 8, color: [196, 188, 172] }).block([0, 25, 0], [22, 3, 20], { color: [150, 138, 118] });
  legs(c, { thick: 0.9 }); torso(c, { wide: 1.08, deep: 1.1 });
  c.both((s) => c.within({ at: [s * 0.095, 0, 0], size: [1, 1, 1.05] }, () => c.turned([[0.115, 0.12], [0.125, 0.3], [0.13, 0.6], [0.13, 0.95]], { color: cloth, folds: pleats(11, 0.02, { twist: s * 1.4 }), deep: 0.03, blend: 0.02 })));
  c.within({ size: [1, 1, 0.8] }, () => c.turned([[0.215, 0.62], [0.215, 0.85], [0.195, 1.1], [0.21, 1.32], [0.15, 1.46], [0.08, 1.52]], { color: cloth, folds: pleats(13, 0.013, { high: 1.05 }), deep: 0.02, blend: 0.02 }));
  c.both((s) => c.path([[s * 0.08, 1.52, -0.04], [s * 0.15, 1.42, 0.09], [s * 0.15, 1.0, 0.15], [s * 0.17, 0.55, 0.14]], [0.055, 0.055, 0.05, 0.035], { color: dim(cloth, 1.06), folds: swags(48, 0.014, [1, 0.12]), deep: 0.02, blend: 0.012 })).path([[-0.19, 1.45, -0.08], [0, 1.44, -0.14], [0.19, 1.45, -0.08]], [0.07, 0.08, 0.07], { color: dim(cloth, 1.06), folds: swags(40, 0.012, [0.4, 1]), deep: 0.02 });
  c.both((s) => { arm(c, s, [s * 0.285, 1.15, -0.01], [s * 0.285, 0.88, 0.03], { thick: 1.2, color: cloth, folds: swags(50, 0.008, [0.5, 1]), deep: 0.01 }); hand(c, [s * 0.285, 0.86, 0.035], { turn: s * -1.3 }); });
  c.within({ at: HEAD, size: 1.05 }, () => { head(c, { hair: "none" }); c.both((s) => c.ball([s * 0.07, 0.02, -0.03], [0.02, 0.05, 0.06], { blend: 0.02 })); });
  return model.within({ at: [0, 28, 0], size: 86 }, () => model.add(c, 0.0112));
}

function sejong() {
  const model = new Model([176, 170, 160]), c = new Clay([138, 116, 80], 0.03), robe = { folds: swags(30, 0.013, [0.7, 1, 0.8]), deep: 0.03 };
  model.block([0, -1, 0.3], [11, 1.4, 11]).block([0, 0.4, 0.3], [9, 0.5, 9]).block([0, 0.9, 0.2], [7, 3.3, 7.4], { top: 0.97 });
  c.box([0, 0.5, -0.34], [0.86, 1.0, 0.1], 0.03, { blend: 0.01 }).box([0, 0.24, -0.02], [0.86, 0.3, 0.66], 0.03, { blend: 0.01 }).both((s) => c.box([s * 0.4, 0.56, -0.05], [0.07, 0.07, 0.6], 0.02, { blend: 0.01 }).box([s * 0.4, 0.4, 0.2], [0.06, 0.34, 0.06], 0.02, { blend: 0.01 })).box([0, 0.03, 0.44], [0.62, 0.09, 0.3], 0.02, { blend: 0.01 });
  c.ball([0, 0.72, -0.1], [0.25, 0.32, 0.18], robe).limb([-0.18, 0.97, -0.11], [0.18, 0.97, -0.11], 0.08, 0.08, robe).both((s) => c.path([[s * 0.13, 0.46, -0.05], [s * 0.2, 0.46, 0.3], [s * 0.2, 0.12, 0.36]], [0.15, 0.13, 0.13], robe).ball([s * 0.13, 0.1, 0.52], [0.06, 0.045, 0.1])).ball([0, 0.3, 0.3], [0.24, 0.28, 0.16], robe);
  c.path([[-0.25, 0.95, -0.1], [-0.38, 0.7, 0.03], [-0.3, 0.82, 0.24]], [0.09, 0.095, 0.075], robe).within({ at: [-0.3, 0.85, 0.28], nod: Math.PI * 0.93 }, () => hand(c, [0, 0, 0], { turn: Math.PI }));
  c.path([[0.25, 0.95, -0.1], [0.37, 0.66, 0.0], [0.22, 0.6, 0.24]], [0.09, 0.095, 0.075], robe).within({ at: [0.17, 0.68, 0.32], turn: -0.2, nod: -0.7 }, () => c.box([0, 0, 0], [0.2, 0.27, 0.035], 0.006, { blend: 0.004 }));
  c.within({ at: [0, 0.86, 0.05], nod: Math.PI / 2 - 0.12 }, () => c.turned([[0.09, 0], [0.09, 0.012]], { blend: 0.004 }));
  c.limb([0, 1.0, -0.1], [0, 1.1, -0.07], 0.06, 0.052).within({ at: [0, 1.2, -0.05], size: 1.05 }, () => { head(c, { beard: 1, hair: "none" }); c.turned([[0.093, 0.035], [0.096, 0.09], [0.088, 0.125], [0.05, 0.14]], { blend: 0.008 }).ball([0, 0.15, -0.04], [0.06, 0.055, 0.045], { blend: 0.012 }).both((s) => c.ball([s * 0.045, 0.19, -0.08], [0.026, 0.055, 0.014], { blend: 0.008 })); }); // the king's cap with its two wings
  return model.within({ at: [0, 4.2, 0], size: 4.5 }, () => model.add(c, 0.0098));
}

function yi() {
  const model = new Model([158, 152, 142]), c = new Clay([92, 88, 68], 0.022), mail = (x, y, z) => -0.009 * Math.abs(Math.sin(Math.atan2(x, z) * 14 + (Math.floor(y * 18) % 2) * 1.57)) * (1 - (y * 18 - Math.floor(y * 18)));
  model.block([0, -1, 0], [9, 1.5, 9]).block([0, 0.5, 0], [6.6, 1.2, 6.6]).block([0, 1.7, 0], [3.7, 8.2, 3.7], { top: 0.86 }).block([0, 9.9, 0], [3.9, 0.6, 3.9]);
  legs(c, { thick: 1.15 }); torso(c, { wide: 1.1, deep: 1.15 });
  c.within({ size: [1, 1, 0.82] }, () => c.turned([[0.27, 0.42], [0.255, 0.7], [0.2, 1.02], [0.215, 1.3], [0.16, 1.46], [0.1, 1.52]], { folds: mail, deep: 0.015, blend: 0.01 }).ring([0, 1.04, 0], 0.2, 0.022, { blend: 0.008 }));
  c.path([[-0.1, 1.5, -0.1], [0, 1.0, -0.2], [0, 0.3, -0.24]], [0.12, 0.17, 0.2], { folds: pleats(10, 0.018), deep: 0.03 }).both((s) => c.ball([s * 0.225, 1.42, 0], [0.095, 0.085, 0.1], { folds: mail, deep: 0.02 }));
  arm(c, -1, [-0.34, 1.16, 0.02], [-0.31, 0.93, 0.18], { thick: 1.35, folds: mail, deep: 0.02 }).within({ at: [-0.31, 0.92, 0.2] }, () => hand(c, [0, 0, 0], { open: false }));
  arm(c, 1, [0.33, 1.15, 0.0], [0.3, 0.9, 0.07], { thick: 1.35, folds: mail, deep: 0.02 }).within({ at: [0.3, 0.87, 0.09] }, () => hand(c, [0, 0, 0], { open: false }));
  c.path([[-0.31, 1.12, 0.22], [-0.33, 0.6, 0.21], [-0.34, 0.03, 0.17]], [0.02, 0.026, 0.017], { blend: 0.004 }).ring([-0.312, 1.0, 0.215], 0.03, 0.01, { blend: 0.004 });
  c.within({ at: HEAD, size: 1.05 }, () => { head(c, { beard: 0.9, hair: "none" }); c.turned([[0.115, 0.02], [0.122, 0.035], [0.092, 0.05], [0.09, 0.09], [0.06, 0.135], [0.014, 0.16], [0.01, 0.25]], { blend: 0.006 }).both((s) => c.path([[s * 0.09, 0.03, -0.01], [s * 0.112, -0.1, -0.01]], [0.022, 0.028])).ball([0, -0.05, -0.08], [0.1, 0.09, 0.03]); });
  return model.within({ at: [0, 10.5, 0], size: 3.7 }, () => model.add(c, 0.0105));
}

/** A standing or walking horse, 1.6 at the shoulder; `step` lifts a front leg. */
function horse(c, { step = true } = {}) {
  c.limb([0, 1.22, 0.42], [0, 1.2, -0.5], 0.28, 0.27, { blend: 0.12 }).ball([0, 1.22, -0.62], [0.27, 0.31, 0.32], { blend: 0.1 }).ball([0, 1.18, 0.55], [0.23, 0.31, 0.26], { blend: 0.1 });
  c.path([[0, 1.36, 0.62], [0, 1.72, 0.86], [0, 2.02, 1.02]], [0.24, 0.17, 0.12], { blend: 0.1 }).path([[0, 2.03, 1.0], [0, 1.86, 1.24], [0, 1.68, 1.4]], [0.125, 0.095, 0.075]).both((s) => c.limb([s * 0.06, 2.1, 0.98], [s * 0.075, 2.24, 0.99], 0.035, 0.01).ball([s * 0.045, 1.68, 1.46], [0.02, 0.025, 0.02], { cut: true, blend: 0.01 }).ball([s * 0.095, 1.96, 1.11], 0.022, { blend: 0.01 }));
  c.path([[0, 2.14, 0.94], [0, 1.88, 0.72], [0, 1.52, 0.42]], [0.05, 0.075, 0.05], { folds: swags(22, 0.03, [0, 1]), deep: 0.04 }).path([[0, 1.42, -0.88], [0, 1.2, -1.08], [0, 0.65, -1.12]], [0.07, 0.1, 0.045], { folds: swags(30, 0.02, [1, 0.2]), deep: 0.03 });
  const leg = (hip, knee, hock, hoof, thick) => { c.path([hip, knee, hock, hoof], [thick, 0.075, 0.048, 0.055], { blend: 0.05 }).limb(hoof, [hoof[0], hoof[1] - 0.06, hoof[2] + 0.02], 0.065, 0.08, { blend: 0.01 }); };
  for (const s of [-1, 1]) { step && s < 0 ? leg([s * 0.13, 1.08, 0.55], [s * 0.14, 0.92, 0.88], [s * 0.14, 0.62, 0.84], [s * 0.14, 0.5, 0.74], 0.14) : leg([s * 0.13, 1.08, 0.55], [s * 0.14, 0.62, 0.58], [s * 0.14, 0.28, 0.55], [s * 0.14, 0.09, 0.57], 0.14); leg([s * 0.14, 1.08, -0.6], [s * 0.16, 0.7, -0.5 - s * 0.08], [s * 0.15, 0.42, -0.76 - s * 0.1], [s * 0.15, 0.09, -0.72 - s * 0.12], 0.19); }
}
/** Sits on `horse`. */
function rider(c, { hat = "none", cloak = true, reach = false, beard = 0 } = {}) {
  c.within({ at: [0, 0.56, -0.05] }, () => {
    torso(c, { wide: 1.05 }); c.both((s) => c.path([[s * 0.1, 0.93, 0.02], [s * 0.3, 0.66, 0.24], [s * 0.31, 0.24, 0.14]], [0.1, 0.075, 0.048]).limb([s * 0.31, 0.2, 0.12], [s * 0.32, 0.17, 0.3], 0.045, 0.035));
    if (cloak) c.path([[0, 1.46, -0.08], [0, 1.1, -0.2], [0, 0.78, -0.42]], [0.15, 0.2, 0.24], { folds: pleats(9, 0.025), deep: 0.04 });
    if (reach) arm(c, -1, [-0.4, 1.36, 0.12], [-0.58, 1.44, 0.36]).within({ at: [-0.58, 1.44, 0.36], lean: -1.2, nod: -0.5 }, () => hand(c, [0, 0, 0])); else arm(c, -1, [-0.29, 1.16, 0.06], [-0.13, 1.04, 0.28]).ball([-0.12, 1.03, 0.31], 0.045);
    arm(c, 1, [0.28, 1.16, 0.04], [0.1, 1.04, 0.28]).ball([0.09, 1.03, 0.31], 0.045);
    c.within({ at: HEAD }, () => { head(c, { hair: hat === "none" ? "short" : "none", beard }); if (hat === "helmet") c.turned([[0.105, 0.03], [0.112, 0.045], [0.092, 0.07], [0.07, 0.12], [0.015, 0.17]], { blend: 0.006 }); if (hat === "fur") c.ring([0, 0.055, -0.01], 0.09, 0.034, { blend: 0.01 }).ball([0, 0.1, -0.01], [0.075, 0.07, 0.08], { blend: 0.01 }); });
  });
}
function genghis() {
  const model = new Model([206, 198, 180]), c = new Clay([186, 192, 196], 0.03);
  model.turned([[22, -2], [22, 1], [19.6, 1], [19.6, 8.4], [22.4, 8.6], [22.4, 10], [0, 10.4]], { sides: 72 });
  for (let i = 0; i < 36; i++) model.turned([[0.62, 1], [0.5, 1.4], [0.46, 7.6], [0.66, 8.5]], { at: [Math.sin((i / 36) * 6.2832) * 21.2, 0, Math.cos((i / 36) * 6.2832) * 21.2], sides: 10 });
  horse(c, { step: false }); rider(c, { hat: "fur", beard: 0.9 });
  c.limb([-0.2, 1.62, 0.3], [-0.16, 1.55, 0.78], 0.022, 0.015); // the golden whip
  return model.within({ at: [0, 10.4, 0], size: 12.4 }, () => model.add(c, 0.0165, { style: METAL }));
}

function angel() {
  const model = new Model(RUST), c = new Clay(RUST, 0.05), ribs = (x, y, z) => -0.022 * Math.abs(Math.cos(Math.atan2(x, z) * 5)) ** 8;
  legs(c, { left: [[0.07, 0.5, 0.01], [0.06, 0.09, 0]], right: [[-0.07, 0.5, 0.01], [-0.06, 0.09, 0]], thick: 1.1, folds: ribs, deep: 0.03 }); torso(c, { folds: ribs, deep: 0.03 });
  c.ball([0, 1.68, 0], [0.085, 0.125, 0.1], { folds: ribs, deep: 0.03 });
  model.block([0, -1, 0], [4, 1.1, 4], { color: [140, 134, 124] }).within({ at: [0, 0.1, 0], size: 11 }, () => model.add(c, 0.014));
  for (const s of [-1, 1]) model.within({ at: [0, 13.2, -0.2], turn: s * -0.06 }, () => { // wings of an aeroplane, with ribs on both sides
    model.block([s * 13.4, 0, 0], [26.8, 5.2, 0.12]).block([s * 13.4, 0, 0], [26.8, 0.14, 0.9]).block([s * 13.4, 5.1, 0], [26.8, 0.14, 0.9]).block([s * 26.8, 0, 0], [0.14, 5.2, 0.9]);
    for (let i = 1; i < 15; i++) model.block([s * i * 1.8, 0, 0], [0.1, 5.2, 0.8]);
    for (const y of [1.7, 3.4]) model.block([s * 13.4, y, 0], [26.8, 0.1, 0.7]);
  });
  return model;
}

function nelson() {
  const model = new Model([182, 176, 164]), dark = [84, 78, 68], c = new Clay([170, 162, 148], 0.02);
  for (let i = 0; i < 4; i++) model.block([0, -0.6 + i * 0.7, 0], [15 - i * 1.6, 0.75, 15 - i * 1.6]);
  model.block([0, 2.2, 0], [7.4, 6.4, 7.4]).block([0, 8.6, 0], [8.2, 0.8, 8.2]).block([0, 9.4, 0], [5.6, 1.4, 5.6]);
  for (let i = 0; i < 4; i++) model.within({ turn: (i * Math.PI) / 2 }, () => model.block([0, 3.4, 3.72], [5, 3.8, 0.12], { color: dark }));
  model.turned([[2.2, 10.8], [2.2, 11.4], [1.85, 11.9], [1.75, 40], [2.0, 41], [2.7, 43], [2.9, 43.4], [2.9, 44], [0, 44]], { sides: 48, wave: (angle, y) => (y > 11.8 && y < 40.5 ? 1 - 0.035 * Math.abs(Math.cos(angle * 12)) : 1) }).block([0, 44, 0], [3, 1.4, 3]);
  legs(c); torso(c); c.within({ size: [1, 1, 0.8] }, () => c.turned([[0.21, 0.55], [0.2, 0.9], [0.19, 1.3], [0.12, 1.47]], { folds: pleats(6, 0.012), deep: 0.02, blend: 0.01 })); arm(c, 1, [0.29, 1.16, -0.02], [0.24, 0.92, 0.12]).limb([0.24, 0.92, 0.12], [0.3, 0.06, 0.16], 0.014, 0.01); arm(c, -1, [-0.27, 1.2, 0.03], [-0.06, 1.2, 0.17]);
  c.within({ at: HEAD }, () => { head(c); c.ball([0, 0.085, -0.01], [0.16, 0.055, 0.065], { blend: 0.01 }); });
  model.within({ at: [0, 45.4, 0], size: 3.05 }, () => model.add(c, 0.013));
  const lion = new Clay(dark, 0.1); // four of them lie around it
  lion.limb([0, 1.0, 0.8], [0, 0.95, -1.5], 0.72, 0.68).ball([0, 1.5, 0.9], [0.72, 0.85, 0.7], { folds: swags(9, 0.05, [0.7, 1]), deep: 0.06 }).ball([0, 2.15, 1.25], [0.46, 0.5, 0.48]).ball([0, 2.0, 1.68], [0.25, 0.22, 0.25]).both((s) => lion.limb([s * 0.5, 0.45, 0.9], [s * 0.5, 0.25, 2.5], 0.32, 0.24).ball([s * 0.6, 0.7, -1.5], [0.4, 0.62, 0.8]).ball([s * 0.34, 2.55, 1.1], [0.12, 0.15, 0.08])).path([[0.3, 0.5, -2.2], [1.0, 0.25, -1.6], [1.1, 0.2, -0.6]], [0.14, 0.1, 0.14]);
  const cast = new Model(dark).block([0, -2, 0], [3, 3.6, 5.8], { color: [170, 164, 152] }).within({ at: [0, 1.6, 0], size: 1.15 }, (m) => m.add(lion, 0.13));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) model.within({ at: [x * 9.6, 0, z * 9.6], turn: Math.atan2(x, z) }, () => model.copy(cast));
  return model;
}

function rushmore() {
  const color = [198, 184, 164], c = new Clay(color, 1.8), cliff = { folds: rock(9, 1.5, 0.3), deep: 4 };
  c.box([0, 2, -14], [92, 68, 24], 6, cliff).box([0, 32, -20], [70, 30, 22], 7, cliff).box([2, -13, -1], [88, 44, 22], 6, { ...cliff, blend: 5 });
  for (const [x, y, z, turn, options, extra] of [
    [-27, 21, 3, 0.12, { hair: "none" }, () => c.ball([0, 0.05, -0.03], [0.094, 0.088, 0.1], { blend: 0.012, folds: swags(60, 0.004, [0.3, 1]), deep: 0.01 }).both((s) => c.ball([s * 0.085, -0.02, -0.02], [0.03, 0.06, 0.05], { folds: swags(60, 0.006, [0.2, 1]), deep: 0.01, blend: 0.01 }))],
    [-10, 20, -1, 0.05, { hair: "short" }, () => c.both((s) => c.ball([s * 0.08, 0.02, -0.01], [0.028, 0.07, 0.05], { blend: 0.012 }))],
    [6, 17, -4, 0.1, { hair: "short" }, () => c.limb([-0.034, -0.043, 0.096], [0.034, -0.043, 0.096], 0.014, 0.014, { blend: 0.008 })],
    [23, 16, 1, -0.35, { hair: "short", beard: 0.6 }, () => {}],
  ]) c.within({ at: [x, y, z], turn, nod: -0.05, size: 78 }, () => { head(c, options); extra(); });
  return new Model(color).add(c, 0.72);
}

function piety() { // Panecillo in Quito: a winged Virgin on a globe
  const silver = [176, 182, 184], model = new Model([168, 160, 146]), c = new Clay(silver, 0.03);
  model.turned([[8, -2], [8, 3], [6.4, 3.4], [6, 9.6], [6.8, 10], [6.8, 11], [0, 11]], { sides: 32 });
  c.ball([0, -0.1, 0], [0.33, 0.24, 0.33], { color: dim(silver, 0.86), blend: 0.01 }).ring([0, 0.1, 0.02], 0.3, 0.05, { color: dim(silver, 0.9) });
  c.within({ size: [1, 1, 0.85] }, () => c.turned([[0.27, 0.05], [0.25, 0.3], [0.2, 0.75], [0.15, 1.08], [0.17, 1.3], [0.12, 1.45], [0.06, 1.51]], { folds: pleats(14, 0.03, { high: 0.95, twist: 1.8 }), deep: 0.04 }));
  c.path([[-0.2, 1.3, 0.05], [0, 0.95, 0.2], [0.24, 0.55, 0.12]], [0.05, 0.06, 0.05], { folds: swags(40, 0.014, [1, 1]), deep: 0.02 }); arm(c, -1, [-0.34, 1.4, 0.1], [-0.42, 1.64, 0.16]).ball([-0.43, 1.7, 0.17], [0.03, 0.05, 0.03]); arm(c, 1, [0.32, 1.22, 0.1], [0.36, 1.0, 0.28]).ball([0.37, 0.97, 0.32], [0.03, 0.04, 0.05]);
  c.limb([0, 1.45, 0], [0, 1.58, 0.01], 0.055, 0.048).within({ at: HEAD, nod: 0.25 }, () => head(c, { hair: "long" }));
  model.within({ at: [0, 15.5, 0], size: 16.5 }, () => {
    model.add(c, 0.0125, { style: METAL });
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) model.within({ at: [s * 0.1, 1.36, -0.12], lean: s * -(0.45 + i * 0.13), turn: s * 0.25 }, () => model.block([0, 0.06, i * -0.006], [0.085, 0.72 - i * 0.03, 0.014], { top: 0.55, color: dim(silver, 0.92 + (i % 2) * 0.1), style: METAL }));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; model.tube([[Math.sin(a) * 0.13, 1.74 + Math.cos(a) * 0.13, -0.04], [Math.sin(a) * 0.2, 1.74 + Math.cos(a) * 0.2, -0.04]], [0.007, 0.012], { sides: 5, color: GOLD }); }
  });
  return model;
}

function bull() {
  const color = [124, 98, 66], c = new Clay(color, 0.09);
  c.limb([0, 1.35, 0.9], [0, 1.4, -1.0], 0.62, 0.55).ball([0, 1.62, 0.85], [0.6, 0.68, 0.75]).path([[0, 1.5, 1.4], [0, 1.15, 1.95], [-0.05, 0.8, 2.3]], [0.5, 0.36, 0.2]).both((s) => c.path([[s * 0.22, 1.35, 1.9], [s * 0.62, 1.5, 2.0], [s * 0.72, 1.75, 2.35]], [0.1, 0.08, 0.02]).ball([s * 0.4, 1.2, 1.8], [0.2, 0.07, 0.1]).path([[s * 0.42, 1.2, 0.9], [s * 0.55, 0.7, 1.2 + s * 0.2], [s * 0.55, 0.1, 1.0 + s * 0.35]], [0.3, 0.16, 0.12]).path([[s * 0.36, 1.2, -1.1], [s * 0.5, 0.75, -0.95 + s * 0.2], [s * 0.5, 0.45, -1.4 + s * 0.2], [s * 0.5, 0.1, -1.3 + s * 0.25]], [0.4, 0.2, 0.12, 0.12])).path([[0, 1.75, -1.5], [0.15, 2.2, -1.75], [0.45, 2.45, -1.4]], [0.1, 0.07, 0.1]);
  return new Model([120, 116, 108]).block([0, -0.6, 0.3], [2.6, 0.64, 5.4]).add(c, 0.062);
}

export const statues = {
  liberty, christ, tongariki, sphinx, merlion, motherlandCalls, motherlandKyiv, unity, sejong, yi, genghis, angel, nelson, rushmore, piety, bull, ...buddhas,
};

/** Statues nobody told us the look of: a few common kinds for the many that are on the map by name only. Small meshes, since a town has hundreds. */
export const common = {
  figure: () => { const model = new Model(GRANITE), c = new Clay(BRONZE, 0.03); plinth(model, 1.15, 1.9); legs(c); torso(c); c.within({ size: [1, 1, 0.85] }, () => c.turned([[0.24, 0.5], [0.21, 0.95], [0.2, 1.3], [0.12, 1.46]], { folds: pleats(9, 0.02, { high: 1 }), deep: 0.03, blend: 0.02 })); arm(c, -1, [-0.29, 1.17, 0.03], [-0.14, 1.12, 0.2]); arm(c, 1, [0.29, 1.15, 0], [0.3, 0.88, 0.06]); c.within({ at: HEAD }, () => head(c)); return model.within({ at: [0, 1.9, 0], size: 1.35 }, () => model.add(c, 0.034)); },
  robed: () => { const model = new Model([176, 172, 164]), c = new Clay([198, 194, 184], 0.03); plinth(model, 1.05, 1.5); c.within({ size: [1, 1, 0.85] }, () => c.turned([[0.23, 0], [0.22, 0.4], [0.19, 0.9], [0.175, 1.2], [0.18, 1.36], [0.07, 1.5]], { folds: pleats(12, 0.028, { high: 1 }), deep: 0.03 })); arm(c, -1, [-0.27, 1.18, 0.05], [-0.06, 1.2, 0.18]); arm(c, 1, [0.27, 1.18, 0.05], [0.06, 1.18, 0.18]); c.limb([0, 1.45, 0], [0, 1.6, 0], 0.055, 0.05).within({ at: HEAD }, () => head(c, { hair: "long" })); return model.within({ at: [0, 1.5, 0], size: 1.25 }, () => model.add(c, 0.034)); },
  horseman: () => { const model = new Model(GRANITE), c = new Clay(VERDIGRIS, 0.04); plinth(model, 1.9, 2.6, 4); horse(c); rider(c, { reach: true, hat: "helmet" }); return model.within({ at: [0, 2.6, 0], size: 1.45 }, () => model.add(c, 0.056)); },
  bust: () => { const model = new Model(GRANITE), c = new Clay(BRONZE, 0.025); model.block([0, -0.8, 0], [0.9, 1, 0.9]).block([0, 0.2, 0], [0.52, 1.35, 0.5], { top: 0.86 }).block([0, 1.55, 0], [0.56, 0.1, 0.54]); c.limb([-0.15, 1.42, -0.01], [0.15, 1.42, -0.01], 0.075, 0.075).ball([0, 1.36, 0.01], [0.16, 0.12, 0.11]).limb([0, 1.42, 0], [0, 1.6, 0.01], 0.06, 0.05).within({ at: HEAD }, () => head(c, { beard: 0.4 })); return model.within({ at: [0, -0.1, 0], size: 1.35 }, () => model.add(c, 0.022)); },
  buddha: () => { const model = new Model([170, 164, 154]); model.block([0, -0.8, 0], [2.4, 1.5, 2.2]); lotus(model, 1.05, 0.5, [166, 158, 142], 0.7); return model.within({ at: [0, 1.15, 0], size: 1.7 }, () => model.add(seated([176, 168, 152], { curls: [150, 144, 132] }), 0.036)); },
  obelisk: () => new Model([186, 178, 164]).within({ size: 0.62 }, (model) => model.block([0, -1, 0], [3.4, 1.4, 3.4]).block([0, 0.4, 0], [2.5, 0.5, 2.5]).block([0, 0.9, 0], [1.7, 1.5, 1.7]).block([0, 2.4, 0], [1.9, 0.2, 1.9]).block([0, 2.6, 0], [1.2, 7.4, 1.2], { top: 0.66 }).block([0, 10, 0], [0.8, 0.8, 0.8], { top: 0.02 })),
  stone: () => new Model([128, 124, 116]).block([0, -0.6, 0], [1.7, 0.95, 0.95]).block([0, 0.35, 0], [1.05, 1.75, 0.34], { top: 0.97 }).block([0, 0.55, 0.172], [0.82, 1.3, 0.02], { color: [78, 76, 72] }).block([0, 2.1, 0], [1.3, 0.24, 0.6], { top: 0.8, color: [142, 138, 130] }),
  loop: () => { const model = new Model(GRANITE).block([0, -0.6, 0], [1.6, 0.95, 1.6]); return model.sheet((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2 + a * 1.5, r = 0.95 + 0.26 * Math.cos(b) * (1 + 0.4 * Math.sin(a)); return [Math.sin(a) * r, 1.62 + Math.cos(a) * r * 1.05, Math.sin(b) * 0.22]; }, 44, 14, { inwards: true, color: [150, 60, 44], style: METAL }); },
  spire: () => { const model = new Model(GRANITE).block([0, -0.6, 0], [1.5, 1, 1.5]); return model.sheet((u, v) => { const a = u * Math.PI * 2 + v * 3.4, r = 0.46 * (1 - v * 0.75) * (1 + 0.34 * Math.cos(u * Math.PI * 6)); return [Math.sin(a) * r + Math.sin(v * 4) * 0.18, 0.4 + v * 3.7, Math.cos(a) * r]; }, 30, 26, { color: [176, 182, 184], style: METAL }); },
  pebbles: () => new Model([168, 160, 148]).add(new Clay([172, 164, 152], 0.02).ball([0, 0.35, 0], [0.85, 0.5, 0.7]).ball([0.08, 1.1, 0.02], [0.6, 0.42, 0.55], { color: [126, 122, 116] }).ball([-0.05, 1.75, 0], [0.42, 0.34, 0.4]).ball([0.03, 2.25, 0], [0.26, 0.23, 0.25], { color: [126, 122, 116] }), 0.085),
};
