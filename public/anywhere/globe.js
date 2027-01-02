// The globe used to choose a place: Natural Earth relief from afar, OpenStreetMap vectors up close.
import { Map as WebMap } from "./vendor/maplibre-gl.mjs";

const TILES = "https://tiles.openfreemap.org";
const fill = (id, layer, color, extra = {}) => ({ id, type: "fill", source: "osm", "source-layer": layer, paint: { "fill-color": color }, ...extra });
const road = (id, classes, color, widths, minzoom) => ({
  id, type: "line", source: "osm", "source-layer": "transportation", minzoom, filter: ["all", ["in", ["get", "class"], ["literal", classes]], ["!=", ["get", "brunnel"], "tunnel"]],
  layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": ["interpolate", ["exponential", 1.8], ["zoom"], ...widths.flat()] },
});
const label = (id, classes, size, minzoom, maxzoom, color = "#1b2a33") => ({
  id, type: "symbol", source: "osm", "source-layer": "place", minzoom, maxzoom, filter: ["in", ["get", "class"], ["literal", classes]],
  layout: { "text-field": ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": size, "text-max-width": 8, "symbol-sort-key": ["coalesce", ["get", "rank"], 99] },
  paint: { "text-color": color, "text-halo-color": "#ffffffd9", "text-halo-width": 1.6 },
});

const style = {
  version: 8,
  projection: { type: "globe" },
  glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
  sources: {
    osm: { type: "vector", url: `${TILES}/planet` },
    terrain: { type: "raster-dem", tiles: ["https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"], encoding: "terrarium", tileSize: 512, maxzoom: 12 },
    relief: { type: "raster", tiles: [`${TILES}/natural_earth/ne2sr/{z}/{x}/{y}.png`], tileSize: 256, maxzoom: 6 },
  },
  sky: { "sky-color": "#0b1420", "horizon-color": "#9cc4e4", "fog-color": "#cfe0ea", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.5, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 6, 0.6, 9, 0] },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#999777" } },
    fill("cover", "landcover", ["match", ["get", "class"], "wood", "#5f6840", "grass", "#7f8953", "farmland", "#98955f", "sand", "#d4caa3", "ice", "#eceff0", "rock", "#8d8873", "wetland", "#75805a", "#999777"]),
    fill("town", "landuse", "#99947f", { filter: ["in", ["get", "class"], ["literal", ["residential", "commercial", "industrial", "retail"]]] }),
    { id: "hills", type: "hillshade", source: "terrain", minzoom: 7, paint: { "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 7, 0, 9, 0.35], "hillshade-illumination-direction": 231, "hillshade-illumination-anchor": "map", "hillshade-shadow-color": "#4d5a4c", "hillshade-highlight-color": "#fff8e6" } },
    { id: "relief", type: "raster", source: "relief", paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 5, 1, 7.5, 0], "raster-saturation": 0.1, "raster-contrast": 0.12, "raster-brightness-max": 0.93 } },
    fill("water", "water", ["interpolate", ["linear"], ["zoom"], 1, "#1f4f68", 6, "#2c6072", 13, "#335352"], { filter: ["!=", ["get", "brunnel"], "tunnel"] }),
    road("streets", ["minor", "service"], "#87827a", [[12, 0.4], [16, 6]], 12),
    road("roads", ["secondary", "tertiary"], "#827d75", [[9, 0.4], [16, 10]], 9),
    road("highways", ["motorway", "trunk", "primary"], "#7b766f", [[6, 0.5], [16, 14]], 6),
    fill("houses", "building", "#a19a8d", { minzoom: 13 }),
    { id: "borders", type: "line", source: "osm", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#5d5668", "line-opacity": 0.55, "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.5, 8, 1.6] } },
    label("towns", ["town", "village", "suburb"], 13, 9, 16),
    label("cities", ["city"], ["interpolate", ["linear"], ["zoom"], 4, 11, 10, 18], 4, 14),
    label("countries", ["country"], ["interpolate", ["linear"], ["zoom"], 2, 11, 6, 18], 1.5, 7, "#40304a"),
  ],
};

export function makeGlobe(container) {
  const wholeGlobe = () => Math.log2((Math.min(innerWidth * 1.15, innerHeight) * 0.8 * Math.PI) / 512); // fills most of the window
  const map = new WebMap({ container, style, center: [20, 24], zoom: wholeGlobe(), minZoom: 0.5, maxPitch: 70, attributionControl: false, fadeDuration: 150, dragRotate: true });
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let spinning = !still.matches, last = 0; map.once("idle", () => requestAnimationFrame(spin));
  const spin = (now) => { // turns slowly until somebody touches it
    if (!spinning) return;
    if (last) { const { lng, lat } = map.getCenter(); map.jumpTo({ center: [lng + Math.min(now - last, 50) * 0.0018, lat] }); }
    last = now;
    requestAnimationFrame(spin);
  };
  const stop = () => { spinning = false; };
  for (const event of ["pointerdown", "wheel"]) map.getContainer().addEventListener(event, stop, { passive: true });
  /** Shows another side of the globe, unless somebody is just moving it. True if it turns. */
  let touched = -1e9; for (const event of ["pointerdown", "wheel", "touchend"]) map.getContainer().addEventListener(event, () => { touched = performance.now(); }, { passive: true });
  const turnTo = (lng, lat) => { if (performance.now() - touched < 14000 || Math.abs(map.getZoom() - Math.log2(Math.cos((map.getCenter().lat * Math.PI) / 180) / Math.cos((24 * Math.PI) / 180)) - wholeGlobe()) > 0.3) return false; /* the same globe has a smaller zoom when a high latitude is in the middle */ stop(); const center = [lng, Math.max(-24, Math.min(54, lat * 0.75 + (innerWidth < 700 ? 24 : 17)))]; if (still.matches) map.jumpTo({ center }); else map.easeTo({ center, duration: 2400, easing: (t) => t * t * (3 - 2 * t) }); return true; };
  return Object.assign(map, { rest: stop, wholeGlobe, turnTo });
}
