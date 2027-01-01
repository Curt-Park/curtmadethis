// The people of a scramble crossing: they come out of the station and the side streets, gather at the kerb, and walk all at once when the lights let them.

const CELL = 1, ACROSS = 440, HALF = ACROSS / 2, ROOM = 0.58; // the grid that tells who is near whom, in metres around the crossing
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const holds = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit; } return hit; };
const awayFrom = (line, x, z) => { let best = 1e9; for (let i = 1; i < line.length; i++) { const [[ax, az], [bx, bz]] = [line[i - 1], line[i]], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; };

/** The same way, `side` metres to the right. */
const beside = (way, side) => way.map(([x, z], i) => { const [ax, az] = way[Math.max(0, i - 1)], [bx, bz] = way[Math.min(way.length - 1, i + 1)], length = Math.hypot(bx - ax, bz - az) || 1; return [x - ((bz - az) / length) * side, z + ((bx - ax) / length) * side]; });

export class Crowd {
  /** `looks()`: a random person: { kind, color, second, tall }. */
  constructor(scene, count, looks) {
    this.scene = scene; this.looks = looks;
    this.corners = Object.fromEntries(Object.entries(scene.corners).map(([name, { area, ways }]) => {
      const spots = [], xs = area.map(([x]) => x), zs = area.map(([, z]) => z);
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.74) for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.74) { const px = x + (Math.random() - 0.5) * 0.4, pz = z + (Math.random() - 0.5) * 0.4; if (holds(area, px, pz)) spots.push({ x: px, z: pz, away: scene.kerb ? awayFrom(scene.kerb, px, pz) : 1 + Math.random(), free: true }); }
      return [name, { ways, spots: spots.filter(({ away }) => away > 0.5).sort((a, b) => a.away - b.away) }];
    }));
    this.chances = scene.pairs.flatMap(([from, to, weight]) => Array(Math.round(weight * 10)).fill([from, to]));
    this.heads = new Int32Array(ACROSS * ACROSS); this.nexts = new Int32Array(count);
    this.people = Array.from({ length: count }, () => { const person = { spot: null }; this.arrive(person, true); return person; });
  }

  /** Somebody new comes along one of the ways. `anywhere`: they may be on their way already, or waiting. */
  arrive(person, anywhere = false) {
    const [from, to] = pick(this.chances), way = pick(this.corners[from].ways), side = (Math.random() - 0.5) * 4.2;
    if (person.spot) person.spot.free = true;
    Object.assign(person, this.looks(), { from, to, state: "comes", speed: 1.15 + Math.random() * 0.45, phase: Math.random() * 6.28, turn: null, age: anywhere ? 1 : 0, delay: Math.random() * 2.6, side, spot: this.spotAt(from) });
    person.path = beside([...way].reverse(), side).concat([[person.spot.x, person.spot.z]]);
    [person.x, person.z] = person.path[0]; person.leg = 1;
    if (!anywhere) return;
    if (Math.random() < 0.62) { person.x = person.spot.x; person.z = person.spot.z; person.state = "waits"; }
    else { person.leg = 1 + Math.floor(Math.random() * (person.path.length - 1)); const [[ax, az], [bx, bz]] = [person.path[person.leg - 1], person.path[person.leg]], t = Math.random(); person.x = ax + (bx - ax) * t; person.z = az + (bz - az) * t; }
  }
  spotAt(name) { // near the kerb first, but not in rows
    const { spots } = this.corners[name], reach = !this.scene.kerb ? spots.length : Math.min(spots.length, 26 + spots.filter(({ free }) => !free).length * 1.5);
    let spot; for (let i = 0; i < 14; i++) { spot = spots[Math.floor(Math.random() * reach)]; if (spot.free) break; }
    spot.free = false;
    return spot;
  }

  /** Over the crossing between the two corners, side by side within its stripes; where there is none, straight on. */
  cross(person) {
    const { corners, scene: { zebras } } = this, near = ([x, z], name) => Math.min(...corners[name].spots.slice(0, this.scene.kerb ? 60 : 3000).map((spot) => Math.hypot(spot.x - x, spot.z - z)));
    this.known ??= new Map(); const key = person.from + person.to;
    if (!this.known.has(key)) this.known.set(key, zebras.map(([a, b, wide]) => (near(a, person.from) < 3.4 && near(b, person.to) < 3.4 ? [a, b, wide] : near(b, person.from) < 3.4 && near(a, person.to) < 3.4 ? [b, a, wide] : null)).find(Boolean) ?? null);
    const zebra = this.known.get(key), goal = pick(corners[person.to].spots.slice(0, this.scene.kerb ? 90 : 400)), way = pick(corners[person.to].ways);
    person.spot.free = true; person.spot = null; person.state = "crosses";
    const path = [];
    if (zebra) { const [[ax, az], [bx, bz], wide] = zebra, length = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / length, nz = (bx - ax) / length, off = Math.max(-0.5, Math.min(0.5, (((person.x - ax) * nx + (person.z - az) * nz) / wide) * 0.8 + (Math.random() - 0.5) * 0.6)) * wide; path.push([ax + nx * off, az + nz * off], [bx + nx * off * 0.95, bz + nz * off * 0.95]); }
    path.push([goal.x, goal.z]);
    person.exit = path.length;
    person.path = [[person.x, person.z], ...path, ...beside(way, person.side)];
    person.leg = 1;
  }

  /** `time`: seconds since the lights began their round; `show(person, x, z, moving, seen)`: draws one, in metres from the crossing. */
  update(step, time, show) {
    const { people, heads, nexts, scene: { lights } } = this, isWalking = time >= lights.walk[0] && time < lights.walk[1], late = lights.walk[1] - 9;
    heads.fill(-1);
    people.forEach((person, i) => { const cx = Math.floor(person.x / CELL) + HALF, cz = Math.floor(person.z / CELL) + HALF; person.cell = cx > 0 && cz > 0 && cx < ACROSS - 1 && cz < ACROSS - 1 ? cz * ACROSS + cx : -1; if (person.cell >= 0) { nexts[i] = heads[person.cell]; heads[person.cell] = i; } });
    people.forEach((person, i) => {
      person.age += step;
      if (person.state === "waits") {
        const strolls = this.scene.strolls?.includes(person.from + person.to); if (strolls) person.stay = (person.stay ?? this.scene.stay[0] + Math.random() ** 2 * this.scene.stay[1]) - step;
        if (strolls ? person.stay < 0 : isWalking && time > person.delay && time < late + 4) { person.stay = undefined; this.cross(person); }
        else { const [gx, gz] = [-4 - person.x, 0 - person.z], wanted = this.scene.kerb ? Math.atan2(gz, gx) + Math.sin(person.phase) * 0.5 : person.phase; person.turn = person.turn === null ? wanted : person.turn + Math.atan2(Math.sin(wanted - person.turn), Math.cos(wanted - person.turn)) * Math.min(1, step * 3); show(person, false, Math.min(1, person.age)); return; }
      }
      let [tx, tz] = person.path[person.leg], dx = tx - person.x, dz = tz - person.z, far = Math.hypot(dx, dz);
      if (far < (person.state === "comes" && person.leg === person.path.length - 1 ? 0.25 : 1.3)) {
        person.leg++;
        if (person.state === "comes" && person.leg >= person.path.length) { person.state = "waits"; person.delay = Math.random() * 1.6; show(person, false, 1); return; }
        if (person.leg >= person.path.length) { this.arrive(person); return; }
        [tx, tz] = person.path[person.leg]; dx = tx - person.x; dz = tz - person.z; far = Math.hypot(dx, dz) || 1;
      }
      const onStreet = person.state === "crosses" && person.leg <= person.exit, pace = person.speed * (onStreet ? (time > late + 3 ? 1.5 : 1.12) : 1);
      let vx = (dx / far) * pace, vz = (dz / far) * pace;
      if (person.cell >= 0) for (let row = -ACROSS; row <= ACROSS; row += ACROSS) for (let column = -1; column < 2; column++) for (let j = heads[person.cell + row + column]; j >= 0; j = nexts[j]) { // steps aside for whoever is in the way
        if (j === i) continue;
        const other = people[j], ox = person.x - other.x, oz = person.z - other.z, d = Math.hypot(ox, oz);
        if (d < ROOM && d > 1e-3) { const push = ((ROOM - d) / ROOM) * (other.state === "waits" ? 0.7 : 1.5); vx += (ox / d) * push; vz += (oz / d) * push; }
      }
      const speed = Math.hypot(vx, vz), most = pace * 1.25; if (speed > most) { vx *= most / speed; vz *= most / speed; }
      person.x += vx * step; person.z += vz * step;
      const wanted = Math.atan2(vz, vx); person.turn = person.turn === null ? wanted : person.turn + Math.atan2(Math.sin(wanted - person.turn), Math.cos(wanted - person.turn)) * Math.min(1, step * 6);
      person.phase += Math.min(speed, most) * step * 4.5;
      const last = person.path.length - 1, left = person.state === "crosses" && person.leg === last ? far / 4 : 1;
      show(person, true, Math.min(1, person.age * 1.4, left));
    });
  }
}
