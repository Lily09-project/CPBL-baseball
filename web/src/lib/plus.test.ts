import { describe, expect, it } from "vitest";
import { mulberry32 } from "./rng";
import { leagueBaseline, plusScore, radarPoint } from "./plus";
import type { PlayerDetail } from "./types";

const batter = (pa: number, ab: number, hits: number, homers: number, onBase: number | null) =>
  ({ type: "batter", stats: { pa, ab, hits, home_runs: homers, doubles: 0, triples: 0 }, talent: { obp: { raw: onBase } } }) as unknown as PlayerDetail;
const pitcher = (innings: number, earned: number) => ({ type: "pitcher", stats: { innings_pitched: innings, earned_runs: earned }, talent: {} }) as unknown as PlayerDetail;

describe("OPS+ and ERA+", () => {
  it("matches a hand calculation", () => {
    const a = batter(100, 90, 27, 3, 0.37), b = batter(100, 90, 18, 0, 0.28);
    const league = leagueBaseline([a, b]);
    expect(league.onBase).toBeCloseTo(0.325);
    expect(league.slg).toBeCloseTo(54 / 180);
    expect(plusScore(a, league)).toBeCloseTo(100 * (0.37 / 0.325 + 0.4 / 0.3 - 1));
    const good = pitcher(90, 20), bad = pitcher(90, 40);
    expect(plusScore(good, leagueBaseline([good, bad]))).toBeCloseTo(150);
    expect(plusScore(bad, leagueBaseline([good, bad]))).toBeCloseTo(75);
  });

  it("uses exact outs, not the rounded innings in the snapshot", () => {
    // 1⅓ innings and 3 earned runs is a 20.25 ERA; dividing by 1.33 would give 20.30.
    const short = pitcher(1.33, 3), league = leagueBaseline([pitcher(90, 40)]);
    expect(plusScore(short, league)).toBeCloseTo((100 * 4) / 20.25, 9);
    expect(leagueBaseline([pitcher(0.33, 1), pitcher(0.67, 1)]).era).toBeCloseTo(18, 9);
  });

  it("returns null instead of infinity or a guess", () => {
    const league = leagueBaseline([pitcher(9, 3), batter(10, 9, 3, 0, 0.4)]);
    expect(plusScore(pitcher(5, 0), league)).toBeNull();
    expect(plusScore(pitcher(0, 0), league)).toBeNull();
    expect(plusScore(batter(3, 0, 0, 0, 1), league)).toBeNull();
    expect(plusScore(batter(3, 3, 1, 0, null), league)).toBeNull();
    expect(plusScore(pitcher(5, 1), leagueBaseline([]))).toBeNull();
  });

  it("weights back to the league average for 200 random leagues", () => {
    const draw = mulberry32(20261224);
    const between = (lo: number, hi: number) => lo + Math.floor(draw() * (hi - lo + 1));
    for (let run = 0; run < 200; run += 1) {
      const bats = Array.from({ length: between(2, 12) }, () => {
        const ab = between(1, 400), pa = ab + between(0, 60), hits = between(0, ab);
        return batter(pa, ab, hits, between(0, hits), (hits + (pa - ab)) / pa);
      });
      const league = leagueBaseline(bats);
      if (!league.slg) continue;
      // OBP weighted by PA and SLG weighted by AB must both average to 1.
      const pa = bats.reduce((t, p) => t + p.stats.pa!, 0), ab = bats.reduce((t, p) => t + p.stats.ab!, 0);
      const slg = (p: PlayerDetail) => plusScore(p, league)! / 100 + 1 - p.talent.obp!.raw! / league.onBase!;
      expect(bats.reduce((t, p) => t + p.talent.obp!.raw! * p.stats.pa!, 0) / pa / league.onBase!).toBeCloseTo(1, 9);
      expect(bats.reduce((t, p) => t + slg(p) * p.stats.ab!, 0) / ab).toBeCloseTo(1, 9);
      const arms = Array.from({ length: between(2, 12) }, () => pitcher(between(1, 180), between(1, 90)));
      const era = leagueBaseline(arms);
      const innings = arms.reduce((t, p) => t + p.stats.innings_pitched!, 0);
      expect(arms.reduce((t, p) => t + (100 / plusScore(p, era)!) * p.stats.innings_pitched!, 0) / innings).toBeCloseTo(1, 9);
    }
  });
});

it("spreads radar corners evenly from the top", () => {
  expect(radarPoint(0, 6, 100).map((v) => Math.round(v))).toEqual([0, -100]);
  expect(radarPoint(3, 6, 100).map((v) => Math.round(v))).toEqual([0, 100]);
  for (let i = 0; i < 5; i += 1) expect(Math.hypot(...radarPoint(i, 5, 40))).toBeCloseTo(40);
});
