// What people made, on the globe: a little picture of each thing with the face of its maker. What lies close together becomes one pin with a number.
import { Marker } from "./vendor/maplibre-gl.mjs";

const NEAR = 62, MOST = 70, RAD = Math.PI / 180;
/** `pick(one)`: somebody wants to see it. `face(person)`: a round picture of a person. */
export class Pins {
  pins = new Map(); list = []; drawn = null;
  constructor(globe, pick, face) { Object.assign(this, { globe, pick, face }); let waiting = 0; globe.on("zoom", () => { waiting ||= setTimeout(() => { waiting = 0; if (Math.abs(globe.getZoom() - (this.drawn ?? -9)) > 0.2) this.draw(); }, 90); }); }
  /** Each: { id, lat, lon, likes, old, by }. What is no longer standing only counts. */
  set(list) { this.list = [...list].sort((a, b) => !!a.old - !!b.old || b.likes - a.likes || b.asked - a.asked); this.draw(); }

  draw() {
    const { globe } = this, zoom = (this.drawn = globe.getZoom()), pixels = (512 * 2 ** zoom) / (2 * Math.PI), groups = [];
    for (const one of this.list) {
      const wide = Math.cos(one.lat * RAD), stretch = zoom > 5.5 ? 1 / wide : 1, from = ({ top }) => Math.hypot(((((one.lon - top.lon + 540) % 360) - 180) * RAD * wide), (one.lat - top.lat) * RAD) * stretch, near = groups.find((group) => from(group) * pixels < NEAR);
      if (near) { near.count++; near.ids.push(one.id); if (!one.old) near.reach = Math.max(near.reach, from(near)); } else if (!one.old && groups.length < MOST) groups.push({ top: one, ids: [one.id], count: 1, reach: 0 });
    }
    const kept = new Set(groups.map(({ top }) => top.id));
    for (const [id, pin] of this.pins) if (!kept.has(id)) { this.pins.delete(id); pin.element.classList.add("going"); setTimeout(() => pin.marker.remove(), 260); }
    for (const { top, ids, count, reach } of groups) { const pin = this.pins.get(top.id) ?? this.#make(top); pin.ids = ids; pin.count = count; pin.reach = reach; pin.badge.textContent = count > 999 ? "999+" : count; pin.element.classList.toggle("many", count > 1); pin.element.setAttribute("aria-label", count > 1 ? `${count} changes here, such as “${top.wish}”` : `“${top.wish}”, made by ${top.by?.name ?? "somebody"}`); }
    this.show(this.lit);
  }
  #make(one) {
    const element = document.createElement("button"), badge = document.createElement("span"), body = document.createElement("span"), picture = new Image(); element.type = "button"; element.className = "pin"; element.title = one.wish ?? ""; body.className = "body"; badge.className = "count";
    picture.alt = ""; picture.src = `/api/made/${one.id}/thumb.jpg`; picture.onerror = () => picture.remove(); const who = this.face(one.by ?? { name: "?" }); body.append(picture, who, badge); element.append(body);
    // a number: near enough to tell them apart, or right to the thing where they stand side by side
    element.addEventListener("click", (event) => { event.stopPropagation(); const { reach = 0 } = this.pins.get(one.id) ?? {}, zoom = this.globe.getZoom(), apart = reach ? Math.log2((NEAR * 2.4 * 2 * Math.PI) / (reach * 512)) : 99; this.globe.rest(); if (apart < 12.4) this.globe.flyTo({ center: [one.lon, one.lat], zoom: Math.max(zoom + 1, Math.min(12.2, apart)), duration: 1700 }); else this.pick(one); });
    for (const kind of ["pointerdown", "mousedown", "touchstart", "dblclick"]) element.addEventListener(kind, (event) => event.stopPropagation(), { passive: true });
    const pin = { element, badge, count: 1, marker: new Marker({ element, anchor: "bottom", opacityWhenCovered: "0" }).setLngLat([one.lon, one.lat]).addTo(this.globe) }; this.pins.set(one.id, pin); return pin;
  }
  /** Opens a card over the spot of `one`. */
  over(element, one) { return new Marker({ element, anchor: "bottom", offset: [0, -86], opacityWhenCovered: "0" }).setLngLat([one.lon, one.lat]).addTo(this.globe); }
  /** Lifts one pin out for a while, the one that a card is talking about. */
  show(id) { this.lit = id; for (const { element, ids } of this.pins.values()) element.classList.toggle("lit", !!ids?.includes(id)); }
}
