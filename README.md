# curtmadethis.fun

Curt made this for fun. Each folder in `public/` is one project, served at `curtmadethis.fun/<folder>/`.

```sh
npm install
npm run dev                                   # http://localhost:8787
npm run new -- only-ads "Only Ads" "Hides everything on the web except the ads"
npm run og -- only-ads                        # screenshot the page into og.png (dev server must be running)
npm run deploy                                # checks share tags, then deploys to Cloudflare
```

Anywhere also has builders: `builder/` is the server that signs people in, remembers what they made and builds it with AI (`npm install && node server.mjs` there, then http://127.0.0.1:8790/anywhere/). It runs on a Mac at home as the plain account `anywhere`, kept alive by `builder/service.sh`. `front/` is the Worker at Cloudflare that serves the pages and passes `/api/*` on to it through a private tunnel. Without the builders the map still works, only building is closed.

`node remove.mjs <id>` in `builder/` takes something down. `MONEY_DAY=0` closes building for everybody.

## Rules

- Projects do not share code. Copying is fine; a fix for one must never break another.
- The covers on the home page do share code: `public/covers/crayon.js` simulates the wax, `hand.js` moves it, and `live.js` swaps a still picture for its live drawing. `scripts/covers/` makes the recorded motion and the stills. A project whose look is the point is not redrawn in crayon: Anywhere's cover is a film of the project itself (`scripts/covers/anywhere.mjs`, needs ffmpeg).
- `public/fly-cartpole/` runs the real circuit from [fly-cartpole](https://github.com/Curt-Park/fly-cartpole), derived from the [MaleCNS v1.0 connectome](https://male-cns.janelia.org/) (CC BY 4.0). `scripts/fly-cartpole-circuit.mjs` packs it.
- `public/anywhere/` builds any place on Earth in 3D from open map data that the browser fetches itself; there is no server and no key. `sources.js` lists the services, `aerial.js` reads the measured colours of land, roofs and trees from last summer's Sentinel-2 picture and from open national aerial photos (check their terms before adding one; the credits stand in `index.html`), `materials.js` holds the looks and `lens.js` the camera (tilt-shift, haze, occlusion, exposure); every model is made in code (`plants.js`, `models.js`, `props.js`, `buildings.js`), no asset files; `landmarks.js` lists the famous statues and buildings, which `statues.js` and `monuments.js` sculpt with the tools in `clay.js`, and gives every other statue on the map a common shape chosen by its name; `roofs.js` raises every recorded roof shape over any outline; `loader.js` draws the little town that grows with the real loading progress; `halls.js` builds the palaces, temples and town gates of East Asia from their footprints and names, with grounds and walls taken once from OpenStreetMap into `palaces.js`; `bridges.js` gives every bridge a deck that climbs from its banks and the famous ones their towers and cables; `stadiums.js` builds stands between a field and the outline of its stadium, and `fields.js` paints the fields; `styles.js` is a dictionary with one hand-written entry per region (walls, windows, roofs, street, plants, cabs, shop signs) that ordinary buildings follow, because open maps rarely know these, and `trimmings.js` builds what belongs to a region, from fire escapes and chimney pots to minarets and wires; `scenes.js` describes places known for their life (so far the Shibuya crossing): `signs.js` hangs signs with the shop names of the map on the houses, there and in every other town, `ads.js` draws invented advertisements for the screens, `crowd.js` lets people cross all at once, and `daylight.js` works out the sun and its light for the hour on the time slider; the map colours in `globe.js` were measured from the 3D view, so change them together, `scripts/anywhere-vendor.mjs` bundles the libraries. Overture deletes its tiles after 60 days, so the newest release is looked up on every visit; without it the page falls back to OpenStreetMap buildings.
- `localStorage` is shared across the whole domain, so prefix keys with the project name.
- No API keys in `public/`; everything there is public. A project that needs a server gets its own Worker on the route `curtmadethis.fun/<folder>/*`, with a spending cap.
