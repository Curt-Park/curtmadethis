// Films Anywhere, exactly as the project draws it: one unbroken fall from space to the Eiffel Tower, then four more cities.
// Needs `npm run dev` running, ffmpeg, and `npm i --no-save puppeteer-core`. Makes public/covers/anywhere/film.mp4 and still.webp, public/anywhere/og.png,
// and, where SHARE says, a larger film to post. DRAFT=1 is small and quick.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const DRAFT = !!process.env.DRAFT, RATE = DRAFT ? 12 : 60, VIEW = { width: 1600, height: 1200, deviceScaleFactor: DRAFT ? 0.5 : 1.5 }, FADE = 0.45; // seconds of one city melting into the next
const ROOT = process.env.ROOT ?? ".", OUT = `${ROOT}/public/covers/anywhere`, HOME = process.env.DEV_URL ?? "http://localhost:8787", folder = process.env.FRAMES ?? mkdtempSync(join(tmpdir(), "anywhere-"));
// distance and turn: from, to; x and z: metres from the point on the map. The first one is where the fall ends.
const CITIES = [
  { name: "Paris", lat: 48.8584, lon: 2.2945, hour: 16.2, distance: [1230, 1040], tilt: 1.2, turn: [0.42, 0.66], x: 130, z: -240, seconds: 2.8, fall: 6.4 },
  { name: "Rome", lat: 41.8902, lon: 12.4922, hour: 17, distance: [440, 370], tilt: 1.02, turn: [0.28, 0.58], x: 0, z: 0, seconds: 2.9 },
  { name: "Sydney", lat: -33.8568, lon: 151.2153, hour: 15.5, distance: [450, 370], tilt: 1.14, turn: [0.58, 0.28], x: 0, z: 0, seconds: 2.9 },
  { name: "New York", lat: 40.758, lon: -73.9855, hour: 20.2, distance: [215, 178], tilt: 1.26, turn: [0.48, 0.52], x: 30, z: -40, seconds: 2.9 },
  { name: "Seoul", lat: 37.5797, lon: 126.977, hour: 16.6, distance: [350, 285], tilt: 1.06, turn: [-0.16, 0.14], x: 0, z: 0, seconds: 3.1 },
].slice(0, Number(process.env.CITIES ?? 9));

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--use-angle=metal", "--enable-gpu"], protocolTimeout: 600_000 });
for (const path of [OUT, folder]) mkdirSync(path, { recursive: true });

for (const [index, city] of CITIES.entries()) {
  const page = await browser.newPage();
  await page.setViewport(VIEW);
  page.on("pageerror", (error) => console.error(city.name, error.message));
  await page.goto(`${HOME}/anywhere/#${city.lat},${city.lon}`);
  await page.addStyleTag({ content: ".bar, #clock, #camera, footer, #message, #building, #pin, #title { display: none !important; } #name { position: fixed; z-index: 9; left: 56px; bottom: 44px; color: #fff; font: 700 88px/1 'Helvetica Neue', Helvetica, Arial, sans-serif; letter-spacing: -.03em; text-shadow: 0 1px 18px #0009, 0 0 3px #0006; }" });
  await page.waitForFunction(() => document.body.dataset.view === "place", { timeout: 90_000 });
  await page.evaluate((hour) => place.setHour(hour), city.hour);
  await wait(4000);
  await page.evaluate(async ({ name, distance, tilt, turn, x, z }) => {
    const { mapDistance } = await import("/anywhere/place.js");
    place.renderer.setAnimationLoop(null); place.adapt = () => {}; place.greeting = null; place.controls.enabled = false; place.ratio = devicePixelRatio; place.resize();
    place.tilt = () => { place.distance = place.camera.position.distanceTo(place.controls.target); }; // the camera is ours now
    const { roofAt } = place; place.roofAt = (px, pz) => { const { position } = place.camera; if (place.heightAt(px, pz) + roofAt.call(place, px, pz) > position.y) window.inside = true; return -1e6; }; // it does not dodge roofs, so its path must be clear
    place.forget = () => {}; // and whatever has been loaded stays
    for (const { id, type } of globeMap.getStyle().layers) if (type === "symbol") globeMap.setLayoutProperty(id, "visibility", "none");
    const title = Object.assign(document.createElement("div"), { id: "name", textContent: name }); document.body.append(title);
    const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, drawn = (ms) => new Promise((resolve) => { const done = () => { clearTimeout(timer); resolve(); }, timer = setTimeout(done, ms); globeMap.once("idle", done); globeMap.triggerRepaint(); });
    window.now = performance.now() + 100;
    const town = (far, lean, side, px, pz) => { place.look(far, lean, side, px, pz); place.shown = 1; place.frame((window.now += 1000 / window.rate)); };
    /** t: 0 to 1 through the shot. */
    window.shot = (t) => { title.style.opacity = 1; town(distance[0] + (distance[1] - distance[0]) * t, tilt, turn[0] + (turn[1] - turn[0]) * t, x, z); };
    const [lon, lat] = (() => { place.look(1000, 0.1, 0, 0, 0); return place.mapView.center; })(), TOP = mapDistance({ lat: 0, zoom: Math.log2((Math.min(innerWidth * 1.15, innerHeight) * 0.8 * Math.PI) / 512) }) * 0.78;
    // How high it is, as a logarithm: it lingers over the Earth, hurries through the plain map in between, and brakes above the town.
    const KEYS = [[0, Math.log(TOP)], [0.16, Math.log(TOP * 0.76)], [0.56, Math.log(7600)], [0.74, Math.log(3300)], [1, Math.log(distance[0])]], steep = KEYS.slice(1).map(([t, h], i) => (h - KEYS[i][1]) / (t - KEYS[i][0])), lean0 = KEYS.map((_, i) => (i === 0 ? steep[0] * 0.5 : i === KEYS.length - 1 ? 0 : 2 / (1 / steep[i - 1] + 1 / steep[i])));
    const height = (t) => { const i = Math.min(KEYS.length - 2, Math.max(0, KEYS.findIndex(([at]) => at > t) - 1)), n = t >= 1 ? KEYS.length - 2 : i, [a, from] = KEYS[n], [b, to] = KEYS[n + 1], w = b - a, k = (t - a) / w; return from * (1 + 2 * k) * (1 - k) ** 2 + to * k * k * (3 - 2 * k) + w * lean0[n] * k * (1 - k) ** 2 + w * lean0[n + 1] * k * k * (k - 1); };
    /** The fall: t from 0 (the whole Earth) to 1 (where the shot begins). Below six kilometres the town is drawn over the map, from the same place. */
    window.fall = async (t, patience) => {
      const far = Math.exp(height(t)), low = 1 - smooth(Math.log(distance[0] * 1.0), Math.log(8500), Math.log(far)), side = turn[0] * (1 - smooth(Math.log(distance[0]), Math.log(60000), Math.log(far))), lean = Math.max(0.02, tilt * low), px = x * low, pz = z * low; title.style.opacity = 1 - smooth(1700, 3600, far);
      const canvas = place.renderer.domElement;
      if (far < 6150) { town(far, lean, side, px, pz); if (place.opacity >= 1) return; }
      else { canvas.style.opacity = 0; const away = smooth(Math.log(4e5), Math.log(TOP), Math.log(far)), at = lat * (1 - away * 0.4); globeMap.jumpTo({ center: [lon - 16 * away, at], zoom: Math.log2(mapDistance({ lat: at, zoom: 0 }) / far), pitch: (lean * 180) / Math.PI, bearing: (side * 180) / Math.PI }); }
      await drawn(patience);
    };
  }, city);
  await page.evaluate((rate) => { window.rate = rate; }, RATE);
  for (let i = 0; i < 260; i += 1) { await page.evaluate(() => shot(0)); await wait(DRAFT ? 25 : 40); } // every house grows, and the sharper pictures come
  let count = 0;
  const keep = async () => { await page.screenshot({ path: join(folder, `${index}-${String(count).padStart(4, "0")}.jpg`), type: "jpeg", quality: 97 }); count += 1; };
  if (city.fall) {
    for (let i = 0; i <= 60; i += 1) { // once to fetch everything on the way, until no piece of the town is missing or still growing
      await page.evaluate((t) => fall(t, 2500), i / 60);
      for (let more = 0; more < 200 && (await page.evaluate(() => place.distance < 6150 && place.busy)); more += 1) { await page.evaluate((t) => fall(t, 50), i / 60); await wait(40); }
    }
    const frames = Math.round(city.fall * RATE); for (let i = 0; i < frames; i += 1) { await page.evaluate((t) => fall(t, 1500), i / frames); await keep(); }
  }
  const frames = Math.round((city.seconds + (index < CITIES.length - 1 ? FADE : 0)) * RATE), gentle = city.fall ? (t) => t ** 1.6 : (t) => t;
  for (let i = 0; i < frames; i += 1) { await page.evaluate((t) => shot(t), gentle(i / (frames - 1))); await keep(); }
  if (!index) { // the still picture, and the one that is shown when the link is shared
    const draw = (type, quality) => page.screenshot({ type, ...(quality && { quality }) }); await page.setViewport({ ...VIEW, deviceScaleFactor: 1 }); await page.evaluate(() => { place.ratio = 1; place.resize(); for (let i = 0; i < 8; i += 1) shot(0.5); }); writeFileSync(`${OUT}/still.webp`, await draw("webp", 82));
    await page.setViewport({ width: 1200, height: 630 }); await page.evaluate(() => { document.querySelector("#name").textContent = "Anywhere"; place.ratio = 1; place.resize(); for (let i = 0; i < 30; i += 1) shot(1); }); await page.screenshot({ path: `${ROOT}/public/anywhere/og.png` });
  }
  if (await page.evaluate(() => window.inside)) console.warn(city.name, "flies through a house"); console.log(city.name, count, "frames"); await page.close();
}
await browser.close();

/** All shots in a row, each melting into the next. */
function film(file, size, rate, quality, more = []) {
  const inputs = CITIES.flatMap((_, i) => ["-framerate", String(RATE), "-i", join(folder, `${i}-%04d.jpg`)]); let last = "0:v", until = 0, graph = "";
  CITIES.slice(1).forEach((_, i) => { until += (CITIES[i].fall ?? 0) + CITIES[i].seconds; graph += `[${last}][${i + 1}:v]xfade=transition=fade:duration=${FADE}:offset=${until.toFixed(3)}[v${i + 1}];`; last = `v${i + 1}`; });
  graph += `[${last}]fps=${rate},scale=${size}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[out]`;
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex", graph, "-map", "[out]", "-c:v", "libx264", "-preset", "veryslow", "-crf", String(quality), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-an", ...more, file], { stdio: "inherit" });
}
film(`${OUT}/film.mp4`, DRAFT ? "800:600" : "1200:900", 30, 30);
if (process.env.SHARE) film(process.env.SHARE, DRAFT ? "800:600" : "1440:1080", RATE, 15, ["-maxrate", "24M", "-bufsize", "48M"]);
