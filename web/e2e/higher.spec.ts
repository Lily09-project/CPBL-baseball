import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { figureText, questionAt, regulars, truth, type Question } from "../src/lib/higher";
import { rankings } from "../src/lib/playerCard";
import type { PlayerDetail } from "../src/lib/types";
import { expect, expectAccessible, fetchJson, openRoute, test } from "./fixtures";

type Details = Record<string, PlayerDetail>;
const details = async (page: Page) => [await fetchJson<Details>(page, "player-details-batter.json"), await fetchJson<Details>(page, "player-details-pitcher.json")] as const;
const button = (page: Page, question: Question, right: boolean) =>
  page.getByRole("button", { name: (truth(question) === "higher") === right ? /^比較[多高]$/ : /^比較[少低]$/ });
const picture = async (page: Page) => {
  await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "存成圖片" }).click()]);
  expect((await readFile((await download.path())!)).readUInt32BE(16)).toBe(1080);
  return download.suggestedFilename();
};

test("a run goes on while the answers are right, ends on a wrong one and keeps the best", async ({ page }) => {
  await openRoute(page, "/higher?seed=12");
  const people = (await details(page)).flatMap(regulars);
  const questions = Array.from({ length: 4 }, (_, i) => questionAt(people, 12, i)!);
  const board = page.getByTestId("higher-board"), hidden = page.getByTestId("higher-hidden");
  for (const [i, question] of questions.entries()) {
    const right = i < 3;
    await expect(board).toContainText(`第 ${i + 1} 題`);
    await expect(page.getByTestId("higher-known")).toContainText(`${question.known.name}${figureText(question.known, question.figure)}`);
    await expect(hidden).toContainText(question.hidden.name);
    // The answer is not on the page before it is asked for.
    await expect(hidden).toContainText("還不知道");
    if (i === 0) await expectAccessible(page);
    await button(page, question, right).click();
    await expect(hidden).toContainText(figureText(question.hidden, question.figure));
    await expect(page.getByTestId("page-answer")).toContainText(right ? "答對了" : "答錯了");
    await expect(page.getByTestId("higher-score")).toHaveText(String(Math.min(i + 1, 3)));
    // The keyboard goes on from the button that took the place of the one just pressed.
    const next = page.getByRole("button", { name: right ? "下一題" : "再玩一輪" });
    await expect(next).toBeFocused();
    if (right) await page.keyboard.press("Enter");
  }
  await expect(page.getByTestId("page-answer")).toContainText("這一輪連續答對 3 題");
  await expect(page.getByTestId("higher-run").getByRole("listitem")).toHaveCount(4);
  await expectAccessible(page);
  expect(await picture(page)).toBe("cpbl-higher.png");

  // A new run starts from nothing, with new questions, and the best stays.
  await page.getByRole("button", { name: "再玩一輪" }).click();
  await expect(page).toHaveURL(/#\/higher$/);
  await expect(page.getByTestId("higher-score")).toHaveText("0");
  await page.reload();
  await expect(page.getByTestId("higher-best")).toHaveText("3");
});

test("the home page, the menu and a finished puzzle lead to the game, and a friend gets the same questions", async ({ page, context }) => {
  await openRoute(page, "/");
  await page.locator(".start-play").getByRole("link", { name: /^比大小/ }).click();
  await expect(page.locator("main h1")).toHaveText("比大小");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  await openRoute(page, "/higher?seed=77");
  const people = (await details(page)).flatMap(regulars);
  await button(page, questionAt(people, 77, 0)!, false).click();
  await page.getByRole("button", { name: "複製同一組題目給朋友" }).click();
  await expect(page.getByText("已複製。打開網址就是同一組題目。")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/#\/higher\?seed=77$/);
});

test("the player card ranks the best three figures in the league and can be kept as a picture", async ({ page }) => {
  await openRoute(page, "/player/batter/0000005549");
  const [batters, pitchers] = await details(page);
  const player = batters["0000005549:batter"]!;
  const card = page.getByTestId("player-card");
  const rows = card.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  const all = rankings(player, Object.values(batters));
  for (let i = 0; i < 3; i++) {
    const text = await rows.nth(i).innerText();
    const known = all.find((r) => text.includes(`${r.label} ${r.value}`))!;
    // Counted again from the file, with everyone who played enough.
    const own = player.stats[known.key]!;
    const above = Object.values(batters).filter((p) => p.qualified && (p.stats[known.key] ?? -1) > own).length;
    expect(text.replace(/\s+/g, "")).toContain(`全聯盟第${above + 1}名`);
  }
  expect(await picture(page)).toBe("cpbl-card-0000005549.png");

  // Too few innings: the figures are there, a rank is not.
  const small = Object.values(pitchers).find((p) => !p.qualified && p.trials > 0)!;
  await openRoute(page, `/player/pitcher/${small.player_id}`);
  await expect(card).toContainText("先不排名");
  await expect(rows).toHaveCount(0);
  await expect(card).not.toContainText("全聯盟第");
  await expectAccessible(page);
});
