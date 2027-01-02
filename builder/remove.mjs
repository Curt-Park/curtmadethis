// node remove.mjs <id> : takes something down that must not be public. The id is at the end of its link. Run it where the world is, with the same WORLD.
import { rmSync } from "node:fs";
import { openStore } from "./store.js";

const WORLD = process.env.WORLD ?? "runs/world", id = process.argv[2], store = openStore(`${WORLD}/world.db`), one = id && store.card(id);
if (!one) { console.error("There is no such thing"); process.exit(1); }
if (!store.remove(id, one.by.id)) { console.error("It is still being built: try again in a few minutes"); process.exit(1); }
for (const kind of ["json", "jpg", "ask", "js", "thumb.jpg", "photo.jpg"]) rmSync(`${WORLD}/${id}.${kind}`, { force: true });
console.log(`gone: "${one.wish}" by @${one.by.handle}`);
