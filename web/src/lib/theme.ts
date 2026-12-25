import { useSyncExternalStore } from "react";

/** The site opens light; only this button changes it, never the system preference. */
export type Theme = "light" | "dark";
/** Also read by public/theme.js before the first paint. */
export const THEME_KEY = "cpbl:theme";

const listeners = new Set<() => void>();
const root = () => document.documentElement;
export const currentTheme = (): Theme => (root().dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme): void {
  if (theme === "dark") root().dataset.theme = "dark";
  else delete root().dataset.theme;
  const meta = (name: string, content: string) => document.querySelector(`meta[name="${name}"]`)?.setAttribute("content", content);
  meta("color-scheme", theme);
  // The page colour lives in tokens.css only; read it back for the browser's own toolbar.
  const page = getComputedStyle(root()).getPropertyValue("--bg").trim();
  if (page) meta("theme-color", page);
  listeners.forEach((listener) => listener());
}

export function setTheme(theme: Theme): void {
  apply(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked or full: the choice lasts until the page is closed.
  }
}

function subscribe(listener: () => void) {
  // Another tab changed the theme.
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) apply(event.newValue === "dark" ? "dark" : "light");
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, currentTheme, () => "light");
