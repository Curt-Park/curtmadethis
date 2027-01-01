// Photographs the first drawing of Fly CartPole, the picture its page shows until the game runs.
// Needs `npm run dev` running, and cwebp. Usage: npm run first
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = new URL("/fly-cartpole/#paper", process.env.DEV_URL ?? "http://localhost:8787");
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const shot = join(tmpdir(), "fly-cartpole-first.png"), output = "public/fly-cartpole/first.webp";
// Reduced motion keeps the game at its first drawing. 2400 x 900 is one pixel a unit, and wider than most windows.
execFileSync(chrome, [
  "--headless=new", "--hide-scrollbars", "--force-prefers-reduced-motion", "--window-size=2400,900",
  "--virtual-time-budget=5000", `--screenshot=${shot}`, url.href,
], { stdio: "ignore", timeout: 60_000 });
execFileSync("cwebp", ["-quiet", "-q", "80", shot, "-o", output]);
console.log(output);
