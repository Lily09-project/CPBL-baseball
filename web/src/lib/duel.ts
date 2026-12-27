/**
 * Two lineups against each other: the lineup lab's plate-appearance engine, played by both sides.
 *
 * Both sides bat in every inning, a tie after nine goes on to the twelfth and then stands, and each
 * pitcher throws the whole game. There is no home advantage, fielding or fatigue in the model.
 */
import { defaultLineup, hasBatter, hasPitcher, LINEUP_SIZE, lineupCdfs, matchupProbabilities, onBaseProbability } from "./lineup";
import { gameSeed, mulberry32, type Rng } from "./rng";
import type { SavedLineup } from "./router";
import { playInning, type EventProbabilities, type EventResult, type BaseOutState, type GameEvent, type Lineup } from "./sim";
import { mean, standardDeviation } from "./stats";
import type { PlayerSummary, SimInputs } from "./types";

export const DUEL_GAMES = 5000;
export const DUEL_SEED = 2026;
export const REGULATION = 9;
export const LAST_INNING = 12;
/** Margins this large or larger share one bar. */
export const MARGIN_CAP = 6;

export type Side = "a" | "b";
export interface DuelTeam { ids: string[]; pitcher: string }
/** Runs per game for each side, game by game. */
export interface DuelScores { a: number[]; b: number[] }
export interface DuelPlay { side: Side; inning: number; batter: number; event: GameEvent; before: BaseOutState; after: EventResult }

const total = (innings: readonly number[]) => innings.reduce((sum, runs) => sum + runs, 0);

/** One game as runs by inning; `a` bats first. */
export function playDuel(a: Lineup, b: Lineup, rng: Rng, onPlay?: (play: DuelPlay) => void): DuelScores {
  const sides = { a: { lineup: a, next: 0, innings: [] as number[] }, b: { lineup: b, next: 0, innings: [] as number[] } };
  for (let inning = 1; inning <= LAST_INNING; inning += 1) {
    if (inning > REGULATION && total(sides.a.innings) !== total(sides.b.innings)) break;
    for (const side of ["a", "b"] as const) {
      const team = sides[side];
      const half = playInning(team.lineup, team.next, rng, onPlay && ((batter, event, before, after) => onPlay({ side, inning, batter, event, before, after })));
      team.next += half.plateAppearances;
      team.innings.push(half.runs);
    }
  }
  return { a: sides.a.innings, b: sides.b.innings };
}

export function simulateDuels(a: Lineup, b: Lineup, games: number, seed: number, onProgress?: (done: number) => void): DuelScores {
  const scores: DuelScores = { a: new Array<number>(games), b: new Array<number>(games) };
  for (let g = 0; g < games; g += 1) {
    const game = playDuel(a, b, mulberry32(gameSeed(seed, g)));
    scores.a[g] = total(game.a);
    scores.b[g] = total(game.b);
    if (onProgress && (g + 1) % 250 === 0) onProgress(g + 1);
  }
  onProgress?.(games);
  return scores;
}

/** The two sides' outcome tables: each lineup faces the other side's pitcher. */
export function duelCdfs(sim: SimInputs, a: DuelTeam, b: DuelTeam) {
  return { a: lineupCdfs(sim, a.ids, b.pitcher), b: lineupCdfs(sim, b.ids, a.pitcher) };
}

export function summarizeDuel({ a, b }: DuelScores) {
  const margins = a.map((runs, g) => runs - b[g]!);
  const share = (test: (margin: number) => boolean) => margins.filter(test).length / margins.length;
  const win = share((m) => m > 0);
  const results = margins.map(Math.sign);
  const counts = new Array<number>(2 * MARGIN_CAP + 1).fill(0);
  for (const m of margins) counts[Math.min(Math.max(m, -MARGIN_CAP), MARGIN_CAP) + MARGIN_CAP]! += 1;
  return {
    win, tie: share((m) => m === 0), loss: share((m) => m < 0),
    runsA: mean(a), runsB: mean(b), counts,
    /** Half-width of the 95% interval on the win share, from the number of games alone. */
    winMargin: 1.96 * Math.sqrt((win * (1 - win)) / margins.length),
    /** True when more wins than losses, or the reverse, could be chance. */
    close: Math.abs(mean(results)) <= (1.96 * standardDeviation(results)) / Math.sqrt(results.length),
  };
}

const HITS: readonly GameEvent[] = ["single", "double", "triple", "home_run"];

/** What a scoring play is called; a run on an out is a sacrifice, unless nobody was put out. */
export function playName({ event, before, after }: Pick<DuelPlay, "event" | "before" | "after">): string {
  if (event === "out") return after.outs === before.outs ? "對手失誤" : "犧牲打";
  return { single: "一壘安打", double: "二壘安打", triple: "三壘安打", home_run: "全壘打", walk: "保送", strikeout: "三振" }[event];
}

/** Game `index` of the simulated ones, replayed inning by inning. */
export function replayDuel(sim: SimInputs, a: DuelTeam, b: DuelTeam, index: number, seed = DUEL_SEED) {
  const cdfs = duelCdfs(sim, a, b);
  const hits = { a: 0, b: 0 };
  const score = { a: 0, b: 0 };
  const scoring: { side: Side; inning: number; batterId: string; play: string; runs: number; a: number; b: number }[] = [];
  const innings = playDuel(cdfs.a, cdfs.b, mulberry32(gameSeed(seed, index)), (play) => {
    const { side, after } = play;
    if (HITS.includes(play.event)) hits[side] += 1;
    if (after.runs === 0) return;
    score[side] += after.runs;
    scoring.push({ side, inning: play.inning, batterId: (side === "a" ? a : b).ids[play.batter]!, play: playName(play), runs: after.runs, ...score });
  });
  return { innings, hits, score, scoring };
}

/** On-base plus slugging from the model's own shrunk rates. */
export function estimatedOps(p: EventProbabilities): number {
  return onBaseProbability(p) + (p.single + 2 * p.double + 3 * p.triple + 4 * p.home_run) / (1 - p.walk);
}

/** The club's pitcher who has faced the most batters. */
export const regularPitcher = (players: readonly PlayerSummary[], sim: SimInputs, team: string): string | undefined =>
  players.filter((p) => p.type === "pitcher" && p.team === team && hasPitcher(sim, p.player_id)).sort((x, y) => y.trials - x.trials)[0]?.player_id;

export interface Preset extends DuelTeam { name: string; note: string }

export const BEST_NAME = "全聯盟最強隊";

/** The best nine of the league by the model, then every club's regulars. */
export function duelPresets(players: readonly PlayerSummary[], sim: SimInputs, teams: readonly string[]): Preset[] {
  const ranked = players
    .filter((p) => p.type === "batter" && p.qualified && hasBatter(sim, p.player_id))
    .map((p) => ({ id: p.player_id, value: estimatedOps(sim.batters[p.player_id]!) }))
    .sort((x, y) => y.value - x.value);
  const ace = players
    .filter((p) => p.type === "pitcher" && p.qualified && hasPitcher(sim, p.player_id))
    .map((p) => ({ id: p.player_id, value: estimatedOps(sim.pitchers[p.player_id]!) }))
    .sort((x, y) => x.value - y.value)[0];
  const clubs = teams.flatMap((team) => {
    const pitcher = regularPitcher(players, sim, team);
    return pitcher ? [{ name: team, note: "打席最多的 9 人，配對戰打者最多的投手；不是官方先發名單。", ids: defaultLineup(players, sim, team), pitcher }] : [];
  });
  const best = ace ? [{ name: BEST_NAME, note: "模型估計攻擊指數（OPS）最高的 9 人，配被打最少的投手；不看守備位置。", ids: ranked.slice(0, LINEUP_SIZE).map((p) => p.id), pitcher: ace.id }] : [];
  return [...best, ...clubs].filter((p) => p.ids.length === LINEUP_SIZE);
}

/** A side from the address, or null when it names anyone this snapshot does not have. */
export function knownTeam(sim: SimInputs, value: SavedLineup | undefined): DuelTeam | null {
  if (!value?.pitcher || value.ids.length !== LINEUP_SIZE || new Set(value.ids).size !== LINEUP_SIZE) return null;
  return value.ids.every((id) => hasBatter(sim, id)) && hasPitcher(sim, value.pitcher) ? { ids: value.ids, pitcher: value.pitcher } : null;
}

const same = (x: DuelTeam, y: DuelTeam) => x.pitcher === y.pitcher && x.ids.join() === y.ids.join();
export const presetOf = (presets: readonly Preset[], team: DuelTeam) => presets.find((preset) => same(preset, team));

/** What to call the two sides; equal names are told apart. */
export function sideNames(presets: readonly Preset[], a: DuelTeam, b: DuelTeam): Record<Side, string> {
  const nameA = presetOf(presets, a)?.name ?? "你的夢幻隊";
  const nameB = presetOf(presets, b)?.name ?? "對手";
  return nameA === nameB ? { a: `${nameA}（先攻）`, b: `${nameB}（後攻）` } : { a: nameA, b: nameB };
}

/** In a challenge the sides are people, whatever lineup either of them picked. */
export const CHALLENGE_NAMES: Record<Side, string> = { a: "你的隊伍", b: "對方的隊伍" };

/** The outcome in one line; a challenge says it to the person who opened it. */
export function duelHeadline({ win, loss, close }: { win: number; loss: number; close: boolean }, names: Record<Side, string>, challenge: boolean): string {
  if (close) return challenge ? "這張戰帖難分勝負，兩隊勢均力敵" : `${names.a}和${names.b}，勢均力敵`;
  const chance = Math.round(100 * Math.max(win, loss));
  if (!challenge) return `${names[loss > win ? "b" : "a"]}贏面大，每 100 場贏 ${chance} 場`;
  return win > loss ? `這張戰帖你贏面大，每 100 場贏 ${chance} 場` : `對方贏面大，每 100 場贏 ${chance} 場，換幾個人再試試`;
}

/** The batter's estimated OPS against this pitcher. */
export const opsAgainst = (sim: SimInputs, batterId: string, pitcherId: string) => estimatedOps(matchupProbabilities(sim, batterId, pitcherId));
