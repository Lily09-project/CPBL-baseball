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
  await expect(page.getByRole("listbox", { name: "可以猜的球員" })).toHaveCount(0);
  await input(page).focus();
  await page.keyboard.type(answer.name);
  await expect(page.getByRole("listbox", { name: "可以猜的球員" })).toBeVisible();
  await expect(page.getByRole("option", { name: answer.name })).toBeVisible();
  await page.keyboard.press("Enter"); // takes the name from the list
  await expect(page.getByRole("listbox", { name: "可以猜的球員" })).toHaveCount(0);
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

test("a missed day can be made up, is kept apart from the run of days, and later days stay shut", async ({ page }) => {
  await at(page, "2026-12-29"); // puzzle 4; the first three are over
  await page.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("cpbl:guess:history", JSON.stringify(["2:1", "3:2"])); } });
  await openRoute(page, "/guess");
  const players = await fetchJson<PlayerSummary[]>(page, "players.json");
  const answer = dailyPlayer(players, 1)!;
  const past = page.getByTestId("guess-past");
  await expect(past.getByRole("listitem")).toHaveCount(3);
  await expect(past.getByRole("listitem").nth(0)).toContainText(`第 2 次猜中，是${dailyPlayer(players, 3)!.name}`);
  await expect(past.getByRole("listitem").nth(2)).toContainText("12/26（六）");
  await expect(past).not.toContainText(answer.name);
  await expectAccessible(page);

  await past.getByRole("link", { name: /^補玩 ?第 1 題$/ }).click();
  await expect(page).toHaveURL(/#\/guess\?day=1$/);
  await expect(page.getByTestId("guess-board")).toContainText("第 1 題・12/26（六）補玩");
  await page.getByRole("button", { name: /^想不出來/ }).click();
  await page.reload();
  await expect(page.getByTestId("guess-hints").locator("[data-open]")).toHaveCount(1);
  await guess(page, answer.name);
  await expect(page.getByTestId("page-answer")).toContainText(`第 2 次猜中，是${answer.name}`);
  await expect(page.getByTestId("guess-record")).toContainText("另外補玩 1 題，猜中 1 題");
  await expect(page.getByTestId("guess-record")).toContainText("連續猜中2 天");
  await expect(past.getByRole("listitem").nth(2)).toContainText(`補玩第 2 次猜中，是${answer.name}`);
  expect(await page.evaluate(() => [localStorage.getItem("cpbl:guess:history"), localStorage.getItem("cpbl:guess:makeup"), localStorage.getItem("cpbl:guess:today")])).toEqual(['["2:1","3:2"]', '["1:2"]', null]);
  await expectAccessible(page);

  // Playing it again is allowed and changes nothing.
  await page.reload();
  await expect(page.getByText("這題你玩過了，第 2 次猜中")).toBeVisible();
  await guess(page, answer.name);
  expect(await page.evaluate(() => localStorage.getItem("cpbl:guess:makeup"))).toBe('["1:2"]');
  await page.getByRole("link", { name: "回到今天的題目" }).click();
  await expect(page.getByTestId("guess-board")).toContainText("第 4 題");

  await page.goto("./#/guess?day=5");
  await expect(page.getByText("這一題還沒開放")).toBeVisible();
  await page.goto("./#/guess?day=0");
  await expect(page.getByText("沒有這一題")).toBeVisible();
});

test("a puzzle left unfinished at midnight goes on with the attempts already spent", async ({ page }) => {
  await at(page, "2026-12-26");
  await openRoute(page, "/guess");
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: /^想不出來/ }).click();
  await at(page, "2026-12-27");
  await page.reload();
  await expect(page.getByTestId("guess-hints").locator("[data-open]")).toHaveCount(0);
  await page.getByTestId("guess-past").getByRole("link", { name: /^補玩 ?第 1 題$/ }).click();
  await expect(page.getByTestId("guess-hints").locator("[data-open]")).toHaveCount(2);
  await expect(page.getByTestId("guess-board")).toContainText("還有 4 次機會");
});
