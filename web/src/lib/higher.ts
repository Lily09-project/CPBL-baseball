/**
 * 比大小: two players, one figure, and the question which of them has more of it.
 *
 * A number decides the whole run, so the same address asks everybody the same questions in the same
 * order. The data is frozen, which keeps the answers the same as well.
 */
import { formatInnings, formatMetric } from "./format";
import { REGULAR_TRIALS } from "./guess";
import { gameSeed, mulberry32 } from "./rng";
import type { PlayerDetail, PlayerType } from "./types";

/** The longest run so far, as one number in a list. */
export const BEST_KEY = "cpbl:higher:best";
export const MAX_SEED = 999_999;

export interface Figure { type: PlayerType; key: string; label: string; unit: string; lowerIsBetter?: boolean; show: (value: number) => string }
const whole = (value: number) => String(Math.round(value));
const rate = (value: number) => formatMetric(value, "rate3");
const two = (value: number) => value.toFixed(2);

export const FIGURES: readonly Figure[] = [
  { type: "batter", key: "home_runs", label: "全壘打", unit: "支", show: whole },
  { type: "batter", key: "hits", label: "安打", unit: "支", show: whole },
  { type: "batter", key: "stolen_bases", label: "盜壘", unit: "次", show: whole },
  { type: "batter", key: "batting_average", label: "打擊率", unit: "", show: rate },
  { type: "batter", key: "obp", label: "上壘率", unit: "", show: rate },
  { type: "batter", key: "ops", label: "OPS", unit: "", show: rate },
  { type: "pitcher", key: "strikeouts", label: "三振", unit: "次", show: whole },
  { type: "pitcher", key: "era", label: "防禦率", unit: "", lowerIsBetter: true, show: two },
  { type: "pitcher", key: "whip", label: "WHIP", unit: "", lowerIsBetter: true, show: two },
  { type: "pitcher", key: "innings_pitched", label: "投球局數", unit: "局", show: formatInnings },
];

export interface Question { figure: Figure; known: PlayerDetail; hidden: PlayerDetail }
export type Call = "higher" | "lower";

const valueOf = (player: PlayerDetail, figure: Figure) => player.stats[figure.key];
export const figureText = (player: PlayerDetail, figure: Figure) => figure.show(valueOf(player, figure)!);
/** What the hidden player is, seen from the known one. */
export const truth = ({ figure, known, hidden }: Question): Call => (valueOf(hidden, figure)! > valueOf(known, figure)! ? "higher" : "lower");

/** The people worth asking about: they played enough for their figures to be known. */
export const regulars = (details: Record<string, PlayerDetail>): PlayerDetail[] => Object.values(details).filter((p) => p.qualified && p.trials >= REGULAR_TRIALS);

/** Every figure once before any comes back. */
function figureAt(seed: number, index: number): Figure {
  const order = [...FIGURES], rng = mulberry32(gameSeed(seed, 100_000 + Math.floor(index / FIGURES.length)));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order[index % order.length]!;
}

/**
 * Question `index` of a run, counted from 0. The two start far apart in the ranking and get closer with every
 * right answer. They never show the same figure, so there is always one right answer.
 */
export function questionAt(people: readonly PlayerDetail[], seed: number, index: number): Question | undefined {
  const figure = figureAt(seed, index);
  const ranked = people
    .filter((p) => p.type === figure.type && typeof valueOf(p, figure) === "number")
    .sort((a, b) => valueOf(a, figure)! - valueOf(b, figure)! || (a.player_id < b.player_id ? -1 : 1));
  const rng = mulberry32(gameSeed(seed, index));
  const apart = Math.max(1, Math.round((Math.max(0.05, 0.45 - 0.04 * index) + 0.15 * rng()) * (ranked.length - 1)));
  let low = Math.floor(rng() * Math.max(1, ranked.length - apart)), high = Math.min(low + apart, ranked.length - 1);
  const same = () => figureText(ranked[low]!, figure) === figureText(ranked[high]!, figure);
  while (high > low && high < ranked.length - 1 && same()) high++;
  while (low > 0 && same()) low--;
  if (high <= low || same()) return undefined;
  const pair = [ranked[low]!, ranked[high]!];
  if (rng() < 0.5) pair.reverse();
  return { figure, known: pair[0]!, hidden: pair[1]! };
}

/** "多 4 支", "高 .031": how far the hidden player is from the known one. */
export function gapText({ figure, known, hidden }: Question): string {
  const gap = Math.abs(valueOf(hidden, figure)! - valueOf(known, figure)!);
  const more = truth({ figure, known, hidden }) === "higher";
  return figure.unit ? `${more ? "多" : "少"} ${figure.show(gap)} ${figure.unit}` : `${more ? "高" : "低"} ${figure.show(gap)}`;
}

export const newSeed = (random: () => number = Math.random): number => 1 + Math.floor(random() * MAX_SEED);

export const bestOf = (stored: readonly string[]): number => (/^\d{1,4}$/.test(stored[0] ?? "") ? Number(stored[0]) : 0);
