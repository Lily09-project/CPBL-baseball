import { describe, expect, it } from "vitest";
import { parseRoute, routeToHash } from "./router";

describe("malformed percent-encoded routes", () => {
  it.each(["#/player/batter/%", "#/player/batter/%E0%A4%A", "#/%zz", "#/player/%FF/123"])(
    "renders an unknown route rather than throwing for %s", (hash) => {
      expect(() => parseRoute(hash)).not.toThrow();
      expect(parseRoute(hash).name).toBe("not-found");
    },
  );
  it("still decodes valid player identifiers", () => {
    expect(parseRoute("#/player/batter/%E7%8E%8B")).toMatchObject({ name: "player", id: "王" });
  });
});

describe("query string splitting", () => {
  it("keeps everything after the first question mark in the query", () => {
    expect(parseRoute("#/talent?q=a?b")).toMatchObject({ name: "talent", q: "a?b" });
  });
  it("treats a route without a query as having none", () => {
    expect(parseRoute("#/talent")).toMatchObject({ name: "talent" });
  });
});

describe("matchup and team addresses", () => {
  it.each([
    { name: "matchup" as const, batter: "0000000132", pitcher: "0000000362" },
    { name: "matchup" as const, batter: "0000000132", pitcher: undefined },
    { name: "matchup" as const, batter: undefined, pitcher: undefined },
    { name: "team" as const, team: "統一7-ELEVEn獅" },
  ])("survive a round trip: %o", (route) => {
    expect(parseRoute(routeToHash(route))).toEqual(route);
  });
  it("sends a team address without a team to the comparison of all clubs", () => {
    expect(parseRoute("#/team")).toEqual({ name: "teams" });
    expect(parseRoute("#/team/")).toEqual({ name: "teams" });
  });
});
