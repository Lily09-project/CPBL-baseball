import { createHash } from "node:crypto";
import { cp, lstat, mkdir, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
// Added only to the published copy: the link back to a player's profile, and this site's look.
const bridge = "profile-return.js";
const skin = "lab-skin.css";
for (const file of [bridge, skin]) await cp(join(import.meta.dirname, file), join(target, file));
if (!html.includes("</head>")) throw new Error("Decision lab page has no head to extend");
const stagedHtml = html.replace(standaloneHome, 'href="../" data-lab-home')
  .replace("</head>", `<link rel="stylesheet" href="${skin}" /></head>`)
  .replace("</body>", `<script src="${bridge}" defer></script></body>`);
await writeFile(index, stagedHtml);
const manifestPath = join(target, "data", "batch-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
for (const file of [bridge, skin]) manifest.files[file] = createHash("sha256").update(await readFile(join(target, file))).digest("hex");
manifest.files["index.html"] = createHash("sha256").update(stagedHtml).digest("hex");
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
