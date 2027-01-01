// What you watch while a place loads: a little town on a tile. It grows as the map data arrives, and a car drives round it all the while.
const ACROSS = 4, UNIT = 21, WALLS = ["#e9dfcb", "#d98f6b", "#f3efe6", "#c9d3d4", "#e2b96f", "#b9695a", "#dcd6c9"], ROOFS = ["#b85c44", "#77808a", "#cfc8ba", "#a34f3e", "#8d9aa0"];
const random = (n) => { const value = Math.sin(n * 91.7 + 3.1) * 43758.5453; return value - Math.floor(value); };
const shade = (hex, by) => `rgb(${[1, 3, 5].map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * by)).join(",")})`;
const plots = Array.from({ length: ACROSS * ACROSS }, (_, i) => ({
  x: i % ACROSS, z: Math.floor(i / ACROSS), order: random(i + 40), isTree: random(i) < 0.26,
  tall: 0.7 + random(i + 9) ** 2 * 2.6, wall: WALLS[Math.floor(random(i + 20) * WALLS.length)], roof: ROOFS[Math.floor(random(i + 30) * ROOFS.length)],
}));
plots.toSorted((a, b) => a.order - b.order).forEach((plot, i) => { plot.turn = (i + 0.4) / plots.length; }); // built at this share of the work

export class Loader {
  /** `onStep` hears how far the bar has come, 0 to 1. */
  constructor(canvas, onStep) {
    this.canvas = canvas;
    this.onStep = onStep;
    this.pen = canvas.getContext("2d");
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
  }

  start() {
    this.goal = this.done = 0;
    this.time = 0;
    this.last = performance.now();
    for (const plot of plots) { plot.high = 0; plot.speed = 0; }
    const ratio = Math.min(3, devicePixelRatio), { clientWidth: width, clientHeight: height } = this.canvas;
    Object.assign(this.canvas, { width: width * ratio, height: height * ratio });
    this.scale = (width * ratio) / 240;
    cancelAnimationFrame(this.next);
    this.next = requestAnimationFrame((now) => this.frame(now));
  }
  /** `share` of the work that is done, 0 to 1. */
  set progress(share) { this.goal = Math.max(this.goal, share); }
  stop() { cancelAnimationFrame(this.next); }

  frame(now) {
    const step = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += step;
    this.done += (Math.min(1, this.goal + 0.05) - this.done) * Math.min(1, step * 2.6); // a little ahead, so that it never stands still for long
    for (const plot of plots) { // each house springs up and settles
      const wanted = this.done > plot.turn ? 1 : 0;
      if (this.calm.matches) { plot.high = wanted; continue; }
      plot.speed += ((wanted - plot.high) * 130 - plot.speed * 11) * step;
      plot.high += plot.speed * step;
    }
    this.draw();
    this.onStep(this.done);
    this.next = requestAnimationFrame((later) => this.frame(later));
  }

  at(x, y, z) { return [120 + (x - z) * UNIT * 0.98, 88 + (x + z) * UNIT * 0.52 - y * UNIT]; }
  face(color, ...points) {
    const { pen } = this;
    pen.fillStyle = pen.strokeStyle = color;
    pen.beginPath();
    for (const point of points) pen.lineTo(...this.at(...point));
    pen.closePath(); pen.fill(); pen.stroke();
  }
  block(x, z, w, d, low, high, wall, top) {
    this.face(shade(wall, 0.78), [x, low, z + d], [x + w, low, z + d], [x + w, high, z + d], [x, high, z + d]);
    this.face(shade(wall, 0.98), [x + w, low, z + d], [x + w, low, z], [x + w, high, z], [x + w, high, z + d]);
    this.face(top, [x, high, z], [x + w, high, z], [x + w, high, z + d], [x, high, z + d]);
  }

  draw() {
    const { pen, scale, time } = this, half = ACROSS / 2, edge = half + 0.75;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, 240, 200);
    Object.assign(pen, { lineWidth: 0.6, lineJoin: "round" });
    this.block(-edge, -edge, edge * 2, edge * 2, -0.45, 0, "#cbb998", "#6b6d70"); // the tile, with a street all round
    this.face("#8fa765", [-half, 0, -half], [half, 0, -half], [half, 0, half], [-half, 0, half]);
    const car = this.calm.matches ? null : (time * 0.16) % 1, lane = half + 0.38, side = car === null ? -1 : Math.floor(car * 4), along = car === null ? 0 : (car * 4 - side) * 2 - 1;
    const [cx, cz] = [[along * lane, -lane], [lane, along * lane], [-along * lane, lane], [-lane, -along * lane]][side] ?? [], drive = () => {
      const [w, d] = side % 2 ? [0.24, 0.5] : [0.5, 0.24];
      this.block(cx - w / 2, cz - d / 2, w, d, 0.05, 0.2, "#d8402f", "#e7604c"); this.block(cx - w * 0.3, cz - d * 0.3, w * 0.6, d * 0.6, 0.2, 0.33, "#dfe8ea", "#f3f6f6");
    };
    if (side === 0 || side === 3) drive(); // behind the houses
    for (const { x, z, isTree, tall, wall, roof, high } of plots) { // from the back to the front
      const px = x - half, pz = z - half, h = Math.max(0, high);
      this.face("rgba(40,50,30,.16)", [px + 0.1, 0, pz + 0.1], [px + 0.9, 0, pz + 0.1], [px + 0.9, 0, pz + 0.9], [px + 0.1, 0, pz + 0.9]);
      if (h < 0.03) continue;
      if (isTree) {
        const [sx, sy] = this.at(px + 0.5, 0.75 * h, pz + 0.5);
        this.block(px + 0.45, pz + 0.45, 0.1, 0.1, 0, 0.45 * h, "#7b5a3c", "#7b5a3c");
        for (const [dx, dy, r, color] of [[0, 0, 8.6, "#4d7038"], [-1.6, -2.2, 6.4, "#658c48"], [-2.4, -3.6, 3.2, "#7ea35c"]]) { pen.fillStyle = color; pen.beginPath(); pen.arc(sx + dx * h, sy + dy * h, r * h, 0, 7); pen.fill(); }
        continue;
      }
      const top = tall * h;
      this.block(px + 0.13, pz + 0.13, 0.74, 0.74, 0, top, wall, roof);
      for (let floor = 0.22; floor + 0.26 < tall; floor += 0.44) if ((floor + 0.22) * h < top) for (const near of [0.25, 0.55]) { // windows
        const [low, up] = [floor * h, (floor + 0.22) * h];
        this.face("rgba(52,66,80,.72)", [px + near, low, pz + 0.875], [px + near + 0.19, low, pz + 0.875], [px + near + 0.19, up, pz + 0.875], [px + near, up, pz + 0.875]);
        this.face("rgba(84,104,122,.72)", [px + 0.875, low, pz + near], [px + 0.875, low, pz + near + 0.19], [px + 0.875, up, pz + near + 0.19], [px + 0.875, up, pz + near]);
      }
    }
    if (side === 1 || side === 2) drive();
  }
}
