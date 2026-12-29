// What people throw. Weights are toy weights (a real orange would flatten the pole), except that the piano means it.
//   mass kg, r: how big it is to a pole (m), bounce, stands: comes to rest the right way up instead of rolling
//   draw(put, h): strokes around its centre, 430 units to the metre. put(colour, width, ...lines)
import { TAU, fill, loose, ring, smooth } from "./hand.js";

const oval = (x, y, rx, ry, from = 0, to = 1, steps = 14) =>
  Array.from({ length: steps + 1 }, (_, i) => { const a = (from + ((to - from) * i) / steps) * TAU; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const line = (h, points, press = 0.85, plan = 1.2, slip = 0.9) => smooth(loose(points, h, plan, slip), press);
const leaf = (put, h, x, y) => put("green", 5, ...fill([[x, y], [x + 9, y - 11], [x + 25, y - 13], [x + 18, y - 1]], -0.5, h, { gap: 4, over: 1, press: 0.8, bow: 1 }));

export const THINGS = {
  orange: { mass: 0.009, r: 0.07, bounce: 0.6, draw(put, h) {
    put("orange", 6.2, smooth(ring(27, 4.8, h, 0.06, 0, 4), 0.8), smooth(ring(29, 2.1, h, 0.035, 2), 0.78));
    put("brown", 5, line(h, [[0, -27], [1, -33], [3, -38]], 0.9, 0.5, 0.5));
    leaf(put, h, 3, -33);
  } },
  apple: { mass: 0.01, r: 0.075, bounce: 0.5, draw(put, h) {
    const body = [[0, -20], [14, -29], [30, -22], [33, -2], [24, 22], [9, 32], [0, 28], [-9, 32], [-24, 22], [-33, -2], [-30, -22], [-14, -29]];
    put("red", 6.2, ...fill(body, -0.7, h, { gap: 5.6, over: 2, press: 0.74, bow: 3 }), line(h, [...body, body[0], body[1]], 0.85));
    put("brown", 5.4, line(h, [[0, -19], [2, -32], [8, -43]], 0.95, 0.6, 0.5));
    leaf(put, h, 7, -34);
  } },
  banana: { mass: 0.008, r: 0.065, bounce: 0.45, draw(put, h) {
    const body = [[-50, -20], [-40, -25], [-26, -4], [0, 7], [27, 1], [42, -18], [51, -14], [40, 14], [14, 29], [-14, 28], [-39, 10]];
    put("yellow", 6.2, ...fill(body, 0.25, h, { gap: 5, over: 1, press: 0.85, bow: 2 }), line(h, [...body, body[0]], 0.95));
    put("brown", 4.4, line(h, [[-34, 0], [-12, 16], [14, 18], [38, 2]], 0.6));
    put("black", 6, line(h, [[-50, -21], [-46, -26], [-41, -25]], 0.95, 0.5, 0.4), line(h, [[43, -18], [49, -18], [51, -13]], 0.95, 0.5, 0.4));
  } },
  watermelon: { mass: 0.011, r: 0.075, bounce: 0.4, stands: Math.PI * 2, draw(put, h) {
    const flesh = [...oval(0, -18, 42, 40, 0, 0.5, 10)];
    put("red", 6.2, ...fill(flesh, -0.5, h, { gap: 5.4, over: 0, press: 0.72, bow: 2 }), line(h, [[-43, -19], [0, -20], [43, -19]], 0.8));
    put("green", 8, line(h, oval(0, -18, 55, 52, 0, 0.5, 10), 0.95), line(h, oval(0, -18, 52, 49, 0.02, 0.48, 10), 0.7));
    for (const [x, y] of [[-22, -6], [-7, -9], [9, -5], [24, -7], [-13, 7], [3, 9], [16, 6]]) put("black", 5, line(h, [[x, y - 2], [x, y + 1], [x + 1, y + 4]], 0.95, 0.4, 0.6));
  } },
  duck: { mass: 0.007, r: 0.085, bounce: 0.65, stands: Math.PI * 2, draw(put, h) {
    const body = [[-46, -8], [-54, -20], [-38, -16], [-14, -10], [8, -12], [26, -8], [38, 8], [30, 28], [6, 35], [-22, 34], [-42, 20]];
    put("yellow", 6.4, ...fill(body, 0.15, h, { gap: 5.4, over: 1, press: 0.8, bow: 3 }), line(h, [...body, body[0]], 0.92));
    put("yellow", 6.4, ...fill(oval(22, -30, 21, 20), 0.6, h, { gap: 5.4, over: 1, press: 0.8, bow: 2 }), line(h, oval(22, -30, 22, 21), 0.92));
    put("orange", 6, ...fill([[42, -36], [62, -32], [60, -24], [42, -23]], 0.1, h, { gap: 4, over: 1, press: 0.9, bow: 1 }));
    put("black", 5.4, smooth(ring(3, 2, h, 0.1, 0, 1), 0.98).map(([x, y, q]) => [x + 28, y - 36, q]));
    put("orange", 4.6, line(h, [[-28, 6], [-14, 20], [6, 18], [14, 6]], 0.8));
  } },
  sneaker: { mass: 0.012, r: 0.08, bounce: 0.4, stands: Math.PI * 2, draw(put, h) {
    const upper = [[-48, -30], [-20, -32], [-12, -18], [12, -6], [40, 0], [52, 12], [-50, 12]];
    put("cyan", 6.2, ...fill(upper, -0.45, h, { gap: 5.6, over: 1, press: 0.72, bow: 2 }));
    put("black", 5, line(h, [[-50, 13], [-49, -31], [-20, -33], [-11, -19], [12, -7], [40, -1], [54, 13]], 0.88), line(h, [[-52, 13], [0, 14], [56, 13], [56, 26], [0, 28], [-52, 26], [-52, 12]], 0.9));
    for (const [x, y] of [[-8, -20], [3, -14], [14, -8]]) put("black", 3.8, line(h, [[x - 5, y + 9], [x + 1, y + 3], [x + 6, y - 4]], 0.85, 0.7, 0.7));
  } },
  swatter: { mass: 0.008, r: 0.085, bounce: 0.35, stands: Math.PI, draw(put, h) {
    put("red", 6, line(h, [[-20, 0], [20, 1], [60, 0], [100, 1]], 0.95), line(h, [[62, 2], [80, 1], [101, 2]], 0.9));
    const head = [[-78, -30], [-24, -28], [-22, 28], [-78, 30]];
    put("red", 5.4, line(h, [...head, head[0], [-60, -30]], 0.92));
    for (let k = 1; k < 5; k += 1) put("red", 3, line(h, [[-78 + k * 11, -28], [-77 + k * 11, 0], [-78 + k * 11, 28]], 0.7, 0.8, 0.6));
    for (let k = 1; k < 5; k += 1) put("red", 3, line(h, [[-77, -29 + k * 11.6], [-50, -29 + k * 11.6], [-24, -28 + k * 11.4]], 0.7, 0.8, 0.6));
  } },
  piano: { mass: 0.35, r: 0.2, bounce: 0.12, stands: Math.PI * 2, heavy: true, draw(put, h) {
    const top = [[-104, -84], [104, -86], [104, -10], [-104, -10]], base = [[-96, 26], [96, 26], [96, 66], [-96, 66]];
    put("brown", 7, ...fill(top, -0.35, h, { gap: 6.4, over: 1, press: 0.78, bow: 4 }), ...fill(base, 0.2, h, { gap: 6.4, over: 1, press: 0.78, bow: 3 }));
    put("black", 6.4, line(h, [[-107, -86], [0, -88], [107, -87], [106, -10], [106, 26], [98, 27], [98, 84]], 0.92), line(h, [[-107, -86], [-107, -10], [-107, 26], [-98, 27], [-98, 84]], 0.92));
    put("black", 5.4, line(h, [[-112, -9], [0, -8], [112, -9], [112, 24], [0, 26], [-112, 24], [-112, -10]], 0.92));
    for (let k = 1; k < 14; k += 1) put("black", k % 7 === 3 || k % 7 === 0 ? 2.8 : 7, line(h, [[-112 + k * 16, -7], [-112 + k * 16, 2], [-112 + k * 16, k % 7 === 3 || k % 7 === 0 ? 23 : 9]], 0.95, 0.5, 0.5));
    put("black", 5, line(h, [[-34, -30], [-32, -62], [0, -60], [32, -62], [34, -30], [-34, -30]], 0.85));
  } },
};

// A shuffled hand of everything, so nothing repeats too soon. The first thing is never the piano.
export function dealer(random = Math.random) {
  let hand = [], first = true;
  return () => {
    if (!hand.length) {
      hand = Object.keys(THINGS);
      for (let i = hand.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [hand[i], hand[j]] = [hand[j], hand[i]]; }
      if (first && hand.at(-1) === "piano") hand.reverse();
      first = false;
    }
    return hand.pop();
  };
}
