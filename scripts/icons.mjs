// Draws the icons that are pictures: the .ico and home-screen icon from favicon.svg, the home-screen icon of Anywhere from its own, and Fly CartPole's fly in the site's crayon.
// Needs `npm run dev` running and `npm i --no-save puppeteer-core`.
import { writeFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const page = await browser.newPage();
page.on("pageerror", (error) => console.error(error.message));
await page.goto(process.env.DEV_URL ?? "http://localhost:8787/");
const icons = await page.evaluate(async () => {
  const canvas = (size) => { const made = document.createElement("canvas"); made.width = made.height = size; return made; };
  const png = (source, size, { paper, pad = 0 } = {}) => {
    const out = canvas(size), pen = out.getContext("2d");
    pen.imageSmoothingQuality = "high";
    if (paper) { pen.fillStyle = paper; pen.fillRect(0, 0, size, size); }
    pen.drawImage(source, pad * size, pad * size, size * (1 - 2 * pad), size * (1 - 2 * pad));
    return out.toDataURL("image/png").split(",")[1];
  };
  const four = new Image();
  four.width = four.height = 512; four.src = "/favicon.svg";
  await four.decode();
  const earth = new Image();
  earth.width = earth.height = 512; earth.src = "/anywhere/favicon.svg";
  await earth.decode();

  const { crayonSheet } = await import("/fly-cartpole/crayon.js");
  const { TAU, fill, hand, loose, ring, smooth } = await import("/fly-cartpole/hand.js");
  const RED = [0.88, 0.1, 0.1], TAN = [0.86, 0.6, 0.26], BROWN = [0.45, 0.23, 0.1];
  const SIZE = 768, sheet = canvas(SIZE), { ink, show } = crayonSheet(sheet, [100, 100]); // 100 units across: a thick crayon survives 16 px
  const h = hand(5, 4, 0.5), strokes = [];
  const put = (color, width, ...lines) => { for (const pts of lines) strokes.push({ part: "fly", pts, width, color, seed: (strokes.length * 0.618) % 1 }); };
  const oval = (x, y, rx, ry, steps = 16) => Array.from({ length: steps }, (_, i) => [x + Math.cos((i / steps) * TAU) * rx, y + Math.sin((i / steps) * TAU) * ry]);
  for (const side of [-1, 1]) put(BROWN, 7, smooth(loose([[50 + side * 7, 30], [50 + side * 10, 14], [50 + side * 21, 6]], h, 0.6, 0.3), 1));
  const head = [[41, 28], [59, 28], [60, 50], [68, 76], [58, 91], [42, 91], [32, 76], [40, 50]];
  put(TAN, 8, ...fill(head, 0.15, h, { gap: 5, over: 0, press: 1, bow: 1 }), smooth(loose([...head, head[0]], h, 0.6, 0.3), 1));
  put(BROWN, 6, smooth(loose([[42, 76], [50, 81], [58, 76]], h, 0.4, 0.3), 1));
  for (const side of [-1, 1]) {
    const eye = ring(16, 5, h, 0.03, side, 3).map(([x, y]) => [50 + side * 27.5 + x * 1.08, 47 + y * 1.42]);
    put(RED, 9, smooth(eye, 1));
  }
  ink(strokes);
  const still = { fly: [1, 0, 0, 1, 0, 0] };
  show(still, still, [40, 90]);

  // Lift the wax off the paper.
  const fly = canvas(SIZE), pen = fly.getContext("2d");
  pen.drawImage(sheet, 0, 0);
  const image = pen.getImageData(0, 0, SIZE, SIZE), data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const wax = Math.max(0, Math.min(1, (243 - Math.min(data[i], data[i + 1], data[i + 2])) / 90));
    data[i + 3] = wax * 255;
    if (wax > 0 && wax < 1) for (let k = 0; k < 3; k += 1) data[i + k] = Math.max(0, (data[i + k] - 243 * (1 - wax)) / wax);
  }
  pen.putImageData(image, 0, 0);
  pen.fillStyle = "#fff"; // a glint, so the two eyes stay eyes at 16 px
  for (const x of [19, 73]) { pen.beginPath(); pen.ellipse(x * 7.68, 35 * 7.68, 5 * 7.68, 6.5 * 7.68, 0.3, 0, TAU); pen.fill(); }
  return { ico: png(four, 48), touch: png(four, 180), fly: png(fly, 192), flyTouch: png(fly, 180, { paper: "#fff", pad: 0.12 }), earthTouch: png(earth, 180, { paper: "#fff", pad: 0.1 }) };
});
await browser.close();

const save = (file, bytes) => writeFileSync(`public/${file}`, bytes);
save("apple-touch-icon.png", Buffer.from(icons.touch, "base64"));
save("fly-cartpole/favicon.png", Buffer.from(icons.fly, "base64"));
save("fly-cartpole/apple-touch-icon.png", Buffer.from(icons.flyTouch, "base64"));
save("anywhere/apple-touch-icon.png", Buffer.from(icons.earthTouch, "base64"));
// An .ico may simply wrap a PNG: a 6-byte header, one 16-byte entry, then the picture.
const picture = Buffer.from(icons.ico, "base64"), header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
header.writeUInt8(48, 6); header.writeUInt8(48, 7); header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12);
header.writeUInt32LE(picture.length, 14); header.writeUInt32LE(22, 18);
save("favicon.ico", Buffer.concat([header, picture]));
