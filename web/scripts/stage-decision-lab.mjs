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
const bridge = "profile-return.js";
await cp(join(import.meta.dirname, bridge), join(target, bridge));
const stagedHtml = html.replace(standaloneHome, 'href="../" data-lab-home')
  .replace("</body>", `<script src="${bridge}" defer></script></body>`);
await writeFile(index, stagedHtml);
const manifestPath = join(target, "data", "batch-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.files[bridge] = createHash("sha256").update(await readFile(join(target, bridge))).digest("hex");
manifest.files["index.html"] = createHash("sha256").update(stagedHtml).digest("hex");
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
