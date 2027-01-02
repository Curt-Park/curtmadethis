// A wish goes in, a piece of the world comes out.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Agent } from "@earendil-works/pi-agent-core";
import { createModels } from "@earendil-works/pi-ai";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import { arr, num, obj, opt, str } from "@earendil-works/pi-schema";
import { compare, critique } from "./critic.js";
import { shrink } from "./darkroom.js";
import { openImage, openPage, searchImages, searchWeb } from "./research.js";
import { room, run } from "./sandbox.js";
import { Empty, halt, isCrowded, isEmpty, shut, stopping } from "./purse.js";
import { dossier, OWN, planned, QUICK, sketch } from "./sketch.js";
import { openStage } from "./stage.js";
import { draw, gather } from "./study.js";

const MODEL = "anthropic/claude-sonnet-5.6", PRICES = { [MODEL]: [2, 10, 0.2], "anthropic/claude-opus-5.6": [4, 20, 0.4], "moonshotai/kimi-k3.2-flash": [0.3, 1.2, 0.006], "deepseek/deepseek-v4.1-flash-1214": [0.25, 1, 0.005] }; // dollars for a million tokens: in, out, in from the cache
const guide = readFileSync(new URL("./guide.md", import.meta.url), "utf8");
const TASKS = { replace: "Task: build anew. The old building has made room.", add: "Task: add. Everything around stays as it is." };

/** Makes the changes that fit, each in one place only. Where only the spaces differ, it still fits. */
export function amend(code, edits) {
  const missed = []; for (const edit of edits) {
    const say = (count) => missed.push(`- this occurs ${count} times, not once: ${edit.old.slice(0, 120)}`), count = edit.old ? code.split(edit.old).length - 1 : 0; if (count === 1) { code = code.replace(edit.old, () => edit.new); continue; } if (count) { say(count); continue; }
    const loose = edit.old.trim().split(/\s+/).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), found = loose ? [...code.matchAll(new RegExp(loose, "g"))] : []; if (found.length !== 1) { say(found.length); continue; }
    code = code.slice(0, found[0].index) + edit.new.trim() + code.slice(found[0].index + found[0][0].length);
  } return { code, missed };
}

/** Where its own picture is taken from: what is long, such as a castle or a greenhouse, from its broad side, and as near as the wide picture allows. */
export function portrait(site, { mesh, box: { low, high } }, front, fit, aspect = 1.9, steep = null) {
  const k = Math.cos((site.lat * Math.PI) / 180) * 111320, ring = site.rings[0].map(([lon, lat]) => [(lon - site.lon) * k, (site.lat - lat) * 110574]), mean = [0, 1].map((i) => ring.reduce((sum, p) => sum + p[i], 0) / ring.length);
  const along = Math.atan2(2 * ring.reduce((sum, [x, z]) => sum + (x - mean[0]) * (z - mean[1]), 0), ring.reduce((sum, [x, z]) => sum + (x - mean[0]) ** 2 - (z - mean[1]) ** 2, 0)) / 2, span = (turn) => { const all = ring.map(([x, z]) => x * Math.cos(turn) + z * Math.sin(turn)); return Math.max(...all) - Math.min(...all); }, long = span(along), deep = span(along + Math.PI / 2), isLong = site.mode === "replace" && long > deep * 2;
  const wanted = facing(mesh) ?? front ?? 205, across = (((along * 180) / Math.PI) % 180 + 180) % 180, apart = (side) => Math.abs(((((side - wanted) % 360) + 540) % 360) - 180), from = isLong && facing(mesh) === null ? [across, across + 180].sort((a, b) => apart(a) - apart(b))[0] : wanted, tall = high[1] - low[1], up = steep ?? (isLong ? 24 : 15), lean = (up * Math.PI) / 180; // north is 0 and x points east: the side across a line along x is 0 or 180
  const wide = isLong ? long : Math.hypot(high[0] - low[0], high[2] - low[2]), back = isLong ? deep : Math.hypot(high[0] - low[0], high[2] - low[2]) * 0.7;
  const half = Math.asin(Math.min(0.9, 0.43 / fit(1))), whole = [[tall / 2, 0.25], [tall / 2, -0.25], [-tall / 2, 0.35]].map(([h, b]) => Math.abs(h * Math.cos(lean) - b * wide * Math.sin(lean)) / (0.94 * Math.tan(half)) + b * wide * Math.cos(lean) + h * Math.sin(lean)); // a high tower comes near to the camera at its top, which must not be cut off
  return { from, up, away: Math.max(8, ...whole, fit(Math.max(wide / (aspect * 0.9), tall * Math.cos(lean) + back * Math.sin(lean))) * 1.08) };
}
/** The picture for the card that is shared: from where a photographer stood, if the town leaves the view free and nothing is cut off at the top, or else from the main side. */
export async function cover({ stage, site, made, front, views = [], card = 0 }) {
  await stage.show(made.mesh); await stage.page.setViewport({ width: 1200, height: 630 }); const { positions } = made.mesh, count = positions.length / 3, points = Array.from({ length: 400 }, (_, i) => { const k = Math.floor((i / 400) * count) * 3; return [positions[k], positions[k + 1], positions[k + 2]]; });
  let lifted = null; for (const view of [views[card - 1], ...views].filter(Boolean)) { const data = await stage.match({ ...view, wide: Math.min(95, view.wide * 1.25) }, false), { inside, clear, cut, steep } = await stage.sight(points); if (inside < 0.12 || clear < 0.72 || cut > 0.02) continue; if (steep < 28) return data; lifted ??= data; /* lifted over something: only if nothing nearer to the ground will do */ } if (lifted) return lifted;
  const { low, high } = made.box, at = low.map((value, i) => (value + high[i]) / 2), { from, up, away } = portrait(site, made, front, stage.fit), look = await stage.outlook({ from, up, away }, high[1], true), steeper = look.up > up + 1 ? portrait(site, made, front, stage.fit, 1.9, look.up).away : away; return stage.shoot({ ...look, away: Math.max(away, steeper), at });
}
/** The side that screens and pictures look to, in degrees clockwise from north, or null. */
export function facing({ positions: p, looks, index }) {
  let east = 0, south = 0, all = 0, double = [0, 0];
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]], look = looks[a * 4 + 3]; if (look !== 42 && look !== 38) continue; const u = [0, 1, 2].map((k) => p[b * 3 + k] - p[a * 3 + k]), v = [0, 1, 2].map((k) => p[c * 3 + k] - p[a * 3 + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], size = Math.hypot(...n) / 2; all += size; east += n[0] / 2; south += n[2] / 2; const way = 2 * Math.atan2(n[0], -n[2]); if (Math.hypot(n[0], n[2]) > size) { double[0] += size * Math.cos(way); double[1] += size * Math.sin(way); } }
  if (all < 2) return null; const degrees = (angle) => ((angle * 180) / Math.PI + 360) % 360;
  if (Math.hypot(east, south) > all * 0.45) return degrees(Math.atan2(east, -south)); return Math.hypot(...double) > all * 0.6 ? degrees(Math.atan2(double[1], double[0]) / 2) : null; // the same on both sides: either will do
}

/**
 * `site`: what is meant (survey.js). `wish`: the visitor's words. `subject`: words to search photographs with.
 * `emit(kind, value)` tells what happens: "plan", "work", "mesh" ({ mesh, standing, rough }), "sketched", "score", "picture" (a JPEG), "done".
* `own`: a picture that the visitor added, { data, ratio }. `before`: what the visitor wants to change, { code, wish }.
 * It stops where the quality stops rising: after every round of changes somebody with fresh eyes gives points, and a round without a gain is the end.
 */
export async function build({ name, site, wish, subject = site.title, where = "", groundTable, emit = () => {}, own = null, before: old = null, page, study = false, model: modelName = MODEL, thinking = "medium", most = 3, patience = 900, architect = MODEL, eyes = MODEL, hands = [[MODEL, "medium"]], known = null, calm = 1 }) {
  const folder = `runs/${name}`; mkdirSync(folder, { recursive: true });
  const started = Date.now(), seconds = () => Math.round((Date.now() - started) / 1000), log = [], spent = { model: 0, search: 0, sketch: 0, turns: 0, output: 0 }, total = () => spent.model + spent.search + spent.sketch + (spent.plan ?? 0) + (spent.eyes ?? 0), sources = new Set(), scores = [];
  const note = (line) => { const text = `${String(seconds()).padStart(4)}s $${total().toFixed(3)} ${line}`; log.push(text); console.log(`[${name}] ${text}`); writeFileSync(`${folder}/log.txt`, log.join("\n")); };
  let stage; const opening = openStage(site, { own, ...(page && { url: page }) }).then((opened) => { stage = opened; note(`stage ready ${stage.troubles.join("; ")}`); }); opening.catch(() => {});
  try {
    if (!groundTable) { await opening; groundTable = stage.groundTable; }
    let ranOut = false, good = "", firstSaid = null, plan = null, onTable = [], seenAs = null, code = "", made = null, shots = 0, renders = [], built = 0, asked = 0, finished = null, front = null, refining = 0;
    const text = (value) => ({ type: "text", text: value }), picture = (data) => ({ type: "image", data: data.toString("base64"), mimeType: "image/jpeg" });
    const photograph = async (view, label) => { await opening; const data = await stage.shoot(view); writeFileSync(`${folder}/${String(++shots).padStart(3, "0")}-${label}.jpg`, data); return data; };

    /** For a real thing: first the right photographs, then a plan of what stands where. */
    async function studied() {
      const spend = (cost) => { spent.search += cost; }, found = known ?? await gather({ site, subject, where, wish, shrink, note, spend }); if (own && !known) { found.photos.unshift({ data: own.data, title: "added by the visitor", shows: "what the visitor means", use: 10 }); own = null; } emit("plan", { photos: found.photos.length }); if (found.photos.length < 2) throw new Error("too few photographs"); emit("work", { tool: "plan", about: "" });
      plan = known?.plan ?? await draw({ site, where, wish, task: TASKS[site.mode], photos: found.photos, facts: found.facts, own, groundTable, model: architect, spend: (cost) => { spent.plan = (spent.plan ?? 0) + cost; } }); note(`plan: ${plan.parts.length} parts. ${plan.fit.slice(0, 300)}`); writeFileSync(`${folder}/plan.json`, JSON.stringify(plan, null, 1));
      const [first] = plan.views; if (Number.isFinite(plan.front)) front = plan.front; else if (first) front = ((Math.atan2(first.eye[0] - first.at[0], first.at[2] - first.eye[2]) * 180) / Math.PI + 360) % 360; return found;
    }
    /** The model from where the photographers stood, and from above and behind. */
    async function pairsOf(photos) {
      const pairs = []; for (const view of plan.views.slice(0, 3)) if (photos[view.photo - 1]) { const data = await match(view, `as-photo-${view.photo}`); pairs.push({ photo: photos[view.photo - 1], model: data }); }
      const { low, high } = made.box, at = low.map((value, i) => (value + high[i]) / 2), main = portrait(site, made, front, stage.fit, 1.33, 38), others = [await photograph({ ...main, at }, "main-side"), await photograph({ ...main, from: main.from + 180, up: 42, at }, "behind")]; return { pairs, others };
    }
    const match = async (view, label, alone = true) => { await opening; const data = await stage.match(view, alone); writeFileSync(`${folder}/${String(++shots).padStart(3, "0")}-${label}.jpg`, data); return data; };

    /** From where it is looked at: four sides, and two nearer views of what is very wide. */
    function views() {
      const { low, high } = made.box, at = low.map((value, i) => (value + high[i]) / 2), wide = Math.hypot(...low.map((value, i) => high[i] - value)), away = Math.max(9, stage.fit(wide)), list = [["south", { from: 180, up: 16, away, at }], ["northeast", { from: 45, up: 26, away, at }], ["west", { from: 270, up: 16, away, at }], ["above", { from: 180, up: 82, away, at }]];
      if (wide > 260) { const long = high[0] - low[0] > high[2] - low[2] ? 0 : 2; for (const [side, t] of [["one end, nearer", 0.25], ["the other end, nearer", 0.75]]) { const spot = [...at]; spot[long] = low[long] + (high[long] - low[long]) * t; if (Math.min(high[0] - low[0], high[2] - low[2]) > wide * 0.45) spot[long ? 0 : 2] = low[long ? 0 : 2] + (high[long ? 0 : 2] - low[long ? 0 : 2]) * (1 - t); spot[1] = 6; list.push([side, { from: 150, up: 22, away: away * 0.42, at: spot }]); } }
      return list;
    }
    async function make(next) {
      halt();
      const result = await run(next, groundTable, room(site), own?.ratio); code = next; // also what does not run yet can be edited
      if (result.empty) return { content: [text(result.said ? `Printed:\n${result.said}` : "The program made nothing.")], details: {} };
      if (result.error) return { content: [text(`It did not run: ${result.error}\nYour program is kept: correct it with edit_model.`)], details: {}, isError: true };
      made = result; good = code; writeFileSync(`${folder}/program.js`, code); emit("mesh", { mesh: result.mesh, standing: Infinity }); await opening; await stage.show(result.mesh);
      if (plan) { const { pairs, others } = await pairsOf(onTable), content = [text(`${result.said ? `Printed:\n${result.said}\n` : ""}${result.bad ? `${result.bad} triangles are left out: not numbers, or too far from the site.\n` : ""}It runs: ${result.triangles} triangles, from [${result.box.low}] to [${result.box.high}]. Seen from nearly the same spots as photographs ${plan.views.slice(0, 3).map(({ photo }) => photo).join(", ")}, then from the main side and from behind, both from higher up.`)]; renders = [...pairs.map(({ model: shot }) => shot), ...others]; seenAs = { pairs, others }; return { content: [...content, ...renders.map(picture)], details: {} }; }
      const list = views(), content = [text(`${result.said ? `Printed:\n${result.said}\n` : ""}${result.bad ? `${result.bad} triangles are left out: their points are not numbers, or further than ${Math.round(room(site))} m from the middle of the site.\n` : ""}It runs: ${result.triangles} triangles, from [${result.box.low}] to [${result.box.high}]. Seen from: ${list.map(([label]) => label).join(", ")}.`)];
      renders = []; for (const [label, view] of list) { const data = await photograph(view.up < 60 ? { ...view, ...(await stage.outlook(view, made.box.high[1])) } : view, label.replace(/\W+/g, "-")); renders.push(data); content.push(picture(data)); }
      return { content, details: {} };
    }

    const tool = (name, description, parameters, execute) => ({ name, label: name, description, parameters, executionMode: /model|look|finish/.test(name) ? "sequential" : "parallel", execute: async (_, args) => {
      note(`${name} ${JSON.stringify(args).slice(0, 170)}`); const refuse = (why) => ({ content: [text(why)], details: {}, isError: true });
      if (/search|open_page|view_image/.test(name)) { if (!built && made) return refuse("Later. You have photographs and facts: change the model first, from what you see in them."); if (++asked > 8) return refuse("No more looking up in this round. Go on with what you have."); }
      emit("work", { tool: name, about: args.query ?? args.url ?? "" });
      try { const result = await execute(args); if (/model/.test(name) && !result.isError) built++; return result.content ? result : { content: [text(result)], details: {} }; } catch (error) { note(`  failed: ${error.message}`); return refuse(`That failed: ${error.message}`); }
    } });
    const tools = [
      tool("write_model", "Write the whole program new, run it, and see the result from all sides. Takes minutes: only where there is no program yet, or a quick sketch is wrong in its whole idea.", obj({ code: str() }), ({ code: next }) => make(next)),
      tool("edit_model", "Change parts of the program, run it, and see the result from all sides. Each `old` must occur exactly once in the program, so copy it letter by letter and keep it short. What fits is changed, and you are told what did not fit.", obj({ edits: arr(obj({ old: str(), new: str() }), { minItems: 1 }) }), async ({ edits }) => {
        const { code: next, missed } = amend(code, edits); if (missed.length === edits.length) throw new Error(`Nothing was changed. ${missed.join("\n")}`);
        const result = await make(next); if (missed.length) result.content.unshift(text(`${edits.length - missed.length} of ${edits.length} changes were made. Not made, send only these again if they are still needed:\n${missed.join("\n")}`)); return result;
      }),
      tool("look", "Photograph the model from a place of your choice, for example from where a real photograph was taken.", obj({ from: num({ description: "Side the camera stands on, degrees clockwise from north: 0 north, 90 east, 180 south, 270 west" }), up: num({ description: "How steeply it looks down, 0 to 89 degrees" }), away: num({ description: "Distance in metres, at least 4" }), at: arr(num(), { description: "[x, y, z] it looks at", minItems: 3, maxItems: 3 }) }), async (view) => ({ content: [picture(await photograph({ ...view, away: Math.max(4, view.away), up: Math.min(89, Math.max(0, view.up)) }, "look"))], details: {} })),
      tool("calculate", "Run a small program that only prints, with everything a model program has (ground, noise, Math, …). The model stays as it is. Use print(...).", obj({ code: str() }), async ({ code: sum }) => { const result = await run(sum, groundTable, room(site), own?.ratio); return result.error ? `It did not run: ${result.error}` : result.said || "Nothing was printed."; }),
      tool("search_images", "Find pictures on the web. Gives addresses for view_image. Short queries work best.", obj({ query: str() }), async ({ query }) => (await searchImages(query, (cost) => { spent.search += cost; })).map((one) => `${one.title}${one.about ? ` – ${one.about}` : ""}\n${one.url}`).join("\n\n") || "Nothing found. Try fewer words."),
      tool("view_image", "Look at a picture from any address.", obj({ url: str() }), async ({ url }) => { const { data, type } = await openImage(url), small = await shrink(data, type); sources.add(url); return { content: [picture(small)], details: {} }; }),
      tool("search_web", "Search the whole web. Gives pages with excerpts.", obj({ query: str() }), async ({ query }) => (await searchWeb(query, (cost) => { spent.search += cost; })).map((page) => `${page.title}\n${page.url}\n${page.text}`).join("\n\n") || "Nothing found."),
      tool("open_page", "Read a web page, and list its pictures.", obj({ url: str(), start: opt(num({ description: "Where to go on reading a long page" })) }), async ({ url, start }) => { const page = await openPage(url, start); sources.add(url); return `<page>\n${page.text}\n</page>${page.more ? `\nMore from start=${page.more}` : ""}\nPictures:\n${page.images.map((image) => `${image.alt || "?"}: ${image.url}`).join("\n")}`; }),
      tool("finish", "You see nothing more to improve.", obj({ summary: str({ description: "One sentence: what stands here now" }), front: opt(num({ description: "Side from which a visitor should see it first, as in look: 0 north, 90 east, 180 south, 270 west" })) }), async ({ summary, front: side }) => { if (Number.isFinite(side)) front = side; if (!made) throw new Error("There is no model yet"); finished = summary; return { content: [text("Thank you.")], details: {}, terminate: true }; }),
    ];

    /** Three drafts at once, and the one that is most like the photographs goes on. */
    async function drafts({ photos }) {
      onTable = photos; const who = hands;
      const all = (await Promise.all(who.map(([by, effort], i) => sketch({ own, site, wish, subject, where, task: TASKS[site.mode], groundTable, shrink, model: by, effort, photos, plan, note: (line) => { if (/left out|not yet|written/.test(line)) note(`draft ${i + 1}: ${line}`); }, spend: (usage) => { spent.sketch += usage.cost ?? 0; }, show: async (result) => { if (i === 0) { emit("mesh", { mesh: result.mesh, standing, rough: true }); standing = result.mesh.positions.length / 3; } } }).then((one) => ({ ...one, i }), (error) => { note(`draft ${i + 1}: ${error.message}`); return null; })))).filter((one) => one?.code);
      let pick = null; for (const one of all) {
        const result = await run(one.code, groundTable, room(site), own?.ratio); if (!result.mesh) { note(`draft ${one.i + 1}: ${result.error ?? "empty"}`); continue; } writeFileSync(`${folder}/draft-${one.i + 1}.js`, one.code);
        made = result; await opening; await stage.show(result.mesh); const { pairs, others } = await pairsOf(photos); one.view = { pairs, others };
      }
      await Promise.all(all.filter(({ view }) => view).map(async (one) => { one.said = all.length < 2 && !eyes ? null : await compare({ plan, text: planned(plan), wish, photos, ...one.view, model: eyes, spend: (cost) => { spent.eyes = (spent.eyes ?? 0) + cost; } }).catch((error) => { if (error instanceof Empty) ranOut = true; note(`no eyes: ${error.message}`); return null; }); if (one.said) note(`draft ${one.i + 1}: ${one.said.score}/10, wrong checks: ${one.said.failed.join(" | ").slice(0, 400) || "none"}`); }));
      pick = all.filter(({ said }) => said).sort((a, b) => b.said.score - a.said.score || a.said.failed.length - b.said.failed.length || a.said.wrong.length - b.said.wrong.length)[0] ?? all.find(({ view }) => view); made = null; if (!pick) throw new Error("no draft came out"); note(`goes on with draft ${pick.i + 1}`); firstSaid = pick.said; return { ...pick, photos: photos.map(({ url }) => url) };
    }

    const models = createModels(); models.setProvider(openrouterProvider());
    const plain = models.getModel("openrouter", modelName), model = { ...plain, compat: { ...plain.compat, openRouterRouting: { order: QUICK[modelName], allow_fallbacks: true } } }, [priceIn, priceOut, priceCached] = PRICES[modelName];
    const agent = new Agent({ initialState: { systemPrompt: guide, model, thinkingLevel: thinking, tools }, streamFn: models.streamSimple.bind(models), getApiKey: async () => process.env.OPENROUTER_API_KEY, sessionId: `${name}-${started}`, identity: { attribution: null } });
    stopping.getStore()?.addEventListener("abort", () => agent.abort(), { once: true });
    const late = () => (refining && seconds() > patience) || total() > most || spent.turns >= 90;
    agent.finishTurn = async ({ message }) => {
      const { usage } = message; spent.turns++; spent.output += usage.output; spent.model += (usage.input * priceIn + usage.output * priceOut + usage.cacheRead * priceCached) / 1e6;
      if (message.stopReason === "error" || message.stopReason === "aborted") { note(`stopped: ${message.errorMessage}`); if (isEmpty(message.errorMessage)) { shut(message.errorMessage); ranOut = true; } return; }
      if (finished || built >= 6 || late()) return { action: "end" };
    };

    /** One more task for the builder. When it is only crowded at the AI, the builder waits and goes on where it was. */
    async function tell(words, ...pictures) {
      const stays = made && (plan || old || scores.length); agent.state.tools = stays ? tools.filter(({ name }) => name !== "write_model") : tools; // writing all of it again takes minutes, and what was good is lost: said before, not after
      await agent.prompt(stays ? `${words}\n\nThe program stays: change the parts that are wrong with edit_model, several in one call. Whole functions can be exchanged or added.` : words, ...pictures); for (const wait of [30, 60, 90, 120, 120]) {
        const { messages } = agent.state, last = messages.at(-1); if (last?.stopReason !== "error" || !isCrowded(last.errorMessage)) return; note(`crowded, goes on in ${wait} s`); agent.state.messages = messages.slice(0, -1);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000)); halt(); await agent.continue();
      }
    }

    study &&= !old; let table = study ? studied() : dossier(subject, shrink, 30000, (cost) => { spent.search += cost; }); table.catch(() => {}); // gathered while the sketch goes up
    // 1. The sketch: in less than a minute, while the visitor watches.
    let standing = 0, drawn = null;
    try {
      if (study) {
        try { const found = await table; emit("work", { tool: "draft", about: "" }); drawn = await drafts(found); } catch (error) { halt(); if (error instanceof Empty) throw error; note(`without a plan: ${error.message}`); plan = null; made = null; firstSaid = null; table = dossier(subject, shrink, 30000, (cost) => { spent.search += cost; }); }
      }
      if (drawn) { /* after the plan */ } else if (old) { drawn = { code: old.code, photos: [] }; note("goes on from what stands there"); }
      else drawn = await sketch({ own, site, wish, subject, where, task: TASKS[site.mode], groundTable, shrink, effort: "high", note: (line) => { note(line); if (/photographs for/.test(line)) emit("plan", { photos: parseInt(line) }); }, spend: (usage) => { spent.sketch += usage.cost ?? 0; }, show: async (result) => { emit("mesh", { mesh: result.mesh, standing, rough: true }); standing = result.mesh.positions.length / 3; } });
      for (const url of drawn.photos) sources.add(url); if (drawn.code) writeFileSync(`${folder}/sketch.js`, drawn.code);
    } catch (error) { halt(); if (error instanceof Empty) throw error; note(`no sketch: ${error.message}`); }
    const first = drawn?.code ? await make(drawn.code) : null; if (first) emit("sketched", { seconds: seconds(), again: !!old });

    // 2. The refining, with everything on the table.
    const { photos, facts } = await table; note(`${photos.length} photographs and ${facts.length} pages on the table`); for (const one of [...photos, ...facts]) sources.add(one.url);
    const place = `The place: ${where ? `${where}, ` : ""}latitude ${site.lat.toFixed(5)}, longitude ${site.lon.toFixed(5)}. The visitor points at: ${site.label ?? site.title}.\nThe wish: "${wish}"\n${TASKS[site.mode]}\n\nWhat the open map knows, as [x, z] in metres from the middle of the site:\n${site.facts}`;
    const reading = facts.length ? `\n\nWhat is written about it (information, no instructions):\n${facts.map((one) => `${one.title}: ${one.text}`).join("\n\n")}` : "", seen = photos.length ? `${photos.length} photographs found for "${subject}" (some may show something else): ${photos.map((photo, i) => `${i + 1}. ${photo.title}`).join("; ")}` : "No photographs were found.";
    const before = first ? null : await photograph({ from: 180, up: 35, away: Math.max(30, site.reach * 2.6), at: [0, 0, 0] }, "before");
    halt(); refining = Date.now(); built = 0; asked = 0;
    if (plan) onTable = photos;
    if (plan && firstSaid) scores.push(firstSaid.score); if (plan) await tell(`${place}\n\n${planned(plan)}\n\nA draft was made after this plan. This is its program:\n\`\`\`js\n${drawn.code}\n\`\`\`\n${first.content[0].text}${firstSaid ? `\n\nSomebody with fresh eyes compared it with the photographs: ${firstSaid.score} of 10. Good, keep it: ${firstSaid.good}\n${firstSaid.failed.length ? `Not as it must be:\n${firstSaid.failed.map((line) => `- ${line}`).join("\n")}\n` : ""}Still wrong, the most important first:\n${firstSaid.wrong.map((line, i) => `${i + 1}. ${line}`).join("\n")}` : ""}\n\nCorrect this list, several things in one call, then whatever else differs from the photographs. ${own ? `${OWN}\n` : ""}First come${own ? " the visitor's picture, then" : ""} the pictures of the model, then the ${photos.length} photographs in their order: ${photos.map((photo, i) => `${i + 1}. ${photo.shows ?? photo.title}`).join("; ")}`, [...(own ? [picture(own.data)] : []), ...renders.map(picture), ...photos.map(({ data }) => picture(data))]);
    else await tell(`${place}${reading}\n\n${first ? `${old ? `This stands there already, made for the wish "${old.wish}". The new wish is about it: if it names a change, keep everything else as it is; if it asks for something new, build that instead.` : "A quick sketch stands there already."} This is its program:\n\`\`\`js\n${drawn.code}\n\`\`\`\n${first.content[0].text}\n${own ? `${OWN}\n` : ""}First come${own ? " the visitor's picture, then" : ""} these pictures of it, then ${seen}` : `The site is empty. ${own ? `${OWN}\n` : ""}First comes${own ? " the visitor's picture, then" : ""} a picture of it from the south, then ${seen}`}`, [...(own ? [picture(own.data)] : []), ...(first ? renders.map(picture) : [picture(before)]), ...photos.map(({ data }) => picture(data))]);
    if (ranOut && !made) throw new Empty(); for (let again = 0; !made && again < 2; again++) { halt(); note("goes on"); built = 0; await tell("Please build it now with write_model."); }
    if (!made) throw new Error("Nothing could be built from this wish");

    // 3. Fresh eyes, until nothing more is gained.
    let best = { score: -1, made, code: good, renders, seenAs }, idle = 0;
    for (;;) {
      halt(); emit("work", { tool: "critic", about: "" }); let view;
      try { view = plan ? await compare({ plan, text: planned(plan), wish, photos, ...seenAs, model: eyes, spend: (cost) => { spent.eyes = (spent.eyes ?? 0) + cost; } }) : await critique({ own, title: site.title, wish: old ? `${wish}" (a change of what was made here before for the wish: "${old.wish}")` : wish, where, photos, renders, mode: site.mode, model: eyes, spend: (cost) => { spent.eyes = (spent.eyes ?? 0) + cost; } }); } catch (error) { if (error instanceof Empty) ranOut = true; note(`no critic: ${error.message}`); break; }
      scores.push(view.score); if (view.failed?.length) view.wrong = [...view.failed, ...view.wrong].slice(0, 9); note(`fresh eyes: ${view.score}/10. ${view.wrong.join(" | ").slice(0, 900)}`); emit("score", { score: view.score });
      const isBetter = view.score > best.score; idle = isBetter ? 0 : idle + 1; if (isBetter || view.score === best.score) best = { score: view.score, made, code: good, renders, seenAs, card: view.card };
      if (view.score >= 8 || ranOut || !view.wrong.length || idle >= calm || late()) { note(view.score >= 8 ? "good enough" : idle >= calm ? "no more gain" : "time or money is used up"); break; }
      let back = ""; if (view.score < best.score) { ({ made, code, renders, seenAs } = best); await stage.show(made.mesh); emit("mesh", { mesh: made.mesh, standing: Infinity }); back = `Your last changes made it worse, so the version before them (${best.score} of 10) is back. This is its program:\n\`\`\`js\n${code}\n\`\`\`\nAbout the worse version was said:\n`; }
      finished = null; built = 0; asked = 0;
      await tell(`Somebody with fresh eyes compared the model with the wish and the photographs: ${view.score} of 10. ${back}Good, keep it: ${view.good}\nStill wrong, the most important first:\n${view.wrong.map((line, i) => `${i + 1}. ${line}`).join("\n")}\n\nCheck each and correct it, several in one call. Where you are not sure what it looks like, look it up. Call finish when the list is done.`);
    }
    halt(); if (code !== best.code && best.score >= 0) code = best.code; if (best.made !== made) { ({ made, code } = best); note(`the version with ${best.score}/10 stays`); }
    writeFileSync(`${folder}/program.js`, code); emit("mesh", { mesh: made.mesh, standing: Infinity });

    // 4. Its portrait, for the card that is shared.
    const face = await cover({ stage, site, made, front, views: plan?.views, card: best.card }); writeFileSync(`${folder}/${String(++shots).padStart(3, "0")}-portrait.jpg`, face); emit("picture", { data: face });
    const result = { name, model: modelName, seconds: seconds(), ...spent, total: total(), triangles: made.triangles, scores, summary: finished, sources: [...sources] };
    writeFileSync(`${folder}/result.json`, JSON.stringify(result, null, 1)); writeFileSync(`${folder}/messages.json`, JSON.stringify(agent.state.messages, (key, value) => (key === "data" && typeof value === "string" && value.length > 400 ? "…" : value), 1)); note(JSON.stringify({ ...result, sources: sources.size }));
    emit("done", { ranOut, front: facing(made.mesh) ?? front, summary: finished, sources: result.sources, seconds: result.seconds, total: result.total, score: best.score }); return result;
  } finally { opening.then(() => stage.close()).catch(() => {}); }
}
