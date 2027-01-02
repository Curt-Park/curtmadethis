import { clockText, dayStrip } from "./daylight.js";
import { makeGlobe } from "./globe.js";
import { Loader } from "./loader.js";
import { mapDistance, Place } from "./place.js";

const $ = (id) => document.getElementById(id), { body } = document;
const globe = makeGlobe($("globe")), ARRIVAL = { zoom: 16.1, pitch: 60, bearing: -24 };
const dawn = $("dawn"), rise = () => { dawn.classList.add("gone"); setTimeout(() => dawn.remove(), 600); };
if (location.hash) dawn.remove(); else { globe.once("idle", rise); globe.once("movestart", rise); setTimeout(rise, 8000); }
const wanted = new URLSearchParams(location.search);
let workshop, place, trip = 0, isMine = false, address = "", busy = false;

const say = (text, seconds) => { $("message").textContent = text; clearTimeout(say.timer); if (seconds) say.timer = setTimeout(() => say(""), seconds * 1000); };

const card = $("building"), loader = new Loader($("town"), (done) => card.style.setProperty("--done", done.toFixed(3)));
/** The little town that grows while a place loads. */
function showLoader(isOn) {
  clearTimeout(showLoader.timer);
  if (isOn) { card.hidden = false; card.classList.remove("leaving"); loader.start(); }
  else if (!card.hidden) { card.classList.add("leaving"); showLoader.timer = setTimeout(() => { card.hidden = true; loader.stop(); }, 450); }
}

/** Flies to a point and builds it. `share`: put it in the address; never done for the visitor's own location. */
async function visit(lon, lat, { share = true, mine = false, fly = true, stay = false } = {}) {
  if (Math.abs(lat) > 84) return say("The map ends near the poles. Try a little further from them.", 4);
  const number = ++trip;
  try { place ??= createPlace(); } catch (error) { console.error(error); return say("This browser cannot draw 3D. Try another one, or turn on hardware acceleration."); }
  if (body.dataset.view === "place") leave();
  globe.rest();
  isMine = mine;
  busy = true;
  address = share ? `${location.pathname}#${lat.toFixed(5)},${lon.toFixed(5)}` : "";
  $("pin").hidden = true;
  $("title").textContent = "";
  history.replaceState(null, "", address || location.pathname);
  const ready = new Promise((resolve, reject) => {
    place.addEventListener("ready", resolve, { once: true });
    place.addEventListener("failed", ({ detail }) => reject(new Error(detail)), { once: true });
  });
  ready.catch(() => {});
  place.open(lon, lat);
  say("");
  showLoader(true);
  if (stay) return arrive(number, ready);
  const far = globe.getZoom() < 9, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const landing = new Promise((resolve) => globe.once("moveend", resolve));
  if (fly && !still) globe.flyTo({ center: [lon, lat], ...ARRIVAL, duration: far ? 4200 : 2200, curve: 1.5, essential: true });
  else globe.jumpTo({ center: [lon, lat], ...ARRIVAL });
  await landing;
  return arrive(number, ready, true);
}

async function arrive(number, ready, greet = false) {
  try { await ready; } catch (error) {
    if (number !== trip) return;
    busy = false;
    showLoader(false);
    console.error(error);
    return say(navigator.onLine ? "A map service did not answer. Please try again." : "You are offline.", 6);
  }
  if (number !== trip) return;
  busy = false;
  showLoader(false);
  const { lat, lon } = place;
  $("title").textContent = place.title || `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}`;
  approach(); // unless the visitor has zoomed out again while waiting
  if (greet && body.dataset.view === "place") place.greet();
  workshop?.arrive(place);
}

const mapView = () => { const { lng: lon, lat } = globe.getCenter(); return { lon, lat, zoom: globe.getZoom(), pitch: globe.getPitch(), bearing: globe.getBearing() }; };

/** From the flat map into the 3D view, looking at the same spot from the same side. */
function enter() {
  body.dataset.view = "place";
  globe.stop();
  place.matchMap(mapView());
  place.start();
  history.replaceState(null, "", address || location.pathname);
}

function approach() { // zooming in by hand is enough: no click needed
  if (busy || body.dataset.view === "place") return;
  const view = mapView();
  const height = mapDistance(view), edge = place?.quality.band[1] ?? 6200;
  if (place?.covers(view)) { if (height < edge * 0.985) enter(); }
  else if (height < edge * 1.5) visit(((((view.lon + 180) % 360) + 360) % 360) - 180, view.lat, { stay: true });
}
globe.on("zoom", approach);
globe.on("moveend", approach);

function createPlace() {
  const created = new Place($("place"));
  created.addEventListener("frame", () => {
    const at = isMine && created.project(0, 0, 1);
    $("pin").hidden = !at;
    if (at) $("pin").style.transform = `translate(${at[0]}px, ${at[1]}px)`;
    if (created.opacity < 1) globe.jumpTo(flat(created.mapView)); // the map follows underneath while both are visible
    if (created.away >= 1) leave(created.lifting && globe.wholeGlobe());
  });
  created.addEventListener("hour", () => showHour(created));
  created.addEventListener("progress", ({ detail }) => { loader.progress = detail; });
  Object.assign(window, { place: created, globeMap: globe }); // for looking around in the console
  return created;
}

const flat = ({ pitch, ...view }) => ({ ...view, pitch: Math.min(pitch, globe.getMaxPitch()) });

/** Back to the flat map: at the same view, or on to `zoom`. */
function leave(zoom) {
  body.dataset.view = "globe";
  $("pin").hidden = true;
  busy = true; // these moves are ours, not the visitor's
  globe.jumpTo(flat(place.mapView));
  place.stop();
  history.replaceState(null, "", location.pathname);
  if (zoom) return wholeGlobe();
  busy = false;
}

/** Out to the whole globe, from wherever the visitor is. */
function wholeGlobe() {
  if (body.dataset.view === "place") return place.lift(); // climbs first; `leave` brings us back here
  const number = ++trip; // forget a place that is still loading
  busy = true;
  showLoader(false);
  say("");
  history.replaceState(null, "", location.pathname);
  globe.rest();
  globe.flyTo({ zoom: globe.wholeGlobe(), pitch: 0, bearing: 0, duration: 2600, easing: (t) => 1 - (1 - t) ** 3 });
  globe.once("moveend", () => { if (number === trip) busy = false; });
}

globe.on("click", ({ lngLat }) => { $("results").replaceChildren(); visit(lngLat.wrap().lng, lngLat.lat); });
$("back").addEventListener("click", wholeGlobe);

$("here").addEventListener("click", () => {
  if (!navigator.geolocation) return say("This browser does not share its location.", 5);
  $("here").disabled = true;
  say("Finding you…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => { $("here").disabled = false; visit(coords.longitude, coords.latitude, { share: false, mine: true }); },
    ({ code }) => { $("here").disabled = false; say(code === 1 ? "Location is blocked for this site. Allow it in the browser, or search for your street." : "Your location could not be found. Search for your street instead.", 7); },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
  );
});

$("search").addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = $("query").value.trim();
  if (!query) return;
  say("Searching…");
  try {
    const response = await fetch(`https://photon.komoot.io/api/?limit=5&q=${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error(response.status);
    const { features } = await response.json();
    say(features.length ? "" : `Nothing found for “${query}”.`, 4);
    $("results").replaceChildren(...features.map(({ geometry: { coordinates: [lon, lat] }, properties }) => {
      const item = document.createElement("li"), button = document.createElement("button"), more = document.createElement("small");
      const name = properties.name ?? [properties.street, properties.housenumber].filter(Boolean).join(" ");
      button.type = "button";
      button.textContent = name;
      more.textContent = [...new Set([properties.city, properties.state, properties.country])].filter((part) => part && part !== name).join(", ");
      button.append(more);
      button.addEventListener("click", () => { $("results").replaceChildren(); $("query").value = name; $("query").blur(); visit(lon, lat); });
      item.append(button);
      return item;
    }));
  } catch { say("Search is not answering. You can still click the globe.", 5); }
});
// The camera: a stick to push, three ready-made angles, and the arrow keys.
const stick = $("stick"), held = new Set();
const push = (x, y) => { const length = Math.max(1, Math.hypot(x, y)); x /= length; y /= length; stick.style.setProperty("--x", `${x * 29}px`); stick.style.setProperty("--y", `${y * 29}px`); place?.steer(x * Math.abs(x) ** 0.5, -y * Math.abs(y) ** 0.5); };
const drag = ({ clientX, clientY }) => { const { left, top, width } = stick.getBoundingClientRect(), reach = width * 0.32; push((clientX - left - width / 2) / reach, (clientY - top - width / 2) / reach); };
stick.addEventListener("pointerdown", (event) => { event.preventDefault(); stick.focus({ preventScroll: true, focusVisible: false }); stick.setPointerCapture(event.pointerId); stick.classList.add("held"); drag(event); });
stick.addEventListener("pointermove", (event) => { if (stick.classList.contains("held")) drag(event); });
for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) stick.addEventListener(end, () => { stick.classList.remove("held"); push(0, 0); });
for (const button of document.querySelectorAll("[data-angle]")) button.addEventListener("click", () => place?.angleTo(button.dataset.angle));
// The time of day: a slider over the colours that the sky has here.
$("hour").addEventListener("input", () => place?.setHour(Number($("hour").value)));
function showHour({ hour, lat }) {
  if (document.activeElement !== $("hour") || Number($("hour").value) !== hour) $("hour").value = hour;
  $("time").textContent = clockText(hour);
  $("hour").setAttribute("aria-valuetext", clockText(hour));
  if (lat !== showHour.lat) $("hour").style.setProperty("--day", dayStrip((showHour.lat = lat)));
}
const steerByKeys = () => push(held.has("ArrowRight") - held.has("ArrowLeft"), held.has("ArrowDown") - held.has("ArrowUp"));
addEventListener("keydown", (event) => { if (!event.key.startsWith("Arrow") || body.dataset.view !== "place" || event.target.matches?.("input, summary") || event.metaKey || event.ctrlKey || event.altKey) return; event.preventDefault(); held.add(event.key); steerByKeys(); });
addEventListener("keyup", ({ key }) => { if (held.delete(key)) steerByKeys(); });
addEventListener("blur", () => { held.clear(); push(0, 0); });

$("query").addEventListener("input", () => $("results").replaceChildren());
addEventListener("keydown", ({ key }) => { if (key === "Escape") $("results").childElementCount ? $("results").replaceChildren() : wholeGlobe(); });

const fromAddress = () => {
  const [lat, lon] = location.hash.slice(1).split(",").map(Number);
  if (location.hash && Math.abs(lat) <= 84 && Math.abs(lon) <= 180) visit(lon, lat, { fly: false });
};
addEventListener("hashchange", fromAddress);
fromAddress();

// Changing the world with words, wherever the builders are at home.
if (!wanted.has("bare")) fetch("/api/me").then(async (answer) => {
  if (!answer.ok || !answer.headers.get("content-type")?.includes("json")) return;
  const me = await answer.json(), [{ Workshop }] = await Promise.all([import("./workshop.js"), new Promise((resolve) => document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "workshop.css", onload: resolve, onerror: resolve })))]);
  workshop = new Workshop({ me, globe, visit, say, wanted, mine: () => isMine });
  if (place?.own && !busy) workshop.arrive(place);
}).catch((error) => console.warn("No builders here:", error));
