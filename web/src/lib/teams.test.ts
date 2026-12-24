import { describe, expect, it } from "vitest";
import { fates, requiredWins, scenarioTable } from "./scenario";
import { rankOf, teamTotals } from "./teams";
import { dailySeries, dayNumber } from "./trajectory";
import type { PlayerDetail, TeamRow } from "./types";

const team = (name: string, wins: number, losses: number, left: number) => ({ team: name, wins, losses, simulation: { games_remaining: left } }) as TeamRow;
const player = (stats: Record<string, number | null>, onBase = 0) => ({ stats, talent: { obp: { raw: onBase, mean: null, low: null, high: null } } }) as unknown as PlayerDetail;

describe("team totals", () => {
  it("recomputes rates from counts instead of averaging players", () => {
    const bats = [
      player({ pa: 100, ab: 90, hits: 27, doubles: 5, triples: 1, home_runs: 2, walks: 8, strikeouts: 20, stolen_bases: 3 }, 0.36),
      player({ pa: 1, ab: 1, hits: 1, doubles: 0, triples: 0, home_runs: 1, walks: 0, strikeouts: 0, stolen_bases: null }, 1),
    ];
    const arms = [player({ innings_pitched: 9, batters_faced: 40, earned_runs: 3, hits_allowed: 8, home_runs_allowed: 1, walks: 2, strikeouts: 9 })];
    const { batting, pitching } = teamTotals("A", bats, arms, 3);
    expect(batting.avg).toBeCloseTo(28 / 91);
    expect(batting.slg).toBeCloseTo((28 + 5 + 2 + 9) / 91);
    expect(batting.onBase).toBeCloseTo(37 / 101);
    expect(batting.steals).toBe(3);
    expect(pitching).toMatchObject({ era: 3, whip: 10 / 9 });
    expect(pitching.fip).toBeCloseTo((13 + 6 - 18) / 9 + 3);
    expect(teamTotals("B", [], [], 3)).toMatchObject({ batting: { avg: null }, pitching: { era: null, fip: null } });
  });

  it("shares ranks on ties and respects direction", () => {
    expect([3, 1, 3, 2].map((v, _, all) => rankOf(v, all, true))).toEqual([1, 4, 1, 3]);
    expect(rankOf(1, [3, 1, null], false)).toBe(1);
    expect(rankOf(null, [3, null], true)).toBeNull();
  });
});

describe("season scenarios", () => {
  const teams = [team("A", 33, 24, 3), team("B", 31, 23, 6), team("C", 23, 32, 5)];

  it("ranks the final table and keeps inputs inside the games left", () => {
    const rows = scenarioTable(teams, { A: 1, B: 99, C: -4 });
    expect(rows.map((r) => [r.team, r.wins, r.losses, r.rank])).toEqual([["B", 37, 23, 1], ["A", 34, 26, 2], ["C", 23, 37, 3]]);
    expect(scenarioTable(teams, { A: 1, B: 3 }).slice(0, 2).map((r) => r.rank)).toEqual([1, 1]);
    expect(requiredWins(teams)).toBe(7);
    // Tied games leave unequal totals: 30-20 is ahead of 31-29 despite fewer wins.
    expect(scenarioTable([team("A", 31, 29, 0), team("B", 30, 20, 0)], {}).map((r) => r.team)).toEqual(["B", "A"]);
  });

  it("agrees with trying every combination of results", () => {
    for (const own of teams) {
      const others = teams.filter((t) => t !== own);
      fates(teams, own.team).forEach((fate, k) => {
        const ranks: { rank: number; alone: boolean }[] = [];
        for (let i = 0; i <= others[0]!.simulation.games_remaining; i += 1)
          for (let j = 0; j <= others[1]!.simulation.games_remaining; j += 1) {
            const table = scenarioTable(teams, { [own.team]: k, [others[0]!.team]: i, [others[1]!.team]: j });
            const mine = table.find((r) => r.team === own.team)!;
            ranks.push({ rank: mine.rank, alone: table.filter((r) => r.rank === 1).length === 1 });
          }
        const expected = ranks.every((r) => r.rank === 1 && r.alone) ? "clinched" : ranks.some((r) => r.rank === 1) ? "possible" : "out";
        expect(fate, `${own.team} +${k}`).toBe(expected);
      });
    }
    expect(fates(teams, "?")).toEqual([]);
  });
});

it("keeps the last value of each day in date order", () => {
  expect(dailySeries([{ t: "2026-08-09", v: 2 }, { t: "2026-08-06", v: 1 }, { t: "2026-08-09T20:00", v: 3 }])).toEqual([{ t: "2026-08-06", v: 1 }, { t: "2026-08-09", v: 3 }]);
  expect(dayNumber("2026-08-09") - dayNumber("2026-08-06")).toBe(3);
});
