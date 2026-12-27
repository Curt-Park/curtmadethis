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

const entry = `${marker}
  <li>
    <a class="piece" href="/${slug}/"><img src="/${slug}/og.png" alt="" loading="lazy"></a>
    <div class="label"><b><a href="/${slug}/">${values.TITLE}</a></b><span>${new Date().getFullYear()}</span><span>${values.PITCH}</span></div>
  </li>`;
writeFileSync("public/index.html", home.replace(marker, () => entry));

console.log(`Created ${projectDir}. When it looks right: npm run og -- ${slug}`);
