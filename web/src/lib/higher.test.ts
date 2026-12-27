import { describe, expect, it } from "vitest";
import batterFile from "../../public/data/player-details-batter.json?raw";
import pitcherFile from "../../public/data/player-details-pitcher.json?raw";
import { bestOf, FIGURES, figureText, gapText, MAX_SEED, newSeed, questionAt, regulars, truth, type Question } from "./higher";
import type { PlayerDetail } from "./types";

const people = [batterFile, pitcherFile].flatMap((file) => regulars(JSON.parse(file) as Record<string, PlayerDetail>));
const stat = (p: PlayerDetail, q: Question) => p.stats[q.figure.key]!;

describe("the questions of a run", () => {
  it("are the same for everybody with the same number, whatever order the file is in", () => {
    const ids = (seed: number, from = people) => Array.from({ length: 12 }, (_, i) => { const q = questionAt(from, seed, i)!; return [q.figure.key, q.known.player_id, q.hidden.player_id]; });
    expect(ids(7)).toEqual(ids(7, [...people].reverse()));
    expect(ids(7)).not.toEqual(ids(8));
  });

  it("always have one right answer that the figures on screen show", () => {
    for (let seed = 1; seed <= 60; seed++) for (let i = 0; i < 25; i++) {
      const q = questionAt(people, seed, i)!;
      expect(q.known.type).toBe(q.figure.type);
      expect(q.hidden.type).toBe(q.figure.type);
      expect(q.known.player_id).not.toBe(q.hidden.player_id);
      const texts = [figureText(q.known, q.figure), figureText(q.hidden, q.figure)];
      expect(texts[0]).not.toBe(texts[1]);
      expect(texts.join()).not.toMatch(/—|NaN/);
      expect(truth(q)).toBe(stat(q.hidden, q) > stat(q.known, q) ? "higher" : "lower");
    }
  });

  it("go through every figure before one comes back, and get harder", () => {
    for (const seed of [1, 2, 3]) {
      const keys = (from: number) => Array.from({ length: FIGURES.length }, (_, i) => questionAt(people, seed, from + i)!.figure.label);
      expect(new Set(keys(0)).size).toBe(FIGURES.length);
      expect(new Set(keys(FIGURES.length)).size).toBe(FIGURES.length);
    }
    const spread = (index: number) => {
      let sum = 0;
      for (let seed = 1; seed <= 80; seed++) {
        const q = questionAt(people, seed, index)!;
        const ranked = people.filter((p) => p.type === q.figure.type).map((p) => stat(p, q)).sort((a, b) => a - b);
        sum += Math.abs(ranked.indexOf(stat(q.known, q)) - ranked.indexOf(stat(q.hidden, q))) / ranked.length;
      }
      return sum / 80;
    };
    expect(spread(0)).toBeGreaterThan(0.4);
    expect(spread(12)).toBeLessThan(spread(0) / 2);
  });

  it("ask for higher and lower about equally often", () => {
    let higher = 0;
    for (let seed = 1; seed <= 400; seed++) if (truth(questionAt(people, seed, seed % 10)!) === "higher") higher++;
    expect(higher).toBeGreaterThan(160);
    expect(higher).toBeLessThan(240);
  });

  it("are not asked when everybody is level or nobody is there", () => {
    expect(questionAt([], 1, 0)).toBeUndefined();
    const level = people.map((p) => ({ ...p, stats: Object.fromEntries(Object.keys(p.stats).map((k) => [k, 5])) }));
    expect(questionAt(level, 1, 0)).toBeUndefined();
  });
});

describe("what is written about an answer", () => {
  const figure = (key: string) => FIGURES.find((f) => f.key === key)!;
  const player = (key: string, value: number) => ({ stats: { [key]: value } }) as unknown as PlayerDetail;
  const say = (key: string, known: number, hidden: number) => gapText({ figure: figure(key), known: player(key, known), hidden: player(key, hidden) });
  it("names the difference in the figure's own unit", () => {
    expect(say("home_runs", 8, 12)).toBe("多 4 支");
    expect(say("stolen_bases", 12, 3)).toBe("少 9 次");
    expect(say("obp", 0.3, 0.331)).toBe("高 .031");
    expect(say("era", 4.5, 2.25)).toBe("低 2.25");
    expect(say("innings_pitched", 50, 60.333)).toBe("多 10.1 局");
  });
  it("keeps the best run and shrugs off anything else in the browser", () => {
    expect([bestOf(["12"]), bestOf([]), bestOf(["-3"]), bestOf(["x"]), bestOf(["99999"])]).toEqual([12, 0, 0, 0, 0]);
    expect([newSeed(() => 0), newSeed(() => 0.999999999)]).toEqual([1, MAX_SEED]);
  });
});
