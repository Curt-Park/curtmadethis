import { crayonSheet } from "./crayon.js";
import { PX, drawing, poses } from "./draw.js";
import { loadFly } from "./fly.js";
import { roll } from "./hand.js";
import { dealer } from "./things.js";
import { createWorld } from "./world.js";

const MOST_PIXELS = [2.2e6, 1.4e6, 0.9e6, 0.5e6]; // stepped down when a device cannot keep up

const still = document.querySelector("img");
const world = createWorld(null), next = dealer();
let size = 0, canvas, crayon, page, edge;
let sheet = 0, phase = 0, first, grain, light, thingIds = "";
let last = 0, slow = 0;
let moving = !matchMedia("(prefers-reduced-motion: reduce)").matches; // otherwise a still drawing until the first throw

function layout() {
  const width = innerWidth, height = innerHeight, aspect = width / height;
  // The cart needs about 1150 units of room. On a tall screen the ground moves up; the words below it always keep their space.
  const units = aspect > 1.28 ? [900 * aspect, 900] : [1150, 0];
  units[1] ||= units[0] / aspect;
  page = { width: units[0], ground: aspect > 1.28 ? Math.min(778, units[1] * (1 - 44 / height) - 58) : Math.max(720, units[1] * 0.66) };
  edge = units[0] / 2 / PX;
  const scale = Math.min(devicePixelRatio, Math.sqrt(MOST_PIXELS[size] / (width * height)));
  const fresh = document.createElement("canvas");
  fresh.width = Math.round(width * scale); fresh.height = Math.round(height * scale);
  const sheetOfPaper = crayonSheet(fresh, units);
  if (!sheetOfPaper) return false;
  fresh.addEventListener("webglcontextlost", () => { if (fresh === canvas) location.reload(); }, { once: true });
  const old = canvas;
  crayon = sheetOfPaper; canvas = fresh; first = null;
  (old ?? still).replaceWith(fresh);
  old?.getContext("webgl2").getExtension("WEBGL_lose_context")?.loseContext();
  return true;
}

function draw(seconds) {
  const look = world.look(), busy = Math.max(look.cartForce, look.poleForce, look.things.some((thing) => look.clock - thing.born < 0.5) ? 0.6 : 0);
  const ids = look.things.map((thing) => thing.id).join();
  phase += (4 + 8 * busy) * seconds;
  // A new drawing 4 to 12 times a second, and at once when a thing turns up or hits.
  if (!first || phase >= 1 || ids !== thingIds || world.takeEvents().length) {
    phase %= 1; sheet += 1; thingIds = ids;
    first = poses(look, sheet, page);
    grain = [(roll(sheet, 5, 1) * 1024) | 0, (roll(sheet, 6, 1) * 1024) | 0];
    light = 1 - 0.012 * roll(sheet, 7, 1);
    crayon.ink(drawing(look, sheet, page));
  }
  crayon.show(poses(look, sheet, page), first, grain, light);
}

function tick(now) {
  const gap = last ? now - last : 0, seconds = Math.min(gap, 50) / 1000;
  last = now;
  if (gap < 500) slow = Math.max(0, slow + (gap > 24 ? 1 : -0.5));
  if (slow > 30 && size < MOST_PIXELS.length - 1) { size += 1; slow = 0; layout(); }
  if (moving) world.advance(seconds, edge);
  if (moving || !first) draw(seconds);
  requestAnimationFrame(tick);
}

function throwThing(side, height) {
  world.throwThing({ kind: next(), side, edge, height, pace: 2.8 + 0.7 * Math.random() });
  moving = true;
}

addEventListener("pointerdown", (event) => {
  if (event.button || event.target.closest("a") || !world.ready()) return;
  const above = (page.ground - (event.clientY / innerHeight) * (page.width * innerHeight / innerWidth)) / PX - 268 / PX;
  throwThing(event.clientX < innerWidth / 2 ? -1 : 1, Math.max(0.3, Math.min(0.96, above)));
});
addEventListener("keydown", (event) => {
  if (event.repeat || !world.ready()) return;
  if (event.key === "ArrowLeft") throwThing(1);
  if (event.key === "ArrowRight") throwThing(-1);
});
let resizing;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(layout, 150); });

if (location.hash === "#card") {
  still.src = "/covers/fly-cartpole/still.webp"; // the share card shows a hit
} else if (layout()) {
  requestAnimationFrame(tick);
  world.wake(await loadFly());
} else {
  document.querySelector("p b").remove(); // nothing to throw at without WebGL2
}
