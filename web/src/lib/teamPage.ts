/** What one club's page shows, all read from the exported snapshot. */
import { rankOf } from "./teams";
import type { LeagueData, PlayerSummary, TeamRow } from "./types";

export interface TeamMeasure {
  key: string;
  label: string;
  higherIsBetter: boolean;
  value: (team: TeamRow) => number;
  show: (value: number) => string;
}

export const TEAM_MEASURES: TeamMeasure[] = [
  { key: "win_pct", label: "勝率", higherIsBetter: true, value: (t) => t.win_pct, show: (v) => v.toFixed(3) },
  { key: "scored", label: "每場得分", higherIsBetter: true, value: (t) => t.runs_scored / t.games, show: (v) => v.toFixed(2) },
  { key: "allowed", label: "每場失分", higherIsBetter: false, value: (t) => t.runs_allowed / t.games, show: (v) => v.toFixed(2) },
  { key: "pythag", label: "期望勝率", higherIsBetter: true, value: (t) => t.pythag_win_pct, show: (v) => v.toFixed(3) },
];

export interface PlacedMeasure extends TeamMeasure {
  rank: number;
  /** Every club's place on a line from the worst (0) to the best (1) value. */
  marks: { team: string; value: number; at: number }[];
}

export function placeTeam(league: LeagueData, team: TeamRow): PlacedMeasure[] {
  return TEAM_MEASURES.map((measure) => {
    const values = league.teams.map(measure.value);
    const low = Math.min(...values), span = Math.max(...values) - low;
    const marks = league.teams.map((t) => {
      const value = measure.value(t);
      const share = span > 0 ? (value - low) / span : 0.5;
      return { team: t.team, value, at: measure.higherIsBetter ? share : 1 - share };
    });
    return { ...measure, marks, rank: rankOf(measure.value(team), values, measure.higherIsBetter)! };
  });
}

/** Place in the standings by winning percentage; clubs level on it share the place. */
export const standing = (league: LeagueData, team: TeamRow): number => rankOf(team.win_pct, league.teams.map((t) => t.win_pct), true)!;

/** Wins that the run difference alone would give, with the export's own rounding. */
export const expectedWins = (team: TeamRow): number => team.wins - team.luck_wins;

/** A club's best players by estimate. Everyone who has played counts; the page marks small samples. */
export function topPlayers(players: readonly PlayerSummary[], team: string, type: PlayerSummary["type"], key: string, limit: number): PlayerSummary[] {
  return players
    .filter((p) => p.team === team && p.type === type && p.trials > 0 && p.talent[key]?.mean != null)
    .sort((a, b) => b.talent[key]!.mean! - a.talent[key]!.mean! || b.trials - a.trials)
    .slice(0, limit);
}
