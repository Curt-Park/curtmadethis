// What visitors made, in the 3D view: making room for it, letting it rise, and the building site while nobody knows yet what it will look like.
import { Model } from "./clay.js";
import { DUSK } from "./materials.js";
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace, Texture } from "./vendor/three.js";

const TAU = Math.PI * 2, calm = matchMedia("(prefers-reduced-motion: reduce)"), LATE = 3.2, PHOTO = 42; // new parts rise when the clock of their tile stands here
const v = (lat) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2, KINDS = ["broad", "fir", "bush", "rock", "slender", "palm"];
export const inside = (ring, x, z) => { let is = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) is = !is; } return is; };
const open = (text, Kind) => new Kind(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
export const unpack = ({ p, n, u, l, i, t }) => ({ p: open(p, Float32Array), n: open(n, Int8Array), uv: open(u, Float32Array), look: open(l, Uint8Array), index: open(i, Uint32Array), trees: t ? open(t, Float32Array) : null });
const parts = (model) => ({ p: new Float32Array(model.positions), n: Int8Array.from(model.normals, (value) => value * 127), uv: new Float32Array(model.uvs), look: new Uint8Array(model.looks), index: new Uint32Array(model.index) });

/** How far a point is from an outline. */
const beside = (ring, x, z) => Math.min(...ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); }));
/** Keeps what stands in one place, by name. */
export class Made {
  solids = new Map();
  constructor(place) { this.place = place; }

  /** Longitude and latitude to metres from the middle of the view, and back. */
  at(lon, lat) { const { place } = this; return [((((lon - place.lon + 540) % 360) + 360) % 360 - 180) / 360 * place.metres, (v(lat) - v(place.lat)) * place.metres]; }
  back(x, z) { const { place } = this; return [place.lon + (x / place.metres) * 360, (Math.atan(Math.sinh(Math.PI * (1 - 2 * (v(place.lat) + z / place.metres)))) * 180) / Math.PI]; }
  ring(site) { return site.rings[0].map(([lon, lat]) => this.at(lon, lat)); }
  tileAt(x, z) { const { size, tiles } = this.place; return [...tiles.entries()].find(([, { group }]) => group && x >= group.position.x && z >= group.position.z && x < group.position.x + size && z < group.position.z + size); }

  /** What the map put here sinks into the ground: every house whose middle lies on the site. `only`: just this tile. */
  clear(site, { slow = true, only } = {}) {
    if (site.mode !== "replace") return;
    const { place } = this, ring = this.ring(site), { size } = place, [west, east, north, south] = [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[1]))];
    for (const [key, { group }] of place.tiles) {
      if (!group || (only && key !== only)) continue; const { x: left, z: top } = group.position; if (east < left || west > left + size || south < top || north > top + size) continue;
      for (const mesh of group.children) {
        const { position, info } = mesh.geometry?.attributes ?? {}; if (!position || !info || mesh.userData.visitor || mesh.isInstancedMesh) continue;
        const houses = new Map(), P = position.array, I = info.array, pad = 90; // points of one house share a seed
        for (let i = 0; i < position.count; i++) { const x = P[i * 3] + left, z = P[i * 3 + 2] + top; if (x < west - pad || x > east + pad || z < north - pad || z > south + pad) continue; const seed = I[i * 3 + 2]; let list = houses.get(seed); if (!list) houses.set(seed, (list = [])); let one = list.find((house) => Math.hypot(house.x / house.n - x, house.z / house.n - z) < pad); if (!one) list.push((one = { x: 0, z: 0, n: 0, points: [] })); one.x += x; one.z += z; one.n++; one.points.push(i); }
        const isFront = !!mesh.geometry.attributes.height, gone = [], cut = new Set(); // a house that reaches far beyond the site is a palace of many wings: only the faces that belong to the site go
        if (isFront) for (const list of houses.values()) for (const { points } of list) for (const i of points) { const x = P[i * 3] + left, z = P[i * 3 + 2] + top; if (inside(ring, x, z) || beside(ring, x, z) < 1.7) gone.push(i); } // shop windows hang on the walls
        if (!isFront) for (const list of houses.values()) for (const { x, z, n, points } of list) { let [w, e, no, so] = [1e9, -1e9, 1e9, -1e9]; for (const i of points) { const px = P[i * 3] + left, pz = P[i * 3 + 2] + top; w = Math.min(w, px); e = Math.max(e, px); no = Math.min(no, pz); so = Math.max(so, pz); } const beyond = Math.max(west - w, e - east, north - no, so - south); if (points.length > 4000 || (beyond > 25 && beyond > Math.max(east - west, south - north) * 0.25)) for (const i of points) cut.add(i); else if (inside(ring, x / n, z / n)) for (const i of points) gone.push(i); }
        if (cut.size) { const { index } = mesh.geometry, N = mesh.geometry.attributes.normal, all = index.array, out = new Set(); for (let t = 0; t < all.length; t += 3) { const [a, b, c] = [all[t], all[t + 1], all[t + 2]]; if (!cut.has(a)) continue; const x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3 + left - N.getX(a) * 0.6, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 + top - N.getZ(a) * 0.6; const ys = [P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1]], small = Math.max(...ys) - Math.min(...ys) < 4.6; if (inside(ring, x, z) || (small && [a, b, c].every((i) => beside(ring, P[i * 3] + left, P[i * 3 + 2] + top) < 2))) out.add(a).add(b).add(c); } gone.push(...out); } // half a step into the wall: that tells whose wall it is where two wings touch; shop fronts and signs hang just outside
        if (!gone.length) continue;
        const from = gone.map((i) => P[i * 3 + 1]), began = performance.now(), deep = isFront ? 6 : gone.reduce((most, i) => Math.max(most, I[i * 3]), 0) + 3, instant = !slow || calm.matches;
        const sink = () => { const t = instant ? 1 : Math.min(1, (performance.now() - began) / 1100); gone.forEach((i, k) => { P[i * 3 + 1] = from[k] - deep * t * t - (t === 1 ? 60 : 0); }); position.needsUpdate = true; place.renderer.shadowMap.needsUpdate = true; if (t < 1) requestAnimationFrame(sink); }; sink();
      }
    }
  }

  /** Puts something up in place of what had the same name. The first `standing` points are there already, the rest rises. */
  raise(name, site, { p, n, uv, look, index: all, trees }, standing = Infinity, photo = null) {
    const { place } = this, [sx, sz] = this.at(site.lon, site.lat), found = this.tileAt(sx, sz); if (!found?.[1].build) return false;
    const [key, entry] = found, { x: left, z: top } = entry.group.position, count = p.length / 3, shown = photo ? all.filter((_, i) => look[all[i - (i % 3)] * 4 + 3] === PHOTO) : [], index = shown.length ? all.filter((_, i) => look[all[i - (i % 3)] * 4 + 3] !== PHOTO) : all, zero = place.heightAt(sx, sz), position = new Float32Array(p.length), normal = new Int8Array(count * 4), info = new Float32Array(p.length); let tall = 0;
    for (let i = 0; i < count; i++) { position[i * 3] = p[i * 3] + sx - left; position[i * 3 + 1] = p[i * 3 + 1] + zero; position[i * 3 + 2] = p[i * 3 + 2] + sz - top; normal[i * 4] = n[i * 3]; normal[i * 4 + 1] = n[i * 3 + 1]; normal[i * 4 + 2] = n[i * 3 + 2]; info[i * 3] = Math.max(0.01, p[i * 3 + 1] + 2); info[i * 3 + 1] = i < standing ? 0 : LATE; info[i * 3 + 2] = 7; tall = Math.max(tall, p[i * 3 + 1]); }
    if (standing < count) entry.clock.value = Math.min(entry.clock.value, LATE);
    const mesh = count ? entry.build({ position, normal, uv, look, info, index }, { visitor: true }) : null, before = this.solids.get(name); this.solids.set(name, { mesh, board: shown.length ? this.#board(entry, photo, { position, normal, uv, index: shown }, standing) : null, tile: key, tall, site, leaves: this.#plant(name, entry, trees, sx, sz, standing === Infinity ? 0 : LATE) });
    this.#drop(before); place.renderer.shadowMap.needsUpdate = true; return true;
  }
  /** The picture of the visitor, on what was made for it. Shines a little by day and more at dusk. */
  #board(entry, url, { position, normal, uv, index }, standing) {
    const shape = new BufferGeometry(), image = new Image(), map = new Texture(image); image.onload = () => { map.needsUpdate = true; }; image.src = url; map.colorSpace = SRGBColorSpace; map.flipY = false; map.anisotropy = 8; shape.setAttribute("position", new BufferAttribute(position, 3)); shape.setAttribute("normal", new BufferAttribute(normal, 4, true)); shape.setAttribute("uv", new BufferAttribute(uv, 2)); shape.setIndex(new BufferAttribute(index, 1));
    const material = new MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, color: 0x8c8c8c, roughness: 0.55 }), board = new Mesh(shape, material); board.receiveShadow = true; board.onBeforeRender = () => { material.emissiveIntensity = 0.34 + 0.9 * DUSK.value; }; board.userData.visitor = true;
    if (standing !== Infinity && !calm.matches) { board.visible = false; setTimeout(() => { board.visible = true; }, 1500); } entry.group.add(board); return board;
  }
  #plant(name, entry, trees, sx, sz, delay) {
    const { place } = this; if (!trees?.length) return null;
    const { x: left, z: top } = entry.group.position, count = trees.length / 8, seven = new Float32Array(count * 7), tones = new Float32Array(count * 3), key = `made ${name} ${Math.random()}`;
    for (let i = 0; i < count; i++) { const [x, z, kind, size, seed] = trees.subarray(i * 8, i * 8 + 5); seven.set([x + sx - left, place.heightAt(x + sx, z + sz) - 0.15, z + sz - top, size, seed, delay, kind], i * 7); tones.set(trees.subarray(i * 8 + 5, i * 8 + 8), i * 3); }
    const meshes = place.forest.add(key, { trees: seven, left, top, clock: entry.clock, kindOf: (kind) => KINDS[kind] ?? "broad", dry: place.climate > 0, size: place.size, foliage: place.foliage, tones }); for (const mesh of meshes) { mesh.userData.own = true; entry.group.add(mesh); } return { key, meshes };
  }
  #drop(one) { if (!one) return; if (one.mesh) { one.mesh.parent?.remove(one.mesh); one.mesh.geometry.dispose(); } if (one.board) { one.board.parent?.remove(one.board); one.board.geometry.dispose(); one.board.material.map?.dispose(); one.board.material.dispose(); } if (one.leaves) { this.place.forest.remove(one.leaves.key); for (const mesh of one.leaves.meshes) { mesh.parent?.remove(mesh); mesh.dispose(); } } }
  remove(name) { this.#drop(this.solids.get(name)); this.solids.delete(name); if (this.place?.renderer) this.place.renderer.shadowMap.needsUpdate = true; }
  /** A new place: what stood in the old one is gone with its tiles. */
  forget() { for (const { leaves } of this.solids.values()) if (leaves) this.place.forest.remove(leaves.key); this.solids.clear(); }

  /** A bright band around what is meant. */
  mark(site) {
    this.remove("picked"); if (!site) return;
    const { place } = this, model = new Model([150, 96, 255], 38), [sx, sz] = this.at(site.lon, site.lat), zero = place.heightAt(sx, sz), ring = this.ring(site), tall = site.mode === "replace" ? Math.min(3, 1 + site.reach * 0.03) : Math.min(1.6, 0.35 + site.reach * 0.02);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 0.05) return; const steps = Math.ceil(long / 8), side = [(b[1] - a[1]) / long, 0, -(b[0] - a[0]) / long]; for (let k = 0; k < steps; k++) { const [p, q] = [k, k + 1].map((n) => { const x = a[0] + ((b[0] - a[0]) * n) / steps, z = a[1] + ((b[1] - a[1]) * n) / steps, far = Math.hypot(x - sx, z - sz) || 1, out = 1 + 0.9 / far; return [(x - sx) * out, place.heightAt(x, z) - zero, (z - sz) * out]; }); model.flat([[p[0], p[1] - 1, p[2]], [q[0], q[1] - 1, q[2]], [q[0], q[1] + tall, q[2]], [p[0], p[1] + tall, p[2]]], side); } });
    this.raise("picked", site, parts(model));
  }

  /** Scaffolding and a crane, or just a fence around a spot. */
  scaffold(name, site) {
    const { place } = this, model = new Model([176, 180, 184], 9), [sx, sz] = this.at(site.lon, site.lat), zero = place.heightAt(sx, sz), ring = this.ring(site).map(([x, z]) => [x - sx, z - sz]), low = (x, z) => place.heightAt(x + sx, z + sz) - zero, wide = Math.max(...ring.map((q) => Math.hypot(...q))), isHouse = site.mode === "replace", tall = isHouse ? Math.min(30, 7 + wide * 0.22) : 0;
    const posts = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), count = Math.max(1, Math.round(long / Math.max(isHouse ? 4 : 2, wide / 14))); for (let k = 0; k < count; k++) posts.push([a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count]); });
    posts.forEach(([x, z], i) => {
      const [nx, nz] = posts[(i + 1) % posts.length], y = low(x, z), next = low(nx, nz), fence = i % 2 ? [226, 96, 38] : [236, 234, 228];
      if (isHouse) { model.tube([[x, y - 1, z], [x, y + tall, z]], 0.13, { sides: 5 }); for (let level = 1; level * 3.4 < tall; level++) { model.tube([[x, y + level * 3.4, z], [nx, next + level * 3.4, nz]], 0.09, { sides: 4 }); if (level % 2 === i % 2) model.tube([[x, y + (level - 1) * 3.4, z], [nx, next + level * 3.4, nz]], 0.07, { sides: 4 }); } }
      const high = isHouse ? 2.1 : 1, out = 1.03, [ax, az, bx, bz] = [x * out, z * out, nx * out, nz * out], length = Math.hypot(bx - ax, bz - az) || 1; model.flat([[ax, y - (isHouse ? 1 : 0), az], [bx, next - (isHouse ? 1 : 0), bz], [bx, next + high, bz], [ax, y + high, az]], [(bz - az) / length, 0, -(bx - ax) / length], { color: fence, style: 5 });
    });
    const mast = isHouse ? Math.min(90, tall * 2 + 14) : Math.min(40, 9 + wide * 0.5), crane = [232, 178, 40], arm = isHouse ? Math.min(70, wide * 0.9 + 12) : Math.min(40, wide + 2), k = isHouse ? 1 : 0.5; // and a crane in the middle
    for (const [a, b] of [[k, k], [k, -k], [-k, k], [-k, -k]]) model.tube([[a, -1, b], [a, mast, b]], 0.17 * k, { sides: 4, color: crane }); for (let y = 0; y < mast; y += 3 * k) for (const [a, b, c, d] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) model.tube([[a * k, y, b * k], [c * k, y + 3 * k, d * k]], 0.09 * k, { sides: 4, color: crane });
    model.within({ at: [0, mast, 0], size: k }, () => { const reach = arm / k; model.block([0, 0, 0], [2.6, 2.4, 2.6], { color: [240, 240, 236] }).tube([[-reach * 0.3, 2.6, 0], [reach, 2.6, 0]], 0.42, { sides: 4, color: crane }).tube([[0, 8, 0], [reach * 0.9, 2.8, 0]], 0.09, { sides: 4 }).tube([[0, 2, 0], [0, 8, 0]], 0.3, { sides: 4, color: crane }).tube([[0, 8, 0], [-reach * 0.28, 2.8, 0]], 0.09, { sides: 4 }).block([-reach * 0.28, -0.4, 0], [3.4, 2.6, 2], { color: [120, 122, 124] }).tube([[reach * 0.62, 2.4, 0], [reach * 0.62, -mast * 0.5 / k, 0]], 0.06, { sides: 4 }); });
    this.raise(name, site, parts(model), 0);
  }

  /** Something big: the side from which the houses around hide the least of it. `tilts`: from nearly level to steep. */
  outlook(site, tall, away, turn, tilts = [1.24, 1.12, 1, 0.86, 0.7, 0.52], sides = [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2, -1.7, 1.7, -2.3, 2.3, 3.1]) {
    const { place } = this, [x, z] = this.at(site.lon, site.lat), ground = place.heightAt(x, z), roofs = (px, pz) => place.heightAt(px, pz) + place.roofAt(px, pz, true), reach = site.reach * 0.6, spots = [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]]; let best = null;
    for (const tilt of tilts) for (const side of sides) {
      const to = turn + side, eye = [x - Math.sin(to) * Math.sin(tilt) * away, z + Math.cos(to) * Math.sin(tilt) * away], high = ground + Math.cos(tilt) * away; let hidden = 0;
      for (const [dx, dz] of spots) for (let k = 1; k <= 14; k++) { const t = k / 14, px = x + dx + (eye[0] - x - dx) * t, pz = z + dz + (eye[1] - z - dz) * t; if (Math.hypot(px - x, pz - z) > site.reach * 0.95 && roofs(px, pz) + 2 > ground + tall * 0.25 * (1 - t) + (high - ground) * t) { hidden++; break; } }
      const cost = hidden + Math.abs(side) * 0.12 + (1.24 - tilt) * 1.1; if (!best || cost < best.cost) best = { cost, tilt, to };
    }
    return best;
  }

  /** Glides to where the whole thing fits into the window, from a side where no neighbour stands in the way. */
  show(site, tall = 0, takes = 2, least = 0) {
    const { place } = this, [x, z] = this.at(site.lon, site.lat), { target } = place.controls, offset = place.camera.position.clone().sub(target), far0 = offset.length(), turn = Math.atan2(-offset.x, offset.z), wanted = Number.isFinite(site.front) ? Math.PI + (site.front * Math.PI) / 180 : turn, narrow = innerWidth < innerHeight ? 1.5 : 1, away = Math.max(least || (site.mode === "replace" ? 85 : 26), site.reach * (site.mode === "replace" ? 2.25 : 2.5) * narrow, tall * 4.1 * (narrow > 1 ? 1.2 : 1));
    const near = (to) => turn + (((((to - turn) % TAU) + TAU * 1.5) % TAU) - TAU / 2), go = (far, tilt, to, onStreet = false) => { place.greeting = { t: 0, takes: calm.matches ? 0.01 : takes, from: [far0, Math.acos(offset.y / far0), turn, target.x, target.z], to: [far, tilt, near(to), x, z], onStreet }; place.lifting = false; };
    const ground = place.heightAt(x, z), roofs = (px, pz) => place.heightAt(px, pz) + place.roofAt(px, pz, true);
    if (site.mode === "replace" || away > 120) { const { tilt, to } = this.outlook(site, tall, away, wanted); return go(away, tilt, to); }
    // something small: nearer and steeper, until no house stands between it and the eye
    for (const part of [1, 0.8, 0.62]) for (const tilt of [1.24, 1.05, 0.85, 0.62, 0.4]) for (const side of [0, -0.4, 0.4, -0.8, 0.8, -1.3, 1.3, -1.9, 1.9, -2.5, 2.5, 3.1]) {
      const far = away * part, to = wanted + side, isFree = [0.3, 0.45, 0.6, 0.75, 0.9, 1].every((t) => { const px = x - Math.sin(to) * Math.sin(tilt) * far * t, pz = z + Math.cos(to) * Math.sin(tilt) * far * t; return roofs(px, pz) + 1.5 < ground + Math.cos(tilt) * far * t + tall * 0.4 * (1 - t) || roofs(px, pz) - place.heightAt(px, pz) < 0.5; });
      if (isFree) return go(far, tilt, to, true);
    }
    go(away, 0.12, turn, true);
  }

  /** The spot under the pointer: along the line of sight until it meets a roof or the ground. */
  spot(clientX, clientY) {
    const { place } = this, { camera } = place, eye = camera.position, aim = eye.clone().set((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2, 0.5).unproject(camera).sub(eye).normalize();
    for (let far = 2, step = 1.2; far < 4000; far += step) { const x = eye.x + aim.x * far, y = eye.y + aim.y * far, z = eye.z + aim.z * far; if (y < place.heightAt(x, z) + (far < 1500 ? place.roofAt(x, z, true) * 0.72 : 0)) return [x, z]; step = Math.max(1.2, far * 0.006); }
    return null;
  }
}
