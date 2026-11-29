import { TAIPEI_OFFSET_MS } from "./format";

/**
 * Where the calendar stands relative to the snapshot's season, so a frozen 2026 snapshot is
 * never read as the current season once that season is over or the next one has started.
 *
 * Only calendar facts are used, never results the snapshot does not contain:
 * - CPBL's regular season runs from late March to early October, so from 1 November of the
 *   snapshot's year the regular season is certainly over ("season-over");
 * - from 1 April of the following year the next season is certainly under way ("next-season").
 */
export type SeasonStatus =
  | { phase: "in-season"; season: number }
  | { phase: "season-over"; season: number }
  | { phase: "next-season"; season: number; current: number };

function taipeiYearMonth(time: Date): { year: number; month: number } {
  const shifted = new Date(time.getTime() + TAIPEI_OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
}

export function seasonStatus(snapshotIso: string, now: Date = new Date()): SeasonStatus {
  const season = taipeiYearMonth(new Date(snapshotIso)).year;
  const { year, month } = taipeiYearMonth(now);
  if (year > season && (year > season + 1 || month >= 4)) {
    const current = month >= 4 ? year : year - 1;
    if (current > season) return { phase: "next-season", season, current };
  }
  if (year > season || month >= 11) return { phase: "season-over", season };
  return { phase: "in-season", season };
}

/** One sentence for the snapshot notices; empty while the snapshot's season is still running. */
export function seasonSentence(status: SeasonStatus): string {
  if (status.phase === "next-season") {
    return `${status.current} 年球季已經開始，本站資料仍停在 ${status.season} 年球季，請把這裡當作 ${status.season} 年的回顧。`;
  }
  if (status.phase === "season-over") {
    return `${status.season} 年例行賽已經結束，最終名次請以 CPBL 官方戰績為準。`;
  }
  return "";
}
