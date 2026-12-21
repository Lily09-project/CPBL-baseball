import { expect, test } from "@playwright/test";

test("opens the decision lab from the CPBL site and returns to the homepage", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "臨場用人決策", exact: true }).click();
  await expect(page).toHaveURL(/\/decision-lab\/$/);
  await expect(page.getByRole("heading", { name: /中職數據實驗室.*臨場用人決策/ })).toBeVisible();
  await page.getByRole("link", { name: "返回實驗室首頁" }).click();
  await expect(page.getByRole("navigation", { name: "主要頁面" })).toBeVisible();
});
