import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

/**
 * Every test fails if the page logs a console error, throws, or a request
 * fails — the acceptance criteria require zero of each.
 */
export const test = base.extend<{ watch: { errors: string[] } }>({
  watch: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(`console: ${m.text()}`);
      });
      page.on("requestfailed", (r) => {
        // Downloads are delivered as blob: URLs and report as "aborted" by design.
        if (r.url().startsWith("blob:")) return;
        // The app prefetches the other pages' code while idle; when a test navigates away
        // mid-download the browser aborts those requests. That is normal page behaviour,
        // not a failure. Only aborted built JS/CSS is ignored: anything else that fails,
        // and any asset that fails for another reason, is still reported.
        const aborted = r.failure()?.errorText.includes("ERR_ABORTED") ?? false;
        if (aborted && /\/assets\/[^/]+\.(?:js|css)$/.test(new URL(r.url()).pathname)) return;
        errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
      });
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
      });
      await use({ errors });
      expect(errors, "console errors, page errors or failed requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The static front page looks finished before the app has loaded; nothing on it answers until this. */
export async function appStarted(page: Page) {
  await expect(page.locator("[data-prerendered]")).toHaveCount(0);
}

export async function openRoute(page: Page, hash: string) {
  await page.goto(`./#${hash}`);
  await appStarted(page);
  await expect(page.locator("main h1").first()).toBeVisible();
}

/** A link in the site menu. Phones keep the less used pages under 更多, so it is opened when needed. */
export async function menuLink(page: Page, name: string) {
  const nav = page.getByRole("navigation", { name: "主要頁面" });
  const link = nav.getByRole("link", { name, exact: true });
  if ((await link.count()) === 0) await nav.getByText("更多", { exact: true }).click();
  await expect(link).toBeVisible();
  return link;
}

/** Phones fold the talent page's less used filters behind 更多篩選; elsewhere they are already in view. */
export async function showTalentFilters(page: Page) {
  const summary = page.locator(".talent-controls summary");
  if ((await summary.count()) > 0 && !(await page.getByLabel("只看達比較門檻").isVisible())) await summary.click();
  await expect(page.getByLabel("只看達比較門檻")).toBeVisible();
}

/** Phones fold a player's secondary actions behind 更多; elsewhere they are already in view. */
export async function showPlayerActions(page: Page) {
  await expect(page.locator(".player-actions")).toBeVisible();
  const more = page.getByRole("button", { name: "更多", exact: true });
  if (await more.isVisible()) await more.click();
}

export async function expectAccessible(page: Page) {
  // Let finite animations (the 220 ms page-in fade) settle, or axe can measure
  // half-transparent text and report a false contrast failure.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const diagnostics = await Promise.all(
    serious.flatMap((violation) =>
      violation.nodes.slice(0, 3).map(async (node) => {
        const selector = node.target.join(" ");
        const measurement =
          violation.id === "target-size"
            ? await page
                .locator(selector)
                .first()
                .evaluate((element) => {
                  const rect = element.getBoundingClientRect();
                  const style = getComputedStyle(element);
                  const center = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
                  return {
                    rect: [rect.x, rect.y, rect.width, rect.height],
                    css: { width: style.width, height: style.height, minWidth: style.minWidth, minHeight: style.minHeight, transform: style.transform },
                    centerCoveredBy: center ? { tag: center.tagName, id: center.id, className: String(center.className) } : null,
                    viewport: { width: innerWidth, height: innerHeight },
                  };
                })
                .catch(() => null)
            : null;
        return `${violation.id}: ${violation.help} → ${selector}${measurement ? ` ${JSON.stringify(measurement)}` : ""}`;
      }),
    ),
  );
  expect(diagnostics, "axe serious/critical violations").toEqual([]);
}

export async function fetchJson<T>(page: Page, name: string): Promise<T> {
  const response = await page.request.get(`./data/${name}`);
  expect(response.ok()).toBe(true);
  return (await response.json()) as T;
}
