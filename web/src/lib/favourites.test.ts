import { describe, expect, it } from "vitest";
import { byEstimate, estimateOf, favouritePlayers } from "./favourites";
import type { PlayerSummary, PlayerType } from "./types";

const player = (id: string, type: PlayerType, mean: number | null, trials = 40) =>
  ({ player_id: id, type, name: id, trials, talent: { m: { raw: null, mean, low: null, high: null } } }) as unknown as PlayerSummary;

const players = [player("a", "batter", 0.3), player("b", "batter", 0.4), player("c", "batter", null), player("d", "batter", 0.9, 0), player("a", "pitcher", 0.1)];

describe("favourite players", () => {
  it("keeps the saved order, one player type at a time, and drops players this snapshot lacks", () => {
    const rows = favouritePlayers(players, "batter", ["b", "gone", "a"]);
    expect(rows.map((p) => [p.player_id, p.type])).toEqual([["b", "batter"], ["a", "batter"]]);
    expect(favouritePlayers(players, "pitcher", ["a", "b"]).map((p) => p.type)).toEqual(["pitcher"]);
  });

  it("puts the best estimate first in either direction and missing ones last", () => {
    const rows = favouritePlayers(players, "batter", ["c", "a", "d", "b"]);
    expect(byEstimate(rows, { key: "m", higherIsBetter: true }).map((p) => p.player_id)).toEqual(["b", "a", "c", "d"]);
    expect(byEstimate(rows, { key: "m", higherIsBetter: false }).map((p) => p.player_id)).toEqual(["a", "b", "c", "d"]);
    // Nobody is ranked on the league average alone.
    expect(estimateOf(players[3]!, "m")).toBeNull();
  });
});
