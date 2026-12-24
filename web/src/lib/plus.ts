import type { PlayerDetail, PlayerType } from "./types";

export const PLUS_LABEL: Record<PlayerType, string> = { batter: "OPS+", pitcher: "ERA+" };

const sum = (rows: readonly PlayerDetail[], value: (p: PlayerDetail) => number) => rows.reduce((total, p) => total + value(p), 0);
const stat = (p: PlayerDetail, key: string) => p.stats[key] ?? 0;
/** The snapshot rounds thirds of an inning to 0.33 and 0.67; restore the exact outs. */
const inningsOf = (p: PlayerDetail) => Math.round(stat(p, "innings_pitched") * 3) / 3;
const totalBases = (p: PlayerDetail) => stat(p, "hits") + stat(p, "doubles") + 2 * stat(p, "triples") + 3 * stat(p, "home_runs");

/** League baselines from summed counts, so a player with three plate appearances cannot move them. */
export interface LeagueBaseline { onBase: number | null; slg: number | null; era: number | null }

export function leagueBaseline(players: readonly PlayerDetail[]): LeagueBaseline {
  const batters = players.filter((p) => p.type === "batter"), pitchers = players.filter((p) => p.type === "pitcher");
  const pa = sum(batters, (p) => stat(p, "pa")), ab = sum(batters, (p) => stat(p, "ab")), innings = sum(pitchers, inningsOf);
  return {
    onBase: pa > 0 ? sum(batters, (p) => (p.talent.obp?.raw ?? 0) * stat(p, "pa")) / pa : null,
    slg: ab > 0 ? sum(batters, totalBases) / ab : null,
    era: innings > 0 ? (9 * sum(pitchers, (p) => stat(p, "earned_runs"))) / innings : null,
  };
}

/**
 * OPS+ or ERA+ without a park factor (the snapshot has none). 100 is the league average and higher is better.
 * Null when a part is missing or the ratio is undefined, such as a 0.00 ERA.
 */
export function plusScore(player: PlayerDetail, league: LeagueBaseline): number | null {
  if (player.type === "pitcher") {
    const innings = inningsOf(player), earned = stat(player, "earned_runs");
    return league.era && innings > 0 && earned > 0 ? (100 * league.era) / ((9 * earned) / innings) : null;
  }
  const onBase = player.talent.obp?.raw, ab = stat(player, "ab");
  if (!league.onBase || !league.slg || onBase === null || onBase === undefined || ab <= 0) return null;
  return 100 * (onBase / league.onBase + totalBases(player) / ab / league.slg - 1);
}

/** Corner of a radar axis: axis 0 points up and the rest follow clockwise. */
export function radarPoint(index: number, count: number, radius: number): [number, number] {
  const angle = (2 * Math.PI * index) / count - Math.PI / 2;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}
