// The home page's Fly CartPole cover: a recording of the project itself, drawn with its own crayon.
import { crayonSheet } from "../../fly-cartpole/crayon.js";
import { drawing, poses } from "../../fly-cartpole/draw.js";
import { roll } from "../../fly-cartpole/hand.js";
import { KINDS, MOTION } from "./motion.js";

const RATE = 60, LENGTH = MOTION.length / RATE, PAGE = { width: 1200, ground: 778 };
const BEAT = Math.round(9 * LENGTH) / (9 * LENGTH); // a whole number of wingbeats per loop

function lookAt(seconds) {
  const place = (seconds * RATE) % MOTION.length, row = Math.floor(place), part = place - row;
  const [now, things] = MOTION[row], [then, later] = MOTION[(row + 1) % MOTION.length];
  const between = (a, b) => a + (b - a) * part;
  const [x, tilt, pitch, cartForce, poleForce, open, left, right] = now.map((value, index) => between(value, then[index]));
  return {
    row, x, tilt, pitch, cartForce, poleForce, open, wings: [left, right], clock: seconds * BEAT,
    things: things.map((thing) => {
      const next = later.find(([which]) => which === thing[0]) ?? thing;
      const [which, tx, ty, turn, fade] = thing.map((value, index) => (index ? between(value, next[index]) : value));
      return { id: which + 1, kind: KINDS[which], x: tx, y: ty, turn, fade };
    }),
  };
}

export function play(canvas) {
  const crayon = crayonSheet(canvas, [1200, 900]);
  if (!crayon) return null;
  let sheet = 0, phase = 0, last = 0, lastRow = 0, ids = "", first, grain, light;
  return (seconds) => {
    const look = lookAt(seconds), present = look.things.map((thing) => thing.id).join();
    let cue = false;
    for (let row = lastRow; row !== look.row; row = (row + 1) % MOTION.length) cue ||= MOTION[(row + 1) % MOTION.length][2] === 1;
    phase += (4 + 8 * Math.max(look.cartForce, look.poleForce, look.things.length ? 0.3 : 0)) * Math.min(0.1, seconds - last);
    // A new drawing 4 to 12 times a second, and at once when a thing turns up or hits.
    if (!first || phase >= 1 || cue || present !== ids) {
      phase %= 1; sheet += 1; ids = present;
      first = poses(look, sheet, PAGE);
      grain = [(roll(sheet, 5, 1) * 1024) | 0, (roll(sheet, 6, 1) * 1024) | 0];
      light = 1 - 0.012 * roll(sheet, 7, 1);
      crayon.ink(drawing(look, sheet, PAGE));
    }
    crayon.show(poses(look, sheet, PAGE), first, grain, light);
    last = seconds; lastRow = look.row;
  };
}
