import { expect, it } from "vitest";
import { summarizePairedRuns, validateOrder } from "./pairedLineup";
import { simulateMany } from "./sim";
import { parseRoute, routeToHash, type Route } from "./router";

it("revalidates on three disjoint batches beyond the search and its holdout", () => {
  const original = [[0.30, 0.35, 0.40, 0.45, 0.50, 0.72, 1]];
  const candidate = [[0.50, 0.58, 0.62, 0.67, 0.72, 0.82, 1]];
  const games = 50;
  const seed = 12;
  const result = validateOrder(original, candidate, games, seed);
  const a = simulateMany(original, games * 3, seed, undefined, games * 2);
  const b = simulateMany(candidate, games * 3, seed, undefined, games * 2);
  expect(result.combined).toEqual(summarizePairedRuns(a, b));
  expect(result.batches[0]).toEqual(summarizePairedRuns(a.slice(0, games), b.slice(0, games)));
  expect(result.batches).toHaveLength(3);
});

it("uses paired differences from the same numbered games", () => {
  expect(summarizePairedRuns([1, 8, 2], [1, 8, 2])).toEqual({ a: 11 / 3, b: 11 / 3, delta: 0, low: 0, high: 0 });
  expect(summarizePairedRuns([1, 8, 2], [2, 9, 3])).toMatchObject({ delta: 1, low: 1, high: 1 });
  expect(() => summarizePairedRuns([1], [])).toThrow();
});

it("round-trips both lineups and pins their shared settings and snapshot", () => {
  const ids = Array.from({ length: 9 }, (_, index) => String(index + 1));
  const route: Route = { name: "lineup", a: { ids, pitcher: "p1" }, b: { ids: [...ids].reverse() }, snapshot: "snap", games: 1000, seed: 55 };
  expect(parseRoute(routeToHash(route))).toMatchObject(route);
});
