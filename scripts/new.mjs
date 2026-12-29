// Usage: npm run new -- <slug> "<title>" "<one-sentence pitch>"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [slug, title, pitch] = process.argv.slice(2);
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug ?? "") || !title || !pitch) {
  console.error('Usage: npm run new -- <slug> "<title>" "<one-sentence pitch>"');
  process.exit(1);
}
const projectDir = `public/${slug}`;
if (existsSync(projectDir)) {
  console.error(`${projectDir} already exists`);
  process.exit(1);
}

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
const values = { SLUG: slug, TITLE: escapeHtml(title), PITCH: escapeHtml(pitch) };

const marker = "<!-- new projects go here -->";
const home = readFileSync("public/index.html", "utf8");
if (!home.includes(marker)) throw new Error(`public/index.html lost its "${marker}" marker`);

const page = readFileSync("_template/index.html", "utf8").replace(/{{(\w+)}}/g, (_, key) => values[key]);
mkdirSync(projectDir);
writeFileSync(`${projectDir}/index.html`, page);

const count = (home.match(/<li>/g) ?? []).length + 1; // the "soon" entry has a class, so it is not counted
const twoDigits = (value) => String(value).padStart(2, "0");
const entry = `${marker}
  <li><a href="/${slug}/">
    <span class="cover"><img src="/${slug}/og.png" width="1200" height="630" alt=""></span>
    <span class="line"><span>${twoDigits(count)}</span><span><b>${values.TITLE}</b> ${values.PITCH}</span></span>
  </a></li>`;
writeFileSync("public/index.html", home
  .replace(marker, () => entry)
  .replace(/(<li class="soon">[^]*?<span class="line"><span>)\d+/, `$1${twoDigits(count + 1)}`));

console.log(`Created ${projectDir}. When it looks right: npm run og -- ${slug}`);
