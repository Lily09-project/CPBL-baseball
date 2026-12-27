import { describe, expect, it } from "vitest";
import batterFile from "../../public/data/player-details-batter.json?raw";
import pitcherFile from "../../public/data/player-details-pitcher.json?raw";
import playerFile from "../../public/data/players.json?raw";
import {
  candidates, clueFigures, dailyPlayer, gameOf, hintsFor, isPast, makeupAttempts, MAX_TRIES, practicePlayers, puzzleDate, puzzleNumber, recordResult, REGULAR_TRIALS, resultOf, skipAttempt,
  storeAttempts, storedAttempts, storeMakeup, tally,
} from "./guess";
import type { PlayerDetail, PlayerSummary, PlayerType } from "./types";

const players = JSON.parse(playerFile) as PlayerSummary[];
const details = { batter: JSON.parse(batterFile) as Record<string, PlayerDetail>, pitcher: JSON.parse(pitcherFile) as Record<string, PlayerDetail> };
const key = (p: PlayerSummary) => `${p.player_id}:${p.type}`;

describe("which player a day gets", () => {
  it("changes at midnight in Taipei and never runs before the first day", () => {
    expect(puzzleNumber(new Date("2026-12-26T00:00:00+08:00"))).toBe(1);
    expect(puzzleNumber(new Date("2026-12-26T23:59:59+08:00"))).toBe(1);
    expect(puzzleNumber(new Date("2026-12-27T00:00:00+08:00"))).toBe(2);
    expect(puzzleNumber(new Date("2027-12-26T12:00:00+08:00"))).toBe(366);
    expect(puzzleNumber(new Date("2020-01-01T00:00:00Z"))).toBe(1);
  });

  it("is the same whatever order the file is in, and swaps between batters and pitchers", () => {
    for (let day = 1; day <= 8; day++) {
      const player = dailyPlayer(players, day)!;
      expect(dailyPlayer([...players].reverse(), day)).toEqual(player);
      expect(player.type).toBe(day % 2 ? "batter" : "pitcher");
      expect(player.trials).toBeGreaterThanOrEqual(REGULAR_TRIALS);
    }
  });

  it("gives everybody a turn before anyone comes back", () => {
    const regulars = players.filter((p) => p.type === "batter" && p.qualified && p.trials >= REGULAR_TRIALS).length;
    const round = (first: number) => Array.from({ length: regulars }, (_, i) => dailyPlayer(players, 2 * (first + i) + 1)!.player_id);
    expect(new Set(round(0)).size).toBe(regulars);
    expect(new Set(round(regulars)).size).toBe(regulars);
    expect(round(regulars)).not.toEqual(round(0));
    expect(dailyPlayer([], 1)).toBeUndefined();
  });

  it("asks only for players whose figures and hints are complete, and no two share one stat line", () => {
    const pool = practicePlayers(players);
    expect(pool).toHaveLength(players.filter((p) => p.qualified).length);
    for (const type of ["batter", "pitcher"] as PlayerType[]) {
      const lines = candidates(players, type).map((p) => clueFigures(details[type][key(p)]!).map((f) => f.value).join("|"));
      expect(new Set(lines).size).toBe(lines.length);
      expect(lines.join()).not.toMatch(/—|NaN|undefined/);
    }
    const names = new Map(players.map((p) => [p.player_id, p]));
    for (const p of pool) {
      const hints = hintsFor(details[p.type][key(p)]!, (id) => names.get(id));
      expect(hints).toHaveLength(MAX_TRIES - 1);
      // Nothing before the last hint may say the name.
      for (const hint of hints) expect(hint.text).not.toContain(p.name);
      expect(hints[2]!.text).toContain(p.team);
      expect(hints[4]!.text).toContain(`「${p.name[0]}」`);
      expect(hints.map((h) => h.text).join()).not.toMatch(/—|NaN|undefined/);
    }
  });
});

describe("a game", () => {
  it("opens one hint per miss, ends on the right name and ignores anything after it", () => {
    expect(gameOf([], "a")).toEqual({ attempts: [], won: false, over: false, hints: 0 });
    expect(gameOf(["b", "skip-2"], "a")).toMatchObject({ won: false, over: false, hints: 2 });
    expect(gameOf(["b", "a", "c"], "a")).toEqual({ attempts: ["b", "a"], won: true, over: true, hints: 1 });
    expect(gameOf(["b", "c", "d", "e", "f", "g", "a"], "a")).toMatchObject({ won: false, over: true, hints: 6 });
    expect(gameOf(["b", "c", "d", "e", "f", "a"], "a")).toMatchObject({ won: true, over: true });
    expect([skipAttempt([]), skipAttempt(["skip-1"])]).toEqual(["skip-1", "skip-2"]);
  });

  it("keeps today's attempts apart from yesterday's", () => {
    expect(storedAttempts(storeAttempts(5, ["b", "skip-2"]), 5)).toEqual(["b", "skip-2"]);
    expect(storedAttempts(storeAttempts(5, ["b"]), 6)).toEqual([]);
    expect(storedAttempts([], 1)).toEqual([]);
  });

  it("records a finished day once and only when it is over", () => {
    const won = gameOf(["b", "a"], "a"), lost = gameOf(["b", "c", "d", "e", "f", "g"], "a");
    expect(recordResult([], 3, gameOf(["b"], "a"))).toEqual([]);
    expect(recordResult(["2:x"], 3, won)).toEqual(["2:x", "3:2"]);
    expect(recordResult(["3:2"], 3, lost)).toEqual(["3:2"]);
    expect(recordResult([], 4, lost)).toEqual(["4:x"]);
  });

  it("counts wins, runs of days and attempts", () => {
    expect(tally(["1:2", "2:2", "3:x", "4:1", "5:6"], 5)).toEqual({ played: 5, won: 4, streak: 2, best: 2, byAttempt: [1, 2, 0, 0, 0, 1] });
    // Today is still open: the run up to yesterday stands. A missed day ends it.
    expect(tally(["4:1", "5:6"], 6).streak).toBe(2);
    expect(tally(["4:1", "5:6"], 7).streak).toBe(0);
    expect(tally(["1:1", "3:1"], 3)).toMatchObject({ streak: 1, best: 1 });
    expect(tally(["junk", "9:7", "<b>:1"], 9)).toEqual({ played: 0, won: 0, streak: 0, best: 0, byAttempt: [0, 0, 0, 0, 0, 0] });
  });
});

describe("making up a day that was missed", () => {
  it("knows the date of a puzzle, and opens only days that are over", () => {
    expect([puzzleDate(1), puzzleDate(7), puzzleDate(367)]).toEqual(["2026-12-26", "2027-01-01", "2027-12-27"]);
    expect([0, 1, 4, 5, 6, 1.5].map((n) => isPast(n, 5))).toEqual([false, true, true, false, false, false]);
  });

  it("keeps an unfinished day where it stands, and a finished one as it was the first time", () => {
    let list = storeMakeup(["1:x"], 3, gameOf(["b"], "a"));
    expect(list).toEqual(["1:x", "3>b"]);
    expect([makeupAttempts(list, 3), makeupAttempts(list, 1), resultOf(list, 3), resultOf(list, 1)]).toEqual([["b"], [], undefined, 0]);
    list = storeMakeup(list, 3, gameOf(["b", "a"], "a"));
    expect(list).toEqual(["1:x", "3:2"]);
    expect(storeMakeup(list, 3, gameOf(["a"], "a"))).toEqual(list);
    expect(resultOf(["junk", "13:2", "3:9", "3:4"], 3)).toBe(4);
  });

  it("counts the made-up days apart from the run of days", () => {
    expect(tally(["1:2", "3:1"], 3)).toMatchObject({ played: 2, streak: 1 });
    expect(tally(storeMakeup(["9>b"], 2, gameOf(["a"], "a")), 3)).toMatchObject({ played: 1, won: 1 });
  });

  it("always fits what the browser list may hold", () => {
    let list: string[] = [];
    for (let day = 1; day <= 400; day++) list = storeMakeup(list, day, gameOf(["a"], "a"));
    const long = Array.from({ length: MAX_TRIES - 1 }, (_, i) => `000000000${i}`);
    for (let day = 9000; day < 9030; day++) list = storeMakeup(list, day, gameOf(long, "a"));
    expect(list.filter((line) => line.includes(">"))).toHaveLength(10);
    expect(makeupAttempts(list, 9029)).toEqual(long);
    expect(JSON.stringify(list).length).toBeLessThan(4096);
  });
});
