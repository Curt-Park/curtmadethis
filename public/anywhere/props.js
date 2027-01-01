// Things people put in streets: lamps, lights, benches, parasols, shelters, fountains. Colours work as in `models.js`.
import { ConeGeometry, CylinderGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Color, Vector3 } from "./vendor/three.js";
import { ball, box, join, own, painted, tube } from "./models.js";

const PAINT = [1, 1, 1], IRON = own(0.03, 0.034, 0.036), STEEL = own(0.3, 0.31, 0.32), WOOD = own(0.27, 0.15, 0.075), STONE = own(0.44, 0.41, 0.36), GLASS = own(0.09, 0.13, 0.15), WHITE = own(0.78, 0.77, 0.73), WATER = own(0.06, 0.2, 0.26);
const COLORS = ["#b8322a", "#f2ede1", "#d8a02c", "#2f6b8f", "#3f7a4d", "#e2dccb", "#c4572e"];
const turn = (shape, angle, axis = "Y") => shape[`rotate${axis}`](angle);
const around = (count, make) => Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2, i)).flat();

const chair = (angle) => [box(0.42, 0.05, 0.42, 0.92, 0.46, 0, PAINT), box(0.05, 0.45, 0.42, 1.12, 0.7, 0, PAINT), box(0.34, 0.44, 0.34, 0.92, 0.22, 0, IRON)].map((shape) => turn(shape, angle));
const parasol = (x, z, height, radius) => [tube(0.03, 0.03, height, x, height / 2, z, WHITE, 5), painted(new ConeGeometry(radius, radius * 0.42, 8, 1, true).translate(x, height + radius * 0.12, z), PAINT), ...around(8, (angle) => { const strip = painted(new CylinderGeometry(radius, radius, 0.2, 2, 1, true, angle, Math.PI / 8).translate(x, height - radius * 0.09 - 0.1, z), WHITE); return [strip]; })];

/** Kinds by number, as the worker names them. The front looks along +x. */
const makers = [
  () => [tube(0.05, 0.09, 6.4, 0, 3.2, 0, IRON, 7), tube(0.13, 0.17, 0.7, 0, 0.35, 0, IRON, 8), turn(tube(0.035, 0.045, 1.7, 0, 0, 0, IRON, 5), Math.PI / 2 - 0.12, "Z").translate(0.8, 6.42, 0), box(0.62, 0.09, 0.24, 1.6, 6.5, 0, STEEL), box(0.5, 0.05, 0.2, 1.6, 6.43, 0, [8.78, 8.77, 8.73])], // street lamp
  () => [tube(0.06, 0.08, 3.5, 0, 1.75, 0, IRON, 7), ...[0, Math.PI].flatMap((angle) => [box(0.22, 0.95, 0.34, 0.18, 3, 0, IRON), ...[[3.29, [2.95, 2.04, 2.03]], [3.0, [2.09, 2.07, 2.01]], [2.71, [2.01, 2.08, 2.04]]].map(([y, color]) => turn(painted(new CylinderGeometry(0.105, 0.105, 0.05, 9), color), Math.PI / 2, "Z").translate(0.31, y, 0)), box(0.28, 1.05, 0.03, 0.1, 3, 0, own(0.02, 0.02, 0.02))].map((shape) => turn(shape, angle)))], // traffic light
  () => [...[-0.16, 0, 0.16].map((x) => box(0.13, 0.05, 1.8, x, 0.46, 0, WOOD)), ...[0.68, 0.86].map((y) => box(0.05, 0.13, 1.8, -0.27, y, 0, WOOD)), ...[-0.72, 0.72].flatMap((z) => [box(0.46, 0.06, 0.06, 0, 0.42, z, IRON), box(0.05, 0.42, 0.06, 0.2, 0.21, z, IRON), box(0.05, 0.95, 0.06, -0.24, 0.47, z, IRON)])], // bench
  () => [tube(0.27, 0.23, 0.85, 0, 0.43, 0, PAINT, 10), tube(0.29, 0.29, 0.06, 0, 0.88, 0, IRON, 10), tube(0.16, 0.16, 0.02, 0, 0.92, 0, own(0.01, 0.01, 0.01), 8)], // bin
  () => [box(1.5, 0.1, 4.2, 0, 2.55, 0, STEEL), box(0.05, 2, 3.9, -0.62, 1.45, 0, GLASS), box(1.1, 2, 0.05, -0.1, 1.45, -1.95, GLASS), ...[-1.95, 1.95].map((z) => box(0.09, 2.5, 0.09, -0.62, 1.25, z, IRON)), box(0.12, 2, 1.15, 0.05, 1.45, 1.95, PAINT), box(0.4, 0.06, 2.4, -0.35, 0.5, -0.3, WOOD), tube(0.04, 0.04, 2.9, 1, 1.45, 2.4, STEEL, 6), box(0.04, 0.5, 0.5, 1, 2.7, 2.4, own(0.05, 0.16, 0.4))], // bus shelter
  () => [tube(0.4, 0.4, 0.04, 0, 0.74, 0, WHITE, 12), tube(0.03, 0.2, 0.74, 0, 0.37, 0, IRON, 6), ...around(3, (angle) => chair(angle + 0.4)), ...parasol(0, 0, 2.35, 1.45)], // café table
  () => [tube(1, 1, 0.5, 0, 0.25, 0, STONE, 28), tube(0.9, 0.9, 0.06, 0, 0.5, 0, WATER, 28), painted(new CylinderGeometry(0.16, 0.24, 0.66, 10).translate(0, 0.66, 0), STONE), painted(new CylinderGeometry(0.42, 0.12, 0.14, 16).translate(0, 1.02, 0), STONE), tube(0.36, 0.36, 0.02, 0, 1.1, 0, WATER, 16), ...around(12, (angle) => ball(0.045, Math.cos(angle) * 0.44, 0.86, Math.sin(angle) * 0.44, own(0.75, 0.85, 0.9), [1, 4.5, 1], 5)), ball(0.09, 0, 1.24, 0, own(0.8, 0.88, 0.92), [1, 2, 1], 6)], // fountain, 1 m in radius
  () => [box(0.62, 0.45, 1.5, 0, 0.23, 0, STONE), ...around(16, (angle, i) => ball(0.15 + (i % 3) * 0.03, Math.cos(angle * 5) * 0.17, 0.52 + (i % 2) * 0.06, -0.64 + (i / 15) * 1.28, i % 3 ? own(0.07, 0.16, 0.035) : PAINT, [1, 0.9, 1], 5))], // flowers in a trough
  () => [...parasol(0, 0.55, 2.2, 1.25), ...[-0.1, 1.2].flatMap((z) => [box(1.3, 0.09, 0.62, 0.2, 0.34, z, WHITE), turn(box(0.72, 0.09, 0.62, 0, 0, 0, WHITE), -0.75, "Z").translate(-0.68, 0.58, z), box(1.5, 0.28, 0.5, 0, 0.14, z, STEEL)])], // by the pool
  () => [tube(0.09, 0.1, 0.8, 0, 0.4, 0, IRON, 8), ball(0.1, 0, 0.82, 0, IRON), tube(0.102, 0.102, 0.1, 0, 0.66, 0, WHITE, 8)], // bollard
];

export class Props {
  constructor() { this.shapes = makers.map((make) => join(make())); for (const shape of this.shapes) shape.deleteAttribute("limb"); }

  /** `list`: 7 numbers each: x, y, z, turn, size, kind, delay. */
  add(list, { material, depth }, size) {
    const sorted = this.shapes.map(() => []), matrix = new Matrix4(), color = new Color();
    for (let i = 0; i < list.length; i += 7) sorted[list[i + 5]].push(list.subarray(i, i + 7));
    return sorted.flatMap((props, kind) => {
      if (!props.length) return [];
      const shape = this.shapes[kind].clone(), delays = new Float32Array(props.length), mesh = new InstancedMesh(shape, material, props.length);
      props.forEach(([x, y, z, turn, size, , delay], i) => {
        const wide = kind === 6 ? size : 1;
        mesh.setMatrixAt(i, matrix.makeRotationY(-turn).scale(new Vector3(wide, kind === 6 ? Math.max(1, size * 0.55) : size, wide)).setPosition(x, y, z));
        mesh.setColorAt(i, kind === 3 ? color.set("#2f4a3a") : color.set(COLORS[Math.floor(Math.abs(Math.sin(Math.floor(x / 14) * 12.9 + Math.floor(z / 14) * 78.2)) * 997) % COLORS.length]));
        delays[i] = delay;
      });
      shape.setAttribute("delay", new InstancedBufferAttribute(delays, 1));
      Object.assign(mesh, { customDepthMaterial: depth, castShadow: true, receiveShadow: true });
      mesh.userData = { middle: [size / 2, size / 2], until: 1500 };
      return [mesh];
    });
  }
}
