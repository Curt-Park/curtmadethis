// Packs the fly-cartpole repo's circuit (6 MB of JSON) for the browser. Usage: node scripts/fly-cartpole-circuit.mjs
import { readFileSync, writeFileSync } from "node:fs";

const source = process.env.FLY_CARTPOLE ?? `${process.env.HOME}/Repositories/fly-cartpole`;
const model = JSON.parse(readFileSync(`${source}/web/data/flight.json`));
const role = (name) => model.roles.indexOf(name);
const members = (name, side) => model.role.flatMap((value, index) => (value === role(name) && model.side[index] === side ? [index] : []));
const both = (name) => [-1, 1].map((side) => members(name, side));

// Connections sorted by the neuron they reach, so one running total per neuron is enough.
const edges = model.pre.map((_, index) => index).sort((a, b) => model.post[a] - model.post[b] || model.pre[a] - model.pre[b]);
const size = model.role.length;
const starts = new Uint32Array(size + 1);
for (const post of model.post) starts[post + 1] += 1;
for (let index = 0; index < size; index += 1) starts[index + 1] += starts[index];

writeFileSync("public/fly-cartpole/circuit.json", JSON.stringify({
  size, edges: edges.length, leak: model.leak, substeps: model.substeps, limits: model.state_limits, gains: model.gains_tuned,
  ocellar: both("ocellar"), haltere: both("haltere"), hs: both("hs"), wing: both("wing_motor"),
  steer: [-1, 1].map((side) => model.amplitude.flatMap((value, index) => (value && Math.sign(model.side[index]) === side ? [index] : []))),
}));
writeFileSync("public/fly-cartpole/circuit.bin", Buffer.concat([
  Buffer.from(starts.buffer),
  Buffer.from(Float32Array.from(edges, (edge) => model.coupling[edge]).buffer),
  Buffer.from(Uint16Array.from(edges, (edge) => model.pre[edge]).buffer),
]));
