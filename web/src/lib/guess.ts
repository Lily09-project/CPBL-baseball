/**
 * 猜猜我是誰: one player a day, guessed from the stat line.
 *
 * The data is frozen, so the day alone decides the player: everyone gets the same one, and nothing has
 * to be fetched or stored on a server. Progress stays in this browser as two short lists of strings.
 */
import { formatInnings, TAIPEI_OFFSET_MS } from "./format";
import { mulberry32 } from "./rng";
import type { PlayerDetail, PlayerSummary, PlayerType } from "./types";

export const MAX_TRIES = 6;
/** The daily player has played a lot; practice draws from everyone with enough of a sample. */
export const REGULAR_TRIALS = 200;
export const TODAY_KEY = "cpbl:guess:today";
export const HISTORY_KEY = "cpbl:guess:history";
/** Days played after they were over: "3:2" or "3:x" when finished, "3>id,id" while still going. */
export const MAKEUP_KEY = "cpbl:guess:makeup";
const OPEN_MAKEUPS = 10;
const HISTORY_DAYS = 300;
const FIRST_DAY = Date.UTC(2026, 11, 26);
const SKIP = "skip-";

/** Which puzzle a moment belongs to; the day changes at midnight in Taipei. A wrong clock before the first day gets the first one. */
export const puzzleNumber = (now: Date): number => Math.max(1, Math.floor((now.getTime() + TAIPEI_OFFSET_MS - FIRST_DAY) / 86_400_000) + 1);

/** The day of a puzzle, "2026-12-26". */
export const puzzleDate = (puzzle: number): string => new Date(FIRST_DAY + (puzzle - 1) * 86_400_000).toISOString().slice(0, 10);
/** Only days that are over can be made up; today's and later ones wait for their day. */
export const isPast = (puzzle: number, today: number): boolean => Number.isInteger(puzzle) && puzzle >= 1 && puzzle < today;

/** Same order in every browser: sorted by id first, then shuffled with a fixed seed. */
function shuffled(players: readonly PlayerSummary[], seed: number): PlayerSummary[] {
  const order = [...players].sort((a, b) => (a.type + a.player_id < b.type + b.player_id ? -1 : 1));
  const rng = mulberry32(seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Batters on odd days and pitchers on even days; nobody comes back before everybody has had a turn. */
export function dailyPlayer(players: readonly PlayerSummary[], puzzle: number): PlayerSummary | undefined {
  const type: PlayerType = puzzle % 2 === 1 ? "batter" : "pitcher";
  const regulars = players.filter((p) => p.type === type && p.qualified && p.trials >= REGULAR_TRIALS);
  if (regulars.length === 0) return undefined;
  const turn = Math.floor((puzzle - 1) / 2);
  return shuffled(regulars, 1000 + Math.floor(turn / regulars.length))[turn % regulars.length];
}

/** Everybody who can be asked for in practice; the position in this list is the number in the address. */
export const practicePlayers = (players: readonly PlayerSummary[]): PlayerSummary[] => shuffled(players.filter((p) => p.qualified), 77);

/** The people who can be the answer, so also the only ones worth guessing. */
export const candidates = (players: readonly PlayerSummary[], type: PlayerType): PlayerSummary[] => players.filter((p) => p.type === type && p.qualified);

export const isSkip = (attempt: string): boolean => attempt.startsWith(SKIP);
/** Skips are numbered, because a stored list keeps each string once. */
export const skipAttempt = (attempts: readonly string[]): string => `${SKIP}${attempts.length + 1}`;

export interface Game { attempts: string[]; won: boolean; over: boolean; hints: number }
export function gameOf(attempts: readonly string[], answerId: string): Game {
  const hit = attempts.indexOf(answerId);
  const used = attempts.slice(0, hit < 0 ? MAX_TRIES : Math.min(hit + 1, MAX_TRIES));
  const won = used.includes(answerId);
  return { attempts: used, won, over: won || used.length >= MAX_TRIES, hints: used.length - (won ? 1 : 0) };
}

/** Today's attempts are stored behind the puzzle's number, so yesterday's never count for today. */
export const storedAttempts = (stored: readonly string[], puzzle: number): string[] => (stored[0] === `#${puzzle}` ? stored.slice(1) : []);
export const storeAttempts = (puzzle: number, attempts: readonly string[]): string[] => [`#${puzzle}`, ...attempts];

/** One finished day: the puzzle and the attempt that got it, or x. */
export function recordResult(history: readonly string[], puzzle: number, game: Game): string[] {
  if (!game.over || history.some((line) => line.startsWith(`${puzzle}:`))) return [...history];
  return [...history, `${puzzle}:${game.won ? game.attempts.length : "x"}`].slice(-HISTORY_DAYS);
}

/** How a finished puzzle went: the attempt that got it, 0 for a miss, undefined when it is not in the list. */
export function resultOf(lines: readonly string[], puzzle: number): number | undefined {
  const found = lines.map((line) => /^(\d{1,6}):([1-6x])$/.exec(line)).find((match) => match && Number(match[1]) === puzzle);
  return found ? (found[2] === "x" ? 0 : Number(found[2])) : undefined;
}

export const makeupAttempts = (makeups: readonly string[], puzzle: number): string[] =>
  makeups.find((line) => line.startsWith(`${puzzle}>`))?.slice(`${puzzle}>`.length).split(",").filter(Boolean) ?? [];

/** Keep a made-up day where it stands. A finished one stays as it was the first time. */
export function storeMakeup(makeups: readonly string[], puzzle: number, game: Game): string[] {
  if (resultOf(makeups, puzzle) !== undefined) return [...makeups];
  const others = makeups.filter((line) => !line.startsWith(`${puzzle}>`));
  if (game.over) return [...others, `${puzzle}:${game.won ? game.attempts.length : "x"}`].slice(-HISTORY_DAYS);
  // Unfinished days take more room; only the latest few are kept, so the list always fits.
  const open = others.filter((line) => line.includes(">"));
  const dropped = open.slice(0, Math.max(0, open.length - OPEN_MAKEUPS + 1));
  return [...others.filter((line) => !dropped.includes(line)), `${puzzle}>${game.attempts.join(",")}`];
}

export interface Tally { played: number; won: number; streak: number; best: number; byAttempt: number[] }
/** `today` keeps a run alive until the day is over: yesterday's win still counts while today's is unanswered. */
export function tally(history: readonly string[], today: number): Tally {
  const results = new Map<number, number>();
  for (const line of history) {
    const found = /^(\d{1,6}):([1-6x])$/.exec(line);
    if (found) results.set(Number(found[1]), found[2] === "x" ? 0 : Number(found[2]));
  }
  const byAttempt = new Array<number>(MAX_TRIES).fill(0);
  let best = 0, run = 0, previous = Number.NaN;
  for (const [puzzle, attempt] of [...results].sort((a, b) => a[0] - b[0])) {
    if (attempt > 0) byAttempt[attempt - 1]! += 1;
    run = attempt === 0 ? 0 : puzzle === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = puzzle;
  }
  return { played: results.size, won: byAttempt.reduce((a, b) => a + b, 0), streak: previous >= today - 1 ? run : 0, best, byAttempt };
}

const rate = (value: number | null | undefined) => (typeof value === "number" ? value.toFixed(3).replace(/^0(?=\.)/, "") : "—");
const count = (value: number | null | undefined) => (typeof value === "number" ? String(Math.round(value)) : "—");
const two = (value: number | null | undefined) => (typeof value === "number" ? value.toFixed(2) : "—");

/** The four figures shown from the start, for the mystery player and for everyone guessed. */
export const CLUES: Record<PlayerType, { key: string; label: string; show: (value: number | null | undefined) => string }[]> = {
  batter: [
    { key: "batting_average", label: "打擊率", show: rate },
    { key: "home_runs", label: "全壘打", show: count },
    { key: "stolen_bases", label: "盜壘", show: count },
    { key: "ops", label: "OPS", show: rate },
  ],
  pitcher: [
    { key: "era", label: "防禦率", show: two },
    { key: "innings_pitched", label: "局數", show: formatInnings },
    { key: "strikeouts", label: "三振", show: count },
    { key: "whip", label: "WHIP", show: two },
  ],
};
export const clueFigures = (detail: PlayerDetail) => CLUES[detail.type].map((clue) => ({ label: clue.label, value: clue.show(detail.stats[clue.key]) }));

export interface Hint { title: string; text: string }
/** Five hints, from vague to nearly giving it away. Every one is read from the player's own data. */
export function hintsFor(detail: PlayerDetail, nameOf: (id: string) => { name: string; team: string } | undefined): Hint[] {
  const { stats } = detail;
  const workload = detail.type === "batter"
    ? `${count(stats.pa)} 個打席，被三振 ${count(stats.strikeouts)} 次，選到 ${count(stats.walks)} 次保送。`
    : `面對 ${count(stats.batters_faced)} 位打者，保送 ${count(stats.walks)} 次，被打 ${count(stats.home_runs_allowed)} 支全壘打。`;
  const twin = detail.similar[0] && nameOf(detail.similar[0].player_id);
  const letters = [...detail.name].filter((c) => /[\p{L}\p{N}]/u.test(c));
  return [
    { title: "出賽量", text: workload },
    { title: "強項", text: detail.notes[0]?.text ?? "沒有特別突出的單項。" },
    { title: "球隊", text: `效力於${detail.team}。` },
    { title: "最像誰", text: twin ? `成績輪廓最接近的球員是${twin.name}（${twin.team}）。` : "沒有成績相近的球員。" },
    { title: "名字", text: `名字有 ${letters.length} 個字，第一個字是「${letters[0]}」。` },
  ];
}
