// Where the sun stands at an hour of the day, and what that does to the light. The day is always one in late spring, so that no place lies in the dark of winter.
import { Color, Vector3 } from "./vendor/three.js";

const TILT = (12 * Math.PI) / 180; // how far north or south of the equator the sun is above, on the side where the place lies
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The hour at which every place is shown first. */
export const AFTERNOON = 15.5;

/** `hour`: 0 to 24 by the sun, 12 when it is highest. Gives where it is: east (x), up (y), south (z); and how high, in degrees. */
export function sunAt(hour, lat, into = new Vector3()) {
  const angle = ((hour - 12) * Math.PI) / 12, up = (Math.max(-66, Math.min(66, lat)) * Math.PI) / 180, tilt = lat < 0 ? -TILT : TILT; // near the poles the sun would only creep along the horizon
  const south = Math.sin(up) * Math.cos(tilt) * Math.cos(angle) - Math.cos(up) * Math.sin(tilt), high = Math.sin(up) * Math.sin(tilt) + Math.cos(up) * Math.cos(tilt) * Math.cos(angle);
  into.set(-Math.cos(tilt) * Math.sin(angle), high, south).normalize();
  return { sun: into, degrees: (Math.asin(into.y) * 180) / Math.PI };
}

/** The light that belongs to a height of the sun. dusk: 0 day to 1 lamps are lit; night: 0 to 1 when the last glow is gone. */
export function lightAt(degrees) {
  const dusk = 1 - smooth(-4, 5, degrees), night = 1 - smooth(-17, -5, degrees), low = 1 - smooth(1, 24, degrees), day = smooth(-1.5, 4.5, degrees), glow = (1 - smooth(-5, -1.5, degrees)) * 0.5;
  return {
    dusk, night, isSun: day > 0,
    strength: day ? 7.6 * day * (1 - 0.1 * low) : glow * (1 - 0.2 * night),
    color: day ? new Color("#fff6ec").lerp(new Color("#ff7a30"), low * 0.9) : new Color("#c79ab8").lerp(new Color("#8ea6dc"), night),
    ambience: 0.56 + 0.69 * dusk + 0.55 * night, exposure: 1.53 + 0.77 * dusk + 0.1 * night,
  };
}

/** The colours of a day here as a CSS gradient, from midnight to midnight. */
export function dayStrip(lat) {
  const stops = Array.from({ length: 49 }, (_, i) => { const { degrees } = sunAt(i / 2, lat), night = new Color("#0b1130"), late = new Color("#5b3f8f"), glow = new Color("#ff9a5c"), day = new Color("#8fcbff");
    const color = degrees < -5 ? night.lerp(late, smooth(-16, -5, degrees)) : degrees < 2 ? late.lerp(glow, smooth(-5, 2, degrees)) : glow.lerp(day, smooth(2, 16, degrees)); return `#${color.getHexString()} ${((i / 48) * 100).toFixed(1)}%`; });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}
export const clockText = (hour) => { const minutes = Math.round(hour * 60) % 1440; return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`; };
