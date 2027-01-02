// Shows a model where it will stand: in the real Anywhere page, among its real neighbours, and photographs it.
import puppeteer from "puppeteer-core";
import { pack } from "./pack.js";

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
export async function openStage(site, { url = "http://localhost:8787/anywhere/", width = 800, height = 600, own = null } = {}) {
  const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new", args: ["--use-angle=metal", "--enable-gpu"] });
  const page = await browser.newPage(), troubles = [];
  await page.setViewport({ width, height });
  page.on("pageerror", (error) => troubles.push(error.message));
  const { lat, lon } = site; await page.goto(`${url}?bare#${lat},${lon}`);
  await page.evaluate(async () => { const { Place } = await import("/anywhere/place.js"), { frame } = Place.prototype; Place.prototype.frame = function (...args) { window.PL = this; return frame.apply(this, args); }; });
  await page.waitForFunction(() => document.body.dataset.view === "place" && window.PL, { timeout: 90000 });
  await wait(5000);
  await page.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }" });
  const field = await page.evaluate(() => { // from now on the camera stands where it is put: no gliding over roofs, no look down to the street, no toy blur
    const { follow } = PL, { shoot } = PL.lens; PL.greeting = null; PL.tilt = () => {};
    PL.follow = function () { follow.call(this); if (!window.POSE) return; const { eye, at } = POSE; this.controls.target.set(...at); this.camera.position.set(...eye); this.camera.lookAt(...at); this.distance = Math.hypot(...eye.map((value, i) => value - at[i])); this.camera.near = Math.max(0.5, this.distance * 0.01); this.camera.updateProjectionMatrix(); };
    PL.lens.shoot = function (scene, camera, options) { return shoot.call(this, scene, camera, { ...options, toy: 0 }); };
    return PL.camera.fov;
  });
  /** How far away a thing of this size fills the picture. */
  const fit = (size) => (size / 2 / Math.sin((field * Math.PI) / 360)) * 0.86;

  /** Heights around the middle of the site, which itself counts as 0. */
  const groundTable = await page.evaluate(() => { const size = 81, step = 8, zero = PL.heightAt(0, 0), heights = []; for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) heights.push(Math.round((PL.heightAt((i - (size - 1) / 2) * step, (j - (size - 1) / 2) * step) - zero) * 100) / 100); return { size, step, heights }; });

  await page.evaluate(async (site) => { const { Made, unpack } = await import("/anywhere/made.js"); window.MADE = new Made(PL); window.SITE = site; window.unpackMade = unpack; MADE.clear(site, { slow: false }); PL.addEventListener("built", ({ detail }) => MADE.clear(site, { slow: false, only: detail })); }, { lat: site.lat, lon: site.lon, rings: site.rings, mode: site.mode ?? "replace", reach: site.reach });
  /** Puts the model in place of the one before. */
  async function show(mesh) { await page.evaluate((parts, photo) => { MADE.raise("model", SITE, unpackMade(parts), Infinity, photo); }, pack(mesh), own && `data:image/jpeg;base64,${own.data.toString("base64")}`); await wait(500); }

  /** A photograph. `from`: the side the camera stands on, in degrees clockwise from north; `up`: how high it looks down from, in degrees; `at`: what it looks at. */
  async function shoot({ from = 180, up = 20, away = 150, at = [0, 10, 0], quality = 82 } = {}) {
    await page.evaluate(({ from, up, away, at }) => {
      const side = (from * Math.PI) / 180, tilt = (Math.min(up, 89) * Math.PI) / 180, zero = PL.heightAt(0, 0), to = [at[0], zero + at[1], at[2]];
      const eye = [to[0] + Math.sin(side) * Math.cos(tilt) * away, to[1] + Math.sin(tilt) * away, to[2] - Math.cos(side) * Math.cos(tilt) * away];
      const free = PL.heightAt(eye[0], eye[2]) + PL.roofAt(eye[0], eye[2]) + 1.7; if (eye[1] < free) eye[1] = free;
      window.POSE = { eye, at: to };
    }, { from, up, away, at });
    await wait(500);
    return Buffer.from(await page.screenshot({ type: "jpeg", quality }));
  }
  /** Where to stand so that the neighbours hide little: near `from` and `up`, or at any side if `free`. Degrees, as in `shoot`. */
  const outlook = ({ from, up, away }, tall = 0, free = false) => page.evaluate(({ from, up, away, tall, free }) => {
    const turn = Math.PI + (from * Math.PI) / 180, first = ((90 - up) * Math.PI) / 180, { tilt, to } = MADE.outlook(SITE, tall, away, turn, [first, first - 0.16, first - 0.34, first - 0.54, first - 0.76].map((one) => Math.max(0.12, one)), free ? undefined : [0, -0.25, 0.25]);
    return { from: ((((to - Math.PI) * 180) / Math.PI) % 360 + 360) % 360, up: 90 - (tilt * 180) / Math.PI };
  }, { from, up, away, tall, free });
  await page.bringToFront();
  return { page, groundTable, fit, show, shoot, outlook, troubles, close: () => browser.close() };
}
