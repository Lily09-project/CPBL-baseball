import { test, expect, openRoute } from "./fixtures";
test("home settings, persistence, scoped import and invalid files", async ({ page }) => {
  await openRoute(page, "/");
  const show = () => page.getByRole("button", { name: "首頁與個人設定" }).click();
  await show();
  const panel = page.getByRole("dialog", { name: "個人設定中心" });
  await panel.getByLabel("閱讀密度").selectOption("2");
  await panel.getByRole("checkbox").first().uncheck();
  await panel.getByText("下移").first().click();
  const pending = page.waitForEvent("download");
  await panel.getByText("匯出設定與紀錄").click();
  const path = await (await pending).path();
  await panel.getByText("還原首頁與教學").click();
  const file = panel.locator("input[type=file]");
  await file.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(panel).toContainText("無法匯入");
  await file.setInputFiles(path);
  await expect(panel).toContainText("衝突");
  page.once("dialog", (d) => void d.accept());
  await Promise.all([page.waitForEvent("load"), panel.getByText("套用並覆寫衝突").click()]);
  await show();
  await expect(panel.getByRole("checkbox").nth(1)).not.toBeChecked();
  await expect(panel.getByLabel("閱讀密度")).toHaveValue("2");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});
test("expanded chart locks two rows and closes with escape", async ({ page }) => {
  await openRoute(page, "/");
  await page.locator(".desk-zoom").first().click();
  const modal = page.locator(".desk-full[open]");
  await modal.getByText("橫向閱讀").click();
  await expect(modal.locator("select")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
});
test("scouting, roster library, order, achievements and coaching", async ({ page }) => {
  await openRoute(page, "/talent");
  await page.getByText("自訂能力排行").click();
  await page.getByLabel("最低樣本數").fill("999999");
  await expect(page.getByText(/沒有符合條件的球員，請檢查/)).toBeVisible();
  await openRoute(page, "/player/batter/0000005549");
  await page.getByText("探索相似球風").click();
  await expect(page.getByRole("region", { name: "球探工作台" })).toContainText("能力徽章");
  await openRoute(page, "/duel");
  await page.getByText("儲存雙方陣容").click();
  await page.getByLabel("對戰名稱").fill("主客測試");
  await page.getByText("保存對戰").click();
  await expect(page.getByRole("link", { name: "主客測試" })).toHaveAttribute("href", /duel\?.*a=.*b=/);
  await openRoute(page, "/lineup");
  await page.getByText("只比較棒次調整").click();
  await page
    .getByRole("button", { name: /改打第一棒/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: "比較兩組打線" })).toBeEnabled();
  await openRoute(page, "/guess");
  await expect(page.getByText(/每日成就/)).toBeVisible();
  await openRoute(page, "/matchup");
  const coach = page.locator("details").filter({ hasText: "臨場代打挑戰" });
  await coach.locator("summary").click();
  await coach.getByRole("button").first().click();
  await expect(coach).toContainText("估計值不代表");
});
test("retry restores failed data without a page reload", async ({ page, watch }) => {
  const path = "**/data/league.json*";
  await page.route(path, (r) => r.fulfill({ status: 503, body: "offline" }));
  await page.goto("./");
  const alert = page.getByRole("alert").filter({ hasText: "HTTP 503" }).first();
  await expect(alert).toBeVisible();
  const expected = new URL(path.slice(3,-1), page.url()).href;
  const injected = watch.errors.filter(x=>x==="http 503: "+expected);
  expect(injected.length).toBeGreaterThan(0);
  const console503 = "console: Failed to load resource: the server responded with a status of 503 (Service Unavailable)";
  expect(watch.errors.filter(x=>x===console503).length).toBeLessThanOrEqual(injected.length);
  for (let i=watch.errors.length-1;i>=0;i--) {
    if (watch.errors[i]==="http 503: "+expected || watch.errors[i]===console503) watch.errors.splice(i,1);
  }
  await page.unroute(path);
  await page.evaluate(() => document.body.setAttribute("data-kept", "yes"));
  await alert.getByText("只重試資料").click();
  await expect(alert).toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute("data-kept", "yes");
});
