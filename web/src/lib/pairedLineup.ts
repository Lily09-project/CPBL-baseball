import { mean, standardDeviation } from "./stats";
import { simulateMany } from "./sim";

export function summarizePairedRuns(a: readonly number[], b: readonly number[]) {
  if (!a.length || a.length !== b.length) throw new Error("兩組方案的模擬場數不一致");
  const differences = b.map((runs, i) => runs - a[i]!);
  const delta = mean(differences);
  const margin = 1.96 * standardDeviation(differences) / Math.sqrt(differences.length);
  return { a: mean(a), b: mean(b), delta, low: delta - margin, high: delta + margin };
}

export function validateOrder(
  original: readonly (readonly number[])[], candidate: readonly (readonly number[])[],
  games: number, seed: number, progress?: (done: number) => void,
) {
  const baseline: number[] = [];
  const changed: number[] = [];
  // The search and its first holdout use the first two batches.
  const batches = [2, 3, 4].map(batch => {
    const a = simulateMany(original, games, seed, undefined, batch * games);
    const b = simulateMany(candidate, games, seed, undefined, batch * games);
    a.forEach(value => baseline.push(value));
    b.forEach(value => changed.push(value));
    progress?.((batch - 1) / 3);
    return summarizePairedRuns(a, b);
  });
  return { games, batches, combined: summarizePairedRuns(baseline, changed) };
}

export type OrderValidation = ReturnType<typeof validateOrder>;
