import { expect, fetchJson, openRoute, test, showPlayerActions } from "./fixtures";

interface IndexedPlayer { player_id: string; name: string; team: string; type: "batter" | "pitcher"; qualified: boolean; trials: number }

const meta = (html: string, key: string) =>
  html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

test("each player has a share page with its own preview that forwards to the profile", async ({ page, request, baseURL }) => {
  await openRoute(page, "/");
  const players = await fetchJson<IndexedPlayer[]>(page, "players.json");
  const player = players.find((p) => p.type === "batter" && p.qualified)!;
  const response = await request.get(`${baseURL}share/player/batter/${player.player_id}/`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(meta(html, "og:title")).toBe(`${player.name}｜CPBL Scouting Lab`);
  expect(meta(html, "og:description")).toContain(player.team);
  expect(meta(html, "og:description")).toMatch(/收縮後上壘率 \.\d{3}/);
  expect(meta(html, "og:image")).toBe("https://lily09-project.github.io/CPBL-baseball/og/batter.png");
  expect(meta(html, "og:url")).toBe(`https://lily09-project.github.io/CPBL-baseball/#/player/batter/${player.player_id}`);

  await page.goto(`./share/player/batter/${player.player_id}/`);
  await expect(page).toHaveURL(new RegExp(`#/player/batter/${player.player_id}$`));
  await expect(page.locator("main h1").first()).toHaveText(player.name);
});

test("section share pages exist and their preview images are served", async ({ request, baseURL }) => {
  for (const slug of ["talent", "lineup", "season", "data", "guess", "higher"]) {
    const html = await (await request.get(`${baseURL}share/${slug}/`)).text();
    const image = meta(html, "og:image")!;
    expect(image.endsWith(`/og/${slug}.png`)).toBe(true);
    const png = await request.get(`${baseURL}og/${slug}.png`);
    expect(png.status()).toBe(200);
    expect(png.headers()["content-type"]).toContain("image/png");
  }
  for (const name of ["batter", "pitcher"]) expect((await request.get(`${baseURL}og/${name}.png`)).status()).toBe(200);
});

test("the player page copies its share link", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => { (window as unknown as { copied: string }).copied = text; return Promise.resolve(); } },
    });
  });
  await openRoute(page, "/");
  const players = await fetchJson<IndexedPlayer[]>(page, "players.json");
  const pitcher = players.find((p) => p.type === "pitcher" && p.qualified)!;
  await page.goto(`./#/player/pitcher/${pitcher.player_id}`);
  await showPlayerActions(page);
  await page.getByRole("button", { name: "複製分享連結" }).click();
  await expect(page.getByRole("status").filter({ hasText: "已複製" })).toBeVisible();
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(copied).toMatch(new RegExp(`/share/player/pitcher/${pitcher.player_id}/$`));
});
