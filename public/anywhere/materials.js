// The looks. three.js lights ordinary materials; what they are made of (windows with rooms behind them, brick, roofing, leaves, water) is written here.
import { BackSide, Color, DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderMaterial, ShadowMaterial, Vector3, Vector4 } from "./vendor/three.js";

/** Where the sun is, even below the horizon; LIGHT is where the light comes from that throws shadows. `place.js` moves both. */
export const SUN = new Vector3(-0.6, 0.6, 0.47).normalize(), LIGHT = SUN.clone();
/** What time it is: 0 bright day, 1 the blue hour after sunset. Every look reads it. */
export const DUSK = { value: 0 }, NIGHT = { value: 0 };
/** The sunlit ground, photographed from above (see `bounce.js`). bounceArea: left, top, 1 / size, whether there is a photo; posing: 1 while the photo is taken. */
export const BOUNCE = { bounce: { value: null }, bounceArea: { value: new Vector4(0, 0, 1, 0) }, posing: { value: 0 } };
const SKYWARD = { sun: { value: SUN }, light: { value: LIGHT }, dusk: DUSK, night: NIGHT, ...BOUNCE };

export const NOISE = `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise2(p) * .5 + noise2(p * 2.03 + 17.) * .27 + noise2(p * 4.1 + 5.) * .15 + noise2(p * 8.3) * .08; }
`;
/** Light of the clear sky by direction; windows and water mirror the same sky that is drawn. */
export const SKY = `
uniform vec3 sun; uniform float dusk, night;
vec3 skyLight(vec3 d) {
  float up = max(d.y, 0.), glow = max(dot(d, sun), 0.);
  vec3 color = mix(vec3(.72, .84, 1.), vec3(.1, .23, .52), pow(up, .48));
  color += vec3(1., .8, .55) * (pow(glow, 5.) * .22 + pow(glow, 60.) * .5);
  float gold = (1. - smoothstep(.02, .36, sun.y)) * smoothstep(-.12, .03, sun.y); // a low sun colours the air around it
  color = mix(color, vec3(1.15, .62, .3) * (.55 + .9 * pow(glow, 3.)), gold * exp(-up * 4.5) * (.25 + .75 * pow(glow, 1.5)));
  if (dusk <= 0.) return color;
  float west = max(dot(normalize(d.xz + vec2(1e-4)), normalize(sun.xz + vec2(1e-4))), 0.);
  vec3 late = mix(vec3(.13, .19, .4), vec3(.012, .035, .14), pow(up, .45)) + (vec3(1., .42, .2) * exp(-up * 10.) + vec3(.34, .13, .27) * exp(-up * 4.) * .4) * (.04 + .96 * west * west) * (1. - .96 * night);
  late *= 1. - .62 * night;
  return mix(color, late, dusk);
}
`;
// Shadows of clouds that drift over land and buildings. They fade on the way up to the map.
const CLOUDS = `
uniform float time, rise;
float clouds(vec2 p) { p = p * .0011 + time * vec2(.009, .004); return 1. - .3 * smoothstep(.54, .7, fbm(p)) * rise; }
`;
const patch = (material, change, key) => { material.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, SKYWARD); change(shader); }; material.customProgramCacheKey = () => key; return material; };
const swap = (source, pairs) => pairs.reduce((text, [chunk, code]) => {
  if (!text.includes(`#include <${chunk}>`)) throw new Error(`three.js has no <${chunk}> here`);
  return text.replace(`#include <${chunk}>`, () => code.replace("$", `#include <${chunk}>`));
}, source);
/** Light from the ground, for everything that stands on it. `high`: metres above the ground; the higher up, the wider the piece of ground that counts. `inner`: light from all sides, such as the light that wanders about in a crown of leaves. */
const FROM_GROUND = `
uniform sampler2D bounce; uniform vec4 bounceArea;
vec3 fromGround(vec3 view, vec3 n, float high, float inner) {
  if (bounceArea.w < .5) return vec3(.15, .14, .12) * (.5 - .5 * n.y + inner);
  vec3 p = cameraPosition + (vec4(-view, 0.) * viewMatrix).xyz; vec2 at = (p.xz - bounceArea.xy) * bounceArea.z, rim = min(at, 1. - at);
  float around = 3. + min(high, 60.) * .8;
  vec4 light = mix(textureLod(bounce, vec2(.5), 9.), textureLod(bounce, at + n.xz * around * bounceArea.z, log2(around * bounceArea.z * 512.)), smoothstep(0., .08, min(rim.x, rim.y)));
  vec3 color = light.rgb / max(light.a, .05); // alpha: how much of it is open ground, not the floor of a house
  return mix(color, vec3(dot(color, vec3(.3, .55, .15))), .35) * (.5 - .5 * n.y + inner) * 1.8; // more than it is, as the lens darkens all that is near the ground
}
`;
const LIT_BELOW = (high, inner) => `$\n reflectedLight.indirectDiffuse += material.diffuseColor * fromGround(vViewPosition, inverseTransformDirection(normal, viewMatrix), ${high}, ${inner});`;
const into = (source, declarations, first = "") => source.replace("void main() {", () => `${declarations}\nvoid main() {${first}`);

// Everything grows out of the ground, starting at the chosen point. `clock` runs per tile; `rise` sinks it all again on the way up to the map.
const GROW = `
uniform float clock, rise;
float grown(float delay) { float t = clamp((clock - delay) / 1.1, 0., 1.); float u = t - 1.; return rise * (t <= 0. ? 0. : 1. + 1.9 * u * u * u + .9 * u * u); }
`;

const FACADE = `
float band(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }
float pane(vec2 f, vec4 r, vec2 w) { return band(f.x, r.x, r.y, w.x) * band(f.y, r.z, r.w, w.y); }

/** How wide a bay and how high a floor is. The regional walls, 20 and up, are explained in styles.js. */
vec2 cellOf(int way) {
  if (way < 20) return way == 0 ? vec2(3.4, 3.) : way == 1 ? vec2(3.3, 3.) : way == 2 ? vec2(3.2, 3.7) : way == 3 ? vec2(1.7, 3.9) : vec2(6.);
  if (way < 24) return way == 20 ? vec2(2.1, 3.3) : way == 21 ? vec2(3.6, 2.9) : way == 22 ? vec2(1.8, 3.2) : vec2(3.9, 3.3);
  if (way < 28) return way == 24 ? vec2(2.8, 2.95) : way == 25 ? vec2(3.1, 2.9) : way == 26 ? vec2(2.7, 3.2) : vec2(3.1, 2.8);
  return way == 28 ? vec2(3.4, 2.9) : way == 29 ? vec2(3.2, 2.9) : way == 30 ? vec2(3.8, 3.4) : way == 31 ? vec2(2.4, 3.1) : way == 32 ? vec2(2.4, 3.) : vec2(2.6, 3.3);
}

/** A wooden frame filled with white plaster, and doors of paper between its posts; where the wood is dark, a Japanese town house: lattices along the street, a low floor above. */
vec3 posts(vec3 wall, vec2 f, vec2 w, vec2 cell, float lone, float far, out vec3 glow) {
  glow = vec3(0.);
  bool dark = wall.g < .2; float near = 1. - far, worn = .86 + .24 * fbm(vec2(vPlace.x + vPlace.z, vRise) * .7 + vSeed);
  if (vRise <= 0.) return vec3(.3, .29, .27) * worn;
  vec3 wood = dark ? wall * .62 : vec3(.15, .085, .048), paper = vec3(.62, .57, .46), plaster = dark ? (lone < .3 ? vec3(.55, .5, .4) : wall) : wall;
  if (vGrid.x < 0.) return plaster * worn;
  float post = 1. - band(f.x, .045, .955, w.x), beam = max(1. - band(f.y, .03, .94, w.y), band(f.y, .8, .84, w.y)), opening, bars; vec2 b;
  if (dark) { vec4 r = cell.y < .5 ? vec4(.045, .955, .12, .8) : vec4(.1, .9, .34, .78); opening = lone < .15 ? 0. : pane(f, r, w); b = vec2(f.x * 24., 0.); bars = mix(.55, 1. - band(fract(b.x), .28, .8, fwidth(b.x)), 1. - smoothstep(.4, 1.1, fwidth(b.x))); paper *= .42; }
  else { opening = lone < .38 ? 0. : pane(f, vec4(.1, .9, .24, .8), w); b = vec2(f.x * 16., f.y * 11.); vec2 bw = fwidth(b); bars = mix(.3, max(1. - band(fract(b.x), .13, .87, bw.x), 1. - band(fract(b.y), .13, .87, bw.y)), 1. - smoothstep(.4, 1.1, max(bw.x, bw.y))); bars = max(bars, 1. - band(fract(f.x * 2.5), .06, .94, w.x * 2.5)); }
  vec3 door = mix(paper, wood, clamp(bars, 0., 1.));
  glow = opening * (1. - clamp(bars, 0., 1.)) * dusk * step(lone, .8) * vec3(1., .62, .3) * .55 * (.5 + lone);
  vec3 color = mix(plaster * worn, door, opening); color = mix(color, wood * worn, max(post, beam) * mix(1., .75, far));
  return dark ? color : mix(color, vec3(.34, .33, .31) * worn, 1. - smoothstep(.3, .36, vRise)); // foundation stones
}

/** Colour of a wall. \`glow\` returns light that does not depend on the sun: mirrored sky and lamps. \`quiet\`: no shops on the ground floor. */
vec3 facade(vec3 wall, int way, bool quiet, vec3 n, float reach, out vec3 glow, out float glass) {
  int style = way < 20 ? way : way == 23 || way == 29 || way == 33 ? 0 : 1; bool gypsum = way == 33;
  glow = vec3(0.); glass = 0.;
  vec3 along = vec3(-n.z, 0., n.x), V = normalize(vPlace - cameraPosition);
  vec2 size = cellOf(way);
  if (gypsum) way = 23;
  vec2 g = vGrid, w = max(fwidth(g), vec2(1e-4)), cell = floor(g), f = fract(g), metres = g * size;
  float kind = fract(vSeed * 3.7), lone = hash21(cell + floor(vSeed * 7.)), other = hash21(cell * 1.7 + 31. + floor(vSeed * 3.)), far = smoothstep(.22, .8, max(w.x, w.y)), fine = 1. - smoothstep(60., 260., reach);

  if (way == 32) return posts(wall, f, w, cell, lone, far, glow);

  // the wall itself
  float fresh = smoothstep(.62, .78, min(wall.r, min(wall.g, wall.b))); // whitewash is renewed every spring
  if (way == 29 && cell.y < .5 && wall.r < .22 && wall.g > wall.r * .42) wall = vec3(.66, .62, .54); // a chalet stands on plastered stone
  bool brick = wall.r > wall.b * 1.7 && style != 3 && (way < 20 || way == 22 || way == 25 || way == 28 || way == 31);
  vec3 plain = wall;
  float soot = fbm(vec2(metres.x * .5 + vSeed, vRise * .06)), streak = noise2(vec2(metres.x * 2.3, vRise * .12 + vSeed));
  wall *= mix(.74 + .4 * soot, .97 + .06 * soot, fresh);
  wall *= 1. - (way == 23 ? .05 : .2) * (1. - fresh) * smoothstep(.55, .9, streak) * (1. - smoothstep(400., 1500., reach));
  if (brick) {
    vec2 b = vec2(metres.x / .23, vRise / .078); b.x += .5 * mod(floor(b.y), 2.);
    vec2 bw = fwidth(b), bf = fract(b); float mortar = 1. - band(bf.x, .05, .95, bw.x) * band(bf.y, .1, .9, bw.y), near = (1. - smoothstep(.4, 1.1, max(bw.x, bw.y))) * (style == 5 && vGrid.x == 0. ? .3 : 1.);
    wall *= mix(1., .78 + .44 * hash21(floor(b)), near);
    wall = mix(wall, vec3(.36, .33, .3), mortar * near * .7);
  } else if (way == 29) { wall *= mix(1., .74 + .34 * smoothstep(0., .4, fract(vRise / .16)), 1. - smoothstep(.3, .9, fwidth(vRise / .16))); // boards, one over the other
  } else if (way == 23 || way == 26 || way == 30) { wall *= (.93 + .14 * noise2(metres * 5.) * fine) * (way == 30 ? .72 + .42 * smoothstep(.2, .75, fbm(vec2(metres.x * .9 + vSeed, vRise * .22))) : 1.); // plaster, washed out by rain in the tropics
  } else if (way == 24) { vec2 t = vec2(metres.x / .24, vRise / .07), tw = fwidth(t), q = fract(t); wall *= mix(1., (.93 + .12 * hash21(floor(t))) * mix(.8, 1., band(q.x, .04, .96, tw.x) * band(q.y, .08, .92, tw.y)), 1. - smoothstep(.3, .9, max(tw.x, tw.y))); // small tiles
  } else if (way == 20) { vec2 b = vec2(metres.x / .95, vRise / .42); b.x += .5 * mod(floor(b.y), 2.); vec2 bw = fwidth(b), q = fract(b); float deep = cell.y < 1.5 ? .34 : .1; wall *= mix(1., mix(1. - deep, 1., band(q.x, .02, .98, bw.x) * band(q.y, .05, .95, bw.y)), 1. - smoothstep(.3, .9, max(bw.x, bw.y))); // cut stone, with deep joints below
  } else if (style != 0 && style != 3) {
    vec2 joint = abs(fract(vec2(g.x, g.y)) - .5); wall *= 1. - (way == 27 ? .42 : .22) * smoothstep(way == 27 ? .482 : .488, .5, max(joint.x, joint.y)) * (1. - far); // panel joints
    wall *= .94 + .12 * hash21(cell + 3.);
  } else wall *= .95 + .1 * noise2(metres * 9.) * fine;

  vec3 white = vec3(.74, .71, .64) * (.86 + .2 * soot);
  if (gypsum && g.x >= 0. && vRise > 3.) { float zigzag = abs(fract(metres.x * 1.6) - .5) * .12; wall = mix(wall, white, max(band(f.y, .93, 1.01, w.y), band(f.y + zigzag, .1, .16, w.y)) * (1. - far * .6)); } // bands between the floors

  if (style == 8) { // a church: tall arched windows between buttresses
    if (vRise <= 0.) return wall;
    float x = abs(f.x - .5), high = cell.y < .5 ? 1. : .8, arch = .6 + sqrt(max(0., .0256 - x * x)) * .9, open = step(x, .13) * step(.2, f.y) * step(f.y, arch) * high, rim = step(x, .165) * step(.16, f.y) * step(f.y, arch + .035);
    float lead = max(step(.86, fract(f.x * 23.)), step(.88, fract(f.y * 16.))); vec3 tint = mix(vec3(.05, .07, .13), mix(vec3(.2, .05, .04), vec3(.05, .12, .2), hash21(floor(vec2(f.x * 23., f.y * 16.)) + cell)), .55);
    wall *= 1. + .16 * step(.44, x) * (1. - far); wall = mix(wall, wall * .72, rim * (1. - far)); glass = open * .8 * (1. - far * .5);
    return mix(wall, mix(tint, vec3(.03), lead * (1. - far)), mix(open, .16, far));
  }
  if (way == 28) { float post = 1. - band(f.x, .06, .94, w.x) * band(f.y, .05, .9, w.y); wall = mix(wall, vec3(.3, .285, .26) * (.75 + .4 * soot), post * (1. - far * .6)); if (g.x >= 0. && fract(vSeed * 5.3) < .3) wall = mix(wall, vec3(.42, .4, .36) * (.7 + .5 * soot), .8); } // a concrete frame, filled with brick
  if (style == 5 || vRise <= 0. || g.x < 0.) return wall;
  vec4 r = style == 0 ? vec4(.31, .69, .32, .76) : style == 1 ? (kind < .4 ? vec4(.27, .73, .3, .82) : vec4(.14, .86, .27, .83)) : style == 2 ? (kind < .35 ? vec4(-1., 2., .33, .85) : vec4(.13, .87, .25, .82)) : style == 3 ? vec4(.03, .97, .05, .95) : vec4(.1, .9, .62, .8);
  if (way >= 20) {
    float third = mod(cell.x + floor(vSeed), 3.);
    r = way == 20 ? vec4(.27, .73, cell.y > .5 ? .07 : .2, .84) : way == 21 ? vec4(.05, .95, .32, .9) : way == 22 ? vec4(.23, .77, .24, .8) : way == 23 ? vec4(.36, .64, .42, .76)
      : way == 24 ? (lone > .72 ? vec4(.36, .64, .52, .82) : vec4(.13, .87, kind < .5 ? .1 : .32, .82)) : way == 25 ? (lone > .8 ? vec4(.34, .66, .5, .82) : vec4(.17, .83, .3, .83)) : way == 26 ? vec4(.34, .66, kind < .4 ? .08 : .26, .82)
      : way == 27 ? (third < 1. ? vec4(.06, .94, .32, .9) : third < 2. ? vec4(.28, .72, .34, .84) : vec4(.18, .82, .34, .84)) : way == 28 ? vec4(.26, .74, .34, .8) : way == 29 ? vec4(.32, .68, .3, .78) : way == 30 ? vec4(.12, .88, .22, .8) : vec4(.27, .73, .24, .8);
    if (gypsum) r = vec4(.3, .7, .3, .74);
    if ((way == 23 && lone > (gypsum ? .9 : .34)) || (way == 28 && lone > .62)) { if (!(way == 23 && cell.y < .5 && other < .3)) return wall; r = vec4(.34, .66, .02, .72); }
    if (quiet && cell.y < .5 && way != 21 && way != 23 && lone < .16) r = vec4(.33, .67, .02, .76); // a front door
  }
  bool shop = !quiet && cell.y < .5 && style > 0 && style < 4;
  if (shop) r = vec4(.05, .95, .06, .74);
  if (style == 0 && cell.y < .5 && lone < .2) r = vec4(.33, .67, .02, .74);
  if (style == 0 && lone > .82) return wall;

  float depth = style == 3 ? .07 : style == 0 ? .15 : shop ? .45 : kind > .7 ? .5 : .26;             // how far the glass sits behind the wall, in metres
  vec3 v = vec3(dot(V, along), V.y, max(dot(V, -n), .12)), s = vec3(dot(sun, along), sun.y, dot(sun, n));
  vec2 behind = f + v.xy / v.z * depth / size;                                                     // where the line of sight meets the glass
  float hole = pane(f, r, w), seen = hole * pane(behind, r, w), side = hole - seen;
  float sunlit = s.z > .03 ? pane(behind + s.xy / s.z * depth / size, r, w * 1.5) : 0.;
  float openings = (min(r.y, 1.) - max(r.x, 0.)) * (r.w - r.z);

  if (far > .9) { // nothing of the inside can be told apart any more: the same average as below, for a fraction of the work
    vec3 R = reflect(V, n), dim = (style == 3 ? vec3(.035, .045, .05) : vec3(.1)) * (1. - dusk * .7) + dusk * vec3(.62, .44, .25) * (style == 3 ? .1 : .125) * (1. - .3 * night) * (.1 + 2.2 * hash21(floor(g / vec2(3., 1.)) + floor(vSeed)));
    float roofs = .1 + .3 * hash21(vec2(floor(atan(R.z, R.x) * 9.), floor(vSeed))) - vRise * .0022, bounce = style == 3 ? .34 : .08;
    if (way == 26 || way == 20) wall = mix(wall, vec3(.2), way == 26 ? .16 : .05);
    glass = openings * .92; glow = glass * (dim * 1.1 + mix(vec3(.125) * (1. - .7 * dusk), skyLight(R), smoothstep(roofs - .03, roofs + .03, R.y)) * (bounce + (1. - bounce) * pow(1. - clamp(v.z, 0., 1.), 5.)) * (style == 3 ? mix(vec3(1.), wall * 2.2, .45) : vec3(1.)));
    return mix(wall, vec3(.02), openings);
  }

  // looking into the room
  vec3 room = vec3(size, 3.5 + 3. * other), from = vec3(clamp(behind, 0., 1.) * size, 0.), t3 = (step(0., v) * room - from) / v;
  float t = min(min(t3.x, t3.y), t3.z); vec3 hit = from + v * t;
  vec3 paint = mix(vec3(.5, .47, .42), vec3(.42, .45, .48), lone) * (.55 + .6 * other), inner = t == t3.z ? paint : t == t3.y ? (v.y > 0. ? vec3(.62) : vec3(.2, .15, .11)) : paint * .8;
  if (t == t3.z && hit.y < 1.1 + other * .8 && fract(hit.x * .45 + lone * 5.) < .6) inner = mix(vec3(.12, .1, .09), vec3(.3, .22, .15), other);  // something stands at the back
  inner *= .3 * exp(-hit.z * .34) + .015;
  bool lamp = hash21(cell + 91. + vSeed) < (style == 3 ? .3 - .06 * dusk : style > 1 ? .3 + .2 * dusk : .1 + .3 * dusk) || (shop && dusk > .3);
  vec3 bulb = mix(vec3(1., .7, .38), vec3(.8, .92, 1.), step(style > 1 ? .55 : .85, other)) * (.35 + dusk * (shop ? 3.2 : .35 + 2.1 * lone * lone));
  if (lamp) inner += mix(paint, vec3(.5), .4) * bulb;
  float drop = style == 3 ? step(.88, lone) * other * .6 : lone > .45 ? other * .85 : 0., blind = step(r.w - drop * (r.w - r.z), behind.y); // blinds and curtains
  if (style == 3) blind *= 1. - .85 * dusk;
  if (style < 2 && lone > .2 && lone < .45) blind = max(blind, step(.36, abs((behind.x - r.x) / (r.y - r.x) - .5)));
  vec3 cloth = mix(vec3(.62, .59, .53), vec3(.45, .47, .5), other) * (style > 1 ? .92 + .08 * step(.5, fract(behind.y * 34.)) : .85 + .15 * sin(behind.x * 90.));
  vec3 middle = (style == 3 ? vec3(.035, .045, .05) : vec3(.1, .1, .1)) * (1. - dusk * .7) + dusk * vec3(.62, .44, .25) * (style == 3 ? .1 : style > 1 ? .13 : .12) * (1. - .3 * night) * (.1 + 2.2 * hash21(floor(g / vec2(3., 1.)) + floor(vSeed)));
  inner = mix(inner, middle, far);
  float cover = blind * (1. - far);

  // frames, sills, reveals
  float bars = style == 3 || shop ? 0. : max(band(behind.x, (r.x + r.y) * .5 - .012, (r.x + r.y) * .5 + .012, w.x), 1. - pane(behind, r + vec4(.022, -.022, .025, -.025), w));
  if (kind < .35 && style == 2) bars = band(fract(behind.x * 2.), -.02, .03, w.x * 2.);
  bars *= 1. - far;
  if (way == 22 || way == 31) bars = max(bars, band(behind.y, (r.z + r.w) * .5 - .012, (r.z + r.w) * .5 + .016, w.y) * (1. - far) * (shop ? 0. : 1.)); // sash windows
  if (way == 21) bars = max(bars, band(abs(fract(behind.x * 2.) - .5), .47, .6, w.x * 2.) * (1. - far));
  if (way == 23 || way == 30) bars = max(bars, step(.72, fract(behind.x * size.x * 6.)) * (1. - smoothstep(.2, .6, w.x * size.x * 6.)) * (shop ? 0. : .85)); // a grille
  vec3 frame = kind > .5 ? vec3(.55) : vec3(.07, .07, .075), reveal = wall * (behind.y > r.w ? .32 : behind.y < r.z ? 1.05 : .55);
  if (way == 20 || way == 21 || way == 25 || way == 29 || way == 31) frame = vec3(.62, .61, .58); else if (way == 24) frame = vec3(.4); else if (way == 26) frame = vec3(.2, .13, .08); else if (way == 23) frame = fresh > .5 && kind < .75 ? vec3(.03, .12, .34) : vec3(.06, .045, .035); // blue wood in whitewashed walls
  if (gypsum) wall = mix(wall, white, pane(f, r + vec4(-.07, .07, -.05, .15), w) * (1. - far * .5));
  float near = 1. - far;
  if (!shop && (way == 20 || way == 22 || way == 31 || way == 29)) { // stone or wood around the windows
    float trim = way == 29 ? pane(f, r + vec4(-.045, .045, -.05, .05), w) : way == 20 ? pane(f, r + vec4(-.06, .06, 0., .05), w) : pane(f, vec4(r.x - .05, r.y + .05, r.w, r.w + .075), w) + pane(f, vec4(r.x - .05, r.y + .05, r.z - .045, r.z), w);
    wall = mix(wall, way == 20 ? plain * 1.06 : way == 22 && kind < .35 ? plain * .62 : vec3(.56, .53, .47), clamp(trim, 0., 1.) * near * .9);
  }
  if (way == 25) wall = mix(wall, vec3(.5, .47, .42), band(f.y, -.1, .07, w.y) * near * .85); // a pale band at every floor
  if (way == 21) { float stripe = step(fract(vSeed * 2.3), .6) * step(.86, fract((cell.x + .5) / 7.)); float hue = fract(vSeed * 1.9); wall = mix(wall, wall * (hue < .6 ? vec3(.3, .32, .35) : hue < .8 ? vec3(.62, .7, .86) : vec3(.86, .7, .52)), stripe); }
  float shut = 0.; vec3 leaf = vec3(.5);
  if (!shop && (way == 26 || (way == 20 && kind > .5)) && r.z > .05) { // shutters, open beside the window or closed
    float hue = fract(vSeed * 1.37), wide = (r.y - r.x) * .52; leaf = way == 20 ? vec3(.56, .56, .54) : hue < .36 ? vec3(.05, .13, .075) : hue < .62 ? vec3(.17, .085, .045) : hue < .8 ? vec3(.3, .32, .32) : vec3(.09, .17, .24);
    leaf *= .74 + .36 * mix(.6, step(.4, fract(f.y * size.y * 11.)), 1. - smoothstep(.25, .7, w.y * size.y * 11.));
    wall = mix(wall, leaf, (pane(f, vec4(r.x - wide, r.x - .015, r.z, r.w), w) + pane(f, vec4(r.y + .015, r.y + wide, r.z, r.w), w)) * near * .95);
    wall = mix(wall, leaf, (r.y - r.x) * .8 * far);
    shut = step(lone, .24) * near;
  }
  if (shop && way >= 20) { float hue = hash21(vec2(floor(g.x / 3.), vSeed)); vec3 front = way == 20 ? (hue < .3 ? vec3(.03, .09, .06) : hue < .5 ? vec3(.16, .025, .03) : hue < .7 ? vec3(.03, .05, .12) : hue < .85 ? vec3(.035) : vec3(.4, .36, .28)) : mix(plain * .7, .5 + .5 * cos(6.283 * (hue + vec3(0., .33, .67))), .15) * .6; wall = mix(wall, front, near * .9); }
  if (shop && kind > .25 && way < 20) { float hue = hash21(vec2(floor(g.x / 2.), vSeed)); vec3 sign = mix(vec3(.05 + .5 * step(.5, fract(hue * 7.))), .5 + .5 * cos(6.283 * (hue + vec3(0., .33, .67))), .4 * step(.55, fract(hue * 3.))) * .55; wall = mix(wall, sign, band(f.y, .77, .95, w.y) * .85 * (1. - far)); }
  if (style == 1) wall *= 1. - .3 * band(f.y, -.1, .05, w.y) * (1. - far);
  wall *= 1. - .38 * band(f.y, r.z - .13, r.z, w.y) * band(f.x, r.x, r.y, w.x) * noise2(vec2(metres.x * 7., cell.y)) * (1. - far) * (style == 3 ? 0. : 1.); // dirt running off the sill

  // the sky, and the town opposite, in the glass
  vec3 wobble = (vec3(lone, other, hash21(cell + 7.)) - .5) * (style == 3 ? .02 : .035), R = reflect(V, normalize(n + wobble));
  float roofs = .1 + .3 * hash21(vec2(floor(atan(R.z, R.x) * 9.), floor(vSeed))) - vRise * .0022;
  vec3 mirror = mix(vec3(.13, .13, .135) * (1. - .7 * dusk) * (.7 + .6 * noise2(R.xz * 24.)), skyLight(R) * (.85 + .3 * fbm(R.xz / max(R.y, .15) * .9)), smoothstep(roofs - .03, roofs + .03, R.y));
  float bounce = style == 3 ? .34 : .08, fresnel = bounce + (1. - bounce) * pow(1. - clamp(v.z, 0., 1.), 5.);
  vec3 tinted = style == 3 ? mix(vec3(1.), wall * 2.2, .45) : vec3(1.);

  glass = mix(seen * (1. - bars), openings * .92, far);
  float drawn = mix(seen, openings, far);
  glow = glass * (inner * (1. - cover) * 1.1 + mirror * fresnel * tinted) + (lamp ? seen * cover * cloth * bulb * dusk * (style == 3 ? .1 : .26) : vec3(0.));
  vec3 lit = mix(frame, cloth * mix(.35, 1., sunlit) * (1. - .6 * dusk), cover * (1. - bars));
  lit = mix(lit, vec3(.02), (1. - cover) * (1. - bars));
  if (shut > 0.) { lit = leaf; glass *= 1. - shut; glow *= 1. - shut; }
  if (way == 20 && !shop && cell.y > .5) { // a little iron railing
    float rail = band(f.y, r.z, r.z + .27, w.y) * near, rod = max(step(.62, fract(f.x * size.x * 8.)), step(r.z + .24, f.y)); rod = mix(.5, rod, 1. - smoothstep(.2, .6, w.x * size.x * 8.));
    lit = mix(lit, vec3(.022), rail * rod); glow *= 1. - rail * rod; glass *= 1. - rail * rod;
  }
  wall = mix(wall, reveal, side * (1. - far));
  return mix(wall, lit, drawn);
}
`;

// Halls of palaces and temples: 13 Korea, 14 China, 15 Japan. vGrid.y tells the part: 0 to 1 the wall, 1 to 2 the brackets, above 2 the rafters below the eaves.
const TIMBER = `
vec3 timber(vec3 wood, int style, float reach) {
  float x = vGrid.x, y = vGrid.y; vec2 w = max(fwidth(vGrid), vec2(1e-4));
  vec3 green = style == 13 ? vec3(.05, .19, .15) : style == 14 ? vec3(.04, .13, .27) : wood * .8, bright = style == 13 ? vec3(.62, .2, .1) : style == 14 ? vec3(.72, .5, .16) : vec3(.55, .5, .42);
  if (y >= 2.) { // rafters
    float r = x / .44, f = abs(fract(r) - .5) * 2., near = 1. - smoothstep(.3, .9, fwidth(r)), tip = smoothstep(2.16, 2.1, y);
    vec3 beam = mix(style == 15 ? wood * .8 : mix(wood * .8, green * 1.25, .6), bright, tip * .5), gap = style == 15 ? wood * .5 : wood * .34;
    return mix(mix(gap, beam, .55), mix(gap, beam, smoothstep(.62, .5, f)), near);
  }
  if (y >= 1.) { // brackets, one cluster after the other
    float f = abs(fract(x) - .5) * 2., v = y - 1., near = 1. - smoothstep(.25, .8, w.x), step3 = floor(v * 3.), wide = .34 + .2 * step3, cluster = 1. - smoothstep(wide - .04, wide + .04, f);
    vec3 a = mix(green, green.zyx * vec3(1., 1.1, 1.5), step(.5, fract(floor(x) * .5))), line = bright * smoothstep(.72, .86, fract(v * 3.));
    vec3 near3 = mix(wood * .32, a + line * .7, cluster); near3 = mix(near3, vec3(.62, .58, .48), step(fract(v * 3.), .16) * cluster * .6);
    return mix(mix(wood * .3, green, .6) + bright * .06, near3, near);
  }
  float f = fract(x), near = 1. - smoothstep(.2, .7, w.x), post = 1. - smoothstep(.05, .065, min(f, 1. - f));
  vec3 paper = style == 15 ? vec3(.62, .57, .47) : style == 14 ? wood * 1.1 : vec3(.5, .45, .34), leaf = style == 13 ? vec3(.09, .2, .15) : style == 14 ? wood * .75 : wood * .7;
  bool plain = style == 15 && hash21(vec2(floor(x), vSeed)) < .45;
  float half2 = fract(f * 4.), frame = max(1. - smoothstep(.05, .08, min(half2, 1. - half2)), max(step(y, .27) * step(.24, y), step(.76, y) * step(y, .8)));
  vec2 bars = vec2(f * 26., y * 15.), bw = fwidth(bars); float lattice = max(1. - band(fract(bars.x), .16, .84, bw.x), 1. - band(fract(bars.y), .16, .84, bw.y)) * (1. - smoothstep(.4, 1.2, max(bw.x, bw.y)));
  lattice = mix(.34, lattice, 1. - smoothstep(.4, 1.2, max(bw.x, bw.y)));
  vec3 door = mix(paper, leaf, lattice); door = mix(door, leaf * (style == 14 ? 1.2 : 1.), y < .25 ? 1. : 0.); door = mix(door, leaf * .8, frame);
  if (plain) door = vec3(.7, .66, .58) * (.9 + .15 * noise2(vPlace.xz * 2. + vRise));
  if (y > .8 && y < .88) door = mix(paper * .8, leaf, .6);
  if (y >= .88) { float t = abs(fract(x * 1.) - .5) * 2.; door = mix(green, bright, step(.72, t) * step(t, .8) + step(.93, y) * step(y, .945)); if (style == 15) door = wood * .85; }
  vec3 near3 = mix(door, wood, post), far3 = y >= .88 ? green * 1.1 : mix(mix(paper, leaf, .5), wood, .22);
  return mix(far3, near3, near) * (.86 + .2 * noise2(vPlace.xz * 1.3 + vRise)) * (.72 + .28 * smoothstep(1., .55, y));
}
`;

// The deck of a bridge (18): vGrid is metres across and along; 100 more across is a railway, 200 a path, 300 a one-way road. The stands of a stadium (17): vGrid is metres around and metres up the slope.
const PLACES = `
vec3 lanes(vec3 wall, float reach) {
  float what = floor((vGrid.x + 50.) / 100.), x = vGrid.x - what * 100., y = vGrid.y, w = max(fwidth(x), 1e-3), wy = max(fwidth(y), 1e-3), near = 1. - smoothstep(.25, 1.2, w), fine = 1. - smoothstep(60., 260., reach);
  wall *= .84 + .3 * fbm(vPlace.xz * .12) + (noise2(vPlace.xz * 9.) - .5) * .2 * fine;
  if (what > .5 && what < 1.5) { // sleepers and rails
    float side = abs(abs(x) - 1.6), rail = 1. - smoothstep(0., w, abs(side - .72) - .06), sleeper = band(fract(y / .7), .2, .62, wy / .7) * step(side, 1.25);
    wall = mix(wall, wall * .55, sleeper * (1. - smoothstep(.4, 1.2, wy))); return mix(wall, vec3(.42, .4, .38), rail * near);
  }
  if (what > 1.5 && what < 2.5) { vec2 b = vec2(x / 1.1, y / .8); vec2 bw = fwidth(b); float joint = max(1. - band(fract(b.x), .04, .96, bw.x), 1. - band(fract(b.y), .05, .95, bw.y)); return wall * (1. - .25 * joint * (1. - smoothstep(.3, 1., max(bw.x, bw.y)))); }
  float dash = band(fract(y / 9.), .1, .5, wy / 9.), middle = 1. - smoothstep(0., w, abs(abs(x) - .16) - .07), lane = abs(mod(abs(x), 3.2) - 0.), mark = (1. - smoothstep(0., w, min(lane, 3.2 - lane) - .08)) * dash * step(1.6, abs(x));
  if (what < .5) wall = mix(wall, vec3(.6, .42, .08), middle * near); else mark = max(mark, (1. - smoothstep(0., w, abs(x) - .08)) * dash);
  return mix(wall, vec3(.62), mark * near * .85);
}
vec3 stands(vec3 seat, float reach) {
  float row = vGrid.y / .8, w = max(fwidth(row), 1e-3), along = vGrid.x, wx = max(fwidth(along), 1e-3), near = 1. - smoothstep(.25, .9, w);
  float block = floor(along / 13.), aisle = 1. - band(fract(along / 13.), .045, .955, wx / 13.), spot = floor(along / .55), who = hash21(vec2(spot, floor(row))), nearSeat = 1. - smoothstep(.12, .5, wx);
  vec3 concrete = vec3(.36, .35, .33);
  seat *= .66 + .26 * hash21(vec2(block, floor(vGrid.y / 14.) + vSeed));
  seat *= mix(1., mix(.5, 1.12, smoothstep(.0, .55, fract(row))), near);
  vec3 coat = .5 + .5 * cos(6.283 * (fract(who * 37.) + vec3(0., .33, .67))); coat = mix(coat * .5, vec3(fract(who * 91.)) * .6, .5);
  float crowd = step(who, .42) * band(fract(along / .55), .12, .88, wx / .55) * step(.2, fract(row));
  seat = mix(seat, coat, crowd * nearSeat * .9);
  return mix(seat * mix(1., .9, nearSeat), concrete, aisle * .8 * (1. - smoothstep(2., 7., wx)));
}
`;

/** An aerial photo in the colours that the satellite measured; `calibrate` in aerial.js does the same on the processor and explains it. photo(p): the reflectance at a place on the map; its light is .w, below .2 where a shadow lay. */
const PHOTO = `
uniform sampler2D above, tint, nearer; uniform vec4 aboveArea, nearerArea; uniform vec3 aboveDark;
vec4 photo(vec2 p) {
  vec2 at = (p - aboveArea.xy) * aboveArea.z, q = (p - nearerArea.xy) * nearerArea.z, dx = dFdx(p), dy = dFdy(p), edge = min(q, 1. - q);
  vec3 c = textureGrad(above, at, dx * aboveArea.z, dy * aboveArea.z).rgb;
  float close = nearerArea.w * smoothstep(0., .03, min(edge.x, edge.y)); if (close > 0.) { vec4 sharp = textureGrad(nearer, q, dx * nearerArea.z, dy * nearerArea.z); c = mix(c, sharp.rgb / max(sharp.a, .01), close * step(.98, sharp.a)); } // a piece that did not arrive is clear
  vec2 t = clamp(at, .007, .993); vec3 k = textureLod(tint, vec2(t.x * .5, t.y), 0.).rgb; float usual = textureLod(tint, vec2(.5 + t.x * .5, t.y), 0.).r; usual = usual * usual * .5;
  c = max(c - aboveDark, 0.) * k * k * 5.; float light = dot(c, vec3(.3, .6, .1)), shade = clamp(1.1 - light / (usual * .55 + 1e-4), 0., .85);
  c = mix(c, light * vec3(1.02, 1., .94), shade); c.g = max(c.g, .95 * min(c.r, c.b));
  return vec4(c * vec3(.95, 1., 1.07), light / (usual + 1e-4));
}
`;
const NOTHING = { image: null, tint: null, dark: [0, 0, 0], area: new Vector4(0, 0, 0, 0), nearer: { value: null }, nearerArea: { value: new Vector4(0, 0, 0, 0) } };
const seenFrom = ({ image, tint, dark, area, nearer, nearerArea }) => ({ above: { value: image }, tint: { value: tint }, aboveDark: { value: new Vector3(...dark) }, aboveArea: { value: area }, nearer, nearerArea });
/** `above`: the photo from straight above, if there is one: { image, tint, dark (from `calibrate`), area (left, top, 1 / size, how much it counts), nearer, nearerArea (a closer one, uniforms) }. */
export function buildingMaterials(clock, rise, time, above = NOTHING) {
  const material = patch(new MeshStandardMaterial({ side: DoubleSide, roughness: 0.95 }), (shader) => {
    Object.assign(shader.uniforms, { clock, rise, time, ...seenFrom(above) });
    shader.vertexShader = swap(into(shader.vertexShader, `${GROW}
      attribute vec3 info; attribute vec4 look; varying vec3 vPlace; varying vec2 vGrid; varying vec3 vLook; varying float vRise; flat varying float vStyle; flat varying float vSeed;`,
      "vGrid = uv; vLook = look.rgb / 255.; vStyle = look.a; vRise = info.x; vSeed = info.z;"),
    [["begin_vertex", `$\n transformed.y -= max(info.x, 0.) * (1. - grown(info.y));\n vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;`]]);
    shader.fragmentShader = swap(into(shader.fragmentShader, `${NOISE}${SKY}${CLOUDS}${FROM_GROUND}
      varying vec3 vPlace; varying vec2 vGrid; varying vec3 vLook; varying float vRise; flat varying float vStyle; flat varying float vSeed; float glassy = 0., polish = 0.; vec3 glow = vec3(0.); ${PHOTO}${FACADE}${TIMBER}${PLACES}`), [
      ["color_fragment", `
        // at the rim of a triangle the colour can lie outside its range, and a power of less than nothing would flash up
        vec3 wall = pow(clamp(vLook, 0., 1.), vec3(2.2)); int style = int(vStyle + .5); bool quiet = style >= 64; if (quiet) style -= 64; float reach = length(vPlace - cameraPosition);
        vec3 flatNormal = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
        if (style == 6) { // steel lattice: only the bars stay
          vec2 f = fract(vGrid), w = fwidth(vGrid); float bar = .07 + max(w.x, w.y) * .35, gap = min(min(abs(f.x - f.y), abs(f.x + f.y - 1.)) * .7, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * 1.3);
          if (gap > bar) discard;
        } else if (style == 11) { // tiles, slates or shingles
          vec2 q = vec2(vGrid.x * 3., vGrid.y * 2.2); q.x += .5 * mod(floor(q.y), 2.); vec2 w = fwidth(q), t = fract(q); float near = 1. - smoothstep(.3, 1., max(w.x, w.y));
          wall *= .7 + .5 * fbm(vPlace.xz * .35 + vSeed);
          wall *= mix(1., (.76 + .36 * hash21(floor(q))) * mix(.62, 1.06, smoothstep(0., .3, t.y)) * mix(.8, 1., smoothstep(0., .08, t.x)), near);
          wall = mix(wall, vec3(.07, .085, .045), smoothstep(.62, .8, fbm(vPlace.xz * .8 + 9.)) * .45); // moss
        } else if (style == 12) { // rows of round tiles that run down the roof
          float row = vGrid.x / .46, w = fwidth(row), round = abs(fract(row) - .5) * 2., near = 1. - smoothstep(.3, .95, w), lap = fract(vGrid.y / .5), lapNear = 1. - smoothstep(.3, .9, fwidth(vGrid.y / .5));
          wall *= .8 + .36 * fbm(vPlace.xz * .3 + vSeed);
          wall *= mix(.93, mix(.46, 1.2, smoothstep(.1, .8, 1. - round)), near) * mix(1., .82 + .24 * smoothstep(0., .25, lap), near * lapNear);
          wall *= 1. - .16 * smoothstep(.58, .8, fbm(vPlace.xz * 1.1 + 4.)) * near;
        } else if (style == 34) { // thatch
          float straw = noise2(vec2(vGrid.x * 9., vGrid.y * 1.2)) * .5 + noise2(vec2(vGrid.x * 31., vGrid.y * 3.)) * .5; wall *= (.62 + .6 * mix(.5, straw, 1. - smoothstep(60., 300., reach))) * (.84 + .3 * fbm(vPlace.xz * .3 + vSeed));
        } else if (style == 16) { // sheets of metal, joined by standing seams
          float row = vGrid.x / .62, w = fwidth(row), seam = abs(fract(row) - .5) * 2., near = 1. - smoothstep(.3, .95, w), sheet = hash21(vec2(floor(row), floor(vGrid.y * .4 + hash21(vec2(floor(row), 3.)) * 3.)));
          wall *= (.8 + .3 * fbm(vPlace.xz * .22 + vSeed)) * mix(1., (.9 + .2 * sheet) * mix(1., .62, smoothstep(.78, .92, seam)) * (1. + .3 * smoothstep(.93, .99, seam)), near); polish = .55;
        } else if (style == 19) { // iron railings: only the rods stay
          vec2 f = fract(vGrid), w = fwidth(vGrid); float rod = min(.1 + w.x * .3, .27); if ((w.x > 1.1 ? mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) > .5 : min(f.x, 1. - f.x) > rod) && vGrid.y > .1 + w.y * .3 && vGrid.y < .9 - w.y * .3) discard;
        } else if (style == 18) { wall = lanes(wall, reach);
        } else if (style == 17) { wall = stands(wall, reach);
        } else if (style >= 13 && style < 16) { wall = timber(wall, style, reach);
        } else if (style == 10) { // flat roofs: gravel and tar, patched and stained
          vec2 q = vPlace.xz; float stain = fbm(q * .16 + vSeed), near = 1. - smoothstep(80., 500., reach);
          float fresh = smoothstep(.62, .78, min(wall.r, min(wall.g, wall.b))); // whitewashed, as in the Cyclades
          wall *= mix(.52 + .72 * stain, .9 + .14 * stain, fresh);
          wall *= 1. - .3 * (1. - fresh) * smoothstep(.56, .7, fbm(q * .5 + vSeed * 3.));
          vec2 sheet = q * mat2(.96, .28, -.28, .96) / vec2(1., 9.); vec2 seam = abs(fract(sheet) - .5);
          wall *= 1. - .22 * smoothstep(.45, .5, max(seam.x, seam.y)) * near * step(.4, fract(vSeed * 1.3));
          wall *= .86 + .28 * noise2(q * 14.) * near;
        } else if (style == 7 || style == 9) { // carved stone, and metal
          float stain = fbm(vec2(dot(vPlace.xz, vec2(.61, .43)) * .55 + vSeed, vRise * .16)), run = noise2(vec2(dot(vPlace.xz, vec2(1.7, 1.3)), vRise * .09)), near = 1. - smoothstep(60., 420., reach);
          if (vGrid.x != 0.) { // a wall of cut blocks, not a statue
            vec2 b = vec2(vGrid.x * 4. / 1.1, vRise / .55); b.x += .5 * mod(floor(b.y), 2.); vec2 w = fwidth(b), q = fract(b); float fine = 1. - smoothstep(.25, .9, max(w.x, w.y));
            wall *= mix(1., (.88 + .2 * hash21(floor(b))) * mix(.72, 1., band(q.x, .03, .97, w.x) * band(q.y, .05, .95, w.y)), fine);
            float pier = abs(fract(vGrid.x * .5) - .5); wall *= 1. - .14 * smoothstep(.3, .33, pier) * step(0., flatNormal.y + .5) * step(0., vGrid.x);
          }
          if (style == 7) wall *= (.8 + .36 * stain) * (1. - .22 * smoothstep(.55, .9, run)) * (1. + (noise2(vPlace.xy * 5. + vPlace.z * 3.7) - .5) * .16 * near);
          else { wall *= .88 + .22 * stain; polish = 1.; }
        } else if (style >= 35 && style <= 39) { // what visitors lay on the ground or hang up: lawn, earth, water, lamps and screens, paving
          vec2 q = vPlace.xz; float near = 1. - smoothstep(40., 260., reach);
          if (style == 35) wall *= (.74 + .44 * fbm(q * .33 + vSeed)) * mix(1., .7 + .6 * (noise2(q * 17.) * .5 + noise2(q * 47.) * .5), near);
          else if (style == 36) wall *= (.88 + .2 * fbm(q * .45 + vSeed)) * (1. + (noise2(q * 21.) - .5) * .18 * near);
          else if (style == 37) { vec3 v = normalize(vPlace - cameraPosition), n = normalize(vec3((noise2(q * .9 + vec2(time * .5, 0.)) - .5) * .12, 1., (noise2(q * .9 - vec2(0., time * .4)) - .5) * .12)), R = reflect(v, n); R.y = abs(R.y) + .02; wall *= .55; glow = skyLight(normalize(R)) * (.05 + .7 * pow(1. - clamp(dot(-v, n), 0., 1.), 4.)); glassy = .9; }
          else if (style == 38) { glow = wall * mix(.62, 1.55, dusk); wall *= .3; }
          else { vec2 b = q / .62; b.x += .5 * mod(floor(b.y), 2.); vec2 w = fwidth(b), f = fract(b); float fine = 1. - smoothstep(.25, .9, max(w.x, w.y)); wall *= (.9 + .2 * fbm(q * .4 + vSeed)) * mix(1., (.9 + .18 * hash21(floor(b))) * mix(.66, 1., band(f.x, .03, .97, w.x) * band(f.y, .03, .97, w.y)), fine); }
        } else if (style == 40) { wall *= .95 + .08 * fbm(vPlace.xz * .2 + vRise * .1 + vSeed); polish = .5; // glazed or painted, kept clean
        } else if (style == 41) { // polished until the sky shows in it: gold, bronze, chrome, glass figures
          vec3 v = normalize(vPlace - cameraPosition), n = inverseTransformDirection(normalize(vNormal), viewMatrix); if (dot(n, v) > 0.) n = -n; vec3 R = reflect(v, n); float up = R.y; R.y = abs(R.y) + .02;
          float edge = pow(1. - clamp(dot(-v, n), 0., 1.), 3.); vec3 seen = mix(vec3(.16, .15, .14) * (1. - .8 * dusk), skyLight(normalize(R)), smoothstep(-.25, .2, up)); vec3 tint = wall / max(.25, max(wall.r, max(wall.g, wall.b)));
          glow = seen * mix(tint, vec3(1.), edge * .6) * (.5 + .4 * edge); wall *= .5; glassy = .6;
        } else if (gl_FrontFacing || style == 5) wall = facade(wall, style, quiet, flatNormal, reach, glow, glassy);
        else wall *= .7;
        if (aboveArea.w > 0. && (style == 10 || style == 11 || style == 16)) wall = mix(wall, photo(vPlace.xz).rgb * .68, aboveArea.w * mix(.6, 1., smoothstep(50., 220., reach)) * (1. - smoothstep(24., 60., vRise))); // what lies on this roof, as it was seen; tall houses lean in such pictures
        diffuseColor.rgb = wall * clouds(vPlace.xz);`],
      ["roughnessmap_fragment", "$\n roughnessFactor = mix(mix(roughnessFactor, .14, glassy), .66, polish);"],
      ["metalnessmap_fragment", "$\n metalnessFactor = polish * .22;"],
      ["emissivemap_fragment", "$\n totalEmissiveRadiance += glow;"],
      ["lights_fragment_end", LIT_BELOW("max(vRise, 0.)", ".15")],
    ]);
  }, "anywhere-building");
  const depth = patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }), (shader) => {
    Object.assign(shader.uniforms, { clock, rise });
    shader.vertexShader = swap(into(shader.vertexShader, `${GROW} attribute vec3 info;`), [["begin_vertex", `$\n transformed.y -= max(info.x, 0.) * (1. - grown(info.y));`]]);
  }, "anywhere-building-depth");
  return { material, depth };
}

// Paint takes the colour of each car or coat; parts whose red is above 1.5 (glass, tyres, skin) keep their own, stored 2 too high.
const OWN = [["color_vertex", "$\n #ifdef USE_COLOR\n if (color.r > 7.) vColor.rgb = color.rgb - 8.; else if (color.r > 3.5) vColor.rgb = color.rgb - 4.; else if (color.r > 1.5) vColor.rgb = color.rgb - 2.;\n #endif"]];

/** Solid things that stand on the ground in great numbers, such as parked cars. */
export function standingMaterials(clock, rise) {
  const grow = (shader) => {
    Object.assign(shader.uniforms, { clock, rise });
    if (shader.fragmentShader.includes("#include <emissivemap_fragment>")) { // the glass of street lamps carries the code 8 and shines after dark
      shader.vertexShader = into(shader.vertexShader, "varying float vBulb;", "vBulb = step(7., color.r);");
      shader.fragmentShader = swap(into(shader.fragmentShader, `uniform float dusk; varying float vBulb; ${FROM_GROUND}`), [["lights_fragment_end", LIT_BELOW("1.", ".1")], ["emissivemap_fragment", "$\n totalEmissiveRadiance += vBulb * dusk * vec3(9., 6.6, 4.);"]]);
    }
    if (shader.vertexShader.includes("#include <color_vertex>")) shader.vertexShader = swap(shader.vertexShader, OWN);
    shader.vertexShader = swap(into(shader.vertexShader, `${GROW} attribute float delay;`), [["begin_vertex", "$\n transformed *= grown(delay + .35);"]]);
  };
  return { material: patch(new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), grow, "anywhere-solid"), depth: patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), grow, "anywhere-solid-depth") };
}

/** Plants. The upper half of `pictures` holds leaves, the lower half bark and stone. Plants within `hollow` (x, y, z, radius) are left out: the forest draws them itself. Whatever stands nearer than `lucid` metres to the camera steps aside, but keeps its shadow. */
export function leafMaterials({ clock, rise, time, hollow, lucid }, [picture, turns]) {
  const grow = (hides) => (shader) => {
    Object.assign(shader.uniforms, { clock, rise, time, hollow, lucid, turns: { value: turns } });
    shader.vertexShader = swap(into(shader.vertexShader, `${GROW} uniform float time, lucid; uniform vec4 hollow; attribute float delay;`), [["begin_vertex", `$
      vec3 root = instanceMatrix[3].xyz;
      transformed *= grown(delay + .35)${hides ? " * step(hollow.w, distance(root, hollow.xyz)) * smoothstep(lucid * .86, lucid, distance((modelMatrix * vec4(root, 1.)).xyz, cameraPosition))" : ""};
      float bend = max(position.y - 2., 0.) * .012; transformed.xz += bend * vec2(sin(time * 1.3 + root.x * .13 + position.y), cos(time * 1.1 + root.z * .17 + position.x)) + .022 * step(2., position.y) * step(.5, uv.y) * sin(time * 4. + position.xz * 5. + root.zx);`]]);
  };
  const material = patch(new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: picture, side: DoubleSide, alphaToCoverage: true, alphaTest: 0.4 }), (shader) => {
    grow(true)(shader);
    shader.fragmentShader = swap(into(shader.fragmentShader, `uniform sampler2D turns; float isLeaf = 0.; ${FROM_GROUND}`), [
      ["alphatest_fragment", `
        isLeaf = step(.5, vMapUv.y); float texel = max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 1448.;
        float cover = diffuseColor.a * (1. + .3 * max(0., log2(max(texel, 1e-3)))); // keeps far crowns full
        vec3 plate = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); cover *= mix(1., smoothstep(.06, .34, abs(dot(plate, normalize(vViewPosition)))), isLeaf); // a picture seen from its edge gives itself away
        diffuseColor.a = clamp((cover - .42) / max(fwidth(cover), .02) + .5, 0., 1.); if (diffuseColor.a < .04) discard;`],
      ["normal_fragment_begin", `$
        normal = normalize(vNormal);
        vec3 lean = texture2D(turns, vMapUv).xyz * 2. - 1.; float fine = 1. - smoothstep(1.5, 7., texel);
        normal = normalize(normal + lean.x * fine * vec3(.75, 0., 0.) + lean.y * fine * vec3(0., .75, 0.));`],
      ["lights_fragment_end", LIT_BELOW("6.", ".55 * isLeaf") + "\n reflectedLight.indirectDiffuse *= 1. + .5 * isLeaf; reflectedLight.directDiffuse *= mix(1., .74, isLeaf); reflectedLight.directDiffuse += isLeaf * diffuseColor.rgb * vec3(1.05, 1.15, .5) * .6 * (.25 + max(0., dot(-normal, directionalLights[0].direction))) * vColor.g;"], // light through the leaves
    ]).replace("#include <color_fragment>", "#include <color_fragment>\n if (vMapUv.y < .5) diffuseColor.rgb = texture2D(map, vMapUv).rgb * dot(vColor.rgb, vec3(.33)) * vec3(1.9, 1.75, 1.6);"); // wood and stone keep their own colour
  }, "anywhere-leaves");
  return { material, depth: patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: picture, alphaTest: 0.35, side: DoubleSide }), grow(false), "anywhere-leaves-depth") };
}

/** 1 where the colours of the land are those the satellite saw: then nothing is tinted at random. */
export const SEEN = { value: 0 };
/** Land and water. `close` holds the sharp picture around the camera: { image, mask, area (left, top, 1 / size, on) }. */
export function groundMaterial(image, mask, time, close, climate, rise, snowLine, above = NOTHING) {
  return patch(new MeshStandardMaterial({ map: image, roughness: 1 }), (shader) => {
    Object.assign(shader.uniforms, { mask: { value: mask }, time, rise, climate: { value: climate }, snowLine: { value: snowLine }, seen: SEEN, closeImage: close.image, closeMask: close.mask, closeArea: close.area, ...seenFrom(above) });
    shader.vertexShader = swap(into(shader.vertexShader, "varying vec3 vPlace;"), [["project_vertex", "$\n vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;"]]);
    shader.fragmentShader = swap(into(shader.fragmentShader, `${NOISE}${SKY}${CLOUDS}${PHOTO}
      uniform sampler2D mask, closeImage, closeMask; uniform vec4 closeArea; uniform int climate; uniform float snowLine, seen, posing; varying vec3 vPlace; float wet = 0., relief = 0., bumpy = 0.;
      float swell(vec2 p) { return fbm(p * .07 + time * vec2(.1, .04)) * .8 + noise2(p * .33 - time * vec2(.09, .2)) * .26 + noise2(p * 1.1 + time * .4) * .1 + noise2(p * 2.9 - time * .7) * .035; }`), [
      ["map_fragment", `
        vec3 land = texture2D(map, vMapUv).rgb; vec4 what = texture2D(mask, vMapUv);
        vec2 near = (vPlace.xz - closeArea.xy) * closeArea.z;
        if (closeArea.w > 0. && all(greaterThan(near, vec2(0.))) && all(lessThan(near, vec2(1.)))) {
          vec2 edge = min(near, 1. - near); float sharp = smoothstep(0., .04, min(edge.x, edge.y)) * closeArea.w;
          land = mix(land, texture2D(closeImage, near).rgb, sharp); what = mix(what, texture2D(closeMask, near), sharp);
        }
        vec2 p = vPlace.xz; float reach = length(vPlace - cameraPosition), fine = 1. - smoothstep(150., 900., reach), tiny = 1. - smoothstep(30., 180., reach);
        float open = (1. - smoothstep(.05, .35, max(what.r, what.g))) * (1. - smoothstep(.4, .55, what.b)), town = smoothstep(.02, .3, what.b) * open * (1. - seen), wild = open - town, paved = smoothstep(.55, .85, what.b), broad = fbm(p * .012), sea = texture2D(mask, vMapUv, 5.).r;
        if (what.r < .98) { // everything on land; every part only where it shows
        land *= mix(.84 + .32 * fbm(p * .045), (.9 + .2 * fbm(p * .35)) * (1. + (noise2(p * 6.) - .5) * .22 * fine), seen);
        if (paved * fine > .004) { // asphalt: grain, patches, oil
          float patchy = smoothstep(.6, .66, noise2(floor(p / vec2(7., 4.)) * 3.1));
          land *= 1. + paved * ((noise2(p * 9.) - .5) * .3 * fine + (noise2(p * 31.) - .5) * .35 * tiny - .13 * patchy * fine - .2 * smoothstep(.6, .8, fbm(p * .4)) * fine);
        }
        if (what.g > .004) { // grass and leaf litter
          float tuft = noise2(p * 3.1) * .5 + noise2(p * 11.) * .5;
          land = mix(land, land * (.6 + .75 * tuft) * mix(vec3(1.04, 1.04, .8), vec3(.8, .96, .8), smoothstep(.35, .65, fbm(p * .03 + 4.))), what.g * mix(.45, 1., fine));
          relief += what.g * tuft * .05 * fine;
        }
        if (climate == 0) { if (wild > .004) {
          land = mix(land, land * mix(vec3(1.18, 1.07, .84), vec3(.78, .87, .74), smoothstep(.36, .62, broad)), wild * (1. - seen));
          float scrub = noise2(p * .8) * noise2(p * 2.7 + 3.); land *= 1. - wild * fine * .3 * smoothstep(.1, .6, scrub); relief += wild * scrub * .12 * fine;
          vec2 cell = floor(p * 1.1); float bloom = (1. - seen) * step(.975, hash21(cell)) * step(.5, noise2(p * .05 + 9.)) * (1. - smoothstep(60., 220., reach)) * wild;
          land = mix(land, mix(vec3(.55, .5, .12), vec3(.5, .46, .5), step(.5, hash21(cell + 7.))), bloom * smoothstep(.4, .15, length(fract(p * 1.1) - .5)));
        } } else if (climate == 1) {
          float dune = sin(p.x * .021 + p.y * .012 + noise2(p * .006) * 9.), ripple = sin((p.x * .8 + p.y * .5) * 1.4 + noise2(p * .05) * 11.);
          relief += dune * 1.6 + wild * ripple * .035 * fine; land *= 1. + wild * .06 * dune;
          land = mix(land, land * vec3(1.06, .88, .7), wild * (1. - seen) * smoothstep(.42, .66, broad));
        } else { land = mix(land, land * vec3(.82, .9, 1.), wild * smoothstep(.35, .7, broad)); relief += wild * fbm(p * .08) * .9; }
        float level = inverseTransformDirection(normalize(vNormal), viewMatrix).y;
        if (level < .98 || vPlace.y > snowLine - 520.) { // bare rock on steep land: layers, cracks, scree; snow above the snow line where it can lie
          float rough = fbm(p * .011 + vPlace.y * .006), steep = smoothstep(.86, .66, level + (rough - .5) * .22) * (1. - what.r) * (1. - town) * (1. - paved);
          vec2 q = vec2((p.x * .8 + p.y * .6) * .016, vPlace.y * .05 + rough * 2.6), w = vec2((p.x * .6 - p.y * .8) * .045, vPlace.y * .02);
          float layer = fbm(q), crack = abs(noise2(w * 1.7 + layer * 1.5) - .5) * abs(noise2(w * 4.3 + 7.) - .5) * 4., grit = fbm(p * .23 + vPlace.yy * .19);
          vec3 stone = mix(vec3(.115, .1, .088), vec3(.34, .31, .27), layer) * (.62 + .62 * grit) * mix(.55, 1., smoothstep(0., .16, crack));
          stone = mix(stone, stone * vec3(1.2, .92, .74), smoothstep(.5, .7, fbm(p * .004 + 3.)) * .7);
          land = mix(land, stone, steep); relief += steep * (layer * 3.4 + smoothstep(0., .45, crack) * .8 + grit * .9 * fine) * (1. - .75 * smoothstep(500., 2600., reach));
          float cold = smoothstep(-160., 260., vPlace.y - snowLine + (rough - .5) * 620.) * smoothstep(.5, .74, level + (grit - .5) * .3) * (1. - what.r);
          land = mix(land, vec3(.8, .85, .92) * (.93 + .12 * grit), cold); relief *= 1. - cold * .75; relief += cold * rough * 3.;
        }
        if (town > .004) { // open ground in town: concrete of different ages, joints, weeds
          float turn = .5 + floor(noise2(p * .004 + 5.) * 3.) * .35; vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p, slab = floor(q / vec2(17., 11.));
          vec2 seam = abs(fract(q / vec2(17., 11.)) - .5), plate = abs(fract(q / 1.5) - .5); float line = smoothstep(.478, .496, max(seam.x, seam.y)) * (1. - smoothstep(400., 1300., reach)), joint = smoothstep(.47, .5, max(plate.x, plate.y)) * (1. - smoothstep(40., 170., reach)), age = hash21(slab);
          vec3 tone = age < .2 ? vec3(.76, .77, .79) : age < .34 ? vec3(.97, .92, .86) : vec3(.86 + age * .14);
          land *= mix(vec3(1.), tone * (1. - .3 * line - .22 * joint) * (.72 + .55 * fbm(p * .3)), town * .9);
          land = mix(land, vec3(.06, .085, .03) * (.6 + .9 * noise2(p * 2.4)), town * smoothstep(.6, .7, fbm(p * .06 + 21.)) * .75);
        }
        }
        if (aboveArea.w > 0.) { vec4 real = photo(p); land = mix(land, real.rgb * .77, mix(.6, 1., smoothstep(40., 200., reach)) * (1. - smoothstep(.3, .6, what.b)) * (1. - smoothstep(.02, .3, what.r)) * smoothstep(.12, .5, real.w)); } // open ground as it was photographed; where a shadow lay, what is around it
        wet = smoothstep(.4, .6, what.r);
        if (wet > 0.) {
        float shallow = 1. - smoothstep(.55, .98, what.r); vec3 water = mix(vec3(.008, .028, .03), vec3(.05, .085, .065), shallow * .8 + .2 * broad);
        float crest = noise2(p * vec2(.07, .16) + time * vec2(.35, .1)) * noise2(p * vec2(.5, .9) - time * vec2(.5, .2));
        water += .24 * smoothstep(.64, .74, crest) * (1. - smoothstep(300., 1300., reach)) * smoothstep(.75, 1., sea) * smoothstep(.3, .75, noise2(p * 2.1 - time * .4) * .6 + noise2(p * 5.3) * .4); // white caps need open water
        water = mix(water, mix(vec3(dot(land, vec3(.3, .55, .15))), land, .45) * .5, seen * .9); // rivers are brown, lagoons turquoise
        water = mix(water, vec3(.5, .55, .54), smoothstep(.4, .52, what.r) * (1. - smoothstep(.52, .8, what.r)) * .55 * noise2(p * .7 + time * .5) * fine);
        land = mix(land, water, wet);
        }
        diffuseColor.rgb = land * clouds(p);`],
      ["roughnessmap_fragment", "$\n roughnessFactor -= .56 * paved * dusk * (.55 + .45 * noise2(vPlace.xz * .35)); roughnessFactor = mix(roughnessFactor, .11 + .12 * smoothstep(300., 3000., length(vPlace - cameraPosition)), wet);"],
      ["normal_fragment_maps", `$
        vec3 bump = vec3(0.);
        if (wet > .01) {
          vec2 q = vPlace.xz; float e = .5, h = swell(q), calm = smoothstep(.45, 1., what.r) * .8 / (1. + length(vPlace - cameraPosition) / 500.);
          vec3 wave = normalize(vec3((h - swell(q + vec2(e, 0.))) * calm, e, (h - swell(q + vec2(0., e))) * calm));
          normal = normalize(mix(normal, (viewMatrix * vec4(wave, 0.)).xyz, wet));
          vec3 V = normalize(vPlace - cameraPosition), R = reflect(V, wave); R.y = abs(R.y);
          bump = wet * skyLight(R) * (.02 + .98 * pow(1. - max(dot(-V, wave), 0.), 5.));
        } else { // light rakes over tufts and dunes
          vec3 dx = dFdx(vPlace), dy = dFdy(vPlace), up = normalize(cross(dy, dx)); up *= sign(up.y); vec3 r1 = cross(dy, up), r2 = cross(up, dx); float det = dot(dx, r1);
          vec3 slope = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2); slope *= min(1., .8 * abs(det) / max(length(slope), 1e-6)); // no cliffs where a lawn ends
          normal = normalize(normal + (viewMatrix * vec4(normalize(abs(det) * up - slope) - up, 0.)).xyz);
        }`],
      ["emissivemap_fragment", "$\n totalEmissiveRadiance += bump + dusk * rise * diffuseColor.rgb * vec3(.92, .68, .46) * (town * .42 + paved * .3) * (.25 + 1.1 * noise2(vPlace.xz * .045 + 3.)); // street lamps"],
      ["dithering_fragment", "$\n if (posing > .5) gl_FragColor *= 1. - step(.02, what.r) * step(what.r, .1) * step(.9, what.b); // the floors of houses"],
    ]);
  }, "anywhere-ground");
}

/** Cars and people, coloured as `models.js` describes. Paint and glass mirror the sky. */
export const movingMaterial = () => patch(new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), (shader) => {
  shader.vertexShader = swap(into(shader.vertexShader, "uniform float dusk; attribute vec4 state; attribute vec2 limb; varying float vSeen; varying float vShine; varying vec3 vLit;"), [
    ["color_vertex", `$
      float hidden = floor((state.x + 1.) / 4.), act = state.x - hidden * 4.; vSeen = 1. - hidden / 20.;
      vLit = vec3(0.); vShine = limb.x > 0. || color.r > 5.5 ? 0. : 1.;
      if (color.r > 5.5) vColor.rgb = color.r > 6.3 ? mix(vec3(.012, .009, .007), state.yzw * .5 + vec3(.05, .03, .02), .35) : state.yzw;
      else if (color.r > 3.5) { vColor.rgb = color.rgb - 4.; vLit = vColor.rgb * max(act, dusk * .3) * vec3(14., 2., 2.); }
      else if (color.r > 1.5) { vColor.rgb = color.rgb - 2.; if (vColor.r > vColor.b * 1.8) vShine = 0.; if (vColor.r > .72 && vColor.r < .76) vLit = vec3(5.5, 4.9, 3.9) * dusk; }`],
    ["beginnormal_vertex", `$
      // legs and arms swing from hip and shoulder; the knee of the leg behind bends, elbows are always a little bent
      float swing = act * limb.y, knee = limb.x > 1. ? .28 + max(swing, 0.) * .9 : -max(-swing, 0.) * 1.15 - .04 * abs(act), fold = limb.x > 1. ? 1.14 : .5, below = limb.y != 0. ? smoothstep(fold + .03, fold - .03, position.y) : 0.;
      mat2 lower = mat2(cos(knee * below), sin(knee * below), -sin(knee * below), cos(knee * below)), upper = mat2(cos(swing), sin(swing), -sin(swing), cos(swing));
      if (limb.y != 0.) objectNormal.xy = upper * lower * objectNormal.xy;`],
    ["begin_vertex", "$\n if (limb.y != 0.) { vec2 joint = vec2(0., fold); transformed.xy = joint + lower * (transformed.xy - joint); joint = vec2(0., limb.x); transformed.xy = joint + upper * (transformed.xy - joint); }"],
  ]);
  shader.fragmentShader = swap(into(shader.fragmentShader, `${SKY}${FROM_GROUND} varying float vSeen; varying float vShine; varying vec3 vLit;`), [
    ["lights_fragment_end", LIT_BELOW("1.", ".1")],
    ["clipping_planes_fragment", "$\n if (vSeen < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > vSeen) discard;"],
    ["roughnessmap_fragment", "$\n roughnessFactor = mix(.9, .22, vShine);"],
    ["emissivemap_fragment", `$
      vec3 N = inverseTransformDirection(normal, viewMatrix), V = inverseTransformDirection(-normalize(vViewPosition), viewMatrix), R = reflect(V, N);
      totalEmissiveRadiance += vLit + vShine * mix(vec3(.1, .1, .095), skyLight(R), smoothstep(-.05, .2, R.y)) * (.045 + .8 * pow(1. - max(dot(-V, N), 0.), 5.));`],
  ]);
}, "anywhere-moving");

/** Their shadows: the block (half length, half width, height) is swept along the sunlight over the ground. Nothing is added where a building shades the street already. */
export const movingShadows = () => patch(new ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), (shader) => {
  const throwBy = "(-light.xz / max(light.y, .2))";
  shader.vertexShader = swap(into(shader.vertexShader, "uniform vec3 light; attribute vec4 block; varying float vSeen; varying vec2 vAt; varying vec2 vFront; varying vec3 vBlock; varying float vSize;"), [["project_vertex", `
    vSize = length(instanceMatrix[1].xyz); vBlock = block.xyz * vSize; vSeen = block.w; vFront = normalize(instanceMatrix[0].xz);
    vec2 thrown = ${throwBy} * vBlock.z; vAt = thrown * .5 + position.xz * (abs(thrown) * .5 + length(vBlock.xy) + .3);
    vec3 lying = instanceMatrix[3].xyz + vec3(vAt.x, .02 + dot(vAt, vFront) * instanceMatrix[0].y / vSize, vAt.y); vec4 mvPosition = modelViewMatrix * vec4(lying, 1.); mvPosition.xyz *= .992; gl_Position = projectionMatrix * mvPosition;`], ["worldpos_vertex", "vec4 worldPosition = modelMatrix * vec4(lying, 1.);"]]);
  shader.fragmentShader = into(shader.fragmentShader, "uniform vec3 light; uniform float dusk; varying float vSeen; varying vec2 vAt; varying vec2 vFront; varying vec3 vBlock; varying float vSize;").replace("gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );", `
    vec2 across = vec2(-vFront.y, vFront.x), here = vec2(dot(vAt, vFront), dot(vAt, across)), along = vec2(dot(${throwBy}, vFront), dot(${throwBy}, across)) * vBlock.z;
    float dark = 0.; bool person = vBlock.x < .5;
    for (int part = 0; part < 2; part++) { // the lower half of the body, then the cabin (or legs, then trunk and head)
      vec2 size = part == 0 ? vBlock.xy * (person ? .7 : 1.) : person ? vBlock.xy * .95 : vBlock.xy * (vBlock.z > 1.8 ? vec2(.97) : vec2(.52, .8));
      float a = part == 0 ? 0. : person ? .5 : .6, b = part == 0 ? .62 : .97;
      for (int i = 0; i < 9; i++) { // the closest the block comes to this point on its way along the light
        float m = mix(a, b, .4), n = mix(a, b, .6); vec2 u = abs(here - along * m) - size, v = abs(here - along * n) - size;
        if (length(max(u, 0.)) + min(max(u.x, u.y), 0.) < length(max(v, 0.)) + min(max(v.x, v.y), 0.)) b = n; else a = m;
      }
      vec2 q = abs(here - along * a) - size; float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.), blur = .04 + .1 * a * min(vBlock.z, 2.);
      dark = max(dark, 1. - smoothstep(-blur, blur, edge));
    }
    vec2 q = max(abs(here) - vBlock.xy * .9, 0.);
    float under = (1. - smoothstep(0., .45, length(q))) * .5;
    gl_FragColor = vec4(vec3(0.), vSeen * max(dark * (.68 - .3 * dusk) * getShadowMask(), under));
    if (gl_FragColor.a < .01) discard;`);
  if (!shader.fragmentShader.includes("float dark")) throw new Error("three.js changed its shadow shader");
}, "anywhere-moving-shadows");

/** `below`: the light that comes up from the ground, for lighting only; the visible sky keeps the haze there. */
export function skyMaterial(time, below = 0) {
  return new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { time, ...SKYWARD, below: { value: below } },
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `${NOISE}${SKY} uniform float time, below; varying vec3 way;
      void main() {
        vec3 d = normalize(way), color = skyLight(d);
        if (d.y > .015) { // fair weather clouds
          vec2 p = d.xz / (d.y + .12) * 1.5 + time * .004; float body = fbm(p) + .25 * fbm(p * 3.1), cover = smoothstep(.62, .86, body) * smoothstep(.015, .16, d.y), thick = smoothstep(.7, 1.05, body + .1 * (fbm(p + sun.xz * .12) - .5));
          color = mix(color, mix(mix(vec3(1.25, 1.2, 1.12), vec3(.55, .6, .68), thick), mix(vec3(.42, .2, .26), vec3(.09, .1, .19), thick), dusk), cover * (.9 - .25 * dusk));
        }
        color += mix(vec3(1., .9, .7), vec3(1., .45, .16), dusk) * 30. * smoothstep(.99985, .99995, dot(d, sun)) * (1. - below) * smoothstep(-.03, .0, d.y);
        if (night > 0. && below < .5 && d.y > 0.) { vec3 q = d * 210., cell = floor(q); float star = hash21(cell.xy + cell.z * 17.3); color += step(.9965, star) * smoothstep(.5, .12, length(fract(q) - .5)) * night * smoothstep(.02, .25, d.y) * vec3(.8, .88, 1.) * (.5 + 1.6 * fract(star * 7919.)); }
        if (d.y < 0.) color = mix(skyLight(vec3(d.x, 0., d.z)), vec3(.03), clamp(-d.y * 5., 0., 1.) * below); // the ground is not lit by a mere guess, see bounce.js
        color = mix(color, vec3(dot(color, vec3(.3, .55, .15))), below * .65); // eyes and cameras get used to blue shade
        gl_FragColor = vec4(color, 1.);
      }`,
  });
}
export const HORIZON = new Color(0.72, 0.84, 1);

/** Signs and screens. info: what (0 a lit sign from `picture`, 1 a moving screen, 2 a poster), which one, width / height, when it grows. `ads`: sixteen advertisements, four by four. */
export function signMaterial(picture, ads, { clock, rise, time }) {
  return patch(new MeshStandardMaterial({ map: picture, roughness: 0.42, side: DoubleSide }), (shader) => {
    Object.assign(shader.uniforms, { ads, clock, rise, time });
    shader.vertexShader = swap(into(shader.vertexShader, `${GROW} attribute vec4 info; attribute float height; varying vec3 vShow; varying vec3 vPlace;`, "vShow = info.xyz;"), [["begin_vertex", "$\n transformed.y -= max(height, 0.) * (1. - grown(info.w));\n vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;"]]);
    shader.fragmentShader = swap(into(shader.fragmentShader, `${NOISE}${FROM_GROUND} uniform sampler2D ads; uniform float time, dusk; varying vec3 vShow; varying vec3 vPlace; vec3 lit = vec3(0.);
      vec3 poster(float n, vec2 uv, vec2 dx, vec2 dy) { n = mod(n, 16.); return textureGrad(ads, (vec2(mod(n, 4.), floor(n / 4.)) + clamp(uv, .006, .994)) * .25, dx * .25, dy * .25).rgb; }
      vec2 fit(vec2 uv, float shape) { return shape > 1.3333 ? vec2(uv.x, .5 + (uv.y - .5) * 1.3333 / shape) : vec2(.5 + (uv.x - .5) * shape / 1.3333, uv.y); } // cut, not squeezed`), [
      ["map_fragment", `
        vec2 at = vMapUv, dx = dFdx(at), dy = dFdy(at); vec3 show; float what = vShow.x;
        if (what < .5) { show = texture2D(map, at).rgb; lit = show * (.12 + 1.25 * dusk); }
        else if (what < 1.5) { // a screen: one advertisement after the other, slowly moving
          float round = time / 6.5 + vShow.y * .37, n = floor(round), f = fract(round), all = step(4.5, mod(floor(time / 6.5), 6.)); if (all > .5) { round = time / 6.5; n = floor(round); f = fract(round); } // now and then all of them show the same
          float a = all > .5 ? n * 5. : n * 7. + vShow.y * 3., b = a + (all > .5 ? 5. : 7.), turn = smoothstep(.88, .99, f), kind = mod(n + vShow.y, 3.);
          vec2 uv = fit(at, vShow.z), slow = (uv - .5) * (1. - .13 * f) + .5 + vec2(.03, -.02) * (f - .5), next = (uv - .5) * 1. + .5;
          float cut = kind < .5 ? step(at.x, turn) : kind < 1.5 ? step(at.y, turn) : step(fract(at.x * 7. - at.y * .5), turn * 1.02);
          show = mix(poster(a, slow, dx, dy), poster(b, next, dx, dy), cut);
          show *= 1. + .35 * smoothstep(.08, 0., abs(fract(at.x * .5 + at.y * .22 - time * .11) - .5)); // a gleam runs over it
          vec2 cell = at * vec2(vShow.z, 1.) * 150., w = fwidth(cell); vec2 dot = abs(fract(cell) - .5); show *= mix(1., 1.35 * smoothstep(.62, .3, length(dot)), 1. - smoothstep(.3, .8, max(w.x, w.y)));
          lit = show * (.35 + .65 * show) * (.75 + 1.4 * dusk);
        } else { float rows = max(1., floor(.95 / vShow.z)); vec2 piece = vec2(at.x, fract(at.y * rows)); show = poster(vShow.y + floor(at.y * rows) * 5., fit(piece, vShow.z * rows), dx, dy * vec2(1., rows)); /* a tall banner holds several pictures */ lit = show * (.05 + .95 * dusk) * (.8 + .35 * smoothstep(0., .5, at.y)); } // posters are lit from their lower edge
        diffuseColor.rgb = show * (what > .5 && what < 1.5 ? .12 : .8);`],
      ["emissivemap_fragment", "$\n totalEmissiveRadiance += lit;"],
      ["lights_fragment_end", LIT_BELOW("1.", ".1")],
    ]);
  }, "anywhere-sign");
}
