import { describe, expect, it } from "vitest";
import batterFile from "../../public/data/player-details-batter.json?raw";
import pitcherFile from "../../public/data/player-details-pitcher.json?raw";
import { CARD_FIGURES, cardHeadline, isStrong, rankings, strengths } from "./playerCard";
import type { PlayerDetail, PlayerType } from "./types";

const all = { batter: Object.values(JSON.parse(batterFile) as Record<string, PlayerDetail>), pitcher: Object.values(JSON.parse(pitcherFile) as Record<string, PlayerDetail>) };
const make = (id: string, stats: Record<string, number | null>, type: PlayerType = "batter", qualified = true) => ({ player_id: id, name: id, type, qualified, stats }) as unknown as PlayerDetail;

describe("ranking", () => {
  it("puts the best first, lets level players share a place and leaves small samples out of the count", () => {
    const field = [make("甲", { home_runs: 9 }), make("乙", { home_runs: 5 }), make("丙", { home_runs: 5 }), make("丁", { home_runs: 1 }), make("戊", { home_runs: 30 }, "batter", false)];
    const rank = (i: number) => rankings(field[i]!, field)[0];
    expect(rank(0)).toMatchObject({ label: "全壘打", value: "9 支", rank: 1, of: 4, standing: 100 });
    expect(rank(1)).toMatchObject({ rank: 2 });
    expect(rank(2)).toMatchObject({ rank: 2 });
    expect(rank(3)).toMatchObject({ rank: 4, standing: 0 });
    expect(rankings(field[4]!, field)).toEqual([]);
  });

  it("counts a low earned run average as good, and never praises a zero or a gap in the data", () => {
    const field = [make("甲", { era: 0, strikeouts: 0, whip: null }, "pitcher"), make("乙", { era: 4, strikeouts: 50, whip: 1.2 }, "pitcher")];
    expect(rankings(field[0]!, field)).toMatchObject([{ label: "防禦率", rank: 1, value: "0.00" }]);
    expect(rankings(field[1]!, field).map((r) => [r.label, r.rank])).toEqual([["防禦率", 2], ["WHIP", 1], ["三振", 1]]);
  });
});

describe("the card", () => {
  it("shows three different sides of every player in the league, best rank first", () => {
    for (const type of ["batter", "pitcher"] as const) {
      const family = new Map(CARD_FIGURES[type].map((f) => [f.key, f.family]));
      const field = all[type].filter((p) => p.qualified);
      for (const player of all[type]) {
        const best = strengths(player, all[type]);
        expect(best).toHaveLength(player.qualified ? 3 : 0);
        expect(new Set(best.map((b) => family.get(b.key))).size).toBe(best.length);
        expect(best.map((b) => b.rank)).toEqual(best.map((b) => b.rank).sort((a, b) => a - b));
        for (const b of best) {
          expect(b.of).toBe(field.length);
          expect(b.rank).toBeGreaterThanOrEqual(1);
          expect(b.rank).toBeLessThanOrEqual(b.of);
          expect(b.value).not.toMatch(/—|NaN/);
        }
        expect(cardHeadline(player, best)).toContain(player.name);
      }
      // Somebody leads every figure.
      for (const { key } of CARD_FIGURES[type]) expect(field.some((p) => rankings(p, all[type]).find((r) => r.key === key)?.rank === 1)).toBe(true);
    }
  });

  it("says first, a high place, or only which figure ranks best", () => {
    const at = (rank: number) => [{ key: "ops", label: "OPS", value: ".900", rank, of: 100, standing: 0 }];
    const player = make("甲", {});
    expect(cardHeadline(player, at(1))).toBe("甲，OPS 全聯盟第一名");
    expect(cardHeadline(player, at(25))).toBe("甲，OPS 全聯盟第 25 名");
    expect(cardHeadline(player, at(26))).toBe("甲，排名最前面的是 OPS");
    expect(cardHeadline(player, [])).toBe("甲的出賽還不夠多，先不排名");
    expect([isStrong(at(25)[0]), isStrong(at(26)[0]), isStrong(undefined)]).toEqual([true, false, false]);
  });
});
