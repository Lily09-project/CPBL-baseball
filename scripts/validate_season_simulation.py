"""Backtest full-season first-place probabilities from local Rebas game files."""
from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass
from datetime import date
from itertools import groupby
import json
from pathlib import Path
from statistics import mean

from src.analytics.league import TeamRecord, simulate_segment

GAMES_PER_TEAM = 120
CHECKPOINTS = (60, 120, 180, 240, 300)


@dataclass(frozen=True)
class Game:
    date: date
    sequence: int
    home: str
    away: str
    home_runs: int
    away_runs: int


def load_games(directory: Path) -> list[Game]:
    games = []
    for path in directory.glob("*.json"):
        raw = json.loads(path.read_text(encoding="utf-8"))
        plays = raw["homePAList"] + raw["awayPAList"]
        games.append(Game(
            date.fromisoformat(raw["date"][:10]),
            int(raw["seq"]),
            str(raw["homeTeamId"]),
            str(raw["awayTeamId"]),
            max(play["endHomeScores"] for play in plays),
            max(play["endAwayScores"] for play in plays),
        ))
    games.sort(key=lambda game: (game.date, game.sequence))
    appearances = Counter(team for game in games for team in (game.home, game.away))
    if (
        not games or len(appearances) < 2 or set(appearances.values()) != {GAMES_PER_TEAM}
        or len({game.date.year for game in games}) != 1
        or len({game.sequence for game in games}) != len(games)
        or any(game.home == game.away for game in games)
    ):
        raise ValueError(f"Expected one completed regular season in {directory}")
    return games


def records_at(teams: list[str], games: list[Game]) -> list[TeamRecord]:
    totals = {team: Counter() for team in teams}
    for game in games:
        for team, scored, allowed in (
            (game.home, game.home_runs, game.away_runs),
            (game.away, game.away_runs, game.home_runs),
        ):
            record = totals[team]
            record["games"] += 1
            record["wins"] += scored > allowed
            record["losses"] += scored < allowed
            record["ties"] += scored == allowed
            record["scored"] += scored
            record["allowed"] += allowed
    return [
        TeamRecord(team, row["games"], row["wins"], row["losses"], row["ties"], row["scored"], row["allowed"])
        for team, row in totals.items()
    ]


def leader_share(records: list[TeamRecord]) -> dict[str, float]:
    win_pct = {
        row.team: row.wins / (row.wins + row.losses) if row.wins + row.losses else 0.0
        for row in records
    }
    best = max(win_pct.values())
    leaders = [team for team, fraction in win_pct.items() if fraction == best]
    return {team: 1 / len(leaders) if team in leaders else 0.0 for team in win_pct}


def backtest(games: list[Game], simulations: int) -> dict:
    teams = sorted({game.home for game in games} | {game.away for game in games})
    observed = leader_share(records_at(teams, games))
    day_ends = []
    total = 0
    for _, day_games in groupby(games, key=lambda game: game.date):
        total += sum(1 for _ in day_games)
        day_ends.append(total)
    snapshots = []
    for cut in sorted({next(end for end in day_ends if end >= checkpoint) for checkpoint in CHECKPOINTS}):
        records = records_at(teams, games[:cut])
        opponents = [(game.home, game.away) for game in games[cut:]]
        forecasts = {
            "standings": leader_share(records),
            "uniform": dict.fromkeys(teams, 1 / len(teams)),
        }
        for label, schedule in (("estimated_schedule", None), ("historical_opponents", opponents)):
            simulation = simulate_segment(records, GAMES_PER_TEAM, simulations, fixtures=schedule)
            forecasts[label] = {str(row["team"]): float(row["first_place_probability"]) for row in simulation}
        snapshots.append({
            "date": games[cut - 1].date.isoformat(),
            "games_played": cut,
            "brier": {
                method: sum((probabilities[t] - observed[t]) ** 2 for t in teams)
                for method, probabilities in forecasts.items()
            },
        })
    return {"season": games[0].date.year, "snapshots": snapshots}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directories", nargs="+", type=Path)
    parser.add_argument("--simulations", type=int, default=10_000)
    args = parser.parse_args()
    if args.simulations < 1:
        parser.error("--simulations must be positive")
    seasons = [backtest(load_games(path), args.simulations) for path in args.directories]
    if len({season["season"] for season in seasons}) != len(seasons):
        parser.error("provide each season at most once")
    averaged = {
        method: mean(snapshot["brier"][method] for season in seasons for snapshot in season["snapshots"])
        for method in seasons[0]["snapshots"][0]["brier"]
    }
    print(json.dumps({
        "historical_opponents_use_final_schedule": True,
        "simulations_per_snapshot": args.simulations,
        "mean_brier": averaged,
        "seasons": seasons,
    }, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
