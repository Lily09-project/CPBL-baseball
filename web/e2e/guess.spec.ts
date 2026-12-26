import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { clueFigures, dailyPlayer } from "../src/lib/guess";
import type { PlayerDetail, PlayerSummary } from "../src/lib/types";
import { expect, expectAccessible, fetchJson, openRoute, test } from "./fixtures";

const at = (page: Page, day: string) => page.clock.setFixedTime(new Date(`${day}T10:00:00+08:00`));
const input = (page: Page) => page.getByRole("combobox", { name: /^你猜是哪位/ });
async function guess(page: Page, name: string) {
  await input(page).fill(name);
  await page.getByRole("option", { name }).first().click();
  await page.getByRole("button", { name: "就猜這位" }).click();
}

test("a day's puzzle shows the figures, opens a hint per miss, is won by the right name and is remembered", async ({ page }) => {
  await at(page, "2026-12-27"); // puzzle 2: a pitcher
  await openRoute(page, "/guess");
  const players = await fetchJson<PlayerSummary[]>(page, "players.json");
  const answer = dailyPlayer(players, 2)!;
  const detail = (await fetchJson<Record<string, PlayerDetail>>(page, "player-details-pitcher.json"))[`${answer.player_id}:pitcher`]!;
  const board = page.getByTestId("guess-board");
  await expect(board).toContainText("第 2 題");
  for (const { label, value } of clueFigures(detail)) await expect(board.locator("dl > div").filter({ hasText: label })).toContainText(value);
  await expect(page.locator("main")).not.toContainText(answer.name);
  const open = page.getByTestId("guess-hints").locator("[data-open]");
  await expect(open).toHaveCount(0);
  await expectAccessible(page);

  const other = players.find((p) => p.type === "pitcher" && p.qualified && p.team === answer.team && p.player_id !== answer.player_id)!;
  await guess(page, other.name);
  await expect(page.getByRole("status").filter({ hasText: `不是${other.name}` })).toContainText("但在同一隊");
  await expect(open).toHaveCount(1);
  await expect(page.getByTestId("guess-attempts").locator("tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("guess-attempts")).toContainText("同隊");
  await page.getByRole("button", { name: /^想不出來/ }).click();
  await expect(open).toHaveCount(2);
  // A name already tried is not offered again.
  await input(page).fill(other.name);
  await expect(page.getByRole("option", { name: other.name })).toHaveCount(0);
  await input(page).fill("");

  // Closing the page does not lose the attempts.
  await page.reload();
  await expect(open).toHaveCount(2);
  await guess(page, answer.name);
  await expect(page.getByTestId("page-answer")).toContainText(`第 3 次猜中，是${answer.name}`);
  await expect(page.getByTestId("guess-record")).toContainText("連續猜中1 天");
  await expect(input(page)).toHaveCount(0);
  await expectAccessible(page);

  const [download] = await Promise.all([page.waitForEvent("download"), (async () => {
    await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
    await page.getByRole("button", { name: "存成圖片" }).click();
  })()]);
  expect(download.suggestedFilename()).toBe("cpbl-guess.png");
  expect((await readFile((await download.path())!)).readUInt32BE(16)).toBe(1080);
  await page.getByRole("link", { name: `看${answer.name}的完整數據` }).click();
  await expect(page.locator("main h1")).toHaveText(answer.name);

  // The next day is a new player with a clean board, and the run goes on.
  await at(page, "2026-12-28");
  await openRoute(page, "/guess");
  await expect(board).toContainText("第 3 題");
  await expect(open).toHaveCount(0);
  await expect(page.getByText("你已經連續猜中 1 天")).toBeVisible();
});

test("six misses give the name away, and practice does not touch the record", async ({ page }) => {
  await at(page, "2026-12-26");
  await openRoute(page, "/guess");
  const answer = dailyPlayer(await fetchJson<PlayerSummary[]>(page, "players.json"), 1)!;
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: /^想不出來/ }).click();
  await expect(page.getByTestId("page-answer")).toContainText(`謎底是${answer.name}`);
  await expect(page.getByTestId("guess-record")).toContainText("玩過1 題");
  await page.getByRole("button", { name: "再玩一題練習題" }).click();
  await expect(page).toHaveURL(/#\/guess\?practice=\d+$/);
  await expect(page.getByTestId("guess-board")).toContainText(/練習題 \d+/);
  await expect(input(page)).toBeVisible();
  await page.getByRole("button", { name: /^想不出來/ }).click();
  await expect(page.getByTestId("guess-hints").locator("[data-open]")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("cpbl:guess:history"))).toBe('["1:x"]');
  await page.goto("./#/guess?practice=9999");
  await expect(page.getByText("沒有這一題")).toBeVisible();
});

test("the puzzle can be played with the keyboard alone", async ({ page }) => {
  await at(page, "2026-12-26");
  await openRoute(page, "/guess");
  const answer = dailyPlayer(await fetchJson<PlayerSummary[]>(page, "players.json"), 1)!;
  await input(page).focus();
  await page.keyboard.type(answer.name);
  await expect(page.getByRole("option", { name: answer.name })).toBeVisible();
  await page.keyboard.press("Enter"); // takes the name from the list
  await expect(page.getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Enter"); // makes the guess
  await expect(page.getByTestId("page-answer")).toContainText(`第 1 次猜中，是${answer.name}`);
});

test("the front page starts with search, the puzzle and things to play with", async ({ page }) => {
  await openRoute(page, "/");
  await page.getByRole("button", { name: /找球員/ }).click();
  await expect(page.getByRole("combobox", { name: "輸入球員或球隊名稱" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".start-teams a")).toHaveCount(6);
  await page.getByRole("link", { name: /猜猜我是誰/ }).click();
  await expect(page.locator("main h1")).toHaveText("猜猜我是誰");
});
