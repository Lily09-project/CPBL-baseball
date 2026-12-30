import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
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

/** Buttons filled with a gradient, which axe leaves out: the lowest contrast between their words and any of its colours. */
const faintButtons = (page: Page) => page.evaluate(() => {
  const channels = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
  const luminance = (color: string) => {
    const [r, g, b] = channels(color).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  return Array.from(document.querySelectorAll("button")).filter((b) => b.getClientRects().length).flatMap((button) => {
    const { backgroundImage, color } = getComputedStyle(button);
    const ratios = (backgroundImage.match(/rgb\([^)]*\)/g) ?? []).map((stop) => {
      const [low, high] = [luminance(stop), luminance(color)].sort((a, b) => a - b);
      return (high! + 0.05) / (low! + 0.05);
    });
    return ratios.length && Math.min(...ratios) < 4.5 ? [`${button.textContent!.trim()}: ${Math.min(...ratios).toFixed(2)}`] : [];
  });
});

for (const theme of ["light", "dark"]) test(`every view of the decision lab stays readable (${theme})`, async ({ page }) => {
  test.slow();
  await page.addInitScript((saved) => localStorage.setItem("cpbl:theme", saved), theme);
  await page.goto("./decision-lab/");
  const readable = async (view: string) => {
    const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`)), view).toEqual([]);
    expect(await faintButtons(page), view).toEqual([]);
  };
  const lineup = page.locator('.feature-nav [data-page="lineup"]');
  await expect(lineup).toBeEnabled({ timeout: 20_000 });
  await readable("before a situation is set");
  await expect(page.locator(".demo-outs i").first(), "the lit out lamp").toHaveCSS("background-color", "rgb(255, 195, 102)");
  await page.locator(".btn-demo:visible").first().click();
  await expect(page.locator("#resultBody")).toBeVisible();
  await readable("an evaluated situation");
  // The key under the title explains the rings, so both use the same colours.
  const [key, rings] = await page.evaluate(() => [1, 2, 3, 4, 5].flatMap((step) => {
    const ring = document.querySelector(`.score.s${step}`);
    return ring ? [[getComputedStyle(document.querySelector(`.legend-s${step}`)!).backgroundColor, /conic-gradient\((rgb\([^)]*\))/.exec(getComputedStyle(ring).backgroundImage)?.[1]]] : [];
  }).reduce<[unknown[], unknown[]]>(([a, b], [legend, ring]) => [[...a, legend], [...b, ring]], [[], []]));
  expect(key.length).toBeGreaterThan(2);
  expect(key).toEqual(rings);
  await lineup.click();
  await expect(page.locator("#lineupPage")).toBeVisible();
  if (theme === "dark") await expect(page.locator("#lineupApply")).toHaveCSS("background-color", "rgb(243, 241, 234)");
  await readable("the lineup");
  await page.locator('#audienceSeg [data-entry="review"]').click();
  await expect(page.locator("#backtestBar")).toBeVisible();
  await readable("one day");
  await page.locator('#backtestSeg [data-sub="replay"]').click();
  await expect(page.locator("#replayPanel")).toBeVisible();
  await readable("the replay");
});

test("the mobile decision lab masthead keeps each title on a single line", async ({ page }) => {
  await page.goto("./decision-lab/");
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    const heading = page.locator(".site-header .brand h1");
    await expect(heading).toBeVisible();
    const lines = await heading.locator("span:not(.brand-sep)").evaluateAll((parts) =>
      parts.map((part) => {
        const range = document.createRange();
        range.selectNodeContents(part);
        return new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top))).size;
      }));
    expect(lines, String(width)).toEqual([1, 1]);
  }
});
