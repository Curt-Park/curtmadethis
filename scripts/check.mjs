// Fails when a page would share badly on X: missing og.png, or tags left over from another project.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const problems = [];
const slugs = readdirSync("public", { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
for (const slug of ["", ...slugs]) {
  const dir = slug ? `${slug}/` : "";
  if (!existsSync(`public/${dir}index.html`)) continue;
  const html = readFileSync(`public/${dir}index.html`, "utf8");
  if (!existsSync(`public/${dir}og.png`)) problems.push(`/${dir}: no og.png (npm run og${slug && ` -- ${slug}`})`);
  if (!html.includes(`property="og:image" content="https://curtmadethis.fun/${dir}og.png"`)) problems.push(`/${dir}: og:image does not point at its own og.png`);
  if (!html.includes(`property="og:url" content="https://curtmadethis.fun/${dir}"`)) problems.push(`/${dir}: og:url is wrong`);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`ok: home + ${slugs.length} project(s)`);
