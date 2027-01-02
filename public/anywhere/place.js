// Shows one place: terrain to the horizon, and streets, buildings, water and trees around the camera.
import {
  BufferAttribute, BufferGeometry, DirectionalLight, Group, InstancedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, MapControls, Mesh, NoColorSpace,
  PCFShadowMap, PerspectiveCamera, PointLight, PMREMGenerator, Scene, SphereGeometry, Spherical, SRGBColorSpace, Texture, Vector3, Vector4, WebGLRenderer,
} from "./vendor/three.js";
import { AFTERNOON, lightAt, sunAt } from "./daylight.js";
import { Bounce, GROUND } from "./bounce.js";
import { Forest } from "./forest.js";
import { keepsLeft, Life } from "./life.js";
import { Lens } from "./lens.js";
import { Props } from "./props.js";
import { buildingMaterials, DUSK, groundMaterial, LIGHT, NIGHT, SEEN, signMaterial, skyMaterial, standingMaterials, SUN } from "./materials.js";

const FIELD = 36.87, PIXELS = 512, NEAR = 14, EARTH = 40075016.686;

/** How far a web map's camera is from the ground in the middle of the window, in metres. */
export const mapDistance = ({ lat, zoom }) => ((innerHeight / 2 / Math.tan((FIELD * Math.PI) / 360)) * EARTH * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);

const UP = new Vector3(0, 1, 0), nearest = (turn, other) => turn - Math.round((turn - other) / (Math.PI * 2)) * Math.PI * 2;
const smooth = (value) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };

export class Place extends EventTarget {
  constructor(canvas) {
    super();
    const phone = matchMedia("(pointer: coarse)").matches, memory = navigator.deviceMemory ?? 8;
    this.quality = phone || memory < 4
      ? { textures: { near: 1024, detail: 2048, mask: 512, far: 512, trees: 4500 }, detail: 700, reach: 900, shadow: 2048, ratio: 2, band: [2000, 5000], life: { cars: 700, people: 350 }, close: [0, 260, 500], rich: false }
      : { textures: { near: 2048, detail: 4096, mask: 1024, far: 1024, trees: 15000 }, detail: 1000, reach: 1700, shadow: 4096, ratio: 1.6, band: [2700, 6200], life: { cars: 3000, people: 1400 }, close: [170, 650, 2400], rich: true };
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.lens = new Lens(this.renderer, this.quality);
    this.time = { value: 0 };
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.ratio = Math.min(devicePixelRatio, this.quality.ratio);
    this.camera = new PerspectiveCamera(FIELD, 1, 1, 60000);
    this.scene = new Scene();
    this.sky = new Mesh(new SphereGeometry(1, 48, 24), skyMaterial(this.time));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.sky.onBeforeRender = (_, __, camera) => { this.sky.position.copy(camera.position); this.sky.scale.setScalar(camera.far * 0.9); this.sky.updateMatrixWorld(); };
    this.sun = new DirectionalLight("#ffeed8", 7.6);
    this.room = new Scene(); // the sky alone, to learn what light it gives
    this.room.add(new Mesh(this.sky.geometry, skyMaterial(this.time, 1)));
    this.mirror = new PMREMGenerator(this.renderer);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(this.quality.shadow);
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.sun.layers.enable(GROUND);
    this.bounce = new Bounce(this.renderer, this.scene);
    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, maxPolarAngle: 1.5, minDistance: 25, maxDistance: 7000, zoomToCursor: true, rotateSpeed: 0.6, enabled: false });
    this.wish = 1; // the tilt the visitor wants; near the map the view turns to look straight down
    this.controls.addEventListener("start", () => { this.lifting = this.onStreet = false; this.greeting = null; });
    this.rise = { value: 1 };
    this.nearer = { nearer: { value: null }, nearerArea: { value: new Vector4(0, 0, 0, 0) } }; // the closest photo, around the chosen point
    this.close = { image: { value: null }, mask: { value: null }, area: { value: new Vector4() } };
    this.ads = { value: null };
    this.lucid = { value: 19 }; // plants nearer than this do not block the view
    this.forest = new Forest(this.quality, this);
    this.props = new Props();
    this.world = new Group();
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
    this.life = new Life(this.quality.life);
    this.scene.add(this.world, this.life.group, this.forest.group);
    this.tiles = new Map();
    this.worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }) => data.id === this.id && this[`on_${data.type}`](data);
    this.worker.onerror = (event) => this.dispatchEvent(new CustomEvent("failed", { detail: event.message }));
    this.id = 0;
    addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize() {
    const { innerWidth: width, innerHeight: height } = window;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.lens.resize();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Moves the sun. `hour`: 0 to 24, 12 when it stands highest. */
  setHour(hour) {
    this.hour = hour;
    const { sun, degrees } = sunAt(hour, this.lat ?? 40), light = this.light = lightAt(degrees);
    SUN.copy(sun);
    LIGHT.copy(sun); // when it has set, the last light still comes from its side
    LIGHT.y = light.isSun ? Math.max(sun.y, 0.09) : 0.62;
    LIGHT.normalize();
    DUSK.value = light.dusk; NIGHT.value = light.night;
    this.sun.intensity = light.strength;
    this.sun.color.copy(light.color);
    this.lens.exposure = light.exposure;
    this.stale = true;
    this.dispatchEvent(new Event("hour"));
  }
  /** What the sky lights and mirrors, and the shadows, after the sun has moved. */
  relight() {
    this.stale = false;
    const before = this.glimmer, after = this.glimmer = this.mirror.fromScene(this.room, 0, 0.1, 10);
    this.scene.environment = after.texture;
    this.scene.environmentIntensity = this.light.ambience;
    before?.dispose();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Starts loading; "ready" fires once the ground and the buildings at the point itself are there. */
  open(lon, lat) {
    this.clear();
    this.id++;
    this.lon = lon; this.lat = lat;
    SEEN.value = 0; this.foliage = null; this.nearer.nearer.value?.image.close?.(); this.nearer.nearer.value?.dispose(); this.nearer.nearer.value = null; this.nearer.nearerArea.value.set(0, 0, 0, 0);
    this.setHour(AFTERNOON);
    this.stats = { buildings: 0, measured: 0 };
    this.worker.postMessage({ type: "open", id: this.id, lon, lat, textures: this.quality.textures });
  }

  on_ads({ image }) { this.ads.value = picture(image, true, 8); }

  /** A place that lives by its people and lights: they come before its tiles. */
  on_scene({ scene, image }) {
    this.ads.value = picture(image, true, 8);
    this.scenery = scene;
    if (Math.hypot(scene.x, scene.z) < 300) this.setHour(scene.hour);
    this.life.scramble(scene, (x, z) => this.heightAt(x, z));
    this.lamps = scene.glow.map(([x, z, height, color, strength]) => { const lamp = new PointLight(color, 0, 95, 2); lamp.userData = { strength, height }; lamp.position.set(scene.x + x, height, scene.z + z); this.scene.add(lamp); return lamp; });
  }
  on_signs({ x, y, position, normal, uv, info, rise, index, picture: image }) {
    const entry = this.tiles.get(`${x}/${y}`);
    if (!entry?.group) return image.close();
    const texture = picture(image, true, 8), mesh = new Mesh(geometry({ position: [position, 3], normal: [normal, 4, true], uv: [uv, 2], info: [info, 4], height: [rise, 1] }, index), signMaterial(texture, this.ads, { clock: entry.clock, rise: this.rise, time: this.time }));
    entry.clock.value = Math.min(entry.clock.value, 3.5);
    for (let i = 3; i < info.length; i += 4) info[i] = Math.max(0, entry.clock.value) + (info[i] % 0.5);
    mesh.userData = { textures: [texture], own: true };
    entry.group.add(entry.signs = mesh);
    if (this.scenery) this.life.scene.isBuilt = true;
  }

  clear() {
    this.stop();
    for (const lamp of this.lamps ?? []) { this.scene.remove(lamp); lamp.dispose(); }
    this.lamps = null; this.scenery = null;
    this.ads.value?.image.close?.(); this.ads.value?.dispose(); this.ads.value = null;
    this.world.traverse(discard);
    this.world.clear();
    this.tiles.clear();
    this.life.clear();
    this.forest.clear();
    this.bounce.forget();
    this.far = null; this.heights = null; this.settled = false; this.closeKey = null; this.closeBusy = false;
    this.close.area.value.w = 0;
  }

  heightAt(x, z) {
    const { heights, across, left, top, farSize } = this, limit = across - 1.001;
    const px = Math.min(limit, Math.max(0, ((x - left) / farSize) * PIXELS - 0.5)), py = Math.min(limit, Math.max(0, ((z - top) / farSize) * PIXELS - 0.5));
    const column = Math.floor(px), row = Math.floor(py), fx = px - column, fy = py - row, at = row * across + column;
    return (heights[at] * (1 - fx) + heights[at + 1] * fx) * (1 - fy) + (heights[at + across] * (1 - fx) + heights[at + across + 1] * fx) * fy;
  }

  /** How high houses reach here; `soon`: also those that are still growing. */
  roofAt(x, z, soon = false) {
    let highest = 0;
    for (const { roofs, left, top, clock } of this.tiles.values()) {
      if (!roofs || (clock.value < 1 && !soon) || x < left || z < top || x > left + this.size || z > top + this.size) continue;
      const across = Math.ceil(this.size / 8), i = Math.floor((x - left) / 8), j = Math.floor((z - top) / 8);
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) highest = Math.max(highest, roofs[Math.min(across - 1, Math.max(0, j + dj)) * across + Math.min(across - 1, Math.max(0, i + di))]);
    }
    return highest * (soon ? 1 : this.rise.value);
  }

  /** Tells how much of the first view is there, 0 to 1. */
  tell(done) { this.dispatchEvent(new CustomEvent("progress", { detail: done })); }
  on_step({ done }) { this.tell(done * 0.45); }
  on_fetched({ x, y }) { if (this.needed?.has(`${x}/${y}`)) { this.fetched++; this.tellTiles(); } }
  tellTiles() { this.tell(0.45 + 0.55 * (Math.min(this.fetched, this.first) * 0.5 + (this.first - this.needed.size) * 0.5) / this.first); }

  on_terrain({ mark, climate, flora, taxi, cabs, heights, across, left, top, farSize, size, metres }) {
    Object.assign(this, { flora, taxi, cabs });
    Object.assign(this, { mark, climate, heights, across, left, top, farSize, size, metres });
    this.snowLine = 5600 - Math.max(0, Math.abs(this.lat) - 25) * 115; // metres above the sea, roughly
    this.far = new Group();
    this.world.add(this.far);
    this.controls.target.set(0, this.heightAt(0, 0), 0);
    const [u, v] = this.mercator = [(this.lon + 180) / 360, (1 - Math.asinh(Math.tan((this.lat * Math.PI) / 180)) / Math.PI) / 2];
    this.corner = [Math.floor(u * 2 ** NEAR), Math.floor(v * 2 ** NEAR)];
    const at = (x, z) => `${Math.floor(u * 2 ** NEAR + x / size)}/${Math.floor(v * 2 ** NEAR + z / size)}`, own = at(0, 0);
    this.needed = new Set([own, ...[-450, 450].flatMap((x) => [at(x, 0), at(0, x), at(x, -450), at(x, 450)])]); // shown only once these are there
    for (const key of this.needed) this.want(...key.split("/").map(Number));
    this.own = own;
    this.first = this.needed.size;
    this.fetched = 0;
  }

  on_far({ column, row, image, mask, seen }) {
    if (seen) SEEN.value = 1;
    // 4 x 4 pieces, each the size of a near tile, so that a piece can step aside once its near tile is there
    const x = this.left + column * this.farSize, z = this.top + row * this.farSize, step = this.farSize / 4;
    const textures = [picture(image, true, 4), picture(mask, false, 1)], material = groundMaterial(...textures, this.time, { ...this.close, area: { value: new Vector4() } }, this.climate, this.rise, this.snowLine);
    const [firstX, firstY] = [Math.floor(this.mercator[0] * 2 ** 12) - 1 + column, Math.floor(this.mercator[1] * 2 ** 12) - 1 + row];
    for (let i = 0; i < 16; i++) {
      const cx = i % 4, cy = i >> 2, piece = new Mesh(this.landscape(x + cx * step, z + cy * step, step, 40, [cx / 4, cy / 4, 1 / 4]), material);
      piece.name = `${firstX * 4 + cx}/${firstY * 4 + cy}`;
      piece.position.set(x + cx * step, 0, z + cy * step);
      piece.visible = !this.tiles.get(piece.name)?.group;
      piece.receiveShadow = true;
      piece.layers.enable(GROUND);
      if (!i) piece.userData = { textures, own: true };
      this.far.add(piece);
    }
  }

  landscape(x0, z0, size, cells, [u0, v0, span] = [0, 0, 1]) {
    const across = cells + 3, positions = new Float32Array(across * across * 3), uvs = new Float32Array(across * across * 2), normals = new Float32Array(across * across * 3), index = [], step = size / cells, normal = new Vector3();
    for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
      const skirt = !i || !j || i === across - 1 || j === across - 1, cx = Math.min(cells, Math.max(0, i - 1)), cy = Math.min(cells, Math.max(0, j - 1)), x = cx * step, z = cy * step, at = j * across + i, d = this.farSize / PIXELS;
      positions.set([x, this.heightAt(x0 + x, z0 + z) - (skirt ? 40 : 0), z], at * 3);
      uvs.set([u0 + (cx / cells) * span, v0 + (cy / cells) * span], at * 2);
      normal.set(this.heightAt(x0 + x - d, z0 + z) - this.heightAt(x0 + x + d, z0 + z), 2 * d, this.heightAt(x0 + x, z0 + z - d) - this.heightAt(x0 + x, z0 + z + d)).normalize();
      normals.set(normal.toArray(), at * 3);
      if (i < across - 1 && j < across - 1) index.push(at, at + across, at + 1, at + 1, at + across, at + across + 1);
    }
    return geometry({ position: [positions, 3], uv: [uvs, 2], normal: [normals, 3] }, index);
  }

  want(x, y) {
    const key = `${x}/${y}`;
    if (this.tiles.has(key)) return;
    this.tiles.set(key, { x, y });
    this.worker.postMessage({ type: "tile", id: this.id, x, y });
  }

  on_tile({ x, y, left, top, mesh, blocks, trees, parked, foliage, above, props, boats, lines, roofs, image, mask, title, stats }) {
    const key = `${x}/${y}`, entry = this.tiles.get(key);
    if (!entry) { image.close(); mask.close(); return; }
    const clock = entry.clock = { value: -0.05 }, group = entry.group = new Group();
    group.position.set(left, 0, top);
    const textures = [picture(image, true, 8), picture(mask, false, 2)];
    const [land, cover] = textures, sight = above && { image: picture(above.image, true, 16), tint: picture(above.tint, false, 1), dark: above.dark, area: new Vector4(left, top, 1 / this.size, 0.92), ...this.nearer }; if (sight) textures.push(sight.image, sight.tint);
    const ground = new Mesh(this.landscape(left, top, this.size, 96), groundMaterial(land, cover, this.time, this.close, this.climate, this.rise, this.snowLine, sight || undefined));
    ground.receiveShadow = ground.castShadow = true;
    ground.layers.enable(GROUND);
    ground.userData = { textures, own: true };
    group.add(ground);
    const { material, depth } = buildingMaterials(clock, this.rise, this.time, sight || undefined)
    entry.build = (part, userData) => {
      if (!part.index.length) return;
      const solid = new Mesh(geometry({ position: [part.position, 3], normal: [part.normal, 4, true], uv: [part.uv, 2], look: [part.look, 4], info: [part.info, 3] }, part.index), material);
      group.add(Object.assign(solid, { customDepthMaterial: depth, castShadow: true, receiveShadow: true, userData }));
      return solid;
    };
    entry.build(mesh, { own: true });
    for (const part of blocks) entry.build(part, { middle: [part.x, part.z], until: part.until ?? 780 });
    if (foliage) this.foliage = foliage;
    this.plant(key, group, { trees, parked, props, left, top }, clock);
    this.life.add(key, { left, top, lines, boats, clock }, { leftHand: keepsLeft(this.lon, this.lat), taxi: this.taxi, cabs: this.cabs });
    this.world.add(group);
    this.hideFar(key, false);
    Object.assign(entry, stats, { roofs, left, top });
    this.closeKey = null; // a sharper picture is possible now
    this.renderer.shadowMap.needsUpdate = true;
    this.dispatchEvent(new CustomEvent("built", { detail: key }));
    if (key === this.own) this.title = title;
    this.arrived(key);
  }

  /** A famous thing, sculpted after its town was there. It grows out of the ground by itself. */
  on_mark({ x, y, part }) {
    const entry = this.tiles.get(`${x}/${y}`);
    if (!entry?.build) return;
    entry.clock.value = Math.min(entry.clock.value, 3.5); // everything else has grown by then
    for (let i = 1; i < part.info.length; i += 3) part.info[i] = Math.max(0, entry.clock.value);
    entry.build(part, {});
    this.renderer.shadowMap.needsUpdate = true;
    this.dispatchEvent(new CustomEvent("built", { detail: `${x}/${y}` }));
  }

  arrived(key) {
    if (!this.needed.delete(key)) return;
    this.tellTiles();
    if (this.needed.size) return;
    this.settled = true;
    this.dispatchEvent(new Event("ready"));
  }

  hideFar(key, visible) { const piece = this.far?.children.find((child) => child.name === key); if (piece) piece.visible = visible; }

  plant(key, group, { trees, parked, props, left, top }, clock) {
    const { material, depth } = standingMaterials(clock, this.rise), withDelay = (shape, delays) => shape.setAttribute("delay", new InstancedBufferAttribute(delays, 1));
    const cold = Math.min(1, Math.max(0, (Math.abs(this.lat) - 38) / 26)), hot = Math.min(1, Math.max(0, (35 - Math.abs(this.lat)) / 10));
    const { flora } = this, kindOf = (kind, seed) => { // more firs towards the poles, palms towards the equator
      const luck = (seed * 97) % 1;
      if (!kind && flora) return luck < flora.fir ? "fir" : luck > 1 - flora.palm ? "palm" : (seed * 211) % 1 < flora.slender ? "slender" : "broad";
      return kind ? ["bush", "rock"][kind - 1] : luck < cold * 0.4 + 0.03 ? "fir" : luck > 1 - hot * (this.climate ? 0.7 : 0.35) ? "palm" : (seed * 211) % 1 < 0.36 ? "slender" : "broad";
    };
    const cars = this.life.parked(parked, material, depth, withDelay, key === this.own, this.size);
    for (const mesh of [...cars, ...this.props.add(props, { material, depth }, this.size), ...this.forest.add(key, { trees, left, top, clock, kindOf, dry: this.climate > 0, size: this.size, foliage: this.foliage })]) { mesh.userData.own = true; group.add(mesh); }
  }

  on_nearer({ image, left, top, size }) { const { nearer, nearerArea } = this.nearer; nearer.value = picture(image, true, 16); nearerArea.value.set(left, top, 1 / size, 1); }
  on_detail({ left, top, size, image, mask }) {
    for (const uniform of [this.close.image, this.close.mask]) { uniform.value?.image.close?.(); uniform.value?.dispose(); }
    this.close.image.value = picture(image, true, 8);
    this.close.mask.value = picture(mask, false, 2);
    this.close.area.value.set(left, top, 1 / size, 1);
    this.closeBusy = false;
  }

  on_what({ found }) { this.dispatchEvent(new CustomEvent("what", { detail: found })); }
  /** What the map knows about a point, in metres from the middle. */
  ask(x, z) { return new Promise((resolve) => { const stop = setTimeout(() => resolve({}), 6000); this.addEventListener("what", ({ detail }) => { clearTimeout(stop); resolve(detail); }, { once: true }); this.worker.postMessage({ type: "what", id: this.id, x, z }); }); }

  on_failed({ job, x, y, message }) {
    if (job === "what") return this.on_what({ found: {} });
    const key = `${x}/${y}`;
    if (job === "tile" && key !== this.own) { this.tiles.delete(key); this.pause = performance.now() + 5000; this.arrived(key); return; }
    this.closeBusy = false;
    if (job !== "detail") this.dispatchEvent(new CustomEvent("failed", { detail: message }));
  }

  /** Metres from this point to where a web map is looking, east and south. */
  locate({ lon, lat }) {
    const [u, v] = this.mercator, east = (lon + 180) / 360 - u;
    return [(east - Math.round(east)) * this.metres, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2 - v) * this.metres];
  }
  /** Is this spot part of the land that is loaded already? */
  covers(view) { return this.settled && this.locate(view).every((metres) => Math.abs(metres) < this.farSize); }

  /** The same view as a web map: { lon, lat, zoom, pitch, bearing }. */
  matchMap(view) { this.look(mapDistance(view), (view.pitch * Math.PI) / 180, (view.bearing * Math.PI) / 180, ...this.locate(view)); }

  /** The web map view that shows what the camera sees now. */
  get mapView() {
    const { target } = this.controls, { x, y, z } = this.camera.position.clone().sub(target), distance = Math.hypot(x, y, z), [u, v] = this.mercator;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * (v + target.z / this.metres)))) * 180) / Math.PI;
    return {
      center: [(u + target.x / this.metres) * 360 - 180, lat], zoom: Math.log2(mapDistance({ lat, zoom: 0 }) / distance),
      pitch: (Math.acos(y / distance) * 180) / Math.PI, bearing: (Math.atan2(-x, z) * 180) / Math.PI,
    };
  }

  look(distance, tilt, turn, x = 0, z = 0) {
    tilt = Math.max(0.02, tilt); // straight down has no direction
    if (tilt > 0.6) this.wish = tilt;
    this.angle = null;
    const { target } = this.controls;
    target.set(x, this.heightAt(x, z), z);
    this.camera.position.set(target.x - Math.sin(turn) * Math.sin(tilt) * distance, target.y + Math.cos(tilt) * distance, target.z + Math.cos(turn) * Math.sin(tilt) * distance);
    this.controls.update();
  }

  /** Glides to the front of the famous thing that was asked for, near enough to fill the window. */
  greet() {
    if (!this.mark) return;
    const { target } = this.controls, { x, y, z } = this.camera.position.clone().sub(target), distance = Math.hypot(x, y, z), { mark } = this, turn = Math.atan2(-x, z), away = Math.max(26, mark.tall * 4.5);
    const [to, tilt] = mark.exactly ?? this.clearView(mark.x, mark.z, away, mark.front + Math.PI, [mark.tilt ?? 1.2, 1.0, 0.75, 0.5, 0.25], mark.tall);
    this.greeting = { t: 0, takes: 3.2, from: [distance, Math.acos(y / distance), turn, target.x, target.z], to: [away, tilt, nearest(to, turn), mark.x, mark.z] };
  }
  /** The side, as near as possible to the wanted one, from which no house stands in the way: [turn, tilt]. */
  clearView(x, z, away, wanted, tilts, tall = 0) {
    const isFree = (turn, tilt) => [0.35, 0.5, 0.65, 0.8, 0.92, 1].every((t) => {
      const px = x - Math.sin(turn) * Math.sin(tilt) * away * t, pz = z + Math.cos(turn) * Math.sin(tilt) * away * t;
      return this.heightAt(px, pz) + this.roofAt(px, pz, true) + 4 < this.heightAt(x, z) + Math.cos(tilt) * away * t + tall * 0.3 * (1 - t);
    });
    for (const tilt of tilts) for (const side of [0, -0.5, 0.5, -1, 1, -1.6, 1.6, 2.4, 3.1]) if (isFree(wanted + side, tilt)) return [wanted + side, tilt];
    return [wanted, tilts[0]];
  }

  /** One of the ready-made angles: "top", "tilted" or "street". The spot looked at stays the same. */
  angleTo(name) {
    const { target } = this.controls, { x, y, z } = this.camera.position.clone().sub(target), distance = Math.hypot(x, y, z), turn = Math.atan2(-x, z);
    const away = name === "street" ? Math.min(distance, 95) : name === "tilted" ? Math.max(distance, 160) : distance;
    const go = (far, tilt, to, px = target.x, pz = target.z) => { this.lifting = this.onStreet = false; this.greeting = { t: 0, takes: this.calm.matches ? 0.01 : 1.3, from: [distance, Math.acos(y / distance), turn, target.x, target.z], to: [far, tilt, nearest(to, turn), px, pz] }; };
    if (name === "top") return go(away, 0.02, turn);
    if (name === "tilted") return go(away, Math.PI / 3, turn);
    const { mark } = this, atMark = mark && Math.hypot(mark.x - target.x, mark.z - target.z) < 40, street = !atMark && this.life.street(target.x, target.z);
    if (!street || street.away > 300) { const far = atMark && !mark.tilt ? Math.max(away, mark.tall * 4) : away; // statues in full, halls from close by
      return go(far, ...this.clearView(target.x, target.z, far, turn, [1.42, 1.32, 1.2, 1.05], atMark ? mark.tall : 0).reverse()); }
    const sides = [46, -46].map((metres) => { const [cx, cz] = street.back(metres), dx = cx - street.x, dz = cz - street.z; return { far: Math.hypot(dx, dz), to: Math.atan2(-dx, dz), climb: this.heightAt(cx, cz) - this.heightAt(street.x, street.z) }; });
    const { far, to, climb } = sides.sort((a, b) => Math.cos(b.to - turn) - Math.cos(a.to - turn))[0], up = Math.max(3, climb + 7.5); // just above the cars, looking down the street
    go(Math.hypot(far, up), Math.atan2(far, up), to, street.x, street.z);
    this.greeting.onStreet = true;
  }
  /** Turns and tilts for as long as it is not set back to 0, 0. Each from -1 to 1: right, and up. */
  steer(right, up) { this.steering = right || up ? [right, up] : null; if (this.steering) { this.greeting = null; this.lifting = this.onStreet = false; } }
  turnAround(step) {
    const { target } = this.controls, [right, up] = this.steering, offset = this.camera.position.clone().sub(target).applyAxisAngle(UP, right * step * 1.05);
    this.camera.position.copy(target).add(offset);
    this.wish = Math.min(1.5, Math.max(0.02, this.wish - up * step * 0.75));
  }
  glide(step) {
    const { from, to } = this.greeting, t = smooth((this.greeting.t += step / this.greeting.takes)), at = (i) => from[i] + (to[i] - from[i]) * t;
    this.look(from[0] * (to[0] / from[0]) ** t, at(1), at(2), at(3), at(4));
    this.wish = at(1);
    if (this.greeting.t >= 1) { this.onStreet = !!this.greeting.onStreet; this.greeting = null; }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lifting = false;
    this.shown = 0;
    this.controls.enabled = true;
    this.last = performance.now();
    this.slow = 0;
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }
  stop() { this.running = this.onStreet = false; this.greeting = this.steering = null; this.controls.enabled = false; this.opacity = 0; this.renderer.domElement.style.opacity = 0; this.renderer.setAnimationLoop(null); }

  /** Climbs until the flat map has taken over. */
  lift() { this.lifting = true; }

  frame(now) {
    const passed = (now - this.last) / 1000, step = Math.min(0.05, passed);
    this.last = now;
    this.time.value += step;
    if (this.stale) this.relight();
    this.adapt(passed);
    let growing = false;
    for (const { clock } of this.tiles.values()) if (clock && clock.value < 4.6) { clock.value += step; growing = true; }
    this.busy = growing || [...this.tiles.values()].some((tile) => !tile.group);
    if (this.greeting) this.glide(step);
    if (this.steering) this.turnAround(step);
    this.tilt(step);
    this.follow();
    for (const lamp of this.lamps ?? []) { const { strength, height } = lamp.userData; lamp.position.y = this.heightAt(lamp.position.x, lamp.position.z) + height; lamp.intensity = strength * DUSK.value * this.rise.value * (0.86 + 0.14 * Math.sin(this.time.value * 1.7 + strength)); }
    const { away } = this;
    this.rise.value = 1 - smooth(away / 0.85);
    this.life.update(this.calm.matches ? 0 : step, this.controls.target, this.camera.position, this.rise.value);
    this.forest.update(this.camera, this.time.value, this.distance < 1500 && this.rise.value > 0.99);
    this.lucid.value = Math.min(60, Math.max(19, this.distance * 0.38));
    this.shade(growing || (away > 0 && away !== this.wasAway));
    this.wasAway = away;
    const lod = this.distance > 520 ? 1 : 0;
    if (lod !== this.lod) { this.lod = lod; this.renderer.shadowMap.needsUpdate = true; }
    const { x: eyeX, y: eyeY, z: eyeZ } = this.camera.position;
    for (const { group } of this.tiles.values()) for (const mesh of group?.children ?? []) {
      const { lods, middle, until, reaches } = mesh.userData;
      if (!middle) continue;
      const away = Math.hypot(eyeX - group.position.x - middle[0], eyeY - this.controls.target.y, eyeZ - group.position.z - middle[1]);
      if (until) mesh.visible = away < until;
      if (lods) { const level = reaches.findIndex((reach) => away < reach); mesh.geometry = lods[level < 0 ? lods.length - 1 : level]; }
    }
    const isRelit = this.renderer.shadowMap.needsUpdate;
    this.lens.shoot(this.scene, this.camera, { air: 0.000013 * (1 - smooth(away * 1.6)), time: this.time.value, focus: this.controls.target, toy: 1 - smooth(away * 1.8) });
    if (this.rise.value > 0) this.bounce.update(this.controls.target, this.distance, isRelit);
    this.shown = Math.min(1, this.shown + step / 0.9);
    this.opacity = smooth(this.shown) * (1 - smooth((away - 0.35) / 0.65));
    this.renderer.domElement.style.opacity = this.opacity;
    this.dispatchEvent(new Event("frame"));
  }

  /** 0 near the ground, 1 where the flat map has taken over. */
  get away() { const [start, end] = this.quality.band; return Math.min(1, Math.max(0, (this.distance - start) / (end - start))); }

  tilt(step) {
    const { controls, camera } = this, offset = camera.position.clone().sub(controls.target), now = this.polar, turn = Math.atan2(offset.x, offset.z);
    let distance = this.distance = offset.length();
    if (this.lifting) distance *= Math.exp(step * 1.9);
    this.turned(now);
    const limit = 1.5 - 1.25 * smooth(this.away * 1.15), angle = now + (Math.min(this.wish, limit) - now) * Math.min(1, step * 7);
    if (Math.abs(angle - now) < 1e-4 && !this.lifting) return;
    camera.position.set(Math.sin(angle) * Math.sin(turn), Math.cos(angle), Math.sin(angle) * Math.cos(turn)).multiplyScalar(distance).add(controls.target);
  }

  /** The real angle from straight up. The controls only know the one from their last update. */
  get polar() { return new Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target)).phi; }

  /** Remembers how far the visitor tilted the view by hand. Zooming and the tilt towards the map do not count. */
  turned(now) {
    if (this.angle !== null && Math.abs(now - this.angle) > 1e-5) this.wish = Math.min(1.5, Math.max(0.02, this.wish + now - this.angle));
    this.angle = now;
  }

  adapt(passed) { // keep it smooth: fewer pixels on a slow machine
    if (passed > 0.25 || this.busy) return; // while things load or grow, every machine stutters
    this.slow = this.slow * 0.97 + (passed > 1 / 40 ? 0.03 : 0);
    if (this.slow > 0.3 && this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio * 0.88); this.slow = 0; this.resize(); }
  }

  follow() {
    const { controls, camera, farSize } = this, { target } = controls, limit = farSize * 1.1;
    const x = Math.max(-limit, Math.min(limit, target.x)), z = Math.max(-limit, Math.min(limit, target.z)), y = this.heightAt(x, z), move = new Vector3(x - target.x, (y - target.y) * 0.2, z - target.z);
    target.add(move);
    camera.position.add(move);
    this.angle = this.polar; // everything up to here was us, what the controls add is the visitor
    controls.update();
    this.turned(this.polar);
    const floor = this.heightAt(camera.position.x, camera.position.z) + (this.onStreet ? 3 : 6 + this.roofAt(camera.position.x, camera.position.z));
    this.lifted = Math.max(0, floor - camera.position.y) * 0.12 + (this.lifted ?? 0) * 0.88; // glides over roofs instead of through walls
    if (this.lifted > 0.05) camera.position.y += Math.max(0, Math.min(this.lifted, floor - camera.position.y + 0.01));
    this.angle = this.polar;
    const distance = this.distance = camera.position.distanceTo(target);
    camera.near = Math.max(0.5, distance * 0.02);
    camera.updateProjectionMatrix();
    if (!this.settled || (this.pause ?? 0) > performance.now()) return;

    const [cx, cy] = this.corner, tileX = (px) => Math.floor(cx + (px / this.size) + ((this.mercator[0] * 2 ** NEAR) % 1)), tileY = (pz) => Math.floor(cy + (pz / this.size) + ((this.mercator[1] * 2 ** NEAR) % 1));
    const reach = Math.min(this.quality.reach, 700 + distance), wanted = [];
    for (let ty = tileY(z - reach); ty <= tileY(z + reach); ty++) for (let tx = tileX(x - reach); tx <= tileX(x + reach); tx++) {
      const middleX = (tx + 0.5 - this.mercator[0] * 2 ** NEAR) * this.size, middleZ = (ty + 0.5 - this.mercator[1] * 2 ** NEAR) * this.size;
      wanted.push([Math.hypot(middleX - x, middleZ - z), tx, ty]);
    }
    const pending = [...this.tiles.values()].filter((tile) => !tile.group).length;
    if (pending < 2) { const next = wanted.sort((a, b) => a[0] - b[0]).find(([, tx, ty]) => !this.tiles.has(`${tx}/${ty}`)); if (next) this.want(next[1], next[2]); }
    if (this.tiles.size > 12) this.forget(x, z);

    const size = this.quality.detail * (distance < 130 ? 0.34 : distance < 380 ? 0.6 : 1), snap = size / 5, forward = Math.min(size * 0.2, distance * 0.3), ahead = new Vector3().subVectors(target, camera.position).setY(0).normalize().multiplyScalar(forward);
    const left = Math.round((x - ahead.x * 0.5 - size / 2) / snap) * snap, top = Math.round((z - ahead.z * 0.5 - size / 2) / snap) * snap, key = `${left}/${top}/${size}`;
    if (distance < 2200 && key !== this.closeKey && !this.closeBusy) { this.closeKey = key; this.closeBusy = true; this.worker.postMessage({ type: "detail", id: this.id, left, top, size }); }
  }

  forget(x, z) {
    let worst = null, far = this.quality.reach + this.size * 1.5; // further than anything `follow` asks for
    for (const [key, tile] of this.tiles) {
      const away = Math.hypot((tile.x + 0.5 - this.mercator[0] * 2 ** NEAR) * this.size - x, (tile.y + 0.5 - this.mercator[1] * 2 ** NEAR) * this.size - z);
      if (tile.group && away > far) { far = away; worst = key; }
    }
    if (!worst) return;
    const { group, x: tx, y: ty } = this.tiles.get(worst);

    group.traverse(discard);
    this.world.remove(group);
    this.tiles.delete(worst);
    this.life.remove(worst);
    this.forest.remove(worst);
    this.hideFar(worst, true);
    this.worker.postMessage({ type: "drop", id: this.id, x: tx, y: ty });
  }

  shade(growing) {
    const { target } = this.controls, span = Math.min(2600, Math.max(140, this.distance * 1.25)), texel = (span * 2) / this.quality.shadow;
    const key = `${Math.round(target.x / (span * 0.12))}/${Math.round(target.z / (span * 0.12))}/${Math.round(Math.log2(span) * 4)}`;
    if (key === this.shadowKey && !growing && !this.renderer.shadowMap.needsUpdate) return;
    this.shadowKey = key;
    const { camera } = this.sun.shadow;
    Object.assign(camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 9000 });
    camera.updateProjectionMatrix();
    const snap = (value) => Math.round(value / (texel * 8)) * texel * 8;
    this.sun.target.position.set(snap(target.x), target.y, snap(target.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(LIGHT, 4500);
    this.sun.shadow.bias = -0.00012;
    this.sun.shadow.normalBias = texel * 1.2;
    this.sun.shadow.radius = 1.6;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Where a point on the ground is on the screen, or null when it is behind the camera. */
  project(x, z, up = 0) {
    const point = new Vector3(x, this.heightAt(x, z) + up, z).project(this.camera);
    return point.z > 1 ? null : [((point.x + 1) / 2) * innerWidth, ((1 - point.y) / 2) * innerHeight];
  }
}

/** Gives back the graphics memory of a thing that is no longer shown. */
function discard(object) {
  const { lods, textures, own } = object.userData;
  for (const shape of new Set([object.geometry, ...(lods ?? [])])) shape?.dispose();
  if (object.isInstancedMesh) object.dispose();
  for (const texture of textures ?? []) { texture.image.close?.(); texture.dispose(); }
  if (own) object.material.dispose();
}

function geometry(attributes, index) {
  const result = new BufferGeometry();
  for (const [name, [array, size, normalized]] of Object.entries(attributes)) result.setAttribute(name, new BufferAttribute(array, size, normalized));
  result.setIndex(new BufferAttribute(index instanceof Uint32Array ? index : new Uint32Array(index), 1));
  return result;
}

function picture(bitmap, isColor, anisotropy) {
  const texture = new Texture(bitmap);
  Object.assign(texture, { flipY: false, colorSpace: isColor ? SRGBColorSpace : NoColorSpace, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy, needsUpdate: true });
  return texture;
}
