import { expect, openRoute, test } from "./fixtures";

test("compares two teams and restores their selection from the address", async ({ page }) => {
  await openRoute(page, "/teams?left=unavailable");
  await page.getByText("選兩隊並排比較").click();
  const left = page.getByLabel("球隊 A");
  const right = page.getByLabel("球隊 B");
  const a = await left.inputValue();
  const b = await right.inputValue();
  expect(a).not.toBe(b);
  await left.selectOption(b);
  await expect(right).toHaveValue(a);
  await expect(page.getByTestId("team-head-to-head").locator("thead th").nth(1)).toHaveText(b);
  await page.reload();
  await expect(page.getByTestId("team-head-to-head")).toBeVisible();
  await expect(left).toHaveValue(b);
  await expect(right).toHaveValue(a);
  await right.selectOption(b);
  await expect(left).toHaveValue(a);
  await expect(right).toHaveValue(b);
  await expect(page.getByTestId("team-head-to-head").locator("thead th").nth(2)).toHaveText(b);
});
