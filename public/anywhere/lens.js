// The camera: gathers the light of a frame, darkens corners the sky cannot reach, adds the haze of the air, throws it out of focus the way a
// tilted lens does, and develops the picture. The plane in focus stands upright through the point the visitor looks at, so a tower there is
// sharp from its door to its roof while the streets before and behind it melt away, as in a photo of a model town.
import { DepthTexture, FloatType, HalfFloatType, LinearFilter, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget } from "./vendor/three.js";
import { DUSK, NIGHT, SUN } from "./materials.js";

const screen = (fragmentShader, uniforms) => new ShaderMaterial({
  uniforms, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `varying vec2 at; ${fragmentShader}`,
});
const VIEW = "uniform mat4 unproject; vec3 viewAt(vec2 uv, float depth) { vec4 p = unproject * vec4(vec3(uv, depth) * 2. - 1., 1.); return p.xyz / p.w; }";
const target = (type, format, filter = LinearFilter) => new WebGLRenderTarget(1, 1, { type, ...(format && { format }), depthBuffer: false, minFilter: filter, magFilter: filter });

export class Lens {
  constructor(renderer, { rich }) {
    this.renderer = renderer;
    this.rich = rich;
    this.film = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1, FloatType), minFilter: LinearFilter, magFilter: LinearFilter });
    this.film.depthTexture.minFilter = this.film.depthTexture.magFilter = NearestFilter;
    this.shade = [target(UnsignedByteType, RedFormat), target(UnsignedByteType, RedFormat)];
    this.glare = Array.from({ length: 5 }, () => target(HalfFloatType));
    const depth = { value: this.film.depthTexture }, unproject = { value: null }, pixel = { value: new Vector2() };
    this.occlude = screen(`${VIEW} uniform sampler2D depth; uniform vec2 pixel; uniform float reach;
      vec3 spot(vec2 uv) { uv = (floor(uv / pixel * 2.) + .5) * pixel * .5; return viewAt(uv, texture2D(depth, uv).r); } // always the middle of a full-size pixel, or flat ground gets stripes
      float near(vec2 uv, vec3 p, vec3 n, float radius, float spin, float weight) {
        float size = radius * reach / -p.z, sum = 0.; if (size < 1.5) return 0.; size = min(size, 140.);
        for (int i = 0; i < 9; i++) {
          float r = (float(i) + .5) / 9., angle = spin + float(i) * 2.4; vec2 q = uv + vec2(cos(angle), sin(angle)) * r * size * pixel;
          vec3 v = spot(q) - p; float far = dot(v, v);
          sum += max(0., dot(n, v) / sqrt(far + 1e-4) - .12) * max(0., 1. - far / (radius * radius));
        }
        return sum / 9. * weight;
      }
      void main() {
        float d = texture2D(depth, at).r; if (d >= 1.) { gl_FragColor = vec4(1.); return; }
        vec3 p = spot(at); vec2 x = vec2(pixel.x, 0.), y = vec2(0., pixel.y);
        vec3 r = spot(at + x) - p, l = p - spot(at - x), u = spot(at + y) - p, b = p - spot(at - y);
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
        vec2 grid = mod(floor(gl_FragCoord.xy), 4.); float spin = fract((grid.x * 5. + grid.y * 11. + 2. * mod(grid.x * grid.y, 4.)) / 16.) * 6.283; // repeats every 4 x 4 pixels, which the blur averages out exactly
        float dark = near(at, p, n, 2.2, spin, 2.) + near(at, p, n, 14., spin + 1., 2.1) + near(at, p, n, 55., spin + 2., 1.2);
        gl_FragColor = vec4(clamp(1. - dark, 0., 1.));
      }`, { depth, unproject, pixel, reach: { value: 1 } });
    this.soften = screen(`uniform sampler2D shade, depth; uniform vec2 pixel; ${VIEW}
      void main() { float z = viewAt(at, texture2D(depth, at).r).z, sum = 0., total = 0.;
        for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 q = at + vec2(float(i), float(j)) * pixel; float w = 1. / (1. + abs(viewAt(q, texture2D(depth, q).r).z - z) * 40. / -z); sum += texture2D(shade, q).r * w; total += w; }
        gl_FragColor = vec4(sum / total); }`, { shade: { value: this.shade[0].texture }, depth, unproject, pixel });
    this.down = screen(`uniform sampler2D light; uniform vec2 pixel; uniform float first;
      void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 s = clamp(texture2D(light, at + (vec2(float(i % 2), float(i / 2)) - .5) * pixel * 2.).rgb, 0., 24.); c += first > 0. ? s * max(0., max(s.r, max(s.g, s.b)) - 1.15) / (1. + max(s.r, max(s.g, s.b))) : s; } gl_FragColor = vec4(c / 4., 1.); }`, { light: { value: null }, pixel: { value: new Vector2() }, first: { value: 1 } });
    this.print = target(HalfFloatType); // the lit picture; alpha says how far out of focus: -1 near to 1 far
    this.compose = screen(`${VIEW} uniform sampler2D light, depth, shade; uniform mat4 toWorld; uniform vec3 sun, spot, facing; uniform float air, rich, edge, dusk, night;
      void main() {
        vec3 c = texture2D(light, at).rgb; float d = texture2D(depth, at).r; vec3 p = viewAt(at, d);
        if (d < 1.) {
          float far = length(p); vec3 way = normalize(mat3(toWorld) * p);
          if (rich > 0.) { float ao = mix(1., texture2D(shade, at).r, 1. - smoothstep(1500., 4500., far)); float bright = clamp(dot(c, vec3(.33)) * .55, 0., 1.); c *= mix(vec3(ao) * mix(vec3(1.), vec3(.93, .97, 1.05), 1. - ao), vec3(1.), bright * .6); }
          vec3 lost = exp(-far * air * vec3(.75, 1., 1.4)); float glow = max(dot(way, sun), 0.);
          c = c * lost + mix(mix(vec3(.66, .74, .84), vec3(.92, .62, .4), .75 * (1. - smoothstep(.02, .36, sun.y))) + vec3(.5, .38, .2) * pow(glow, 5.), (vec3(.17, .17, .29) + vec3(.4, .16, .12) * pow(glow, 3.)) * (1. - .75 * night), dusk) * (1. - lost);
        }
        float off = dot(p - spot, facing) / max(-p.z, .01) / edge, soft = clamp((abs(off) - .36) / 1.05, 0., 1.); // edge: what this is at the rim of the picture
        gl_FragColor = vec4(clamp(c, 0., 60.), sign(off) * soft * (.45 + .55 * soft) * (off < 0. ? .65 : 1.));
      }`, { light: { value: this.film.texture }, depth, unproject, shade: { value: this.shade[1].texture }, toWorld: { value: null }, sun: { value: SUN }, spot: { value: new Vector3() }, facing: { value: new Vector3() }, air: { value: 0 }, rich: { value: rich ? 1 : 0 }, edge: { value: 1 }, dusk: DUSK, night: NIGHT });
    this.blurs = [target(HalfFloatType), target(HalfFloatType), target(HalfFloatType)];
    this.half = screen(`uniform sampler2D light; uniform vec2 pixel;
      void main() { // four pixels into one; very bright ones count less, or they would flicker
        vec4 sum = vec4(0.); float total = 0., off = 0.;
        for (int i = 0; i < 4; i++) { vec4 s = texture2D(light, at + (vec2(float(i % 2), float(i / 2)) - .5) * pixel); float w = 1. / (1. + max(s.r, max(s.g, s.b)) * .25); sum += vec4(s.rgb * w, 0.); total += w; if (i == 0 || s.a < off) off = s.a; }
        gl_FragColor = vec4(sum.rgb / total, off);
      }`, { light: { value: this.print.texture }, pixel: { value: new Vector2() } });
    this.gather = screen(`uniform sampler2D light; uniform vec2 pixel; uniform float reach;
      void main() { // every spot of light spreads into a disc; far discs may not spill over what is sharp in front of them
        vec4 mine = texture2D(light, at); float own = abs(mine.a) * reach, total = 1., front = 0., r = STEP; vec3 sum = mine.rgb;
        for (int i = 0; i < COUNT; i++) {
          float angle = float(i) * 2.39996323; vec4 s = texture2D(light, at + vec2(cos(angle), sin(angle)) * r * pixel); float size = abs(s.a) * reach;
          if (s.a > mine.a) size = min(size, own * 2.);
          float m = smoothstep(r - .7, r + .7, size), bright = 1. + min(dot(s.rgb, vec3(.33)), 8.) * .5; sum += mix(sum / total, s.rgb, m) * bright; total += bright;
          front += m * step(s.a, -.02);
          r += STEP / r * reach / 11.;
        }
        gl_FragColor = vec4(sum / total, max(smoothstep(.35, 1.1, own), min(1., front / float(COUNT) * 3.)));
      }`, { light: { value: this.blurs[0].texture }, pixel: { value: new Vector2() }, reach: { value: 10 } });
    Object.assign(this.gather, { defines: { COUNT: rich ? 60 : 36, STEP: rich ? "1.0" : "1.68" } });
    this.settle = screen(`uniform sampler2D light; uniform vec2 pixel;
      void main() { vec4 c = vec4(0.); for (int i = 0; i < 4; i++) c += texture2D(light, at + (vec2(float(i % 2), float(i / 2)) - .5) * pixel * 1.2); gl_FragColor = c / 4.; }`, { light: { value: this.blurs[1].texture }, pixel: { value: new Vector2() } });
    // What an eye does in the shade: a picture that is dark as a whole is exposed longer, by day. One dot holds the exposure and follows slowly.
    this.meters = [target(HalfFloatType, null, NearestFilter), target(HalfFloatType, null, NearestFilter)];
    this.meter = screen(`uniform sampler2D light, before; uniform float pace, dusk, toy;
      void main() { float sum = 0.;
        for (int i = 0; i < 12; i++) for (int j = 0; j < 8; j++) sum += log2(.004 + dot(min(texture2D(light, (vec2(float(i), float(j)) + .5) / vec2(12., 8.)).rgb, 4.), vec3(.3, .55, .15)));
        float wish = mix(clamp(pow(.105 / exp2(sum / 96.), .75), 1., 2.2), 1., max(dusk, 1. - toy));
        gl_FragColor = vec4(mix(texture2D(before, vec2(.5)).r, wish, pace), exp2(sum / 96.), 0., 1.); }`, { light: { value: this.print.texture }, before: { value: null }, pace: { value: 1 }, toy: { value: 1 }, dusk: DUSK });
    this.develop = screen(`uniform sampler2D eye, light, soft, g0, g1, g2, g3, g4; uniform float rich, time, exposure, toy;
      vec3 agx(vec3 c) {
        c = mat3(.842479, .0423282, .0423757, .0784336, .8784686, .0784336, .0792237, .0791661, .879143) * c;
        c = (clamp(log2(max(c, 1e-6)), -12.47393, 4.026069) + 12.47393) / 16.5; vec3 x2 = c * c, x4 = x2 * x2;
        c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
        float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(1.16)); l = pow(max(l, 0.), 1.16); c = l + (1.13 + .06 * toy) * (c - l);
        return clamp(mat3(1.196879, -.0528969, -.0529716, -.0980209, 1.151903, -.0980435, -.0990297, -.0989612, 1.1510737) * c, 0., 1.);
      }
      void main() {
        vec3 c = texture2D(light, at).rgb;
        if (toy > 0.) { vec4 s = texture2D(soft, at); c = mix(c, s.rgb, s.a * min(1., toy * 3.)); }
        if (rich > 0.) c += (texture2D(g0, at).rgb + texture2D(g1, at).rgb + texture2D(g2, at).rgb * 1.2 + texture2D(g3, at).rgb * 1.3 + texture2D(g4, at).rgb * 1.4) * .055;
        c *= texture2D(eye, vec2(.5)).r * exposure * (1. + .1 * toy) * mix(vec3(1.), vec3(1.012, 1., .985), toy);
        vec2 off = at - .5; c *= 1. - dot(off, off) * .2;
        c = agx(c);
        c = mix(c, c * c * (3. - 2. * c), .62 + .1 * toy);
        c += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018;
        gl_FragColor = vec4(c, 1.);
      }`, { eye: { value: null }, light: { value: this.print.texture }, soft: { value: this.blurs[2].texture }, rich: { value: rich ? 1 : 0 }, time: { value: 0 }, exposure: { value: 1.55 }, toy: { value: 0 }, ...Object.fromEntries(this.glare.map(({ texture }, i) => [`g${i}`, { value: texture }])) });
    this.plate = new Mesh(new PlaneGeometry(2, 2), this.develop);
    this.plate.frustumCulled = false;
    this.stage = new Scene().add(this.plate);
    this.eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.size = new Vector2();
  }

  resize() {
    const { x, y } = this.renderer.getDrawingBufferSize(this.size);
    this.film.setSize(x, y);
    for (const half of this.shade) half.setSize(Math.ceil(x / 2), Math.ceil(y / 2));
    this.print.setSize(x, y);
    for (const half of this.blurs) half.setSize(Math.ceil(x / 2), Math.ceil(y / 2));
    this.glare.forEach((level, i) => level.setSize(Math.max(1, x >> (i + 1)), Math.max(1, y >> (i + 1))));
  }

  pass(material, into) { this.plate.material = material; this.renderer.setRenderTarget(into); this.renderer.render(this.stage, this.eye); }

  /** `air`: how thick the haze is; `focus`: the point in focus; `toy`: how much it looks like a model. Haze and model look are 0 on the way up to the map. */
  shoot(scene, camera, { air, time, focus, toy }) {
    const { renderer, size, occlude, soften, down, compose, half, gather, settle, develop } = this;
    renderer.setRenderTarget(this.film);
    renderer.render(scene, camera);
    occlude.uniforms.unproject.value = camera.projectionMatrixInverse;
    if (this.rich) {
      occlude.uniforms.pixel.value.set(2 / size.x, 2 / size.y);
      occlude.uniforms.reach.value = (size.y / 4) * camera.projectionMatrix.elements[5];
      this.pass(occlude, this.shade[0]);
      this.pass(soften, this.shade[1]);
      this.glare.forEach((level, i) => {
        const from = i ? this.glare[i - 1] : this.film;
        down.uniforms.light.value = from.texture;
        down.uniforms.pixel.value.set(1 / from.width, 1 / from.height);
        down.uniforms.first.value = i ? 0 : 1;
        this.pass(down, level);
      });
    }
    const { spot, facing, edge } = compose.uniforms, back = new Vector3().subVectors(camera.position, focus);
    compose.uniforms.toWorld.value = camera.matrixWorld;
    compose.uniforms.air.value = air;
    edge.value = Math.min(1, Math.tan((camera.fov * Math.PI) / 360) / Math.max(0.05, back.y / back.length())); // from above, the same blur needs less depth
    spot.value.copy(focus).applyMatrix4(camera.matrixWorldInverse);
    facing.value.set(-back.x, 0, -back.z).normalize().transformDirection(camera.matrixWorldInverse);
    this.pass(compose, this.print);
    const [before, after] = this.meters, passed = time - (this.seenAt ?? -9);
    this.seenAt = time;
    this.meter.uniforms.before.value = before.texture;
    this.meter.uniforms.pace.value = passed < 0 || passed > 1 ? 1 : 1 - Math.exp(-passed * 1.6);
    this.meter.uniforms.toy.value = toy;
    this.pass(this.meter, after);
    this.meters.reverse();
    develop.uniforms.eye.value = after.texture;
    if (toy > 0) {
      half.uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      gather.uniforms.pixel.value.set(2 / size.x, 2 / size.y);
      gather.uniforms.reach.value = Math.max(1.5, size.y * 0.0029 * toy);
      settle.uniforms.pixel.value.set(2 / size.x, 2 / size.y);
      this.pass(half, this.blurs[0]);
      this.pass(gather, this.blurs[1]);
      this.pass(settle, this.blurs[2]);
    }
    develop.uniforms.toy.value = toy;
    develop.uniforms.exposure.value = this.exposure ?? 1.55;
    develop.uniforms.time.value = time;
    this.pass(develop, null);
  }
}
