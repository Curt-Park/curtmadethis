// How the agent looks things up: any page and any picture on the open web, except what may not be used.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { fail } from "./purse.js";

const AGENT = "building-sketcher/0.1 (automated reader)";
// Google forbids making data from its maps, aerial pictures and Street View.
const CLOSED = [/(^|\.)google\.[a-z.]+$/i, /(^|\.)(googleapis|ggpht|googleusercontent|gstatic)\.com$/i, /^(maps|earth)\.app\.goo\.gl$/i];
const MAPS = /\/(maps|streetview|earth)|^(maps|earth|streetviewpixels|khms?\d*|lh\d)\b/i;

const isPrivate = (ip) => /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|22[4-9]|2[3-5]\d)(\.|$)/.test(ip) || /^(::1?$|f[cd]|fe[89ab]|::ffff:)/i.test(ip);
async function allowed(address) {
  const url = new URL(address);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http and https addresses can be opened");
  if (CLOSED.some((host) => host.test(url.hostname)) || (/google/i.test(url.hostname) && MAPS.test(url.hostname + url.pathname))) throw new Error("Google Maps, Earth and Street View may not be used for this. Look for other sources.");
  const host = url.hostname.replace(/^\[|\]$/g, ""), found = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (found.some((one) => isPrivate(one.address))) throw new Error("This address is not on the public web");
  return url;
}
const turns = new Map(), pause = (time) => new Promise((resolve) => setTimeout(resolve, time));
/** One request at a time for each host, and not too fast. */
function inTurn(host, ask) {
  const name = host.split(".").slice(-2).join("."), mine = (turns.get(name) ?? Promise.resolve()).then(ask);
  turns.set(name, mine.catch(() => {}).then(() => pause(name === "wikimedia.org" ? 120 : 700))); return mine;
}
const asked = new Map();
/** The same address twice is the same answer. */
function get(address, accept, most) {
  if (!asked.has(address)) asked.set(address, kept(address, () => patient(address, accept, most)).catch((error) => { asked.delete(address); throw error; }));
  return asked.get(address);
}
/** What was fetched once stays on this disk while we test, so that the same host is not asked again in the next run. */
async function kept(address, load) {
  const file = `runs/cache/${createHash("sha1").update(address).digest("hex")}`;
  try { const { url, type } = JSON.parse(readFileSync(`${file}.json`, "utf8")); return { url: new URL(url), type, data: readFileSync(file) }; } catch { /* not here yet */ }
  const found = await load();
  if (!/"error":\{/.test(found.data.subarray(0, 60).toString())) { mkdirSync("runs/cache", { recursive: true }); writeFileSync(file, found.data); writeFileSync(`${file}.json`, JSON.stringify({ url: found.url.href, type: found.type })); }
  return found;
}
async function patient(address, accept, most, again = 1) {
  try { return await inTurn(new URL(address).hostname, () => once(address, accept, most)); }
  catch (error) { if (error.wait === undefined || !again) throw error; await pause(Math.min(4, error.wait) * 1000); return patient(address, accept, most, again - 1); }
}
async function once(address, accept, most) {
  let url = await allowed(address);
  for (let hop = 0; hop < 6; hop++) {
    const response = await fetch(url, { redirect: "manual", headers: { "User-Agent": AGENT, Accept: accept }, signal: AbortSignal.timeout(20000) });
    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) { url = await allowed(new URL(response.headers.get("location"), url)); continue; }
    if (response.status === 429 || response.status === 503) throw Object.assign(new Error(`${url.host} is too busy now. Try another source.`), { wait: +(response.headers.get("retry-after") ?? 6) || 6 });
    if (!response.ok) throw new Error(`${url.host} answered ${response.status}${/wikimedia/.test(url.host) ? ". Use only addresses that a tool gave you, unchanged" : ""}`);
    const parts = []; let size = 0;
    for await (const part of response.body) { size += part.length; if (size > most) throw new Error("This is too big to open"); parts.push(part); }
    return { url, type: response.headers.get("content-type") ?? "", data: Buffer.concat(parts) };
  }
  throw new Error("Too many redirects");
}

const plain = (text) => text.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(+code));
export async function openPage(address, start = 0) {
  const { url, type, data } = await get(address, "text/html,text/plain,application/json", 6e6), raw = data.toString("utf8");
  if (!/html/.test(type)) { if (!/text|json|xml/.test(type)) throw new Error(`This is ${type}, not a page. Use view_image for pictures.`); return { text: raw.slice(start, start + 9000), images: [] }; }
  const main = [...raw.matchAll(/<meta\b[^>]*(?:og:image|twitter:image)[^>]*>/gi)].map(([tag]) => tag.match(/content=["']([^"']+)/i)?.[1]).filter(Boolean).slice(0, 1).map((source) => { try { return { url: new URL(plain(source), url).href, alt: "the main picture of this page" }; } catch { return null; } }).filter(Boolean);
  const images = [...raw.matchAll(/<img\b[^>]*>/gi)].map(([tag]) => { const read = (name) => plain(tag.match(new RegExp(`\\s${name}=["']([^"']+)`, "i"))?.[1] ?? ""), source = read("data-src") || read("src"); try { return { url: new URL(source, url).href, alt: read("alt").slice(0, 90), wide: +read("width") || 0 }; } catch { return null; } })
    .filter((image) => image && /^http/.test(image.url) && !/\.svg(\?|$)|icon|logo|pixel|sprite/i.test(image.url) && !(image.wide && image.wide < 120)).slice(0, 25);
  const text = plain(raw.replace(/<(script|style|nav|footer|noscript|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|li|h\d|tr)>|<br[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  return { text: text.slice(start, start + 9000), more: text.length > start + 9000 ? start + 9000 : 0, images: [...main, ...images] };
}
export async function openImage(address) {
  const { type, data } = await get(address, "image/*", 25e6);
  if (!/^image\/(jpeg|png|webp|gif|avif)/.test(type)) throw new Error(`This is ${type || "unknown"}, not a picture that can be shown`);
  return { data, type: type.split(";")[0] };
}

/** Web search through OpenRouter: a tiny request whose only use are the pages it cites. */
export async function searchWeb(query, spend) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(40000),
    body: JSON.stringify({ model: "deepseek/deepseek-v4.1-flash-1214", messages: [{ role: "user", content: query }], plugins: [{ id: "web", engine: "parallel", max_results: 8 }], max_tokens: 16, reasoning: { effort: "none" }, usage: { include: true } }) });
  const answer = await response.json();
  if (answer.error) fail(answer.error, "The search failed: ");
  spend(answer.usage?.cost ?? 0.006);
  return (answer.choices?.[0]?.message?.annotations ?? []).filter((note) => note.type === "url_citation").map(({ url_citation: { url, title, content } }) => ({ url, title, text: (content ?? "").slice(0, 900) }));
}
/** Pictures of something: from open collections when they answer soon, and from the pages that a web search finds. Gives { url, title, from }. */
export async function searchImages(query, spend = () => {}) {
  const words = encodeURIComponent(query), soon = (promise, time) => Promise.race([promise, pause(time).then(() => [])]).catch(() => []), clean = (text) => plain(String(text ?? "").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
  const commons = soon((async () => { const found = JSON.parse((await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${words}%20filetype:bitmap&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=960`, "application/json", 4e6)).data.toString("utf8"));
    return Object.values(found.query?.pages ?? {}).sort((a, b) => a.index - b.index).map((page) => { const info = page.imageinfo?.[0]; return info && { url: info.thumburl ?? info.url, title: page.title.replace(/^File:/, ""), about: clean(info.extmetadata?.ImageDescription?.value).slice(0, 160) }; }).filter(Boolean); })(), 5000);
  const pages = soon(searchWeb(`${query} photos`, spend).then(async (list) => { const found = []; await Promise.race([Promise.allSettled(list.slice(0, 7).map(async (page) => { const { images } = await openPage(page.url); found.push(...images.slice(0, 4).map((image) => ({ url: image.url, title: page.title, about: image.alt }))); })), pause(6000)]); return found; }), 11000);
  const [a, b] = await Promise.all([pages, commons]), seen = new Set(); return a.flatMap((one, i) => [one, b[i]]).concat(b.slice(a.length)).filter((one) => one && !seen.has(one.url) && seen.add(one.url)).slice(0, 24);
}
