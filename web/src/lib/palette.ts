/**
 * One colour rule for every chart that ranks teams or players:
 * the focus (first place, the page's subject) is green, the next is ink,
 * then brown and blue; anything at zero or not applicable is grey.
 * Values are CSS variables from tokens.css, never literals.
 */
export const RANK_COLOURS = ["var(--chart-2)", "var(--chart-1)", "var(--chart-3)", "var(--chart-4)"] as const;
export const NONE_COLOUR = "var(--line-strong)";

export function rankColour(rank: number, value?: number): string {
  if (value === 0) return NONE_COLOUR;
  return RANK_COLOURS[rank % RANK_COLOURS.length]!;
}
