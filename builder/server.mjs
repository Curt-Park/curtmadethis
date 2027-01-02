// node server.mjs : Anywhere on this computer with everything that visitors can do: http://127.0.0.1:8790/anywhere/
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { build } from "./agent.js";
import { shrink, warmUp } from "./darkroom.js";
import { find } from "./find.js";
import { judge } from "./judge.js";
import { pack } from "./pack.js";
import { Empty, isOpen, stopping, until } from "./purse.js";
import { openStore } from "./store.js";
import { sameAs, sitesAt } from "./survey.js";
import { connectX } from "./x.js";

const PORT = Number(process.env.PORT ?? 8790), HOME = `http://127.0.0.1:${PORT}`, WORLD = process.env.WORLD ?? "runs/world", PUBLIC = process.env.PUBLIC_SITE ?? HOME, BOT = "curtmadethisbot";
/** No limit for a person or a day unless it is set: what ends the building is the budget of the AI key itself (purse.js). */
const LIMITS = { each: Number(process.env.EACH_DAY ?? Infinity), money: Number(process.env.MONEY_DAY ?? Infinity), atOnce: Number(process.env.AT_ONCE ?? 6), own: Number(process.env.OWN_AT_ONCE ?? 12), waiting: 60 };
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => process.exit(0)); // the browsers go with it, and unfinished work goes on at the next start
mkdirSync(WORLD, { recursive: true }); warmUp().catch?.(() => {});
/** On the Internet nobody comes here directly: everything passes the front at Cloudflare (front/worker.js), which knows this word and tells who is asking. */
const WORD = process.env.FRONT_WORD ?? "", OPEN = PUBLIC !== HOME; if (OPEN && WORD.length < 32) throw new Error("FRONT_WORD is missing: without it anybody could pretend to be the front");
const same = (a, b) => timingSafeEqual(createHash("sha256").update(String(a)).digest(), createHash("sha256").update(String(b)).digest()), visitor = (request) => (OPEN ? String(request.headers["x-visitor"] ?? "") : request.socket.remoteAddress);
const store = openStore(`${WORLD}/world.db`), x = connectX({ env: process.env, store, site: PUBLIC, ...(process.env.X_API && { api: process.env.X_API, web: process.env.X_WEB }) }), offered = new Map(), jobs = new Map(), calls = new Map();
if (x.canSignIn) setInterval(() => x.round().catch((error) => console.error(error.message)), Number(process.env.X_EVERY ?? 60) * 1000);

const TESTERS = [["test-mina", "test_mina", "Test visitor Mina"], ["test-jonas", "test_jonas", "Test visitor Jonas"], ["test-amara", "test_amara", "Test visitor Amara"]];
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (text, most) => ([...text].length > most ? `${[...text].slice(0, most - 1).join("").trimEnd()}…` : text);
const fault = (status, message) => Object.assign(new Error(message), { status });
const read = async (request) => { const parts = []; let size = 0; for await (const part of request) { size += part.length; if (size > 2800000) throw fault(413, "That is too much"); parts.push(part); } try { return JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { throw fault(400, "That could not be read"); } };
const cookie = (request, name) => request.headers.cookie?.match(new RegExp(`(?:^|; )${name}=([^;]+)`))?.[1];
/** Not more than `most` calls a minute from one visitor. */
function gently(request, most) { const key = `${visitor(request)} ${most}`, now = Date.now(), list = (calls.get(key) ?? []).filter((at) => now - at < 60000); if (list.length >= most) throw fault(429, "A little slower, please"); list.push(now); calls.set(key, list); if (calls.size > 20000) for (const [old, times] of calls) if (now - times.at(-1) > 60000) calls.delete(old); }

const queue = [], running = new Map(); let busy = 0;
const KINDS = ["json", "jpg", "ask", "js", "thumb.jpg", "photo.jpg"], erase = (id) => { for (const kind of KINDS) rmSync(`${WORLD}/${id}.${kind}`, { force: true }); };
/** A picture from a visitor, drawn anew, so that nothing hidden in the file comes along, such as where it was taken. */
async function develop(text) {
  const raw = Buffer.from(String(text).replace(/^data:image\/jpeg;base64,/, ""), "base64"); if (raw.length < 500 || raw[0] !== 0xff || raw[1] !== 0xd8) throw fault(400, "This picture could not be read. Please try another one.");
  const data = await shrink(raw, "image/jpeg", 1024).catch(() => { throw fault(400, "This picture could not be read. Please try another one."); }); return { data, ratio: ratioOf(data) };
}
/** Width by height, from the head of a JPEG. */
function ratioOf(data) { for (let i = 2; i < data.length - 9; i += 2 + data.readUInt16BE(i + 2)) if (data[i] === 0xff && data[i + 1] >= 0xc0 && data[i + 1] <= 0xc3) return data.readUInt16BE(i + 7) / data.readUInt16BE(i + 5); return 1; }
const keptPhoto = (id) => { const file = `${WORLD}/${id}.photo.jpg`; if (!existsSync(file)) return null; const data = readFileSync(file); return { data, ratio: ratioOf(data) }; };
const program = (id) => { const file = `${WORLD}/${id}.js`; return existsSync(file) ? readFileSync(file, "utf8") : null; };
/** Whose turn it is: who has the fewest builders at work, so that nobody waits for all the wishes of somebody else. */
const next = () => queue.reduce((best, one, i) => ((running.get(one.person) ?? 0) < (running.get(queue[best].person) ?? 0) ? i : best), 0);
/** Lets the next ones in, and tells the others how many are before them. */
function advance() {
  while (busy < LIMITS.atOnce && queue.length) { const [{ person, run }] = queue.splice(next(), 1), count = (by) => running.set(person, (running.get(person) ?? 0) + by); busy++; count(1); run().finally(() => { busy--; count(-1); if (!running.get(person)) running.delete(person); advance(); }); }
  queue.forEach(({ wait }, ahead) => wait(ahead));
}

/** Starts a build as soon as a builder is free, and keeps its news for whoever watches, now or after coming back. */
function start(person, site, wish, where, subject, groundTable, own, real) {
  const id = store.begin(person.id, site, wish, where); if (own) { writeFileSync(`${WORLD}/${id}.photo.jpg`, own.data); store.withPhoto(id); } writeFileSync(`${WORLD}/${id}.ask`, JSON.stringify({ site, wish, where, subject, groundTable, real })); work(id, { site, wish, where, subject, groundTable, real }); return id;
}
function work(id, { site, wish, where, subject, groundTable, real }) {
  const job = { news: [], mesh: null, listeners: new Set(), stands: false, scores: [], score: null, cost: 0, covers: store.covers(id), stop: new AbortController() }; jobs.set(id, job);
  const tell = (one) => { if (one.kind !== "mesh") job.news.push(one); for (const listener of job.listeners) listener(one); }, asked = Date.now(); let began = asked;
  const emit = (kind, value) => {
    if (job.stop.signal.aborted) return;
    if (kind === "mesh") { const mesh = pack(value.mesh); job.mesh = mesh; if (!job.stands && !value.rough) { job.stands = true; store.stand(id); } if (!value.rough) writeFileSync(`${WORLD}/${id}.json`, JSON.stringify(mesh)); return tell({ kind, mesh, standing: Number.isFinite(value.standing) ? value.standing : null, rough: !!value.rough, covers: job.covers }); }
    if (kind === "picture") { writeFileSync(`${WORLD}/${id}.jpg`, value.data); rmSync(`${WORLD}/${id}.thumb.jpg`, { force: true }); return; }
    if (kind === "done") { job.empty = !!value.ranOut; job.cost = value.total; job.score = value.score; if (Number.isFinite(value.front)) store.withFront(id, value.front); return; }
    if (kind === "score") job.scores.push(value.score);
    tell({ kind, ...value, at: Math.round((Date.now() - began) / 1000) });
  };
  const run = () => { began = Date.now(); store.started(id); job.news = job.news.filter(({ kind }) => kind !== "wait"); tell({ kind: "start" }); const old = site.id?.startsWith("again-") ? { code: program(site.id.slice(6)), wish: site.before } : null; return stopping.run(job.stop.signal, () => build({ page: `${HOME}/anywhere/`, own: keptPhoto(id), before: old?.code ? old : null, name: `world-${id}`, site, wish, where, subject, groundTable, study: !!real, emit })).then(() => "done", (error) => { if (job.stop.signal.aborted) return "stopped"; console.error(`${id}: ${error.stack}`); if (error instanceof Empty) job.empty = true; return job.stands ? "done" : "failed"; }).then((state) => {
    if (job.stop.signal.aborted) return; const back = state === "failed" ? store.restore(id) : undefined;
    rmSync(`${WORLD}/${id}.ask`, { force: true }); if (existsSync(`runs/world-${id}/program.js`)) writeFileSync(`${WORLD}/${id}.js`, readFileSync(`runs/world-${id}/program.js`)); store.finish(id, { state, cost: job.cost, score: job.score, scores: job.scores }); tell({ kind: state, back, ...(job.empty && { empty: new Empty().message }), at: Math.round((Date.now() - began) / 1000) }); for (const listener of job.listeners) listener(null); setTimeout(() => jobs.delete(id), 6e5);
  }); };
  queue.push({ id, person: store.card(id)?.by.id, run, wait: (ahead) => { job.news = job.news.filter(({ kind }) => kind !== "wait"); tell({ kind: "wait", ahead }); } }); advance();
}

/** Its maker does not want it after all: the builders stop at once, and what stood there before stands again. */
function halt(id, person) {
  const back = store.stop(id, person); if (!back) return null; const job = jobs.get(id), at = queue.findIndex((one) => one.id === id); if (at >= 0) queue.splice(at, 1);
  if (job) { job.stop.abort(new Error("stopped by its maker")); for (const listener of job.listeners) { listener({ kind: "failed", stopped: true, back }); listener(null); } jobs.delete(id); } erase(id); console.log(`${id}: stopped`); advance(); return back;
}

/** The page that a shared link shows to X and others; people go on to the place itself. */
function card(one) {
  const title = `${short(one.wish, 90)}`, about = `${one.place ? `${one.place}. ` : ""}Made by @${one.by.handle} with words, on a shared 3D Earth that everybody can change.`, url = `${PUBLIC}/anywhere/made/${one.id}`, picture = existsSync(`${WORLD}/${one.id}.jpg`) ? `${PUBLIC}/api/made/${one.id}/picture.jpg` : `${PUBLIC}/anywhere/og.png`, to = `/anywhere/?made=${one.id}#${one.lat.toFixed(5)},${one.lon.toFixed(5)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><meta name="description" content="${escape(about)}"><meta property="og:type" content="website"><meta property="og:url" content="${escape(url)}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(about)}"><meta property="og:image" content="${escape(picture)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@curtmadethis"><link rel="canonical" href="${escape(url)}"><script>location.replace(${JSON.stringify(to)})</script></head><body><a href="${escape(to)}">${escape(title)}</a></body></html>`;
}

const routes = [
  ["GET", /^\/api\/me$/, async ({ person }) => ({ me: person, bot: BOT, site: PUBLIC, building: person ? store.building(person.id) : [], canSignIn: x.canSignIn, answers: x.canAnswer || !x.canSignIn, left: Number.isFinite(LIMITS.each) ? Math.max(0, LIMITS.each - (person ? store.today(person.id) : 0)) : null, open: store.spentToday() < LIMITS.money, ...((await isOpen(busy + queue.length + 1)) ? {} : { empty: new Empty().message, opens: until() }) })],
  ["GET", /^\/api\/sign-in$/, ({ url, redirect, html }) => {
    const next = /^\/anywhere\/[\w\-.,?#=&%]*$/.test(url.searchParams.get("next") ?? "") ? url.searchParams.get("next") : "/anywhere/";
    if (x.canSignIn) { const door = x.door(next); return redirect(door.url, [`state=${door.state}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=600`]); } if (OPEN) throw fault(503, "Signing in is not ready yet");
    return html(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Test sign-in</title><style>body{font:17px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;padding:24px;background:#f4f4f2;color:#111}main{max-width:420px}button{display:block;width:100%;margin:10px 0;padding:14px 18px;border:0;border-radius:14px;background:#111;color:#fff;font:inherit;text-align:left;cursor:pointer}</style><main><h1>Test sign-in</h1><p>The keys of X are not set up on this computer, so choose somebody made up. On the real site this is the sign-in page of X.</p><form method="post" action="/api/test-sign-in"><input type="hidden" name="next" value="${escape(next)}">${TESTERS.map(([id, , name]) => `<button name="id" value="${id}">${name}</button>`).join("")}</form></main></html>`);
  }],
  ["GET", /^\/api\/signed-in$/, async ({ url, request, redirect }) => { const state = url.searchParams.get("state"), code = url.searchParams.get("code"); if (!code || !state || state !== cookie(request, "state")) return redirect("/anywhere/", ["state=; Path=/api; Max-Age=0"]); const { next, person } = await x.welcome(code, state); return redirect(next, [...(person ? [session(store.signIn(person))] : []), "state=; Path=/api; Max-Age=0"]); }],
  ["GET", /^\/api\/bot-sign-in$/, ({ redirect }) => { if (!x.canSignIn || PUBLIC !== HOME) throw fault(404, "There is nothing here"); const door = x.door("/anywhere/", true); return redirect(door.url, [`state=${door.state}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=600`]); }], // once, on this computer, to let the bot answer
  ["DELETE", /^\/api\/me$/, ({ person, json }) => { if (!person) throw fault(401, "Please sign in first"); const gone = store.forget(person.id); if (!gone) throw fault(409, "Something of yours is still being built. Please try again in a few minutes."); gone.forEach(erase); return json({}, 200, { "Set-Cookie": "session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" }); }],
  ["POST", /^\/api\/sign-out$/, ({ request, json }) => { store.signOut(cookie(request, "session")); return json({}, 200, { "Set-Cookie": "session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" }); }],
  ["POST", /^\/api\/sites$/, async ({ request }) => { gently(request, 40); const { lat, lon, seen, quick, again } = await read(request), metres = (one) => Math.hypot((one.lat - lat) * 110574, (one.lon - lon) * 111320 * Math.cos((lat * Math.PI) / 180)), near = Number.isFinite(lat) && Number.isFinite(lon) ? store.near(lat, lon).filter((one) => one.state === "done" && metres(one) < Math.max(14, one.reach * 0.9)).sort((a, b) => (b.id === again) - (a.id === again) || metres(a) - metres(b)).slice(0, 2) : [], list = [...near.map(sameAs), ...(await sitesAt(lat, lon, seen, quick))]; if (offered.size > 3000) offered.clear(); for (const site of list) offered.set(site.id, site); return list.map(({ facts, ...site }) => ({ ...site, rings: site.rings.slice(0, 1) })); }],
  ["POST", /^\/api\/where$/, async ({ request, person }) => {
    if (!person) throw fault(401, "Please sign in first"); gently(request, 10); const { wish, view, photo, around = [] } = await read(request), words = String(wish ?? "").replace(/\s+/g, " ").trim(); if ([...words].length < 3 || [...words].length > 280) throw fault(400, "Say it in 3 to 280 letters");
    if (!(await isOpen(busy + queue.length + 1))) throw new Empty(); const seen = Number.isFinite(view?.lat) && Number.isFinite(view?.lon) ? { lat: Math.round(view.lat * 100) / 100, lon: Math.round(view.lon * 100) / 100, title: String(view.title ?? "").replace(/[<>\n]/g, " ").slice(0, 90) } : null;
    const standing = (Array.isArray(around) ? around : []).slice(0, 24).map((id) => store.card(String(id), person.id)).filter((one) => one?.state === "done" && !one.hidden);
    const answer = (found, list) => { const one = list[found.changes]; if (!one) return found; const { id, lat, lon } = one; return found.gone ? { gone: id, lat, lon, mine: one.by.id === person.id } : { change: id, lat, lon, title: `Changing “${short(one.wish, 44)}”`, why: found.why }; };
    const look = async () => {
      const found = answer(await find({ wish: words, view: seen, standing, hasPicture: !!photo }), standing); if (found.here || found.change || found.gone) return found;
      const there = store.near(found.lat, found.lon, person.id, 0.011).filter((one) => one.state === "done" && !standing.some(({ id }) => id === one.id)).slice(-24); if (!there.length) return found; // the wish may speak of something that stands at that other place
      const again = answer(await find({ wish: words, view: { lat: found.lat, lon: found.lon, title: found.title }, standing: there }).catch(() => ({})), there); return again.change || again.gone ? again : found;
    };
    return look().catch((error) => { if (error instanceof Empty) throw error; console.error(`where: ${error.message}`); if (seen) return { here: true, why: "" }; throw fault(503, "No fitting place came to mind just now. Name one, or pick it on the globe."); });
  }],
  ["POST", /^\/api\/made$/, async ({ request, person }) => {
    if (!person) throw fault(401, "Please sign in first"); gently(request, 6);
    const { site: key, could = [], wish, where, grounds = [], photo } = await read(request), choices = (key ? [key] : could.slice(0, 8)).map((one) => offered.get(one)).filter(Boolean), words = String(wish ?? "").replace(/\s+/g, " ").trim(), place = String(where ?? "").replace(/[<>\n]/g, " ").slice(0, 90);
    if (!choices.length) throw fault(410, "Please point at the spot once more"); if ([...words].length < 3 || [...words].length > 280) throw fault(400, "Say it in 3 to 280 letters");
    if (!Array.isArray(grounds) || grounds.length > 8 || !grounds.every(({ of, heights }) => Array.isArray(of) && heights?.length === 81 * 81 && heights.every(Number.isFinite))) throw fault(400, "The ground is missing");
    if (store.today(person.id) >= LIMITS.each) throw fault(429, LIMITS.each === 1 ? "You have changed the world once today. Come back tomorrow!" : "That was enough for today. Come back tomorrow!"); if (store.spentToday() >= LIMITS.money) throw fault(503, "The world has had enough changes for today. Come back tomorrow!"); if (!(await isOpen(busy + queue.length + 1))) throw new Empty();
    const free = () => { if (store.busy(person.id) >= LIMITS.own) throw fault(429, `${LIMITS.own} of your wishes are being built right now. Please wait until one of them stands.`); if (queue.length >= LIMITS.waiting) throw fault(503, "So many people are building right now. Please try again in a few minutes."); }; free();
    const added = photo ? await develop(photo) : null, verdict = await judge({ own: added, wish: words, where: place, label: choices[0].label, choices: choices.length > 1 ? choices.map((one) => one.before ? `change what stands here, made for the wish "${one.before}"` : `${one.label}${one.mode === "add" ? ` (a spot, ${Math.round(one.reach)} m around)` : " (the building is built anew)"}`) : [], spend: () => {} }), site = choices[verdict.choice] ?? choices[0]; if (!verdict.ok) throw fault(422, verdict.why || "This wish cannot stand in public. Try another one.");
    free(); const ground = grounds.find(({ of }) => of.includes(site.id)); if (!ground) throw fault(400, "The ground is missing"); const each = site.id.startsWith("again-") && !verdict.real ? 240 : store.usual(site.mode, site.reach), usual = each * (1 + Math.ceil(Math.max(0, busy + queue.length + 1 - LIMITS.atOnce) / LIMITS.atOnce)), id = start(person, site, words, place, verdict.subject, { size: 81, step: 8, heights: ground.heights }, added ?? (site.id.startsWith("again-") ? keptPhoto(site.id.slice(6)) : null), verdict.real); return { ...store.card(id, person.id), usual };
  }],
  ["GET", /^\/api\/made$/, ({ url, person }) => { const [lat, lon] = ["lat", "lon"].map((key) => Number(url.searchParams.get(key))); if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw fault(400, "Where?"); return store.near(lat, lon, person?.id); }],
  ["GET", /^\/api\/world$/, ({ person }) => ({ made: store.everywhere(), ...store.summary(person?.id) })],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})$/, ({ match, person }) => store.card(match[1], person?.id) ?? (() => { throw fault(404, "This is not there any more"); })()],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})\/mesh$/, ({ match, raw }) => { if (!store.card(match[1])) throw fault(404, "Not there"); const job = jobs.get(match[1]); if (job?.mesh) return raw(JSON.stringify(job.mesh), "application/json"); const file = `${WORLD}/${match[1]}.json`; if (!existsSync(file)) throw fault(404, "Not there yet"); return raw(readFileSync(file), "application/json"); }],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})\/picture\.jpg$/, ({ match, raw }) => { const file = `${WORLD}/${match[1]}.jpg`; if (!store.card(match[1]) || !existsSync(file)) throw fault(404, "No picture yet"); return raw(readFileSync(file), "image/jpeg"); }],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})\/thumb\.jpg$/, async ({ match, raw }) => { const file = `${WORLD}/${match[1]}.jpg`, small = `${WORLD}/${match[1]}.thumb.jpg`; if (!store.card(match[1]) || !existsSync(file)) throw fault(404, "No picture yet"); if (!existsSync(small)) writeFileSync(small, await shrink(readFileSync(file), "image/jpeg", 340)); return raw(readFileSync(small), "image/jpeg", 200, { "Cache-Control": "max-age=600" }); }],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})\/photo\.jpg$/, ({ match, raw }) => { const file = `${WORLD}/${match[1]}.photo.jpg`; if (!store.card(match[1]) || !existsSync(file)) throw fault(404, "No picture"); return raw(readFileSync(file), "image/jpeg"); }],
  ["POST", /^\/api\/made\/([a-z0-9]{6,16})\/report$/, ({ match, person, request }) => { if (!person) throw fault(401, "Please sign in first"); gently(request, 20); return store.report(match[1], person.id); }],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})\/history$/, ({ match, person }) => store.history(match[1], person?.id)],
  ["GET", /^\/api\/made\/([a-z0-9]{6,16})\/news$/, ({ match, request, response }) => {
    const job = jobs.get(match[1]), one = store.card(match[1]); if (!one) throw fault(404, "Not there"); response.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" });
    const send = (news) => (news ? response.write(`${JSON.stringify(news)}\n`) : response.end()); if (!job || one.state !== "building") { send({ kind: one.state }); return response.end(), null; }
    for (const news of job.news) send(news); if (job.mesh) send({ kind: "mesh", mesh: job.mesh, standing: null, rough: !job.stands, covers: job.covers }); job.listeners.add(send); const alive = setInterval(() => response.write("\n"), 25000); response.on("close", () => { clearInterval(alive); job.listeners.delete(send); }); return null; // an empty line now and then, so that nobody on the way hangs up
  }],
  ["POST", /^\/api\/made\/([a-z0-9]{6,16})\/like$/, ({ match, person, request }) => { if (!person) throw fault(401, "Please sign in first"); gently(request, 60); return store.like(match[1], person.id); }],
  ["DELETE", /^\/api\/made\/([a-z0-9]{6,16})\/build$/, ({ match, person }) => { if (!person) throw fault(401, "Please sign in first"); const back = halt(match[1], person.id); if (!back) throw fault(409, "It is not being built any more."); return { back }; }],
  ["DELETE", /^\/api\/made\/([a-z0-9]{6,16})$/, ({ match, person }) => { if (!person) throw fault(401, "Please sign in first"); if (!store.remove(match[1], person.id)) throw fault(403, "Only its maker can take it back, once it is finished"); erase(match[1]); return {}; }],
  ["GET", /^\/anywhere\/made\/([a-z0-9]{6,16})$/, ({ match, html, redirect }) => { const one = store.card(match[1]); return one ? html(card(one)) : redirect("/anywhere/"); }],
];
const session = (key) => `session=${key}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${90 * 86400}${PUBLIC.startsWith("https") ? "; Secure" : ""}`;

for (const id of store.unfinished()) { const file = `${WORLD}/${id}.ask`; if (existsSync(file)) work(id, JSON.parse(readFileSync(file, "utf8"))); else store.finish(id, { state: "failed" }); } // goes on with what a stop interrupted

const SITE = resolve(import.meta.dirname, "../public"), TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp", mp4: "video/mp4", wasm: "application/wasm", txt: "text/plain; charset=utf-8", xml: "application/xml" };
/** The pages themselves, as Cloudflare serves them: a folder is its index, and nobody needs to write ".html". */
function page(path, { raw, redirect, range }) {
  let file; try { file = resolve(SITE, `.${decodeURIComponent(path)}`); } catch { throw fault(400, "What?"); } if (file !== SITE && !file.startsWith(SITE + sep)) throw fault(404, "Not here");
  const is = (name, kind) => { const found = statSync(name, { throwIfNoEntry: false }); return !!found && (kind === "folder" ? found.isDirectory() : found.isFile()); };
  if (is(file, "folder")) { if (!path.endsWith("/")) return redirect(`${path}/`); file = `${file}/index.html`; } else if (!is(file) && is(`${file}.html`)) file += ".html";
  if (!is(file)) return raw(is(`${SITE}/404.html`) ? readFileSync(`${SITE}/404.html`) : "Not here", TYPES.html, 404);
  const data = readFileSync(file), type = TYPES[extname(file).slice(1)] ?? "application/octet-stream", part = range?.match(/^bytes=(\d+)-(\d*)$/); if (!part) return raw(data, type, 200, { "Accept-Ranges": "bytes" });
  const from = Number(part[1]), to = Math.min(data.length - 1, part[2] ? Number(part[2]) : data.length - 1); return from > to ? raw("", type, 416) : raw(data.subarray(from, to + 1), type, 206, { "Content-Range": `bytes ${from}-${to}/${data.length}`, "Accept-Ranges": "bytes" });
}

createServer(async (request, response) => {
  const url = new URL(request.url, HOME), raw = (data, type, status = 200, more = {}) => { const packed = type.startsWith("application/json") && data.length > 5000 && /gzip/.test(request.headers["accept-encoding"] ?? ""); response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(packed && { "Content-Encoding": "gzip" }), ...more }); response.end(packed ? gzipSync(data, { level: 4 }) : data); return null; };
  const json = (value, status = 200, more = {}) => raw(JSON.stringify(value), "application/json; charset=utf-8", status, more), html = (text) => raw(text, "text/html; charset=utf-8"), redirect = (to, cookies = []) => raw("", "text/plain", 302, { Location: to, ...(cookies.length && { "Set-Cookie": cookies }) });
  try {
    const isOwn = request.headers.host === `127.0.0.1:${PORT}`, isFront = OPEN && same(request.headers["x-front"] ?? "", WORD);
    if (OPEN) { if (!isFront && !(isOwn && request.method === "GET" && !url.pathname.startsWith("/api/"))) throw fault(421, "Wrong door"); } // the photographer on this computer may see the pages, nothing else
    else if (request.headers.host === `localhost:${PORT}` && request.method === "GET") return redirect(HOME + request.url); // X only knows the number
    else if (!isOwn) throw fault(421, "Wrong door");
    if (request.method !== "GET" && request.headers.origin !== PUBLIC) throw fault(403, "Only this page may ask");
    if (request.method === "POST" && url.pathname === "/api/test-sign-in" && !x.canSignIn && !OPEN) { const parts = []; for await (const part of request) parts.push(part); const form = new URLSearchParams(Buffer.concat(parts).toString("utf8")), tester = TESTERS.find(([id]) => id === form.get("id")); if (!tester) throw fault(400, "Who?"); const next = form.get("next") ?? ""; return redirect(/^\/anywhere\//.test(next) ? next : "/anywhere/", [session(store.signIn({ id: tester[0], handle: tester[1], name: tester[2], picture: null }))]); }
    for (const [method, path, answer] of routes) { const match = method === request.method && url.pathname.match(path); if (!match) continue; const value = await answer({ match, url, request, response, person: store.who(cookie(request, "session")), json, html, redirect, raw }); if (value !== null && value !== undefined && !response.headersSent) json(value); return; }
    if (url.pathname.startsWith("/api/")) throw fault(404, "There is nothing here");
    if (request.method !== "GET") throw fault(405, "Only to look at"); return page(url.pathname, { raw, redirect, range: request.headers.range });
  } catch (error) { if (!error.status) console.error(error); if (!response.headersSent) json({ error: error.status ? error.message : "Something went wrong. Please try again." }, error.status ?? 500); else response.end(); }
}).listen(PORT, "127.0.0.1", () => console.log(`${HOME}/anywhere/`, x.canSignIn ? "with X" : "with the test sign-in"));
