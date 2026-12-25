import { describe, expect, it } from "vitest";
import { expectedWins, placeTeam, standing, topPlayers } from "./teamPage";
import type { LeagueData, PlayerSummary, TeamRow } from "./types";

const team = (name: string, wins: number, scored: number, allowed: number, luck = 0) =>
  ({ team: name, games: 50, wins, losses: 50 - wins, ties: 0, win_pct: wins / 50, runs_scored: scored, runs_allowed: allowed, pythag_win_pct: scored / (scored + allowed), luck_wins: luck }) as TeamRow;
const league = { teams: [team("甲", 30, 250, 200, 1.4), team("乙", 30, 200, 150, -2), team("丙", 15, 150, 250)] } as LeagueData;

describe("a club's page", () => {
  it("places the club on every measure, with the best value always on the right", () => {
    const [winPct, scored, allowed] = placeTeam(league, league.teams[1]!);
    expect(winPct).toMatchObject({ rank: 1 });
    expect(scored).toMatchObject({ rank: 2 });
    expect(scored!.marks.map((m) => m.at)).toEqual([1, 0.5, 0]);
    // Fewest runs allowed is best, so the line is turned around.
    expect(allowed).toMatchObject({ rank: 1 });
    expect(allowed!.marks.map((m) => m.at)).toEqual([0.5, 1, 0]);
  });

  it("puts every club in the middle when they are level", () => {
    const level = { teams: [team("甲", 25, 200, 200), team("乙", 25, 200, 200)] } as LeagueData;
    for (const row of placeTeam(level, level.teams[0]!)) expect(row.marks.map((m) => m.at)).toEqual([0.5, 0.5]);
  });

  it("shares a place between clubs level on winning percentage", () => {
    expect(league.teams.map((t) => standing(league, t))).toEqual([1, 1, 3]);
  });

  it("derives expected wins from the exported difference", () => {
    expect(expectedWins(league.teams[0]!)).toBeCloseTo(28.6);
    expect(expectedWins(league.teams[1]!)).toBe(32);
  });

  it("lists the best estimates of this club only, and nobody who has not played", () => {
    const p = (id: string, club: string, trials: number, mean: number | null) =>
      ({ player_id: id, team: club, type: "batter", trials, talent: { obp: { raw: mean, mean, low: mean, high: mean } } }) as unknown as PlayerSummary;
    const players = [p("a", "甲", 100, 0.33), p("b", "甲", 0, 0.9), p("c", "甲", 4, 0.35), p("d", "乙", 100, 0.5), p("e", "甲", 90, null)];
    expect(topPlayers(players, "甲", "batter", "obp", 5).map((x) => x.player_id)).toEqual(["c", "a"]);
    expect(topPlayers(players, "甲", "batter", "obp", 1)).toHaveLength(1);
    expect(topPlayers(players, "甲", "pitcher", "k_rate", 5)).toEqual([]);
  });
});
