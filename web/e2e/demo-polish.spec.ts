import { expect, fetchJson, openRoute, test } from "./fixtures";

interface IndexedPlayer {
  player_id: string;
  name: string;
  team: string;
  type: "batter" | "pitcher";
  trials: number;
  qualified: boolean;
}

const TEAM = encodeURIComponent("中信兄弟");

test("unknown lineup ids are reported and filled from the selected team", async ({ page }) => {
  await openRoute(page, `/lineup?team=${TEAM}`);
  const slots = page.getByTestId("lineup-slots").locator("select");
  await expect(slots).toHaveCount(9);
  const teamDefault = await slots.evaluateAll((nodes) => nodes.map((n) => (n as HTMLSelectElement).value));

  await page.goto(`./#/lineup?team=${TEAM}&ids=1,2,3`);
  await expect(page.getByRole("status").filter({ hasText: "網址中有 3 個球員代碼找不到" })).toBeVisible();
  await expect(page.getByLabel("以球隊預設打線填入")).toHaveValue("中信兄弟");
  expect(await slots.evaluateAll((nodes) => nodes.map((n) => (n as HTMLSelectElement).value))).toEqual(teamDefault);
});

test("the A/B comparison copies its URL and lays the two histograms out at a readable size", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => { (window as unknown as { copied: string }).copied = text; return Promise.resolve(); } },
    });
  });
  await openRoute(page, "/lineup");
  const jumpToScenarios = page.getByRole("button", { name: "跳到方案 A／B" });
  if ((page.viewportSize()?.width ?? 1440) <= 980) {
    await page.getByRole("button", { name: "跳到執行模擬" }).press("Enter");
    await expect(page.locator("#run-panel")).toBeFocused();
    await jumpToScenarios.press("Enter");
    await expect(page.getByRole("region", { name: "打線方案 A／B" })).toBeFocused();
  }
  await page.getByRole("button", { name: "儲存為 A" }).click();
  await page.getByRole("button", { name: "複製 A 到 B" }).click();
  await page.getByRole("button", { name: "複製比較網址" }).click();
  await expect(page.getByRole("status").filter({ hasText: "已複製比較網址" })).toBeVisible();
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(copied).toMatch(/^http.*#\/lineup\?.*snapshot=.*&a=.*&b=/);

  await page.getByRole("button", { name: "比較兩組打線" }).click();
  const result = page.getByTestId("paired-lineup-result");
  await expect(result).toContainText("95% 配對模擬區間");
  const boxes = await result.locator(".ab-hist").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON() as DOMRect));
  expect(boxes).toHaveLength(2);
  for (const box of boxes) expect(box.width).toBeLessThanOrEqual(561);
  const wide = (page.viewportSize()?.width ?? 0) > 760;
  if (wide) expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
  else expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 1);
});

test("without clipboard access the comparison URL is offered in a selected field", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
  });
  await openRoute(page, "/lineup");
  await page.getByRole("button", { name: "儲存為 A" }).click();
  await page.getByRole("button", { name: "複製 A 到 B" }).click();
  await page.getByRole("button", { name: "複製比較網址" }).click();
  const field = page.getByLabel("無法自動複製，請手動複製這個網址");
  await expect(field).toHaveValue(/#\/lineup\?.*&a=.*&b=/);
  await expect(field).toBeFocused();
});

test("the small-sample sidebar follows the name filter", async ({ page }) => {
  await openRoute(page, `/talent?type=batter&q=${encodeURIComponent("陳")}`);
  const traps = page.getByTestId("traps");
  await expect(traps).toContainText("名字含「陳」");
  const fold = traps.locator("summary"); // phones keep the list closed until asked
  if (await fold.count()) await fold.click();
  const names = await traps.locator("li a").allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  for (const name of names) expect(name).toContain("陳");
  const filters = page.getByRole("region", { name: "篩選條件" });
  await expect(filters.getByRole("status")).toHaveText(/符合篩選條件的球員共 [1-9]/);
  await filters.getByRole("button", { name: "跳到完整排行" }).press("Enter");
  await expect(page.getByRole("heading", { name: /^完整排行/ })).toBeFocused();
});

test("on phones the talent table keeps the estimate columns on screen", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 560, "phone layout only");
  await openRoute(page, "/talent");
  const table = page.getByTestId("talent-table");
  await expect(table.getByRole("columnheader", { name: "球隊" })).toBeHidden();
  const header = await table.getByRole("columnheader", { name: "收縮後" }).boundingBox();
  const width = page.viewportSize()!.width;
  expect(header!.x + header!.width).toBeLessThanOrEqual(width);
  const link = await table.locator("tbody th a").first().boundingBox();
  expect(link!.height).toBeGreaterThanOrEqual(44);
});

test("a pitcher's page links to the lineup lab with that pitcher selected", async ({ page }) => {
  await openRoute(page, "/");
  const players = await fetchJson<IndexedPlayer[]>(page, "players.json");
  const pitcher = players.filter((p) => p.type === "pitcher" && p.qualified).sort((a, b) => b.trials - a.trials)[0]!;
  await page.goto(`./#/player/pitcher/${pitcher.player_id}`);
  await page.getByRole("link", { name: "在打線實驗室模擬" }).click();
  await expect(page).toHaveURL(new RegExp(`pitcher=${pitcher.player_id}`));
  await expect(page.getByLabel("對手投手")).toHaveValue(pitcher.player_id);
});

test("a batter's page puts that player first in the lineup and keeps the comparison settings visible", async ({ page }) => {
  await openRoute(page, "/");
  const players = await fetchJson<IndexedPlayer[]>(page, "players.json");
  const batter = players.filter((p) => p.type === "batter" && p.qualified).sort((a, b) => b.trials - a.trials)[0]!;
  await openRoute(page, `/player/batter/${batter.player_id}`);
  await expect(page.locator(".profile-snapshot time")).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
  const action = page.getByRole("link", { name: "將球員帶入打線" });
  await action.focus();
  await action.press("Enter");
  await expect(page).toHaveURL(new RegExp(`ids=${batter.player_id}`));
  await expect(page.getByTestId("lineup-slots").locator("select").first()).toHaveValue(batter.player_id);
  await expect(page.getByTestId("lineup-comparison-settings")).toContainText(/資料快照.*5,000 場.*2026/);
});

test("search says how many more players match when the list is cut at eight", async ({ page }) => {
  await openRoute(page, "/");
  await page.getByRole("button", { name: "搜尋球員" }).click();
  const dialog = page.getByRole("dialog", { name: "搜尋球員" });
  await dialog.getByRole("combobox").fill("兄弟");
  await expect(dialog.getByRole("option")).toHaveCount(8);
  await expect(dialog.getByTestId("palette-more")).toHaveText(/^還有 \d+ 筆，請輸入更多字。$/);
});

test("an empty comparison says nothing is selected yet, not that data is missing", async ({ page }) => {
  await openRoute(page, "/compare?type=batter");
  await expect(page.locator(".state-kicker")).toHaveText("尚未選擇");
});

test("three players share a row for each comparison metric", async ({ page }) => {
  const players = await fetchJson<IndexedPlayer[]>(page, "players.json");
  const batters = players.filter((player) => player.type === "batter" && player.qualified).slice(0, 3);
  await openRoute(page, `/compare?type=batter&ids=${batters.map((player) => player.player_id).join(",")}`);
  const table = page.getByRole("region", { name: "球員指標比較表" });
  await expect(table.getByRole("columnheader")).toHaveCount(4);
  for (const batter of batters) await expect(table.getByRole("columnheader", { name: new RegExp(batter.name) })).toBeVisible();
  await expect(table.getByRole("row", { name: /上壘能力/ }).getByRole("cell")).toHaveCount(3);
  await expect(page.getByTestId("compare-grid").locator("article")).toHaveCount(3);
});
