import { describe, expect, it } from "vitest";
import { NONE_COLOUR, RANK_COLOURS, rankColour } from "./palette";

describe("rankColour", () => {
  it("gives the focus green, then ink, brown and blue", () => {
    expect([0, 1, 2, 3].map((i) => rankColour(i))).toEqual([...RANK_COLOURS]);
    expect(rankColour(0)).toBe("var(--chart-2)");
  });
  it("greys out zero values and wraps after four", () => {
    expect(rankColour(0, 0)).toBe(NONE_COLOUR);
    expect(rankColour(4, 0.2)).toBe(RANK_COLOURS[0]);
  });
});
