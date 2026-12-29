// Screenshots a page at 1200x630 into its og.png. Needs `npm run dev` running.
// Usage: npm run og -- <slug>   (no slug: the home page). A page may lay itself out differently for the picture with #card:target.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const slug = process.argv[2] ?? "";
const url = new URL(slug ? `/${slug}/#card` : "/#card", process.env.DEV_URL ?? "http://localhost:8787");
const response = await fetch(url).catch(() => null);
if (!response?.ok) {
  console.error(`${url} is not up. Start it with: npm run dev`);
  process.exit(1);
}

const output = resolve("public", slug, "og.png");
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
execFileSync(chrome, [
  "--headless=new", "--hide-scrollbars", ...(slug ? [] : ["--force-prefers-reduced-motion"]), "--window-size=1200,630",
  "--virtual-time-budget=3000", `--screenshot=${output}`, url.href,
], { stdio: "ignore", timeout: 60_000 });
console.log(output);
