// Draws public/covers/coming-soon.webp with the site's crayon. Needs `npm run dev` running and `npm i --no-save puppeteer-core`.
import { writeFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const page = await browser.newPage();
page.on("pageerror", (error) => console.error(error.message));
await page.goto(process.env.DEV_URL ?? "http://localhost:8787/");
const image = await page.evaluate(async () => {
  const { crayonSheet } = await import("/covers/crayon.js");
  const { TAU, fill, hand, loose, ring, smooth } = await import("/covers/hand.js");
  const RED = [0.86, 0.13, 0.12], BLUE = [0.13, 0.27, 0.74], GREEN = [0.15, 0.55, 0.2], ORANGE = [0.97, 0.45, 0.08], BLACK = [0.11, 0.09, 0.1], BROWN = [0.56, 0.3, 0.13], YELLOW = [0.98, 0.79, 0.1];
  const arc = (x, y, rx, ry, from, to, steps = 12) => Array.from({ length: steps + 1 }, (_, i) => { const a = (from + ((to - from) * i) / steps) * TAU; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  // Letters in a 1 x 1 box, as the pen strokes a child would make.
  const LETTERS = {
    C: [arc(0.56, 0.5, 0.5, 0.5, -0.12, -0.88)],
    O: [arc(0.5, 0.5, 0.5, 0.5, -0.27, 0.76, 16)],
    M: [[[0, 1], [0.05, 0.5], [0.1, 0]], [[0.1, 0], [0.3, 0.36], [0.5, 0.7]], [[0.5, 0.7], [0.7, 0.34], [0.9, 0]], [[0.9, 0], [0.95, 0.5], [1, 1]]],
    I: [[[0.5, 0], [0.48, 0.5], [0.5, 1]]],
    N: [[[0.05, 1], [0.05, 0.5], [0.05, 0]], [[0.05, 0], [0.5, 0.5], [0.95, 1]], [[0.95, 1], [0.95, 0.5], [0.95, 0]]],
    G: [arc(0.54, 0.5, 0.5, 0.5, -0.12, -0.98), [[0.56, 0.56], [0.8, 0.54], [1.04, 0.56]], [[1.03, 0.55], [1.03, 0.8], [1, 1]]],
    S: [[[0.92, 0.14], [0.55, -0.02], [0.14, 0.12], [0.14, 0.36], [0.5, 0.5], [0.88, 0.64], [0.88, 0.9], [0.48, 1.02], [0.06, 0.86]]],
  };
  const strokes = [], tilt = -0.07, c = Math.cos(tilt), s = Math.sin(tilt);
  let count = 0;
  const put = (color, width, ...lines) => { for (const pts of lines) strokes.push({ part: "sign", pts, width, color, seed: (++count * 0.618) % 1 }); };
  const write = (word, x, y, height, widths, colors, h) => [...word].forEach((letter, i) => {
    for (const line of LETTERS[letter]) for (let pass = 0; pass < 3; pass += 1)
      put(colors[i], 11, smooth(loose(line.map(([a, b]) => [x + a * widths[letter], y + b * height]), h, 3.2, 0), pass ? 0.8 : 0.95));
    x += widths[letter] + 27;
  });

  let h = hand(1, 1);
  // Everything hangs from the nail at the origin.
  put(BLACK, 6.5, smooth(loose([[-4, 6], [-120, 98], [-232, 186]], h, 2, 0), 0.85), smooth(loose([[4, 6], [118, 96], [232, 184]], h, 2, 0), 0.85));
  put(RED, 7, smooth(ring(15, 4, h, 0.08, 0, 3), 0.95));
  const board = [[-352, 190], [-180, 186], [0, 190], [180, 186], [350, 191], [356, 330], [351, 545], [180, 549], [0, 545], [-180, 549], [-352, 545], [-357, 360], [-351, 184], [-330, 187]];
  put(BROWN, 8, smooth(loose(board, h, 3, 0), 0.92), smooth(loose(board, h, 5, 0), 0.78));
  h = hand(2, 1);
  const widths = { C: 86, O: 92, M: 108, I: 14, N: 84, G: 90, S: 82 };
  write("COMING", -304, 228, 122, widths, [RED, BLUE, GREEN, ORANGE, BLUE, RED], h);
  write("SOON", -216, 388, 122, { ...widths, S: 88, O: 96, N: 90 }, [GREEN, ORANGE, RED, BLUE], h);

  const canvas = document.createElement("canvas");
  canvas.width = 1600; canvas.height = 1200; // 1200 x 900 units; the middle square is kept
  const { ink, show } = crayonSheet(canvas);
  ink(strokes);
  const pose = { sign: [c, s, -s, c, 600, 158] };
  show(pose, pose, [211, 87]);
  const square = document.createElement("canvas");
  square.width = square.height = 1200;
  square.getContext("2d").drawImage(canvas, -200, 0);
  return square.toDataURL("image/webp", 0.9);
});
writeFileSync("public/covers/coming-soon.webp", Buffer.from(image.split(",")[1], "base64"));
await browser.close();
