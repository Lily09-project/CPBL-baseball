import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import page from "../../index.html?raw";
import boot from "../../public/theme.js?raw";
import { parseRoute } from "./router";
import { currentTheme, setTheme, THEME_KEY, useTheme } from "./theme";

const root = document.documentElement;
const meta = (name: string) => document.querySelector(`meta[name="${name}"]`)!.getAttribute("content");
const runBoot = () => new Function(boot)();

beforeEach(() => {
  document.head.innerHTML = '<meta name="color-scheme" content="light"><meta name="theme-color" content="#ffffff">';
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  root.removeAttribute("data-theme");
  root.removeAttribute("data-boot");
  window.location.hash = "";
});

describe("theme.js, before the first paint", () => {
  it("is loaded as a file from the head, after the tags it changes", () => {
    const head = page.slice(0, page.indexOf("</head>"));
    expect(head).toContain('<script src="/theme.js"></script>');
    expect(head.indexOf('name="theme-color"')).toBeLessThan(head.indexOf("/theme.js"));
  });

  it("leaves the light page alone unless dark was saved here", () => {
    for (const saved of [null, "light", "auto", "{"]) {
      if (saved !== null) localStorage.setItem(THEME_KEY, saved);
      runBoot();
      expect(root.hasAttribute("data-theme")).toBe(false);
      expect([meta("color-scheme"), meta("theme-color")]).toEqual(["light", "#ffffff"]);
    }
  });

  // e2e/theme.spec.ts checks that this is the page colour tokens.css gives the dark page.
  it("restores a saved dark page", () => {
    setTheme("dark");
    root.removeAttribute("data-theme");
    runBoot();
    expect(root.dataset.theme).toBe("dark");
    expect([meta("color-scheme"), meta("theme-color")]).toEqual(["dark", "#121614"]);
  });

  it("survives blocked storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new DOMException("denied", "SecurityError"); });
    expect(runBoot).not.toThrow();
    expect(root.hasAttribute("data-theme")).toBe(false);
  });

  it("agrees with the router on which addresses are the front page", () => {
    for (const hash of ["", "#", "#/", "#//", "#/?utm=x", "#/talent", "#/team/%E4%B8%AD", "#/nowhere", "#?a=/b"]) {
      window.location.hash = hash;
      runBoot();
      expect(root.dataset.boot, hash).toBe(parseRoute(window.location.hash).name === "home" ? "home" : "page");
    }
  });
});

describe("switching the theme", () => {
  it("changes the page, tells every reader and is remembered", () => {
    const { result } = renderHook(useTheme);
    expect(result.current).toBe("light");
    act(() => setTheme("dark"));
    expect(result.current).toBe("dark");
    expect([root.dataset.theme, localStorage.getItem(THEME_KEY), meta("color-scheme")]).toEqual(["dark", "dark", "dark"]);
    act(() => setTheme("light"));
    expect([root.hasAttribute("data-theme"), localStorage.getItem(THEME_KEY), result.current]).toEqual([false, "light", "light"]);
  });

  it("still works for this visit when the browser refuses to store it", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    expect(() => setTheme("dark")).not.toThrow();
    expect(currentTheme()).toBe("dark");
  });

  it("follows a change made in another tab, and only that key", () => {
    const { result } = renderHook(useTheme);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: THEME_KEY, newValue: "dark" })); });
    expect(result.current).toBe("dark");
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "cpbl-lab-theme", newValue: "light" })); });
    expect(result.current).toBe("dark");
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null })); });
    expect(result.current).toBe("light");
  });
});
