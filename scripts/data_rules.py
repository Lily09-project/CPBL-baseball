"""Rules the published baseball snapshot must satisfy."""


def check(data: dict) -> list[str]:
    problems = []
    teams = {row["team"]: row for row in data["league.json"]["teams"]}
    for name, row in teams.items():
        if row["wins"] + row["losses"] + row["ties"] != row["games"]:
            problems.append(f"{name}: wins, losses and ties do not add up to games")
        if row["games"] + row["simulation"]["games_remaining"] != data["league.json"]["segment_games"]:
            problems.append(f"{name}: played and remaining games do not add up to the half season")
        if row["runs_scored"] - row["runs_allowed"] != row["run_diff"]:
            problems.append(f"{name}: run difference is wrong")
    for left, right in (("wins", "losses"), ("runs_scored", "runs_allowed")):
        if sum(t[left] for t in teams.values()) != sum(t[right] for t in teams.values()):
            problems.append(f"league {left} and {right} do not balance")
    if abs(sum(t["simulation"]["first_place_probability"] for t in teams.values()) - 1) > 1e-6:
        problems.append("first-place probabilities do not add up to 1")
    batters = data["player-details-batter.json"].values()
    pitchers = data["player-details-pitcher.json"].values()
    # Every hit by a batter is a hit allowed by a pitcher, so both sides must agree across the league.
    for bat, arm in (("hits", "hits_allowed"), ("home_runs", "home_runs_allowed"), ("walks", "walks"), ("strikeouts", "strikeouts")):
        made, given = (sum(p["stats"][key] for p in side) for side, key in ((batters, bat), (pitchers, arm)))
        if made != given:
            problems.append(f"league {bat}: batters {made}, pitchers {given}")
    for player in [*batters, *pitchers]:
        label = f"{player['type']} {player['player_id']}"
        if player["team"] not in teams:
            problems.append(f"{label}: unknown team {player['team']}")
        if any(value is not None and not 0 <= value <= 100 for value in player["percentiles"].values()):
            problems.append(f"{label}: percentile outside 0-100")
        dates = [point["t"] for point in player["trajectory"]["series"]]
        if dates != sorted(dates):
            problems.append(f"{label}: trajectory is not in date order")
    keys = [(p["type"], p["player_id"]) for p in data["players.json"]]
    if len(keys) != len(set(keys)):
        problems.append("players.json repeats a player")
    return problems
