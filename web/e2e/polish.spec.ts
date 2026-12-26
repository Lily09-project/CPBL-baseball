import { expect, menuLink, openRoute, test } from "./fixtures";

test("the other pages' code is fetched while idle, so the first menu click needs no download", async ({ page }) => {
  const season = page.waitForRequest(/assets\/Season-[^/]+\.js/);
  await openRoute(page, "/");
  const link = await menuLink(page, "季末模擬");
  await (await season).response();
  // The page counts as loaded once its shared chunks and CSS have arrived too.
  await page.waitForLoadState("networkidle");
  // Watch the whole switch: the 頁面載入中 placeholder should never be drawn.
  await page.evaluate(() => {
    const w = window as unknown as { sawPlaceholder: boolean };
    w.sawPlaceholder = false;
    new MutationObserver(() => {
      if (document.querySelector("main")?.textContent?.includes("頁面載入中")) w.sawPlaceholder = true;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await link.click();
  await expect(page.locator("main h1").first()).toHaveText("季末戰績模擬");
  expect(await page.evaluate(() => (window as unknown as { sawPlaceholder: boolean }).sawPlaceholder)).toBe(false);
});

test("teams that never finish first get no bar sliver and step back visually", async ({ page }) => {
  await openRoute(page, "/season");
  const rows = page.getByTestId("title-odds").locator("li");
  await expect(rows).toHaveCount(6);
  for (const row of await rows.all()) {
    const zero = (await row.locator(".prob-value").innerText()).trim() === "0.0%";
    if (zero) {
      await expect(row).toHaveClass(/prob-out/);
      await expect(row.locator(".prob-track span")).toBeHidden();
    } else {
      await expect(row).not.toHaveClass(/prob-out/);
    }
  }
});

test("the qualified-only check box keeps its label on one line on wide screens", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, "wide layout only");
  await openRoute(page, "/talent?type=batter");
  const filters = page.getByRole("region", { name: "篩選條件" });
  const checkbox = filters.getByRole("checkbox", { name: /只看達比較門檻/ });
  await expect(checkbox).toBeVisible();
  const label = filters.locator("label").filter({ has: page.getByRole("checkbox", { name: /只看達比較門檻/ }) });
  const box = await label.boundingBox();
  expect(box!.height).toBeLessThan(48);
});

test("icons decorate the front page without changing what assistive tech reads", async ({ page }) => {
  await openRoute(page, "/");
  const icons = page.locator("svg.icon");
  expect(await icons.count()).toBeGreaterThanOrEqual(6);
  for (const icon of await icons.all()) await expect(icon).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByRole("button", { name: "搜尋球員" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^組夢幻隊打一場/ })).toBeVisible();
  await expect(page.locator(".question-icon")).toHaveCount(3);
});

test("on phones, player-name links in lists are full 44px tap targets", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 640, "phone layout only");
  await openRoute(page, "/talent?type=batter");
  const trap = page.getByTestId("traps").locator("a").first();
  await page.getByTestId("traps").locator("summary").click();
  await expect(trap).toBeVisible();
  expect((await trap.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await trap.click();
  const similar = page.getByTestId("similar-players").locator(".similar-head a").first();
  if ((await similar.count()) > 0) expect((await similar.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("the front page and season page say the 2026 season is no longer running", async ({ page }) => {
  // The snapshot is from 30 September 2026; from November 2026 on, the site must not read as live.
  await openRoute(page, "/");
  await expect(page.getByTestId("headline-insight").getByTestId("season-status")).toContainText("2026 年");
  await openRoute(page, "/season");
  await expect(page.getByTestId("snapshot-notice").getByTestId("season-status")).toContainText("2026 年");
});
