import { expect, test } from "./fixtures";

test("the site name and a loading message show before the script arrives", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/.*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("./", { waitUntil: "commit" });
  await expect(page.getByText("中職數據實驗室")).toBeVisible();
  await expect(page.locator(".boot")).toContainText("載入中");
  const before = await page.locator(".brand").boundingBox();
  release();
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator(".boot")).toHaveCount(0);
  // The real header lands where the static one was, so nothing jumps.
  const after = await page.locator(".brand").boundingBox();
  expect(Math.abs(after!.y - before!.y) + Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(1);
});
