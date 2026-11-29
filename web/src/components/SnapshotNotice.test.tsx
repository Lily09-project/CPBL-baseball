import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Provenance } from "../lib/types";
import { SnapshotNotice } from "./SnapshotNotice";

const provenance = { generated_at: "2026-09-29T20:48:33+00:00" } as Provenance;

afterEach(cleanup);

describe("SnapshotNotice", () => {
  it("declares the data frozen at the snapshot instead of counting days", () => {
    render(<SnapshotNotice provenance={provenance} now={new Date("2026-11-03T00:00:00Z")} frozen />);
    const notice = screen.getByTestId("snapshot-notice");
    expect(notice).toHaveTextContent("資料已凍結");
    expect(notice).toHaveTextContent("2026-09-30 04:48（台北時間）");
    expect(notice).toHaveTextContent("快照之後的比賽沒有納入");
    expect(notice).not.toHaveTextContent("距今");
    expect(notice).toHaveAttribute("data-level", "frozen");
  });

  it("dates the standings in Taipei time and flags later games as missing once stale", () => {
    render(<SnapshotNotice provenance={provenance} now={new Date("2026-11-03T00:00:00Z")} frozen={false} />);
    const notice = screen.getByTestId("snapshot-notice");
    expect(notice).toHaveTextContent("2026-09-30 04:48（台北時間）");
    expect(notice).toHaveTextContent("距今 34 天");
    expect(notice).toHaveTextContent("快照之後的比賽沒有納入");
    expect(notice).toHaveAttribute("data-level", "stale");
  });

  it("does not warn about missing games while the snapshot is recent", () => {
    render(<SnapshotNotice provenance={provenance} now={new Date("2026-09-30T12:00:00Z")} frozen={false} />);
    expect(screen.getByTestId("snapshot-notice")).not.toHaveTextContent("沒有納入");
  });

  it("adds where the season stands once the snapshot's regular season is over", () => {
    render(<SnapshotNotice provenance={provenance} now={new Date("2026-11-29T00:00:00Z")} frozen />);
    expect(screen.getByTestId("season-status")).toHaveTextContent("2026 年例行賽已經結束");
  });

  it("says nothing about the season while it can still be running", () => {
    render(<SnapshotNotice provenance={provenance} now={new Date("2026-10-02T00:00:00Z")} frozen />);
    expect(screen.queryByTestId("season-status")).toBeNull();
  });
});
