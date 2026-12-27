/**
 * Hash-based routes: they work on any static host (GitHub Pages included)
 * and every screen state lives in the URL, so any view can be shared.
 */
export type SavedLineup = { ids: string[]; pitcher?: string };

export type Route =
  | { name: "home" }
  | { name: "talent"; type: "batter" | "pitcher"; metric?: string; sort?: "raw" | "posterior"; team?: string; q?: string; all?: boolean }
  | { name: "lineup"; team?: string; ids?: string[]; pitcher?: string; seed?: number; games?: number; snapshot?: string; a?: SavedLineup; b?: SavedLineup }
  | { name: "duel"; a?: SavedLineup; b?: SavedLineup; challenge?: boolean }
  | { name: "matchup"; batter?: string; pitcher?: string }
  | { name: "guess"; practice?: number; day?: number }
  | { name: "higher"; seed?: number }
  | { name: "teams"; left?: string; right?: string }
  | { name: "team"; team: string }
  | { name: "season"; wins?: number[] }
  | { name: "player"; type: "batter" | "pitcher"; id: string }
  | { name: "compare"; type: "batter" | "pitcher"; ids: string[] }
  | { name: "favorites" }
  | { name: "data" }
  | { name: "not-found"; path: string };

const MAX_COMPARE = 3;
const asType = (value: string | null | undefined): "batter" | "pitcher" => (value === "pitcher" ? "pitcher" : "batter");
const list = (value: string | null) => (value ? value.split(",").map((v) => v.trim()).filter(Boolean) : []);
const savedLineup = (params: URLSearchParams, key: "a" | "b"): SavedLineup | undefined => {
  const ids = list(params.get(key));
  return ids.length === 9 ? { ids, pitcher: params.get(key + "p") ?? undefined } : undefined;
};
const savedPair = (route: { a?: SavedLineup; b?: SavedLineup }) => ({ a: route.a?.ids.join(","), ap: route.a?.pitcher, b: route.b?.ids.join(","), bp: route.b?.pitcher });

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, "") || "/";
  const queryAt = raw.indexOf("?");
  const path = queryAt < 0 ? raw : raw.slice(0, queryAt);
  const query = queryAt < 0 ? "" : raw.slice(queryAt + 1);
  const params = new URLSearchParams(query);
  let parts: string[];
  try {
    parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return { name: "not-found", path };
  }
  const [head, second, third] = parts;
  switch (head) {
    case undefined:
      return { name: "home" };
    case "talent": {
      const sort = params.get("sort");
      return {
        name: "talent",
        type: asType(params.get("type")),
        metric: params.get("metric") ?? undefined,
        sort: sort === "raw" ? "raw" : sort === "posterior" ? "posterior" : undefined,
        team: params.get("team") ?? undefined,
        q: params.get("q") ?? undefined,
        all: params.get("all") === "1" ? true : undefined,
      };
    }
    case "lineup": {
      const seed = Number(params.get("seed"));
      const games = Number(params.get("games"));
      return {
        name: "lineup",
        team: params.get("team") ?? undefined,
        ids: list(params.get("ids")).slice(0, 9),
        pitcher: params.get("pitcher") ?? undefined,
        seed: Number.isSafeInteger(seed) && seed > 0 && seed <= 0xffffffff ? seed : undefined,
        games: [1000, 5000, 20000].includes(games) ? games : undefined,
        snapshot: params.get("snapshot")?.slice(0, 128),
        a: savedLineup(params, "a"),
        b: savedLineup(params, "b"),
      };
    }
    case "duel":
      return { name: "duel", a: savedLineup(params, "a"), b: savedLineup(params, "b"), challenge: params.get("challenge") === "1" || undefined };
    case "matchup":
      return { name: "matchup", batter: params.get("batter") || undefined, pitcher: params.get("pitcher") || undefined };
    case "guess": {
      const number = (key: string) => (/^\d{1,4}$/.test(params.get(key) ?? "") ? Number(params.get(key)) : undefined);
      return { name: "guess", practice: number("practice"), day: number("day") };
    }
    case "higher": {
      const seed = params.get("seed") ?? "";
      return { name: "higher", seed: /^[1-9]\d{0,5}$/.test(seed) ? Number(seed) : undefined };
    }
    case "teams":
      return { name: "teams", ...(params.get("left") && { left: params.get("left")! }), ...(params.get("right") && { right: params.get("right")! }) };
    case "team":
      return second ? { name: "team", team: second } : { name: "teams" };
    case "season": {
      const wins = list(params.get("wins"));
      return { name: "season", wins: wins.length > 0 && wins.length <= 6 && wins.every((w) => /^\d{1,2}$/.test(w)) ? wins.map(Number) : undefined };
    }
    case "player":
      if (second && third) return { name: "player", type: asType(second), id: third };
      return { name: "not-found", path };
    case "compare":
      return { name: "compare", type: asType(params.get("type")), ids: [...new Set(list(params.get("ids")))].slice(0, MAX_COMPARE) };
    case "favorites":
      return { name: "favorites" };
    case "data":
      return { name: "data" };
    default:
      return { name: "not-found", path };
  }
}

export function routeToHash(route: Route): string {
  const query = (entries: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(entries)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    const text = params.toString();
    return text ? `?${text}` : "";
  };
  switch (route.name) {
    case "home":
      return "#/";
    case "talent":
      return `#/talent${query({ type: route.type, metric: route.metric, sort: route.sort, team: route.team, q: route.q, all: route.all ? 1 : undefined })}`;
    case "lineup":
      return `#/lineup${query({ team: route.team, ids: route.ids?.join(","), pitcher: route.pitcher, seed: route.seed, games: route.games, snapshot: route.snapshot, ...savedPair(route) })}`;
    case "duel":
      return `#/duel${query({ ...savedPair(route), challenge: route.challenge ? 1 : undefined })}`;
    case "season":
      return `#/season${query({ wins: route.wins?.join(",") })}`;
    case "matchup":
      return `#/matchup${query({ batter: route.batter, pitcher: route.pitcher })}`;
    case "guess":
      return `#/guess${query({ practice: route.practice, day: route.day })}`;
    case "higher":
      return `#/higher${query({ seed: route.seed })}`;
    case "teams":
      return `#/teams${query({ left: route.left, right: route.right })}`;
    case "team":
      return `#/team/${encodeURIComponent(route.team)}`;
    case "player":
      return `#/player/${route.type}/${encodeURIComponent(route.id)}`;
    case "compare":
      return `#/compare${query({ type: route.type, ids: route.ids.join(",") })}`;
    case "favorites":
      return "#/favorites";
    case "data":
      return "#/data";
    case "not-found":
      return `#${route.path}`;
  }
}
