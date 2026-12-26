import { describe, expect, it } from "vitest";
import { wrapText } from "./shareImage";

const measure = (text: string) => [...text].length;

describe("text in a saved picture", () => {
  it("breaks Chinese anywhere and keeps every character", () => {
    const text = "今天最適合出門的時段是下午兩點到五點";
    const lines = wrapText(text, 7, measure);
    expect(lines.join("")).toBe(text);
    expect(Math.max(...lines.map(measure))).toBeLessThanOrEqual(7);
  });

  it("keeps numbers and Latin words whole", () => {
    expect(wrapText("賺了 1,234,567 元", 9, measure)).toEqual(["賺了", "1,234,567", "元"]);
  });

  it("never starts a line with a closing mark", () => {
    for (let width = 3; width < 14; width++) {
      for (const line of wrapText("每 100 場贏 64 場，平手很少。（模型估計）", width, measure)) expect(line).not.toMatch(/^[，。）]/);
    }
  });

  it("prefers to break after a comma, and leaves no open bracket at the end", () => {
    expect(wrapText("10 萬元變成 36.5 萬元，賺 264.9%", 20, measure)).toEqual(["10 萬元變成 36.5 萬元，", "賺 264.9%"]);
    expect(wrapText("現在值三十六萬五千元（賺很多）", 11, measure)).toEqual(["現在值三十六萬五千元", "（賺很多）"]);
  });

  it("returns nothing for empty text", () => {
    expect(wrapText("", 10, measure)).toEqual([]);
  });
});
