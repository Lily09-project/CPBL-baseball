/** 球員卡: what a player is best at, and where that puts them among everyone with enough of a sample. */
import { formatInnings, formatMetric } from "./format";
import type { PlayerDetail, PlayerType } from "./types";

interface CardFigure { key: string; label: string; /** Figures that say nearly the same thing; only the best of a family goes on the card. */ family: string; lowerIsBetter?: boolean; show: (value: number) => string }
const count = (unit: string) => (value: number) => `${Math.round(value)} ${unit}`;
const rate = (value: number) => formatMetric(value, "rate3");
const two = (value: number) => value.toFixed(2);

export const CARD_FIGURES: Record<PlayerType, readonly CardFigure[]> = {
  batter: [
    { key: "batting_average", label: "打擊率", family: "hit", show: rate },
    { key: "hits", label: "安打", family: "hit", show: count("支") },
    { key: "home_runs", label: "全壘打", family: "power", show: count("支") },
    { key: "slg", label: "長打率", family: "power", show: rate },
    { key: "obp", label: "上壘率", family: "base", show: rate },
    { key: "walks", label: "保送", family: "base", show: count("次") },
    { key: "ops", label: "OPS", family: "all", show: rate },
    { key: "stolen_bases", label: "盜壘", family: "speed", show: count("次") },
  ],
  pitcher: [
    { key: "era", label: "防禦率", family: "runs", lowerIsBetter: true, show: two },
    { key: "fip", label: "FIP", family: "fip", lowerIsBetter: true, show: two },
    { key: "whip", label: "WHIP", family: "base", lowerIsBetter: true, show: two },
    { key: "strikeouts", label: "三振", family: "strikeout", show: count("次") },
    { key: "innings_pitched", label: "投球局數", family: "innings", show: (value) => `${formatInnings(value)} 局` },
  ],
};

export interface Ranked { key: string; label: string; value: string; rank: number; of: number; /** 100 for first place, 0 for last. */ standing: number }
export const CARD_ROWS = 3;

/** Rank among the players with enough of a sample, first is best; players level on a figure share the better place. */
export function rankings(player: PlayerDetail, everyone: readonly PlayerDetail[]): Ranked[] {
  if (!player.qualified) return [];
  const field = everyone.filter((p) => p.type === player.type && p.qualified);
  return CARD_FIGURES[player.type].flatMap((figure) => {
    const own = player.stats[figure.key];
    // Nobody is good at something they have not done yet.
    if (typeof own !== "number" || (!figure.lowerIsBetter && own === 0)) return [];
    const values = field.map((p) => p.stats[figure.key]).filter((v): v is number => typeof v === "number");
    const rank = 1 + values.filter((v) => (figure.lowerIsBetter ? v < own : v > own)).length;
    return [{ key: figure.key, label: figure.label, value: figure.show(own), rank, of: values.length, standing: values.length > 1 ? (100 * (values.length - rank)) / (values.length - 1) : 100 }];
  });
}

/** The best three, one per family, in order of rank. */
export function strengths(player: PlayerDetail, everyone: readonly PlayerDetail[]): Ranked[] {
  const families = new Map(CARD_FIGURES[player.type].map((figure) => [figure.key, figure.family]));
  const used = new Set<string>();
  return rankings(player, everyone)
    .sort((a, b) => a.rank - b.rank)
    .filter(({ key }) => !used.has(families.get(key)!) && used.add(families.get(key)!))
    .slice(0, CARD_ROWS);
}

/** Whether the best of them is good, or only the least weak: the top quarter of the league counts as good. */
export const isStrong = (best: Ranked | undefined): boolean => best !== undefined && best.rank <= Math.ceil(best.of / 4);

/** One line for the top of the card. */
export function cardHeadline(player: PlayerDetail, best: readonly Ranked[]): string {
  const first = best[0];
  if (!first) return `${player.name}的出賽還不夠多，先不排名`;
  // Latin letters and Chinese are set apart by a space.
  const latin = /^[A-Z]/.test(first.label), gap = latin ? " " : "";
  if (first.rank === 1) return `${player.name}，${first.label}${gap}全聯盟第一名`;
  return isStrong(first) ? `${player.name}，${first.label}${gap}全聯盟第 ${first.rank} 名` : `${player.name}，排名最前面的是${gap}${first.label}`;
}
