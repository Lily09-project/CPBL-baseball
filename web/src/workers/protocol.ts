import type { OrderSearchResult } from "../lib/sim";
import type { OrderValidation } from "../lib/pairedLineup";
import type { DuelScores } from "../lib/duel";

export type WorkerRequest =
  | { id: number; kind: "simulate"; cdfs: number[][]; games: number; seed: number }
  | { id: number; kind: "optimise"; cdfs: number[][]; games: number; seed: number; rounds: number }
  | { id: number; kind: "validate"; original: number[][]; candidate: number[][]; games: number; seed: number }
  | { id: number; kind: "duel"; a: number[][]; b: number[][]; games: number; seed: number };

export type WorkerResponse =
  | { id: number; type: "progress"; fraction: number }
  | { id: number; type: "simulated"; runs: number[] }
  | { id: number; type: "optimised"; search: OrderSearchResult }
  | { id: number; type: "validated"; validation: OrderValidation }
  | { id: number; type: "dueled"; scores: DuelScores }
  | { id: number; type: "error"; message: string };
