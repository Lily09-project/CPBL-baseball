import { expect, expectAccessible, openRoute, test } from "./fixtures";

const dd = (page: import("@playwright/test").Page, side: string) => page.getByTestId("duel-board").locator(`[data-side=${side}] dd`);

test("two sides play as soon as the page opens, and the three shares make a whole", async ({ page }) => {
  await openRoute(page, "/duel");
  await expect(dd(page, "a")).toHaveText(/^\d+\.\d%$/, { timeout: 20_000 });
  const shares = await page.getByTestId("duel-board").locator("dd").allTextContents();
  expect(shares.map(parseFloat).reduce((sum, v) => sum + v, 0)).toBeCloseTo(100, 0);
  await expect(page.getByTestId("page-answer")).toContainText("模擬 5,000 場");
  await expect(page.getByTestId("page-answer")).toContainText("不是真實戰績");
  await expectAccessible(page);
});

test("changing a batter plays again, keeps the pick in the address and never repeats a player in a side", async ({ page }) => {
  await openRoute(page, "/duel");
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
  const before = await dd(page, "a").textContent();
  const side = page.getByTestId("duel-team-a");
  const nine = side.locator("details");
  if (!(await nine.evaluate((d: HTMLDetailsElement) => d.open))) await nine.locator("summary").click();
  await side.getByLabel("陣容", { exact: true }).selectOption({ label: "台鋼雄鷹" });
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
  expect(await dd(page, "a").textContent()).not.toBe(before);

  const first = side.getByRole("combobox", { name: /第 1 棒$/ });
  const second = await side.getByRole("combobox", { name: /第 2 棒$/ }).inputValue();
  await expect(first.locator(`option[value="${second}"]`)).toBeDisabled();
  const free = await first.locator("option:not(:disabled)").evaluateAll((options, current) => (options as HTMLOptionElement[]).map((o) => o.value).find((v) => v !== current)!, await first.inputValue());
  await first.selectOption(free);
  await expect(side.getByLabel("陣容", { exact: true })).toHaveValue("");
  await expect(side.getByRole("heading")).toHaveText("你的夢幻隊");
  expect(page.url()).toContain(`a=${free}`);
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
  const share = await dd(page, "a").textContent();

  await page.reload();
  await expect(dd(page, "a")).toHaveText(share!, { timeout: 20_000 });
  await expect(page.getByTestId("duel-team-a").getByRole("heading")).toHaveText("你的夢幻隊");
});

test("one game can be read inning by inning and adds up", async ({ page }) => {
  await openRoute(page, "/duel");
  const game = page.getByTestId("duel-game");
  for (let i = 1; i <= 3; i += 1) {
    await expect(game.getByRole("status")).toContainText(`第 ${i} 場`);
    for (const row of await game.locator(".linescore tbody tr").all()) {
      const cells = (await row.locator("td").allTextContents()).map(Number);
      const [runs] = cells.slice(-2);
      expect(cells.length - 2).toBeGreaterThanOrEqual(9);
      expect(cells.slice(0, -2).reduce((sum, v) => sum + v, 0)).toBe(runs);
    }
    await game.getByRole("button", { name: "換下一場" }).click();
  }
});

test("a phone shows three controls on a player's page and unfolds the rest", async ({ page }) => {
  await openRoute(page, "/player/batter/0000000132");
  const actions = page.locator(".player-actions");
  await expect(actions).toBeVisible();
  const visible = () => actions.locator("a, button").filter({ visible: true }).count();
  const phone = page.viewportSize()!.width <= 640;
  if (!phone) return expect(await visible()).toBe(7);
  expect(await visible()).toBe(3);
  const tops = await actions.locator("a, button").filter({ visible: true }).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  await page.getByRole("button", { name: "更多", exact: true }).click();
  expect(await visible()).toBe(8);
  await expectAccessible(page);
});

test("a player this snapshot does not have is reported and replaced", async ({ page }) => {
  await openRoute(page, "/duel?a=1,2,3,4,5,6,7,8,9&ap=1");
  await expect(page.getByText("已換成預設陣容")).toBeVisible();
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
});
