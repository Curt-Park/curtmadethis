// Runs the agent's program where it can reach nothing: no network, no files, no page. Only numbers come out.
import { readFile } from "node:fs/promises";
import { QuickJS } from "quickjs-wasi";
import { Clay, Model, noise } from "../public/anywhere/clay.js";
import { glyphs } from "./darkroom.js";

const here = (path) => new URL(path, import.meta.url);
const wasm = await WebAssembly.compile(await readFile(new URL(import.meta.resolve("quickjs-wasi/quickjs.wasm"))));
const clay = (await readFile(here("../public/anywhere/clay.js"), "utf8")).replace(/^export /gm, ""), kit = await readFile(here("./kit.js"), "utf8");
const MOST = Number(process.env.MOST ?? 250000), REACH = 700, LOOKS = new Set([0, 1, 2, 3, 5, 6, 7, 9, 10, 11, 12, 16, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42]);

/** { mesh, triangles, box } or { error }. */
/** `photo`: width by height of the picture that the visitor added, or 0. */
export async function run(code, groundTable, reach = REACH, photo = 0) {
  const letters = /screen\s*\(/.test(code) ? await glyphs(code) : {}, until = Date.now() + 25000;
  const vm = await QuickJS.create({ wasm, memoryLimit: 512 * 1024 * 1024, maxStackSize: 512 * 1024, interruptHandler: () => Date.now() > until });
  try {
    vm.evalCode(`const GROUND_TABLE = ${JSON.stringify(groundTable)}, GLYPHS = ${JSON.stringify(letters)}, PHOTO = { ratio: ${Number(photo) || 0} };\n${clay}\n${kit}`, "kit.js").dispose();
    vm.evalCode(`(() => { "use strict";\n${code}\n})()`, "program.js").dispose();
    const said = vm.evalCode("PRINTED.join('\\n')").consume((handle) => handle.toString()).slice(0, 6000);
    const out = vm.evalCode("RESULT()", "result.js"), buffer = (i) => { const handle = out.getProp(String(i)), copy = handle.toArrayBuffer(); handle.dispose(); return copy; };
    const mesh = { positions: new Float32Array(buffer(0)), normals: new Float32Array(buffer(1)), uvs: new Float32Array(buffer(2)), looks: new Float32Array(buffer(3)), index: new Uint32Array(buffer(4)) };
    const sculptures = JSON.parse(out.getProp("6").consume((handle) => handle.toString())), trees = new Float32Array(buffer(7)); out.dispose();
    const made = check(sculptures.length ? sculpt(mesh, sculptures) : mesh, reach, trees.length);
    if (trees.length && !made.error) made.mesh.trees = Float32Array.from(plants(trees, reach));
    return { said, ...made };
  } catch (error) {
    const stack = String(error.stack ?? "").match(/program\.js:(\d+)/);
    return { error: `${error.message ?? error}${stack ? ` (line ${stack[1] - 1} of your program)` : ""}${Date.now() > until ? " – it ran longer than 25 seconds" : ""}` };
  } finally { vm.dispose(); }
}

/** How far a building may reach from the middle of its site: a little over its edge, never over the neighbours. */
export const room = (site) => site.reach * 1.25 + 20;
/** Shapes the clay that the program wrote down, and adds it to the rest. */
function sculpt({ positions, normals, uvs, looks, index }, sculptures) {
  const model = new Model([150, 150, 150]), fine = (value) => (Array.isArray(value) ? value.every(fine) : value === undefined || value === null || typeof value !== "number" || Number.isFinite(value));
  if (sculptures.length > 12) throw new Error("At most 12 figures of clay");
  for (const { color, blend, parts, cell, style, frame } of sculptures) {
    const clay = new Clay(color, blend);
    for (const { shape, args, frame: place } of parts) {
      if (!["ball", "limb", "path", "box", "ring", "turned"].includes(shape) || !fine(args)) throw new Error(`clay.${shape} got something that is no number`);
      const list = args.map((value) => (value === null ? undefined : value)), last = list.at(-1); if (last && typeof last === "object" && !Array.isArray(last) && last.rough) { const { rough, every = 1, ...rest } = last; list[list.length - 1] = { ...rest, folds: (x, y, z) => rough * noise(x / every, y / every, z / every), deep: rough }; }
      clay.frame = place; clay[shape](...list);
    }
    const solid = clay.parts.filter((part) => !part.cut); if (!solid.length) continue; const size = Math.max(...["x", "y", "z"].map((axis) => Math.max(...solid.map((part) => part[axis] + part.reach)) - Math.min(...solid.map((part) => part[axis] - part.reach))));
    model.frame = frame; model.add(clay, Math.max(size / 130, cell > 0 ? cell : 0, 0.008), { style });
  }
  const first = positions.length / 3, join = (a, b) => { const both = new Float32Array(a.length + b.length); both.set(a); both.set(b, a.length); return both; }, all = new Uint32Array(index.length + model.index.length); all.set(index); model.index.forEach((value, i) => { all[index.length + i] = value + first; });
  return { positions: join(positions, model.positions), normals: join(normals, model.normals), uvs: join(uvs, model.uvs), looks: join(looks, model.looks), index: all };
}
/** Trees that stand on the site. */
const plants = (trees, reach) => { const out = []; for (let i = 0; i < trees.length; i += 8) { const one = trees.subarray(i, i + 8); if (one.every(Number.isFinite) && Math.hypot(one[0], one[1]) < reach) out.push(...one); } return out; };

function check({ positions, normals, uvs, looks, index }, reach, others = 0) {
  const count = positions.length / 3, triangles = index.length / 3;
  if (!triangles && !others) return { empty: true }; if (!triangles) return { mesh: { positions, normals, uvs, looks, index }, triangles, bad: 0, box: { low: [-5, 0, -5], high: [5, 8, 5] } };
  if (triangles > MOST) return { error: `${triangles} triangles are too many, the most is ${MOST}. Use fewer sides and repeats.` };
  if (normals.length !== count * 3 || uvs.length !== count * 2 || looks.length !== count * 4) return { error: "A point misses its uv, colour or look: pass colours as [r, g, b] and uv as [u, v]." };
  const low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9];
  const isBad = new Uint8Array(count); let bad = 0;
  for (let i = 0; i < positions.length; i++) { const value = positions[i]; if (!Number.isFinite(value) || Math.abs(value) > REACH) { isBad[Math.floor(i / 3)] = 1; positions[i] = 0; } }
  for (let i = 0; i < count; i++) if (Math.hypot(positions[i * 3], positions[i * 3 + 2]) > reach) isBad[i] = 1;
  for (let i = 0; i < count; i++) if (!isBad[i]) for (let k = 0; k < 3; k++) { const value = positions[i * 3 + k]; low[k] = Math.min(low[k], value); high[k] = Math.max(high[k], value); }
  for (let i = 0; i < index.length; i += 3) if (isBad[index[i]] || isBad[index[i + 1]] || isBad[index[i + 2]]) { index[i + 1] = index[i + 2] = index[i]; bad++; } // one broken piece does not spoil the rest
  if (bad === triangles) return { error: `Every point is not a number, or further than ${Math.round(reach)} m from the middle.` };
  for (let i = 0; i < count; i++) { if (!LOOKS.has(looks[i * 4 + 3])) return { error: `There is no look ${looks[i * 4 + 3]}. Use LOOK.stone, LOOK.tiles, …` }; for (let k = 0; k < 3; k++) { const value = looks[i * 4 + k]; if (!Number.isFinite(value)) return { error: "A colour is not [r, g, b] with numbers from 0 to 255." }; looks[i * 4 + k] = Math.min(255, Math.max(0, value)); } }
  for (let i = 0; i < normals.length; i++) if (!Number.isFinite(normals[i])) normals[i] = i % 3 === 1 ? 1 : 0;
  for (let i = 0; i < uvs.length; i++) if (!Number.isFinite(uvs[i])) uvs[i] = 0;
  for (const i of index) if (i >= count) return { error: "A triangle uses a point that does not exist." };
  return { mesh: { positions, normals, uvs, looks, index }, triangles, bad, box: { low: low.map(Math.round), high: high.map(Math.round) } };
}
