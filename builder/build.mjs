// node build.mjs <lat,lon> <choice> "<wish>" [run name] : makes one thing without the page. `choice`: which of the offered sites, by a word of its label.
import puppeteer from "puppeteer-core";
import { build } from "./agent.js";
import { judge } from "./judge.js";
import { sitesAt } from "./survey.js";
const [, , point, choice, wish, name = `try-${Date.now()}`] = process.argv, [lat, lon] = point.split(",").map(Number);
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new", args: ["--use-angle=metal"] }), page = await browser.newPage(); await page.goto(`http://localhost:8787/anywhere/?bare#${point}`);
await page.waitForFunction(() => window.place?.tiles.size, { timeout: 60000 }); const seen = await page.evaluate(() => new Promise((resolve) => { place.on_what = ({ found }) => resolve(found); place.worker.postMessage({ type: "what", id: place.id, x: 0, z: 0 }); }));
await page.waitForFunction(() => document.getElementById("title").textContent, { timeout: 60000 }); const where = await page.$eval("#title", (title) => title.textContent); await browser.close();
const sites = await sitesAt(lat, lon, seen), site = sites.find((one) => one.label.toLowerCase().includes(choice.toLowerCase())) ?? sites[0]; console.log(where, sites.map((one) => `${one.label} (${Math.round(one.reach)} m)`), "→", site.label);
const verdict = await judge({ wish, where, label: site.label, spend: () => {} }); console.log(verdict); if (!verdict.ok) process.exit(0);
await build({ name, site, wish, where, subject: verdict.subject }); process.exit(0);
