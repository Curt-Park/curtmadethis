// Cars, people and boats. They follow the real streets, footpaths and water, but who goes where is invented.
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Vector3 } from "./vendor/three.js";
import { movingMaterial, movingShadows } from "./materials.js";
import { movingShapes, SIZE } from "./models.js";
import { Crowd } from "./crowd.js";

const PAINT = ["#dfe0de", "#dfe0de", "#b9bcbe", "#8d9195", "#0d0e10", "#0d0e10", "#2b2e32", "#4a4f55", "#591411", "#142a49", "#5f564a", "#26382f"], BUSES = ["#2c6a49", "#22508a", "#a03425", "#c6c8c8"], WORK = ["#d9dad8", "#d9dad8", "#b9bcbc", "#1f3b60", "#8c2b20"];
const COATS = ["#5b2620", "#1d2c40", "#b9b4a8", "#111215", "#6a5836", "#303a28", "#3f2f3a", "#43484d", "#7a6553", "#0f1826", "#a4a9ad", "#7f1f1c", "#27506a", "#d3d1ca"], TROUSERS = ["#121a29", "#121a29", "#0b0b0d", "#0b0b0d", "#2b2a27", "#53493a", "#23262b"];
const SCRAMBLE = 1.3; // how many people a scramble crossing brings, of the most that are shown
const CITY = ["#101114", "#101114", "#16181d", "#1b2230", "#24262b", "#2c2a2a", "#3a3d44", "#5b5f66", "#8f8b83", "#c9c4ba", "#ddd9d0", "#6d5a45", "#3b2a26", "#4c1a1f", "#1f3a4a", "#b59a6c"];
const LIVELY = [...COATS, "#b8322a", "#2f62a8", "#d9a03a", "#e8e6e0", "#3f7a58", "#c25a7a"];
const VEHICLES = ["car", "hatch", "suv", "van", "lorry", "bus"], WALKERS = ["man", "woman", "walker"];
const SMALL = ["car", "hatch", "suv"], FAR = { car: "farCar", hatch: "farCar", suv: "farCar", van: "farVan", lorry: "farLorry", bus: "farBus" };
const CYCLE = 26; // seconds until the lights at a junction are back at the start

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (value) => Math.min(1, Math.max(0, value));

export class Life {
  constructor({ cars, people }) {
    this.most = { cars, people };
    this.group = new Group();
    this.shapes = movingShapes();
    this.material = movingMaterial();
    const share = { car: 0.3, hatch: 0.25, suv: 0.3, van: 0.2, lorry: 0.1, bus: 0.1 };
    this.pools = Object.fromEntries([...VEHICLES.map((kind) => [kind, Math.ceil(cars * share[kind])]), ...WALKERS.map((kind) => [kind, Math.ceil(people * 0.8)]), ["farCar", cars], ["dotCar", cars], ["farVan", Math.ceil(cars * 0.2)], ["farLorry", Math.ceil(cars * 0.1)], ["farBus", Math.ceil(cars * 0.1)], ["farPerson", people * 2], ["boat", 100]].map(([kind, most]) => {
      const mesh = new InstancedMesh(this.shapes[kind], this.material, most);
      mesh.geometry.setAttribute("state", new InstancedBufferAttribute(new Float32Array(most * 4), 4)); // walking phase or braking, then the second colour
      mesh.setColorAt(0, new Color());
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, mesh.geometry.attributes.state]) attribute.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
      return [kind, mesh];
    }));
    const most = cars + people * 2;
    this.shadows = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), movingShadows(), most);
    this.shadows.geometry.setAttribute("block", new InstancedBufferAttribute(new Float32Array(most * 4), 4));
    this.shadows.frustumCulled = false;
    this.shadows.receiveShadow = true;
    this.shadows.renderOrder = 2;
    this.group.add(this.shadows);
    this.tiles = new Map();
    this.people = [];

    this.time = 0;
  }

  /** A crossing where everybody walks at once. `heightAt(x, z)`: the ground. */
  scramble(scene, heightAt) {
    this.scene = scene; this.heightAt = heightAt;
    this.round = scene.lights.all - 4 - (this.time % scene.lights.all); // the lights turn soon after the visitor is there
    if (scene.steps) { // many sit on the steps: seen from above, somebody who stands half a metre lower looks just like that
      const { low, high, rise, count } = scene.steps; this.sitting = Array.from({ length: 95 }, () => { const row = Math.floor(Math.random() * count), t = (row + 0.55) / count, u = 0.05 + Math.random() * 0.9, along = [0, 1].map((k) => low[0][k] + (high[0][k] - low[0][k]) * t), other = [0, 1].map((k) => low[1][k] + (high[1][k] - low[1][k]) * t); return { x: along[0] + (other[0] - along[0]) * u, z: along[1] + (other[1] - along[1]) * u, up: (rise * (row + 1)) / count - (Math.random() < 0.82 ? 0.55 : 0), turn: 2 + Math.random() * 0.7, kind: pick(WALKERS), color: new Color(pick(COATS)), second: new Color(pick(TROUSERS)), phase: Math.random() * 6.28 }; });
    } else this.sitting = [];
    this.crowd = new Crowd(scene, Math.round(this.most.people * SCRAMBLE), () => ({ kind: pick(WALKERS), color: new Color(pick(scene.kerb || Math.random() < 0.35 ? CITY : LIVELY)), second: new Color(pick(TROUSERS)), tall: 0.93 + Math.random() * 0.14 }));
  }
  /** Seconds since the lights of the scramble crossing began their round. */
  get beat() { const { all } = this.scene.lights; return (((this.time + this.round) % all) + all) % all; }

  clear() { this.scene = this.crowd = null; this.tiles.clear(); this.people = []; this.gathered = null; for (const mesh of Object.values(this.pools)) mesh.count = 0; this.shadows.count = 0; }
  remove(key) { this.tiles.delete(key); }

  /** `leftHand`: traffic keeps to the left in this country; `taxi`: what colour cabs are here; `cabs`: how many of the cars are cabs. */
  add(key, { left, top, lines, boats, clock }, { leftHand, taxi, cabs = 0.28 }) {
    const movers = [], side = leftHand ? -1 : 1, doors = []; // doors: where people may turn up: line, metres along it, x, z
    lines.forEach((line, index) => {
      for (let along = Math.random() / (line.people || 1); line.people && along < line.length; along += (0.4 + Math.random() * 1.2) / line.people) { const i = Math.floor(along / line.step) * 3; if (!this.scene || Math.hypot(line.points[i] + left - this.scene.x, line.points[i + 2] + top - this.scene.z) > 62) doors.push([index, along, line.points[i] + left, line.points[i + 2] + top]); }
      line.lights = line.walk ? [] : [0, 1].map((end) => signal(line, end, left, top));
      if (this.scene && !line.walk) line.holds = this.holdsOf(line, left, top);
    });
    const most = this.most.cars / 6, total = lines.reduce((sum, line) => sum + line.length * line.cars * (line.oneWay ? 1 : 2), 0), share = Math.min(1, most / (total || 1));
    let owed = Math.random();
    lines.forEach((line, index) => {
      const half = Math.floor(line.points.length / 6) * 3, jam = this.scene?.traffic && !line.walk && Math.hypot(line.points[half] + left - this.scene.x, line.points[half + 2] + top - this.scene.z) < 300 ? this.scene.traffic : 1;
      for (owed += line.length * line.cars * (line.oneWay ? 1 : 2) * share * jam; owed >= 1; owed--) {
        const roll = Math.random(), town = line.people > 0, wide = line.width > 7;
        const kind = roll < 0.03 && wide && town ? "bus" : roll < 0.08 && wide ? "lorry" : roll < 0.17 ? "van" : roll < 0.45 ? "suv" : roll < 0.68 ? "hatch" : "car", isTaxi = kind === "car" && town && Math.random() < cabs;
        const mover = { index, home: index, age: 1, waited: 0, kind, along: Math.random() * line.length, way: line.oneWay || Math.random() < 0.5 ? 1 : -1, pace: 0.9 + Math.random() * 0.16, go: 1, brake: 0, turn: null, color: new Color(isTaxi ? pick(taxi) : pick(kind === "bus" ? BUSES : kind === "van" || kind === "lorry" ? WORK : PAINT)) };
        this.lane(mover, line, side);
        movers.push(mover);
      }
    });
    this.tiles.set(key, { left, top, lines, clock, side, movers, doors, boats: boats.map((boat) => ({ ...boat, color: new Color("#d8d9d6") })) });
  }

  /** Where cars wait for the people of the scramble crossing, for those that drive backwards and forwards along a line: [{ along, isNorth }]. */
  holdsOf(line, left, top) {
    const { scene: { x, z, box: [west, north, east, south] } } = this, count = line.points.length / 3, isIn = (i) => { const px = line.points[i * 3] + left - x, pz = line.points[i * 3 + 2] + top - z; return px > west && px < east && pz > north && pz < south; };
    const find = (from, to, way) => { for (let i = from; i !== to; i += way) if (!isIn(i) && isIn(i + way)) return { along: i * line.step, isNorth: Math.abs(line.points[(i + way) * 3 + 2] - line.points[i * 3 + 2]) > Math.abs(line.points[(i + way) * 3] - line.points[i * 3]) }; return null; };
    if (isIn(0)) line.lights[0] = null; if (isIn(count - 1)) line.lights[1] = null;
    return [find(count - 1, 0, -1), find(0, count - 1, 1)];
  }

  lane(mover, line, side) {
    if (line.walk) mover.lane = (Math.random() - 0.5) * 1.8;
    else if (mover.coat) mover.lane = (Math.random() < 0.5 ? -1 : 1) * (line.width / 2 + 1 + Math.random() * 1.1);
    else if (line.oneWay) mover.lane = line.width > 7 ? (Math.random() < 0.5 ? -1 : 1) * line.width * 0.23 : 0;
    else mover.lane = side * line.width * (line.width > 8.5 && Math.random() < 0.4 ? 0.36 : 0.25);
  }

  /** Keeps the crowd where the visitor is looking: whoever is too far away turns up again at a door nearby. Many are out in pairs, some stand and talk. */
  gather(near, reach) {
    const doors = [];
    for (const [key, tile] of this.tiles) if (tile.clock.value > 2.4) for (const door of tile.doors) if (Math.hypot(door[2] - near.x, door[3] - near.z) < reach) doors.push([key, ...door]);
    const wanted = Math.min(this.most.people, doors.length);
    this.people = this.people.filter((person) => this.tiles.has(person.key) && Math.hypot(person.x - near.x, person.z - near.z) < reach * 1.25).slice(0, wanted);
    while (this.people.length < wanted) {
      const [key, index, along, x, z] = pick(doors), tile = this.tiles.get(key), line = tile.lines[index], roll = Math.random(), stands = roll < (line.walk ? 0.2 : 0.07), size = stands ? 2 + Math.floor(Math.random() * 2) : roll > 0.68 ? 2 : 1;
      const lead = { way: Math.random() < 0.5 ? 1 : -1, pace: 0.8 + Math.random() * 0.4 };
      this.lane(Object.assign(lead, { coat: true }), line, 1);
      for (let i = 0; i < size; i++) {
        const angle = (i / size) * Math.PI * 2 + along;
        this.people.push({ ...lead, key, kind: pick(WALKERS), coat: true, index, along: along + (stands ? 0 : Math.random() * 0.3), x, z, lane: lead.lane + (stands ? 0 : i * 0.62 * Math.sign(lead.lane || 1)), stands: stands && [Math.cos(angle) * 0.62, Math.sin(angle) * 0.62, angle + Math.PI], turn: null, phase: Math.random() * 6.28, age: 0, tall: 0.93 + Math.random() * 0.14, color: new Color(pick(COATS)), second: new Color(pick(TROUSERS)) });
      }
    }
  }

  /** `near`: the point on the ground that `camera` looks at; `rise`: 1 in the city, 0 on the flat map. */
  update(step, near, camera, rise) {
    const distance = camera.distanceTo(near);
    const { pools, shadows } = this, counts = Object.fromEntries(Object.keys(pools).map((kind) => [kind, 0]));
    this.group.visible = rise > 0.02;
    if (!this.group.visible) return;
    this.time += step;
    const grow = 1 + clamp((distance - 450) / 1500) * 0.55, growPerson = 1 + clamp((distance - 200) / 700) * 0.5, reach = 500 + distance * 1.3, crowd = distance < 1300; // a little too big from afar, or nobody would see them
    const block = shadows.geometry.attributes.block.array, ground = shadows.instanceMatrix.array;
    let shades = 0;
    const put = (kind, x, y, z, turn, slope, size, seen, color, first, second, squash = 1) => { // `seen`: 0 invisible to 1; packed into the first number of `state`
      const away = Math.hypot(x - camera.x, y - camera.y, z - camera.z), model = FAR[kind] && away > 190 ? (away > 900 && FAR[kind] === "farCar" ? "dotCar" : FAR[kind]) : WALKERS.includes(kind) && away > 75 ? "farPerson" : kind, mesh = pools[model], n = counts[model];
      if (n >= mesh.instanceMatrix.count || seen < 0.05) return;
      const m = mesh.instanceMatrix.array, at = n * 16, c = Math.cos(turn) * size, s = Math.sin(turn) * size, state = mesh.geometry.attributes.state.array;
      m[at] = c; m[at + 1] = slope * size; m[at + 2] = s; m[at + 3] = 0; m[at + 4] = 0; m[at + 5] = size * squash; m[at + 6] = 0; m[at + 7] = 0; m[at + 8] = -s; m[at + 9] = 0; m[at + 10] = c; m[at + 11] = 0; m[at + 12] = x; m[at + 13] = y; m[at + 14] = z; m[at + 15] = 1;
      color.toArray(mesh.instanceColor.array, n * 3);
      state[n * 4] = first + 4 * Math.round((1 - seen) * 20); if (second) second.toArray(state, n * 4 + 1);
      counts[model]++;
      if (SIZE[kind] && shades < shadows.instanceMatrix.count) { ground.set(m.subarray(at, at + 16), shades * 16); block.set(SIZE[kind], shades * 4); block[shades * 4 + 3] = seen; shades++; }
    };
    const range = Math.min(620, 170 + distance * 0.75);
    if (crowd && (!this.gathered || this.time - this.gathered.at > 0.5 || Math.hypot(near.x - this.gathered.x, near.z - this.gathered.z) > range * 0.25)) { this.gather(near, range); this.gathered = { at: this.time, x: near.x, z: near.z }; }
    const crowds = new Map();
    if (crowd) for (const person of this.people) crowds.has(person.key) ? crowds.get(person.key).push(person) : crowds.set(person.key, [person]);

    for (const [key, { left, top, lines, movers, boats, clock, side }] of this.tiles) {
      const out = clamp((clock.value - 2.2) / 1.2) * rise; // they come once the houses stand
      if (!out) continue;
      const queues = this.keepApart(movers, lines, grow, step);
      for (const mover of crowds.has(key) ? movers.concat(crowds.get(key)) : movers) {

        const walking = !!mover.coat;
        let line = lines[mover.index];

        if (!mover.stands) mover.along += mover.way * mover.pace * line.speed * (mover.go ?? 1) * step;
        if (mover.along < 0 || mover.along > line.length) {
          const next = walking ? [] : line.next[mover.along < 0 ? 0 : 1];
          if (next.length) {
            const start = Math.floor(Math.random() * next.length), room = (SIZE[mover.kind][0] * 2 + 4) * grow;
            const open = next.map((_, i) => next[(start + i) % next.length]).find(([index, along, way]) => !queues.get(index * 2 + (way > 0 ? 1 : 0))?.some((other) => Math.abs(other.along - along) < room));
            if (open) {
              [mover.index, mover.along, mover.way] = open;
              mover.waited = 0;
              const lane = mover.index * 2 + (mover.way > 0 ? 1 : 0);
              queues.has(lane) ? queues.get(lane).push(mover) : queues.set(lane, [mover]);
            } else { // wait at the junction; after a while turn up somewhere else
              mover.along = mover.along < 0 ? 0 : line.length;
              mover.waited += step;
              if (mover.waited > 4) {
                const home = lines[mover.home], along = Math.random() * home.length, way = home.oneWay || Math.random() < 0.5 ? 1 : -1, lane = mover.home * 2 + (way > 0 ? 1 : 0), others = queues.get(lane) ?? [];
                if (!others.some((other) => Math.abs(other.along - along) < room)) {
                  Object.assign(mover, { index: mover.home, along, way, waited: 0, age: 0, turn: null, dx: undefined, dz: undefined, slope: undefined });
                  queues.set(lane, [...others, mover]);
                }
              }
            }
            line = lines[mover.index];
            if (open || !mover.age) this.lane(mover, line, side);
          } else if (walking) { mover.way = -mover.way; mover.along = Math.min(line.length, Math.max(0, mover.along)); }
          else { // the street leaves the tile: come back at its other end, once there is room
            const start = mover.along < 0 ? line.length : 0, room = (SIZE[mover.kind][0] * 2 + 4) * grow, queue = queues.get(mover.index * 2 + (mover.way > 0 ? 1 : 0));
            if (queue.some((other) => other !== mover && Math.abs(other.along - start) < room)) mover.along = mover.along < 0 ? 0 : line.length;
            else Object.assign(mover, { along: start, turn: null, dx: undefined, dz: undefined, slope: undefined });
          }
        }
        const { points } = line, last = points.length / 3 - 2, at = mover.along / line.step, i = Math.min(last, Math.max(0, Math.floor(at))), t = at - i, a = i * 3;
        const x = points[a] + (points[a + 3] - points[a]) * t + left, y = points[a + 1] + (points[a + 4] - points[a + 1]) * t, z = points[a + 2] + (points[a + 5] - points[a + 2]) * t + top;
        const ahead = Math.min(last, Math.max(0, walking ? i : Math.floor(at + mover.way * 0.6))) * 3, heading = Math.atan2((points[ahead + 5] - points[ahead + 2]) * mover.way, (points[ahead + 3] - points[ahead]) * mover.way); // drivers look a little ahead
        const change = mover.turn === null ? 0 : Math.atan2(Math.sin(heading - mover.turn), Math.cos(heading - mover.turn));
        mover.turn = mover.turn === null ? heading : mover.turn + change * Math.min(1, step * (walking ? 5 : 0.6 + 2.6 * mover.go)); // a car that stands does not turn
        mover.x = x; mover.z = z;
        if (Math.abs(x - near.x) > reach || Math.abs(z - near.z) > reach) continue;
        const wantX = -Math.sin(mover.turn) * mover.lane, wantZ = Math.cos(mover.turn) * mover.lane, soften = Math.min(1, step * 2.5);
        mover.dx = mover.dx === undefined ? wantX : mover.dx + (wantX - mover.dx) * soften; // changes lanes and corners smoothly
        mover.dz = mover.dz === undefined ? wantZ : mover.dz + (wantZ - mover.dz) * soften;
        const appear = Math.min(1, (mover.age += step) / 0.7) * out;
        if (walking) {
          const pace = mover.stands ? 0 : mover.pace * line.speed;
          mover.phase += step * pace * 4.5; // one full stride every 1.4 m
          const stride = Math.sin(mover.phase), dip = mover.stands ? 0 : Math.abs(stride) * -0.028;
          put(mover.kind, x + mover.dx + (mover.stands ? mover.stands[0] : 0), y + 0.03 + dip, z + mover.dz + (mover.stands ? mover.stands[1] : 0), mover.stands ? mover.stands[2] : mover.turn, 0, growPerson * mover.tall, appear, mover.color, mover.stands ? Math.sin(this.time * 0.9 + mover.phase) * 0.06 : stride * 0.52, mover.second);
        } else {
          const climb = ((points[a + 4] - points[a + 1]) / line.step) * mover.way;
          mover.slope = mover.slope === undefined ? climb : mover.slope + (climb - mover.slope) * soften;
          const end = Math.min(line.next[0].length ? 99 : mover.along, line.next[1].length ? 99 : line.length - mover.along);
          if (this.scene?.isBuilt) { // nobody drives among the people: who is still on the crossing then goes home
            const { x: sx, z: sz, box: [west, north, east, south], lights } = this.scene, isIn = x - sx > west && x - sx < east && z - sz > north && z - sz < south, isWalk = this.beat > lights.all - 1.2 || this.beat < lights.north[0] - 2;
            mover.gone = isIn && isWalk ? Math.min(1, (mover.gone ?? 0) + step * 1.6) : 0;
            if (mover.gone >= 1) { const home = lines[mover.home]; Object.assign(mover, { index: mover.home, along: home.points.length > 6 && home.holds?.some(Boolean) ? (mover.way > 0 ? 0 : home.length) : Math.random() * home.length, age: 0, gone: 0, turn: null, dx: undefined, dz: undefined, slope: undefined }); if (home.oneWay) mover.way = 1; continue; }
          }
          put(mover.kind, x + mover.dx, y + 0.03, z + mover.dz, mover.turn, mover.slope, grow, appear * clamp(end / 12) * (1 - (mover.gone ?? 0)), mover.color, mover.brake);
        }
      }
      for (const boat of boats) {
        const way = boat.seed > 0.5 ? 1 : -1, angle = (boat.seed * 40 + (this.time * 3.2) / boat.r) * way;
        put("boat", left + boat.x + Math.cos(angle) * boat.r, boat.y + 0.02 + Math.sin(this.time + boat.seed * 9) * 0.07, top + boat.z + Math.sin(angle) * boat.r, angle + (way * Math.PI) / 2, 0, grow * 1.25, out, boat.color, 0);
      }
    }
    if (this.crowd && crowd && this.scene.isBuilt) {
      const { scene: { x: sx, z: sz, steps }, heightAt } = this, foot = steps && heightAt(sx + steps.low[0][0], sz + steps.low[0][1]);
      for (const { x, z, up, turn, kind, color, second, phase } of this.sitting) put(kind, x + sx, foot + up, z + sz, turn + Math.sin(this.time * 0.3 + phase) * 0.2, 0, growPerson, rise, color, Math.sin(this.time * 0.9 + phase) * 0.06, second);
      this.crowd.update(step, this.beat, (person, moves, seen) => { const x = person.x + sx, z = person.z + sz, stride = Math.sin(person.phase); put(person.kind, x, heightAt(x, z) + 0.03 - (moves ? Math.abs(stride) * 0.028 : 0), z, person.turn, 0, growPerson * person.tall, seen * rise, person.color, moves ? stride * 0.52 : Math.sin(this.time * 0.9 + person.phase) * 0.06, person.second); });
    }
    const send = (attribute, count) => { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, count * attribute.itemSize); attribute.needsUpdate = true; };
    for (const [kind, mesh] of Object.entries(pools)) {
      mesh.count = counts[kind];
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, mesh.geometry.attributes.state]) send(attribute, counts[kind]);
    }
    shadows.count = shades;
    send(shadows.instanceMatrix, shades);
    send(shadows.geometry.attributes.block, shades);
  }


  /** The nearest street, not a footpath: { x, z (a spot on it), away, back(metres) (another spot along it) }, or null. */
  street(x, z) {
    let best = null;
    for (const { left, top, lines } of this.tiles.values()) for (const line of lines) {
      if (line.walk) continue;
      for (let i = 0; i < line.points.length; i += 3) { const away = Math.hypot(line.points[i] + left - x, line.points[i + 2] + top - z); if (!best || away < best.away) best = { away, line, at: i / 3, left, top }; }
    }
    if (!best) return null;
    const { line: { points, step }, at, left, top, away } = best, last = points.length / 3 - 1, spot = (i) => [points[i * 3] + left, points[i * 3 + 2] + top], [px, pz] = spot(at);
    const back = (metres) => { // further than the street goes: straight on
      const wanted = at + Math.round(metres / step), i = Math.min(last, Math.max(0, wanted)), near = i > 0 && wanted > last ? i - 1 : Math.min(last, i + 1), [qx, qz] = spot(i), [rx, rz] = spot(near), length = Math.hypot(qx - rx, qz - rz) || 1, more = Math.abs(wanted - i) * step;
      return [qx + ((qx - rx) / length) * more, qz + ((qz - rz) / length) * more];
    };
    return { x: px, z: pz, away, back };
  }

  /** Cars slow down behind the one in front of them in the same lane, and at a red light. */
  keepApart(movers, lines, grow, step) {
    const queues = new Map();
    for (const mover of movers) { const key = mover.index * 2 + (mover.way > 0 ? 1 : 0); queues.has(key) ? queues.get(key).push(mover) : queues.set(key, [mover]); }
    for (const queue of queues.values()) {
      if (queue.length > 1) queue.sort((a, b) => (b.along - a.along) * a.way);
      const line = lines[queue[0].index], forwards = queue[0].way > 0, light = line.lights[forwards ? 1 : 0], isRed = light && !light.green(this.time), stop = forwards ? line.length - (light?.before ?? 0) : light?.before ?? 0;
      const hold = line.holds?.[forwards ? 1 : 0], [open, shut] = hold ? this.scene.lights[hold.isNorth ? "north" : "west"] : [], isHeld = hold && !(this.beat >= open && this.beat < shut);
      queue.forEach((mover, i) => {
        let want = 1;
        const nose = SIZE[mover.kind][0] * grow;
        if (isRed) { const left = (stop - mover.along) * mover.way - nose; if (left > -2) want = clamp((left - 0.4) / 16); }
        if (isHeld) { const left = (hold.along - mover.along) * mover.way - nose; if (left > -3) want = Math.min(want, clamp((left - 0.4) / 16)); }
        for (let k = i - 1; k >= 0 && k > i - 5; k--) {
          const front = queue[k];
          if (Math.abs(front.lane - mover.lane) > 1.6) continue; // beside each other on a wide one-way street
          want = Math.min(want, clamp((Math.abs(front.along - mover.along) - SIZE[front.kind][0] * grow - nose - 1.6) / 10));
          break;
        }
        const slowing = want < mover.go;
        mover.go += (want - mover.go) * Math.min(1, step * (slowing ? 5 : 0.9));
        if (mover.go < 0.004) mover.go = 0;
        mover.brake += ((mover.go < 0.93 && (slowing || mover.go < 0.05) ? 1 : 0) - mover.brake) * Math.min(1, step * 9);
      });
    }
    return queues;
  }

  /** Cars standing still: 6 numbers each (x, y, z, turn, seed, delay). */
  parked(list, material, depth, withDelay, isNear, size) {
    const models = SMALL, sorted = models.map(() => []), matrix = new Matrix4(), color = new Color();
    for (let i = 0; i < list.length; i += 6) sorted[Math.floor(list[i + 4] * 7919) % models.length].push(list.subarray(i, i + 6));
    const CHUNK = size / (isNear ? 7 : 4), groups = sorted.flatMap((cars, m) => { // in blocks, so that only those nearby are drawn in full
      const blocks = new Map();
      for (const car of cars) { const key = `${Math.floor(car[0] / CHUNK)}/${Math.floor(car[2] / CHUNK)}`; blocks.has(key) ? blocks.get(key).push(car) : blocks.set(key, [car]); }
      return [...blocks.values()].map((block) => [models[m], block]);
    });
    return groups.map(([model, cars]) => {
      const lods = [model, "farCar", "dotCar"].map((name) => { const shape = this.shapes[name].clone(); shape.deleteAttribute("state"); return shape; }), mesh = new InstancedMesh(lods[0], material, cars.length), delays = new Float32Array(cars.length);
      cars.forEach(([x, y, z, turn, seed, delay], i) => {
        mesh.setMatrixAt(i, matrix.makeRotationY(-turn - (seed > 0.5 ? Math.PI : 0)).setPosition(new Vector3(x, y + 0.03, z)));
        mesh.setColorAt(i, color.set(PAINT[Math.floor(seed * 997) % PAINT.length]));
        delays[i] = delay;
      });
      for (const shape of lods) withDelay(shape, delays);
      const middle = cars.reduce((sum, [x, , z]) => [sum[0] + x / cars.length, sum[1] + z / cars.length], [0, 0]);
      mesh.userData = { lods, middle, reaches: [CHUNK * 0.5 + 130, 620], until: 3200, parked: model };
      mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }
}

/** Traffic lights where a busy street ends at another one. Streets that cross take turns; everyone at one junction shares a clock. */
function signal(line, end, left, top) {
  if (!line.next[end].length || !line.people || line.width < 7.5 || line.length < 45) return null;
  const { points } = line, last = points.length / 3 - 1, i = (end ? last : 0) * 3, j = (end ? last - 1 : 1) * 3, x = points[i] + left, z = points[i + 2] + top;
  const corner = Math.sin(Math.round(x / 45) * 12.9898 + Math.round(z / 45) * 78.233) * 43758.5453, shift = (corner - Math.floor(corner)) * CYCLE, across = Math.abs(points[i] - points[j]) > Math.abs(points[i + 2] - points[j + 2]);
  return { before: 11, green: (time) => { const at = (time + shift) % CYCLE; return across ? at < CYCLE / 2 - 2 : at > CYCLE / 2 && at < CYCLE - 2; } };
}

const LEFT = [[-11, 49.8, 1.8, 61], [129.4, 24, 146, 46], [95, -48, 180, 1], [61, 5, 92.5, 36], [97.5, -9, 119, 20.3], [113.8, 22.1, 114.5, 22.57], [11.5, -35, 42, 4.6], [-62, 9, -59, 14], [-79, 17.6, -76, 18.6], [32.2, 34.5, 34.7, 35.8]];
const inside = (lon, lat) => ([w, s, e, n]) => lon > w && lon < e && lat > s && lat < n;
export const keepsLeft = (lon, lat) => LEFT.some(inside(lon, lat));
