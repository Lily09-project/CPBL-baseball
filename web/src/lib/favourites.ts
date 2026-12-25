import type { PlayerSummary, PlayerType } from "./types";

export const FAVOURITE_LIMIT = 20;
export const favouriteKey = (type: PlayerType) => `cpbl:players:${type}`;

type Ranked = { key: string; higherIsBetter: boolean };

/** The saved players of one type that this snapshot still has, in the saved order. */
export function favouritePlayers(players: readonly PlayerSummary[], type: PlayerType, ids: readonly string[]): PlayerSummary[] {
  const known = new Map(players.filter((p) => p.type === type).map((p) => [p.player_id, p]));
  return ids.flatMap((id) => known.get(id) ?? []);
}

/** An estimate counts only when the player has observations; without any it is just the league average. */
export const estimateOf = (player: PlayerSummary, key: string): number | null => (player.trials > 0 ? player.talent[key]?.mean ?? null : null);

/** Best estimate first, whichever direction is better; players without an estimate go last. */
export function byEstimate(rows: readonly PlayerSummary[], metric: Ranked): PlayerSummary[] {
  return [...rows].sort((a, b) => {
    const x = estimateOf(a, metric.key), y = estimateOf(b, metric.key);
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return metric.higherIsBetter ? y - x : x - y;
  });
}
