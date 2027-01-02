// Where visitors change the world with words: the line to write in, the news while something is being built, and the card of who made what.
import { inside, Made, unpack } from "./made.js";
import { Pins } from "./pins.js";

const HINTS = ["Build anything with words", "A dragon asleep on a castle", "A whale that swims through the sky", "Put a golden statue of a sleepy cat here", "Turn this into a castle with five towers", "Open a Christmas market, with snow", "Paint the football pitch blue", "Put my photo on a big screen", "Add a big screen that says GOOD MORNING", "Plant cherry trees along this street", "Drop a whale made of glass"];
const DOING = { plan: "Studying the photographs and drawing the plan", draft: "Building it after the plan", search_web: "Reading about it", search_images: "Looking for photographs", open_page: "Reading about it", view_image: "Looking at photographs", look: "Walking around it", look_closely: "Looking closely", write_model: "Building it anew", edit_model: "Working on the details", calculate: "Measuring", critic: "Looking at it with fresh eyes" };
const LONG = 120, JOB = "anywhere-job", DRAFT = "anywhere-draft", $ = (id) => document.getElementById(id), still = matchMedia("(prefers-reduced-motion: reduce)");
const SPARK = '<svg class="spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3c1 5.4 2.6 7 8 8-5.4 1-7 2.6-8 8-1-5.4-2.6-7-8-8 5.4-1 7-2.6 8-8Z"/><path d="M19 1.5c.4 2.200 1.100 2.900 3.300 3.300-2.200.4-2.900 1.100-3.300 3.300-.4-2.200-1.100-2.900-3.300-3.300 2.200-.4 2.900-1.100 3.300-3.300Z"/></svg>';
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.300 12.900a5 5 0 0 1 7-7.100l.7.700.7-.7a5 5 0 0 1 7 7.100Z"/></svg>';
/** Builds elements. What visitors wrote only ever goes in as text. */
function el(tag, options = {}, ...children) { const made = document.createElement(tag), { html, on, ...rest } = options; if (html) made.innerHTML = html; for (const [key, value] of Object.entries(rest)) { if (value === undefined || value === null || value === false) continue; if (key in made && key !== "list") made[key] = value; else made.setAttribute(key, value); } for (const [name, run] of Object.entries(on ?? {})) made.addEventListener(name, run); made.append(...children.filter((child) => child !== null && child !== undefined && child !== false)); return made; }
const ago = (time) => { const s = (Date.now() - time) / 1000; return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : new Date(time).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }); };
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`, store = { get(box, key) { try { return JSON.parse(box.getItem(key)); } catch { return null; } }, set(box, key, value) { try { if (value) box.setItem(key, JSON.stringify(value)); else box.removeItem(key); } catch { /* private window */ } } };
const face = ({ picture, name }) => { const letter = el("span", { className: "face" }, [...name][0]?.toUpperCase() ?? "?"); if (picture) letter.append(el("img", { src: picture, alt: "", referrerPolicy: "no-referrer", on: { error: ({ target }) => target.remove() } })); return letter; };
const privacy = () => el("a", { className: "link", href: "privacy", target: "_blank", rel: "noopener" }, "Privacy");
const shareX = (text, url) => window.open(`https://x.com/intent/post?${new URLSearchParams({ text, url })}`, "_blank", "noopener");
const photoOf = ({ id, photo }) => (photo ? `/api/made/${id}/photo.jpg` : null);
const cut = (text, most) => ([...text].length > most ? `${[...text].slice(0, most - 1).join("").trimEnd()}…` : text);

async function api(path, body, method = body ? "POST" : "GET") {
  let response; try { response = await fetch(`/api/${path}`, { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) }); } catch { throw new Error(navigator.onLine ? "The builders do not answer. Please try again." : "You are offline."); }
  const answer = await response.json().catch(() => ({})); if (!response.ok) throw Object.assign(new Error(answer.error ?? "Something went wrong. Please try again."), { status: response.status }); return answer;
}

export class Workshop {
  things = new Map(); watched = new Map(); badges = new Map(); jobs = []; sites = []; chosen = null; spot = null; turn = 0; up = 0;

  constructor({ me, globe, visit, say, wanted, mine }) {
    Object.assign(this, { globe, visit, say, mine, rules: me, me: me.me, wanted: wanted.get("made") });
    this.pins = new Pins(globe, (one) => this.#goTo(one), face); this.#draw(); this.#world(); this.#remember();
    if (wanted.has("resume")) { const draft = store.get(sessionStorage, DRAFT); store.set(sessionStorage, DRAFT, null); if (draft && !draft.spot) { this.open(); $("say").value = draft.wish; this.#grow(); if (draft.photo) this.#attach(draft.photo); this.#note("You are in. Ready to build?"); } else if (draft) { this.draft = draft; visit(draft.lon, draft.lat, { fly: false, share: !draft.mine, mine: draft.mine }); } }
    new MutationObserver(() => { if (this.view === document.body.dataset.view) return; this.view = document.body.dataset.view; this.#status(); if (this.view !== "globe") this.#feature(null); }).observe(document.body, { attributeFilter: ["data-view"] });
    setInterval(() => this.#tick(), 1000); setInterval(() => { if (!document.hidden && document.body.dataset.view === "globe") this.#world(); }, 45000);
  }

  /** The newest of one's own builds that is still going on, or else any. */
  get job() { return this.jobs.reduce((best, one) => (!best || (one.state === "building") - (best.state === "building") > 0 || (one.state === best.state && one.asked > best.asked) ? one : best), null); }

  // ---- what stands here ----

  /** The 3D view shows a place, maybe a new one. */
  async arrive(place) {
    this.unfolded = false; this.#feature(null); this.#status();
    if (this.place !== place) { place.addEventListener("built", ({ detail }) => this.#again(detail)); place.addEventListener("frame", () => this.#follow()); this.#taps(place); }
    const wasAsking = this.asking; this.place = place; this.close(); this.#card(null); if (this.here === place.id) return; this.here = place.id;
    for (const [id, { stop }] of this.watched) if (!this.jobs.some((job) => job.id === id)) { stop.abort(); this.watched.delete(id); }
    this.made?.forget(); this.made = new Made(place); this.things.clear(); for (const badge of this.badges.values()) badge.remove(); this.badges.clear();
    const { here } = this, draft = this.draft, wanted = this.wanted; this.draft = this.wanted = null;
    if (!draft && (wasAsking || document.activeElement === $("say"))) { this.open(); this.pointed = wasAsking; } // somebody was quicker than the page, or picked the spot on the globe
    if (draft) { this.open(this.made.at(...draft.spot), draft.found?.change); $("say").value = draft.wish; this.#grow(); if (draft.photo) this.#attach(draft.photo); if (draft.found) this.#soon(draft.found); else { this.pointed = true; this.#note("You are in. Ready to build?"); } }
    const list = await api(`made?lat=${place.lat.toFixed(2)}&lon=${place.lon.toFixed(2)}`).catch(() => []); if (this.here !== here) return;
    await Promise.all(list.map((one) => this.#add(one)));
    if (wanted && this.here === here) { const one = this.things.get(wanted)?.one ?? await api(`made/${wanted}`).catch(() => null); if (one && this.here === here) { if (!this.things.has(one.id)) { const now = this.#sameSpot(one); await this.#add(one); if (now) this.#take(now.one.id); } this.see(one.id); } }
  }

  async #add(one) {
    const thing = { one, parts: null, line: "" }, { here } = this; this.things.set(one.id, thing);
    if (one.state === "building") { this.made.scaffold(one.id, one); this.#watch(one.id); return thing; }
    try { const mesh = await api(`made/${one.id}/mesh`); if (this.here !== here || this.things.get(one.id) !== thing) return thing; thing.parts = unpack(mesh); this.made.clear(one, { slow: false }); this.made.raise(one.id, one, thing.parts, Infinity, photoOf(one)); } catch { /* nothing to show yet */ }
    return thing;
  }
  #take(id) { this.things.delete(id); this.made.remove(id); this.badges.get(id)?.remove(); this.badges.delete(id); }
  #sameSpot(one) { return [...this.things.values()].find(({ one: other }) => other.id !== one.id && other.mode === one.mode && Math.abs(other.lat - one.lat) < 1e-4 && Math.abs(other.lon - one.lon) < 1e-4); }
  /** A tile was built, maybe once more after the visitor has come back to it: what people made there goes up again. */
  #again(key) {
    if (!this.made || this.place.id !== this.here) return;
    for (const [id, { one, parts }] of this.things) { if (parts) this.made.clear(one, { slow: false, only: key }); if (this.made.tileAt(...this.made.at(one.lon, one.lat))?.[0] !== key) continue; if (parts) this.made.raise(id, one, parts, Infinity, photoOf(one)); else if (one.state === "building") this.made.scaffold(id, one); }
  }

  // ---- news from the builders ----

  async #watch(id) {
    if (this.watched.has(id)) return; const stop = new AbortController(); this.watched.set(id, { stop });
    for (let failures = 0; failures < 30 && !stop.signal.aborted; failures++) {
      try {
        const response = await fetch(`/api/made/${id}/news`, { signal: stop.signal }); if (response.status === 404) break; const reader = response.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
        for (;;) { const { value, done } = await reader.read(); if (done) break; rest += value; const lines = rest.split("\n"); rest = lines.pop(); for (const line of lines) if (line) { const news = JSON.parse(line); this.#hear(id, news); failures = 0; if (news.kind === "done" || news.kind === "failed") { this.watched.delete(id); return; } } }
      } catch (error) { if (stop.signal.aborted) return; console.warn(error); }
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    this.watched.delete(id);
  }
  #hear(id, { kind, ...news }) {
    const thing = this.things.get(id), job = this.jobs.find((one) => one.id === id), tell = (line) => { if (thing) thing.line = line; if (job) { job.line = line; this.#status(); } if (this.shown === id) { const place = $("made").querySelector(".now"); if (place) place.textContent = line; } };
    if (kind === "wait") tell(news.ahead ? `Waiting for a free builder, ${news.ahead} before this one` : "Next in line for a free builder");
    if (kind === "start") tell("Looking for photographs");
    if (kind === "plan") tell(`Looking at ${news.photos} photographs`);
    if (kind === "work") tell(DOING[news.tool] ?? "Working on it");
    if (kind === "sketched") { tell(news.again ? "Changing what stands here" : "The first version stands. Now the details"); if (job && job === this.job && thing?.parts && !this.asking && !this.shown && document.body.dataset.view === "place" && Date.now() - job.asked < 240e3) this.made.show(thing.one, this.made.solids.get(id)?.tall ?? 0, 2.6); }
    if (kind === "score") { if (job) job.score = news.score; tell("Making it better"); }
    if (kind === "mesh" && thing) {
      for (const other of news.covers ?? []) if (this.things.has(other)) this.#take(other);
      const first = !thing.parts; thing.parts = unpack(news.mesh); if (first) this.made.clear(thing.one); this.made.raise(id, thing.one, thing.parts, first ? 0 : news.standing ?? Infinity, photoOf(thing.one));
      if (first) tell("It is rising");
    }
    if (kind === "done" && news.empty) { this.rules.empty = news.empty; if (job) setTimeout(() => this.say("The AI budget ran out on the way, so this is how far the builders came.", 12), 1500); }
    if (kind === "done") { if (thing) { api(`made/${id}`).then((one) => Object.assign(thing.one, { front: one.front }), () => {}); thing.one.state = "done"; thing.line = ""; this.#badge(id); } if (job) this.#finished(job); else if (this.shown === id) this.see(id, false); this.#world(); }
    if (kind === "failed") {
      if (thing) { if (this.shown === id) this.#card(null); this.#take(id); const { here } = this; if (!news.back) this.here = null; else for (const old of news.back) api(`made/${old}`).then((one) => this.here === here && !this.things.has(old) && this.#add(one)).catch(() => {}); }
      if (job) { this.#drop(id); this.say(news.stopped ? "Stopped. Everything here is as it was before." : news.empty ?? "The builders gave up on this one. Please try again, maybe with other words.", news.empty ? 14 : 9); if (news.empty) this.rules.empty = news.empty; } }
  }

  // ---- one's own change ----

  #keep() { store.set(localStorage, JOB, this.jobs.length && this.jobs.map(({ id, asked, usual, wish, lat, lon, place, notify }) => ({ id, asked, usual, wish, lat, lon, place, notify }))); this.#status(); }
  #drop(id) { this.jobs = this.jobs.filter((one) => one.id !== id); this.#keep(); }
  /** Comes back after the page was closed. */
  async #remember() {
    const kept = [store.get(localStorage, JOB) ?? []].flat(), others = (this.rules.building ?? []).filter(({ id }) => !kept.some((one) => one.id === id)).map((one) => ({ ...one, usual: 660 }));
    const found = await Promise.all([...kept, ...others].map((job) => api(`made/${job.id}`).then(({ state }) => ({ ...job, state }), () => null))); this.jobs.push(...found.filter((job) => job && job.state !== "failed" && !this.jobs.some(({ id }) => id === job.id))); this.#keep(); for (const { id, state } of this.jobs) if (state === "building") this.#watch(id);
  }
  #finished(job) {
    const text = cut(job.wish, 70); job.state = "done"; this.#keep();
    if (document.hidden) { document.title = "✓ It stands · Anywhere"; document.addEventListener("visibilitychange", () => { document.title = "Anywhere"; }, { once: true }); if (job.notify && Notification.permission === "granted") { const note = new Notification("It stands!", { body: text, icon: "apple-touch-icon.png" }); note.onclick = () => { window.focus(); this.#goTo(job); note.close(); }; } }
    else if (document.body.dataset.view === "place" && this.things.has(job.id) && !this.asking && (this.shown ? this.shown === job.id : this.jobs.length === 1)) { this.#drop(job.id); this.see(job.id); }
  }
  #goTo({ id, lat, lon }) { if (this.jobs.some((one) => one.id === id && one.state === "done")) this.#drop(id); if (document.body.dataset.view === "place" && this.things.has(id)) return this.see(id); this.wanted = id; this.here = null; this.visit(lon, lat); }

  // ---- the line to write in ----

  #draw() {
    const hint = el("span", { className: "hint", ariaHidden: "true" }, HINTS[0]), say = el("textarea", { id: "say", rows: 1, maxLength: 280, ariaLabel: "Say what should stand here, and AI builds it", enterkeyhint: "send", on: { focus: () => this.open(), input: () => { this.#hold(); this.#grow(); }, keydown: (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); $("wish").requestSubmit(); } } } });
    this.hint = hint;
    document.body.append(
      el("form", { id: "wish", on: { submit: (event) => { event.preventDefault(); this.#build(); } } },
        el("div", { className: "more" }, el("p", { className: "ask" }, el("b", {}, "Tap the spot you mean"), " in the view"), el("div", { id: "means", role: "group", ariaLabel: "What you mean" }), el("div", { id: "photo", hidden: true }), el("p", { id: "note", role: "status" })),
        el("div", { className: "line" }, el("span", { html: SPARK, className: "sparks" }), el("label", {}, hint, say), el("input", { id: "pick", type: "file", accept: "image/*", hidden: true, on: { change: ({ target }) => { this.#take_in(target.files[0]); target.value = ""; } } }), el("button", { className: "add", type: "button", ariaLabel: "Add a picture", title: "Add a picture", html: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3.5"/><circle cx="8.6" cy="9.7" r="1.7"/><path d="m4 17 5-4.5 3.5 3 3-2.6 4.7 4.1"/></svg>', on: { click: () => { this.open(); $("pick").click(); } } }), el("button", { className: "go", ariaLabel: "Build it", html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg><span>Build it</span>' }))),
      el("section", { id: "job", hidden: true, ariaLabel: "Your change" }), el("section", { id: "made", hidden: true, ariaLabel: "Made by" }), el("div", { id: "badges" }, el("i", { id: "aim", hidden: true })), el("button", { id: "world", type: "button", hidden: true }), el("aside", { id: "lately", hidden: true, ariaLabel: "What people built lately" }));
    document.querySelector("footer details").append(el("p", {}, "What stands under a face was asked for by a visitor and built by AI, which may be wrong. The words, the name and the spot are public; makers can take their work back on its card. Around your own location, only the rough area (about 1 km) is sent to find what people made there."));
    addEventListener("keydown", (event) => { if (event.key !== "Escape" || (!this.asking && !this.shown)) return; event.stopImmediatePropagation(); if (this.asking) this.close(); else this.#card(null); }, { capture: true });
    addEventListener("pointerdown", ({ target }) => { if (this.asking && !say.value.trim() && target.closest?.(".bar, #world")) this.close(); });
    visualViewport?.addEventListener("resize", () => document.body.style.setProperty("--keys", `${Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop)}px`));
    const form = $("wish"); say.addEventListener("paste", (event) => { const file = [...event.clipboardData.files].find(({ type }) => type.startsWith("image/")); if (file) { event.preventDefault(); this.#take_in(file); } });
    for (const kind of ["dragover", "dragleave", "drop"]) form.addEventListener(kind, (event) => { event.preventDefault(); form.classList.toggle("over", kind === "dragover"); if (kind === "drop") { this.open(); this.#take_in(event.dataTransfer.files[0]); } });
    let turn = 0; setInterval(() => { if (this.asking || say.value || document.hidden || still.matches) return; hint.classList.add("away"); setTimeout(() => { hint.textContent = HINTS[++turn % HINTS.length]; hint.classList.remove("away"); }, 350); }, 4200);
  }
  #grow() {
    const say = $("say"), fit = () => { say.style.height = "auto"; say.style.height = `${Math.min(say.scrollHeight, 110)}px`; }; fit();
    const isFull = !!say.value.trim(); if (isFull !== this.full) setTimeout(fit, 270); this.full = isFull; // the button takes some of the width
    $("wish").classList.toggle("full", isFull); this.#note("");
  }
  /** A picture from the visitor: made smaller right here, which also leaves out where and when it was taken. */
  async #take_in(file) {
    if (!file) return; if (!file.type.startsWith("image/")) return this.#note("Only pictures can be added.", true);
    try { const bitmap = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement("canvas"); canvas.width = Math.round(bitmap.width * k); canvas.height = Math.round(bitmap.height * k); const pen = canvas.getContext("2d"); pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height); this.#attach(canvas.toDataURL("image/jpeg", 0.85)); } catch { this.#note("This picture could not be read. Please try another one.", true); }
  }
  #attach(photo) {
    this.photo = photo; const box = $("photo"); box.hidden = !photo; if (!photo) { box.replaceChildren(); return; }
    box.replaceChildren(el("img", { src: photo, alt: "Your picture" }), el("p", {}, el("b", {}, "Say what to do with it"), " Everybody will see it. Only add what is yours to show, and nobody who would mind."), el("button", { type: "button", ariaLabel: "Remove the picture", on: { click: () => this.#attach(null) } }, "×")); $("say").focus();
  }
  #note(text, isBad = false) { const note = $("note"); note.replaceChildren(...[text || this.#terms()].flat()); note.classList.toggle("bad", isBad); }
  /** The AI cannot be paid any more: everybody is told, before they write or sign in. */
  #empty() { const { empty, opens } = this.rules, at = opens && new Date(opens); return at && at > new Date() ? `${empty.replace(/ Please come back later\.$/, "")} Building opens again on ${at.toLocaleString("en", { weekday: "long", hour: "numeric", minute: "2-digit" })}.` : empty; }
  async #ask_again() { const rules = await api("me").catch(() => null); if (!rules) return; const changed = rules.empty !== this.rules.empty; this.rules = rules; if (changed && this.asking && !this.sending) this.#note("", !!rules.empty); }
  #terms() {
    if (this.rules.empty) return this.#empty(); if (!this.rules.open) return "The world has had enough changes for today. Come back tomorrow!";
    if (!this.me) return ["You sign in with X to build. Everybody will see it, with your name and your words. ", privacy()];
    if (this.mine()) return "Careful: you came here with your own location. Whatever you build is public, and so is the spot.";
    if (this.rules.left === 0) return "That was your share for today. The next one is yours tomorrow.";
    return ["A real building comes out much closer if you add a photo of it. Everybody will see it, as made by ", el("b", {}, `@${this.me.handle}`), ". ", el("button", { type: "button", className: "link", on: { click: () => api("sign-out", {}).then(() => { this.me = null; this.#note(""); }) } }, "Sign out")];
  }

  open(at, again) {
    if (this.asking && !at) return; const onGlobe = document.body.dataset.view !== "place"; if (!onGlobe && !this.made) return; this.#card(null); this.asking = true; this.sought = null; this.pointed = !!again; clearInterval(this.counting); document.body.dataset.wish = "open"; this.#note("", !!this.rules.empty); this.#ask_again(); document.querySelector("#wish .ask").replaceChildren(...(onGlobe ? [el("b", {}, "Anything, anywhere."), " Name a place, or let the AI find one"] : [el("b", {}, "Tap the spot you mean"), " in the view, or name another place"])); if (onGlobe) { $("means").replaceChildren(); return; }
    /* the middle of the view: what was searched for */ const { target } = this.place.controls, point = at ?? [target.x, target.z]; if (!point) return; this.#pick(...point, again);
    if (this.place.distance > 420 && !again) this.made.show({ ...this.#round(...point, 4) }, 0, 1.4, 300); // near enough to see what is meant
  }
  /** A little circle as a site. */
  #round(x, z, reach) { const [lon, lat] = this.made.back(x, z); return { lat, lon, mode: "add", reach, rings: [Array.from({ length: 24 }, (_, i) => this.made.back(x + Math.sin((i / 24) * Math.PI * 2) * reach, z - Math.cos((i / 24) * Math.PI * 2) * reach))] }; }
  close() { clearInterval(this.counting); if (!this.asking) return; this.asking = false; this.turn++; delete document.body.dataset.wish; $("say").blur(); this.made?.mark(null); this.spot = this.chosen = null; this.sites = []; }

  /** Points at a spot: the page tells at once what it knows, the builders add the bigger things around it. */
  async #pick(x, z, again) {
    const turn = ++this.turn, { made, place } = this, [lon, lat] = made.back(x, z); this.spot = [lon, lat]; this.chosen = null; this.sites = []; this.#means();
    made.mark(this.#round(x, z, 4));
    try {
      const seen = await place.ask(x, z); for (const quick of [true, false]) { if (turn !== this.turn) return; const sites = await api("sites", { lat, lon, seen, quick, again }); if (turn !== this.turn) return; this.sites = sites; if (again && quick) this.chosen = sites.find(({ id }) => id === `again-${again}`) ?? null; this.#means(); this.#mark(); }
    } catch (error) { if (turn === this.turn && !this.sites.length) this.#note(error.message, true); }
  }
  #mark() { const site = this.chosen ?? this.sites.find(({ mode }) => mode === "replace") ?? this.sites.find(({ reach }) => reach === 9); if (site) this.made.mark(site); }
  #means() {
    const chip = (text, site) => el("button", { type: "button", ariaPressed: String((this.chosen?.id ?? null) === (site?.id ?? null)), title: text, on: { click: () => { this.#hold(); this.pointed = true; this.chosen = site; this.#means(); this.#mark(); if (site) this.made.show(site, 0, 1.2, site.mode === "add" ? 60 : 0); } } }, site ? "" : el("span", { html: SPARK, className: "sparks" }), cut(text, 30));
    $("means").replaceChildren(chip("AI picks the size"), ...this.sites.map((site) => chip(site.label, site)));
  }
  /** While something is being asked for, a tap in the view picks the spot. */
  #taps(place) {
    const canvas = place.renderer.domElement; let down = null;
    canvas.addEventListener("pointerdown", ({ clientX, clientY, button, isPrimary }) => { down = isPrimary && !button ? [clientX, clientY, performance.now()] : null; });
    canvas.addEventListener("pointerup", ({ clientX, clientY }) => {
      if (!down || Math.hypot(clientX - down[0], clientY - down[1]) > 7 || performance.now() - down[2] > 600) return; const point = this.made?.spot(clientX, clientY); if (!point) return;
      if (this.asking) { this.#hold(); this.pointed = true; return this.#pick(...point); }
      const hit = [...this.things.values()].filter(({ one, parts }) => parts && inside(this.made.ring(one), ...point)).sort((a, b) => a.one.reach - b.one.reach)[0]; if (hit) this.see(hit.one.id, false); else this.#card(null);
    });
  }
  /** Heights around each spot that may be meant. */
  #grounds() {
    const { place, made } = this, done = new Map(); for (const site of this.chosen ? [this.chosen] : this.sites) { const key = `${site.lat},${site.lon}`, had = done.get(key); if (had) { had.of.push(site.id); continue; } const [sx, sz] = made.at(site.lon, site.lat), zero = place.heightAt(sx, sz), heights = []; for (let j = 0; j < 81; j++) for (let i = 0; i < 81; i++) heights.push(Math.round((place.heightAt(sx + (i - 40) * 8, sz + (j - 40) * 8) - zero) * 100) / 100); done.set(key, { of: [site.id], heights }); } return [...done.values()];
  }
  async #build() {
    const wish = $("say").value.replace(/\s+/g, " ").trim(); if (!this.asking) { $("say").focus(); return; }
    if ([...wish].length < 3) { this.#note("Say in a few words what should be here."); return $("say").focus(); }
    if (this.rules.empty) { await this.#ask_again(); if (this.rules.empty) return this.#note(this.#empty(), true); }
    const onGlobe = document.body.dataset.view !== "place"; clearInterval(this.counting);
    if (!this.me) { store.set(sessionStorage, DRAFT, { photo: this.photo, wish, ...(!onGlobe && { spot: this.spot, lon: this.place.lon, lat: this.place.lat, mine: this.mine() }) }); location.href = "/api/sign-in?next=/anywhere/?resume"; return; }
    if (this.sending) return; if (!this.chosen && this.sought !== wish && (!this.pointed || this.things.size)) { if (!(await this.#find(wish, onGlobe))) return; }
    if (!this.sites.length) return this.#note("One moment, still looking at the spot…"); this.sending = true; $("wish").classList.add("sending"); this.#note("Reading your wish…");
    try {
      const one = await api("made", { site: this.chosen?.id, could: this.sites.map(({ id }) => id), wish, where: $("title").textContent, grounds: this.#grounds(), photo: this.photo ?? undefined }), { usual, ...rest } = one; if (this.rules.left) this.rules.left--;
      $("say").value = ""; this.#attach(null); this.#grow(); this.close(); this.sought = null; this.jobs.push({ ...rest, usual, state: "building", line: "Looking for photographs" }); this.#keep(); await this.#add(rest); this.made.show(rest, rest.mode === "replace" ? 20 : 4);
    } catch (error) { if (error.status === 401) this.me = null; this.#note(error.message, true); } finally { this.sending = false; $("wish").classList.remove("sending"); }
  }

  /** No spot was pointed at: the AI knows where such a thing belongs. True if that is right here. */
  async #find(wish, onGlobe) {
    this.sending = true; $("wish").classList.add("sending"); this.#note("Finding the right place for it…"); let found;
    try { found = await api("where", { wish, photo: !!this.photo, around: onGlobe ? [] : this.#around(), view: onGlobe ? null : { lat: this.place.lat, lon: this.place.lon, title: $("title").textContent } }); } catch (error) { if (error.status === 401) this.me = null; this.#note(error.message, true); return false; } finally { this.sending = false; $("wish").classList.remove("sending"); }
    if (!this.asking || $("say").value.replace(/\s+/g, " ").trim() !== wish) return false;
    if (found.gone) { this.close(); this.#goTo({ id: found.gone, lat: found.lat, lon: found.lon }); this.say(found.mine ? "This one is yours: “Take it back” removes it." : "Only its maker can take it away. You can ask to change it into something else.", 9); return false; }
    const old = this.things.get(found.change)?.one; if (old && !onGlobe) { this.sought = wish; this.open(this.made.at(old.lon, old.lat), old.id); this.#soon(found); return false; }
    if (!found.change && !onGlobe && (found.here || this.pointed)) { this.sought = wish; const beside = !this.pointed && this.#beside(); if (!beside) return (this.pointed = true); this.#pick(...beside.at); this.#soon({ title: `Next to “${cut(beside.one.wish, 40)}”`, why: found.why }); return false; }
    this.draft = { wish, photo: this.photo, spot: [found.lon, found.lat], found }; this.close(); this.here = null; this.visit(found.lon, found.lat); this.say(found.title ? `Off to ${found.title}` : "Off we go", 9); return false;
  }
  /** What people made here, as the visitor sees it: what is in view first, then the nearest. */
  #around() {
    const { target } = this.place.controls; return [...this.things.values()].filter(({ one }) => one.state === "done").map(({ one }) => { const [x, z] = this.made.at(one.lon, one.lat), at = this.place.project(x, z, 2), isSeen = at && at[0] > 0 && at[1] > 0 && at[0] < innerWidth && at[1] < innerHeight; return { id: one.id, far: Math.hypot(x - target.x, z - target.z) + (isSeen ? 0 : 1e5) }; }).sort((a, b) => a.far - b.far).slice(0, 24).map(({ id }) => id);
  }
  /** Something new must not push away what somebody made in the middle of the view: a free spot next to it, seen from here on the right if possible. */
  #beside() {
    const [x, z] = this.made.at(...this.spot), around = [...this.things.values()].map(({ one }) => ({ one, at: this.made.at(one.lon, one.lat) })), off = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz), under = around.filter(({ one, at }) => one.mode === "add" && one.reach < 30 && off(at, [x, z]) < one.reach + 7).sort((a, b) => off(a.at, [x, z]) - off(b.at, [x, z]))[0]; if (!under) return null;
    const { position, target } = { position: this.place.camera.position, target: this.place.controls.target }, right = Math.atan2(target.x - position.x, -(target.z - position.z)) + Math.PI / 2, far = under.one.reach + 13;
    for (const turn of [0, 1, -1, 2, 6, 3, 5, 4]) for (const more of [0, 8]) { const angle = right + (turn * Math.PI) / 4, at = [under.at[0] + Math.sin(angle) * (far + more), under.at[1] - Math.cos(angle) * (far + more)]; if (this.place.roofAt(...at, true) < 1.5 && around.every((other) => off(other.at, at) > Math.min(other.one.reach, 30) + 9)) return { one: under.one, at }; }
    return null;
  }
  /** At the place that the AI has found: a few seconds to say no, then it begins. */
  #soon(found) {
    let left = 9; this.say(""); this.sought = $("say").value.replace(/\s+/g, " ").trim(); const old = this.things.get(found.change); if (old) this.made.show(old.one, this.made.solids.get(old.one.id)?.tall ?? 0); const wait = el("button", { type: "button", className: "link", on: { click: () => { this.#hold(); this.pointed = true; this.#note("Take your time: tap the spot you mean, then press Build it."); } } }, "Wait");
    const tell = () => { if (!this.asking) return clearInterval(this.counting); if ((found.change ? !this.chosen && this.sites.length < 2 : !this.sites.length) && left < 4) left = 4; /* the map may be slow */ if (left <= 0) { clearInterval(this.counting); this.pointed = true; this.#build(); return; } this.#note([el("b", {}, `${found.title || "Here"}. `), found.why, el("br"), `The builders start in ${left} s. `, wait]); left--; };
    clearInterval(this.counting); tell(); this.counting = setInterval(tell, 1000);
  }
  #hold() { if (this.counting) { clearInterval(this.counting); this.counting = null; this.#note(""); } }

  // ---- while it is being built ----

  #tick() {
    let isNews = false; for (const job of this.jobs) {
      const row = $("job").querySelector(`[data-id="${job.id}"]`); if (job.state !== "building" || !row) continue; const seconds = (Date.now() - job.asked) / 1000; row.querySelector("time").textContent = clock(seconds); row.style.setProperty("--done", (1 - Math.exp((-1.9 * seconds) / job.usual)).toFixed(3)); if (seconds > LONG && job === this.job && !$("job").querySelector(".long p")) isNews = true;
    } if (isNews) this.#status();
  }
  /** Stops one's own build, at the second press. */
  #stopper(id, text, className = "link") {
    const button = el("button", { type: "button", className, ariaLabel: text, title: text, on: { click: async (event) => {
      event.stopPropagation(); if (!button.classList.contains("sure")) { button.classList.add("sure"); button.textContent = "Stop it?"; setTimeout(() => { button.classList.remove("sure"); button.textContent = className === "link" ? text : "×"; }, 5000); return; }
      button.disabled = true; try { const { back } = await api(`made/${id}/build`, null, "DELETE"); this.watched.get(id)?.stop.abort(); this.watched.delete(id); if (this.jobs.some((one) => one.id === id) || this.things.has(id)) this.#hear(id, { kind: "failed", stopped: true, back }); } catch (error) { button.disabled = false; this.say(error.message, 5); }
    } } }, className === "link" ? text : "×"); return button;
  }
  /** All that this visitor has asked for: one line each, and below what to do meanwhile. */
  #status() {
    const box = $("job"), { jobs, job } = this, working = jobs.filter(({ state }) => state === "building"), isSmall = !!job && !this.unfolded && (document.body.dataset.view !== "place" || !working.length); document.body.dataset.job = !job || isSmall ? "" : working.length ? "building" : "done"; box.hidden = !job; box.classList.toggle("small", isSmall); if (!job) { this.unfolded = false; return box.replaceChildren(); }
    if (isSmall) { // on the globe the works of everybody come first: one's own are one line, until they are asked for
      const done = jobs.length - working.length, say = working.length ? `${working.length} being built${done ? `, ${done} finished` : ""}` : done === 1 ? "It stands!" : `${done} of yours are finished`, looks = `small ${say}`; if (box.dataset.looks === looks) return; box.dataset.looks = looks;
      box.replaceChildren(el("button", { type: "button", className: "pill", on: { click: () => { if (jobs.length === 1 && done) return this.#goTo(job); this.unfolded = true; this.#status(); } } }, el("span", { className: working.length ? "ring" : "ring done", html: SPARK }), el("b", {}, say), el("span", { className: "see" }, jobs.length === 1 && done ? "See it" : "Show"))); return;
    }
    const list = jobs.slice().sort((a, b) => (a.state === "done") - (b.state === "done") || b.asked - a.asked), seconds = (Date.now() - job.asked) / 1000, isLong = working.length && (job.usual > LONG || seconds > LONG), isTold = working.every(({ notify }) => notify), looks = JSON.stringify([list.map(({ id, state }) => [id, state]), isLong, isTold, !!this.unfolded]), lineOf = ({ state, line }) => (state === "done" ? "It stands!" : line || "Working on it");
    if (box.dataset.looks === looks && box.firstChild) { for (const one of list) box.querySelector(`[data-id="${one.id}"] .step`).textContent = lineOf(one); return; } box.dataset.looks = looks;
    const ask = async () => { const allowed = "Notification" in window && (await Notification.requestPermission()) === "granted"; if (!allowed) return this.say("This browser does not allow notifications here. Keep the tab open: its title will tell.", 6); for (const one of working) one.notify = true; this.#keep(); };
    const row = (one) => { const isDone = one.state === "done"; return el("div", { className: `row${isDone ? " done" : ""}`, "data-id": one.id }, el("button", { className: "what", type: "button", title: "Go there", on: { click: () => this.#goTo(one) } }, el("span", { className: "ring", html: SPARK }), el("span", { className: "words" }, el("b", {}, cut(one.wish, 64)), el("span", { className: "step" }, lineOf(one))), isDone ? el("span", { className: "see" }, "See it") : el("time", {}, clock((Date.now() - one.asked) / 1000))), isDone ? el("button", { type: "button", className: "stop", ariaLabel: "Put away", title: "Put away", on: { click: () => this.#drop(one.id) } }, "×") : this.#stopper(one.id, "Stop building this", "stop")); };
    const text = `“${cut(job.wish, 120)}”${job.place ? `, in ${job.place}` : ""}. I just asked for this on a 3D Earth that we all build with words.${this.rules.answers ? `\n\n@${this.rules.bot} tell me when it stands!` : ""}`, { scrollTop = 0 } = box.querySelector(".rows") ?? {};
    box.replaceChildren(el("div", { className: "in" }, el("div", { className: "rows" }, ...list.map(row)), el("div", { className: "long" },
      isLong ? el("p", {}, `Good work takes about ${Math.max(3, Math.round(job.usual / 60))} minutes. You can close this page.`) : "", el("div", { className: "buttons" },
        el("button", { type: "button", className: "x", on: { click: () => { this.open(); $("say").focus(); } } }, working.length ? "Build something else meanwhile" : "Build something else"),
        this.unfolded ? el("button", { type: "button", on: { click: () => { this.unfolded = false; this.#status(); } } }, "Hide") : "",
        ...(isLong ? [el("button", { type: "button", on: { click: () => shareX(text, `${this.rules.site}/anywhere/made/${job.id}`) } }, this.rules.answers ? "Post on X, hear back" : "Post on X"), isTold ? el("span", { className: "set" }, "This browser will tell you ✓") : el("button", { type: "button", on: { click: ask } }, "Tell me here")] : [])))));
    box.querySelector(".rows").scrollTop = scrollTop; this.#tick();
  }

  // ---- who made it ----

  /** Goes to a thing and opens its card. */
  see(id, go = true) { const thing = this.things.get(id); if (!thing) return; if (go) this.made.show(thing.one, this.made.solids.get(id)?.tall ?? 0); this.#card(thing); }
  #card(thing) {
    const box = $("made"); this.shown = thing?.one.id ?? null; document.body.dataset.card = thing ? "open" : ""; box.hidden = !thing; if (!thing) return box.replaceChildren();
    const { one } = thing, url = `${this.rules.site}/anywhere/made/${one.id}`, isMine = this.me?.id === one.by.id, building = one.state === "building";
    const like = el("button", { type: "button", className: "like", ariaPressed: String(one.liked), ariaLabel: "Like", html: HEART, on: { click: async () => { if (!this.me) { const next = `/api/sign-in?next=${encodeURIComponent(`/anywhere/?made=${one.id}#${one.lat.toFixed(5)},${one.lon.toFixed(5)}`)}`; box.querySelector(".ask-in")?.remove(); like.parentElement.after(el("p", { className: "ask-in" }, el("a", { className: "link", href: next }, "Sign in with X"), " to like things. ", privacy())); return; } try { Object.assign(one, await api(`made/${one.id}/like`, {})); like.ariaPressed = String(one.liked); like.lastChild.textContent = one.likes || "Like"; } catch (error) { this.say(error.message, 5); } } } }, el("span", {}, one.likes || "Like"));
    const copy = el("button", { type: "button", on: { click: () => navigator.clipboard.writeText(url).then(() => { copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy link"; }, 1600); }, () => this.say(url, 9)) } }, "Copy link");
    const back = isMine && !building && el("button", { type: "button", className: "link", on: { click: async () => { if (!back.classList.contains("sure")) { back.classList.add("sure"); back.textContent = "Take it back for good?"; return; } try { await api(`made/${one.id}`, null, "DELETE"); this.#card(null); this.here = null; this.visit(this.place.lon, this.place.lat, { stay: true, share: !this.mine(), mine: this.mine() }); } catch (error) { this.say(error.message, 5); } } } }, "Take it back");
    box.replaceChildren(
      el("button", { type: "button", className: "close", ariaLabel: "Close", on: { click: () => this.#card(null) } }, "×"),
      el("a", { className: "by", href: `https://x.com/${one.by.handle}`, target: "_blank", rel: "noopener nofollow" }, face(one.by), el("span", {}, el("b", {}, one.by.name), el("small", {}, `@${one.by.handle} · ${ago(one.asked)}`))),
      el("p", { className: "said" }, one.wish),
      building ? el("p", { className: "now" }, thing.line || "Being built right now") : el("div", { className: "buttons" }, like, el("button", { type: "button", className: "x", on: { click: () => shareX(isMine ? `I made this with words: “${cut(one.wish, 130)}”${one.place ? `, in ${one.place}` : ""}. It stands on a 3D Earth that we all build.` : `“${cut(one.wish, 130)}”, made by @${one.by.handle} on a 3D Earth that we all build with words.`, url) } }, "Share on X"), copy),
      el("div", { className: "before" }), el("p", { className: "foot" }, building ? (isMine ? this.#stopper(one.id, "Stop building this") : null) : el("button", { type: "button", className: "link", on: { click: () => { this.open(this.made.at(one.lon, one.lat), one.id); $("say").focus(); } } }, "Change it again"), back || null, !isMine && !building && el("button", { type: "button", className: "link", on: { click: async ({ target }) => { if (!this.me) return this.say("Sign in with X to report something.", 5); if (!target.classList.contains("sure")) { target.classList.add("sure"); target.textContent = "Should this not be public?"; return; } try { const { hidden } = await api(`made/${one.id}/report`, {}); target.replaceWith("Thank you, noted"); if (hidden) { this.#card(null); this.#take(one.id); } } catch (error) { this.say(error.message, 5); } } } }, "Report")));
    if (!building) api(`made/${one.id}/history`).then((list) => {
      if (this.shown !== one.id || list.length < 2) return;
      box.querySelector(".before").append(el("small", {}, `${list.length} versions of this spot`), el("div", { className: "versions" }, ...list.map((other) => el("button", { type: "button", title: `@${other.by.handle}: ${other.wish}`, ariaPressed: String(other.id === one.id), on: { click: async () => { if (other.id === one.id) return; const next = await this.#add(other); this.#take(one.id); this.#card(next); } } }, el("img", { src: `/api/made/${other.id}/picture.jpg`, alt: cut(other.wish, 60), loading: "lazy" })))));
    }).catch(() => {});
  }

  #badge(id) { this.badges.get(id)?.remove(); this.badges.delete(id); }
  /** The faces of the makers float over what they made. */
  #follow() {
    const about = this.things.get(this.shown ?? this.job?.id), tower = about && !this.asking && (this.made.solids.get(about.one.id)?.tall ?? 0) > about.one.reach * 0.35, wanted = innerWidth <= 860 && (this.asking || this.shown || this.job) ? (tower ? 0.02 : 0.17) : 0; this.up = Math.abs(wanted - (this.up ?? 0)) < 0.002 ? wanted : this.up + (wanted - this.up) * 0.14; // on a phone the card hides the lower half, so the middle moves up
    const { camera } = this.place ?? {}; if (camera && (this.up || camera.view?.enabled)) { if (this.up) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * this.up, innerWidth, innerHeight); else camera.clearViewOffset(); }
    if (!this.made || this.place.id !== this.here) return; const aim = $("aim"), spot = this.asking && this.spot && this.place.project(...this.made.at(...this.spot), this.chosen?.mode === "replace" || (!this.chosen && this.sites[0]?.mode === "replace") ? this.place.roofAt(...this.made.at(...this.spot), true) : 1); aim.hidden = !spot; if (spot) aim.style.transform = `translate(${spot[0].toFixed(1)}px, ${spot[1].toFixed(1)}px)`;
    const { x, z } = this.place.camera.position, away = document.body.dataset.wish === "open", list = away ? [] : [...this.things.values()].map((thing) => { const [tx, tz] = this.made.at(thing.one.lon, thing.one.lat); return { thing, tx, tz, far: Math.hypot(tx - x, tz - z) }; }).filter(({ far, thing }) => far < 1500 && thing.one.id !== this.shown).sort((a, b) => a.far - b.far).slice(0, 24), seen = new Set();
    for (const { thing, tx, tz, far } of list) {
      const { one } = thing, tall = this.made.solids.get(one.id)?.tall ?? 0, at = this.place.project(tx, tz, tall + 3 + far * 0.012); if (!at || at[0] < 10 || at[1] < 116 || at[0] > innerWidth - 10 || at[1] > innerHeight - 20) continue;
      let badge = this.badges.get(one.id); if (!badge) { badge = el("button", { type: "button", className: `badge ${one.state}`, title: `@${one.by.handle}: ${one.wish}`, ariaLabel: `Made by ${one.by.name}: ${one.wish}`, on: { click: () => this.see(one.id) } }, face(one.by)); this.badges.set(one.id, badge); $("badges").append(badge); }
      badge.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) scale(${Math.max(0.6, Math.min(1, 320 / far + 0.35)).toFixed(3)})`; badge.style.zIndex = Math.round(5000 - far); badge.hidden = false; seen.add(one.id);
    }
    for (const [id, badge] of this.badges) if (!seen.has(id)) badge.hidden = true;
  }

  // ---- the whole Earth ----

  async #world() {
    const world = await api("world").catch(() => null); if (!world) return; this.world = world;
    this.pins.set(world.made);
    const box = $("world"), { latest, loved = [], changes, people } = world, lately = $("lately"), tour = [...new Map(Array.from({ length: 12 }, (_, i) => [loved[i], latest[i]]).flat().filter(Boolean).map((one) => [one.id, one])).values()].slice(0, 12); lately.hidden = !tour.length; box.hidden = !!tour.length; clearInterval(this.telling);
    const lively = () => { const is = !!tour.length && this.globe.getZoom() < this.globe.wholeGlobe() + 0.7; const was = document.body.classList.contains("lively"); document.body.classList.toggle("lively", is); if (!is) this.#feature(null); else if (!was) this.tell?.(); }; this.lively = lively; lively(); if (!this.watching) { this.watching = true; this.globe.on("zoomend", () => this.lively()); }
    if (!tour.length) { box.replaceChildren(el("span", { html: SPARK, className: "sparks" }), el("span", { className: "words" }, el("b", {}, "Nobody has changed the world yet"), el("span", {}, "Say what should stand where"))); return; }
    const cards = tour.map((one) => el("button", { type: "button", className: "late", on: { click: () => this.#goTo(one) } }, face(one.by), el("span", { className: "words" }, el("b", {}, one.by.name), el("span", { className: "quote" }, `“${cut(one.wish, 90)}”`), el("small", {}, [one.place && cut(one.place, 34), ago(one.finished ?? one.asked), one.likes ? `♥ ${one.likes}` : ""].filter(Boolean).join(" · "))), el("img", { src: `/api/made/${one.id}/thumb.jpg`, alt: "", loading: "lazy", on: { error: ({ target }) => target.remove() } })));
    const stack = el("div", { className: "stack" }); lately.replaceChildren(el("p", { className: "sum" }, el("b", {}, String(changes)), ` ${changes === 1 ? "thing" : "things"} built with words`, el("br"), ` by ${people} ${people === 1 ? "person" : "people"}`), stack);
    let turn = Math.max(0, tour.findIndex(({ id }) => id === this.featured?.one.id)); // the world is asked again now and then: the tour goes on where it was
    const tell = () => {
      if (document.hidden || this.asking || document.body.dataset.view !== "globe" || !document.body.classList.contains("lively") || document.querySelector(".feature:hover, .feature:focus-within")) return;
      const one = tour[turn % tour.length]; stack.replaceChildren(...[...new Set([0, 1, 2].map((k) => (turn + k) % tour.length))].map((k) => cards[k])); this.#feature(one); turn++;
    };
    this.tell = tell; tell(); this.telling = setInterval(tell, 8500);
  }
  /** One work after the other is presented right where it stands: the Earth turns to it, and its card opens over the spot. */
  #feature(one) {
    const before = this.featured; if (before && one && before.one.id === one.id) return; clearTimeout(this.opening); this.featured = null; if (before) { before.element.classList.add("going"); setTimeout(() => before.marker?.remove(), 300); } this.pins.show(one?.id); if (!one) return;
    const count = el("span", {}, String(one.likes || "")), like = el("button", { type: "button", className: "like", ariaPressed: String(!!one.liked), ariaLabel: "Like", title: "Like", html: HEART, on: { click: async () => { if (!this.me) { if (like.classList.contains("sure")) location.href = `/api/sign-in?next=${encodeURIComponent("/anywhere/")}`; like.classList.add("sure"); count.textContent = "Sign in with X"; return; } try { Object.assign(one, await api(`made/${one.id}/like`, {})); like.ariaPressed = String(one.liked); count.textContent = one.likes || ""; } catch (error) { this.say(error.message, 5); } } } }, count);
    const element = el("article", { className: "feature" }, el("div", { className: "in" }, el("button", { type: "button", className: "scene", ariaLabel: `Go to “${one.wish}”`, on: { click: () => this.#goTo(one) } }, el("img", { src: `/api/made/${one.id}/picture.jpg`, alt: "", on: { error: ({ target }) => target.remove() } }), el("span", { className: "go" }, "Visit")), el("div", { className: "text" }, el("p", {}, `“${cut(one.wish, 84)}”`), el("div", { className: "who" }, face(one.by), el("span", { className: "words" }, el("b", {}, one.by.name), el("span", {}, one.place ? cut(one.place, 30) : ago(one.finished ?? one.asked))), like))));
    for (const kind of ["click", "pointerdown", "mousedown", "touchstart", "touchend", "dblclick"]) element.addEventListener(kind, (event) => event.stopPropagation(), { passive: true });
    const entry = { one, element, marker: null }; this.featured = entry; const isTurning = this.globe.turnTo(one.lon, one.lat); this.opening = setTimeout(() => { if (this.featured === entry) entry.marker = this.pins.over(element, one); }, isTurning ? 2150 : 250);
  }
}
