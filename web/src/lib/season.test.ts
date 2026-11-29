import { describe, expect, it } from "vitest";
import { seasonSentence, seasonStatus } from "./season";

const SNAPSHOT = "2026-09-29T20:48:33+00:00"; // 2026-09-30 04:48 in Taipei

describe("seasonStatus", () => {
  it("is in season while the regular season can still be running", () => {
    expect(seasonStatus(SNAPSHOT, new Date("2026-10-31T15:59:00Z"))).toEqual({ phase: "in-season", season: 2026 });
    expect(seasonSentence(seasonStatus(SNAPSHOT, new Date("2026-10-01T00:00:00Z")))).toBe("");
  });

  it("calls the regular season over from 1 November in Taipei", () => {
    // 2026-10-31 16:00 UTC is already 1 November in Taipei.
    expect(seasonStatus(SNAPSHOT, new Date("2026-10-31T16:00:00Z"))).toEqual({ phase: "season-over", season: 2026 });
    expect(seasonStatus(SNAPSHOT, new Date("2027-03-31T12:00:00Z"))).toEqual({ phase: "season-over", season: 2026 });
    expect(seasonSentence(seasonStatus(SNAPSHOT, new Date("2026-11-29T00:00:00Z")))).toBe("2026 年例行賽已經結束，最終名次請以 CPBL 官方戰績為準。");
  });

  it("says the next season has started from 1 April of the following year", () => {
    expect(seasonStatus(SNAPSHOT, new Date("2027-04-01T00:00:00Z"))).toEqual({ phase: "next-season", season: 2026, current: 2027 });
    expect(seasonSentence(seasonStatus(SNAPSHOT, new Date("2027-05-01T00:00:00Z")))).toBe(
      "2027 年球季已經開始，本站資料仍停在 2026 年球季，請把這裡當作 2026 年的回顧。",
    );
  });

  it("names the season actually under way years later, not the calendar year before April", () => {
    expect(seasonStatus(SNAPSHOT, new Date("2028-02-01T00:00:00Z"))).toEqual({ phase: "next-season", season: 2026, current: 2027 });
    expect(seasonStatus(SNAPSHOT, new Date("2028-06-01T00:00:00Z"))).toEqual({ phase: "next-season", season: 2026, current: 2028 });
  });
});
