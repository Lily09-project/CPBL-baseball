import { expect, openRoute, test } from "./fixtures";
const ROUTES = [
  "/",
  "/talent",
  "/lineup",
  "/season",
  "/matchup",
  "/duel",
  "/guess",
  "/higher?seed=12",
  "/teams",
  "/team/%E7%B5%B1%E4%B8%807-ELEVEn%E7%8D%85",
  "/player/batter/0000005549",
  "/compare?type=batter&ids=0000005549",
  "/favorites",
  "/data",
];
test("redesigned pages reflow with 200 percent text and retain reachable navigation", async ({ page }, testInfo) => {
  for (const route of ROUTES) {
    await openRoute(page, route);
    await page.locator(".state-loading").waitFor({ state: "detached" });
    await page.addStyleTag({ content: "html{font-size:200% !important}" });
    const layout = await page.evaluate(() => {
      const main = document.querySelector("main")!.getBoundingClientRect();
      const nav = document.querySelector(".site-nav")!.getBoundingClientRect();
      const offenders = Array.from(document.querySelectorAll("main *, .site-header *")).filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.right > innerWidth + 1 && !el.closest(".table-scroll, .site-nav");
      }).slice(0,8).map(el => ({ tag: el.tagName, cls: el.className, text: el.textContent?.slice(0,50) }));
      return { offenders, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        mainLeft: main.left, navRight: nav.right, navPosition: getComputedStyle(document.querySelector(".site-header")!).position };
    });
    expect(layout.overflow, route + JSON.stringify(layout.offenders)).toBeLessThanOrEqual(1);
    await expect(page.locator("main h1")).toBeVisible();
    const more = page.locator(".nav-more summary");
    if (route === "/" && await more.isVisible()) {
      await more.click();
      const list = await page.locator(".nav-more a").evaluateAll(nodes => nodes.map(n => ({ right: n.getBoundingClientRect().right, clipped: n.scrollWidth - n.clientWidth })));
      for (const item of list) expect(item.right <= page.viewportSize()!.width && item.clipped <= 1, JSON.stringify(list)).toBe(true);
      await more.click();
    }
    await testInfo.attach(route === "/" ? "home-200-percent" : route.replaceAll("/", "-") + "-200-percent",
      { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    await page.locator("style").last().evaluate(node => node.remove());
  }
});
