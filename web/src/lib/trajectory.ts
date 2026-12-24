type Point = { t: string; v: number };

/** One value per calendar date: the last snapshot of that day. */
export function dailySeries(series: readonly Point[]): Point[] {
  return [...new Map(series.map(({ t, v }) => [t.slice(0, 10), { t: t.slice(0, 10), v }])).values()].sort((a, b) => a.t.localeCompare(b.t));
}

export const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
