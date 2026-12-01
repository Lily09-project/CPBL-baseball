import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ContributionBars, Histogram, RangeBars, TrendLine } from "./charts";

afterEach(cleanup);

const tickLabels = (container: HTMLElement) => Array.from(container.querySelectorAll("g text"), (node) => node.textContent ?? "");

describe("TrendLine", () => {
  it.each([false, true])("never labels a negative OPS or ERA when the series sits at zero (invert=%s)", (invert) => {
    const { container } = render(
      <TrendLine points={[{ t: "2026-09-18", v: 0 }, { t: "2026-09-30", v: 0 }]} format={(v) => v.toFixed(2)} invert={invert} />,
    );
    const labels = tickLabels(container);
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.filter((label) => label.startsWith("-"))).toEqual([]);
  });

  it("still pads the axis around values away from zero", () => {
    const { container } = render(<TrendLine points={[{ t: "a", v: 0.7 }, { t: "b", v: 0.8 }]} format={(v) => v.toFixed(3)} />);
    expect(Math.min(...tickLabels(container).map(Number))).toBeGreaterThan(0.6);
  });
});

describe("ContributionBars", () => {
  it("shows contributions that round to zero without a sign", () => {
    const { container } = render(<ContributionBars items={{ a: 0.31, b: 0.004, c: -0.004, d: -0.02 }} labels={{}} />);
    const values = Array.from(container.querySelectorAll(".contrib-value"), (node) => node.textContent);
    expect(values).toEqual(["+0.31", "0.00", "0.00", "-0.02"]);
  });
});

describe("Histogram", () => {
  it("labels its gridlines with game counts and draws square bars", () => {
    const { container } = render(<Histogram counts={[120, 980, 1500, 400]} labels={["0", "1", "2", "3+"]} highlightFrom={3} />);
    const ticks = Array.from(container.querySelectorAll(".axis-label"), (node) => node.textContent);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks).toContain("0");
    expect(ticks.some((t) => t?.includes(","))).toBe(true); // 1,000 and up use a thousands separator
    for (const bar of container.querySelectorAll("rect.bar")) expect(bar.getAttribute("rx")).toBeNull();
  });
});

describe("RangeBars", () => {
  it("draws square interval bars", () => {
    const { container } = render(
      <RangeBars rows={[{ key: "a", label: "甲", low: 30, high: 36, mid: 33, current: 28 }]} domain={[25, 40]} />,
    );
    expect(container.querySelector("rect.range")?.getAttribute("rx")).toBeNull();
  });
});
