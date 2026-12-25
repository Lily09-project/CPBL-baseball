import { combineLog5, cumulative, type EventProbabilities } from "./sim";
import type { PlayerSummary, SimInputs } from "./types";

export const LINEUP_SIZE = 9;

// Ids come from the URL, so look them up as own keys only: `?ids=constructor`
// must not resolve to Object.prototype members.
export const hasBatter = (sim: SimInputs, id: string): boolean => Object.hasOwn(sim.batters, id);
export const hasPitcher = (sim: SimInputs, id: string): boolean => Object.hasOwn(sim.pitchers, id);

/** Select options grouped by club, busiest player first; clubs without anyone to list are left out. */
export function groupByTeam(teams: readonly string[], list: readonly PlayerSummary[]): { team: string; items: PlayerSummary[] }[] {
  return teams
    .map((team) => ({ team, items: list.filter((p) => p.team === team).sort((a, b) => b.trials - a.trials) }))
    .filter((group) => group.items.length > 0);
}

/** The team's nine batters with the most plate appearances, in that order. */
export function defaultLineup(players: readonly PlayerSummary[], sim: SimInputs, team: string): string[] {
  return players
    .filter((p) => p.type === "batter" && p.team === team && hasBatter(sim, p.player_id))
    .sort((a, b) => b.trials - a.trials || a.player_id.localeCompare(b.player_id))
    .slice(0, LINEUP_SIZE)
    .map((p) => p.player_id);
}

/**
 * Fill missing slots: first from `preferred` (normally the selected team's
 * default lineup, so a short URL keeps the team the select shows), then with
 * the league's busiest remaining batters.
 */
export function completeLineup(
  ids: readonly string[],
  players: readonly PlayerSummary[],
  sim: SimInputs,
  preferred: readonly string[] = [],
): string[] {
  const chosen = ids.filter((id, i) => hasBatter(sim, id) && ids.indexOf(id) === i).slice(0, LINEUP_SIZE);
  if (chosen.length === LINEUP_SIZE) return chosen;
  const fromPreferred = preferred.filter((id, i) => hasBatter(sim, id) && preferred.indexOf(id) === i && !chosen.includes(id));
  const filled = [...chosen, ...fromPreferred].slice(0, LINEUP_SIZE);
  if (filled.length === LINEUP_SIZE) return filled;
  const extras = players
    .filter((p) => p.type === "batter" && hasBatter(sim, p.player_id) && !filled.includes(p.player_id))
    .sort((a, b) => b.trials - a.trials || a.player_id.localeCompare(b.player_id));
  return [...filled, ...extras.slice(0, LINEUP_SIZE - filled.length).map((p) => p.player_id)];
}

/** How many distinct URL ids have no batter in the current snapshot. */
export function unknownBatterIds(ids: readonly string[], sim: SimInputs): number {
  return new Set(ids.filter((id) => !hasBatter(sim, id))).size;
}

export function matchupProbabilities(sim: SimInputs, batterId: string, pitcherId?: string): EventProbabilities {
  const batter = hasBatter(sim, batterId) ? sim.batters[batterId] : undefined;
  if (!batter) throw new Error(`沒有打者 ${batterId} 的模擬資料`);
  const pitcher = pitcherId && hasPitcher(sim, pitcherId) ? sim.pitchers[pitcherId] : undefined;
  return combineLog5(batter, pitcher ?? sim.league, sim.league);
}

export function lineupCdfs(sim: SimInputs, ids: readonly string[], pitcherId?: string): number[][] {
  return ids.map((id) => cumulative(matchupProbabilities(sim, id, pitcherId)));
}

export function onBaseProbability(p: EventProbabilities): number {
  return p.single + p.double + p.triple + p.home_run + p.walk;
}

export function extraBaseProbability(p: EventProbabilities): number {
  return p.double + p.triple + p.home_run;
}

export function moveSlot<T>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}
