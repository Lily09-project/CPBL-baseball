import { appStarted, expect, expectAccessible, menuLink, openRoute, test } from "./fixtures";

// CI enforces the 1.5 s load budget. A local run often shares the CPU with other work,
// so it gets more slack; set CI=1 to check the real budget locally.
const LOAD_BUDGET_MS = process.env.CI ? 1500 : 4000;

const ROUTES = [
  "/",
  "/talent",
  "/lineup",
  "/season",
  "/matchup",
  "/duel",
  "/guess",
  "/higher?seed=12",
  "/teams",
  "/team/%E4%B8%AD%E4%BF%A1%E5%85%84%E5%BC%9F",
  "/player/batter/0000005549",
  "/compare?type=batter&ids=0000005549",
  "/favorites",
  "/data",
];
// The warm programme paper (--paper-warm, #faf7f0) since design v5.2.
const FIXED_BACKGROUND = "rgb(255, 255, 255)";
const LEGACY_THEME_KEY = "cpbl-lab-theme";

test.describe("Q4/Q5 navigation, keyboard and accessibility", () => {
  test("the whole site can be driven by keyboard: skip link, nav, palette search", async ({ page }) => {
    await openRoute(page, "/");
    await page.keyboard.press("Tab");
    await expect(page.getByText("跳到主要內容")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();
    await expect(page.locator("main")).toHaveCSS("outline-style", "solid");
    await expect(page.locator("main")).toHaveCSS("outline-width", "3px");

    await page.keyboard.press("Control+k");
    const input = page.getByRole("combobox", { name: "輸入球員或球隊名稱" });
    await expect(input).toBeFocused();
    await input.fill("郭天信");
    await expect(page.getByRole("listbox", { name: "搜尋結果" }).getByRole("option").first()).toContainText("郭天信");
    await page.keyboard.press("Enter");
    await expect(page.locator("h1")).toHaveText("郭天信");
    await expect(page).toHaveURL(/#\/player\/batter\/0000005549/);

    await page.keyboard.press("/");
    await expect(page.getByRole("combobox", { name: "輸入球員或球隊名稱" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("navigation links move focus to the new page and mark the current page", async ({ page }) => {
    await openRoute(page, "/");
    await (await menuLink(page, "季末模擬")).click();
    await expect(page.locator("h1")).toHaveText("季末戰績模擬");
    await expect(page.locator("main")).toBeFocused();
    await expect(await menuLink(page, "季末模擬")).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveTitle(/季末戰績模擬/);
  });

  test("motion duration stays unchanged under reduced-motion system preference", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openRoute(page, "/");
    const durationMs = await page.locator(":root").evaluate((root) => {
      const value = getComputedStyle(root).getPropertyValue("--duration").trim();
      return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
    });
    expect(durationMs).toBe(220);
  });

  for (const colorScheme of ["light", "dark"] as const) test(`every page keeps one palette under the ${colorScheme} system color preference`, async ({ page }) => {
    // A page load and a full axe scan per route; two parallel workers can exceed the default 60 s.
    test.slow();
    await page.addInitScript((key) => {
      try {
        window.localStorage.setItem(key, "dark");
      } catch {
        // Storage restrictions must not change the fixed site palette.
      }
    }, LEGACY_THEME_KEY);

    await page.emulateMedia({ colorScheme });
    for (const route of ROUTES) {
      await openRoute(page, route);
      await page.locator(".state-loading").waitFor({ state: "detached" });
      await expect(page.getByLabel("介面主題")).toHaveCount(0);
      const appearance = await page.locator("html").evaluate((root) => ({
        dataTheme: root.getAttribute("data-theme"),
        colorScheme: getComputedStyle(root).colorScheme,
        background: getComputedStyle(document.body).backgroundColor,
      }));
      expect(appearance).toEqual({
        dataTheme: null,
        colorScheme: "light",
        background: FIXED_BACKGROUND,
      });
      await expectAccessible(page);
    }
  });

  test("unknown routes render a helpful not-found page", async ({ page }) => {
    await page.goto("./#/nowhere");
    await expect(page.getByText("找不到這個頁面")).toBeVisible();
    await expect(page).toHaveTitle(/^找不到頁面｜/);
    await expectAccessible(page);
  });

  test("every chart offers an equivalent data table", async ({ page }) => {
    for (const route of ["/", "/season", "/matchup", "/team/%E4%B8%AD%E4%BF%A1%E5%85%84%E5%BC%9F", "/data", "/player/batter/0000005549"]) {
      await openRoute(page, route);
      const figures = page.locator("figure.chart-frame");
      const tables = page.locator("figure.chart-frame details table");
      await expect(figures.first(), `charts on ${route}`).toBeAttached();
      // Charts can finish rendering after the first one appears; compare once the counts settle.
      await expect.poll(async () => (await figures.count()) - (await tables.count()), { message: `tables per chart on ${route}` }).toBe(0);
    }
  });

  test("layout never scrolls horizontally", async ({ page }) => {
    for (const route of ["/", "/talent", "/lineup", "/season", "/matchup", "/teams", "/team/%E7%B5%B1%E4%B8%807-ELEVEn%E7%8D%85", "/player/batter/0000005549", "/compare?type=batter&ids=0000005549", "/data"]) {
      await openRoute(page, route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow on ${route}`).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("Q6 performance and Q8 security", () => {
  test("main content appears within 1.5 s and no third-party request is made", async ({ page }) => {
    const hosts = new Set<string>();
    page.on("request", (r) => hosts.add(new URL(r.url()).host));
    const start = Date.now();
    await page.goto("./");
    await expect(page.locator("main h1")).toBeVisible();
    expect(Date.now() - start).toBeLessThan(LOAD_BUDGET_MS);
    await page.waitForLoadState("networkidle");
    expect([...hosts]).toEqual([new URL(page.url()).host]);
  });

  test("a strict Content-Security-Policy is declared", async ({ page }) => {
    await page.goto("./");
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
  });

  test("first-screen data is preloaded and fetched only once", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (r) => requests.push(new URL(r.url()).pathname.split("/").pop() ?? ""));
    await page.goto("./");
    await appStarted(page);
    await expect(page.getByTestId("standings")).toBeVisible();
    for (const file of ["manifest.json", "provenance.json", "league.json"]) {
      await expect(page.locator(`link[rel="preload"][as="fetch"][href="./data/${file}"]`)).toHaveCount(1);
      expect(requests.filter((name) => name === file), file).toHaveLength(1);
    }
  });
});

test.describe("sharing and discoverability", () => {
  test("share previews, icons and canonical URL are declared and served", async ({ page }) => {
    await page.goto("./");
    const attr = (selector: string, name = "content") => page.locator(selector).getAttribute(name);
    const canonical = await attr('link[rel="canonical"]', "href");
    expect(canonical).toMatch(/^https:\/\/.+\/$/);
    expect(await attr('meta[property="og:url"]')).toBe(canonical);
    expect(await attr('meta[property="og:image"]')).toBe(`${canonical}og-image.png`);
    expect(await attr('meta[name="twitter:image"]')).toBe(`${canonical}og-image.png`);
    expect(await attr('meta[name="twitter:card"]')).toBe("summary_large_image");
    expect(await attr('meta[property="og:title"]')).toBe(await page.title());
    expect(await attr('meta[name="theme-color"]')).toBe("#ffffff");
    expect(await page.locator("html").getAttribute("lang")).toBe("zh-Hant-TW");
    for (const path of ["og-image.png", "apple-touch-icon.png", "favicon.svg"]) {
      const response = await page.request.get(`./${path}`);
      expect(response.ok(), path).toBe(true);
    }
    const size = await page.evaluate(async () => {
      const image = new Image();
      image.src = "./og-image.png";
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    });
    expect(size).toEqual([1200, 630]);
  });
});
