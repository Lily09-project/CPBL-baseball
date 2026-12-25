import { expect, expectAccessible, openRoute, test } from "./fixtures";

const saved = (page: import("@playwright/test").Page, type: string) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]") as string[], `cpbl:players:${type}`);

test("players starred in the ranking and on a profile are compared on one page", async ({ page }) => {
  await openRoute(page, "/favorites");
  await expect(page.getByTestId("page-answer")).toContainText("收藏想追蹤的球員");
  await page.getByRole("link", { name: "從打者排行挑選" }).click();

  const ranking = page.getByTestId("talent-table").locator("tbody tr");
  const names: string[] = [];
  for (const row of [2, 0]) {
    names.push(await ranking.nth(row).locator("th a").innerText());
    await ranking.nth(row).getByRole("button", { name: /^收藏 / }).click();
    await expect(ranking.nth(row).getByRole("button", { name: /^收藏 / })).toHaveAttribute("aria-pressed", "true");
  }
  await openRoute(page, "/player/batter/0000000132");
  await page.getByRole("button", { name: "收藏球員" }).click();
  await expect(page.getByRole("button", { name: "取消收藏" })).toBeVisible();

  await page.locator(".site-tools").getByRole("link", { name: /收藏球員 ?3/ }).click();
  await expect(page.locator("main h1")).toHaveText("收藏球員");
  const table = page.getByTestId("favourites-batter");
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(3);
  // The ranking's first player has the best on-base estimate, so the headline must name them.
  await expect(page.getByTestId("page-answer").getByRole("heading")).toContainText(names[1]!);
  await expect(page.getByTestId("page-answer").getByRole("heading")).toContainText("3 位打者裡");
  await expectAccessible(page);

  await expect(rows.first().locator("th a")).toHaveText(names[0]!);
  await table.getByRole("button", { name: "上壘率" }).click();
  await expect(rows.first().locator("th a")).toHaveText(names[1]!);
  await expect(rows.first().locator("td").nth(1)).toHaveAttribute("data-best", "true");

  await rows.first().getByRole("button", { name: /^移除/ }).click();
  await expect(rows).toHaveCount(2);
  const undo = table.getByRole("button", { name: "復原" });
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(rows).toHaveCount(3);
  const before = await saved(page, "batter");
  expect(before).toHaveLength(3);
  expect(before[2]).toBe("0000000132");
  await page.reload();
  await expect(rows).toHaveCount(3);

  await table.getByRole("link", { name: "帶入打線" }).click();
  const slots = page.getByTestId("lineup-slots").locator("select");
  await expect(slots.first()).toHaveValue(before[0]!);
  await expect(slots.nth(2)).toHaveValue(before[2]!);
});

test("an existing follow list is kept and pitchers stay separate from batters", async ({ page }) => {
  await openRoute(page, "/talent?type=pitcher");
  // Reloading while the data is still arriving would abort its request.
  await expect(page.getByTestId("talent-table")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("cpbl:players:batter", JSON.stringify(["0000000132", "0000005549"])));
  await page.reload();
  await page.getByTestId("talent-table").locator("tbody tr").first().getByRole("button", { name: /^收藏 / }).click();
  await openRoute(page, "/favorites");
  await expect(page.getByTestId("favourites-batter").locator("tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("favourites-pitcher").locator("tbody tr")).toHaveCount(1);
  await expect(page.getByTestId("page-answer")).toContainText("三振能力");
});
