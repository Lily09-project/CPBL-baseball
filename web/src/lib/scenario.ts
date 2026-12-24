import type { TeamRow } from "./types";

/** Compare two win percentages without division, so equal records compare as exactly equal. */
const compare = (wa: number, la: number, wb: number, lb: number) => wa * (wb + lb) - wb * (wa + la);

export interface ScenarioRow { team: string; wins: number; losses: number; pct: number; rank: number }

/** Final table when each team wins the given number of its remaining games; ties rank equal. */
export function scenarioTable(teams: readonly TeamRow[], extra: Readonly<Record<string, number>>): ScenarioRow[] {
  const rows = teams.map((t) => {
    const left = t.simulation.games_remaining;
    const more = Math.min(Math.max(Math.round(extra[t.team] ?? 0), 0), left);
    return { team: t.team, wins: t.wins + more, losses: t.losses + left - more };
  });
  return rows
    .map((r) => ({
      ...r, pct: r.wins + r.losses ? r.wins / (r.wins + r.losses) : 0,
      rank: 1 + rows.filter((o) => compare(o.wins, o.losses, r.wins, r.losses) > 0).length,
    }))
    .sort((a, b) => a.rank - b.rank || b.wins - a.wins || a.team.localeCompare(b.team, "zh-Hant"));
}

export type Fate = "clinched" | "possible" | "out";

/**
 * What winning k of the remaining games is worth, for every k. "clinched" holds even if every rival wins out
 * and "out" even if every rival loses out. The schedule is unknown, so neither uses who still plays whom.
 */
export function fates(teams: readonly TeamRow[], team: string): Fate[] {
  const own = teams.find((t) => t.team === team);
  if (!own) return [];
  const rivals = teams.filter((t) => t.team !== team);
  const left = own.simulation.games_remaining;
  return Array.from({ length: left + 1 }, (_, k) => {
    const w = own.wins + k, l = own.losses + left - k;
    if (rivals.every((r) => compare(w, l, r.wins + r.simulation.games_remaining, r.losses) > 0)) return "clinched";
    return rivals.some((r) => compare(r.wins, r.losses + r.simulation.games_remaining, w, l) > 0) ? "out" : "possible";
  });
}

/** Wins and losses balance across the league, so without ties the extra wins must total half the team-games left. */
export function requiredWins(teams: readonly TeamRow[]): number {
  return teams.reduce((sum, t) => sum + t.simulation.games_remaining, 0) / 2;
}
