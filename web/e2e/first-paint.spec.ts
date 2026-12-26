import { expect, fetchJson, test } from "./fixtures";
import type { Page } from "@playwright/test";

/** Hold back the app's script; the returned function lets it through. */
async function holdScript(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/.*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  return () => release();
}

test("on an inner page the site name and a loading message show before the script arrives", async ({ page }) => {
  const release = await holdScript(page);
  await page.goto("./#/data", { waitUntil: "commit" });
  await expect(page.getByText("中職數據實驗室").filter({ visible: true }).first()).toBeVisible();
  await expect(page.locator(".boot")).toBeVisible();
  await expect(page.locator(".boot")).toContainText("載入中");
  // The front page is in the file too, but must never flash on another page.
  await expect(page.locator("#home-title")).toBeHidden();
  const before = await page.locator(".boot-page .brand").boundingBox();
  release();
  await expect(page.locator("main h1")).toHaveText("資料可信度");
  await expect(page.locator(".boot")).toHaveCount(0);
  // The real header lands where the static one was, so nothing jumps.
  const after = await page.locator(".brand").boundingBox();
  expect(Math.abs(after!.y - before!.y) + Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(1);
});

test("the front page can be read before the script arrives, and nothing moves when the app takes over", async ({ page }) => {
  interface League { teams: { team: string; simulation: { first_place_probability: number } }[] }
  await page.addInitScript(() => {
    const w = window as unknown as { shift: number; spinner: boolean };
    w.shift = 0;
    w.spinner = false;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.shift += (entry as PerformanceEntry & { value: number }).value;
    }).observe({ type: "layout-shift", buffered: true });
    new MutationObserver(() => { if (document.querySelector(".state-loading")) w.spinner = true; }).observe(document, { childList: true, subtree: true });
  });
  const release = await holdScript(page);
  await page.goto("./", { waitUntil: "commit" });
  const title = page.locator("#home-title");
  await expect(title).toBeVisible();
  await expect(page.locator(".boot")).toBeHidden();
  const league = await fetchJson<League>(page, "league.json");
  const leader = [...league.teams].sort((a, b) => b.simulation.first_place_probability - a.simulation.first_place_probability)[0]!;
  await expect(title).toHaveText("想先看哪位中職球員？");
  await expect(page.locator("#odds-title")).toHaveText(`9 月 30 日當時，${leader.team}離半季第一最近`);
  await expect(page.locator(".hero-figure")).toHaveText(`${(leader.simulation.first_place_probability * 100).toFixed(1)}%`);

  const places = () => page.evaluate(() => ["#home-title", ".start-search", ".start-daily", ".start-play", ".hero-figure", ".hero-odds", "[data-testid=standings]", ".site-nav", ".site-tools", ".site-footer"]
    .map((selector) => { const { x, y, width, height } = document.querySelector(selector)!.getBoundingClientRect(); return [x, y, width, height].map(Math.round); }));
  const words = () => page.locator("#main").innerText();
  const before = await places(), read = await words();
  release();
  await expect(page.locator("[data-prerendered]")).toHaveCount(0);
  expect(await places()).toEqual(before);
  expect(await words()).toBe(read);
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => { const w = window as unknown as { shift: number; spinner: boolean }; return [w.shift, w.spinner]; })).toEqual([0, false]);
});

test("a front page whose data fails the check is replaced by the error, not left standing", async ({ page, watch }) => {
  await page.route("**/data/league.json", (route) => route.fulfill({ contentType: "application/json", body: '{"teams":[]}' }));
  await page.goto("./");
  await expect(page.getByRole("alert")).toContainText("資料完整性檢查失敗");
  await expect(page.locator(".hero-figure")).toHaveCount(0);
  watch.errors.length = 0; // a rejected file is the point of this test
});

test("a front page whose data cannot be fetched says so and offers a reload", async ({ page, watch }) => {
  await page.route("**/data/league.json", (route) => route.fulfill({ status: 503, body: "" }));
  await page.goto("./");
  await expect(page.getByRole("alert")).toContainText("無法顯示這個頁面");
  await expect(page.locator(".hero-figure")).toHaveCount(0);
  await page.unroute("**/data/league.json");
  await page.getByRole("button", { name: "重新載入頁面" }).click();
  await expect(page.locator("[data-prerendered]")).toHaveCount(0);
  await expect(page.getByTestId("standings")).toBeVisible();
  watch.errors.length = 0; // the failed request is the point of this test
});

test("a menu link followed before the app has loaded opens that page", async ({ page }) => {
  const release = await holdScript(page);
  await page.goto("./", { waitUntil: "commit" });
  await page.getByRole("link", { name: "看完整季末模擬" }).click();
  release();
  await expect(page.locator("main h1").first()).toHaveText("季末戰績模擬");
});

test("the open page's data is requested before the other pages' code", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url().split("/").at(-1)!));
  await page.route("**/data/players.json", async (route) => { await held; await route.continue(); });
  await page.goto("./#/talent");
  await expect(page.locator(".state-loading")).toBeVisible();
  await page.waitForTimeout(1000);
  expect(asked).toContain("players.json");
  expect(asked.filter((name) => /^Season-.*\.js$/.test(name))).toEqual([]);
  const later = page.waitForRequest(/\/Season-.*\.js$/);
  release();
  await later;
});

test("the search opened and the menu used before the app has loaded are not lost", async ({ page }) => {
  const release = await holdScript(page);
  await page.goto("./", { waitUntil: "commit" });
  await page.locator(".start-search").click();
  release();
  await expect(page.locator("[data-prerendered]")).toHaveCount(0);
  await expect(page.getByRole("dialog").getByRole("combobox")).toBeFocused();
});
