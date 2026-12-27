import { expect, openRoute, test } from "./fixtures";

const ALL = ["首頁", "猜球員", "真實實力", "打者對投手", "球隊比較", "比大小", "季末模擬", "打線實驗室", "夢幻隊對決", "教練決策", "資料可信度"];
const BAR = ALL.slice(0, 5);

for (const [where, path] of [["site", "./"], ["decision lab", "./decision-lab/"]] as const) {
  test(`the ${where} shows the same menu, on one line, with every page reachable`, async ({ page }) => {
    if (path === "./") await openRoute(page, "/");
    else await page.goto(path);
    const nav = page.getByRole("navigation", { name: "主要頁面" });
    const phone = page.viewportSize()!.width <= 760;
    const links = nav.getByRole("link");
    await expect(links).toHaveText(phone ? BAR : ALL);
    const boxes = await links.evaluateAll((nodes) => nodes.map((n) => { const r = n.getBoundingClientRect(); return { top: r.top, height: r.height, lines: n.getClientRects().length }; }));
    for (const box of boxes) {
      expect(box.top).toBe(boxes[0]!.top);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeLessThanOrEqual(81);
    }
    const more = nav.getByText("更多", { exact: true });
    if (!phone) return expect(more).toBeHidden();

    await more.click();
    await expect(links).toHaveText([...BAR, ...ALL.slice(5)]);
    await page.keyboard.press("Escape");
    await expect(links).toHaveText(BAR);
    await expect(more).toBeFocused();
    await more.click();
    await page.mouse.click(200, 700);
    await expect(links).toHaveText(BAR);
    await more.click();
    await nav.getByRole("link", { name: "季末模擬" }).click();
    await expect(page.locator("main h1").first()).toHaveText("季末戰績模擬");
    await expect(links).toHaveText(BAR);
  });
}

test("the phone bar still fits one line at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openRoute(page, "/");
  const nav = page.getByRole("navigation", { name: "主要頁面" });
  const tops = await nav.locator(":scope > ul > li:visible").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.right)]));
  expect(new Set(tops.map(([top]) => top)).size).toBe(1);
  expect(Math.max(...tops.map(([, right]) => right!))).toBeLessThanOrEqual(320);
});
