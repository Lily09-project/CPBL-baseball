import { render, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import html from "../index.html?raw";
import App from "./App";
import type { Loader } from "./lib/data";
import type { DataFiles, LeagueData, Provenance, TeamRow } from "./lib/types";
import { renderHome } from "./prerender";

const team = (name: string, odds: number, wins: number, luck: number) => ({
  team: name, games: 57, wins, losses: 57 - wins, ties: 0, win_pct: wins / 57, runs_scored: 250, runs_allowed: 220, run_diff: 30, games_behind: 0,
  streak: "勝1", recent: "5-5", pythag_win_pct: 0.55, luck_wins: luck,
  simulation: { games_played: 57, games_remaining: 3, current_wins: wins, strength: 0.5, projected_wins_mean: wins + 1, projected_wins_p10: wins, projected_wins_p50: wins + 1, projected_wins_p90: wins + 2, first_place_probability: odds, additional_wins_histogram: [] },
}) as TeamRow;
const files = {
  "league.json": { teams: [team("甲隊", 0.623, 33, 1.2), team("乙隊", 0.377, 31, -0.8)], simulations: 10000, runs_per_game: 4.2 } as unknown as LeagueData,
  "provenance.json": { generated_at: "2026-09-29T20:48:00Z", snapshots: [{ quality_status: "pass" }] } as unknown as Provenance,
};
/** Generated ids and the spacing inside style attributes differ between the two renderers. */
const settled = (html: string) => html.replace(/_r_\w+_|_R_\w*_/g, "id").replace(/style="([^"]*?);?"/g, (_, css: string) => `style="${css.replace(/\s/g, "")}"`);

it("the static front page is the page the app shows, word for word", async () => {
  window.location.hash = "";
  const loader = {
    load: (name: keyof DataFiles) => Promise.resolve((files as Partial<DataFiles>)[name]),
    peek: (name: keyof DataFiles) => (files as Partial<DataFiles>)[name],
    subscribe: () => () => undefined, hasDeploymentChanged: () => false,
  } as unknown as Loader;
  const live = render(<App loader={loader} />);
  await waitFor(() => expect(live.container.querySelector("#home-title")).not.toBeNull());

  const still = document.createElement("div");
  still.innerHTML = renderHome(files);
  expect(still.querySelector("h1")!.textContent).toBe("想先看哪位中職球員？");
  expect(still.querySelector("#odds-title")!.textContent).toBe("9 月 30 日當時，甲隊離半季第一最近");
  for (const part of [".start", ".hero"]) expect(settled(still.querySelector(part)!.outerHTML)).toBe(settled(live.container.querySelector(part)!.outerHTML));
  for (const part of ["header.site-header", "main", "footer"]) {
    expect(still.querySelector(part)!.textContent).toBe(live.container.querySelector(part)!.textContent);
  }
});

it("index.html keeps a place for the front page beside the loading page", () => {
  expect(html).toContain('<div id="root">');
  expect(html).toContain("<!--home-->");
  expect(html).toContain('<div class="boot-page">');
});
