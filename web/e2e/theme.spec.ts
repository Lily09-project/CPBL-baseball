import { expect, expectAccessible, openRoute, test } from "./fixtures";

const ROUTES = [
  "/", "/talent", "/lineup", "/season", "/matchup", "/duel", "/guess", "/higher?seed=12", "/teams", "/team/%E4%B8%AD%E4%BF%A1%E5%85%84%E5%BC%9F",
  "/player/batter/0000005549", "/compare?type=batter&ids=0000005549,0000000132", "/favorites", "/data", "/nowhere",
];
const look = (page: import("@playwright/test").Page) => page.evaluate(() => ({
  theme: document.documentElement.dataset.theme ?? null,
  scheme: getComputedStyle(document.documentElement).colorScheme,
  background: getComputedStyle(document.body).backgroundColor,
  toolbar: document.querySelector('meta[name="theme-color"]')!.getAttribute("content"),
}));
const DARK = { theme: "dark", scheme: "dark", background: "rgb(18, 22, 20)", toolbar: "#121614" };

test("the button switches to dark and back, and the choice is kept", async ({ page }) => {
  await openRoute(page, "/");
  const button = page.getByRole("button", { name: "切換成深色" });
  const box = await button.boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
  await button.focus();
  await page.keyboard.press("Enter");
  expect(await look(page)).toEqual(DARK);
  await expect(page.getByRole("button", { name: "切換成淺色" })).toBeFocused();
  await expect(page.getByTestId("standings")).toBeVisible();
  await page.reload();
  expect(await look(page)).toEqual(DARK);
  await page.getByRole("button", { name: "切換成淺色" }).click();
  await page.reload();
  expect(await look(page)).toMatchObject({ theme: null, scheme: "light", background: "rgb(255, 255, 255)", toolbar: "#ffffff" });
});

test("a saved dark page is dark from the first frame", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cpbl:theme", "dark"));
  await page.route(/\/assets\/.*\.js$/, () => undefined); // the app never arrives
  await page.goto("./", { waitUntil: "commit" });
  await expect(page.locator("#home-title")).toBeVisible();
  expect(await look(page)).toEqual(DARK);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("every page passes the accessibility check in dark", async ({ page }) => {
  test.slow(); // a page load and a full axe scan per route
  await page.addInitScript(() => localStorage.setItem("cpbl:theme", "dark"));
  for (const route of ROUTES) {
    await openRoute(page, route);
    await page.locator(".state-loading").waitFor({ state: "detached" });
    expect(await look(page), route).toEqual(DARK);
    await expectAccessible(page);
  }
});

test("without storage the page still opens and still switches", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
  });
  await openRoute(page, "/");
  await page.getByRole("button", { name: "切換成深色" }).click();
  expect(await look(page)).toEqual(DARK);
});

test("printing a dark page uses the light palette", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cpbl:theme", "dark"));
  await openRoute(page, "/player/batter/0000005549");
  await page.emulateMedia({ media: "print" });
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(255, 255, 255)");
});
