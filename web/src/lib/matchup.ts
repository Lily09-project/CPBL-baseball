/**
 * One plate appearance between a chosen batter and pitcher. The probabilities come from the same
 * log5 combination the lineup simulator draws from (lib/lineup.ts), so both pages always agree.
 */
import { hasBatter, hasPitcher, matchupProbabilities, onBaseProbability } from "./lineup";
import { combineLog5, type EventProbabilities } from "./sim";
import type { PlayerSummary, SimInputs } from "./types";

/** Five outcomes that cover every plate appearance once, in the order they are drawn. */
export const OUTCOMES = [
  { key: "hit", label: "安打（不含全壘打）", short: "安打" },
  { key: "home_run", label: "全壘打", short: "全壘打" },
  { key: "walk", label: "保送／觸身", short: "保送" },
  { key: "strikeout", label: "三振", short: "三振" },
  { key: "out", label: "其他出局", short: "出局" },
] as const;
export type OutcomeKey = (typeof OUTCOMES)[number]["key"];
export type OutcomeShares = Record<OutcomeKey, number>;

const shares = (p: EventProbabilities): OutcomeShares => ({
  hit: p.single + p.double + p.triple,
  home_run: p.home_run,
  walk: p.walk,
  strikeout: p.strikeout,
  out: p.out,
});

export interface View {
  outcomes: OutcomeShares;
  onBase: number;
}
const view = (p: EventProbabilities): View => ({ outcomes: shares(p), onBase: onBaseProbability(p) });

export interface Matchup {
  /** This batter against this pitcher. */
  duel: View;
  /** The batter against a league-average pitcher: what 平常 means on the page. */
  batterUsual: View;
  /** A league-average batter against this pitcher. */
  pitcherUsual: View;
  /** A league-average batter against a league-average pitcher. */
  league: View;
}

export function matchup(sim: SimInputs, batterId: string, pitcherId: string): Matchup {
  const pitcher = hasPitcher(sim, pitcherId) ? sim.pitchers[pitcherId] : undefined;
  if (!pitcher) throw new Error(`沒有投手 ${pitcherId} 的模擬資料`);
  return {
    duel: view(matchupProbabilities(sim, batterId, pitcherId)),
    batterUsual: view(matchupProbabilities(sim, batterId)),
    pitcherUsual: view(combineLog5(sim.league, pitcher, sim.league)),
    league: view(combineLog5(sim.league, sim.league, sim.league)),
  };
}

/** Difference in percentage points between two shares as they are printed (one decimal). */
export function printedGap(a: number, b: number): number {
  return (Math.round(a * 1000) - Math.round(b * 1000)) / 10;
}

/** Whole plate appearances out of 100 that add up to exactly 100 (largest remainder). */
export function outOfHundred(outcomes: OutcomeShares): Record<OutcomeKey, number> {
  const rows = OUTCOMES.map(({ key }) => ({ key, whole: Math.floor(outcomes[key] * 100), rest: (outcomes[key] * 100) % 1 }));
  let left = 100 - rows.reduce((sum, row) => sum + row.whole, 0);
  for (const row of [...rows].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    row.whole += 1;
    left -= 1;
  }
  return Object.fromEntries(rows.map((row) => [row.key, row.whole])) as Record<OutcomeKey, number>;
}

const known = (sim: SimInputs, p: PlayerSummary) => (p.type === "batter" ? hasBatter(sim, p.player_id) : hasPitcher(sim, p.player_id));
const busiest = (rows: readonly PlayerSummary[]) => [...rows].sort((a, b) => b.trials - a.trials || a.player_id.localeCompare(b.player_id));

/** Everyone the simulator has figures for, busiest first. */
export const available = (players: readonly PlayerSummary[], sim: SimInputs, type: PlayerSummary["type"]) =>
  busiest(players.filter((p) => p.type === type && known(sim, p)));

/**
 * The pair to show: the ids from the address when they exist, otherwise the qualified batter with
 * the best on-base estimate and the qualified pitcher with the best strikeout estimate from another club.
 */
export function choosePair(players: readonly PlayerSummary[], sim: SimInputs, batterId?: string, pitcherId?: string) {
  const batters = available(players, sim, "batter");
  const pitchers = available(players, sim, "pitcher");
  const best = (rows: PlayerSummary[], key: string) =>
    [...rows].sort((a, b) => Number(b.qualified) - Number(a.qualified) || (b.talent[key]?.mean ?? 0) - (a.talent[key]?.mean ?? 0))[0];
  const askedBatter = batters.find((p) => p.player_id === batterId);
  const askedPitcher = pitchers.find((p) => p.player_id === pitcherId);
  const otherClub = (rows: PlayerSummary[], team?: string) => (rows.some((p) => p.team !== team) ? rows.filter((p) => p.team !== team) : rows);
  const batter = askedBatter ?? best(otherClub(batters, askedPitcher?.team), "obp");
  const pitcher = askedPitcher ?? best(otherClub(pitchers, batter?.team), "k_rate");
  return batter && pitcher ? { batter, pitcher, batters, pitchers } : null;
}

/** Turn the inning over: the pitcher's club bats and the batter's club pitches, each with its busiest player. */
export function swapSides(players: readonly PlayerSummary[], sim: SimInputs, batter: PlayerSummary, pitcher: PlayerSummary) {
  const next = {
    batter: available(players, sim, "batter").find((p) => p.team === pitcher.team),
    pitcher: available(players, sim, "pitcher").find((p) => p.team === batter.team),
  };
  return next.batter && next.pitcher ? { batter: next.batter, pitcher: next.pitcher } : null;
}

/** Share of a player's estimate that is simply the league average, from the simulator's fixed stabilisers. */
export function leagueWeight(player: PlayerSummary, sim: SimInputs): number {
  const n = player.type === "batter" ? sim.stabilizers.batter_pa : sim.stabilizers.pitcher_bf;
  return n / (n + player.trials);
}
