/**
 * The decision lab's dark page, worked out from its own light stylesheet.
 *
 * The lab has its own 1,900 rules and close to 200 fixed colours, and it changes on its own schedule. Copying
 * those rules by hand would miss some today and more after the next change, so every colour declaration is read
 * at build time and written again for `data-theme="dark"`: pale surfaces go dark, dark words go light, lines go
 * in between, and hues stay. Surfaces that are dark already (the scoreboard, the field) are kept as they are.
 * Layout, spacing and type are never touched.
 */
import postcss from "postcss";

const DARK = ':root[data-theme="dark"]';

/* ---- Colour: sRGB <-> OKLab, so "lighter" means lighter to the eye ---- */
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function toLab([r, g, b]) {
  const [R, G, B] = [r, g, b].map((c) => toLinear(c / 255));
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => Math.round(255 * Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, c)))))));
}
const shift = (rgb, lightness, chroma) => { const [, a, b] = toLab(rgb); return fromLab([lightness, a * chroma, b * chroma]); };

/** What a colour is used for decides which way it moves. `alpha` below one half is a tint laid over something else. */
const ROLES = {
  surface(rgb, alpha) {
    const [L] = toLab(rgb);
    if (alpha < 0.5) return L < 0.5 ? [243, 241, 234] : rgb;
    if (L > 0.985) return [18, 22, 20]; // white paper becomes the site's dark page
    return L < 0.6 ? rgb : shift(rgb, 0.2 + (1 - L) * 0.42, 0.75);
  },
  words(rgb) {
    const [L] = toLab(rgb);
    return L >= 0.74 ? rgb : shift(rgb, 0.95 - L * 0.22, 0.75);
  },
  line(rgb, alpha) {
    const [L] = toLab(rgb);
    if (alpha < 0.5) return L < 0.5 ? [243, 241, 234] : rgb;
    return L >= 0.7 ? shift(rgb, 0.33 + (1 - L) * 0.4, 0.75) : L < 0.45 ? shift(rgb, 0.95 - L * 0.22, 0.75) : rgb;
  },
};

const NAMED = { white: [255, 255, 255], black: [0, 0, 0] };
const LITERAL = /#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|\b(?:white|black)\b/gi;
function parse(text) {
  if (NAMED[text.toLowerCase()]) return { rgb: NAMED[text.toLowerCase()], alpha: 1 };
  if (text[0] === "#") {
    const hex = text.length < 6 ? [...text.slice(1)].map((c) => c + c).join("") : text.slice(1);
    const [r, g, b, a = 255] = hex.match(/../g).map((pair) => Number.parseInt(pair, 16));
    return { rgb: [r, g, b], alpha: a / 255 };
  }
  const [r, g, b, a = "1"] = text.slice(text.indexOf("(") + 1, -1).split(/[\s,/]+/).filter(Boolean);
  return { rgb: [r, g, b].map(Number), alpha: a.endsWith("%") ? Number.parseFloat(a) / 100 : Number(a) };
}
export function recolour(value, role) {
  // Pictures inside url(...) are masks; their colours are never seen.
  if (value.includes("url(")) return value;
  return value.replace(LITERAL, (text) => {
    const { rgb, alpha } = parse(text);
    const [r, g, b] = ROLES[role](rgb, alpha);
    return `rgb(${r} ${g} ${b}${alpha < 1 ? ` / ${Number(alpha.toFixed(3))}` : ""})`;
  });
}

/** Named colours that carry words or lines. Used as a fill under white words, they keep the light page's value. */
const INK = ["--text", "--muted", "--accent", "--pos", "--neg", "--warn", "--club", "--clay", "--brand-navy", "--brand-clay", "--brand-grass", "--entry-general",
  "--entry-team", "--entry-review", "--sys", "--act", "--act-mark", "--park-ink", "--rf-header-text", "--rf-header-muted"];
const LINE = ["--line", "--input-border", "--rf-line", "--matchday-line", "--park-line"];
const SURFACE = ["--bg", "--panel", "--panel-2", "--accent-soft", "--warn-soft", "--bad-soft", "--ok-soft", "--chip", "--sys-soft", "--act-soft", "--act-mark-soft",
  "--step-idle", "--section-tint", "--page-bg", "--park-tint", "--rf-header-bg"];
const fill = (name) => `${name}-fill`;
const filled = new RegExp(`var\\((${INK.join("|")})(?=[,)])`, "g");

/** "keep": not a colour, but a shorthand written again beside it would reset it. */
function roleOf(prop) {
  if (/^background(?:-color|-image)?$/.test(prop)) return "surface";
  if (prop === "color" || prop === "text-decoration" || prop === "text-decoration-color") return "words";
  if (/^border-(?:radius|collapse|spacing|.*-radius)$/.test(prop) || prop === "outline-offset") return null;
  if (/^(?:background|text-decoration|border.*-(?:width|style)$|outline-(?:width|style)$|box-shadow$)/.test(prop)) return "keep";
  return /^(?:border|outline)/.test(prop) ? "line" : null;
}

function darkSelector(selector) {
  // Every selector gains the same weight, so the order in which rules win stays exactly as it was.
  const first = /^(html(?::root)?|:root)(?![\w-])/.exec(selector);
  if (!first) return `${DARK} ${selector}`;
  return `${first[0] === "html" ? "html" : first[0]}${DARK}${selector.slice(first[0].length)}`;
}

/** Everything about colour in `css`, for the dark page only. `fixes` goes last and is written by hand. */
export function darkStyles(css, fixes = "") {
  const root = postcss.parse(css);
  root.walkComments((comment) => comment.remove());
  root.walkAtRules((rule) => { if (/^(?:-webkit-)?(?:keyframes|font-face|charset|import)$/.test(rule.name) || (rule.name === "media" && /print/.test(rule.params))) rule.remove(); });
  root.walkRules((rule) => {
    rule.walkDecls((decl) => {
      if (decl.prop.startsWith("--")) {
        const role = INK.includes(decl.prop) ? "words" : LINE.includes(decl.prop) ? "line" : SURFACE.includes(decl.prop) ? "surface" : null;
        if (!role) return void decl.remove();
        if (role === "words") decl.cloneBefore({ prop: fill(decl.prop) });
        decl.value = recolour(decl.value, role);
        return;
      }
      const role = roleOf(decl.prop);
      if (!role) return void decl.remove();
      if (role === "surface") decl.value = decl.value.replace(filled, (_, name) => `var(${fill(name)}`);
      if (role !== "keep") decl.value = recolour(decl.value, role);
    });
    if (rule.nodes.length === 0) return void rule.remove();
    rule.selectors = rule.selectors.map(darkSelector);
  });
  root.walkAtRules((rule) => { if (rule.nodes && rule.nodes.length === 0) rule.remove(); });
  root.walk((node) => { node.raws = node.type === "decl" && node.important ? { before: "", between: ":" } : { before: "", between: node.type === "decl" ? ":" : "", after: "" }; });
  return `/* Written by scripts/lab-dark.mjs from style.css and lab-skin.css. Do not edit. */\n@media screen{${root.toString()}\n${fixes}}\n`;
}
