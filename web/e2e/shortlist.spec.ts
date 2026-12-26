import { expect, openRoute, showPlayerActions, test } from "./fixtures";

test("shortlist persists two distinct selections across reload", async ({ page }) => {
  await openRoute(page, "/player/batter/0000000132");
  const shelf = page.getByTestId("shortlist");
  await shelf.locator("summary").click();
  await shelf.getByRole("button", { name: /^加入 / }).first().click();
  await shelf.getByRole("button", { name: /^加入 / }).first().click();
  await page.reload();
  await shelf.locator("summary").click();
  await expect(shelf.locator("li")).toHaveCount(2);
  await showPlayerActions(page);
  await page.getByRole("link", { name: "前往代打評估" }).click();
  await expect(page.locator('[data-page="evaluation"]').first()).toBeEnabled({ timeout: 15000 });
  await page.getByRole("link", { name: "返回打者檔案" }).click();
  await expect(page).toHaveURL(/player\/batter\/0000000132/);
});

test("dragging the first batter moves the original pick and preserves the order on reload", async ({ page }) => {
  await openRoute(page, "/lineup");
  const slots = page.getByTestId("lineup-slots");
  const first = await slots.locator("select").first().inputValue();
  await slots.locator(".slot-no").first().evaluate(el => el.scrollIntoView({ block: "center" }));
  await slots.locator(".slot-no").first().dragTo(slots.locator(".slot-no").nth(1));
  await expect(slots.locator("select").nth(1)).toHaveValue(first);
  await page.reload();
  await expect(slots.locator("select").nth(1)).toHaveValue(first);
});
