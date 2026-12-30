import type { PlayerDetail } from "../src/lib/types";
import { expect, fetchJson, openRoute, test } from "./fixtures";

test("player snapshot comparison uses two distinct dates", async ({ page }) => {
  const data = await fetchJson<Record<string, PlayerDetail>>(page, "player-details-batter.json");
  const candidate = Object.values(data).find((player) => new Set(player.trajectory.series.map((point) => point.t.slice(0, 10))).size >= 2)!;
  expect(candidate).toBeDefined();
  await openRoute(page, "/player/batter/" + candidate.player_id);
  const dates = candidate.trajectory.series.map((point) => point.t.slice(0, 10)).sort();
  const panel = page.getByTestId("snapshot-change");
  await expect(panel).toContainText(dates[0]! + " 至 " + dates.at(-1)!);
  await page.getByLabel("快照比較期間").selectOption("7");
  const limit = Date.parse(dates.at(-1)!) - 7 * 86_400_000;
  const firstInWeek = dates.find((date) => Date.parse(date) >= limit);
  await expect(panel).toContainText(firstInWeek === dates.at(-1)
    ? "此期間沒有兩個不同日期的快照。"
    : firstInWeek + " 至 " + dates.at(-1)!);
});

test("duel roster saves, reloads and loads into the selected side", async ({ page }) => {
  await openRoute(page, "/duel");
  await page.getByText("我的夢幻陣容", { exact: true }).click();
  await page.getByLabel("打線名稱").fill("主場陣容");
  await page.getByRole("button", { name: "儲存打線" }).click();
  await expect(page.getByText("已儲存「主場陣容」。")).toBeVisible();
  await page.getByLabel("打線名稱").fill("主場陣容");
  await page.getByRole("button", { name: "儲存打線" }).click();
  await expect(page.getByText("已有同名打線，請換個名稱。")).toBeVisible();
  await page.reload();
  await page.getByLabel("儲存或載入到哪一隊").selectOption("b");
  await page.getByText("我的夢幻陣容", { exact: true }).click();
  await page.getByRole("button", { name: "載入 主場陣容" }).click();
  await expect(page.getByText(/已載入「主場陣容」/)).toBeVisible();
  await expect(page).toHaveURL(/b=/);
});

test("team radar follows the team picker and exposes raw figures", async ({ page }) => {
  await openRoute(page, "/teams");
  const radar = page.getByRole("region", { name: "球隊戰力雷達圖" });
  const picker = radar.getByLabel("選擇雷達圖球隊");
  const second = await picker.locator("option").nth(1).textContent();
  await picker.selectOption(second!);
  await expect(radar.getByRole("columnheader", { name: second! })).toBeVisible();
  await expect(radar.locator("tbody tr")).toHaveCount(6);
  await expect(radar.getByText("弱項", { exact: true }).first()).toBeVisible();
  const rows = radar.locator("tbody tr");
  const expected = await rows.filter({ hasText: "弱項" }).allTextContents();
  const toggle = radar.getByRole("checkbox", { name: /只看弱項/ });
  await toggle.check();
  await expect(rows).toHaveText(expected);
  await picker.selectOption({ index: 0 });
  await expect(rows.filter({ hasNotText: "弱項" })).toHaveCount(0);
  await toggle.uncheck();
  await expect(rows).toHaveCount(6);
});
