import { expect, openRoute, test } from "./fixtures";

test("team radar overlays another team and clears it", async ({page}) => {
  await openRoute(page, "/teams");
  const panel = page.getByRole("region", {name:"球隊戰力雷達圖"});
  const other = panel.getByLabel("疊加比較球隊");
  await other.selectOption({index:1});
  await expect(panel.locator(".rival-values")).toHaveCount(1);
  await expect(panel.getByRole("columnheader", {name:await other.inputValue()})).toBeVisible();
  await other.selectOption("");
  await expect(panel.locator(".rival-values")).toHaveCount(0);
});

test("the daily history separates practice and a simulation reports margins", async ({page}) => {
  await openRoute(page, "/guess");
  await expect(page.getByRole("region",{name:"近期每日成績"})).toContainText("今天");
  await openRoute(page, "/duel");
  await expect(page.getByRole("region",{name:"模擬關鍵表現"})).toContainText(/一分差共 [\d,]+ 場/);
});

test("comparison lists each player's advantages", async ({page}) => {
  await openRoute(page, "/compare?type=batter&ids=0000005549,0000000132");
  await expect(page.getByRole("list",{name:"各球員領先項目"}).locator("li")).toHaveCount(2);
  await openRoute(page,"/player/batter/0000005549");
  await expect(page.locator(".card-highlight")).toContainText("代表指標");
});
