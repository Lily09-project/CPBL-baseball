import { createHash } from "node:crypto";
import { cp, lstat, mkdir, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { darkStyles } from "./lab-dark.mjs";

const source = fileURLToPath(new URL("../../decision-lab/docs/", import.meta.url));
const target = fileURLToPath(new URL("../public/decision-lab/", import.meta.url));
const entries = await readdir(source, { withFileTypes: true });

// Publish the static application and its public data, excluding QA and source documentation.
const publicDirectory = await realpath(new URL("../public/", import.meta.url));
const existingTarget = await lstat(target).catch((error) => {
  if (error.code !== "ENOENT") throw error;
});
if (resolve(target) !== join(publicDirectory, "decision-lab")
    || existingTarget?.isSymbolicLink()) {
  throw new Error("Unexpected decision lab staging directory");
}
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const entry of entries) {
  const publish = entry.isDirectory()
    ? ["data", "licenses"].includes(entry.name)
    : entry.isFile() && /\.(?:html|css|js|png)$/.test(entry.name);
  if (publish) await cp(join(source, entry.name), join(target, entry.name), { recursive: true });
}
const index = join(target, "index.html");
const html = await readFile(index, "utf8");
const standaloneHome = 'href="https://lily09-project.github.io/CPBL-baseball/" data-lab-home';
if (!html.includes(standaloneHome)) throw new Error("Decision lab homepage link is missing");
// Added only to the published copy: the link back to a player's profile, this site's look and its menu.
const bridge = "profile-return.js";
const skin = "lab-skin.css";
const menu = "lab-nav.js";
for (const file of [bridge, skin, menu]) await cp(join(import.meta.dirname, file), join(target, file));
// The dark page is worked out from the light one, so it follows whatever the lab changes.
const dark = "lab-dark.css";
const styles = await Promise.all([join(target, "style.css"), join(target, skin), join(import.meta.dirname, dark)].map((file) => readFile(file, "utf8")));
await writeFile(join(target, dark), darkStyles(`${styles[0]}\n${styles[1]}`, styles[2]));
if (!html.includes("</head>")) throw new Error("Decision lab page has no head to extend");
// The same entries as the site's own menu (components/Shell.tsx reads the same file).
const nav = JSON.parse(await readFile(new URL("../src/lib/nav.json", import.meta.url), "utf8"));
const entry = ({ href, label }) => href.startsWith("#") ? `<a href="../${href}">${label}</a>` : `<a href="./" aria-current="page">${label}</a>`;
const list = (items) => items.map((item) => `<li${item.phone ? "" : ' class="nav-wide"'}>${entry(item)}</li>`).join("");
const siteNav = `<nav class="site-nav" aria-label="主要頁面"><ul>${list(nav)}<li class="nav-more"><details><summary data-current>更多</summary><ul>${
  nav.filter((item) => !item.phone).map((item) => `<li>${entry(item)}</li>`).join("")}</ul></details></li></ul></nav>`;
const labHeader = '<header class="site-header">';
if (!html.includes(labHeader)) throw new Error("Decision lab page has no masthead to add the menu to");
// The same light and dark button as the rest of the site; the choice is shared.
const labInner = '<div class="site-header-inner">';
if (!html.includes(labInner)) throw new Error("Decision lab masthead has no place for the theme button");
const icon = (name, body) => `<svg class="lab-theme-${name}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">${body}</svg>`;
const themeButton = `<button type="button" class="lab-theme" aria-label="切換成深色">${icon("moon", '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>')}${icon("sun",
  '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>')}</button>`;
const stagedHtml = html.replace(standaloneHome, 'href="../" data-lab-home')
  .replace("</head>", `<link rel="stylesheet" href="${skin}" /><link rel="stylesheet" href="${dark}" /><script src="../theme.js"></script></head>`)
  .replace(labInner, labInner + themeButton)
  .replace(labHeader, siteNav + labHeader)
  .replace("</body>", `<script src="${bridge}" defer></script><script src="${menu}" defer></script></body>`);
await writeFile(index, stagedHtml);
const manifestPath = join(target, "data", "batch-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
for (const file of [bridge, skin, dark, menu]) manifest.files[file] = createHash("sha256").update(await readFile(join(target, file))).digest("hex");
manifest.files["index.html"] = createHash("sha256").update(stagedHtml).digest("hex");
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
