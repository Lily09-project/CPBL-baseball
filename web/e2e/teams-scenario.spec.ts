import { expect, openRoute, test } from "./fixtures";

test("team page lists every club with its rank", async ({ page }) => {
  await openRoute(page, "/teams");
  await expect(page.getByTestId("team-batting").locator("tbody tr")).toHaveCount(7);
  await expect(page.getByTestId("team-pitching").getByText("第 1", { exact: true })).not.toHaveCount(0);
});

test("a season scenario re-ranks the table and survives a reload", async ({ page }) => {
  await openRoute(page, "/season");
  const inputs = page.getByTestId("season-scenario").getByRole("slider");
  await expect(inputs).toHaveCount(6);
  const last = inputs.nth(1);
  const first = inputs.nth(0);
  await last.fill((await last.getAttribute("max"))!);
  await first.fill("0");
  await expect(page).toHaveURL(/wins=/);
  // Leader loses out and the runner-up wins out: the runner-up must finish above it.
  const names = await page.getByTestId("scenario-table").locator("tbody th").allTextContents();
  const [leader, runnerUp] = await inputs.evaluateAll((els) => els.slice(0, 2).map((el) => el.getAttribute("aria-label")!.replace("再贏幾場", "")));
  expect(names.indexOf(runnerUp!)).toBeLessThan(names.indexOf(leader!));
  await page.reload();
  await expect(first).toHaveValue("0");
  await page.getByRole("button", { name: "還原為模擬中位數" }).click();
  await expect(page).not.toHaveURL(/wins=/);
});

test("compared players share one trend chart", async ({ page }) => {
  await openRoute(page, "/compare?type=batter&ids=0000000132,0000000362");
  await expect(page.getByTestId("trend-compare").locator("path[stroke-width]")).toHaveCount(2);
  await openRoute(page, "/compare?type=batter&ids=0000000132");
  await expect(page.getByTestId("trend-compare")).toHaveCount(0);
});

test("the radar draws each compared player and lists OPS+", async ({ page }) => {
  await openRoute(page, "/compare?type=batter&ids=0000000132,0000000362");
  await expect(page.getByTestId("player-radar").locator("polygon[data-player]")).toHaveCount(2);
  await expect(page.getByTestId("plus-row").locator("td")).toHaveText([/^\d+$/, /^\d+$/]);
  const listed = await page.getByTestId("plus-row").locator("td").first().textContent();
  await openRoute(page, "/player/batter/0000000132");
  await expect(page.getByTestId("plus-score")).toHaveText(listed!);
});

test("each page states a conclusion that agrees with the figures below it", async ({ page }) => {
  const answer = page.getByTestId("page-answer");
  await openRoute(page, "/talent?type=batter");
  const first = await page.getByTestId("talent-table").locator("tbody tr").first().locator("th a").innerText();
  await expect(answer.getByRole("heading")).toContainText(first);

  await openRoute(page, "/lineup");
  await expect(answer.getByRole("heading")).toHaveText("排好 9 棒，看平均能得幾分");
  await page.getByRole("button", { name: /^模擬 / }).click();
  await expect(page.getByTestId("runs-per-game")).toBeVisible({ timeout: 45_000 });
  const runs = (await page.getByTestId("runs-per-game").innerText()).trim();
  await expect(answer.getByRole("heading")).toHaveText(`這套打線，平均每場得 ${runs} 分`);
  await page.getByRole("button", { name: /往後一棒$/ }).first().click();
  // A changed order drops the old result, so the headline must not keep the old figure.
  await expect(answer.getByRole("heading")).toHaveText("排好 9 棒，看平均能得幾分");

  for (const path of ["/teams", "/season", "/data", "/compare?type=batter&ids=0000005549,0000000132"]) {
    await openRoute(page, path);
    await expect(answer.getByRole("heading")).not.toBeEmpty();
    await expect(answer).not.toContainText(/NaN|undefined|Infinity/);
  }
});

test("the decision lab carries this site's look and keeps the chosen half inning readable", async ({ page }) => {
  await page.goto("./decision-lab/");
  await expect(page.locator('link[href="lab-skin.css"]')).toHaveCount(1);
  const half = page.locator("#halfSeg button[aria-pressed=true]");
  await expect(half).toBeVisible({ timeout: 15_000 });
  await expect(half).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(half).toHaveCSS("background-color", "rgb(17, 17, 17)");
});
