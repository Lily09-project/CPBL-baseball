import { expect, openRoute, test } from "./fixtures";

test("shortlist persists two distinct selections across reload", async ({ page }) => {
  await openRoute(page, "/player/batter/0000000132");
  const shelf = page.getByTestId("shortlist");
  await shelf.locator("summary").click();
  await shelf.getByRole("button", { name: /^加入 / }).first().click();
  await shelf.getByRole("button", { name: /^加入 / }).first().click();
  await page.reload();
  await shelf.locator("summary").click();
  await expect(shelf.locator("li")).toHaveCount(2);
  await page.getByRole("link", { name: "前往代打評估" }).click();
  await page.getByRole("link", { name: "返回打者檔案" }).click();
  await expect(page).toHaveURL(/player\/batter\/0000000132/);
});
