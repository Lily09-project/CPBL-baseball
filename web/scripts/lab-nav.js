// The 更多 list in the site menu closes the way it does on the rest of the site (components/Shell.tsx).
const more = document.querySelector(".nav-more details");
const closeMore = (focus) => {
  if (!more?.open) return;
  more.open = false;
  if (focus) more.querySelector("summary").focus();
};
document.addEventListener("pointerdown", (event) => { if (!more?.contains(event.target)) closeMore(false); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMore(true); });
more?.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link) return;
  if (link.hasAttribute("aria-current") && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) event.preventDefault();
  closeMore(event.defaultPrevented);
});

// The light and dark button, sharing its choice with the rest of the site (lib/theme.ts, public/theme.js).
const root = document.documentElement;
const themeButton = document.querySelector(".lab-theme");
const metas = ["color-scheme", "theme-color"].map((name) => document.querySelector(`meta[name="${name}"]`));
const light = ["only light", "#172554"];
const paint = (theme) => {
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  (theme === "dark" ? ["dark", "#121614"] : light).forEach((value, i) => metas[i]?.setAttribute("content", value));
  themeButton?.setAttribute("aria-label", theme === "dark" ? "切換成淺色" : "切換成深色");
};
paint(root.dataset.theme);
themeButton?.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  paint(next);
  try { localStorage.setItem("cpbl:theme", next); } catch { /* Storage is blocked: the choice lasts until the page is closed. */ }
});
window.addEventListener("storage", (event) => { if (event.key === "cpbl:theme" || event.key === null) paint(event.newValue); });
