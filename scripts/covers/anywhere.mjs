// Films Anywhere for its cover on the home page: down from the globe to Paris, then four more cities, exactly as the project draws them.
// Needs `npm run dev` running, ffmpeg, and `npm i --no-save puppeteer-core`. Makes public/covers/anywhere/film.mp4 and still.webp, and public/anywhere/og.png.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const RATE = 30, SIZE = { width: 1600, height: 1200 }, OUT = "public/covers/anywhere";
// distance and turn: from, to; x and z: metres from the point on the map
const CITIES = [
  { name: "Paris", lat: 48.8584, lon: 2.2945, hour: 16.2, distance: [1300, 1130], tilt: 1.2, turn: [0.42, 0.58], x: 130, z: -240, seconds: 3.2 },
  { name: "Rome", lat: 41.8902, lon: 12.4922, hour: 17, distance: [430, 390], tilt: 1.0, turn: [0.35, 0.55], x: 0, z: 0, seconds: 2.4 },
  { name: "Sydney", lat: -33.8568, lon: 151.2153, hour: 15.5, distance: [430, 390], tilt: 1.12, turn: [0.5, 0.3], x: 0, z: 0, seconds: 2.4 },
  { name: "New York", lat: 40.758, lon: -73.9855, hour: 20.2, distance: [222, 192], tilt: 1.26, turn: [0.46, 0.54], x: 20, z: -40, seconds: 2.4 },
  { name: "Seoul", lat: 37.5797, lon: 126.977, hour: 16.6, distance: [330, 295], tilt: 1.04, turn: [-0.1, 0.1], x: 0, z: 0, seconds: 2.4 },
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--use-angle=metal", "--enable-gpu"], protocolTimeout: 600_000 });
const folder = process.env.FRAMES ?? mkdtempSync(join(tmpdir(), "anywhere-")), HOME = process.env.DEV_URL ?? "http://localhost:8787";
let count = 0;
const open = async (hash) => {
  const page = await browser.newPage();
  await page.setViewport(SIZE);
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(`${HOME}/anywhere/${hash}`);
  await page.addStyleTag({ content: ".bar, #clock, #camera, footer, #message, #building, #pin { display: none !important; } #title { left: 56px !important; bottom: 48px !important; font-size: 92px !important; transition: none !important; }" });
  return page;
};
const keep = async (page) => { await page.screenshot({ path: join(folder, `${String(count).padStart(4, "0")}.jpg`), type: "jpeg", quality: 96 }); count += 1; };

const globe = await open("");
await globe.evaluate(async () => { // a globe of our own, which nobody else moves
  const { makeGlobe } = await import("/anywhere/globe.js"), box = document.createElement("div");
  box.style.cssText = "position: fixed; inset: 0; z-index: 50"; document.body.append(box); window.film = makeGlobe(box); film.rest();
});
await wait(4000);
const DOWN = Math.round(RATE * 2.2);
for (const isKept of [false, true]) for (let i = 0; i < DOWN; i += 1) { // the first time only to fetch the map
  await globe.evaluate(async (t) => {
    const fall = t * t * (1.6 - 0.6 * t), aside = 1 - (1 - t) ** 2;
    film.jumpTo({ center: [-28 + 30.3 * aside, 30 + 18.86 * aside], zoom: 2.35 + 5.4 * fall });
    await new Promise((resolve) => { film.once("idle", resolve); setTimeout(resolve, 900); });
  }, i / (DOWN - 1));
  if (isKept) await keep(globe);
}
await globe.close();

mkdirSync(OUT, { recursive: true });
for (const city of CITIES) {
  const page = await open(`#${city.lat},${city.lon}`);
  await page.waitForFunction(() => document.body.dataset.view === "place", { timeout: 90_000 });
  await page.evaluate((hour) => place.setHour(hour), city.hour);
  await wait(14_000); // every house has grown, and the sharper pictures have come
  await page.evaluate(({ name }) => {
    place.renderer.setAnimationLoop(null); place.adapt = () => {}; place.greeting = null; place.controls.enabled = false;
    document.querySelector("#title").textContent = name; window.now = performance.now() + 100;
    window.shot = (distance, tilt, turn, x, z) => { place.look(distance, tilt, turn, x, z); place.frame((window.now += 1000 / 30)); };
  }, city);
  const frames = Math.round(city.seconds * RATE);
  for (let i = -20; i < frames; i += 1) {
    const t = Math.max(0, i) / (frames - 1), [d0, d1] = city.distance, [a, b] = city.turn;
    await page.evaluate((...view) => shot(...view), d0 + (d1 - d0) * t, city.tilt, a + (b - a) * t, city.x, city.z);
    if (i >= 0) await keep(page);
  }
  if (city === CITIES[0]) { // its last picture is the still one
    const picture = readFileSync(join(folder, `${String(count - 1).padStart(4, "0")}.jpg`), "base64");
    const still = await page.evaluate(async (data) => { const image = new Image(); image.src = `data:image/jpeg;base64,${data}`; await image.decode(); const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }); canvas.getContext("2d").drawImage(image, 0, 0); return canvas.toDataURL("image/webp", 0.84); }, picture);
    writeFileSync(`${OUT}/still.webp`, Buffer.from(still.split(",")[1], "base64"));
    await page.setViewport({ width: 1200, height: 630 }); // and the picture that is shown when the link is shared
    await page.evaluate(() => { document.querySelector("#title").textContent = "Anywhere"; dispatchEvent(new Event("resize")); });
    await wait(300);
    await page.evaluate(({ tilt, turn, z }) => { for (let i = 0; i < 30; i += 1) shot(980, tilt, turn[1], 130, z); }, city);
    await page.screenshot({ path: "public/anywhere/og.png" });
  }
  await page.close();
}
await browser.close();
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(RATE), "-i", join(folder, "%04d.jpg"), "-vf", "scale=1200:900:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "veryslow", "-crf", "30", "-movflags", "+faststart", "-an", `${OUT}/film.mp4`], { stdio: "inherit" });
console.log(count, "frames", folder);
