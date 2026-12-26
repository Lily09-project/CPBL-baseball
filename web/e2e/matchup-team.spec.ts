import { expect, expectAccessible, fetchJson, menuLink, openRoute, test, showPlayerActions } from "./fixtures";

interface Player { player_id: string; name: string; team: string; type: "batter" | "pitcher"; trials: number; qualified: boolean }
interface League { teams: { team: string; wins: number; losses: number; luck_wins: number; simulation: { first_place_probability: number } }[] }
type Events = Record<"single" | "double" | "triple" | "home_run" | "walk" | "strikeout" | "out", number>;
interface Sim { league: Events; batters: Record<string, Events>; pitchers: Record<string, Events> }

/** Worked out here from the published file, independently of the site's own code. */
function onBase(sim: Sim, batter: string, pitcher?: string) {
  const keys = Object.keys(sim.league) as (keyof Events)[];
  const weight = (k: keyof Events) => (sim.batters[batter]![k] * (pitcher ? sim.pitchers[pitcher]![k] : sim.league[k])) / sim.league[k];
  const total = keys.reduce((sum, k) => sum + weight(k), 0);
  return keys.filter((k) => k !== "strikeout" && k !== "out").reduce((sum, k) => sum + weight(k), 0) / total;
}
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

test.describe("打者對投手", () => {
  test("the headline and the table state the published model's figures for the chosen pair", async ({ page }) => {
    await openRoute(page, "/");
    const players = await fetchJson<Player[]>(page, "players.json");
    const sim = await fetchJson<Sim>(page, "sim.json");
    const batter = players.find((p) => p.type === "batter" && p.qualified && p.team === "味全龍")!;
    const pitcher = players.find((p) => p.type === "pitcher" && p.qualified && p.team === "樂天桃猿")!;
    await openRoute(page, `/matchup?batter=${batter.player_id}&pitcher=${pitcher.player_id}`);
    const duel = onBase(sim, batter.player_id, pitcher.player_id), usual = onBase(sim, batter.player_id);
    const gap = (Math.round(duel * 1000) - Math.round(usual * 1000)) / 10;
    await expect(page.getByTestId("page-answer").getByRole("heading")).toHaveText(
      `${batter.name}上壘機率 ${pct(duel)}，${gap === 0 ? "和平常一樣" : `比平常${gap > 0 ? "高" : "低"} ${Math.abs(gap).toFixed(1)} 個百分點`}`);
    await expect(page.getByTestId("page-answer")).toContainText("這是模型估計，不是兩人的歷史對戰紀錄");
    await expect(page.getByTestId("hundred-grid").locator("i")).toHaveCount(100);
    await page.getByText("以表格檢視資料").nth(1).click();
    const cells = page.getByTestId("matchup-table").locator("tbody tr");
    await expect(cells.last()).toContainText(pct(duel));
    const shares = await cells.locator("td:nth-child(2)").allInnerTexts();
    expect(shares.slice(0, 5).reduce((sum, text) => sum + Number.parseFloat(text), 0)).toBeCloseTo(100, 0);
    await expectAccessible(page);
  });

  test("changing people updates the address, survives a reload, and the sides can be swapped", async ({ page }) => {
    await openRoute(page, "/matchup");
    const batter = page.getByLabel("打者", { exact: true }), pitcher = page.getByLabel("投手", { exact: true });
    await batter.selectOption({ index: 3 });
    await pitcher.selectOption({ index: 5 });
    const chosen = [await batter.inputValue(), await pitcher.inputValue()];
    await expect(page).toHaveURL(new RegExp(`batter=${chosen[0]}&pitcher=${chosen[1]}`));
    await page.reload();
    await expect(batter).toHaveValue(chosen[0]!);
    await expect(pitcher).toHaveValue(chosen[1]!);

    const teams = () => page.locator(".picker-facts").allInnerTexts().then((texts) => texts.map((t) => t.split("・")[0]));
    const [batting, pitching] = await teams();
    await page.getByRole("button", { name: "攻守互換" }).click();
    await expect(batter).not.toHaveValue(chosen[0]!);
    expect(await teams()).toEqual([pitching, batting]);

    await page.locator(".alternatives").first().locator("a").nth(2).click();
    await expect(pitcher).not.toHaveValue(chosen[1]!);
    await expect(page).toHaveURL(new RegExp(`pitcher=${await pitcher.inputValue()}`));
  });

  test("saved players can be brought in, and small samples are marked", async ({ page }) => {
    await openRoute(page, "/");
    const players = await fetchJson<Player[]>(page, "players.json");
    const sim = await fetchJson<Sim>(page, "sim.json");
    const small = players.find((p) => p.type === "batter" && !p.qualified && sim.batters[p.player_id])!;
    await page.evaluate((id) => localStorage.setItem("cpbl:players:batter", JSON.stringify([id])), small.player_id);
    await page.reload();
    await (await menuLink(page, "打者對投手")).click();
    await expect(page.getByTestId("matchup-small")).toHaveCount(0);
    await page.getByRole("button", { name: small.name, exact: true }).click();
    await expect(page.getByLabel("打者", { exact: true })).toHaveValue(small.player_id);
    await expect(page.getByTestId("matchup-small")).toContainText(`${small.name}只有 ${small.trials} 打席`);
  });

  test("the player page and the lineup lab lead here with the same people", async ({ page }) => {
    await openRoute(page, "/player/batter/0000000132");
    await showPlayerActions(page);
    await page.locator("main").getByRole("link", { name: "打者對投手", exact: true }).click();
    await expect(page.getByLabel("打者", { exact: true })).toHaveValue("0000000132");
    const pitcher = await page.getByLabel("投手", { exact: true }).inputValue();
    await openRoute(page, `/lineup?pitcher=${pitcher}`);
    const first = await page.locator("#slot-0").inputValue();
    const shown = await page.locator(".slot-stat").first().innerText();
    await page.locator(".slot-stat").first().click();
    await expect(page.getByLabel("打者", { exact: true })).toHaveValue(first);
    await expect(page.getByLabel("投手", { exact: true })).toHaveValue(pitcher);
    const onBaseHere = Number.parseFloat((await page.getByTestId("page-answer").getByRole("heading").innerText()).match(/([\d.]+)%/)![1]!);
    expect(Math.abs(onBaseHere - Number.parseFloat(shown.match(/上壘 ([\d.]+)%/)![1]!))).toBeLessThanOrEqual(0.5);
  });

  test("an unknown id is replaced and the page says so", async ({ page }) => {
    await openRoute(page, "/matchup?batter=constructor&pitcher=9999999999");
    await expect(page.getByRole("status").filter({ hasText: "打者與投手在這份資料中找不到" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/NaN|undefined/);
  });
});

test.describe("球隊專頁", () => {
  test("standings lead to a club's page whose figures match the export", async ({ page }) => {
    await openRoute(page, "/");
    const league = await fetchJson<League>(page, "league.json");
    const second = league.teams[1]!;
    await page.getByTestId("standings").getByRole("link", { name: second.team }).click();
    await expect(page.locator("main h1")).toHaveText(second.team);
    await expect(page).toHaveTitle(new RegExp(`^${second.team}｜`));
    await expect(page.locator("main")).toBeFocused();
    await expect(page.getByTestId("page-answer").getByRole("heading")).toHaveText(`9 月 30 日當時排第 2，半季第一機率 ${pct(second.simulation.first_place_probability)}`);
    await expect(page.getByTestId("team-facts")).toContainText(`${second.wins}-${second.losses}`);
    await expect(page.getByTestId("team-facts")).toContainText(`期望 ${(second.wins - second.luck_wins).toFixed(1)} 勝`);
    for (const type of ["batter", "pitcher"]) await expect(page.getByTestId(`team-top-${type}`).locator("tbody tr")).toHaveCount(5);
    await expectAccessible(page);
  });

  test("clubs switch in place and each address opens on its own", async ({ page }) => {
    await openRoute(page, "/teams");
    await page.getByTestId("team-batting").getByRole("link", { name: "台鋼雄鷹" }).click();
    const switcher = page.getByRole("navigation", { name: "切換球隊" });
    await expect(switcher.getByRole("link")).toHaveCount(6);
    await switcher.getByRole("link", { name: "統一7-ELEVEn獅" }).click();
    await expect(page.locator("main h1")).toHaveText("統一7-ELEVEn獅");
    await expect(switcher.getByRole("link", { name: "統一7-ELEVEn獅" })).toHaveAttribute("aria-current", "page");
    await page.reload();
    await expect(page.locator("main h1")).toHaveText("統一7-ELEVEn獅");
    const share = await page.request.get(`./share/team/${encodeURIComponent("統一7-ELEVEn獅")}/`);
    expect(await share.text()).toContain('content="統一7-ELEVEn獅｜CPBL Scouting Lab"');
  });

  test("the default lineup opens in the lineup lab with the same nine", async ({ page }) => {
    await openRoute(page, `/team/${encodeURIComponent("富邦悍將")}`);
    const listed = page.getByTestId("team-lineup").locator("ol a");
    await expect(listed).toHaveCount(9);
    const names = await listed.allInnerTexts();
    await page.getByRole("link", { name: "到打線實驗室調整" }).click();
    const slots = page.getByTestId("lineup-slots").locator("select");
    await expect(slots).toHaveCount(9);
    const chosen = await slots.evaluateAll((nodes) => nodes.map((n) => (n as HTMLSelectElement).selectedOptions[0]!.text.split("（")[0]));
    expect(chosen).toEqual(names);
  });

  test("a player's club is a link, and an unknown club offers the six real ones", async ({ page }) => {
    await openRoute(page, "/player/batter/0000000132");
    await page.locator(".profile-identity").getByRole("link", { name: "樂天桃猿" }).click();
    await expect(page.locator("main h1")).toHaveText("樂天桃猿");
    await openRoute(page, "/team/nobody");
    await expect(page.getByText("找不到這支球隊")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "切換球隊" }).getByRole("link")).toHaveCount(6);
  });
});
