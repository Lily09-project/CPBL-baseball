"""Verify two isolated historical exports against the sealed September batch."""
import argparse
from datetime import date, timedelta
from pathlib import Path

from validate_historical_v5 import ROOT, atomic_json, digest, read, require


def verify(folder):
    batch = read(folder / "batch-context.json")
    day = "2025-09-20"
    month = "2025-09-01"
    paths = [folder / directory / "replay" / ("day-" + day)
             for directory in ("static", "replay-repeat")]
    index = read(paths[0] / "index.json")
    ids = [pid for game in index["games"].values() for pid in game]
    require(len(index["games"]) == 3 and len(ids) == index["pa_count"] == 226
            and set(ids) == set(index["files"]) == set(index["sha256"]) and len(set(ids)) == len(ids)
            and index["batch_id"] == batch["batch_id"] and index["date"] == index["model_cutoff"] == day
            and index["ml_cutoff"] == month, "Replay index")
    for path in paths:
        require(index == read(path / "index.json"), "Non-reproducible index")
        changes = 0
        for pid, filename in index["files"].items():
            file = path / filename
            require(filename == pid + ".json" and digest(file) == index["sha256"][pid], pid)
            doc = read(file)
            require(doc["pa_id"] == pid and doc["batch_id"] == batch["batch_id"] and doc["date"] == day, pid)
            changed = doc["ph"]["replay_context"]["pitcher_changed"]
            require(changed == (doc["pen"] is not None), pid)
            changes += int(changed)
            for data in [doc["ph"]] + ([doc["pen"]] if changed else []):
                require(data["model_cutoff"] == day and data["ml_cutoff"] == month, pid)
        require(changes == index["pitcher_changes"], "Pitcher changes")
    plans = read(paths[0] / "fielding-plans.json")
    require(plans["replay_index_sha256"] == digest(paths[0] / "index.json")
            and plans["batch_id"] == batch["batch_id"], "Fielding plans")
    context = read(folder / "static" / f"history-context-{day}.json")
    require(context["date"] == day and context["batch_id"] == batch["batch_id"]
            and len(context["teams"]) == 6, "Invalid historical context")
    target = date.fromisoformat(day)
    pitchers = 0
    for team in context["teams"].values():
        pitchers += len(team["pitchers"])
        for row in team["pitchers"] + team["hitters"]:
            last = date.fromisoformat(row["last_date"])
            require(last < target and row["rest_days"] == (target - last).days - 1, "Rest days")
            days = [date.fromisoformat(x["date"]) for x in row["log"]]
            require(all(1 <= (target - d).days <= 14 for d in days), "Future workload")
            total = sum(x["count"] for x, d in zip(row["log"], days) if (target - d).days <= 3)
            require(total == row["workload3"], "Three-day workload")
            streak = 0
            while target - timedelta(days=streak + 1) in days:
                streak += 1
            require(streak == min(row["consecutive_days_before"], 14), "Consecutive days")
    result = dict(pitcher_records=pitchers, batch_id=batch["batch_id"], games=len(index["games"]), pa=len(ids),
                  changes=changes, plans=plans["counts"], index_sha256=digest(paths[0] / "index.json"))
    atomic_json(folder / "replay-verification.json", result)
    print(result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder.resolve()
    require((ROOT / "output").resolve() in folder.parents, "Use an output subdirectory")
    verify(folder)
