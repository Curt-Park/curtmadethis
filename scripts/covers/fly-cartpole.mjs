// Records the home page's Fly CartPole cover from the project's own circuit and physics.
// The last thing thrown is the piano: it knocks the pole over, the pole is stood up again exactly as it began, and there the loop joins.
// Usage: node scripts/covers/fly-cartpole.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createFly } from "../../public/fly-cartpole/fly.js";
import { createWorld } from "../../public/fly-cartpole/world.js";

const FPS = 60, EDGE = 1200 / 430 / 2;
const SCRIPT = [["orange", -1], ["duck", 1], ["swatter", -1], ["watermelon", 1], ["sneaker", -1], ["piano", 1]];
const FIRST = 1.2, EVERY = 3.9;

const wiring = JSON.parse(readFileSync("public/fly-cartpole/circuit.json"));
const file = readFileSync("public/fly-cartpole/circuit.bin");
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const round = (value) => +value.toFixed(4);

function lap(world, seed) {
  Math.random = dice(seed);
  const rows = [];
  let thrown = 0, fallen = false, widest = 0, before = world.mode;
  for (let frame = 0; frame < 60 * FPS; frame += 1) {
    if (thrown < SCRIPT.length && frame / FPS >= FIRST + EVERY * thrown) {
      const [kind, side] = SCRIPT[thrown];
      world.throwThing({ kind, side, edge: EDGE, pace: 2.9 + 0.4 * Math.random(), life: 3.7 });
      thrown += 1;
    }
    world.advance(1 / FPS, EDGE);
    const events = world.takeEvents(), look = world.look();
    if (events.includes("fall")) { if (thrown < SCRIPT.length) return null; fallen = true; }
    if (!fallen) widest = Math.max(widest, Math.abs(look.x));
    rows.push([
      [look.x, look.tilt, look.pitch, look.cartForce, look.poleForce, look.open, ...look.wings].map(round),
      look.things.map((thing) => [SCRIPT.findIndex(([kind]) => kind === thing.kind), ...[thing.x, thing.y, thing.turn, thing.fade].map(round)]),
      events.length ? 1 : 0,
    ]);
    if (before === "lift" && look.mode === "balance") return { rows, widest };
    before = look.mode;
  }
  return null;
}

let best = null;
for (let seed = 1; seed <= 12; seed += 1) {
  const world = createWorld(createFly(wiring, file.buffer.slice(file.byteOffset, file.byteOffset + file.length)));
  if (!lap(world, seed)) continue; // the first lap only warms up the wings and the springs
  const take = lap(world, seed);
  if (take && take.widest < 0.93 && (!best || take.widest > best.widest)) best = { ...take, seed };
}
const { rows, seed, widest } = best;
const ends = [rows.at(-1)[0], rows[0][0]].map((row) => row.join(" "));
console.log(`seed ${seed}, ${(rows.length / FPS).toFixed(1)} s, widest ${widest.toFixed(2)} m, things left over ${rows.at(-1)[1].length}\nlast  ${ends[0]}\nfirst ${ends[1]}`);
writeFileSync("public/covers/fly-cartpole/motion.js",
  `// 60 a second: [cart x, tilt, pitch, how hard cart and pole move, wings open, left and right wing effort], things [which, x, y, turn, fade], cue\nexport const KINDS=${JSON.stringify(SCRIPT.map(([kind]) => kind))};\nexport const MOTION=${JSON.stringify(rows)};\n`);
