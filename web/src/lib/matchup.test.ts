import { describe, expect, it } from "vitest";
import { groupByTeam, matchupProbabilities, onBaseProbability } from "./lineup";
import { choosePair, leagueWeight, matchup, OUTCOMES, outOfHundred, printedGap, swapSides } from "./matchup";
import type { EventProbabilities } from "./sim";
import type { PlayerSummary, SimInputs } from "./types";

const events = (over: Partial<EventProbabilities> = {}): EventProbabilities => {
  const base = { single: 0.18, double: 0.03, triple: 0.005, home_run: 0.01, walk: 0.09, strikeout: 0.16, out: 0, ...over };
  return { ...base, out: 1 - (base.single + base.double + base.triple + base.home_run + base.walk + base.strikeout) };
};

const player = (type: "batter" | "pitcher", id: string, team: string, trials: number, mean: number, qualified = true): PlayerSummary => ({
  player_id: id, name: id, team, type, position: "", trials, qualified, metrics: {}, percentiles: {}, trend: "steady",
  talent: { [type === "batter" ? "obp" : "k_rate"]: { raw: mean, mean, low: mean, high: mean } },
});

const sim: SimInputs = {
  events: [], league: events(), stabilizers: { batter_pa: 120, pitcher_bf: 150 },
  batters: { slugger: events({ home_run: 0.05, single: 0.2 }), rookie: events(), other: events({ walk: 0.12 }) },
  pitchers: { ace: events({ strikeout: 0.3, single: 0.13 }), middle: events(), closer: events({ strikeout: 0.25 }) },
};
const players = [
  player("batter", "slugger", "甲", 200, 0.4), player("batter", "rookie", "乙", 5, 0.5, false), player("batter", "other", "乙", 90, 0.33),
  player("pitcher", "ace", "乙", 180, 0.3), player("pitcher", "middle", "甲", 210, 0.15), player("pitcher", "closer", "甲", 60, 0.24),
  player("batter", "unknown", "甲", 300, 0.9),
];

describe("matchup", () => {
  it("uses the lineup simulator's own probabilities, so the two pages cannot disagree", () => {
    const { duel, batterUsual } = matchup(sim, "slugger", "ace");
    const direct = matchupProbabilities(sim, "slugger", "ace");
    expect(duel.onBase).toBe(onBaseProbability(direct));
    expect(duel.outcomes).toEqual({
      hit: direct.single + direct.double + direct.triple, home_run: direct.home_run, walk: direct.walk, strikeout: direct.strikeout, out: direct.out,
    });
    expect(batterUsual.onBase).toBe(onBaseProbability(matchupProbabilities(sim, "slugger")));
  });

  it("covers every plate appearance exactly once", () => {
    const all = matchup(sim, "slugger", "ace");
    for (const view of Object.values(all)) {
      const total = OUTCOMES.reduce((sum, { key }) => sum + view.outcomes[key], 0);
      expect(total).toBeCloseTo(1, 10);
      expect(view.onBase).toBeCloseTo(view.outcomes.hit + view.outcomes.home_run + view.outcomes.walk, 10);
    }
  });

  it("moves in the expected direction: a strikeout pitcher costs the batter times on base", () => {
    const { duel, batterUsual, pitcherUsual, league } = matchup(sim, "slugger", "ace");
    expect(duel.outcomes.strikeout).toBeGreaterThan(batterUsual.outcomes.strikeout);
    expect(duel.onBase).toBeLessThan(batterUsual.onBase);
    expect(pitcherUsual.onBase).toBeLessThan(league.onBase);
  });

  it("refuses players without figures instead of guessing", () => {
    expect(() => matchup(sim, "slugger", "nobody")).toThrow("沒有投手");
    expect(() => matchup(sim, "constructor", "ace")).toThrow("沒有打者");
  });
});

describe("printed figures", () => {
  it("compares the figures as printed, so the sentence always matches the two numbers beside it", () => {
    expect(printedGap(0.34449, 0.3355)).toBe(0.8); // 34.4% and 33.6%
    expect(printedGap(0.2004, 0.1996)).toBe(0);
    expect(printedGap(0.1, 0.25)).toBe(-15);
  });

  it("splits 100 plate appearances without losing or adding one", () => {
    const thirds = outOfHundred({ hit: 1 / 3, home_run: 1 / 3, walk: 1 / 3, strikeout: 0, out: 0 });
    expect(Object.values(thirds).reduce((a, b) => a + b, 0)).toBe(100);
    const { duel } = matchup(sim, "slugger", "ace");
    const counts = outOfHundred(duel.outcomes);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(100);
    for (const { key } of OUTCOMES) expect(Math.abs(counts[key] - duel.outcomes[key] * 100)).toBeLessThan(1);
  });

  it("states how much of a small sample's estimate is the league average", () => {
    expect(leagueWeight(players[1]!, sim)).toBeCloseTo(120 / 125);
    expect(leagueWeight(players[3]!, sim)).toBeCloseTo(150 / 330);
  });
});

describe("choosing the two players", () => {
  it("lists the players under their clubs and leaves out clubs without any", () => {
    const groups = groupByTeam(["甲", "乙", "丙"], players.filter((p) => p.type === "pitcher"));
    expect(groups.map((g) => [g.team, g.items.map((p) => p.player_id)])).toEqual([["甲", ["middle", "closer"]], ["乙", ["ace"]]]);
  });

  it("starts with the best qualified batter against the best strikeout pitcher of another club", () => {
    const pair = choosePair(players, sim)!;
    expect([pair.batter.player_id, pair.pitcher.player_id]).toEqual(["slugger", "ace"]);
    expect(pair.batters.map((p) => p.player_id)).not.toContain("unknown");
  });

  it("keeps the players from the address and replaces only an unknown one", () => {
    expect(choosePair(players, sim, "rookie", "middle")).toMatchObject({ batter: { player_id: "rookie" }, pitcher: { player_id: "middle" } });
    const half = choosePair(players, sim, "rookie", "nobody")!;
    expect([half.batter.player_id, half.pitcher.player_id]).toEqual(["rookie", "closer"]);
    expect(choosePair(players, sim, undefined, "middle")!.batter.team).toBe("乙");
    expect(choosePair([], sim)).toBeNull();
  });

  it("turns the inning over with each club's busiest player", () => {
    const next = swapSides(players, sim, players[0]!, players[3]!)!;
    expect([next.batter.player_id, next.pitcher.player_id]).toEqual(["other", "middle"]);
    expect(swapSides(players.filter((p) => p.type === "batter"), sim, players[0]!, players[3]!)).toBeNull();
  });
});
