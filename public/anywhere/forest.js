// Draws all plants. Whole tiles use the lightest shapes; the plants around the camera are taken out of them on the graphics card
// and drawn from two small pools instead, in full and in medium detail.
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, Vector4 } from "./vendor/three.js";
import { leafMaterials } from "./materials.js";
import { KINDS, leafPictures, plantShapes } from "./plants.js";

export class Forest {
  constructor({ rich, close }, { rise, time, lucid }) {
    this.pictures = leafPictures();
    this.shapes = plantShapes(rich);
    this.uniforms = { rise, time, lucid };
    this.reach = this.wanted = close[1];
    this.most = close[2];
    this.near = close[0];
    this.group = new Group();
    this.tiles = new Map();
    const { material } = leafMaterials({ ...this.uniforms, clock: { value: 99 }, hollow: { value: new Vector4() } }, this.pictures);
    this.pools = KINDS.map((kind) => [0, 1].map((weight) => {
      const most = weight ? this.most : Math.ceil(this.most / 7), shape = this.shapes[kind][weight].clone(), mesh = new InstancedMesh(shape, material, most);
      shape.setAttribute("delay", new InstancedBufferAttribute(new Float32Array(most), 1));
      mesh.setColorAt(0, new Color());
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) attribute.setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    }));
  }

  /** `trees`: 7 numbers per plant; `tones`: a colour of its own for each, or -1; `kindOf(kind, seed)` says what grows here. Returns the meshes for the tile. */
  add(key, { trees, left, top, clock, kindOf, dry, size, foliage, tones }) {
    const green = foliage && foliage.map((value) => ((value * 0.8 + foliage[1] * 0.12) / (foliage[1] * 0.92)) * 0.19 * Math.min(1.25, Math.max(0.75, foliage[1] / 0.05))); // `foliage`: what the satellite saw, as reflectance
    const lists = KINDS.map(() => []), hollow = { value: new Vector4() }, matrix = new Matrix4(), color = new Color(), { material, depth } = leafMaterials({ ...this.uniforms, clock, hollow }, this.pictures);
    for (let i = 0; i < trees.length; i += 7) lists[KINDS.indexOf(kindOf(trees[i + 6], trees[i + 4]))].push(i);
    const meshes = lists.flatMap((list, k) => {
      if (!list.length) return [];
      const kind = KINDS[k], [shape, dot] = [2, 3].map((weight) => this.shapes[kind][weight].clone()), delays = new Float32Array(list.length), mesh = new InstancedMesh(shape, material, list.length);
      list.forEach((i, n) => {
        const [x, y, z, scale, seed, delay] = trees.subarray(i, i + 6), wide = scale * (0.9 + ((seed * 13) % 1) * 0.35), a = (seed * 7) % 1, b = (seed * 17) % 1, c = (seed * 31) % 1;
        mesh.setMatrixAt(n, matrix.makeRotationY(seed * 40).scale(new Vector3(wide, scale * (0.92 + a * 0.2), wide)).setPosition(x, y, z));
        if (kind === "rock") color.setHSL(0.09, 0.1, 0.3 + c * 0.25);
        else if (kind === "bush" && dry) color.setHSL(0.14, 0.3, 0.42);
        else color.setHSL(0.222 + a * 0.075 + (kind === "fir" ? 0.045 : 0), 0.34 + b * 0.18, (kind === "fir" ? 0.23 : 0.29) + c * 0.13);
        if (green && kind !== "rock") { const light = (0.4 + c * 0.8) * (kind === "fir" ? 0.62 : 1), warm = 0.74 + a * 0.42; color.setRGB(green[0] * light * warm, green[1] * light, green[2] * light * (1.25 - b * 0.3)); }
        if (tones?.[(i / 7) * 3] >= 0) color.setRGB(...tones.subarray((i / 7) * 3, (i / 7) * 3 + 3)); // blossom, autumn, or whatever somebody asked for
        mesh.setColorAt(n, color);
        delays[n] = delay;
      });
      for (const lod of [shape, dot]) lod.setAttribute("delay", new InstancedBufferAttribute(delays, 1));
      mesh.userData = { lods: [shape, dot], middle: [size / 2, size / 2], reaches: [size * 0.5 + 700] };
      Object.assign(mesh, { customDepthMaterial: depth, castShadow: true, receiveShadow: true });
      return [Object.assign(mesh, { plantKind: k })];
    });
    this.tiles.set(key, { meshes, left, top, clock, hollow });
    this.at = null;
    return meshes;
  }

  remove(key) { this.tiles.delete(key); this.at = null; }
  clear() { this.tiles.clear(); this.at = null; for (const mesh of this.pools.flat()) mesh.count = 0; }

  update(camera, now, visible) {
    this.group.visible = visible;
    if (!visible) { for (const { hollow } of this.tiles.values()) hollow.value.w = 0; this.at = null; return; }
    const position = camera.position, moved = this.at ? position.distanceTo(this.at) : Infinity;
    let ready = 0;
    for (const { clock } of this.tiles.values()) ready += clock.value > 4.5 ? 1 : 0;
    if (ready === this.ready && (moved < 1.5 || (moved < 40 && now - this.when < 0.12))) return;
    this.when = now;
    this.ready = ready;
    (this.at ??= new Vector3()).copy(position);
    for (let attempt = 0; attempt < 6; attempt++) { if (this.fill(position)) break; this.reach *= 0.78; }
    this.reach = Math.min(this.wanted, this.reach * 1.04);
  }

  /** Picks the plants around the camera. False if there are too many of them. */
  fill({ x: cx, y: cy, z: cz }) {
    const counts = this.pools.map(() => [0, 0]), { reach } = this;
    for (const { meshes, left, top, clock, hollow } of this.tiles.values()) {
      const ready = clock.value > 4.5;
      hollow.value.set(cx - left, cy, cz - top, ready ? reach : 0);
      if (!ready) continue;
      for (const mesh of meshes) {
        const { array } = mesh.instanceMatrix, pools = this.pools[mesh.plantKind], count = counts[mesh.plantKind], colors = mesh.instanceColor.array;
        for (let i = 0; i < mesh.count; i++) {
          const o = i * 16, dx = array[o + 12] + left - cx, dy = array[o + 13] - cy, dz = array[o + 14] + top - cz, away = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (away >= reach) continue;
          const weight = away < this.near && count[0] < pools[0].instanceMatrix.count ? 0 : 1, n = count[weight]++, pool = pools[weight];
          if (n >= pool.instanceMatrix.count) return false;
          const into = pool.instanceMatrix.array, to = n * 16;
          for (let k = 0; k < 16; k++) into[to + k] = array[o + k];
          into[to + 12] += left; into[to + 14] += top;
          for (let k = 0; k < 3; k++) pool.instanceColor.array[n * 3 + k] = colors[i * 3 + k];
        }
      }
    }
    this.pools.forEach((pools, k) => pools.forEach((mesh, weight) => {
      mesh.count = counts[k][weight];
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, mesh.count * attribute.itemSize); attribute.needsUpdate = true; }
    }));
    return true;
  }
}
