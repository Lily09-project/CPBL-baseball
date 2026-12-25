// Put the finished front page into dist/index.html, so it can be read before the script arrives.
// It is drawn by the same components from the data files of this very build (src/prerender.tsx);
// the browser still verifies those files and then replaces the static page with the live one.
//
// Usage: node scripts/prerender.mjs   (run by `npm run build` after vite build)
import { readFileSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "vite";

const web = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(web, "node_modules", ".prerender");
await build({ root: web, logLevel: "warn", publicDir: false, build: { ssr: "src/prerender.tsx", outDir, emptyOutDir: true } });

const { renderHome } = await import(pathToFileURL(join(outDir, "prerender.js")).href);
const data = (name) => JSON.parse(readFileSync(join(web, "dist", "data", name), "utf8"));
const home = renderHome({ "league.json": data("league.json"), "provenance.json": data("provenance.json") });
if (!home.includes('id="home-title"')) throw new Error("The front page did not render");

const index = join(web, "dist", "index.html");
let html = readFileSync(index, "utf8");
// theme.js holds up the parser, so it goes last in the head: by then the stylesheet and the app are
// already on their way. Where index.html has it, it would delay both by a whole round trip.
const theme = /[ \t]*<script src="\.\/theme\.js"><\/script>\r?\n/;
if (!theme.test(html)) throw new Error("index.html does not load theme.js");
html = html.replace(theme, "").replace("</head>", '  <script src="./theme.js"></script>\n  </head>');
const slot = "<!--home-->";
if (!html.includes(slot)) throw new Error("index.html has no place for the front page");
// First in #root: the rule that hides the spinner page looks for a sibling before it.
const page = `<div data-prerendered>${home}</div>`;
writeFileSync(index, html.replace(slot, "").replace('<div id="root">', () => `<div id="root">${page}`));
await rm(outDir, { recursive: true, force: true });
console.log(`front page: ${(page.length / 1024).toFixed(1)} KB of HTML`);
