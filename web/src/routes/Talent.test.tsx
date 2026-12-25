import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Talent from "./Talent";

const route = { name: "talent", type: "batter", all: true, sort: "posterior" };

function batter(name: string, trials: number, raw: number | null) {
  return {
    name, player_id: name, team: "甲隊", type: "batter", trials, qualified: false,
    talent: { obp: { raw, mean: 0.32, low: 0.27, high: 0.37 } },
  };
}

vi.mock("../app/hooks", () => ({
  useDocumentTitle: vi.fn(),
  useIsPhone: () => false,
  useRoute: () => [route, vi.fn()],
  useDataset: (file: string) => ({
    status: "ready",
    data: file === "players.json"
      ? [batter("無打席", 0, null), batter("零上壘", 1, 0)]
      : { priors: { batter: {} } },
  }),
}));

afterEach(cleanup);

it.each(["posterior", "raw"])("excludes prior-only batters but ranks an observed zero by %s", (sort) => {
  route.sort = sort;
  render(<Talent />);
  expect(screen.getByRole("status")).toHaveTextContent("共 1 人");
  expect(screen.getByRole("heading", { name: "完整排行（1 人）" })).toBeInTheDocument();
  expect(screen.queryByText("無打席")).toBeNull();
  expect(screen.getAllByText("零上壘").length).toBeGreaterThan(0);
});
