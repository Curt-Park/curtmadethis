import { THINGS } from "./things.js";

// The physics, in metres and seconds: CartPole-v1's cart and pole (1 kg, 0.1 kg, 1 m), whatever gets thrown, and ground to bounce on.
const G = 9.8, CART = 1, POLE = 0.1, HALF = 0.5, FORCE = 10, STEP = 0.001;
export const HINGE = 268 / 430;
const POLE_RADIUS = 0.045, BOX = { half: 0.4, top: 0.585 };
const LIFE = 9; // seconds before a thing is rubbed out
const LYING = 1.62; // the tilt at which a fallen pole lies across the cart
const LOST = 0.9; // past this tilt the fly has lost it

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const ease = (t) => t * t * (3 - 2 * t);

export function createWorld(fly) {
  let x = 0, speed = 0, tilt = 0.02, spin = 0;
  let force = 0, push = 0, clock = 0, since = 0;
  let mode = "balance", from = null;
  let pitch = 0, pitchSpeed = 0, jolt = 0, effort = 0;
  const heat = { cart: 0, pole: 0 }; // how hard each part is moving, 0..1
  const wings = [0, 0]; // activity of the left and right wing's motor neurons, averaged over a few decisions
  let open = 0, track = 2.4, owed = 0;
  const things = [];
  let nextId = 1;
  const events = [];

  const accelerations = (v, a, w, f) => {
    const sin = Math.sin(a), cos = Math.cos(a), t = (f + POLE * HALF * w * w * sin) / (CART + POLE);
    const turning = (G * sin - cos * t) / (HALF * (4 / 3 - (POLE * cos * cos) / (CART + POLE)));
    return [t - (POLE * HALF * turning * cos) / (CART + POLE), turning];
  };

  // An impulse along n between a thing and the body, at distance r up the pole (r = 0: the cart itself).
  function collide(thing, nx, ny, r) {
    const cos = Math.cos(tilt), sin = Math.sin(tilt), lever = r * (cos * nx - sin * ny);
    const closing = (thing.vx - speed) * nx + thing.vy * ny - lever * spin;
    if (closing >= 0) return;
    const a = CART + POLE, b = POLE * HALF * cos, d = (4 / 3) * POLE * HALF * HALF, det = a * d - b * b;
    const give = (d * nx - b * lever) / det, turn = (a * lever - b * nx) / det;
    const impulse = (-(1 + thing.bounce) * closing) / (1 / thing.mass + nx * give + lever * turn);
    thing.vx += (impulse / thing.mass) * nx; thing.vy += (impulse / thing.mass) * ny;
    thing.whirl += (impulse / thing.mass) * 0.8 * (Math.random() - 0.5);
    if (mode === "lift") return;
    speed -= impulse * give; spin -= impulse * turn;
    if (impulse > 0.006) { heat[r ? "pole" : "cart"] = 1; if (r) heat.cart = Math.max(heat.cart, 0.7); events.push("hit"); }
  }

  function moveThing(thing) {
    thing.vy -= G * STEP; thing.x += thing.vx * STEP; thing.y += thing.vy * STEP;
    if (thing.y < thing.r) {
      thing.y = thing.r;
      if (thing.vy < -0.35) {
        if (thing.heavy && thing.vy < -1) { heat.cart = heat.pole = 1; events.push("hit"); } // you feel a piano land
        thing.vy *= -(thing.bounce - 0.02); thing.vx *= thing.stands ? 0.7 : 0.93; thing.whirl *= 0.6;
      } else { thing.vy = 0; thing.vx *= thing.stands ? 0.996 : 0.9998; }
    }
    if (thing.y > thing.r) thing.turn += thing.whirl * STEP;
    else if (thing.stands) { thing.turn += (Math.round(thing.turn / thing.stands) * thing.stands - thing.turn) * 0.012; thing.whirl = 0; }
    else { thing.whirl = thing.vx / thing.r; thing.turn += thing.whirl * STEP; }
    const cos = Math.cos(tilt), sin = Math.sin(tilt), dx = thing.x - x, dy = thing.y - HINGE;
    const r = clamp(dx * sin + dy * cos, 0.05, 1), px = dx - r * sin, py = dy - r * cos, gap = Math.hypot(px, py);
    if (gap < thing.r + POLE_RADIUS && gap > 0) {
      collide(thing, px / gap, py / gap, r);
      const out = thing.r + POLE_RADIUS - gap; thing.x += (px / gap) * out; thing.y += (py / gap) * out;
    }
    const cx = clamp(thing.x, x - BOX.half, x + BOX.half), cy = Math.min(thing.y, BOX.top), qx = thing.x - cx, qy = thing.y - cy, far = Math.hypot(qx, qy);
    if (far < thing.r) {
      const nx = far ? qx / far : Math.sign(dx) || 1, ny = far ? qy / far : 0;
      collide(thing, nx, ny, 0);
      thing.x += nx * (thing.r - far); thing.y += ny * (thing.r - far);
    }
  }

  // The cart runs into the end of the track; the pole wants to keep going.
  function bump() {
    const change = -1.15 * speed;
    if (Math.abs(speed) > 0.25) { heat.cart = 1; events.push("hit"); }
    spin -= (change * POLE * HALF * Math.cos(tilt)) / ((4 / 3) * POLE * HALF * HALF);
    speed += change; x = Math.sign(x) * track;
  }

  const beat = (firing) => firing.forEach((value, side) => { wings[side] += (value - wings[side]) * 0.3; });

  function fall() { mode = "down"; since = clock; events.push("fall"); }

  function step() {
    clock += STEP;
    if (mode === "lift") {
      const t = clamp((clock - since) / 1.1, 0, 1), k = ease(t), lastX = x, lastTilt = tilt;
      x = from.x * (1 - k); tilt = from.tilt * (1 - k) + 0.02 * k;
      speed = (x - lastX) / STEP; spin = (tilt - lastTilt) / STEP; force = 0;
      if (t === 1) { speed = spin = 0; fly?.reset(); mode = "balance"; since = clock; }
    } else {
      if (Math.round(clock / STEP) % 20 === 0) {
        if (mode === "balance" && fly) { const act = fly.act([x, speed, tilt, spin]); push = act.push; beat(act.wings); }
        else { push = 0; beat([0, 0]); }
      }
      force = push * FORCE; // held for 20 ms, as in CartPole; any delay in the motor makes the fly drift
      const drag = mode === "down" ? -4 * speed : 0;
      if (fly) {
        // midpoint rule, 1000 times a second
        const [a1, w1] = accelerations(speed, tilt, spin, force + drag);
        const [a2, w2] = accelerations(speed + a1 * STEP / 2, tilt + spin * STEP / 2, spin + w1 * STEP / 2, force + drag);
        x += (speed + a1 * STEP / 2) * STEP; tilt += (spin + w1 * STEP / 2) * STEP;
        speed += a2 * STEP; spin += w2 * STEP; jolt += (a2 - jolt) * 0.02; effort += (a2 - effort) * 0.007;
      }
      if (mode === "balance" && (Math.abs(tilt) > LOST)) fall();
      if (Math.abs(x) > track && x * speed > 0) bump();
      if (Math.abs(tilt) > LYING) { tilt = Math.sign(tilt) * LYING; if (Math.abs(spin) > 0.6) heat.cart = heat.pole = 1; spin *= -0.22; }
      if (mode === "down" && clock - since > 2.2) { mode = "lift"; since = clock; from = { x, tilt }; }
    }
    pitchSpeed += (-420 * pitch - 16 * pitchSpeed - 1.6 * jolt) * STEP; pitch += pitchSpeed * STEP;
    for (const thing of things) moveThing(thing);
  }

  const settle = Math.exp(-STEP / 0.33);
  return {
    get mode() { return mode; },
    ready() { return Boolean(fly); },
    wake(pilot) { fly = pilot; since = clock; },
    // Throws from beyond the edge so that the thing reaches the pole `height` metres above its hinge.
    throwThing({ side, edge, kind, height = 0.93, pace = 3.2, life = LIFE }) {
      const { mass, r, bounce, stands, heavy } = THINGS[kind];
      const startX = side * (edge + r + 0.1), startY = 0.75 + 0.35 * Math.random();
      const time = Math.abs(startX - x) / pace, targetX = x + height * Math.sin(tilt) + speed * time * 0.25, targetY = HINGE + height * Math.cos(tilt);
      things.push({ id: nextId, kind, life, mass, r, bounce, stands, heavy, whirl: side * (heavy ? 1.2 : 3 + 4 * Math.random()), x: startX, y: startY, vx: (targetX - startX) / time, vy: (targetY - startY) / time + (G * time) / 2, turn: 0, born: clock });
      nextId += 1;
      if (things.length > 10) things.shift();
    },
    advance(seconds, edge) {
      owed += seconds;
      track = Math.min(2.4, edge - 0.45); // CartPole-v1's track, or the edge of the paper
      for (; owed >= STEP; owed -= STEP) {
        step();
        heat.cart = Math.max(Math.min(1, (Math.abs(speed) + 0.12 * Math.abs(effort)) / CART_FULL), heat.cart * settle);
        heat.pole = Math.max(Math.min(1, (Math.abs(speed + Math.cos(tilt) * spin) + 0.5 * Math.abs(spin)) / POLE_FULL), heat.pole * settle);
        const want = fly && mode === "balance" ? 1 : 0; // folded only when there is nothing to balance
        open += (want - open) * (1 - Math.exp(-STEP / (want > open ? 0.08 : 0.22)));
      }
      for (let index = things.length - 1; index >= 0; index -= 1) if (Math.abs(things[index].x) > edge + 0.6 || clock - things[index].born > things[index].life) things.splice(index, 1);
    },
    look: () => ({ x, tilt, pitch, cartForce: sharp(heat.cart), poleForce: sharp(heat.pole), open, wings: wings.map((value) => Math.sqrt(clamp(value / WING_FULL, 0, 1))), things: things.map((thing) => ({ ...thing, fade: clamp((thing.life - clock + thing.born) / 1.2, 0, 1) })), mode, clock }),
    takeEvents: () => events.splice(0),
  };
}
// Motor neuron activity at which a wing beats its widest; hard hits reach it. Standing still takes about a tenth of it,
// so the stroke follows the square root, which keeps that small steady effort visible.
const WING_FULL = 0.0006;
const CART_FULL = 1.9, POLE_FULL = 1.35; // the same for how fast things move
const sharp = (value) => clamp((value - 0.22) / 0.78, 0, 1) ** 1.4;
