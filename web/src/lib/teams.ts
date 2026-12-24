import type { PlayerDetail } from "./types";

export interface TeamTotals {
  team: string;
  batting: { pa: number; avg: number | null; onBase: number | null; slg: number | null; hrRate: number | null; bbRate: number | null; kRate: number | null; steals: number };
  pitching: { innings: number; era: number | null; whip: number | null; fip: number | null; kRate: number | null; bbRate: number | null; hrRate: number | null };
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

/** Rates are recomputed from summed counts, never averaged across players, so a 3-PA bat cannot distort them. */
export function teamTotals(team: string, batters: readonly PlayerDetail[], pitchers: readonly PlayerDetail[], fipConstant: number): TeamTotals {
  const sum = (rows: readonly PlayerDetail[], key: string) => rows.reduce((total, p) => total + (p.stats[key] ?? 0), 0);
  const pa = sum(batters, "pa"), ab = sum(batters, "ab"), hits = sum(batters, "hits"), hr = sum(batters, "home_runs");
  const bases = hits + sum(batters, "doubles") + 2 * sum(batters, "triples") + 3 * hr;
  const reached = batters.reduce((total, p) => total + (p.talent.obp?.raw ?? 0) * (p.stats.pa ?? 0), 0);
  const ip = sum(pitchers, "innings_pitched"), bf = sum(pitchers, "batters_faced");
  const allowed = { hits: sum(pitchers, "hits_allowed"), hr: sum(pitchers, "home_runs_allowed"), bb: sum(pitchers, "walks"), so: sum(pitchers, "strikeouts") };
  return {
    team,
    batting: {
      pa, avg: ratio(hits, ab), onBase: ratio(reached, pa), slg: ratio(bases, ab), hrRate: ratio(hr, pa),
      bbRate: ratio(sum(batters, "walks"), pa), kRate: ratio(sum(batters, "strikeouts"), pa), steals: sum(batters, "stolen_bases"),
    },
    pitching: {
      innings: ip, era: ratio(9 * sum(pitchers, "earned_runs"), ip), whip: ratio(allowed.hits + allowed.bb, ip),
      fip: ip > 0 ? (13 * allowed.hr + 3 * allowed.bb - 2 * allowed.so) / ip + fipConstant : null,
      kRate: ratio(allowed.so, bf), bbRate: ratio(allowed.bb, bf), hrRate: ratio(allowed.hr, bf),
    },
  };
}

/** 1 is best; equal values share a rank and teams without a value are unranked. */
export function rankOf(value: number | null, all: readonly (number | null)[], higherIsBetter: boolean): number | null {
  if (value === null) return null;
  return 1 + all.filter((v) => v !== null && (higherIsBetter ? v > value : v < value)).length;
}
