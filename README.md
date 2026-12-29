# curtmadethis.fun

Curt made this for fun. Each folder in `public/` is one project, served at `curtmadethis.fun/<folder>/`.

```sh
npm install
npm run dev                                   # http://localhost:8787
npm run new -- only-ads "Only Ads" "Hides everything on the web except the ads"
npm run og -- only-ads                        # screenshot the page into og.png (dev server must be running)
npm run deploy                                # checks share tags, then deploys to Cloudflare
```

## Rules

- Projects do not share code. Copying is fine; a fix for one must never break another.
- The covers on the home page do share code: `public/covers/crayon.js` simulates the wax, `hand.js` moves it, and `live.js` swaps a still picture for its live drawing. `scripts/covers/` makes the recorded motion and the stills.
- `public/fly-cartpole/` runs the real circuit from [fly-cartpole](https://github.com/Curt-Park/fly-cartpole), derived from the [MaleCNS v1.0 connectome](https://male-cns.janelia.org/) (CC BY 4.0). `scripts/fly-cartpole-circuit.mjs` packs it.
- `localStorage` is shared across the whole domain, so prefix keys with the project name.
- No API keys in `public/`; everything there is public. A project that needs a server gets its own Worker on the route `curtmadethis.fun/<folder>/*`, with a spending cap.
