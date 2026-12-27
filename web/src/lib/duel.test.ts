import { describe, expect, it } from "vitest";
import {
  BEST_NAME, CHALLENGE_NAMES, duelCdfs, duelHeadline, duelPresets, estimatedOps, knownTeam, LAST_INNING, MARGIN_CAP, playDuel, playName, presetOf, REGULATION, replayDuel, sideNames, simulateDuels, summarizeDuel,
} from "./duel";
import { gameSeed, mulberry32 } from "./rng";
import { cumulative, EVENTS, simulateMany, type EventProbabilities, type GameEvent } from "./sim";
import { mean } from "./stats";
import type { PlayerSummary, SimInputs } from "./types";

const only = (event: GameEvent) => Object.fromEntries(EVENTS.map((e) => [e, e === event ? 1 : 0])) as EventProbabilities;
const LEAGUE: EventProbabilities = { single: 0.176022, double: 0.033308, triple: 0.004472, home_run: 0.010524, walk: 0.094179, strikeout: 0.160216, out: 0.52128 };
/** Moves a share of the outs into singles. */
const better = (by: number): EventProbabilities => ({ ...LEAGUE, single: LEAGUE.single + by, out: LEAGUE.out - by });
const nine = (p: EventProbabilities) => Array.from({ length: 9 }, () => cumulative(p));
const outs = nine(only("strikeout"));

const player = (type: "batter" | "pitcher", id: string, team: string, trials: number, qualified = true) => ({ player_id: id, name: `球員${id}`, type, team, trials, qualified }) as PlayerSummary;
const TEAMS = ["甲", "乙"];
const batters = TEAMS.flatMap((team, t) => Array.from({ length: 10 }, (_, i) => player("batter", `${t}${i}`, team, 300 - i)));
const pitchers = TEAMS.flatMap((team, t) => [player("pitcher", `p${t}`, team, 400), player("pitcher", `q${t}`, team, 100)]);
const sim: SimInputs = {
  events: [...EVENTS], league: LEAGUE, stabilizers: { batter_pa: 120, pitcher_bf: 150 },
  // Later ids are better batters, so the best nine is not simply the first nine.
  batters: Object.fromEntries(batters.map((p, i) => [p.player_id, better(i * 0.005)])),
  pitchers: { p0: LEAGUE, q0: better(-0.05), p1: better(0.05), q1: LEAGUE },
};
const presets = duelPresets([...batters, ...pitchers], sim, TEAMS);

describe("playDuel", () => {
  it("stops after nine innings once somebody leads, and after twelve when nobody does", () => {
    const homers = nine({ ...only("strikeout"), strikeout: 0.9, home_run: 0.1 });
    const decided = playDuel(homers, outs, mulberry32(1));
    expect(decided.a).toHaveLength(REGULATION);
    expect(decided.b).toEqual(new Array(REGULATION).fill(0));
    const scoreless = playDuel(outs, outs, mulberry32(1));
    expect(scoreless.a).toHaveLength(LAST_INNING);
    expect(scoreless.b).toHaveLength(LAST_INNING);
  });

  it("keeps the batting order running from one inning to the next", () => {
    const seen: number[] = [];
    playDuel(outs, outs, mulberry32(1), (play) => { if (play.side === "a" && play.inning <= 4) seen.push(play.batter); });
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2]);
  });
});

describe("simulateDuels", () => {
  it("is repeatable, and equal sides win equally often", () => {
    const even = simulateDuels(nine(LEAGUE), nine(LEAGUE), 5000, 2026);
    expect(simulateDuels(nine(LEAGUE), nine(LEAGUE), 5000, 2026)).toEqual(even);
    const result = summarizeDuel(even);
    expect(result.close).toBe(true);
    expect(result.win + result.tie + result.loss).toBeCloseTo(1, 12);
    expect(Math.abs(result.win - result.loss)).toBeLessThan(0.04);
  });

  it("scores like the lineup lab does over nine innings", () => {
    const lab = mean(simulateMany(nine(better(0.03)), 5000, 7));
    const duel = summarizeDuel(simulateDuels(nine(better(0.03)), outs, 5000, 7));
    expect(Math.abs(duel.runsA - lab)).toBeLessThan(0.2);
    expect(duel.runsB).toBe(0);
  });

  it("favours the better lineup and swaps with it", () => {
    const ahead = summarizeDuel(simulateDuels(nine(better(0.05)), nine(LEAGUE), 3000, 5));
    const behind = summarizeDuel(simulateDuels(nine(LEAGUE), nine(better(0.05)), 3000, 5));
    expect(ahead.close).toBe(false);
    expect(ahead.win).toBeGreaterThan(ahead.loss);
    expect(behind.loss).toBeGreaterThan(behind.win);
  });

  it("reports progress up to the last game", () => {
    const done: number[] = [];
    simulateDuels(outs, outs, 600, 1, (n) => done.push(n));
    expect(done).toEqual([250, 500, 600]);
  });
});

describe("summarizeDuel", () => {
  it("counts every game once and gathers big margins at the ends", () => {
    const result = summarizeDuel({ a: [9, 3, 2, 0], b: [0, 3, 1, 8] });
    expect(result).toMatchObject({ win: 0.5, tie: 0.25, loss: 0.25 });
    expect(result.counts).toHaveLength(2 * MARGIN_CAP + 1);
    expect(result.counts[0]).toBe(1);
    expect(result.counts[MARGIN_CAP]).toBe(1);
    expect(result.counts[MARGIN_CAP + 1]).toBe(1);
    expect(result.counts.at(-1)).toBe(1);
  });
});

describe("replayDuel", () => {
  it("replays the very game that was counted, and its plays add up to the score", () => {
    const [a, b] = [presets[0]!, presets[1]!];
    const cdfs = duelCdfs(sim, a, b);
    const scores = simulateDuels(cdfs.a, cdfs.b, 20, 2026);
    for (let i = 0; i < 20; i += 1) {
      const game = replayDuel(sim, a, b, i);
      expect(game.score).toEqual({ a: scores.a[i], b: scores.b[i] });
      expect(game.innings).toEqual(playDuel(cdfs.a, cdfs.b, mulberry32(gameSeed(2026, i))));
      for (const side of ["a", "b"] as const) {
        expect(game.scoring.filter((p) => p.side === side).reduce((sum, p) => sum + p.runs, 0)).toBe(game.score[side]);
      }
      const last = game.scoring.at(-1);
      if (last) expect({ a: last.a, b: last.b }).toEqual(game.score);
    }
  });

  it("tells a sacrifice from an error", () => {
    const before = { outs: 1, bases: 0b100 };
    expect(playName({ event: "out", before, after: { outs: 2, bases: 0, runs: 1 } })).toBe("犧牲打");
    expect(playName({ event: "out", before, after: { outs: 1, bases: 1, runs: 1 } })).toBe("對手失誤");
    expect(playName({ event: "home_run", before, after: { outs: 1, bases: 0, runs: 2 } })).toBe("全壘打");
  });
});

describe("presets and sides", () => {
  it("puts the best estimated nine first, then each club's regulars", () => {
    expect(presets.map((p) => p.name)).toEqual([BEST_NAME, ...TEAMS]);
    expect(presets[0]!.ids).toEqual(["19", "18", "17", "16", "15", "14", "13", "12", "11"]);
    expect(presets[0]!.pitcher).toBe("q0");
    expect(presets[1]).toMatchObject({ ids: ["00", "01", "02", "03", "04", "05", "06", "07", "08"], pitcher: "p0" });
    expect(estimatedOps(only("home_run"))).toBe(5);
  });

  it("names a changed lineup and tells two equal ones apart", () => {
    const [, a, b] = presets as [never, (typeof presets)[number], (typeof presets)[number]];
    expect(sideNames(presets, a, b)).toEqual({ a: "甲", b: "乙" });
    expect(sideNames(presets, a, a)).toEqual({ a: "甲（先攻）", b: "甲（後攻）" });
    const changed = { ids: [...a.ids.slice(0, 8), "19"], pitcher: a.pitcher };
    expect(presetOf(presets, changed)).toBeUndefined();
    expect(sideNames(presets, changed, changed)).toEqual({ a: "你的夢幻隊", b: "對手" });
  });

  it("accepts a side from the address only when everyone is in the snapshot", () => {
    const { ids, pitcher } = presets[1]!;
    expect(knownTeam(sim, { ids, pitcher })).toEqual({ ids, pitcher });
    expect(knownTeam(sim, undefined)).toBeNull();
    expect(knownTeam(sim, { ids })).toBeNull();
    expect(knownTeam(sim, { ids, pitcher: "constructor" })).toBeNull();
    expect(knownTeam(sim, { ids: [...ids.slice(0, 8), ids[0]!], pitcher })).toBeNull();
    expect(knownTeam(sim, { ids: [...ids.slice(0, 8), "nobody"], pitcher })).toBeNull();
  });
});

describe("the outcome in one line", () => {
  const names = { a: "甲", b: "乙" };
  it("names the side with the better chance, or neither", () => {
    expect(duelHeadline({ win: 0.584, loss: 0.36, close: false }, names, false)).toBe("甲贏面大，每 100 場贏 58 場");
    expect(duelHeadline({ win: 0.36, loss: 0.584, close: false }, names, false)).toBe("乙贏面大，每 100 場贏 58 場");
    expect(duelHeadline({ win: 0.47, loss: 0.48, close: true }, names, false)).toBe("甲和乙，勢均力敵");
  });
  it("speaks to whoever opened a challenge", () => {
    expect(duelHeadline({ win: 0.584, loss: 0.36, close: false }, CHALLENGE_NAMES, true)).toBe("這張戰帖你贏面大，每 100 場贏 58 場");
    expect(duelHeadline({ win: 0.36, loss: 0.584, close: false }, CHALLENGE_NAMES, true)).toBe("對方贏面大，每 100 場贏 58 場，換幾個人再試試");
    expect(duelHeadline({ win: 0.47, loss: 0.48, close: true }, CHALLENGE_NAMES, true)).toContain("勢均力敵");
  });
});
