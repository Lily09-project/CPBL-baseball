import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { appStarted, menuLink } from "./fixtures";

test("opens the decision lab from the CPBL site and returns to the homepage", async ({ page }) => {
  await page.goto("./");
  await appStarted(page);
  await (await menuLink(page, "教練決策")).click();
  await expect(page).toHaveURL(/\/decision-lab\/$/);
  await expect(page.getByRole("heading", { name: /中職數據實驗室.*臨場用人決策/ })).toBeVisible();
  await page.getByRole("link", { name: "返回實驗室首頁" }).click();
  await expect(page.getByRole("navigation", { name: "主要頁面" })).toBeVisible();
});

test("the decision lab shares the site's light and dark choice", async ({ page }) => {
  await page.goto("./decision-lab/");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe("rgb(255, 255, 255)");
  const button = page.getByRole("button", { name: "切換成深色" });
  const box = await button.boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
  await button.click();
  expect(await background()).toBe("rgb(18, 22, 20)");
  await page.reload();
  expect(await background()).toBe("rgb(18, 22, 20)");
  await page.getByRole("link", { name: "返回實驗室首頁" }).click();
  await appStarted(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "切換成淺色" }).click();
  await page.goto("./decision-lab/");
  expect(await background()).toBe("rgb(255, 255, 255)");
});

test("every view of the decision lab stays readable in the dark", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => localStorage.setItem("cpbl:theme", "dark"));
  await page.goto("./decision-lab/");
  const readable = async (view: string) => {
    const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`)), view).toEqual([]);
  };
  const lineup = page.locator('.feature-nav [data-page="lineup"]');
  await expect(lineup).toBeEnabled({ timeout: 20_000 });
  await readable("before a situation is set");
  await page.locator(".btn-demo:visible").first().click();
  await expect(page.locator("#resultBody")).toBeVisible();
  await readable("an evaluated situation");
  await lineup.click();
  await expect(page.locator("#lineupPage")).toBeVisible();
  await expect(page.locator("#lineupApply")).toHaveCSS("background-color", "rgb(243, 241, 234)");
  await readable("the lineup");
  await page.locator('#audienceSeg [data-entry="review"]').click();
  await expect(page.locator("#backtestBar")).toBeVisible();
  await readable("one day");
  await page.locator('#backtestSeg [data-sub="replay"]').click();
  await expect(page.locator("#replayPanel")).toBeVisible();
  await readable("the replay");
});
