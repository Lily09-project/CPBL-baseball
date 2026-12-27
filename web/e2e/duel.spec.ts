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

test("a lineup sent as a challenge is met by the friend, who can answer with a lineup of their own", async ({ page }) => {
  await openRoute(page, "/duel");
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
  const sent = await page.getByTestId("duel-team-a").getByRole("combobox", { name: /第 \d 棒$/ }).evaluateAll((els) => (els as HTMLSelectElement[]).map((el) => el.value));
  // Without a clipboard the address is shown to be copied by hand.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
  const box = page.getByTestId("duel-challenge");
  await box.getByRole("button", { name: "複製戰帖網址" }).click();
  const url = await box.getByRole("textbox").inputValue();
  expect(url).toContain("challenge=1");

  await page.goto("about:blank");
  await page.goto(url);
  await expect(page.getByTestId("duel-invite")).toContainText("有人向你下戰帖");
  const theirs = page.getByTestId("duel-team-b");
  await expect(theirs.getByRole("heading")).toHaveText("對方的隊伍");
  expect(await theirs.getByRole("combobox", { name: /第 \d 棒$/ }).evaluateAll((els) => (els as HTMLSelectElement[]).map((el) => el.value))).toEqual(sent);
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
  const share = (await page.getByTestId("duel-board").locator("dd").allTextContents()).map(parseFloat);
  await expect(page.getByTestId("page-answer")).toContainText(share[0]! > share[2]! ? /你贏面大|勢均力敵/ : /對方贏面大|勢均力敵/);
  await expectAccessible(page);

  // The league's best nine is not one tap away for the side that answers.
  const mine = page.getByTestId("duel-team-a");
  await expect(mine.getByLabel("陣容", { exact: true }).locator("option", { hasText: "全聯盟最強隊" })).toHaveCount(0);
  await mine.getByLabel("陣容", { exact: true }).selectOption({ label: "台鋼雄鷹" });
  await expect(page).toHaveURL(/challenge=1/);
  await expect(page.getByTestId("duel-invite")).toBeVisible();
  const answer = await mine.getByRole("combobox", { name: /第 \d 棒$/ }).evaluateAll((els) => (els as HTMLSelectElement[]).map((el) => el.value));
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
  await box.getByRole("button", { name: "複製回敬的戰帖" }).click();
  expect(decodeURIComponent(await box.getByRole("textbox").inputValue())).toContain(`b=${answer.join(",")}`);
  await page.getByRole("link", { name: "不接戰帖，自己配兩隊" }).click();
  await expect(page.getByTestId("duel-invite")).toHaveCount(0);
  await expect(mine.getByRole("heading")).toHaveText("全聯盟最強隊");
});

test("a challenge naming a player this snapshot does not have says so", async ({ page }) => {
  await openRoute(page, "/duel?b=1,2,3,4,5,6,7,8,9&bp=1&challenge=1");
  await expect(page.getByText("這張戰帖的陣容有這份資料找不到的球員")).toBeVisible();
  await expect(page.getByTestId("duel-invite")).toHaveCount(0);
  await expect(dd(page, "a")).toHaveText(/%$/, { timeout: 20_000 });
});
